# AirDesk - Wireless External Desktop & Multi-Monitor Platform

AirDesk is a high-performance, device-to-device platform that unites **Remote Desktop Control** (like AnyDesk/TeamViewer) and **Wireless Extended Display** (like Spacedesk/Duet) into a single unified architecture.

Designed for Windows PCs, macOS, Android tablets/phones, and iPads with zero-latency peer-to-peer streaming.

---

## 🚀 Key Features

### Mode 1: Remote Desktop Control
- View and control another computer in real-time.
- Low-latency mouse, keyboard, and touch input forwarding.
- Zero-configuration local network discovery via UDP multicast/broadcast.
- Direct WebRTC peer-to-peer media stream with hardware H.264/VP9 acceleration.
- End-to-end encryption via DTLS-SRTP and session PIN verification.

### Mode 2: Wireless Extended Display
- Turns another PC, laptop, or mobile tablet into an **additional virtual monitor**.
- Genuine OS desktop extension (drag windows between screens, arrange monitor coordinates).
- Integrated with Windows Indirect Display Driver (IddCx) UMDF architecture.
- Customizable resolutions: 1080p Full HD, 1440p 2K, 1920x1200 Tablet, and custom aspect ratios.
- Flexible arrangement: place the extended screen to the Left, Right, Above, or Below your primary monitor.

### Instant Zero-Install Web Receiver (Mobile / Tablet)
- No app installation required on the secondary device!
- Simply open `http://<Host-PC-IP>:42889` in Chrome or Safari on an iPad or Android tablet.
- Full touch input, gesture forwarding, and hardware-accelerated video rendering.

---

## 🏛️ System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                             AirDesk Host                                    │
│                                                                             │
│  ┌──────────────────────┐  ┌─────────────────────┐  ┌────────────────────┐ │
│  │   Device Discovery   │  │   Security Manager  │  │   Display Manager  │ │
│  │    (UDP 42888)       │  │   (6-Digit PIN)     │  │ (DXGI / IddCx IDD) │ │
│  └──────────┬───────────┘  └──────────┬──────────┘  └──────────┬─────────┘ │
│             │                         │                        │            │
│  ┌──────────▼─────────────────────────▼────────────────────────▼──────────┐ │
│  │                    WebRTC Real-Time Engine                             │ │
│  │         • Video Stream (H.264 / NVENC / QuickSync)                     │ │
│  │         • Input DataChannel ('airdesk-input', < 5ms UDP-like)          │ │
│  └────────────────────────────────────┬───────────────────────────────────┘ │
│                                       │                                     │
│  ┌────────────────────────────────────▼───────────────────────────────────┐ │
│  │               High-Speed Input Simulator (.NET 10)                     │ │
│  │         • SendInput / SetCursorPos / Mouse / Keyboard                  │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────┬─────────────────────────────────────┘
                                        │ (Local Wi-Fi / Hotspot WebRTC Stream)
         ┌──────────────────────────────┴──────────────────────────────┐
         ▼                                                             ▼
┌─────────────────────────────────┐           ┌─────────────────────────────────┐
│     AirDesk Desktop Receiver    │           │    Zero-Install Web Receiver    │
│  (Windows / macOS Client App)   │           │   (iPad / Android Tablet / Web) │
└─────────────────────────────────┘           └─────────────────────────────────┘
```

---

## 🛠️ Project Structure

```
AirDesk/
├── dist/                          # Compiled production bundles
├── drivers/                       # Windows Indirect Display Driver (IddCx) setup & scripts
│   ├── README.md                  # Complete driver guide & architecture
│   └── virtual-display-setup.ps1  # Windows display diagnostics script
├── helper/                        # Native Windows Input Simulator
│   └── AirDesk.InputHelper/       # Sub-millisecond .NET 10 console daemon
│       ├── AirDesk.InputHelper.csproj
│       └── Program.cs
├── scripts/                       # Build scripts
│   └── build.js
├── src/
│   ├── main/                      # Electron main process
│   │   ├── index.ts               # App entrypoint & IPC router
│   │   ├── discovery.ts           # UDP peer discovery engine
│   │   ├── signaling.ts           # WebSocket signaling & web server
│   │   ├── inputManager.ts        # Native input bridge
│   │   ├── displayManager.ts      # Multi-monitor & virtual display hooks
│   │   └── security.ts            # PIN authorization & session manager
│   ├── preload/
│   │   └── index.ts               # Secure context bridge
│   ├── renderer/                  # React + Vite + Tailwind UI
│   │   ├── src/
│   │   │   ├── components/        # Header, DeviceCard, DeviceList, Viewer, etc.
│   │   │   ├── hooks/             # useAirDesk, useWebRTC
│   │   │   └── App.tsx
│   └── shared/                    # Shared protocol definitions & types
│       ├── constants.ts
│       └── protocol.ts
└── web-receiver/                  # Mobile browser client
    ├── index.html
    └── client.js
```

---

## ⚡ Quick Start

### 1. Prerequisites
- **Node.js**: v20 or higher
- **.NET SDK**: .NET 10 (or .NET 8+)
- **Windows 10/11**

### 2. Build the Application
```powershell
# Build native input simulator
npm run build:helper

# Build main process and renderer
npm run build
```

### 3. Launch AirDesk
```powershell
npm start
```

For development with hot-reload:
```powershell
npm run dev
```

---

## 🔒 Security Architecture
- **One-time 6-digit PIN**: Host displays a dynamic security PIN required for device pairing.
- **Explicit Host Consent**: Host receives prompt with requesting device details before stream starts.
- **Encrypted Media**: Video and audio channels use standard DTLS-SRTP.
- **Zero Cloud Dependency**: Connects directly over local Wi-Fi, hAN without requiring external cloud accounts or third-party servers.otspot, or L#   A i r l i n k h u b  
 