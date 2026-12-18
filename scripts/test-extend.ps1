Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class DisplayConfigTest {
    [DllImport("user32.dll")]
    public static extern int SetDisplayConfig(
        uint numPathArrayElements,
        IntPtr pathArray,
        uint numModeInfoArrayElements,
        IntPtr modeInfoArray,
        uint flags
    );

    public const uint SDC_APPLY = 0x00000080;
    public const uint SDC_TOPOLOGY_EXTEND = 0x00000004;

    public static int Extend() {
        return SetDisplayConfig(0, IntPtr.Zero, 0, IntPtr.Zero, SDC_APPLY | SDC_TOPOLOGY_EXTEND);
    }
}
"@

$res = [DisplayConfigTest]::Extend()
Write-Host "SetDisplayConfig Extend result: $res"

Start-Sleep -Seconds 2
Add-Type -AssemblyName System.Windows.Forms
Write-Host "`n=== Screens ==="
[System.Windows.Forms.Screen]::AllScreens | Format-Table DeviceName, Primary, Bounds
