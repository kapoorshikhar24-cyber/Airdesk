$dev = Get-CimInstance Win32_PnPEntity | Where-Object { $_.Name -match "Virtual Display" }
$dev | Format-List Name, DeviceID, Status, ConfigManagerErrorCode, Present, Service
