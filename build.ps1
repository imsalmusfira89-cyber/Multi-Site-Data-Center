<#
.SYNOPSIS
    Builds the complete Multi-Site Platform from code (Terraform + Ansible + k3s + Web App).
.DESCRIPTION
    1. Provisions 3 Hyper-V Internal switches and 5 Ubuntu 24.04 VMs via Terraform.
    2. Configures router-lb (routing + NAT + HAProxy) and installs k3s on Site A and Site B via WSL2 Ansible.
    3. Deploys the stateless HA web app (2 replicas per site) on both clusters.
#>
[CmdletBinding()]
param(
    [switch]$PlanOnly,
    [switch]$SkipInfra,
    [string]$WslDistro = "Ubuntu-24.04",
    [string]$TfVarsFile = "terraform.tfvars"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$TfDir = Join-Path $RepoRoot "terraform"
$TfVarsPath = Join-Path $TfDir $TfVarsFile

function Convert-ToWslPath {
    param([Parameter(Mandatory)][string]$WindowsPath)
    $normalized = $WindowsPath -replace '\\', '/'
    if ($normalized -match '^([A-Za-z]):/(.*)$') {
        return "/mnt/$($matches[1].ToLower())/$($matches[2])"
    }
    throw "Cannot convert path to WSL format: $WindowsPath"
}

Write-Host "=== Multi-Site HA Platform Builder (v2 Simple) ===" -ForegroundColor Green

foreach ($tool in @("terraform", "wsl")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        throw "Required tool '$tool' was not found in PATH."
    }
}

if (-not (Test-Path $TfVarsPath)) {
    throw "Missing $TfVarsPath. Copy terraform\terraform.tfvars.example to terraform\terraform.tfvars and fill in your values."
}

# Check free disk space on C:
$driveC = Get-PSDrive -Name C -ErrorAction SilentlyContinue
if ($driveC) {
    $freeGb = [math]::Round($driveC.Free / 1GB, 2)
    Write-Host "[Storage] Free space on C: $freeGb GB" -ForegroundColor Cyan
    if ($freeGb -lt 6) {
        Write-Warning "Low disk space ($freeGb GB free). Recommended at least 6-8 GB free for running VMs."
    }
}

if (-not $SkipInfra) {
    Write-Host "[1/3] Running Terraform (Hyper-V switches, thin VHDXs, cloud-init ISOs, VMs)..." -ForegroundColor Cyan
    Push-Location $TfDir
    try {
        & terraform init -upgrade=false
        if ($LASTEXITCODE -ne 0) { throw "Terraform init failed." }

        & terraform validate
        if ($LASTEXITCODE -ne 0) { throw "Terraform validate failed." }

        if ($PlanOnly) {
            & terraform plan
            exit $LASTEXITCODE
        }

        & terraform apply -auto-approve
        if ($LASTEXITCODE -ne 0) { throw "Terraform apply failed." }
    } finally {
        Pop-Location
    }

    Write-Host "Waiting 40 seconds for cloud-init network initialization on all 5 VMs..." -ForegroundColor Yellow
    Start-Sleep -Seconds 40
}

$WslRepoRoot = Convert-ToWslPath -WindowsPath $RepoRoot
Write-Host "[2/3] Configuring router-lb, k3s clusters, and deploying web apps via Ansible in WSL..." -ForegroundColor Cyan
wsl -d $WslDistro -- bash -lc "cd '$WslRepoRoot/ansible' && INV=inventory/hosts.yml && [ -f inventory/hosts.generated.yml ] && INV=inventory/hosts.generated.yml && ansible-playbook -i \"\$INV\" playbooks/site.yml"
if ($LASTEXITCODE -ne 0) {
    throw "Ansible playbook failed with exit code $LASTEXITCODE"
}

Write-Host "[3/3] Deployment Complete!" -ForegroundColor Green
Write-Host "Web App (via HAProxy) : http://192.168.100.10"
Write-Host "HAProxy Stats Page    : http://192.168.100.10:8404/stats"
Write-Host "Site A Kubeconfig     : ansible\.kube\config-site-a.yaml"
Write-Host "Site B Kubeconfig     : ansible\.kube\config-site-b.yaml"
