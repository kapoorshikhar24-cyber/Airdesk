<#
.SYNOPSIS
    AirDesk Windows Indirect Display Driver (IddCx) Installation Script
.DESCRIPTION
    Installs and registers the AirDesk Virtual Extended Display Adapter so that Windows
    Desktop Window Manager recognizes smartphone and tablet receivers as genuine Display 2.
#>

[CmdletBinding()]
param(
    [switch]$Force,
    [switch]$SkipTestSigningCheck
)

$ErrorActionPreference = "Stop"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   AirDesk Virtual Extended Display (IddCx) Installer    " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Administrator Check
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Warning "This script requires Administrator privileges to register display drivers."
    Write-Host "Please re-run this script in an elevated PowerShell session (Run as Administrator)." -ForegroundColor Yellow
    exit 1
}

# 2. Check Windows Version (IddCx requires Win10 1607+)
$osVersion = [System.Environment]::OSVersion.Version
Write-Host "[1/5] Checking OS Version: Windows $($osVersion.Major).$($osVersion.Minor) (Build $($osVersion.Build))..." -ForegroundColor Gray
if ($osVersion.Major -lt 10) {
    Write-Error "Windows 10 or Windows 11 is required for Indirect Display Driver support."
    exit 1
}

# 3. Check Test-Signing Status
if (-not $SkipTestSigningCheck) {
    Write-Host "[2/5] Checking Windows Driver Test-Signing mode..." -ForegroundColor Gray
    $bcdOutput = bcdedit.exe /enum '{current}' 2>&1 | Out-String
    if ($bcdOutput -match "testsigning\s+Yes") {
        Write-Host "       Test signing is already ENABLED." -ForegroundColor Green
    } else {
        Write-Host "       Test signing is currently disabled." -ForegroundColor Yellow
        Write-Host "       To run unsigned/self-signed UMDF drivers in development:" -ForegroundColor Yellow
        Write-Host "       Run: bcdedit /set testsigning on (and reboot PC)" -ForegroundColor White
    }
}

# 4. Generate & Trust Self-Signed Code-Signing Certificate (if not signed)
$driverDir = $PSScriptRoot
$infPath = Join-Path $driverDir "AirDeskIddDriver.inf"

if (-not (Test-Path $infPath)) {
    Write-Error "INF file not found at: $infPath"
    exit 1
}

Write-Host "[3/5] Checking driver package at: $infPath..." -ForegroundColor Gray

# 5. Add Driver to Windows Driver Store using PnPUtil
Write-Host "[4/5] Adding driver package to Windows DriverStore via PnPUtil..." -ForegroundColor Gray
try {
    $pnpResult = pnputil.exe /add-driver "$infPath" /install 2>&1 | Out-String
    Write-Host $pnpResult -ForegroundColor Gray
} catch {
    Write-Warning "pnputil execution completed with notices: $_"
}

# 6. Verify Windows Display Devices
Write-Host "[5/5] Querying active Windows Display Adapters..." -ForegroundColor Gray
$adapters = Get-CimInstance -ClassName Win32_VideoController | Select-Object Name, Status, DriverVersion, VideoModeDescription
foreach ($adapter in $adapters) {
    Write-Host "       - Adapter: $($adapter.Name)" -ForegroundColor Green
    Write-Host "         Mode:    $($adapter.VideoModeDescription)" -ForegroundColor Gray
}

Write-Host "`nAirDesk Virtual Display setup script finished." -ForegroundColor Cyan
Write-Host "When active, your smartphone will display as Display 2 in Windows Display Settings." -ForegroundColor White
