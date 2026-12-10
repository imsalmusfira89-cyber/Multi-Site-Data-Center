<#
.SYNOPSIS
    Destroys all Hyper-V VMs, virtual switches, VHDX differencing disks, and cloud-init ISOs.
.DESCRIPTION
    Runs `terraform destroy -auto-approve` and ensures any leftover VHDX, ISO, and generated
    inventory/kubeconfig files are deleted so host disk space is fully reclaimed.
#>
[CmdletBinding()]
param(
    [switch]$DeleteBaseImage,
    [string]$TfVarsFile = "terraform.tfvars"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$TfDir = Join-Path $RepoRoot "terraform"
$TfVarsPath = Join-Path $TfDir $TfVarsFile

function Get-TfVarValue {
    param([string]$FilePath, [string]$Key, [string]$DefaultValue)
    if (-not (Test-Path $FilePath)) { return $DefaultValue }
    $line = Get-Content $FilePath | Where-Object { $_ -match "^\s*$Key\s*=\s*""([^""]+)""" } | Select-Object -First 1
    if ($line -and $line -match "^\s*$Key\s*=\s*""([^""]+)""") {
        return ($matches[1] -replace '\\\\', '\')
    }
    return $DefaultValue
}

$VhdxDir = Get-TfVarValue -FilePath $TfVarsPath -Key "vhdx_dir" -DefaultValue "C:\HyperV\vhdx"
$IsoDir = Get-TfVarValue -FilePath $TfVarsPath -Key "iso_dir" -DefaultValue "C:\HyperV\isos"
$BaseImagePath = Get-TfVarValue -FilePath $TfVarsPath -Key "base_image_path" -DefaultValue "C:\HyperV\base-images\ubuntu-24.04-base.vhdx"

Write-Host "=== Destroying Multi-Site Platform ===" -ForegroundColor Red

if (Get-Command "terraform" -ErrorAction SilentlyContinue) {
    Push-Location $TfDir
    try {
        if (Test-Path ".terraform") {
            & terraform destroy -auto-approve
            if ($LASTEXITCODE -ne 0) {
                Write-Warning "terraform destroy returned exit code $LASTEXITCODE; continuing disk cleanup."
            }
        }
    } finally {
        Pop-Location
    }
} else {
    Write-Warning "Terraform not found in PATH; skipping terraform destroy and cleaning local files."
}

Write-Host "[Cleanup] Removing differencing VHDX and cloud-init ISO files..." -ForegroundColor Yellow
if (Test-Path $VhdxDir) {
    Get-ChildItem -Path $VhdxDir -Filter "*.vhdx" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}
if (Test-Path $IsoDir) {
    Get-ChildItem -Path $IsoDir -Filter "*-cidata.iso" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}

if ($DeleteBaseImage -and (Test-Path $BaseImagePath)) {
    Write-Host "[Cleanup] Removing base image $BaseImagePath..." -ForegroundColor Yellow
    Remove-Item -Force -Path $BaseImagePath -ErrorAction SilentlyContinue
}

Remove-Item -Recurse -Force -ErrorAction SilentlyContinue (Join-Path $TfDir ".generated")
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue (Join-Path $RepoRoot "ansible\.kube")
Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $RepoRoot "ansible\inventory\hosts.generated.yml")

Write-Host "Cleanup complete. All VM differencing disks, ISOs, and generated configs removed." -ForegroundColor Green
