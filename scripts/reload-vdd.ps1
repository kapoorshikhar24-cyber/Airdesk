$pipe = New-Object System.IO.Pipes.NamedPipeClientStream(".", "MTTVirtualDisplayPipe", [System.IO.Pipes.PipeDirection]::InOut)
$pipe.Connect(3000)
$writer = New-Object System.IO.StreamWriter($pipe)

$encoding = [System.Text.Encoding]::Unicode # UTF-16LE
$writer = New-Object System.IO.StreamWriter($pipe, $encoding)
$writer.AutoFlush = $true

Write-Host "Sending SETDISPLAYCOUNT 1 (UTF-16LE)..."
$writer.WriteLine("SETDISPLAYCOUNT 1")

Start-Sleep -Milliseconds 500

Write-Host "Sending RELOAD_DRIVER (UTF-16LE)..."
$writer.WriteLine("RELOAD_DRIVER")
Write-Host "Sent RELOAD_DRIVER successfully to \\.\pipe\MTTVirtualDisplayPipe!"

$pipe.Close()

Start-Sleep -Seconds 2
Add-Type -AssemblyName System.Windows.Forms
Write-Host "`n=== Current Screens ===" -ForegroundColor Cyan
[System.Windows.Forms.Screen]::AllScreens | Format-Table DeviceName, Primary, Bounds
