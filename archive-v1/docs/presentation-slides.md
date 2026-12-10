# Presentation Slide Deck — Virtualized Data Center & Disaster Recovery System

---

## Slide 1: Title & Project Goal
**Virtualized Data Center and Disaster Recovery System with Automated Infrastructure Management**
- **Goal**: Build a multi-site, infrastructure-as-code platform running two independent Kubernetes clusters across isolated Hyper-V networks, connected via WireGuard VPN, managed through GitOps, and operated via a custom DR dashboard.
- **Speaker Notes**: Introduce the core motivation—eliminating manual infrastructure provisioning and fragile single-site single points of failure.

---

## Slide 2: Problem Statement & Requirements
- Single-site deployments fail completely on host, switch, or database outages.
- Manual VM setup causes configuration drift and slow recovery times.
- Required capabilities:
  1. Automated multi-site VM provisioning (`Terraform + Hyper-V`)
  2. Idempotent OS & cluster configuration (`Ansible`)
  3. GitOps declarative delivery (`Argo CD + Kustomize`)
  4. Automated backups (`etcd`, `Velero/MinIO`, `CloudNativePG`) + Edge failover (`HAProxy/keepalived`)
  5. Custom full-stack DR dashboard with RBAC & audit logging (`FastAPI + React`)

---

## Slide 3: Multi-Site Network & Hyper-V Architecture
![Network Topology](diagrams/network-topology.svg)
- **Site A (`sw-site-a`)**: `10.10.0.0/24` — Router `.1`, API VIP `.10`, MetalLB `.50-.69`
- **Site B (`sw-site-b`)**: `10.20.0.0/24` — Router `.1`, API VIP `.10`, MetalLB `.50-.69`
- **Management (`sw-mgmt`)**: `192.168.100.0/24` — Edge VIP `192.168.100.10`
- **WireGuard Tunnel (`wg0`)**: `172.31.0.1 <-> 172.31.0.2` (UDP `51820`)

---

## Slide 4: Critical Architectural Decision — Two Clusters vs. One Stretched Cluster
- **Why NOT one stretched cluster across Site A & Site B?**
  - `etcd` uses Raft consensus requiring strict quorum `(N/2)+1` and low RTT.
  - A VPN disconnect across a split cluster causes loss of quorum or split-brain outage on *both* sites.
- **Our Design**: Two independent RKE2 clusters synchronized via:
  - Argo CD GitOps (identical platform state)
  - MinIO `mc mirror` + Velero + `etcd` snapshot `rsync`
  - CloudNativePG WAL replication & HAProxy VIP cutover

---

## Slide 5: Layer 1 — Infrastructure as Code (Terraform + Hyper-V)
- Uses `taliesins/hyperv` over local WinRM (`127.0.0.1:5985`).
- Creates isolated Internal switches, **differencing VHDX disks** from a shared Ubuntu 24.04 image (saving >80% SSD space), and `cloud-localds` cloud-init seed ISOs.
- Elastic topology parameters:
  - Scaled-down mode (`-ScaledDown`): 7 VMs (`1` CP + `1` Worker per site + `2` Routers + `1` LB)
  - Full HA mode: 13 VMs (`3` CP + `2` Workers per site + `2` Routers + `1` LB)

---

## Slide 6: Layer 2 — Configuration Management & Drift Detection (Ansible)
- Executed cleanly from WSL2 Ubuntu 24.04 with Ansible Vault encrypted secrets.
- 4 modular roles: `common` (swap off, sysctls, `chrony`), `routers` (`wg0`, `nftables`), `kubernetes` (`RKE2`, `kube-vip`, `etcd` sync timer), `loadbalancer` (`HAProxy`, `keepalived`).
- `drift_check.yml` performs non-destructive compliance checks across all nodes.

---

## Slide 7: Layer 3 — Kubernetes Platform & GitOps (Argo CD)
- Root App-of-Apps per site (`root-site-a.yaml`, `root-site-b.yaml`) with `sync-wave` ordering (`-1` operators before `2` CRs).
- Platform stack: `kube-vip`, `MetalLB`, `ingress-nginx`, `cert-manager`, `Longhorn`, `kube-prometheus-stack`, `Loki`, `MinIO`, `Velero`, `CloudNativePG`.
- Site-specific Kustomize overlays customize MetalLB IP ranges (`10.10.0.50-69` vs `10.20.0.50-69`) and database roles (Primary vs Standby).

---

## Slide 8: Layer 4 — Data Protection & Database Disaster Recovery
![DR Failover Flow](diagrams/dr-failover-flow.svg)
- **etcd**: Automated snapshots + cross-site `rsync` every 15 minutes using dedicated `id_etcd_sync` SSH key.
- **Workloads & PVCs**: Hourly Velero backups to MinIO + 15-minute `mc mirror` cross-site sync.
- **PostgreSQL (CloudNativePG)**: Site A Primary ships compressed WAL logs to MinIO; Site B Standby stays ready for deterministic promotion (`promote-standby.sh`).

---

## Slide 9: Layers 5 & 6 — Custom Control Plane (FastAPI + React/TypeScript)
- **Backend**: FastAPI, SQLAlchemy 2.0, Alembic migrations, JWT + `bcrypt` RBAC (`admin`, `operator`, `viewer`), `/metrics`, `/healthz`, `/readyz`, structured JSON logging, OpenAPI docs.
- **Frontend**: React 18, TypeScript, Tailwind CSS, Recharts RTO/RPO visualization, dark/light theme, 7 operational views (Overview, Topology, Nodes, Backups, DR, Alerts, Audit Log).

---

## Slide 10: Security Architecture
- **Network**: `nftables` stateful firewalling on routers + Kubernetes `default-deny-all` `NetworkPolicy` in `sna-platform`.
- **Identity & RBAC**: Least-privilege `ServiceAccount` (`sna-backend-sa`), Pod Security `restricted` profile, non-root read-only containers (`UID 10001` / `101`).
- **Failover Guardrails**: Admin-only JWT + `DR_CONFIRMATION_TOKEN` + immutable `audit_logs` entry on every login, backup, restore, and failover/failback.

---

## Slide 11: CI/CD & Automated Verification
- **GitHub Actions (`.github/workflows/ci.yml`)**: `terraform fmt/validate`, `yamllint`, `ansible-lint`, `kubeconform`, `pytest`, `vitest`, `vite build`, and GHCR multi-stage Docker image builds.
- **Verified locally**:
  - `alembic upgrade head` (`0001_initial_schema`)
  - Backend `pytest`: **6/6 passed**
  - Frontend `vitest`: **6 tests across 3 files passed** + TypeScript `tsc -b` + Vite production build
  - YAML validation across **36** Kubernetes, Ansible, and CI manifests

---

## Slide 12: Live Failure Drills, Challenges & Demo
- **Windows Engineering Lessons**: Isolated `.vhdx`/`.iso` storage outside OneDrive (`C:\HyperV\`), enforced LF line endings, added dedicated `sw-mgmt` NIC for WSL2-to-VM Ansible reachability.
- **Live Demo & Drills**: Show login, health overview, Backup Now, Restore dialog, Site A -> Site B failover & RTO/RPO chart, and `build.ps1 -Destroy` rebuild workflow.
