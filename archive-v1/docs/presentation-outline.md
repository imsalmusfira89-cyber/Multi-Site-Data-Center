# Presentation Deck Outline (12 Slides)

1. **Title Slide**: Virtualized Data Center & Disaster Recovery System with Automated Infrastructure Management.
2. **Problem Statement & Objectives**: Eliminating single-site SPOFs and manual disaster recovery runbooks through full-stack automation.
3. **Network & Hyper-V Architecture**: `sw-site-a` (`10.10.0.0/24`), `sw-site-b` (`10.20.0.0/24`), `sw-mgmt` (`192.168.100.0/24`), WireGuard (`172.31.0.1 <-> .2`), HAProxy/keepalived VIP (`192.168.100.10`).
4. **Why Two Clusters Instead of One Stretched Cluster**: etcd Raft quorum latency, split-brain prevention, and blast-radius isolation.
5. **Infrastructure-as-Code (Terraform + Cloud-Init)**: Differencing VHDX disks, `taliesins/hyperv`, automated seed ISOs, dynamic scaling (`ScaledDown` vs `Full HA`).
6. **Configuration Management (Ansible + Drift Check)**: Idempotent `common`, `routers`, `kubernetes`, `loadbalancer` roles, Vault secrets, and `drift_check.yml`.
7. **Kubernetes Platform & GitOps (RKE2 + Argo CD)**: `kube-vip`, MetalLB, `ingress-nginx`, `cert-manager`, Longhorn, Prometheus/Alertmanager, Loki.
8. **Data Protection & Database Replication**: etcd cross-site sync, MinIO + Velero scheduled backups, CloudNativePG primary/standby WAL shipping.
9. **Custom DR Control Plane (FastAPI + React/TypeScript)**: JWT + RBAC (`admin`, `operator`, `viewer`), REST OpenAPI docs, audit log, live UI demo.
10. **Security Hardening**: Default-deny NetworkPolicies, least-privilege RBAC, non-root read-only containers, TLS certs, confirmation tokens.
11. **Failure Testing, RTO/RPO Results & CI/CD**: Live results of T1–T5 failure drills and GitHub Actions validation pipeline.
12. **Challenges, Lessons Learned & Q&A**: OneDrive/VHDX isolation, CRLF prevention, WSL2-to-Hyper-V routing.
