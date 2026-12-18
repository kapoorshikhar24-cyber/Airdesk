Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class DisplayEnum {
    [DllImport("user32.dll", CharSet = CharSet.Ansi)]
    public static extern bool EnumDisplayDevices(string lpDevice, uint iDevNum, ref DISPLAY_DEVICE lpDisplayDevice, uint dwFlags);

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public struct DISPLAY_DEVICE {
        public int cb;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
        public string DeviceName;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)]
        public string DeviceString;
        public int StateFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)]
        public string DeviceID;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)]
        public string DeviceKey;
    }

    public const int DISPLAY_DEVICE_ATTACHED_TO_DESKTOP = 0x00000001;
    public const int DISPLAY_DEVICE_PRIMARY_DEVICE      = 0x00000004;
}
"@

for ($i = 0; ; $i++) {
    $d = New-Object DisplayEnum+DISPLAY_DEVICE
    $d.cb = [System.Runtime.InteropServices.Marshal]::SizeOf($d)
    if (-not [DisplayEnum]::EnumDisplayDevices($null, $i, [ref]$d, 0)) { break }
    
    $attached = ($d.StateFlags -band [DisplayEnum]::DISPLAY_DEVICE_ATTACHED_TO_DESKTOP) -ne 0
    $primary  = ($d.StateFlags -band [DisplayEnum]::DISPLAY_DEVICE_PRIMARY_DEVICE) -ne 0

    Write-Host "Adapter $($i): $($d.DeviceName) ($($d.DeviceString))" -ForegroundColor Cyan
    Write-Host "   AttachedToDesktop: $attached | Primary: $primary | StateFlags: 0x$($d.StateFlags.ToString('X'))"
    Write-Host "   DeviceID: $($d.DeviceID)"

    # Check monitors connected to this adapter
    for ($j = 0; ; $j++) {
        $m = New-Object DisplayEnum+DISPLAY_DEVICE
        $m.cb = [System.Runtime.InteropServices.Marshal]::SizeOf($m)
        if (-not [DisplayEnum]::EnumDisplayDevices($d.DeviceName, $j, [ref]$m, 0)) { break }
        Write-Host "     Monitor $($j): $($m.DeviceName) ($($m.DeviceString)) - ID: $($m.DeviceID)" -ForegroundColor Green
    }
}
