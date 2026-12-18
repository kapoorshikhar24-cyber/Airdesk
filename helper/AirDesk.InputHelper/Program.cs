using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading.Tasks;

namespace AirDesk.InputHelper;

public class Program
{
    [StructLayout(LayoutKind.Sequential)]
    struct POINT
    {
        public int X;
        public int Y;
    }

    [DllImport("user32.dll")]
    static extern bool SetCursorPos(int X, int Y);

    [DllImport("user32.dll")]
    static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("user32.dll")]
    static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);

    [DllImport("user32.dll")]
    static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    [DllImport("user32.dll")]
    static extern int GetSystemMetrics(int nIndex);

    const int SM_CXSCREEN = 0;
    const int SM_CYSCREEN = 1;

    const uint MOUSEEVENTF_MOVE = 0x0001;
    const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    const uint MOUSEEVENTF_LEFTUP = 0x0004;
    const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
    const uint MOUSEEVENTF_RIGHTUP = 0x0010;
    const uint MOUSEEVENTF_MIDDLEDOWN = 0x0020;
    const uint MOUSEEVENTF_MIDDLEUP = 0x0040;
    const uint MOUSEEVENTF_WHEEL = 0x0800;
    const uint MOUSEEVENTF_ABSOLUTE = 0x8000;

    const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
    const uint KEYEVENTF_KEYUP = 0x0002;

    public class InputCommand
    {
        public string? type { get; set; }
        public double x { get; set; }
        public double y { get; set; }
        public bool normalized { get; set; }
        public string? button { get; set; }
        public double deltaX { get; set; }
        public double deltaY { get; set; }
        public int keyCode { get; set; }
        public string? key { get; set; }
        public string? code { get; set; }
        public int originX { get; set; }
        public int originY { get; set; }
        public int displayWidth { get; set; }
        public int displayHeight { get; set; }
        public string? direction { get; set; }
    }

    public static async Task Main(string[] args)
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        Console.WriteLine(JsonSerializer.Serialize(new { status = "ready", pid = Environment.ProcessId }));

        using var reader = new StreamReader(Console.OpenStandardInput());
        string? line;

        while ((line = await reader.ReadLineAsync()) != null)
        {
            if (string.IsNullOrWhiteSpace(line)) continue;
            try
            {
                var cmd = JsonSerializer.Deserialize<InputCommand>(line);
                if (cmd == null || cmd.type == null) continue;

                ProcessCommand(cmd);
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"Error processing input: {ex.Message}");
            }
        }
    }

    static void ProcessCommand(InputCommand cmd)
    {
        int targetX;
        int targetY;

        if (cmd.displayWidth > 0 && cmd.displayHeight > 0)
        {
            targetX = cmd.normalized
                ? cmd.originX + (int)(cmd.x * cmd.displayWidth)
                : cmd.originX + (int)cmd.x;
            targetY = cmd.normalized
                ? cmd.originY + (int)(cmd.y * cmd.displayHeight)
                : cmd.originY + (int)cmd.y;
        }
        else
        {
            int screenW = GetSystemMetrics(SM_CXSCREEN);
            int screenH = GetSystemMetrics(SM_CYSCREEN);
            targetX = cmd.normalized ? (int)(cmd.x * screenW) : (int)cmd.x;
            targetY = cmd.normalized ? (int)(cmd.y * screenH) : (int)cmd.y;
        }

        switch (cmd.type)
        {
            case "mouse_move":
                SetCursorPos(targetX, targetY);
                break;

            case "mouse_down":
                SetCursorPos(targetX, targetY);
                if (cmd.button == "left")
                    mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, UIntPtr.Zero);
                else if (cmd.button == "right")
                    mouse_event(MOUSEEVENTF_RIGHTDOWN, 0, 0, 0, UIntPtr.Zero);
                else if (cmd.button == "middle")
                    mouse_event(MOUSEEVENTF_MIDDLEDOWN, 0, 0, 0, UIntPtr.Zero);
                break;

            case "mouse_up":
                SetCursorPos(targetX, targetY);
                if (cmd.button == "left")
                    mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, UIntPtr.Zero);
                else if (cmd.button == "right")
                    mouse_event(MOUSEEVENTF_RIGHTUP, 0, 0, 0, UIntPtr.Zero);
                else if (cmd.button == "middle")
                    mouse_event(MOUSEEVENTF_MIDDLEUP, 0, 0, 0, UIntPtr.Zero);
                break;

            case "mouse_wheel":
                int wheelDelta = (int)(-cmd.deltaY * 1.2);
                if (wheelDelta != 0)
                {
                    mouse_event(MOUSEEVENTF_WHEEL, 0, 0, (uint)wheelDelta, UIntPtr.Zero);
                }
                break;

            case "key_down":
                if (cmd.keyCode is > 0 and <= 255)
                {
                    byte vk = (byte)cmd.keyCode;
                    uint flags = IsExtendedKey(vk) ? KEYEVENTF_EXTENDEDKEY : 0;
                    keybd_event(vk, 0, flags, UIntPtr.Zero);
                }
                break;

            case "key_up":
                if (cmd.keyCode is > 0 and <= 255)
                {
                    byte vk = (byte)cmd.keyCode;
                    uint flags = KEYEVENTF_KEYUP | (IsExtendedKey(vk) ? KEYEVENTF_EXTENDEDKEY : 0);
                    keybd_event(vk, 0, flags, UIntPtr.Zero);
                }
                break;

            case "teleport_window":
            case "teleport_window_right":
                // Native Windows shortcut: Win + Shift + Right Arrow
                SendWinShiftArrow(0x27);
                break;

            case "teleport_window_left":
                // Native Windows shortcut: Win + Shift + Left Arrow
                SendWinShiftArrow(0x25);
                break;
        }
    }

    static bool IsExtendedKey(byte vk) => vk is
        >= 0x21 and <= 0x2E or // PageUp, PageDown, End, Home, Arrows, Insert, Delete
        >= 0x5B and <= 0x5D or // LWin, RWin, Apps
        0x6F or                // Numpad Divide
        0x90 or                // NumLock
        0xA3 or                // RCtrl
        0xA5;                  // RAlt

    static void SendWinShiftArrow(byte arrowVk)
    {
        keybd_event(0x5B, 0, KEYEVENTF_EXTENDEDKEY, UIntPtr.Zero); // LWin down
        keybd_event(0x10, 0, 0, UIntPtr.Zero);                     // Shift down
        keybd_event(arrowVk, 0, KEYEVENTF_EXTENDEDKEY, UIntPtr.Zero);
        keybd_event(arrowVk, 0, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP, UIntPtr.Zero);
        keybd_event(0x10, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);       // Shift up
        keybd_event(0x5B, 0, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP, UIntPtr.Zero); // LWin up
    }
}
