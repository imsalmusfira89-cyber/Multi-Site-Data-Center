# Multi-Site, Fully Automated, Highly Available Platform (v2 Simple)

A clean, beginner-friendly multi-site platform running two **k3s Kubernetes** clusters across isolated **Hyper-V** virtual networks (**Site A `10.10.0.0/24`** and **Site B `10.20.0.0/24`**), fronted by one **router + HAProxy load balancer VM** (`router-lb`), and deployed or rebuilt entirely from code using **Terraform** and **Ansible**.

*(Version 1 of this project is preserved on tag `v1-full` and in `archive-v1/`.)*

---

## Architecture Diagram

```mermaid
flowchart TB
  Browser["User / Browser<br/>http://192.168.100.10<br/>Stats: :8404/stats"] --> RouterLB["router-lb (512 MB, 8 GB disk)<br/>sw-mgmt: 192.168.100.10<br/>IPv4 Routing + nftables NAT + HAProxy"]

  RouterLB -->|"Primary: 10.10.0.11 & .21 :30080"| SiteA
  RouterLB -.->|"Backup: 10.20.0.11 & .21 :30080"| SiteB

  subgraph SiteA["Site A — sw-site-a (10.10.0.0/24)"]
    SA1["site-a-server (10.10.0.11)<br/>k3s server | 1.5 GB RAM | 12 GB disk"]
    SA2["site-a-worker (10.10.0.21)<br/>k3s agent | 1 GB RAM | 12 GB disk"]
    AppA["Deployment: web-app (2 replicas)<br/>'Served by Site A' | NodePort 30080"]
  end

  subgraph SiteB["Site B — sw-site-b (10.20.0.0/24)"]
    SB1["site-b-server (10.20.0.11)<br/>k3s server | 1.5 GB RAM | 12 GB disk"]
    SB2["site-b-worker (10.20.0.21)<br/>k3s agent | 1 GB RAM | 12 GB disk"]
    AppB["Deployment: web-app (2 replicas)<br/>'Served by Site B' | NodePort 30080"]
  end
```

---

## Repository Layout

```text
platform/
├── terraform/              # Hyper-V switches, thin differencing VHDXs, cloud-init ISOs, 5 VMs
├── ansible/                # Roles: common, router_lb (routing + HAProxy), k3s + app deploy
├── k8s/                    # Stateless nginx web-app manifests for Site A and Site B
├── docs/
│   ├── requirements-mapping.md
│   └── demo-script.md
├── build.ps1               # Build the entire platform from scratch
├── destroy.ps1             # Destroy VMs, switches, VHDXs, and ISOs
├── archive-v1/             # Preserved Version 1 files
└── .github/workflows/      # CI validation for Terraform, Ansible YAML, and k8s manifests
```

---

## VM Sizing (5.5 GB Total RAM)

| VM | Role | vCPU | RAM | Max Virtual Disk | Management IP | Site IP |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `router-lb` | Router + NAT + HAProxy | 1 | 512 MB | 8 GB (thin) | `192.168.100.10` | `10.10.0.1`, `10.20.0.1` |
| `site-a-server` | Site A k3s control plane | 2 | 1536 MB | 12 GB (thin) | `192.168.100.111` | `10.10.0.11` |
| `site-a-worker` | Site A k3s worker | 1 | 1024 MB | 12 GB (thin) | `192.168.100.121` | `10.10.0.21` |
| `site-b-server` | Site B k3s control plane | 2 | 1536 MB | 12 GB (thin) | `192.168.100.211` | `10.20.0.11` |
| `site-b-worker` | Site B k3s worker | 1 | 1024 MB | 12 GB (thin) | `192.168.100.221` | `10.20.0.21` |
| **Total** | **5 VMs** | **7** | **5.5 GB** | **Thin differencing** | | |

---

## Storage (Actual Disk Usage & Cleanup)

All Hyper-V `.vhdx` and `.iso` files are stored **outside OneDrive** (default `C:\HyperV\`, configurable in `terraform/terraform.tfvars`). Because all 5 VMs use **thin differencing disks** linked to a single shared Ubuntu 24.04 base VHDX (`8 GB` virtual limit), only changed blocks take real SSD space:

| Item | Real Host Disk Usage (Estimated) |
| :--- | :--- |
| Shared `ubuntu-24.04-base.vhdx` | ~1.7 – 2.2 GB |
| 5 cloud-init seed ISOs (`*-cidata.iso`) | ~2 MB |
| `router-lb.vhdx` (differencing) | ~0.3 – 0.5 GB |
| 2 × k3s server differencing VHDXs | ~2.4 – 3.2 GB total |
| 2 × k3s worker differencing VHDXs | ~1.6 – 2.4 GB total |
| **Estimated Total While Running** | **~6.0 – 8.3 GB** |

### Cleaning Up Disk Space
- Run `.\destroy.ps1` to destroy all VMs and switches **and** delete every `.vhdx` differencing disk and `*-cidata.iso` file under `vhdx_dir` and `iso_dir` (reclaims ~4.3–6.1 GB while keeping the base image for fast rebuilds).
- Run `.\destroy.ps1 -DeleteBaseImage` to also delete `ubuntu-24.04-base.vhdx` and reclaim all ~6.0–8.3 GB.

---

## How to Build & Destroy

### Prerequisites
- Windows 10/11 Pro or Enterprise with **Hyper-V** and **WinRM** enabled
- **Terraform** on Windows (`winget install HashiCorp.Terraform`)
- **WSL2 Ubuntu 24.04** with `ansible`, `qemu-utils`, `cloud-image-utils`, `curl`, and an SSH key (`~/.ssh/id_ed25519.pub`)

### Step 1 — Create Storage Folders & Base Image (Once)
In **PowerShell**:
```powershell
New-Item -ItemType Directory -Force -Path "C:\HyperV\base-images", "C:\HyperV\vhdx", "C:\HyperV\isos"
Copy-Item terraform\terraform.tfvars.example terraform\terraform.tfvars
```
Edit `terraform\terraform.tfvars` with your Windows WinRM credentials and SSH public key.

In **WSL2 Ubuntu 24.04**:
```bash
bash terraform/scripts/prepare-base-image.sh /mnt/c/HyperV/base-images/ubuntu-24.04-base.vhdx
```

### Step 2 — Build Everything From Code
In **Admin PowerShell**:
```powershell
.\build.ps1
```
When complete, open:
- **Live Web App**: `http://192.168.100.10` *(displays `"Served by Site A"`)*
- **HAProxy Built-in Stats Page**: `http://192.168.100.10:8404/stats`

### Step 3 — Destroy Everything
```powershell
.\destroy.ps1
```

---

## Failover Demo Overview (See `docs/demo-script.md` for Full Steps)
1. Browse to `http://192.168.100.10` -> shows **"Served by Site A"**; `:8404/stats` shows Site A green and Site B backup green.
2. Delete one pod on Site A -> `web-app` keeps running (`2` replicas, readiness/liveness probes).
3. Power off Site A VMs (`Stop-VM site-a-*`) -> HAProxy detects health check failure in ~4 seconds and routes traffic automatically to **"Served by Site B"**.
4. Run `.\destroy.ps1` followed by `.\build.ps1` to prove the entire platform rebuilds cleanly from code.
