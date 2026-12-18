Write-Host "=== Check Hanging Processes ==="
Get-Process | Where-Object { $_.ProcessName -match "DisplaySwitch|pnputil|cmd|Virtual" } | Select-Object Id, ProcessName, Responding

Write-Host "`n=== Display Devices ==="
Get-PnpDevice -Class Display | Select-Object Status, FriendlyName, InstanceId

Write-Host "`n=== Monitor Devices ==="
Get-PnpDevice -Class Monitor | Select-Object Status, FriendlyName, InstanceId

Write-Host "`n=== Screens ==="
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.Screen]::AllScreens | Format-Table DeviceName, Primary, Bounds
