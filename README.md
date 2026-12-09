# Virtualized Data Center and Disaster Recovery System with Automated Infrastructure Management

A multi-site, infrastructure-as-code platform running two independent **RKE2 Kubernetes** clusters across isolated **Hyper-V** virtual switches (`10.10.0.0/24` and `10.20.0.0/24`), interconnected by a **WireGuard** site-to-site VPN (`172.31.0.1 <-> 172.31.0.2`), governed by **Argo CD GitOps**, backed by **CloudNativePG**, **Velero + MinIO**, and **etcd snapshots**, fronted by an **HAProxy + keepalived** failover tier, and managed through a custom **FastAPI + React/TypeScript** Disaster Recovery dashboard.

---

## Architecture Summary

| Layer | Technology | Details |
| :--- | :--- | :--- |
| **Virtualization & IaC** | Hyper-V + Terraform (`taliesins/hyperv`) | Isolated switches (`sw-site-a`, `sw-site-b`, `sw-mgmt`), differencing VHDX disks, cloud-init seed ISOs |
| **Networking & VPN** | Ubuntu 24.04 Routers + WireGuard + `nftables` | Site A (`10.10.0.0/24`) <-> WireGuard (`172.31.0.0/30`) <-> Site B (`10.20.0.0/24`) |
| **Configuration Mgmt** | Ansible (from WSL2) + Ansible Vault | Roles: `common`, `routers`, `kubernetes`, `loadbalancer` + `drift_check.yml` |
| **Kubernetes** | RKE2 + `kube-vip` | Two independent clusters: API VIPs `10.10.0.10` (Site A) and `10.20.0.10` (Site B) |
| **GitOps & Add-ons** | Argo CD + Kustomize | MetalLB, `ingress-nginx`, `cert-manager`, Longhorn, `kube-prometheus-stack`, Loki, MinIO, Velero |
| **Database & DR** | CloudNativePG + Velero + etcd + HAProxy/keepalived | Primary DB in Site A, standby/replica in Site B, cross-site MinIO & etcd sync, VRRP failover VIP `192.168.100.10` |
| **Control Plane App** | FastAPI + SQLAlchemy + Alembic / React + Vite + Tailwind | JWT auth (RBAC: `admin`, `operator`, `viewer`), health/alerts/backups/DR failover, RTO/RPO charts, audit log |

---

## Repository Layout

```text
platform/
├── terraform/              # Hyper-V switches, VMs, differencing disks, cloud-init ISOs
├── ansible/                # Inventory, Vault secrets example, roles, site & drift playbooks
├── gitops/                 # Argo CD app-of-apps, infrastructure add-ons, per-site overlays
├── backend/                # FastAPI REST API, Alembic migrations, RBAC, pytest suite, Dockerfile
├── frontend/               # React + TypeScript + Tailwind + Recharts dashboard, Vitest, nginx
├── docs/                   # Architecture diagrams, final report, test evidence template, viva Q&A
├── .github/workflows/      # CI/CD (validate, lint, kubeconform, pytest, vitest, GHCR build)
├── build.ps1               # Windows one-command deploy/destroy script
└── Makefile                # WSL/Linux orchestration targets
```

---

## Network & IP Addressing Plan

| Segment | CIDR | Purpose |
| :--- | :--- | :--- |
| **Site A LAN (`sw-site-a`)** | `10.10.0.0/24` | Router `.1`, LB `.5`, API VIP `.10`, CP `.11-.13`, Workers `.21-.22`, MetalLB `.50-.69` |
| **Site B LAN (`sw-site-b`)** | `10.20.0.0/24` | Router `.1`, LB `.5`, API VIP `.10`, CP `.11-.13`, Workers `.21-.22`, MetalLB `.50-.69` |
| **Management (`sw-mgmt`)** | `192.168.100.0/24` | Host-reachable management & ingress VIP (`192.168.100.10`) for Windows/WSL2 access |
| **WireGuard Tunnel (`wg0`)** | `172.31.0.0/30` | Site A Router `172.31.0.1` <-> Site B Router `172.31.0.2` |

---

## Quick Start (Windows Host + WSL2 Ubuntu 24.04)

### 1. Prepare Host Storage & Base Ubuntu Cloud Image
Keep Hyper-V `.vhdx` and `.iso` files outside OneDrive (e.g., `C:\HyperV\`):
```powershell
New-Item -ItemType Directory -Force -Path "C:\HyperV\base-images", "C:\HyperV\vhdx", "C:\HyperV\isos"
```
Download Ubuntu 24.04 cloud image and convert to fixed/dynamic `.vhdx` in WSL:
```bash
bash terraform/scripts/prepare-base-image.sh /mnt/c/HyperV/base-images/ubuntu-24.04-base.vhdx
```

### 2. Configure Variables & Secrets
```powershell
Copy-Item terraform\terraform.tfvars.example terraform\terraform.tfvars
```
Edit `terraform\terraform.tfvars` with your SSH public key and local Windows WinRM credentials.

In WSL, create Ansible Vault secrets:
```bash
cp ansible/inventory/group_vars/secrets.yml.example ansible/inventory/group_vars/secrets.yml
ansible-vault encrypt ansible/inventory/group_vars/secrets.yml
```

### 3. Deploy Everything
Scaled-down topology (recommended for 16–32 GB RAM hosts — 1 CP + 1 Worker per site):
```powershell
.\build.ps1 -ScaledDown
```
Full HA topology (48+ GB RAM hosts — 3 CP + 2 Workers per site):
```powershell
.\build.ps1
```

### 4. Local App Development & Tests
Backend (`pytest`):
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
pytest -v
```
Frontend (`vitest` + `vite build`):
```bash
cd frontend
npm install
npm test -- --run
npm run build
```

### 5. Destroy & Rebuild Test
```powershell
.\build.ps1 -Destroy
.\build.ps1 -ScaledDown
```
