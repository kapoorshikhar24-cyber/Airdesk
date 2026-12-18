<#
.SYNOPSIS
    AirDesk Windows Indirect Display Driver (IddCx) Removal Script
#>

[CmdletBinding()]
param()

$ErrorActionPreference = "Continue"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   AirDesk Virtual Display (IddCx) Uninstaller           " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Warning "Administrator privileges required to uninstall display drivers."
    exit 1
}

Write-Host "Searching for AirDesk drivers in DriverStore..." -ForegroundColor Gray
$publishedDrivers = pnputil.exe /enum-drivers | Out-String

if ($publishedDrivers -match "AirDeskIddDriver\.inf") {
    Write-Host "Found AirDesk driver in DriverStore. Removing..." -ForegroundColor Yellow
    # Extract oemXX.inf
    $match = [regex]::Match($publishedDrivers, "(oem\d+\.inf)[\s\S]*?AirDeskIddDriver\.inf")
    if ($match.Success) {
        $oemInf = $match.Groups[1].Value
        Write-Host "Removing $oemInf..." -ForegroundColor Gray
        pnputil.exe /delete-driver $oemInf /uninstall /force
        Write-Host "AirDesk driver successfully uninstalled." -ForegroundColor Green
    }
} else {
    Write-Host "AirDesk driver is not currently installed in DriverStore." -ForegroundColor Gray
}

Write-Host "Driver cleanup complete." -ForegroundColor Cyan
