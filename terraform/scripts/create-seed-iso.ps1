param(
    [Parameter(Mandatory)][string]$GeneratedDir,
    [Parameter(Mandatory)][string]$OutputIso,
    [string]$WslDistro = "Ubuntu-24.04"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Convert-ToWslPath {
    param([string]$WinPath)
    $resolved = (Resolve-Path $WinPath).Path -replace '\\', '/'
    if ($resolved -match '^([A-Za-z]):/(.*)$') {
        return "/mnt/$($matches[1].ToLower())/$($matches[2])"
    }
    throw "Cannot convert path: $WinPath"
}

$IsoParent = Split-Path -Parent $OutputIso
if (-not (Test-Path $IsoParent)) {
    New-Item -ItemType Directory -Force -Path $IsoParent | Out-Null
}

$WslGenDir = Convert-ToWslPath -WinPath $GeneratedDir
$IsoParentNorm = ($IsoParent -replace '\\', '/')
if ($IsoParentNorm -match '^([A-Za-z]):/(.*)$') {
    $WslIsoParent = "/mnt/$($matches[1].ToLower())/$($matches[2])"
} else {
    throw "Cannot convert ISO parent path: $IsoParent"
}
$IsoFileName = Split-Path -Leaf $OutputIso
$WslOutIso = "$WslIsoParent/$IsoFileName"

$cmd = "cloud-localds -N '$WslGenDir/network-config' '$WslOutIso' '$WslGenDir/user-data' '$WslGenDir/meta-data'"
wsl -d $WslDistro -- bash -lc $cmd
if ($LASTEXITCODE -ne 0) {
    throw "Failed to generate cloud-init seed ISO at $OutputIso"
}
Write-Host "Created cloud-init ISO: $OutputIso"
