# AirDesk

**Wireless External Desktop & Multi-Monitor Platform**

AirDesk turns your phone, tablet, or secondary computer into a low-latency wireless extended display or remote desktop over local Wi-Fi—with zero cloud dependencies and a zero-install mobile web receiver.

---

## Table of Contents

- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Usage Guide](#usage-guide)
- [Security & Admin Settings](#security--admin-settings)
- [Network Ports & Firewall](#network-ports--firewall)
- [License](#license)

---

## Key Features

### Display & Streaming
- **Wireless Extended Display (Display 2)**: Use an Android device, iPhone, iPad, or another PC as an independent second monitor on Windows (`DisplaySwitch.exe /extend` + Indirect Display Driver support).
- **Mirror PC (Screen Duplication)**: Duplicate your primary Windows monitor in real time and switch live between **Mirror PC** and **Extend (Display 2)** without dropping the connection.
- **Hardware-Accelerated Capture**: Captures Windows displays via DXGI Desktop Duplication (`dxcam` + `aiortc` in the Python host, or Electron `desktopCapturer`) and streams over WebRTC (DTLS-SRTP).
- **Multi-Client Support**: Connect multiple mobile/web receivers simultaneously with independent per-client stream controls.

### Zero-Install Mobile Web Receiver
- **Instant Browser Access**: Open `http://<Host-PC-IP>:42889` or scan the QR code—no app install required on iOS or Android.
- **Landscape Rotation**: Automatic viewport resizing on device rotation plus a **Landscape** toggle in the HUD.
- **2-Finger Pinch-to-Zoom & Pan**: Pinch with two fingers (`1.0×`–`4.0×`) and drag with one finger to scroll across zoomed regions while preserving accurate tap coordinates.
- **Direct Mobile Typing**: Tap **Type** in the HUD to open your phone's native keyboard and type directly into any open Windows textbox via Win32 `SendInput` (Unicode).

### Windows Host Controls & Security
- **Lightweight Windows Host UI (`windows-ui/`)**: Pure HTML, CSS, and JavaScript desktop interface backed by Python, with automatic lifecycle sync (closing the backend closes the UI window, and vice versa).
- **System Tray & Firewall Check**: Minimize to the Windows system tray (`pystray`) and check/allow required firewall ports (`42888` / `42889`) in one click.
- **Flexible Authentication**: Choose **Open / Testing Mode** (no PIN), **First-Time PIN Only**, or **Email ID & Password**, plus **Trusted Devices** (1-tap reconnect & Revoke All) and **View-Only / Presentation Mode**.

---

## System Architecture

> For the full structural architecture, sequence diagrams, state machines, and visual topology diagrams, see **[ARCHITECTURE.md](ARCHITECTURE.md)**.

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                            AirDesk Windows Host                           │
│                                                                           │
│  ┌──────────────────────┐  ┌────────────────────┐  ┌───────────────────┐  │
│  │  Windows Host UI     │  │  Discovery & Auth  │  │  Display Manager  │  │
│  │  (HTML/CSS/JS :42890)│  │  (UDP :42888)      │  │  (DXGI / IddCx)   │  │
│  └──────────┬───────────┘  └─────────┬──────────┘  └─────────┬─────────┘  │
│             └────────────────────────┼───────────────────────┘            │
│                                      ▼                                    │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │               Signaling & WebRTC Engine (Port 42889)                │  │
│  │   • HTTP + RFC 6455 WebSocket Signaling                             │  │
│  │   • WebRTC Video Track (DXGI / VP8 / H.264, DTLS-SRTP)              │  │
│  │   • RTCDataChannel ("airdesk-input") for Mouse, Touch & Text Input  │  │
│  └──────────────────────────────────┬──────────────────────────────────┘  │
│                                     ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │          Native Windows Input Injection (Win32 / .NET 10)           │  │
│  │   • SendInput (Unicode text), SetCursorPos, mouse_event, Win+Shift  │  │
│  └─────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────┬─────────────────────────────────────┘
                                      │ Local Wi-Fi / Hotspot
          ┌───────────────────────────┴───────────────────────────┐
          ▼                                                       ▼
┌───────────────────────────────────┐   ┌───────────────────────────────────┐
│     Zero-Install Web Receiver     │   │      Android / Desktop Client     │
│   (Chrome / Safari on Mobile)     │   │  (Jetpack Compose / Electron)     │
└───────────────────────────────────┘   └───────────────────────────────────┘
```

---

## Project Structure

```text
Air/
├── windows-ui/                 # Python backend + HTML/CSS/JS Windows Host UI
│   ├── server.py               # HTTP/WS signaling, aiortc DXGI host, tray & firewall APIs
│   ├── index.html              # Windows Host dashboard markup
│   ├── styles.css              # Windows Host styles
│   └── app.js                  # Dashboard state, settings, QR & multi-client controls
├── web-receiver/               # Zero-install mobile browser receiver
│   ├── index.html              # Receiver UI, HUD & touch viewport
│   └── client.js               # WebRTC client, pinch-zoom, rotation & touch/key forwarding
├── src/                        # Electron + React + TypeScript host/client app
│   ├── main/                   # Electron main process (discovery, signaling, display, input)
│   ├── preload/                # Context bridge
│   ├── renderer/               # React + Vite + Tailwind UI
│   └── shared/                 # Protocol types, constants & bridge typings
├── helper/AirDesk.InputHelper/ # Native .NET 10 Win32 input simulator
├── drivers/                    # Windows Indirect Display Driver (IddCx) scripts & configs
├── android-receiver/           # Native Android (Kotlin / Jetpack Compose) receiver scaffold
├── scripts/                    # Build and launch helpers
└── package.json                # npm scripts
```

---

## Prerequisites

- **OS**: Windows 10 / 11 (64-bit)
- **Python**: 3.10+ (tested with Python 3.14) with packages used by `windows-ui/server.py`: `aiortc`, `av`, `dxcam`, `numpy`, `pillow`, `pystray`, `qrcode`
- **Browser (for Windows UI app window)**: Microsoft Edge or Google Chrome
- **Node.js**: v20+ (required for the Electron/React build and npm scripts)
- **.NET SDK** *(optional)*: .NET 10 SDK (to compile `AirDesk.InputHelper.exe`)

---

## Quick Start

### 1. Install Node Dependencies & Build Native Input Helper *(optional)*
```powershell
npm install
npm run build:helper
```

### 2. Launch the Windows Host UI (Recommended)
Runs the Python backend + HTML/CSS/JS Windows Host UI:
```powershell
npm run ui:win
```
*(Or run `python windows-ui/server.py` directly.)*

### 3. Alternative: Launch the Electron Desktop App
```powershell
# Production build & start
npm start

# Development mode (Vite hot-reload + Electron)
npm run dev
```

### 4. Check Virtual Display Driver Status *(optional)*
```powershell
npm run test:display
```

---

## Usage Guide

1. **Connect a Phone or Tablet**
   - Make sure your Windows PC and mobile device are on the **same Wi-Fi network** (or mobile hotspot).
   - Scan the **QR Code** displayed in the AirDesk Windows UI, or open `http://<Host-PC-IP>:42889` in Chrome/Safari.
   - If multiple network adapters exist (e.g., VPN, WSL, Wi-Fi), select your Wi-Fi IP from the **IP** dropdown in the top bar.

2. **Switch Between Mirror & Extended Display**
   - From the Windows **Active Connected Clients** bar, click **Mirror PC** or **Extend (Disp 2)**.
   - From the mobile HUD, tap **Switch to Extend** / **Switch to Mirror**.
   - Use **To Display 2 →** / **← To PC** (or `Win + Shift + →` / `←`) on Windows to move the active window between monitors.

3. **Mobile Controls**
   - **Tap / Drag**: Left-click and move the Windows cursor.
   - **2-Finger Pinch**: Zoom in (`1.0×`–`4.0×`); drag with 1 finger to scroll around the zoomed screen, or tap the zoom badge to reset.
   - **Landscape**: Rotate your phone, enter **Full Screen**, or tap **Landscape** in the HUD.
   - **Type**: Tap **Type** in the HUD to open your phone's native keyboard and type into any focused Windows textbox.

---

## Security & Admin Settings

Open **Settings** in the Windows Host top bar to configure:

- **Authentication Mode**:
  - **Open / Testing Mode** *(default)*: Instant connection with no PIN or password.
  - **First-Time PIN Only**: Static PIN required on first pairing; remembered afterwards via trusted device token.
  - **Email ID & Password**: Admin-configured credentials required to connect.
- **Allow Remote Mouse & Keyboard Control**: Enable or disable remote input globally.
- **Default to View-Only (Presentation) Mode**: Start new sessions in read-only mode (also toggleable per client).
- **Trusted Devices**: View remembered devices and click **Revoke** or **Revoke All** at any time.

---

## Network Ports & Firewall

| Port | Protocol | Purpose |
| :--- | :--- | :--- |
| `42888` | UDP | Local network peer discovery beacons |
| `42889` | TCP (HTTP + WebSocket) | Mobile Web Receiver & WebRTC signaling |
| `42890` | TCP (HTTP, `127.0.0.1`) | Local Windows Host UI server |

If your mobile device cannot reach `http://<Host-PC-IP>:42889`, click **Allow Ports** in the **System Readiness** panel (or in the system tray menu) to add Windows Defender Firewall inbound rules for TCP `42889` and UDP `42888`.

---

## License

MIT
#   A i r l i n k h u b  
 