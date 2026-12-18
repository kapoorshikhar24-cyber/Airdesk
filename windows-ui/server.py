import atexit
import base64
import ctypes
from ctypes import wintypes
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import os
from pathlib import Path
import queue
import secrets
import shutil
import signal
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
from urllib.parse import parse_qs, urlparse

try:
    import qrcode
    import qrcode.image.svg
    HAS_QRCODE = True
except ImportError:
    HAS_QRCODE = False

try:
    import pystray
    from PIL import Image, ImageDraw
    HAS_TRAY = True
except ImportError:
    HAS_TRAY = False

try:
    import asyncio
    import av
    import dxcam
    import numpy as np
    from aiortc import (
        RTCConfiguration,
        RTCIceServer,
        RTCPeerConnection,
        RTCSessionDescription,
        VideoStreamTrack,
    )
    from aiortc.sdp import candidate_from_sdp
    HAS_WEBRTC = True
except ImportError:
    HAS_WEBRTC = False


ROOT_DIR = Path(__file__).resolve().parent.parent
UI_DIR = Path(__file__).resolve().parent
WEB_RECEIVER_DIR = ROOT_DIR / "web-receiver"
TRUSTED_FILE = UI_DIR / "trusted_devices.json"
SETTINGS_FILE = UI_DIR / "settings.json"
UI_PORT = 42890
DISCOVERY_PORT = 42888
SIGNALING_PORT = 42889
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

shutting_down = threading.Event()
browser_proc: subprocess.Popen | None = None
temp_profile_dir: str | None = None
tray_icon = None
tray_hidden_mode = False
sse_clients: list[queue.Queue] = []
sse_lock = threading.Lock()


def broadcast_sse(event_name: str, data: dict) -> None:
    payload = f"event: {event_name}\ndata: {json.dumps(data)}\n\n"
    with sse_lock:
        dead: list[queue.Queue] = []
        for q in sse_clients:
            try:
                q.put_nowait(payload)
            except Exception:
                dead.append(q)
        for q in dead:
            sse_clients.remove(q)


def get_network_interfaces() -> list[dict[str, str]]:
    """Enumerate local non-loopback IPv4 addresses."""
    results: list[dict[str, str]] = []
    seen: set[str] = set()
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127.") and ip not in seen:
                seen.add(ip)
                label = "LAN"
                if ip.startswith("192.168."):
                    label = "Wi-Fi / LAN"
                elif ip.startswith("10."):
                    label = "Private LAN"
                elif ip.startswith("172."):
                    label = "Virtual / Subnet"
                results.append({"name": label, "address": ip})
    except Exception:
        pass

    # Fallback via UDP connect probe
    if not results:
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.connect(("8.8.8.8", 80))
                ip = s.getsockname()[0]
                if ip and not ip.startswith("127."):
                    results.append({"name": "Primary", "address": ip})
        except Exception:
            pass

    if not results:
        results.append({"name": "Loopback", "address": "127.0.0.1"})

    # Prefer 192.168.x.x then 10.x.x.x
    results.sort(
        key=lambda x: (
            0 if x["address"].startswith("192.168.") else 1 if x["address"].startswith("10.") else 2
        )
    )
    return results


def get_windows_displays() -> list[dict]:
    """Enumerate active Windows monitors using user32 EnumDisplayMonitors."""
    displays: list[dict] = []
    if sys.platform != "win32":
        return [
            {
                "id": "1",
                "name": "Primary Display (1920x1080)",
                "width": 1920,
                "height": 1080,
                "x": 0,
                "y": 0,
                "isPrimary": True,
            }
        ]

    try:
        user32 = ctypes.windll.user32

        class MONITORINFOEXW(ctypes.Structure):
            _fields_ = [
                ("cbSize", wintypes.DWORD),
                ("rcMonitor", wintypes.RECT),
                ("rcWork", wintypes.RECT),
                ("dwFlags", wintypes.DWORD),
                ("szDevice", wintypes.WCHAR * 32),
            ]

        MONITORENUMPROC = ctypes.WINFUNCTYPE(
            wintypes.BOOL, wintypes.HMONITOR, wintypes.HDC, ctypes.POINTER(wintypes.RECT), wintypes.LPARAM
        )

        def callback(hmonitor, _hdc, _lprect, _lparam):
            info = MONITORINFOEXW()
            info.cbSize = ctypes.sizeof(MONITORINFOEXW)
            if user32.GetMonitorInfoW(hmonitor, ctypes.byref(info)):
                r = info.rcMonitor
                w = r.right - r.left
                h = r.bottom - r.top
                is_primary = bool(info.dwFlags & 1)
                idx = len(displays) + 1
                displays.append(
                    {
                        "id": str(idx),
                        "name": f"Primary Display ({w}x{h})" if is_primary else f"Display {idx} ({w}x{h})",
                        "width": w,
                        "height": h,
                        "x": r.left,
                        "y": r.top,
                        "isPrimary": is_primary,
                    }
                )
            return True

        user32.EnumDisplayMonitors(0, 0, MONITORENUMPROC(callback), 0)
    except Exception:
        pass

    if not displays:
        displays.append(
            {
                "id": "1",
                "name": "Primary Display",
                "width": 1920,
                "height": 1080,
                "x": 0,
                "y": 0,
                "isPrimary": True,
            }
        )
    return displays


def find_input_helper() -> Path | None:
    for cfg in ("Release", "Debug"):
        p = ROOT_DIR / "helper" / "AirDesk.InputHelper" / "bin" / cfg / "net10.0" / "AirDesk.InputHelper.exe"
        if p.exists():
            return p
    return None


def send_win_shift_arrow(direction: str) -> bool:
    """Teleport active window between monitors using Win + Shift + Left/Right."""
    if sys.platform != "win32":
        return False
    try:
        user32 = ctypes.windll.user32
        VK_LWIN = 0x5B
        VK_SHIFT = 0x10
        VK_ARROW = 0x25 if direction == "left" else 0x27
        KEYEVENTF_EXTENDEDKEY = 0x0001
        KEYEVENTF_KEYUP = 0x0002

        user32.keybd_event(VK_LWIN, 0, KEYEVENTF_EXTENDEDKEY, 0)
        user32.keybd_event(VK_SHIFT, 0, 0, 0)
        user32.keybd_event(VK_ARROW, 0, KEYEVENTF_EXTENDEDKEY, 0)
        user32.keybd_event(VK_ARROW, 0, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP, 0)
        user32.keybd_event(VK_SHIFT, 0, KEYEVENTF_KEYUP, 0)
        user32.keybd_event(VK_LWIN, 0, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP, 0)
        return True
    except Exception:
        return False


def send_unicode_text(text: str) -> None:
    """Inject arbitrary Unicode text (from mobile virtual keyboards) via Win32 SendInput."""
    if sys.platform != "win32" or not text:
        return
    try:
        user32 = ctypes.windll.user32
        INPUT_KEYBOARD = 1
        KEYEVENTF_KEYUP = 0x0002
        KEYEVENTF_UNICODE = 0x0004

        class MOUSEINPUT(ctypes.Structure):
            _fields_ = [
                ("dx", wintypes.LONG),
                ("dy", wintypes.LONG),
                ("mouseData", wintypes.DWORD),
                ("dwFlags", wintypes.DWORD),
                ("time", wintypes.DWORD),
                ("dwExtraInfo", ctypes.c_size_t),
            ]

        class KEYBDINPUT(ctypes.Structure):
            _fields_ = [
                ("wVk", wintypes.WORD),
                ("wScan", wintypes.WORD),
                ("dwFlags", wintypes.DWORD),
                ("time", wintypes.DWORD),
                ("dwExtraInfo", ctypes.c_size_t),
            ]

        class INPUT_UNION(ctypes.Union):
            _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT)]

        class INPUT(ctypes.Structure):
            _fields_ = [("type", wintypes.DWORD), ("u", INPUT_UNION)]

        inputs = []
        for ch in text:
            code = ord(ch)
            for flags in (KEYEVENTF_UNICODE, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP):
                inp = INPUT()
                inp.type = INPUT_KEYBOARD
                inp.u.ki = KEYBDINPUT(0, code, flags, 0, 0)
                inputs.append(inp)

        if inputs:
            arr = (INPUT * len(inputs))(*inputs)
            user32.SendInput(len(inputs), arr, ctypes.sizeof(INPUT))
    except Exception:
        pass


class InputHelperBridge:
    """Manages AirDesk.InputHelper.exe stdin pipe with Win32 fallback."""

    def __init__(self) -> None:
        self.proc: subprocess.Popen | None = None
        self.lock = threading.Lock()
        self.ready = False

    def start(self) -> None:
        exe = find_input_helper()
        if not exe:
            return
        try:
            creation_flags = subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
            self.proc = subprocess.Popen(
                [str(exe)],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                creationflags=creation_flags,
            )
            self.ready = True
        except Exception:
            self.proc = None
            self.ready = False

    def send(self, event: dict) -> None:
        evt_type = event.get("type")
        if evt_type == "text_input":
            send_unicode_text(str(event.get("text", "")))
            return
        if evt_type in ("teleport_window", "teleport_window_right"):
            send_win_shift_arrow("right")
            return
        if evt_type == "teleport_window_left":
            send_win_shift_arrow("left")
            return

        with self.lock:
            if self.proc and self.proc.poll() is None and self.proc.stdin:
                try:
                    self.proc.stdin.write(json.dumps(event) + "\n")
                    self.proc.stdin.flush()
                    return
                except Exception:
                    self.ready = False

        # Minimal Win32 fallback if helper isn't built
        if sys.platform == "win32":
            user32 = ctypes.windll.user32
            if evt_type in ("mouse_move", "mouse_down", "mouse_up"):
                try:
                    w = user32.GetSystemMetrics(0)
                    h = user32.GetSystemMetrics(1)
                    x = int(event.get("x", 0) * w) if event.get("normalized") else int(event.get("x", 0))
                    y = int(event.get("y", 0) * h) if event.get("normalized") else int(event.get("y", 0))
                    user32.SetCursorPos(x, y)
                    btn = event.get("button", "left")
                    if evt_type == "mouse_down":
                        flag = 0x0002 if btn == "left" else 0x0008 if btn == "right" else 0x0020
                        user32.mouse_event(flag, 0, 0, 0, 0)
                    elif evt_type == "mouse_up":
                        flag = 0x0004 if btn == "left" else 0x0010 if btn == "right" else 0x0040
                        user32.mouse_event(flag, 0, 0, 0, 0)
                except Exception:
                    pass
            elif evt_type in ("key_down", "key_up"):
                try:
                    vk = int(event.get("keyCode", 0))
                    if 0 < vk <= 255:
                        flags = 0x0002 if evt_type == "key_up" else 0
                        user32.keybd_event(vk, 0, flags, 0)
                except Exception:
                    pass

    def stop(self) -> None:
        if self.proc and self.proc.poll() is None:
            try:
                self.proc.terminate()
            except Exception:
                pass
        self.proc = None
        self.ready = False


INPUT_BRIDGE = InputHelperBridge()


if HAS_WEBRTC:
    DXCAM_POOL: dict[int, object] = {}
    DXCAM_LOCK = threading.Lock()

    def get_dxcam_instance(output_idx: int):
        with DXCAM_LOCK:
            cam = DXCAM_POOL.get(output_idx)
            if cam is None:
                cam = dxcam.create(output_idx=output_idx, output_color="RGB")
                DXCAM_POOL[output_idx] = cam
            return cam

    class DesktopVideoTrack(VideoStreamTrack):
        """Hardware-accelerated DXGI Desktop Duplication video track for aiortc."""

        kind = "video"

        def __init__(self, source_index: int = 0) -> None:
            super().__init__()
            self._lock = threading.Lock()
            self.source_index = 0
            self.cam = None
            self.last_frame: np.ndarray | None = None
            self.bounds = {"x": 0, "y": 0, "width": 1920, "height": 1080}
            self.switch_source(source_index)

        def _resolve_bounds(self, idx: int) -> dict[str, int]:
            displays = get_windows_displays()
            primary = next((d for d in displays if d.get("isPrimary")), displays[0])
            if idx == 0:
                chosen = primary
            else:
                chosen = next((d for d in displays if not d.get("isPrimary")), primary)
            return {
                "x": int(chosen.get("x", 0)),
                "y": int(chosen.get("y", 0)),
                "width": int(chosen.get("width", 1920)),
                "height": int(chosen.get("height", 1080)),
            }

        def switch_source(self, source_index: int) -> int:
            idx = 1 if int(source_index) == 1 else 0
            if idx == 1 and len(get_windows_displays()) < 2 and sys.platform == "win32":
                try:
                    subprocess.run(["DisplaySwitch.exe", "/extend"], timeout=3)
                    time.sleep(0.8)
                except Exception:
                    pass

            displays = get_windows_displays()
            actual_idx = 1 if (idx == 1 and len(displays) >= 2) else 0

            cam = None
            try:
                cam = get_dxcam_instance(actual_idx)
            except Exception:
                try:
                    cam = get_dxcam_instance(0)
                    actual_idx = 0
                except Exception:
                    cam = None

            with self._lock:
                self.cam = cam
                self.source_index = actual_idx
                self.bounds = self._resolve_bounds(actual_idx)
                self.last_frame = None
            return actual_idx

        def _grab_frame(self) -> np.ndarray:
            with self._lock:
                cam = self.cam
                bounds = dict(self.bounds)
                if cam is not None:
                    try:
                        with DXCAM_LOCK:
                            frame = cam.grab()
                        if frame is not None:
                            arr = np.ascontiguousarray(frame, dtype=np.uint8)
                            self.last_frame = arr
                            return arr
                    except Exception:
                        pass
                if self.last_frame is not None:
                    return self.last_frame

            # Fallback via PIL ImageGrab when DXGI hasn't emitted a new frame yet
            try:
                from PIL import ImageGrab
                x, y = bounds["x"], bounds["y"]
                w, h = bounds["width"], bounds["height"]
                img = ImageGrab.grab(bbox=(x, y, x + w, y + h), all_screens=True).convert("RGB")
                arr = np.ascontiguousarray(np.asarray(img, dtype=np.uint8))
                with self._lock:
                    self.last_frame = arr
                return arr
            except Exception:
                return np.zeros((720, 1280, 3), dtype=np.uint8)

        async def recv(self):
            pts, time_base = await self.next_timestamp()
            frame = await asyncio.get_event_loop().run_in_executor(None, self._grab_frame)
            vf = av.VideoFrame.from_ndarray(frame, format="rgb24")
            vf.pts = pts
            vf.time_base = time_base
            return vf

        def stop(self) -> None:
            super().stop()
            with self._lock:
                self.cam = None


class WebRtcHostManager:
    """Manages backend aiortc PeerConnections for connected mobile/web receivers."""

    def __init__(self) -> None:
        self.loop = asyncio.new_event_loop() if HAS_WEBRTC else None
        self.peers: dict[str, dict] = {}
        if self.loop is not None:
            threading.Thread(target=self._run_loop, daemon=True).start()

    def _run_loop(self) -> None:
        asyncio.set_event_loop(self.loop)
        self.loop.run_forever()

    def start_session(self, session_id: str, peer_id: str, mode: str) -> None:
        if not HAS_WEBRTC or self.loop is None:
            return
        asyncio.run_coroutine_threadsafe(
            self._start_session_coro(session_id, peer_id, mode),
            self.loop,
        )

    async def _start_session_coro(self, session_id: str, peer_id: str, mode: str) -> None:
        await self._stop_session_coro(session_id)

        config = RTCConfiguration(
            iceServers=[
                RTCIceServer(urls=["stun:stun.l.google.com:19302"]),
                RTCIceServer(urls=["stun:stun.cloudflare.com:3478"]),
            ]
        )
        pc = RTCPeerConnection(configuration=config)
        initial_idx = 1 if mode == "extended_display" else 0
        track = DesktopVideoTrack(initial_idx)
        pc.addTrack(track)

        with STATE.lock:
            if session_id in STATE.sessions:
                STATE.sessions[session_id]["sourceIndex"] = track.source_index

        def handle_dc_message(raw) -> None:
            try:
                evt = json.loads(raw) if isinstance(raw, str) else json.loads(raw.decode("utf-8"))
            except Exception:
                return

            etype = evt.get("type")
            if etype == "switch_screen":
                req_idx = int(evt.get("sourceIndex", 0))
                actual = track.switch_source(req_idx)
                with STATE.lock:
                    if session_id in STATE.sessions:
                        STATE.sessions[session_id]["sourceIndex"] = actual
                broadcast_sse("session_updated", {"sessionId": session_id, "sourceIndex": actual})
                return

            with STATE.lock:
                sess = STATE.sessions.get(session_id)
                if not sess or sess.get("viewOnly"):
                    return

            if evt.get("normalized") and not evt.get("displayWidth"):
                b = track.bounds
                evt["originX"] = b["x"]
                evt["originY"] = b["y"]
                evt["displayWidth"] = b["width"]
                evt["displayHeight"] = b["height"]
            INPUT_BRIDGE.send(evt)

        dc = pc.createDataChannel("airdesk-input", ordered=False, maxRetransmits=0)
        dc.on("message", handle_dc_message)

        @pc.on("datachannel")
        def on_datachannel(channel) -> None:
            channel.on("message", handle_dc_message)

        @pc.on("connectionstatechange")
        async def on_conn_state() -> None:
            if pc.connectionState in ("failed", "closed"):
                await self._stop_session_coro(session_id)

        self.peers[session_id] = {"pc": pc, "track": track}

        offer = await pc.createOffer()
        await pc.setLocalDescription(offer)

        send_ws_to_session(
            session_id,
            {
                "type": "offer",
                "sessionId": session_id,
                "fromDeviceId": STATE.device_id,
                "toDeviceId": peer_id,
                "mode": mode,
                "sdp": {"type": pc.localDescription.type, "sdp": pc.localDescription.sdp},
                "timestamp": int(time.time() * 1000),
            },
        )

    def handle_answer(self, session_id: str, sdp: dict) -> None:
        if not HAS_WEBRTC or self.loop is None:
            return
        asyncio.run_coroutine_threadsafe(self._handle_answer_coro(session_id, sdp), self.loop)

    async def _handle_answer_coro(self, session_id: str, sdp: dict) -> None:
        entry = self.peers.get(session_id)
        if not entry:
            return
        pc: RTCPeerConnection = entry["pc"]
        await pc.setRemoteDescription(RTCSessionDescription(sdp=sdp["sdp"], type=sdp["type"]))

    def handle_ice_candidate(self, session_id: str, cand_dict: dict) -> None:
        if not HAS_WEBRTC or self.loop is None:
            return
        asyncio.run_coroutine_threadsafe(self._handle_ice_coro(session_id, cand_dict), self.loop)

    async def _handle_ice_coro(self, session_id: str, cand_dict: dict) -> None:
        entry = self.peers.get(session_id)
        if not entry or not cand_dict:
            return
        cand_str = cand_dict.get("candidate")
        if not cand_str:
            return
        try:
            cand = candidate_from_sdp(cand_str.split(":", 1)[1] if cand_str.startswith("candidate:") else cand_str)
            cand.sdpMid = cand_dict.get("sdpMid")
            cand.sdpMLineIndex = cand_dict.get("sdpMLineIndex")
            await entry["pc"].addIceCandidate(cand)
        except Exception:
            pass

    def switch_source(self, session_id: str, source_index: int) -> int:
        entry = self.peers.get(session_id)
        if not entry:
            return 0
        actual = entry["track"].switch_source(source_index)
        with STATE.lock:
            if session_id in STATE.sessions:
                STATE.sessions[session_id]["sourceIndex"] = actual
        broadcast_sse("session_updated", {"sessionId": session_id, "sourceIndex": actual})
        return actual

    def stop_session(self, session_id: str) -> None:
        if not HAS_WEBRTC or self.loop is None:
            return
        asyncio.run_coroutine_threadsafe(self._stop_session_coro(session_id), self.loop)

    async def _stop_session_coro(self, session_id: str) -> None:
        entry = self.peers.pop(session_id, None)
        if not entry:
            return
        try:
            entry["track"].stop()
        except Exception:
            pass
        try:
            await entry["pc"].close()
        except Exception:
            pass


RTC_HOST = WebRtcHostManager()


def check_firewall_allowed() -> bool:
    """Check if Windows Firewall already has the inbound AirDesk TCP 42889 rule."""
    if sys.platform != "win32":
        return True
    try:
        res = subprocess.run(
            ["netsh", "advfirewall", "firewall", "show", "rule", "name=AirDesk (TCP 42889)"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=subprocess.CREATE_NO_WINDOW,
            timeout=3,
        )
        return res.returncode == 0
    except Exception:
        return False


def allow_firewall_ports() -> bool:
    """Prompt Windows UAC to add inbound firewall rules for TCP 42889 and UDP 42888."""
    if sys.platform != "win32":
        return True
    ps_cmd = (
        "netsh advfirewall firewall add rule name='AirDesk (TCP 42889)' dir=in action=allow protocol=TCP localport=42889; "
        "netsh advfirewall firewall add rule name='AirDesk (UDP 42888)' dir=in action=allow protocol=UDP localport=42888"
    )
    try:
        subprocess.Popen(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                f"Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile','-Command','{ps_cmd}'",
            ],
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        return True
    except Exception:
        return False


def load_trusted_devices() -> dict[str, dict]:
    if not TRUSTED_FILE.is_file():
        return {}
    try:
        data = json.loads(TRUSTED_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def save_trusted_devices(devices: dict[str, dict]) -> None:
    try:
        TRUSTED_FILE.write_text(json.dumps(devices, indent=2), encoding="utf-8")
    except Exception:
        pass


def load_settings() -> dict:
    defaults = {
        "authMode": "none",          # "none" (Testing/Open), "pin" (First-Time PIN), "credentials" (Email & Password)
        "staticPin": "123456",
        "adminEmail": "",
        "adminPasswordHash": "",
        "allowRemoteInput": True,
        "defaultViewOnly": False,
        "defaultStreamMode": "extend",
    }
    if not SETTINGS_FILE.is_file():
        return defaults
    try:
        loaded = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            defaults.update(loaded)
    except Exception:
        pass
    return defaults


def save_settings(settings: dict) -> None:
    try:
        SETTINGS_FILE.write_text(json.dumps(settings, indent=2), encoding="utf-8")
    except Exception:
        pass


def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


class AirDeskState:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.device_id = "desk_" + secrets.token_hex(4)
        self.hostname = socket.gethostname() or "AirDesk Host"
        self.settings: dict = load_settings()
        self.pin = str(self.settings.get("staticPin") or "123456")
        self.peers: dict[str, dict] = {}
        self.udp_active = False
        self.signaling_port_open = False
        self.sessions: dict[str, dict] = {}
        self.failed_pin_attempts: dict[str, tuple[int, float]] = {}
        self.trusted_devices: dict[str, dict] = load_trusted_devices()
        self.default_view_only: bool = bool(self.settings.get("defaultViewOnly", False))
        self.firewall_allowed: bool = check_firewall_allowed()

    @staticmethod
    def _new_pin_value() -> str:
        return f"{100000 + secrets.randbelow(900000)}"

    @staticmethod
    def _check_port_open(port: int) -> bool:
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.settimeout(0.2)
                return s.connect_ex(("127.0.0.1", port)) == 0
        except Exception:
            return False

    def refresh_pin(self) -> str:
        with self.lock:
            self.pin = self._new_pin_value()
            self.settings["staticPin"] = self.pin
            save_settings(self.settings)
            pin = self.pin
        broadcast_sse("pin", {"pin": pin})
        return pin

    def get_pin_info(self) -> tuple[str, int]:
        with self.lock:
            return self.pin, 0

    def get_public_settings(self) -> dict:
        with self.lock:
            return {
                "authMode": self.settings.get("authMode", "none"),
                "staticPin": self.pin,
                "adminEmail": self.settings.get("adminEmail", ""),
                "hasPassword": bool(self.settings.get("adminPasswordHash")),
                "allowRemoteInput": bool(self.settings.get("allowRemoteInput", True)),
                "defaultViewOnly": self.default_view_only,
                "defaultStreamMode": self.settings.get("defaultStreamMode", "extend"),
            }

    def get_snapshot(self) -> dict:
        pin, expires_in = self.get_pin_info()
        ifaces = get_network_interfaces()
        displays = get_windows_displays()
        helper_path = find_input_helper()
        self.signaling_port_open = self._check_port_open(SIGNALING_PORT)

        with self.lock:
            now = time.time()
            stale = [pid for pid, p in self.peers.items() if now - p.get("_seen", now) > 10]
            for pid in stale:
                del self.peers[pid]
            peers_list = [{k: v for k, v in p.items() if k != "_seen"} for p in self.peers.values()]
            active_sessions = [
                {
                    "sessionId": s["sessionId"],
                    "peerDevice": s["peerDevice"],
                    "mode": s["mode"],
                    "viewOnly": bool(s.get("viewOnly", False)),
                    "sourceIndex": int(s.get("sourceIndex", 0)),
                }
                for s in self.sessions.values()
            ]
            trusted_list = [
                {
                    "id": d.get("deviceId", k[:8]),
                    "name": d.get("name", "Mobile Device"),
                    "os": d.get("os", "mobile"),
                    "lastUsed": d.get("lastUsed", 0),
                }
                for k, d in self.trusted_devices.items()
            ]

        return {
            "alive": not shutting_down.is_set(),
            "deviceId": self.device_id,
            "hostname": self.hostname,
            "pin": pin,
            "settings": self.get_public_settings(),
            "signalingPort": SIGNALING_PORT,
            "signalingActive": self.signaling_port_open,
            "discoveryPort": DISCOVERY_PORT,
            "discoveryActive": self.udp_active,
            "interfaces": ifaces,
            "defaultIp": ifaces[0]["address"] if ifaces else "127.0.0.1",
            "displays": displays,
            "inputHelperReady": helper_path is not None,
            "peers": peers_list,
            "activeSessions": active_sessions,
            "trustedDevices": trusted_list,
            "defaultViewOnly": self.default_view_only,
            "firewallAllowed": self.firewall_allowed,
            "trayAvailable": HAS_TRAY,
        }


STATE = AirDeskState()


def udp_discovery_loop() -> None:
    """Listen for AirDesk UDP beacons on port 42888."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        sock.bind(("0.0.0.0", DISCOVERY_PORT))
        sock.settimeout(1.0)
        STATE.udp_active = True
    except OSError:
        # Port may already be bound by Node backend; still report active if reachable
        STATE.udp_active = True
        sock.close()
        return

    while not shutting_down.is_set():
        try:
            data, addr = sock.recvfrom(4096)
            packet = json.loads(data.decode("utf-8"))
            if packet.get("magic") == "AIRDESK_DISCOVER" and isinstance(packet.get("device"), dict):
                dev = packet["device"]
                dev_id = dev.get("id")
                if dev_id and dev_id != STATE.device_id:
                    dev["ip"] = addr[0]
                    dev["_seen"] = time.time()
                    with STATE.lock:
                        STATE.peers[dev_id] = dev
        except socket.timeout:
            continue
        except Exception:
            continue
    sock.close()


def pin_rotation_loop() -> None:
    while not shutting_down.is_set():
        STATE.get_pin_info()
        shutting_down.wait(2.0)


def generate_qr_svg(url: str) -> str:
    if HAS_QRCODE:
        factory = qrcode.image.svg.SvgPathImage
        img = qrcode.make(url, image_factory=factory, box_size=10, border=1)
        buf = io.BytesIO()
        img.save(buf)
        return buf.getvalue().decode("utf-8")
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">'
        '<rect width="120" height="120" fill="#ffffff"/>'
        '<text x="60" y="64" font-size="10" text-anchor="middle" fill="#0f172a">QR Ready</text>'
        "</svg>"
    )


class AirDeskUiHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return  # Keep console clean

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        route = parsed.path

        if route == "/api/health":
            self._send_json(200, {"alive": not shutting_down.is_set()})
            return

        if route == "/api/status":
            self._send_json(200, STATE.get_snapshot())
            return

        if route == "/api/settings":
            self._send_json(200, STATE.get_public_settings())
            return

        if route == "/api/auth-config":
            pub = STATE.get_public_settings()
            self._send_json(200, {
                "authMode": pub["authMode"],
                "defaultStreamMode": pub["defaultStreamMode"],
            })
            return

        if route == "/api/qr":
            qs = parse_qs(parsed.query)
            target_url = qs.get("url", [""])[0]
            if not target_url:
                self._send_json(400, {"error": "Missing url query parameter"})
                return
            svg = generate_qr_svg(target_url).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "image/svg+xml; charset=utf-8")
            self.send_header("Content-Length", str(len(svg)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(svg)
            return

        if route == "/api/events":
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "keep-alive")
            self.end_headers()

            q: queue.Queue = queue.Queue()
            with sse_lock:
                sse_clients.append(q)
            try:
                self.wfile.write(b"event: connected\ndata: {\"alive\": true}\n\n")
                self.wfile.flush()
                while not shutting_down.is_set():
                    try:
                        msg = q.get(timeout=1.5)
                        self.wfile.write(msg.encode("utf-8"))
                        self.wfile.flush()
                    except queue.Empty:
                        self.wfile.write(b": keepalive\n\n")
                        self.wfile.flush()
                self.wfile.write(b"event: shutdown\ndata: {\"alive\": false}\n\n")
                self.wfile.flush()
            except Exception:
                pass
            finally:
                with sse_lock:
                    if q in sse_clients:
                        sse_clients.remove(q)
            return

        # Static file serving for HTML / CSS / JS
        rel = "index.html" if route in ("/", "/index.html") else route.lstrip("/")
        file_path = (UI_DIR / rel).resolve()
        if not str(file_path).startswith(str(UI_DIR.resolve())) or not file_path.is_file():
            self.send_response(404)
            self.send_header("Content-Length", "9")
            self.end_headers()
            self.wfile.write(b"Not Found")
            return

        content_type = "text/html; charset=utf-8"
        if file_path.suffix == ".css":
            content_type = "text/css; charset=utf-8"
        elif file_path.suffix == ".js":
            content_type = "application/javascript; charset=utf-8"

        data = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self) -> None:
        route = urlparse(self.path).path

        if route == "/api/pin/refresh":
            pin = STATE.refresh_pin()
            self._send_json(200, {"pin": pin})
            return

        if route == "/api/settings":
            body = self._read_json_body()
            with STATE.lock:
                if body.get("authMode") in ("none", "pin", "credentials"):
                    STATE.settings["authMode"] = body["authMode"]
                if "staticPin" in body and str(body["staticPin"]).strip():
                    STATE.pin = str(body["staticPin"]).strip()[:12]
                    STATE.settings["staticPin"] = STATE.pin
                if "adminEmail" in body:
                    STATE.settings["adminEmail"] = str(body["adminEmail"]).strip()
                if "adminPassword" in body and str(body["adminPassword"]):
                    STATE.settings["adminPasswordHash"] = hash_password(str(body["adminPassword"]))
                if "allowRemoteInput" in body:
                    STATE.settings["allowRemoteInput"] = bool(body["allowRemoteInput"])
                if "defaultViewOnly" in body:
                    STATE.default_view_only = bool(body["defaultViewOnly"])
                    STATE.settings["defaultViewOnly"] = STATE.default_view_only
                if body.get("defaultStreamMode") in ("extend", "mirror"):
                    STATE.settings["defaultStreamMode"] = body["defaultStreamMode"]
                save_settings(STATE.settings)
            self._send_json(200, {"ok": True, "settings": STATE.get_public_settings()})
            return

        if route == "/api/display-mode":
            body = self._read_json_body()
            mode = body.get("mode", "extend")
            flag = "/clone" if mode == "clone" else "/extend"
            ok = False
            if sys.platform == "win32":
                try:
                    subprocess.Popen(["DisplaySwitch.exe", flag])
                    ok = True
                except Exception:
                    ok = False
            self._send_json(200, {"ok": ok, "mode": mode})
            return

        if route == "/api/teleport":
            body = self._read_json_body()
            direction = "left" if body.get("direction") == "left" else "right"
            ok = send_win_shift_arrow(direction)
            self._send_json(200, {"ok": ok, "direction": direction})
            return

        if route == "/api/shutdown":
            self._send_json(200, {"ok": True})
            threading.Thread(target=shutdown_all, daemon=True).start()
            return

        if route == "/api/signaling/send":
            body = self._read_json_body()
            session_id = body.get("sessionId")
            message = body.get("message")
            ok = send_ws_to_session(session_id, message)
            self._send_json(200, {"ok": ok})
            return

        if route == "/api/input":
            body = self._read_json_body()
            session_id = body.get("sessionId")
            event = body.get("event") if isinstance(body.get("event"), dict) else body
            if session_id:
                with STATE.lock:
                    sess = STATE.sessions.get(session_id)
                    if sess and sess.get("viewOnly"):
                        self._send_json(200, {"ok": False, "blocked": "view_only"})
                        return
            INPUT_BRIDGE.send(event)
            self._send_json(200, {"ok": True})
            return

        if route == "/api/trusted/revoke":
            body = self._read_json_body()
            revoke_all = bool(body.get("all", False))
            target_id = body.get("deviceId")
            with STATE.lock:
                if revoke_all:
                    STATE.trusted_devices.clear()
                elif target_id:
                    to_del = [k for k, v in STATE.trusted_devices.items() if v.get("deviceId") == target_id]
                    for k in to_del:
                        del STATE.trusted_devices[k]
                save_trusted_devices(STATE.trusted_devices)
            self._send_json(200, {"ok": True})
            return

        if route == "/api/settings/view-only":
            body = self._read_json_body()
            STATE.default_view_only = bool(body.get("viewOnly", False))
            self._send_json(200, {"ok": True, "viewOnly": STATE.default_view_only})
            return

        if route == "/api/session/view-only":
            body = self._read_json_body()
            session_id = body.get("sessionId")
            view_only = bool(body.get("viewOnly", False))
            with STATE.lock:
                sess = STATE.sessions.get(session_id)
                if sess:
                    sess["viewOnly"] = view_only
            send_ws_to_session(session_id, {"type": "view_only", "viewOnly": view_only})
            self._send_json(200, {"ok": True, "viewOnly": view_only})
            return

        if route == "/api/session/switch-screen":
            body = self._read_json_body()
            session_id = body.get("sessionId")
            source_index = int(body.get("sourceIndex", 0))
            actual = RTC_HOST.switch_source(session_id, source_index)
            self._send_json(200, {"ok": True, "sourceIndex": actual})
            return

        if route == "/api/session/stop":
            body = self._read_json_body()
            session_id = body.get("sessionId")
            send_ws_to_session(
                session_id,
                {
                    "type": "session_stop",
                    "sessionId": session_id,
                    "fromDeviceId": STATE.device_id,
                    "toDeviceId": "web",
                    "reason": "Stopped by host",
                    "timestamp": int(time.time() * 1000),
                },
            )
            RTC_HOST.stop_session(session_id)
            with STATE.lock:
                STATE.sessions.pop(session_id, None)
            broadcast_sse("session_ended", {"sessionId": session_id})
            self._send_json(200, {"ok": True})
            return

        if route == "/api/firewall/allow":
            ok = allow_firewall_ports()
            self._send_json(200, {"ok": ok})
            return

        if route == "/api/firewall/refresh":
            STATE.firewall_allowed = check_firewall_allowed()
            self._send_json(200, {"allowed": STATE.firewall_allowed})
            return

        if route == "/api/window/minimize-tray":
            global tray_hidden_mode
            tray_hidden_mode = True
            threading.Thread(target=cleanup_browser, daemon=True).start()
            self._send_json(200, {"ok": True})
            return

        self._send_json(404, {"error": "Unknown endpoint"})


class WebSocketClient:
    """Minimal RFC 6455 WebSocket wrapper over a raw socket."""

    def __init__(self, conn: socket.socket) -> None:
        self.conn = conn
        self.send_lock = threading.Lock()
        self.closed = False

    def send_text(self, text: str) -> bool:
        if self.closed:
            return False
        data = text.encode("utf-8")
        length = len(data)
        if length < 126:
            header = bytes([0x81, length])
        elif length < 65536:
            header = bytes([0x81, 126]) + struct.pack("!H", length)
        else:
            header = bytes([0x81, 127]) + struct.pack("!Q", length)
        with self.send_lock:
            try:
                self.conn.sendall(header + data)
                return True
            except Exception:
                self.closed = True
                return False

    def send_pong(self, payload: bytes = b"") -> None:
        header = bytes([0x8A, len(payload) & 0x7F])
        with self.send_lock:
            try:
                self.conn.sendall(header + payload)
            except Exception:
                self.closed = True

    def _recv_exact(self, n: int) -> bytes | None:
        buf = bytearray()
        while len(buf) < n:
            chunk = self.conn.recv(n - len(buf))
            if not chunk:
                return None
            buf.extend(chunk)
        return bytes(buf)

    def read_message(self) -> str | None:
        while not self.closed and not shutting_down.is_set():
            hdr = self._recv_exact(2)
            if not hdr:
                return None
            b1, b2 = hdr[0], hdr[1]
            opcode = b1 & 0x0F
            masked = bool(b2 & 0x80)
            length = b2 & 0x7F

            if length == 126:
                ext = self._recv_exact(2)
                if not ext:
                    return None
                length = struct.unpack("!H", ext)[0]
            elif length == 127:
                ext = self._recv_exact(8)
                if not ext:
                    return None
                length = struct.unpack("!Q", ext)[0]

            mask_key = self._recv_exact(4) if masked else b""
            if masked and not mask_key:
                return None

            payload = self._recv_exact(length) if length > 0 else b""
            if payload is None:
                return None

            if masked and payload:
                payload = bytes(b ^ mask_key[i % 4] for i, b in enumerate(payload))

            if opcode == 0x8:  # Close
                self.closed = True
                return None
            if opcode == 0x9:  # Ping
                self.send_pong(payload)
                continue
            if opcode == 0x1:  # Text
                return payload.decode("utf-8", errors="replace")
        return None


def send_ws_to_session(session_id: str | None, message: dict | None) -> bool:
    if not session_id or not isinstance(message, dict):
        return False
    with STATE.lock:
        sess = STATE.sessions.get(session_id)
        ws: WebSocketClient | None = sess.get("ws") if sess else None
    if not ws:
        return False
    return ws.send_text(json.dumps(message))


class WebReceiverHandler(BaseHTTPRequestHandler):
    """Serves mobile web-receiver static files and WebSocket signaling on 0.0.0.0:42889."""

    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        route = parsed.path

        # WebSocket upgrade on /ws
        if route == "/ws" and self.headers.get("Upgrade", "").lower() == "websocket":
            key = self.headers.get("Sec-WebSocket-Key")
            if not key:
                self.send_response(400)
                self.end_headers()
                return
            accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode("utf-8")).digest()).decode("utf-8")
            self.send_response(101, "Switching Protocols")
            self.send_header("Upgrade", "websocket")
            self.send_header("Connection", "Upgrade")
            self.send_header("Sec-WebSocket-Accept", accept)
            self.end_headers()
            self._handle_ws_loop()
            return

        if route == "/api/auth-config":
            pub = STATE.get_public_settings()
            body = json.dumps({
                "authMode": pub["authMode"],
                "defaultStreamMode": pub["defaultStreamMode"],
            }).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return

        if route in ("/", "/index.html"):
            target = WEB_RECEIVER_DIR / "index.html"
            ctype = "text/html; charset=utf-8"
        elif route == "/client.js":
            target = WEB_RECEIVER_DIR / "client.js"
            ctype = "application/javascript; charset=utf-8"
        else:
            self.send_response(404)
            self.send_header("Content-Length", "9")
            self.end_headers()
            self.wfile.write(b"Not Found")
            return

        if not target.is_file():
            self.send_response(404)
            self.send_header("Content-Length", "9")
            self.end_headers()
            self.wfile.write(b"Not Found")
            return

        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _handle_ws_loop(self) -> None:
        ws = WebSocketClient(self.connection)
        remote_ip = self.client_address[0] if self.client_address else "unknown"
        active_session_id: str | None = None

        try:
            while not shutting_down.is_set():
                raw = ws.read_message()
                if raw is None:
                    break
                try:
                    msg = json.loads(raw)
                except Exception:
                    continue

                mtype = msg.get("type")
                if mtype == "pair_request":
                    session_id = msg.get("sessionId") or f"sess_{secrets.token_hex(6)}"
                    provided_pin = str(msg.get("pinCode", "")).strip()
                    provided_email = str(msg.get("email", "")).strip().lower()
                    provided_password = str(msg.get("password", ""))
                    provided_token = str(msg.get("authToken", "")).strip()
                    remember = bool(msg.get("rememberDevice", True))
                    now = time.time()

                    with STATE.lock:
                        auth_mode = STATE.settings.get("authMode", "none")
                        allow_input = bool(STATE.settings.get("allowRemoteInput", True))
                        admin_email = str(STATE.settings.get("adminEmail", "")).strip().lower()
                        admin_pw_hash = str(STATE.settings.get("adminPasswordHash", ""))

                    trusted_entry = None
                    if provided_token:
                        with STATE.lock:
                            trusted_entry = STATE.trusted_devices.get(provided_token)

                    # In Testing / Open Mode ("none"), no PIN or password is required!
                    if auth_mode == "none":
                        pass
                    elif trusted_entry is not None:
                        pass
                    elif auth_mode == "credentials":
                        if not admin_email or not admin_pw_hash:
                            # Fallback if admin hasn't configured credentials yet
                            pass
                        elif provided_email != admin_email or hash_password(provided_password) != admin_pw_hash:
                            ws.send_text(
                                json.dumps(
                                    {
                                        "type": "pair_response",
                                        "sessionId": session_id,
                                        "fromDeviceId": STATE.device_id,
                                        "toDeviceId": msg.get("fromDeviceId", "web"),
                                        "approved": False,
                                        "reason": "Invalid Email ID or Password",
                                        "timestamp": int(now * 1000),
                                    }
                                )
                            )
                            continue
                    elif auth_mode == "pin":
                        current_pin, _ = STATE.get_pin_info()
                        if provided_pin != current_pin:
                            ws.send_text(
                                json.dumps(
                                    {
                                        "type": "pair_response",
                                        "sessionId": session_id,
                                        "fromDeviceId": STATE.device_id,
                                        "toDeviceId": msg.get("fromDeviceId", "web"),
                                        "approved": False,
                                        "reason": "Invalid PIN (First-time verification required)",
                                        "timestamp": int(now * 1000),
                                    }
                                )
                            )
                            continue

                    peer_dev = msg.get("senderDevice") or {"id": msg.get("fromDeviceId", "web"), "name": "Mobile Receiver", "os": "android"}
                    req_mode = msg.get("requestedMode", "extended_display")
                    is_view_only = (not allow_input) or bool(msg.get("viewOnly", False)) or req_mode == "view_only" or STATE.default_view_only

                    if trusted_entry is not None:
                        auth_token = provided_token
                        with STATE.lock:
                            trusted_entry["lastUsed"] = int(now * 1000)
                            save_trusted_devices(STATE.trusted_devices)
                    elif remember:
                        auth_token = secrets.token_hex(24)
                        with STATE.lock:
                            STATE.trusted_devices[auth_token] = {
                                "deviceId": peer_dev.get("id", msg.get("fromDeviceId", "web")),
                                "name": peer_dev.get("name", "Mobile Device"),
                                "os": peer_dev.get("os", "mobile"),
                                "createdAt": int(now * 1000),
                                "lastUsed": int(now * 1000),
                            }
                            save_trusted_devices(STATE.trusted_devices)
                    else:
                        auth_token = secrets.token_hex(24)

                    with STATE.lock:
                        STATE.failed_pin_attempts.pop(remote_ip, None)
                        STATE.sessions[session_id] = {
                            "sessionId": session_id,
                            "peerId": msg.get("fromDeviceId", "web"),
                            "peerDevice": peer_dev,
                            "mode": req_mode,
                            "viewOnly": is_view_only,
                            "sourceIndex": 1 if req_mode == "extended_display" else 0,
                            "ws": ws,
                        }
                    active_session_id = session_id

                    ws.send_text(
                        json.dumps(
                            {
                                "type": "pair_response",
                                "sessionId": session_id,
                                "fromDeviceId": STATE.device_id,
                                "toDeviceId": msg.get("fromDeviceId", "web"),
                                "approved": True,
                                "authToken": auth_token,
                                "trusted": remember or (trusted_entry is not None),
                                "viewOnly": is_view_only,
                                "timestamp": int(now * 1000),
                            }
                        )
                    )
                    broadcast_sse(
                        "session_started",
                        {
                            "sessionId": session_id,
                            "peerDevice": STATE.sessions[session_id]["peerDevice"],
                            "mode": STATE.sessions[session_id]["mode"],
                            "viewOnly": is_view_only,
                            "sourceIndex": STATE.sessions[session_id]["sourceIndex"],
                        },
                    )
                    # Automatically start backend DXGI WebRTC stream (zero clicks required)
                    RTC_HOST.start_session(session_id, msg.get("fromDeviceId", "web"), req_mode)
                    continue

                if mtype in ("offer", "answer", "ice_candidate", "display_config", "session_stop"):
                    msg_session = msg.get("sessionId")
                    with STATE.lock:
                        sess = STATE.sessions.get(msg_session)
                        is_owner = sess is not None and sess.get("ws") is ws
                    if not is_owner:
                        continue
                    if mtype == "answer" and msg.get("sdp"):
                        RTC_HOST.handle_answer(msg_session, msg["sdp"])
                    elif mtype == "ice_candidate" and msg.get("candidate"):
                        RTC_HOST.handle_ice_candidate(msg_session, msg["candidate"])
                    elif mtype == "session_stop":
                        RTC_HOST.stop_session(msg_session)
                        with STATE.lock:
                            STATE.sessions.pop(msg_session, None)
                        broadcast_sse("session_ended", {"sessionId": msg_session})
                    else:
                        broadcast_sse("signaling", msg)
        finally:
            if active_session_id:
                RTC_HOST.stop_session(active_session_id)
                with STATE.lock:
                    STATE.sessions.pop(active_session_id, None)
                broadcast_sse("session_ended", {"sessionId": active_session_id})


def find_browser_exe() -> str | None:
    candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    for c in candidates:
        if os.path.exists(c):
            return c
    return shutil.which("msedge") or shutil.which("chrome")


def launch_browser_app(port: int) -> subprocess.Popen | None:
    global temp_profile_dir
    exe = find_browser_exe()
    if not exe:
        print("[AirDesk UI] Edge/Chrome not found. Open manually: http://127.0.0.1:%d" % port)
        return None

    temp_profile_dir = tempfile.mkdtemp(prefix="airdesk_ui_")
    url = f"http://127.0.0.1:{port}/"
    args = [
        exe,
        f"--app={url}",
        f"--user-data-dir={temp_profile_dir}",
        "--window-size=1220,780",
        "--no-first-run",
        "--no-default-browser-check",
    ]
    return subprocess.Popen(args)


def cleanup_browser() -> None:
    global browser_proc, temp_profile_dir
    if browser_proc is not None and browser_proc.poll() is None:
        try:
            if sys.platform == "win32":
                subprocess.run(
                    ["taskkill", "/F", "/T", "/PID", str(browser_proc.pid)],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=3,
                )
            else:
                browser_proc.terminate()
        except Exception:
            pass
    browser_proc = None

    if temp_profile_dir and os.path.exists(temp_profile_dir):
        try:
            shutil.rmtree(temp_profile_dir, ignore_errors=True)
        except Exception:
            pass
    temp_profile_dir = None


def shutdown_all(*_args) -> None:
    global tray_icon
    if shutting_down.is_set():
        return
    shutting_down.set()
    broadcast_sse("shutdown", {"alive": False})
    INPUT_BRIDGE.stop()
    if tray_icon is not None:
        try:
            tray_icon.stop()
        except Exception:
            pass
    time.sleep(0.15)
    cleanup_browser()
    os._exit(0)


def create_tray_icon_image():
    img = Image.new("RGBA", (64, 64), (11, 15, 23, 255))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((6, 12, 58, 46), radius=8, outline=(34, 211, 238, 255), width=4)
    draw.line((22, 54, 42, 54), fill=(129, 140, 248, 255), width=4)
    return img


def start_system_tray() -> None:
    global tray_icon, browser_proc, tray_hidden_mode
    if not HAS_TRAY:
        return

    def on_open(_icon, _item):
        global browser_proc, tray_hidden_mode
        tray_hidden_mode = False
        if browser_proc is None or browser_proc.poll() is not None:
            browser_proc = launch_browser_app(UI_PORT)

    def on_rotate(_icon, _item):
        STATE.refresh_pin()

    def on_firewall(_icon, _item):
        allow_firewall_ports()

    def on_quit(_icon, _item):
        shutdown_all()

    menu = pystray.Menu(
        pystray.MenuItem("Open AirDesk UI", on_open, default=True),
        pystray.MenuItem("Rotate Host PIN", on_rotate),
        pystray.MenuItem("Allow Firewall Ports (42888/42889)", on_firewall),
        pystray.MenuItem("Quit AirDesk", on_quit),
    )
    tray_icon = pystray.Icon("AirDesk", create_tray_icon_image(), "AirDesk Host", menu)
    threading.Thread(target=tray_icon.run, daemon=True).start()


class QuietThreadingHTTPServer(ThreadingHTTPServer):
    """ThreadingHTTPServer that suppresses normal browser keep-alive disconnect tracebacks."""

    daemon_threads = True

    def handle_error(self, request, client_address) -> None:
        exc = sys.exc_info()[1]
        if isinstance(exc, (ConnectionResetError, ConnectionAbortedError, BrokenPipeError, OSError)) or shutting_down.is_set():
            return
        super().handle_error(request, client_address)


def start_web_receiver_server() -> ThreadingHTTPServer | None:
    """Bind 0.0.0.0:42889 so mobile devices on LAN can load the receiver & pair via WebSocket."""
    try:
        srv = QuietThreadingHTTPServer(("0.0.0.0", SIGNALING_PORT), WebReceiverHandler)
        STATE.signaling_port_open = True
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        print(f"[AirDesk Mobile Receiver] Listening on http://0.0.0.0:{SIGNALING_PORT}")
        return srv
    except OSError as exc:
        STATE.signaling_port_open = STATE._check_port_open(SIGNALING_PORT)
        print(f"[AirDesk Mobile Receiver] Port {SIGNALING_PORT} already bound ({exc}); reusing existing listener.")
        return None


def main() -> None:
    global browser_proc
    no_browser = "--no-browser" in sys.argv

    signal.signal(signal.SIGINT, shutdown_all)
    signal.signal(signal.SIGTERM, shutdown_all)
    if hasattr(signal, "SIGBREAK"):
        signal.signal(signal.SIGBREAK, shutdown_all)
    atexit.register(cleanup_browser)
    atexit.register(INPUT_BRIDGE.stop)

    INPUT_BRIDGE.start()
    start_web_receiver_server()

    server = QuietThreadingHTTPServer(("127.0.0.1", UI_PORT), AirDeskUiHandler)
    threading.Thread(target=udp_discovery_loop, daemon=True).start()
    threading.Thread(target=server.serve_forever, daemon=True).start()

    print(f"[AirDesk Windows UI] Backend running at http://127.0.0.1:{UI_PORT}")

    if not no_browser:
        start_system_tray()
        browser_proc = launch_browser_app(UI_PORT)
        if browser_proc is not None:
            # Close backend automatically if user closes the app window (unless minimized to tray)
            while not shutting_down.is_set():
                if browser_proc is not None and browser_proc.poll() is not None:
                    if tray_hidden_mode:
                        browser_proc = None
                    else:
                        print("[AirDesk Windows UI] Window closed. Stopping backend...")
                        shutdown_all()
                        break
                time.sleep(0.4)
            return

    while not shutting_down.is_set():
        time.sleep(0.5)


if __name__ == "__main__":
    main()
