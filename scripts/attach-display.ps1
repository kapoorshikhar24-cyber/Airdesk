Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class DisplayAttacher {
    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    public static extern bool EnumDisplayDevices(string lpDevice, uint iDevNum, ref DISPLAY_DEVICE lpDisplayDevice, uint dwFlags);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    public static extern bool EnumDisplaySettings(string deviceName, int modeNum, ref DEVMODE devMode);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    public static extern int ChangeDisplaySettingsEx(string lpszDeviceName, ref DEVMODE lpDevMode, IntPtr hwnd, uint dwflags, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    public static extern int ChangeDisplaySettingsEx(string lpszDeviceName, IntPtr lpDevMode, IntPtr hwnd, uint dwflags, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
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

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    public struct DEVMODE {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
        public string dmDeviceName;
        public short dmSpecVersion;
        public short dmDriverVersion;
        public short dmSize;
        public short dmDriverExtra;
        public int dmFields;
        public int dmPositionX;
        public int dmPositionY;
        public int dmDisplayOrientation;
        public int dmDisplayFixedOutput;
        public short dmColor;
        public short dmDuplex;
        public short dmYResolution;
        public short dmTTOption;
        public short dmCollate;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
        public string dmFormName;
        public short dmLogPixels;
        public short dmBitsPerPel;
        public int dmPelsWidth;
        public int dmPelsHeight;
        public int dmDisplayFlags;
        public int dmDisplayFrequency;
        public int dmICMMethod;
        public int dmICMIntent;
        public int dmMediaType;
        public int dmDitherType;
        public int dmReserved1;
        public int dmReserved2;
        public int dmPanningWidth;
        public int dmPanningHeight;
    }

    public const int ENUM_CURRENT_SETTINGS = -1;
    public const int ENUM_REGISTRY_SETTINGS = -2;

    public const uint CDS_UPDATEREGISTRY = 0x00000001;
    public const uint CDS_NORESET        = 0x10000000;
    public const int DM_POSITION        = 0x00000020;
    public const int DM_PELSWIDTH       = 0x00080000;
    public const int DM_PELSHEIGHT      = 0x00100000;

    public const int DISPLAY_DEVICE_ATTACHED_TO_DESKTOP = 0x00000001;

    public static void AttachAll() {
        for (uint i = 0; ; i++) {
            var d = new DISPLAY_DEVICE();
            d.cb = Marshal.SizeOf(d);
            if (!EnumDisplayDevices(null, i, ref d, 0)) break;

            bool attached = (d.StateFlags & DISPLAY_DEVICE_ATTACHED_TO_DESKTOP) != 0;
            Console.WriteLine("Display " + i + ": " + d.DeviceName + " (" + d.DeviceString + ") - Attached: " + attached);

            if (!attached && d.DeviceString.IndexOf("Virtual", StringComparison.OrdinalIgnoreCase) >= 0) {
                Console.WriteLine("Found unattached virtual display: " + d.DeviceName + "! Attaching to desktop...");

                var dm = new DEVMODE();
                dm.dmSize = (short)Marshal.SizeOf(dm);
                
                if (EnumDisplaySettings(d.DeviceName, ENUM_REGISTRY_SETTINGS, ref dm) ||
                    EnumDisplaySettings(d.DeviceName, 0, ref dm)) {
                    
                    dm.dmFields = DM_POSITION | DM_PELSWIDTH | DM_PELSHEIGHT;
                    dm.dmPositionX = 1366;
                    dm.dmPositionY = 0;
                    if (dm.dmPelsWidth == 0) dm.dmPelsWidth = 1920;
                    if (dm.dmPelsHeight == 0) dm.dmPelsHeight = 1080;

                    int ret = ChangeDisplaySettingsEx(d.DeviceName, ref dm, IntPtr.Zero, CDS_UPDATEREGISTRY | CDS_NORESET, IntPtr.Zero);
                    Console.WriteLine("ChangeDisplaySettingsEx for " + d.DeviceName + ": " + ret);
                }
            }
        }

        int applyRet = ChangeDisplaySettingsEx(null, IntPtr.Zero, IntPtr.Zero, 0, IntPtr.Zero);
        Console.WriteLine("Final ChangeDisplaySettingsEx apply: " + applyRet);
    }
}
"@

[DisplayAttacher]::AttachAll()

Start-Sleep -Seconds 2
Add-Type -AssemblyName System.Windows.Forms
Write-Host "`n=== Screens After Attach ===" -ForegroundColor Cyan
[System.Windows.Forms.Screen]::AllScreens | Format-Table DeviceName, Primary, Bounds
