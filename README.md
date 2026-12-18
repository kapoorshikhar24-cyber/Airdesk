<div align="center">
  <h1>AirDesk</h1>
  <p><strong>Wireless External Desktop &amp; Multi-Monitor Platform</strong></p>
  <p>
    Turn your phone, tablet, or secondary computer into a low-latency wireless extended display or remote desktop over local Wi-Fi—with zero cloud dependencies and a zero-install mobile web receiver.
  </p>
  <p>
    <a href="#key-features">Features</a> &bull;
    <a href="#system-architecture">Architecture</a> &bull;
    <a href="#project-structure">Structure</a> &bull;
    <a href="#quick-start">Quick Start</a> &bull;
    <a href="#usage-guide">Usage</a> &bull;
    <a href="#security--admin-settings">Settings</a> &bull;
    <a href="#network-ports--firewall">Ports</a>
  </p>
</div>

<hr />

<h2 id="key-features">Key Features</h2>

<table>
  <thead>
    <tr>
      <th align="left">Category</th>
      <th align="left">Capabilities</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Display &amp; Streaming</strong></td>
      <td>
        <ul>
          <li><strong>Wireless Extended Display (Display 2)</strong>: Independent second monitor on Windows via <code>DisplaySwitch.exe /extend</code> and IddCx virtual display support.</li>
          <li><strong>Mirror PC</strong>: Real-time screen duplication with instant live switching between Mirror and Extend.</li>
          <li><strong>Hardware Capture</strong>: DXGI Desktop Duplication (<code>dxcam</code> + <code>aiortc</code> in Python host, or Electron <code>desktopCapturer</code>) over DTLS-SRTP WebRTC.</li>
          <li><strong>Multi-Client Support</strong>: Stream to multiple mobile/web receivers simultaneously with per-client controls.</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td><strong>Zero-Install Mobile Receiver</strong></td>
      <td>
        <ul>
          <li><strong>Instant Browser Access</strong>: Scan the QR code or open <code>http://&lt;Host-PC-IP&gt;:42889</code> in Chrome or Safari.</li>
          <li><strong>Landscape Rotation</strong>: Automatic viewport resizing on device rotation plus a <strong>Landscape</strong> HUD toggle.</li>
          <li><strong>2-Finger Pinch-Zoom &amp; Pan</strong>: Zoom (<code>1.0&times;</code>&ndash;<code>4.0&times;</code>) with two fingers and scroll across zoomed regions with one finger while preserving tap accuracy.</li>
          <li><strong>Direct Mobile Typing</strong>: Tap <strong>Type</strong> in the HUD to open your phone's native keyboard and type into any open Windows textbox via Win32 Unicode <code>SendInput</code>.</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td><strong>Windows Host &amp; Security</strong></td>
      <td>
        <ul>
          <li><strong>Lightweight Host UI</strong>: Pure HTML, CSS, and JavaScript interface (<code>windows-ui/</code>) with automatic backend lifecycle sync.</li>
          <li><strong>System Tray &amp; Firewall</strong>: Minimize to the Windows tray (<code>pystray</code>) and check/allow firewall ports (<code>42888</code> / <code>42889</code>) in one click.</li>
          <li><strong>Flexible Auth</strong>: Open/Testing mode (no PIN), First-Time PIN, or Admin Email &amp; Password, plus Trusted Devices and View-Only mode.</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>

<hr />

<h2 id="system-architecture">System Architecture</h2>

<p>
  For full sequence diagrams, state machines, and component details, see
  <a href="ARCHITECTURE.md"><strong>ARCHITECTURE.md</strong></a>.
</p>

<div align="center">
  <img src="docs/images/airdesk-system-overview.png" alt="AirDesk System Overview" width="860" />
</div>

<br />

<div align="center">
  <img src="docs/images/airdesk-multi-monitor-flow.png" alt="AirDesk Multi-Monitor Modes" width="860" />
</div>

<hr />

<h2 id="project-structure">Project Structure</h2>

<pre><code>Air/
├── windows-ui/                 # Python backend + HTML/CSS/JS Windows Host UI
│   ├── server.py               # HTTP/WS signaling, aiortc DXGI host, tray &amp; firewall APIs
│   ├── index.html              # Windows Host dashboard markup
│   ├── styles.css              # Windows Host styles
│   └── app.js                  # Dashboard state, settings, QR &amp; multi-client controls
├── web-receiver/               # Zero-install mobile browser receiver
│   ├── index.html              # Receiver UI, HUD &amp; touch viewport
│   └── client.js               # WebRTC client, pinch-zoom, rotation &amp; touch/key forwarding
├── docs/images/                # Architecture &amp; topology diagrams
├── src/                        # Electron + React + TypeScript host/client app
│   ├── main/                   # Electron main process (discovery, signaling, display, input)
│   ├── preload/                # Context bridge
│   ├── renderer/               # React + Vite + Tailwind UI
│   └── shared/                 # Protocol types, constants &amp; bridge typings
├── helper/AirDesk.InputHelper/ # Native .NET 10 Win32 input simulator
├── drivers/                    # Windows Indirect Display Driver (IddCx) scripts &amp; configs
├── android-receiver/           # Native Android (Kotlin / Jetpack Compose) receiver scaffold
├── scripts/                    # Build and launch helpers
├── ARCHITECTURE.md             # Full structural architecture documentation
└── package.json                # npm scripts</code></pre>

<hr />

<h2 id="prerequisites">Prerequisites</h2>

<ul>
  <li><strong>OS</strong>: Windows 10 / 11 (64-bit)</li>
  <li><strong>Python</strong>: 3.10+ (tested with Python 3.14) with <code>aiortc</code>, <code>av</code>, <code>dxcam</code>, <code>numpy</code>, <code>pillow</code>, <code>pystray</code>, <code>qrcode</code></li>
  <li><strong>Browser (Windows Host UI)</strong>: Microsoft Edge or Google Chrome</li>
  <li><strong>Node.js</strong>: v20+ (for npm scripts and Electron/React build)</li>
  <li><strong>.NET SDK</strong> <em>(optional)</em>: .NET 10 SDK (to compile <code>AirDesk.InputHelper.exe</code>)</li>
</ul>

<hr />

<h2 id="quick-start">Quick Start</h2>

<h3>1. Install Node Dependencies &amp; Build Native Input Helper <em>(optional)</em></h3>
<pre><code>npm install
npm run build:helper</code></pre>

<h3>2. Launch the Windows Host UI (Recommended)</h3>
<p>Starts the Python backend and launches the HTML/CSS/JS Windows Host UI:</p>
<pre><code>npm run ui:win</code></pre>
<p><em>(Or run <code>python windows-ui/server.py</code> directly.)</em></p>

<details>
  <summary><strong>Alternative: Launch Electron Desktop App or Check Display Driver</strong></summary>
  <br />
  <pre><code># Production build &amp; start (Electron)
npm start

# Development mode (Vite hot-reload + Electron)
npm run dev

# Check Windows virtual display status
npm run test:display</code></pre>
</details>

<hr />

<h2 id="usage-guide">Usage Guide</h2>

<ol>
  <li>
    <strong>Connect a Phone or Tablet</strong>: Ensure both devices are on the same Wi-Fi network (or hotspot). Scan the QR code in the AirDesk Windows UI, or open <code>http://&lt;Host-PC-IP&gt;:42889</code> in Chrome or Safari. If you have multiple adapters (VPN, WSL, Wi-Fi), select your Wi-Fi IP in the top bar.
  </li>
  <li>
    <strong>Switch Between Mirror &amp; Extended Display</strong>: Click <strong>Mirror PC</strong> or <strong>Extend (Disp 2)</strong> in the Windows UI, or tap <strong>Switch to Extend / Mirror</strong> in the mobile HUD. Use <strong>To Display 2 &rarr;</strong> / <strong>&larr; To PC</strong> (or <code>Win + Shift + &rarr;</code> / <code>&larr;</code>) to move windows across monitors.
  </li>
  <li>
    <strong>Mobile Gestures &amp; Typing</strong>: Tap or drag with 1 finger to click/move the cursor, pinch with 2 fingers to zoom (drag with 1 finger to pan while zoomed), rotate or tap <strong>Landscape</strong> for widescreen, and tap <strong>Type</strong> to open your phone's keyboard.
  </li>
</ol>

<hr />

<h2 id="security--admin-settings">Security &amp; Admin Settings</h2>

<p>Open <strong>Settings</strong> in the Windows Host top bar to configure:</p>

<ul>
  <li><strong>Open / Testing Mode</strong> <em>(default)</em>: Instant connection with no PIN or password.</li>
  <li><strong>First-Time PIN Only</strong>: Static PIN required on first pairing; remembered afterwards via trusted device token.</li>
  <li><strong>Email ID &amp; Password</strong>: Admin-configured credentials required to connect.</li>
  <li><strong>Remote Input &amp; View-Only Toggles</strong>: Enable/disable remote mouse &amp; keyboard globally or per client.</li>
  <li><strong>Trusted Devices</strong>: View remembered devices and revoke access individually or via <strong>Revoke All</strong>.</li>
</ul>

<hr />

<h2 id="network-ports--firewall">Network Ports &amp; Firewall</h2>

<table>
  <thead>
    <tr>
      <th align="left">Port</th>
      <th align="left">Protocol</th>
      <th align="left">Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>42888</code></td>
      <td>UDP</td>
      <td>Local network peer discovery beacons</td>
    </tr>
    <tr>
      <td><code>42889</code></td>
      <td>TCP (HTTP + WebSocket)</td>
      <td>Mobile Web Receiver &amp; WebRTC signaling</td>
    </tr>
    <tr>
      <td><code>42890</code></td>
      <td>TCP (HTTP, <code>127.0.0.1</code>)</td>
      <td>Local Windows Host UI server</td>
    </tr>
  </tbody>
</table>

<p>
  If your mobile device cannot reach <code>http://&lt;Host-PC-IP&gt;:42889</code>, click <strong>Allow Ports</strong> in the <strong>System Readiness</strong> panel (or system tray menu) to add Windows Defender Firewall inbound rules for TCP <code>42889</code> and UDP <code>42888</code>.
</p>

<hr />

<h2>License</h2>
<p>MIT</p>
#
