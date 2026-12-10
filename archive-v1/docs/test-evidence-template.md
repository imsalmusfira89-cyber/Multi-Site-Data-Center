# Failure Testing & RTO/RPO Evidence Guide

Run each drill on the live Hyper-V lab environment, capture timestamps with `Measure-Command` / `date -u`, take screenshots of the dashboard + `kubectl` output, and record your observed metrics in the summary table below.

---

## Drill Procedures

### Test 1: Control-Plane Node Failure (Full HA 3-CP Mode)
1. **Inject Fault (PowerShell)**: `Stop-VM -Name "site-a-cp-01" -TurnOff`
2. **Observe**:
   - `kube-vip` transfers VIP `10.10.0.10` to `site-a-cp-02` within ~5 seconds.
   - `kubectl --kubeconfig ansible/.kube/raw-site-a.yaml get nodes` continues responding.
   - Prometheus alert `KubernetesNodeDown` triggers in Alertmanager.
3. **Recover**: `Start-VM -Name "site-a-cp-01"`

### Test 2: Worker Node Failure
1. **Inject Fault (PowerShell)**: `Stop-VM -Name "site-a-wk-01" -TurnOff`
2. **Observe**:
   - `PodDisruptionBudget` ensures at least 1 replica of `sna-backend` and `sna-frontend` stays available (on `site-a-wk-02` in HA mode).
   - Pods on failed worker transition to `Terminating` / reschedule after `pod-eviction-timeout`.
3. **Recover**: `Start-VM -Name "site-a-wk-01"`

### Test 3: WireGuard VPN Tunnel Failure
1. **Inject Fault (WSL -> Router A)**: `ssh hp@192.168.100.11 "sudo systemctl stop wg-quick@wg0"`
2. **Observe**:
   - Cross-site ping `10.10.0.11 -> 10.20.0.11` stops; both clusters remain 100% healthy independently (no etcd split-brain!).
   - `minio-cross-site-mirror` and `etcd-snapshot-sync` log temporary peer unreachable errors without crashing local workloads.
3. **Recover**: `ssh hp@192.168.100.11 "sudo systemctl start wg-quick@wg0"` and verify `sudo wg show wg0`.

### Test 4: Full Site A Failure & Cross-Site DR Failover
1. **Pre-check**: Record current timestamp and insert a timestamped test audit row or backup on Site A.
2. **Inject Fault (PowerShell)**:
   ```powershell
   Get-VM -Name "site-a-*" | Stop-VM -TurnOff
   ```
3. **Execute Failover**:
   - Promote Site B CloudNativePG standby: `bash gitops/infrastructure/cnpg/promote-standby.sh`
   - Switch HAProxy active backend (or via Dashboard DR page): `ssh hp@192.168.100.5 "sudo /usr/local/bin/failover-switch.sh site-b"`
   - Measure elapsed time until `curl -sk https://192.168.100.10/api/healthz` returns `{"status":"ok"}`.
4. **Compute RTO & RPO**:
   - `RTO = T_service_restored_on_site_b - T_site_a_failure`
   - `RPO = T_last_replicated_wal_or_backup - T_site_a_failure`

### Test 5: Complete Destroy & Automated Rebuild
1. **Destroy (PowerShell)**:
   ```powershell
   Measure-Command { .\build.ps1 -Destroy }
   ```
2. **Rebuild (PowerShell)**:
   ```powershell
   Measure-Command { .\build.ps1 -ScaledDown }
   ```
3. **Verify**: `ansible-playbook playbooks/drift_check.yml` passes with `failed=0`, Argo CD apps report `Synced / Healthy`, and dashboard loads at `https://192.168.100.10`.

---

## Test Evidence Summary Table (Fill During Live Lab Execution)

| Drill ID | Failure Scenario | Expected Behavior | Measured RTO | Measured RPO | Pass/Fail | Screenshot Ref |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **T1** | Control-plane node `site-a-cp-01` power off | `kube-vip` fails over API VIP; cluster stays reachable | _Pending lab run_ | 0 s | _Pending_ | `docs/evidence/t1.png` |
| **T2** | Worker node `site-a-wk-01` power off | PDB preserves API/UI availability; pods reschedule | _Pending lab run_ | 0 s | _Pending_ | `docs/evidence/t2.png` |
| **T3** | WireGuard `wg0` stopped | Both sites run independently without split-brain; sync resumes on restart | _Pending lab run_ | Sync interval | _Pending_ | `docs/evidence/t3.png` |
| **T4** | Full Site A outage -> failover to Site B | CNPG promoted, HAProxy routes `192.168.100.10` to Site B | _Pending lab run_ | _Pending lab run_ | _Pending_ | `docs/evidence/t4.png` |
| **T5** | `build.ps1 -Destroy` then full rebuild | Infrastructure, K8s, GitOps, and app rebuilt cleanly from code | _Pending lab run_ | N/A | _Pending_ | `docs/evidence/t5.png` |
