<#
.SYNOPSIS
    One-command build and lifecycle orchestrator for the Multi-Site Virtualized Data Center.
.DESCRIPTION
    Executes Terraform on Windows (against local Hyper-V via WinRM) and invokes Ansible + GitOps
    inside WSL2 Ubuntu 24.04. Supports scaled-down (1 CP + 1 Worker per site) or full HA (3 CP + 2 Worker per site).
#>
[CmdletBinding()]
param(
    [switch]$ScaledDown,
    [switch]$PlanOnly,
    [switch]$Destroy,
    [switch]$SkipInfra,
    [switch]$SkipApps,
    [string]$WslDistro = "Ubuntu-24.04",
    [string]$TfVarsFile = "terraform.tfvars"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$TfDir = Join-Path $RepoRoot "terraform"

function Convert-ToWslPath {
    param([Parameter(Mandatory)][string]$WindowsPath)
    $normalized = $WindowsPath -replace '\\', '/'
    if ($normalized -match '^([A-Za-z]):/(.*)$') {
        $drive = $matches[1].ToLower()
        $rest = $matches[2]
        return "/mnt/$drive/$rest"
    }
    throw "Cannot convert path to WSL format: $WindowsPath"
}

function Invoke-WslCommand {
    param([Parameter(Mandatory)][string]$Command)
    Write-Host "[WSL] $Command" -ForegroundColor Cyan
    wsl -d $WslDistro -- bash -lc $Command
    if ($LASTEXITCODE -ne 0) {
        throw "WSL command failed with exit code $LASTEXITCODE"
    }
}

Write-Host "=== SNA Multi-Site DR Platform Orchestrator ===" -ForegroundColor Green

foreach ($tool in @("terraform", "wsl")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        throw "Required tool '$tool' not found in PATH."
    }
}

$WslRepoRoot = Convert-ToWslPath -WindowsPath $RepoRoot
$TfVarsPath = Join-Path $TfDir $TfVarsFile

if (-not (Test-Path $TfVarsPath)) {
    throw "Missing $TfVarsPath. Copy terraform\terraform.tfvars.example to terraform\terraform.tfvars and fill in your SSH key and WinRM credentials."
}

$ScaleArgs = @()
if ($ScaledDown) {
    Write-Host "[Mode] Scaled-Down topology (1 control-plane + 1 worker per site)" -ForegroundColor Yellow
    $ScaleArgs = @("-var=control_plane_count=1", "-var=worker_count=1")
} else {
    Write-Host "[Mode] Full topology from $TfVarsFile" -ForegroundColor Yellow
}

if ($Destroy) {
    Write-Host "[Step 1/1] Destroying Hyper-V infrastructure..." -ForegroundColor Red
    Push-Location $TfDir
    try {
        & terraform destroy -auto-approve @ScaleArgs
        if ($LASTEXITCODE -ne 0) { throw "Terraform destroy failed." }
    } finally {
        Pop-Location
    }
    Write-Host "Infrastructure destroyed cleanly." -ForegroundColor Green
    exit 0
}

if (-not $SkipInfra) {
    Write-Host "[Step 1/4] Provisioning Hyper-V infrastructure with Terraform..." -ForegroundColor Cyan
    Push-Location $TfDir
    try {
        & terraform init -upgrade=false
        if ($LASTEXITCODE -ne 0) { throw "Terraform init failed." }

        & terraform validate
        if ($LASTEXITCODE -ne 0) { throw "Terraform validate failed." }

        if ($PlanOnly) {
            & terraform plan @ScaleArgs
            exit $LASTEXITCODE
        }

        & terraform apply -auto-approve @ScaleArgs
        if ($LASTEXITCODE -ne 0) { throw "Terraform apply failed." }
    } finally {
        Pop-Location
    }

    Write-Host "Waiting 45 seconds for cloud-init network boot on all VMs..." -ForegroundColor Yellow
    Start-Sleep -Seconds 45
}

Write-Host "[Step 2/4] Running Ansible configuration playbooks in WSL..." -ForegroundColor Cyan
Invoke-WslCommand "cd '$WslRepoRoot/ansible' && INV=inventory/hosts.yml && [ -f inventory/hosts.generated.yml ] && INV=inventory/hosts.generated.yml && ansible-playbook -i \"\$INV\" playbooks/site.yml"

Write-Host "[Step 3/4] Running configuration drift verification..." -ForegroundColor Cyan
Invoke-WslCommand "cd '$WslRepoRoot/ansible' && INV=inventory/hosts.yml && [ -f inventory/hosts.generated.yml ] && INV=inventory/hosts.generated.yml && ansible-playbook -i \"\$INV\" playbooks/drift_check.yml"

if (-not $SkipApps) {
    Write-Host "[Step 4/4] Bootstrapping Argo CD & GitOps platform apps..." -ForegroundColor Cyan
    Invoke-WslCommand "cd '$WslRepoRoot' && bash gitops/bootstrap/install-argocd.sh"
}

Write-Host "=== Deployment Complete ===" -ForegroundColor Green
Write-Host "Site A API VIP : https://10.10.0.10:6443"
Write-Host "Site B API VIP : https://10.20.0.10:6443"
Write-Host "DR Dashboard   : https://192.168.100.10"
