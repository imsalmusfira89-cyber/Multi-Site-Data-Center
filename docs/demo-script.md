# Live Class Demo Script (Step-by-Step)

Run these steps once `.\build.ps1` has completed on your Windows Hyper-V + WSL2 host.

---

## Step 1: Verify Normal Multi-Site State (Site A Active)
1. Open Chrome and navigate to:
   - App: `http://192.168.100.10`
   - HAProxy Stats: `http://192.168.100.10:8404/stats`
2. **Expected Result**:
   - Main page displays **"Served by Site A"** (`10.10.0.0/24`) and a Pod name. Refreshing alternates between the two Site A pods.
   - HAProxy stats page shows `site-a-server` and `site-a-worker` **UP (green)**, and `site-b-server` and `site-b-worker` **UP (blue/backup)**.

---

## Step 2: Pod Failure Test (Self-Healing Inside Site A)
1. In **WSL2**, list Site A pods and delete one of them:
   ```bash
   export KUBECONFIG=ansible/.kube/config-site-a.yaml
   kubectl get pods -n web-app -o wide
   kubectl delete pod -n web-app $(kubectl get pods -n web-app -o jsonpath='{.items[0].metadata.name}')
   ```
2. Immediately refresh `http://192.168.100.10` in Chrome.
3. **Expected Result**:
   - The website **never goes down** because the second replica keeps serving `"Served by Site A"`.
   - Within seconds, Kubernetes `Deployment` creates a replacement pod (`kubectl get pods -n web-app` returns `2/2 Running`).

---

## Step 3: Full Site A Outage (Automatic Failover to Site B)
1. In **Admin PowerShell**, power off both Site A VMs to simulate a complete Site A failure:
   ```powershell
   Stop-VM -Name "site-a-server", "site-a-worker" -TurnOff
   ```
2. Wait ~5 seconds (HAProxy runs `check inter 2s fall 2`), then refresh `http://192.168.100.10` and `http://192.168.100.10:8404/stats`.
3. **Expected Result**:
   - HAProxy marks `site-a-server` and `site-a-worker` **DOWN (red)** on `:8404/stats`.
   - `http://192.168.100.10` now automatically displays **"Served by Site B"** (`10.20.0.0/24`).
4. Recover Site A when ready:
   ```powershell
   Start-VM -Name "site-a-server", "site-a-worker"
   ```
   Once Site A passes two `rise 2` health checks, traffic switches back to **"Served by Site A"**.

---

## Step 4: Destroy & Rebuild From Code
1. In **Admin PowerShell**, tear down all VMs, switches, differencing VHDXs, and seed ISOs:
   ```powershell
   .\destroy.ps1
   ```
2. Verify Hyper-V Manager shows no leftover VMs and `C:\HyperV\vhdx\` is empty.
3. Rebuild the entire platform from code:
   ```powershell
   .\build.ps1
   ```
4. **Expected Result**: All 5 VMs, both k3s clusters, HAProxy, and the `"Served by Site A"` web app return cleanly without manual configuration.
