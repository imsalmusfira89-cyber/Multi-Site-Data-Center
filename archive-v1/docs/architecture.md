# Architecture & Design Decisions

## 1. Multi-Site Network & Hyper-V Topology

```mermaid
flowchart TB
  User["Operator / Browser / WSL2"] -->|"HTTPS :443"| VIP["HAProxy + keepalived<br/>VIP 192.168.100.10 (sw-mgmt)"]

  VIP -->|"Active (Primary)"| IngressA["Site A Ingress (MetalLB)<br/>10.10.0.50"]
  VIP -.->|"Backup (Standby)"| IngressB["Site B Ingress (MetalLB)<br/>10.20.0.50"]

  subgraph SiteA["Site A — sw-site-a (10.10.0.0/24)"]
    RouterA["site-a-router<br/>10.10.0.1 / 172.31.0.1"]
    K8sA["RKE2 Cluster A<br/>API VIP: 10.10.0.10<br/>CP: .11-.13 | Workers: .21-.22"]
    CNPGB["CloudNativePG Primary<br/>(Read/Write)"]
    MinioA["MinIO + Velero"]
  end

  subgraph SiteB["Site B — sw-site-b (10.20.0.0/24)"]
    RouterB["site-b-router<br/>10.20.0.1 / 172.31.0.2"]
    K8sB["RKE2 Cluster B<br/>API VIP: 10.20.0.10<br/>CP: .11-.13 | Workers: .21-.22"]
    CNPGA["CloudNativePG Replica<br/>(Standby)"]
    MinioB["MinIO Mirror + Velero"]
  end

  RouterA <-->|"WireGuard wg0 UDP/51820<br/>172.31.0.1 <-> 172.31.0.2"| RouterB
  MinioA -->|"mc mirror every 15m"| MinioB
  K8sA -->|"etcd snapshot rsync every 15m"| K8sB
```

---

## 2. Failover Sequence Diagram

```mermaid
sequenceDiagram
  autonumber
  actor Admin
  participant UI as React Dashboard
  participant API as FastAPI DR API
  participant DB as CloudNativePG (Site B)
  participant LB as HAProxy + keepalived

  Admin->>UI: Click "Failover to Site B" + Confirmation Token
  UI->>API: POST /dr/failover (JWT Bearer + Token)
  API->>API: Validate RBAC (admin) & Token
  API->>DB: Verify WAL archive & Promote Standby Cluster
  API->>LB: Switch active backend to Site B (10.20.0.50)
  API->>API: Compute RTO/RPO & persist DrEvent + AuditLog
  API-->>UI: Return steps checklist, RTO, RPO
```

---

## 3. Why Two Independent Kubernetes Clusters Instead of One Stretched Cluster?

A common student temptation is stretching a single Kubernetes cluster across Site A and Site B over the WireGuard tunnel. We deliberately chose **two independent RKE2 clusters** synchronized at the data, GitOps, and ingress layers:

1. **etcd Quorum & Split-Brain Prevention**: etcd uses the Raft consensus protocol, which requires strict majority quorum (`(N/2) + 1`) and low-latency RTT (`< 10 ms` recommended). If two sites are split equally across a WAN/VPN link and the tunnel drops, either both sites lose quorum or one half freezes completely, causing a *simultaneous dual-site outage*.
2. **Blast-Radius Isolation**: Bad cluster-wide upgrades, CNI issues, or API-server misconfigurations in Site A cannot corrupt Site B's control plane.
3. **Deterministic Failover**: Traffic steering via HAProxy (`192.168.100.10`) + CloudNativePG standby promotion + Argo CD GitOps ensures each site owns a complete, self-contained control plane capable of running independently when the other site is powered off.
