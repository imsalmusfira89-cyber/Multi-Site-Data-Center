# Ultra-Simple 6-Slide Presentation Deck (6th Semester SNA)

> **How to use**: Copy each slide's bullet points into PowerPoint/Canva. Put the exact speaker notes on your cue card or read them naturally in class. Use the two diagram files in `docs/diagrams/` on Slides 2 and 4.

---

## Slide 1: Title & Problem Statement
**Slide Bullets:**
- **Project Title**: Multi-Site Virtualized Data Center & Disaster Recovery System
- **The Problem**:
  - Single-server systems go completely offline if a server, network, or power source fails.
  - Manual server setup is slow and causes configuration errors.
- **Our Goal**: Build a two-site automated backup & failover system controlled from a web dashboard.

**What to Say (30 seconds):**
> "Assalam-o-Alaikum. Our SNA project solves a common problem: if a company runs its website and database in only one location and that site crashes, the whole business stops. So we designed a **two-site virtual data center** where **Site B** automatically acts as a live backup for **Site A**, controlled through our own web dashboard."

---

## Slide 2: Two-Site Network Architecture
**Insert Image:** `docs/diagrams/network-topology.svg`

**Slide Bullets:**
- **Site A (Primary Data Center)**: Subnet `10.10.0.0/24` (runs live users & primary database)
- **Site B (Backup / DR Site)**: Subnet `10.20.0.0/24` (standby cluster ready to take over)
- **WireGuard VPN (`wg0`)**: Encrypted tunnel (`172.31.0.1 <-> 172.31.0.2`) connecting Site A & Site B
- **Edge Load Balancer (HAProxy)**: Single VIP `192.168.100.10` directs traffic to the active site

**What to Say (45 seconds):**
> "Here is our network diagram. We isolated Site A on subnet `10.10.0.0/24` and Site B on `10.20.0.0/24` using Hyper-V virtual switches. Both sites talk securely through an encrypted WireGuard VPN tunnel. At the front, HAProxy acts like a traffic controller—sending all users to Site A normally, and shifting traffic to Site B if Site A goes down."

---

## Slide 3: How It Is Automated (No Manual Clicking)
**Slide Bullets:**
- **Terraform (`terraform/`)**: Creates virtual switches, VMs, and cloud-init network settings from code
- **Ansible (`ansible/`)**: Installs VPN, firewall rules (`nftables`), Kubernetes (`RKE2`), and HAProxy automatically
- **Argo CD GitOps (`gitops/`)**: Deploys monitoring (Prometheus), backups (Velero + MinIO), and PostgreSQL replication

**What to Say (35 seconds):**
> "Instead of creating and configuring every Linux server by hand, everything is automated from Git code. Terraform creates the Hyper-V virtual machines, Ansible configures the VPN and Kubernetes clusters, and Argo CD keeps applications and database replication synced across both sites."

---

## Slide 4: Backup, Replication & Disaster Recovery Flow
**Insert Image:** `docs/diagrams/dr-failover-flow.svg`

**Slide Bullets:**
- **Continuous Sync**: Database logs (CloudNativePG), object backups (Velero/MinIO), and cluster state (`etcd`) copy from Site A to Site B
- **Failover Steps**:
  1. Site A outage detected -> Admin confirms failover with security token
  2. Site B standby database is promoted to Primary (Read/Write)
  3. HAProxy switches user traffic (`192.168.100.10`) to Site B
- **Key Metrics**: **RTO** (Recovery Time) & **RPO** (Data Loss Window)

**What to Say (45 seconds):**
> "For disaster recovery, Site A continuously replicates its database and backups over to Site B. During a failover, an Admin confirms the switch in our dashboard, Site B's database is promoted to primary, and HAProxy routes all users to Site B. We track two key metrics: **RTO**, which is how fast we recover, and **RPO**, which is how recent our backup data is."

---

## Slide 5: Custom DR Web Dashboard & Security
**Slide Bullets:**
- **Backend**: Python **FastAPI** + SQLAlchemy + Alembic migrations
- **Frontend**: **React + TypeScript + Tailwind CSS** + Recharts graphs
- **Security & RBAC**:
  - `bcrypt` password hashing + JWT login + Password Change / Recovery
  - 3 roles: **Admin** (failover), **Operator** (backups), **Viewer** (read-only)
  - Every action recorded in an **Audit Log**

**What to Say (35 seconds):**
> "To manage all of this easily, we built our own full-stack web dashboard using React and Python FastAPI. It uses role-based access control: Viewers can only monitor, Operators can run backups, and only Admins with a secret confirmation token can trigger site failover. Every single action is saved in an Audit Log."

---

## Slide 6: Live Demo, Testing & Conclusion
**Slide Bullets:**
- **Automated Verification**:
  - Backend `pytest`: **7/7 tests passed** (Auth, RBAC, Backups, DR Failover, Password Flows)
  - Frontend `Vitest` + TypeScript build: **7/7 tests passed**
  - GitHub Actions CI/CD validates all 36 YAML files & tests on every push
- **Live Demo Flow** (`http://127.0.0.1:5173`):
  1. Sign in as **Admin** -> show **Overview** & **Topology**
  2. Click **Backup Now** -> trigger **Failover to Site B** -> view **RTO/RPO Chart** & **Audit Log**

**What to Say (30 seconds + switch to browser):**
> "We tested the backend and frontend thoroughly with automated unit tests (`7/7` passing on both) and pushed the complete repository to GitHub with CI/CD. Now I will show you a quick live demo of login, taking a backup, failing over from Site A to Site B, and checking the audit log. Thank you!"
