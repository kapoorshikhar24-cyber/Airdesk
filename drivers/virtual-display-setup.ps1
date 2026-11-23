<#
.SYNOPSIS
    AirDesk Virtual Display Driver Setup & Management Script
.DESCRIPTION
    Checks display configuration, enumerates active display monitors via Windows APIs,
    and configures resolution parameters for virtual display streaming.
#>

param(
    [ValidateSet("Status", "ListMonitors", "CheckCapabilities")]
    [string]$Action = "ListMonitors"
)

Add-Type -AssemblyName System.Windows.Forms

function Get-DisplayMonitors {
    Write-Host "=== AirDesk Display Subsystem Diagnostics ===" -ForegroundColor Cyan
    $screens = [System.Windows.Forms.Screen]::AllScreens
    $i = 1
    foreach ($screen in $screens) {
        $isPrimary = if ($screen.Primary) { "(Primary Monitor)" } else { "(Secondary / Extended)" }
        Write-Host "Monitor $($i): $($screen.DeviceName) $isPrimary" -ForegroundColor Green
        Write-Host "  Resolution: $($screen.Bounds.Width) x $($screen.Bounds.Height)"
        Write-Host "  Virtual Position: Left=$($screen.Bounds.Left), Top=$($screen.Bounds.Top)"
        Write-Host "  BitsPerPixel: $($screen.BitsPerPixel)"
        $i++
    }
}

function Check-IDDCapabilities {
    Write-Host "Checking Windows Indirect Display Driver (IddCx) subsystem..." -ForegroundColor Cyan
    $os = Get-CimInstance Win32_OperatingSystem
    Write-Host "Windows Version: $($os.Caption) build $($os.BuildNumber)"
    
    # Check for PnP display adapters
    $adapters = Get-CimInstance Win32_VideoController
    Write-Host "Video Controllers detected:" -ForegroundColor Yellow
    foreach ($adapter in $adapters) {
        Write-Host " - $($adapter.Name) (Driver: $($adapter.DriverVersion), Status: $($adapter.Status))"
    }
}

switch ($Action) {
    "ListMonitors" { Get-DisplayMonitors }
    "CheckCapabilities" { Check-IDDCapabilities }
    "Status" {
        Get-DisplayMonitors
        Check-IDDCapabilities
    }
}
