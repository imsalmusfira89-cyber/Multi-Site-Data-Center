# Systems & Network Administration Final Project Report

**Title:** Virtualized Data Center and Disaster Recovery System with Automated Infrastructure Management

---

## 1. Executive Summary
This project delivers an end-to-end, reproducible, dual-site virtualized data center and disaster recovery (DR) platform built entirely with Infrastructure-as-Code (IaC), Configuration Management, GitOps, and a custom full-stack DR control plane. Two isolated Hyper-V virtual networks (`10.10.0.0/24` and `10.20.0.0/24`) host independent RKE2 Kubernetes clusters linked by an encrypted WireGuard VPN (`172.31.0.1 <-> 172.31.0.2`), fronted by an HAProxy + keepalived edge failover tier (`192.168.100.10`).

---

## 2. System Architecture & Technology Stack

### 2.1 Infrastructure Layer (Terraform + Hyper-V)
- **Provider**: `taliesins/hyperv` over WinRM on the Windows Hyper-V host.
- **Virtual Switches**: `sw-site-a` (Internal, `10.10.0.0/24`), `sw-site-b` (Internal, `10.20.0.0/24`), `sw-mgmt` (Internal, `192.168.100.0/24`), plus Hyper-V `Default Switch` for WAN NAT egress.
- **Storage Optimization**: A single Ubuntu 24.04 Noble `.vhdx` base image is shared via Hyper-V **differencing disks**, cutting disk usage by >80% and enabling rapid rebuilds.
- **Zero-Touch Provisioning**: `cloud-localds` generates per-VM `cidata` ISOs injecting static IP Netplan configuration, hostnames, and SSH public keys.
- **Elastic Scaling**: Controlled via `control_plane_count` (`1` or `3`) and `worker_count` (`1..5`), supporting both 16–32 GB laptops and 48+ GB servers.

### 2.2 Configuration Management Layer (Ansible)
- Executed from WSL2 Ubuntu 24.04 against `inventory/hosts.yml` (or Terraform-generated `hosts.generated.yml`).
- **Roles**:
  - `common`: Disables swap, loads `overlay` and `br_netfilter`, tunes kernel sysctls, configures `chrony` NTP, and prepares `open-iscsi`.
  - `routers`: Enables IPv4 forwarding, configures WireGuard `wg0`, and enforces `nftables` stateful firewalling and WAN masquerading.
  - `kubernetes`: Deploys RKE2 server/agent, `kube-vip` ARP leader election (`10.10.0.10` / `10.20.0.10`), and a `systemd` timer running scheduled etcd snapshots with cross-site `rsync`.
  - `loadbalancer`: Configures HAProxy active/backup routing + `keepalived` VRRP VIP (`192.168.100.10`) + atomic failover switch script.
- **Drift Detection**: `playbooks/drift_check.yml` validates swap status, kernel modules, WireGuard handshakes, and systemd service health without mutating state.

### 2.3 Platform & GitOps Layer (Kubernetes + Argo CD)
- **GitOps**: Argo CD App-of-Apps (`root-site-a.yaml`, `root-site-b.yaml`) manages infrastructure add-ons (`MetalLB`, `ingress-nginx`, `cert-manager`, `Longhorn`, `kube-prometheus-stack`, `Loki`, `MinIO`, `Velero`, `CloudNativePG`) and the custom application via Kustomize site overlays.
- **Security Posture**: Default-deny `NetworkPolicy` with explicit allow rules, least-privilege RBAC `ServiceAccount` (`sna-backend-sa`), non-root read-only root filesystem containers, `PodDisruptionBudgets`, `LimitRange`, `ResourceQuota`, and internal CA TLS certificates from `cert-manager`.

### 2.4 Disaster Recovery & Data Protection Layer
- **Control-Plane Recovery**: Automated RKE2 etcd snapshots every 4 hours plus 15-minute `rsync` replication to the peer site.
- **Application & Volume Recovery**: Hourly Velero schedules backed by MinIO S3 storage, mirrored cross-site every 15 minutes via `mc mirror`.
- **Database Continuity**: CloudNativePG primary cluster at Site A ships compressed WAL logs to MinIO; Site B hosts a continuous standby replica ready for deterministic promotion (`promote-standby.sh`).
- **Edge Routing Failover**: HAProxy health-checks both Site A (`10.10.0.50`) and Site B (`10.20.0.50`) ingress endpoints every 3 seconds and supports automated or operator-triggered switching.

### 2.5 Custom Control Plane (FastAPI + React/TypeScript)
- **Backend**: Python FastAPI, SQLAlchemy 2.0, Alembic migrations, JWT authentication with `bcrypt` password hashing, strict RBAC (`admin`, `operator`, `viewer`), Prometheus `/metrics`, `/healthz`, `/readyz`, structured JSON logging, and full `pytest` coverage.
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Recharts RTO/RPO visualization, responsive dark-mode NOC layout, topology view, backup/restore modals, live Alertmanager feed, and searchable audit log verified with Vitest.

---

## 3. Windows & WSL2 Engineering Challenges Solved
1. **OneDrive & Spaces Path Hazard**: Storing Hyper-V `.vhdx` disks inside OneDrive causes file-locking and massive sync overhead. Virtual disks and ISOs are isolated in `C:\HyperV\`.
2. **CRLF Line-Ending Corruption**: Enforced `LF` (`core.eol lf`) in Git and WSL scripts so cloud-init YAML and bash scripts never fail with `\r` interpreter errors.
3. **WSL2-to-Hyper-V Routing**: Added a dedicated `sw-mgmt` (`192.168.100.0/24`) management interface on every VM and ran Terraform natively on Windows (`127.0.0.1:5985`) while running Ansible from WSL2.

---

## 4. RTO & RPO Methodology & Verification Results
- **RTO (Recovery Time Objective)**: Measured from the moment an outage is detected (or failover command is issued) until the standby ingress (`10.20.0.50`), promoted CloudNativePG primary, and HAProxy VIP (`192.168.100.10`) return HTTP `200 OK` on `/healthz`.
- **RPO (Recovery Point Objective)**: Bounded by the sync interval of CloudNativePG WAL archiving and cross-site MinIO/etcd replication (`<= 15 minutes` for Velero/etcd snapshots; near-continuous seconds-to-minutes for WAL shipping).
- **Automated Verification Executed**:
  - Database schema migration (`alembic upgrade head` -> `0001_initial_schema`).
  - Backend REST & RBAC suite (`pytest -v`): `6/6` tests passed (`test_health_and_metrics_endpoints`, `test_login_and_auth_me`, `test_rbac_enforcement`, `test_sites_nodes_and_alerts`, `test_backup_restore_and_dr_failover_failback`, `test_error_paths_and_openapi_schema`).
  - Live Uvicorn API smoke test (`127.0.0.1:8765`): verified login, `/sites`, backup creation, restore, failover, failback, `/metrics/rto-rpo`, and `/audit-log`.
  - Frontend dashboard suite (`vitest --run` + `tsc -b && vite build`): `3` test files (`6` tests) passed and production bundle built cleanly.
  - YAML validation across `36` Kubernetes, GitHub Actions, and Ansible files passed.
  - Architecture & DR flow diagrams generated in `docs/diagrams/network-topology.svg` and `docs/diagrams/dr-failover-flow.svg`; full slide deck in `docs/presentation-slides.md`.

---

## 5. Conclusion
The platform proves that dual-site resilience, automated infrastructure rebuilds, and auditable disaster recovery can be engineered entirely from code using open-source cloud-native tooling on commodity Hyper-V hardware.
