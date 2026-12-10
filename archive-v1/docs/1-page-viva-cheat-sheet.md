# 1-Page Viva Cheat Sheet (Read in 3 Minutes Before Class)

---

## 1. The 5-Sentence Summary (If Teacher Says: *"Explain Your Project"*)
1. *"Our project is a **Multi-Site Virtualized Data Center & Disaster Recovery system**."*
2. *"We have two separate virtual networks — **Site A (`10.10.0.0/24`)** as Primary and **Site B (`10.20.0.0/24`)** as Backup — connected by an encrypted **WireGuard VPN (`172.31.0.1 <-> .2`)**."*
3. *"The infrastructure is automated using **Terraform** (creates Hyper-V VMs), **Ansible** (configures VPN, Kubernetes, and HAProxy), and **Argo CD** (deploys monitoring, PostgreSQL replication, and Velero backups)."*
4. *"If Site A fails, **HAProxy (`192.168.100.10`)** switches traffic to Site B and promotes Site B's database to primary."*
5. *"We built our own **React + FastAPI Dashboard** with **Admin / Operator / Viewer** roles to monitor health, trigger backups, run audited failovers, and track **RTO** and **RPO**."*

---

## 2. The 8 Questions Your Teacher Is Most Likely to Ask

1. **What are the IP subnets of Site A and Site B?**
   > Site A is `10.10.0.0/24`, Site B is `10.20.0.0/24`, the Management network is `192.168.100.0/24`, and the WireGuard VPN tunnel is `172.31.0.1 <-> 172.31.0.2`.

2. **Why did you use WireGuard VPN?**
   > To encrypt all cross-site traffic (database logs, backups, and cluster snapshots) between Site A and Site B over UDP port `51820`.

3. **What is the role of HAProxy?**
   > It sits in front of both sites at VIP `192.168.100.10`, checks whether Site A and Site B are healthy every 3 seconds, and routes users to the active site.

4. **Why two separate Kubernetes clusters instead of one big cluster?**
   > If one cluster stretches across a VPN and the VPN breaks, `etcd` loses quorum (split-brain) and both sites fail. Two independent clusters keep Site B safe and isolated.

5. **What is the difference between RTO and RPO?**
   > **RTO (Recovery Time Objective)** is *how fast* service comes back after failure. **RPO (Recovery Point Objective)** is *how much data* can be lost since the last backup/sync.

6. **How do backups work?**
   > We have three layers: `etcd` snapshots (`rsync` every 15m), **Velero + MinIO** for Kubernetes apps (`mc mirror` every 15m), and **CloudNativePG** streaming PostgreSQL WAL logs from Site A to Site B.

7. **How is your web dashboard secured?**
   > Passwords are hashed with `bcrypt`, login issues a signed **JWT token**, **RBAC** restricts failover to `admin` only (`403` for others), failover requires a confirmation token (`SNA-DR-CONFIRM-2026`), and every action is logged in the **Audit Log**.

8. **What is running live on your laptop right now?**
   > Our custom **React + FastAPI Control Plane** (`http://127.0.0.1:5173`) with SQLite + Alembic, JWT auth, RBAC, backup/failover workflows, and `7/7` passing tests (`pytest` + `Vitest`). The Hyper-V VM provisioning (`Terraform`/`Ansible`/`GitOps`) is fully written and validated in the GitHub repo ready for a Hyper-V + WSL2 host.

---

## 3. Exact 60-Second Live Demo Click Order (`http://127.0.0.1:5173`)
1. Click **`Fill Admin`** -> **`Sign In`** *(Password: `Admin@SNA2026!`)*
2. Show **`Overview`** (Site A active, VPN up) -> click **`Topology`** (point to diagram)
3. Click **`Backups`** -> **`Backup Now`** -> show new backup row
4. Click **`Disaster Recovery`** -> enter **`SNA-DR-CONFIRM-2026`** -> click **`Failover to Site B`** -> show green checklist + RTO/RPO chart
5. Click **`Overview`** (now Site B is active!) -> **`Audit Log`** (every step recorded!)
6. Optional RBAC proof: **`Logout`** -> **`Fill Viewer`** -> show Viewer cannot fail over.
