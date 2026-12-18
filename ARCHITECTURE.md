# AirDesk — Structural & Technical Architecture

This document describes the internal architecture, component boundaries, signaling sequences, display capture pipeline, input injection model, and security design of **AirDesk**.

---

## Table of Contents

1. [High-Level System Overview](#1-high-level-system-overview)
2. [Runtime Process & Lifecycle Topology](#2-runtime-process--lifecycle-topology)
3. [Connection, Authentication & WebRTC Sequence](#3-connection-authentication--webrtc-sequence)
4. [Multi-Monitor & Virtual Display Architecture](#4-multi-monitor--virtual-display-architecture)
5. [Input Injection & Coordinate Mapping Pipeline](#5-input-injection--coordinate-mapping-pipeline)
6. [Session & Authentication State Machine](#6-session--authentication-state-machine)
7. [Module & Port Reference](#7-module--port-reference)

---

## 1. High-Level System Overview

AirDesk operates on a **local-first, zero-cloud** peer-to-peer architecture. All discovery, signaling, media streaming, and input forwarding happen directly over the local Wi-Fi network or mobile hotspot.

![AirDesk System Overview](docs/images/airdesk-system-overview.png)

### Core Subsystems

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Windows Host UI** | HTML / CSS / Vanilla JS (`windows-ui/`) | Lightweight desktop control panel served on `127.0.0.1:42890` inside Edge/Chrome `--app` mode |
| **Python Host Backend** | Python 3 + `aiortc` + `dxcam` + `pystray` | HTTP/WebSocket signaling (`:42889`), DXGI screen capture, WebRTC media & DataChannel, system tray, firewall checks |
| **Mobile Web Receiver** | HTML5 + WebRTC + Touch/Pointer JS (`web-receiver/`) | Zero-install mobile viewer with landscape rotation, 2-finger pinch-zoom, and native keyboard forwarding |
| **Electron + React Host** | Electron + TypeScript + Vite (`src/`) | Alternative desktop host/client using `desktopCapturer` and IPC bridges |
| **Native Input Engine** | Win32 `SendInput` / `.NET 10` (`helper/`) | Sub-millisecond cursor positioning, mouse clicks, wheel, Unicode text, and `Win + Shift + Arrow` teleportation |

---

## 2. Runtime Process & Lifecycle Topology

When running the Windows Host (`npm run ui:win`), the Python backend owns all network listeners and the browser UI process, enforcing **bidirectional lifecycle sync** (closing either side shuts down the other cleanly, unless explicitly minimized to the system tray).

```mermaid
flowchart TD
    User["User launches npm run ui:win"] --> Py["windows-ui/server.py (Main Process)"]
    Py --> UI["Edge / Chrome --app (127.0.0.1:42890)"]
    Py --> Tray["Windows System Tray (pystray)"]
    Py --> WR["Web Receiver + WS Server (0.0.0.0:42889)"]
    Py --> UDP["UDP Discovery Listener (0.0.0.0:42888)"]
    Py --> RTC["WebRtcHostManager (aiortc + dxcam)"]
    Py --> Helper["InputHelperBridge (Win32 / .NET 10)"]

    UI -- "SSE /api/events (shutdown)" --> UI
    UI -- "Window closed or Quit" --> Py
    Tray -- "Open / Rotate / Firewall / Quit" --> Py
```

---

## 3. Connection, Authentication & WebRTC Sequence

Scanning the QR code opens `http://<Host-IP>:42889/?auto=1&mode=<extend|mirror>` on the mobile browser. Authentication adapts dynamically to the host's configured `authMode` (`none`, `pin`, or `credentials`).

```mermaid
sequenceDiagram
    autonumber
    participant Mobile as Mobile Browser (web-receiver)
    participant WS as Python Signaling (:42889/ws)
    participant RTC as WebRtcHostManager (aiortc)
    participant DXGI as DesktopVideoTrack (dxcam)

    Mobile->>WS: GET /api/auth-config
    WS-->>Mobile: { authMode, defaultStreamMode }
    Mobile->>WS: WebSocket connect + pair_request (authToken / pin / credentials / none)
    WS-->>Mobile: pair_response { approved: true, authToken, viewOnly }

    WS->>RTC: start_session(sessionId, mode)
    RTC->>DXGI: Capture Display 1 (Mirror) or Display 2 (Extend)
    RTC-->>Mobile: WebRTC SDP Offer (m=video + DataChannel "airdesk-input")
    Mobile-->>WS: WebRTC SDP Answer + ICE Candidates
    WS->>RTC: setRemoteDescription(answer) + addIceCandidate

    Note over Mobile,DXGI: DTLS-SRTP Encrypted Video Stream + Low-Latency Input DataChannel Active

    Mobile->>RTC: DataChannel { type: "switch_screen", sourceIndex: 1 }
    RTC->>DXGI: switch_source(1) -> DisplaySwitch.exe /extend
```

---

## 4. Multi-Monitor & Virtual Display Architecture

AirDesk supports two live display topologies that can be switched on the fly without renegotiating the WebRTC connection:

![AirDesk Multi-Monitor Modes](docs/images/airdesk-multi-monitor-flow.png)

```mermaid
flowchart LR
    subgraph Windows["Windows DWM Desktop"]
        D1["Display 1 (Primary Monitor)"]
        D2["Display 2 (Extended / Virtual IDD)"]
    end

    D1 -- "sourceIndex = 0 (Mirror)" --> Track["DesktopVideoTrack (dxcam / ImageGrab)"]
    D2 -- "sourceIndex = 1 (Extend)" --> Track
    Track -- "RTP Video Frames" --> Client["Mobile / Remote Viewer"]
    Windows -- "Win + Shift + Left / Right" --> D2
```

- **Mirror Mode (`sourceIndex = 0`)**: Captures the primary Windows monitor (`isPrimary: true`).
- **Extended Display Mode (`sourceIndex = 1`)**: Invokes `DisplaySwitch.exe /extend` if only one display is active, resolves the secondary monitor's bounding box (`originX`, `originY`, `width`, `height`), and streams Display 2 independently.
- **Indirect Display Driver (`drivers/indirect_display_driver/`)**: Provides UMDF 2.25 / IddCx 1.4 virtual monitor INF and EDID timing profiles (`AirDeskDisplayConfig.json`) for headless extended displays.

---

## 5. Input Injection & Coordinate Mapping Pipeline

Remote touch, pinch-zoom, and mobile keyboard events travel over an unreliable/unordered `RTCDataChannel` (`ordered: false`, `maxRetransmits: 0`) for minimal latency.

```mermaid
flowchart LR
    Touch["Mobile Touch / Zoom / Keyboard"] --> Guard{"2-Finger Pinch or Zoom Pan?"}
    Guard -- "Yes" --> LocalZoom["Transform & Pan Local Video Element"]
    Guard -- "No (Tap / Move / Key)" --> Norm["Normalize Coords (Account for letterbox & rotation)"]
    Norm --> DC["RTCDataChannel ('airdesk-input')"]
    DC --> ViewCheck{"viewOnly == true?"}
    ViewCheck -- "Yes" --> Drop["Drop Input Event"]
    ViewCheck -- "No" --> Map["Stamp Active Monitor Bounds (originX, originY, W, H)"]
    Map --> Inject["Win32 SendInput (Unicode) / SetCursorPos / .NET InputHelper"]
```

- **Aspect-Ratio & Zoom Compensation**: `getNormalizedVideoCoords()` in `web-receiver/client.js` calculates the rendered video rectangle inside `object-fit: contain` (handling letterboxing, CSS 90° landscape rotation, and active CSS `scale`/`translate` zoom) so taps always land on the exact Windows pixel.
- **Unicode Mobile Typing**: Text from mobile soft keyboards (`text_input`) is injected via 64-bit Win32 `SendInput` using `KEYEVENTF_UNICODE`, supporting IME composition, symbols, and predictive keyboards.

---

## 6. Session & Authentication State Machine

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> AuthCheck: pair_request received
    AuthCheck --> Rejected: Invalid PIN / Email+Password / Revoked Token
    Rejected --> Idle
    AuthCheck --> Paired: authMode=="none" OR Valid Token/PIN/Creds
    Paired --> Streaming: WebRTC Offer/Answer + ICE Connected
    Streaming --> MirrorMode: sourceIndex = 0
    Streaming --> ExtendMode: sourceIndex = 1
    MirrorMode --> ExtendMode: switch_screen(1)
    ExtendMode --> MirrorMode: switch_screen(0)
    Streaming --> Idle: session_stop / Disconnect
```

---

## 7. Module & Port Reference

### Network Endpoints

| Service | Bind Address | Port | Protocol |
| :--- | :--- | :--- | :--- |
| **UDP Peer Discovery** | `0.0.0.0` | `42888` | UDP Broadcast |
| **Mobile Web Receiver & Signaling** | `0.0.0.0` | `42889` | HTTP/1.1 + RFC 6455 WebSocket |
| **Windows Host UI & Local API** | `127.0.0.1` | `42890` | HTTP/1.1 + Server-Sent Events (SSE) |

### Key Source Files

| File | Role |
| :--- | :--- |
| [windows-ui/server.py](windows-ui/server.py) | Python host backend, `aiortc` + `dxcam` streaming, WebSocket signaling, SSE lifecycle, tray & firewall |
| [windows-ui/index.html](windows-ui/index.html) / [app.js](windows-ui/app.js) | Windows Host dashboard, multi-client controls, settings modal, QR generator |
| [web-receiver/index.html](web-receiver/index.html) / [client.js](web-receiver/client.js) | Mobile browser receiver, pinch-zoom/pan, landscape rotation, hidden native keyboard input |
| [helper/AirDesk.InputHelper/Program.cs](helper/AirDesk.InputHelper/Program.cs) | .NET 10 Win32 `mouse_event` / `keybd_event` input daemon |
| [src/main/](src/main/) & [src/renderer/](src/renderer/) | Electron + React + TypeScript desktop host/client implementation |
