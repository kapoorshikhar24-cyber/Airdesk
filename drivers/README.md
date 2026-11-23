# Windows Virtual Display Driver (IDD) Architecture for AirDesk

## Overview
AirDesk's **Wireless Extended Display** mode turns a secondary computer, tablet, or phone into a true additional monitor (not just a mirrored desktop).

Under Windows, creating an actual extended display requires a virtual display driver adhering to the **Windows Indirect Display Driver (IddCx)** model introduced in Windows 10 (version 1607 and later).

```
┌─────────────────────────────────────────────────────────────┐
│                       Windows DWM                           │
│              (Desktop Window Manager / OS)                  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                ┌──────────────┴──────────────┐
                ▼                             ▼
       [Physical GPU Driver]        [AirDesk Virtual IDD]
         (NVIDIA/Intel/AMD)            (IddCx Driver)
                │                             │
                ▼                             ▼
       [Primary Monitor]            [Virtual Monitor 2]
         (1920x1080)                    (1920x1080)
                                              │
                                              ▼
                                 [DXGI Desktop Duplication / 
                                  Windows Graphics Capture]
                                              │
                                              ▼
                                  [AirDesk Video Encoder]
                                              │
                                              ▼
                                 [WebRTC Real-Time Stream]
                                              │
                                              ▼
                                    [Secondary Device]
```

## How It Works
1. When **Extended Display** mode is activated, AirDesk checks for the presence of the AirDesk/IddCx Virtual Display adapter.
2. If inactive, AirDesk signals the driver to plug in a virtual monitor with the requested resolution (e.g. 1920x1080, 2560x1440, or custom aspect ratio).
3. Windows DWM immediately recognizes this monitor as `Display 2` and allows dragging windows, extending the desktop, and arranging monitor positions in Windows Display Settings.
4. AirDesk's capture engine binds specifically to the virtual display's DXGI output adapter.
5. The frames are compressed with H.264/hardware acceleration and streamed via WebRTC to the receiver device.

## Recommended Open-Source IddCx Driver
For zero-license, open-source deployment, AirDesk integrates with the Microsoft IddSampleDriver standard or the widely adopted open-source `Virtual-Display-Driver` (VDD):
- Uses Microsoft `IddCx` (Indirect Display Driver Class eXtension)
- Supports HDR, custom refresh rates up to 120Hz, and multiple virtual displays
- Configuration via `virtual-display-setup.ps1`
