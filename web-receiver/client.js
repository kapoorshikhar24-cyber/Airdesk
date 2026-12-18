/**
 * AirDesk Web Receiver Client
 * Handles WebRTC connection, audio/video playback, and touch/mouse input forwarding
 */

let peerConnection = null;
let dataChannel = null;
let signalingWs = null;
const videoElem = document.getElementById('remote-video');
const streamContainer = document.getElementById('stream-container');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const welcomeModal = document.getElementById('welcome-modal');
const touchIndicator = document.getElementById('touchpad-indicator');

const TRUSTED_TOKEN_KEY = 'airdesk_trusted_token';
const myDeviceId = 'web_' + Math.random().toString(36).substring(2, 9);
let hostDeviceId = null;
let currentSessionId = null;
let pendingIceCandidates = [];
let isViewOnlyMode = false;
let hostAuthMode = 'none';
const viewOnlyBadge = document.getElementById('view-only-badge');
const trustedReconnectBtn = document.getElementById('trusted-reconnect-btn');
const rememberCheck = document.getElementById('remember-device-check');
const pinGroup = document.getElementById('pin-group');
const credentialsGroup = document.getElementById('credentials-group');
const openModeNotice = document.getElementById('open-mode-notice');

function updateViewOnlyUi(enabled) {
  isViewOnlyMode = Boolean(enabled);
  if (viewOnlyBadge) {
    viewOnlyBadge.style.display = isViewOnlyMode ? 'flex' : 'none';
  }
}

function refreshTrustedButton() {
  if (!trustedReconnectBtn) return;
  const saved = localStorage.getItem(TRUSTED_TOKEN_KEY);
  trustedReconnectBtn.style.display = saved ? 'block' : 'none';
}

function setStatus(status, color) {
  statusText.textContent = status;
  if (color) {
    statusDot.style.background = color;
    statusDot.style.boxShadow = `0 0 8px ${color}`;
  }
}

let currentScreenMode = 0; // 0 = Duplicate / Mirror (Screen 1, Default), 1 = Extend (Display 2)
const switchModeBtn = document.getElementById('switch-mode-btn');
if (switchModeBtn) {
  switchModeBtn.textContent = '📱 Switch to Extend (Display 2)';
  switchModeBtn.addEventListener('click', () => {
    currentScreenMode = currentScreenMode === 1 ? 0 : 1;
    switchModeBtn.textContent = currentScreenMode === 0 ? '📱 Switch to Extend (Display 2)' : '🖥️ Switch to Mirror (PC Screen)';
    sendInput({
      type: 'switch_screen',
      sourceIndex: currentScreenMode,
    });
  });
}

document.getElementById('connect-btn').addEventListener('click', () => {
  const pin = document.getElementById('pin-input')?.value.trim() || '';
  const email = document.getElementById('email-input')?.value.trim() || '';
  const password = document.getElementById('password-input')?.value || '';
  const deviceName = document.getElementById('device-name-input').value.trim() || 'Web Device';

  if (hostAuthMode === 'pin' && !pin) {
    alert('Please enter the first-time PIN shown in AirDesk Settings');
    return;
  }
  if (hostAuthMode === 'credentials' && (!email || !password)) {
    alert('Please enter your Email ID and Password');
    return;
  }

  const selectedModeRadio = document.querySelector('input[name="display-mode"]:checked');
  if (selectedModeRadio) {
    currentScreenMode = parseInt(selectedModeRadio.value, 10);
    if (switchModeBtn) {
      switchModeBtn.textContent = currentScreenMode === 0 ? '📱 Switch to Extend (Display 2)' : '🖥️ Switch to Mirror (PC Screen)';
    }
  }

  welcomeModal.style.display = 'none';
  initSignaling(pin, deviceName, null, email, password);
});

if (trustedReconnectBtn) {
  trustedReconnectBtn.addEventListener('click', () => {
    const token = localStorage.getItem(TRUSTED_TOKEN_KEY);
    if (!token) return;
    const deviceName = document.getElementById('device-name-input').value.trim() || 'Web Device';
    welcomeModal.style.display = 'none';
    initSignaling('', deviceName, token, '', '');
  });
}

function applyAuthModeUi(mode) {
  hostAuthMode = mode || 'none';
  if (pinGroup) pinGroup.style.display = hostAuthMode === 'pin' ? 'block' : 'none';
  if (credentialsGroup) credentialsGroup.style.display = hostAuthMode === 'credentials' ? 'block' : 'none';
  if (openModeNotice) openModeNotice.style.display = hostAuthMode === 'none' ? 'block' : 'none';
}

// Auto-detect auth config & QR code params on load
window.addEventListener('DOMContentLoaded', async () => {
  refreshTrustedButton();
  const urlParams = new URLSearchParams(window.location.search);
  const pinParam = urlParams.get('pin');
  const autoConnect = urlParams.get('auto');
  const modeParam = urlParams.get('mode');

  try {
    const cfgRes = await fetch('/api/auth-config', { cache: 'no-store' });
    if (cfgRes.ok) {
      const cfg = await cfgRes.json();
      applyAuthModeUi(cfg.authMode);
    }
  } catch {
    applyAuthModeUi('none');
  }

  setupInputListeners();
  syncContainerDimensions();

  if (modeParam === 'extend' || modeParam === '1') {
    currentScreenMode = 1;
  } else {
    currentScreenMode = 0;
  }
  if (switchModeBtn) {
    switchModeBtn.textContent = currentScreenMode === 0 ? '📱 Switch to Extend (Display 2)' : '🖥️ Switch to Mirror (PC Screen)';
  }

  if (pinParam) {
    const pinInput = document.getElementById('pin-input');
    if (pinInput) pinInput.value = pinParam;
  }

  if (autoConnect === '1' || autoConnect === 'true') {
    const savedToken = localStorage.getItem(TRUSTED_TOKEN_KEY);
    if (hostAuthMode === 'none' || savedToken || (hostAuthMode === 'pin' && pinParam)) {
      const deviceName = document.getElementById('device-name-input')?.value.trim() || 'Mobile Device';
      welcomeModal.style.display = 'none';
      setStatus('Connecting...', '#38bdf8');
      initSignaling(pinParam || '', deviceName, savedToken, '', '');
    }
  }
});

const teleportBtn = document.getElementById('teleport-win-btn');
if (teleportBtn) {
  teleportBtn.addEventListener('click', () => {
    sendInput({
      type: 'teleport_window',
      direction: 'right',
    });
  });
}

document.getElementById('fullscreen-btn').addEventListener('click', async () => {
  if (!document.fullscreenElement) {
    try {
      await document.documentElement.requestFullscreen();
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape').catch(() => {});
      }
    } catch (err) {
      console.error(err);
    }
  } else {
    document.exitFullscreen().catch(err => console.error(err));
  }
});

// Landscape Rotation Control & Physical Orientation Sync
let isForcedLandscape = false;
const rotateBtn = document.getElementById('rotate-btn');
const resetZoomBtn = document.getElementById('reset-zoom-btn');

function syncContainerDimensions() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (isForcedLandscape) {
    streamContainer.style.width = `${vh}px`;
    streamContainer.style.height = `${vw}px`;
  } else {
    streamContainer.style.width = `${vw}px`;
    streamContainer.style.height = `${vh}px`;
  }
}

function updateLandscapeState(forceCss) {
  isForcedLandscape = Boolean(forceCss);
  streamContainer.classList.toggle('landscape-forced', isForcedLandscape);
  syncContainerDimensions();
  if (rotateBtn) {
    rotateBtn.textContent = isForcedLandscape ? '📱 Portrait' : '🔄 Landscape';
  }
  resetZoom();
}

if (rotateBtn) {
  rotateBtn.addEventListener('click', async () => {
    if (!isForcedLandscape && screen.orientation && screen.orientation.lock) {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
        await screen.orientation.lock('landscape');
        syncContainerDimensions();
        return;
      } catch {
        // Fallback to CSS 90deg landscape rotation
      }
    }
    updateLandscapeState(!isForcedLandscape);
  });
}

// Clear forced CSS rotation when device physically rotates into landscape
function handleOrientationChange() {
  const isNativeLandscape = window.innerWidth > window.innerHeight;
  if (isNativeLandscape && isForcedLandscape) {
    updateLandscapeState(false);
  } else {
    syncContainerDimensions();
    clampPan();
    applyVideoTransform();
  }
}
window.addEventListener('orientationchange', () => setTimeout(handleOrientationChange, 120));
window.addEventListener('resize', handleOrientationChange);
if (screen.orientation && screen.orientation.addEventListener) {
  screen.orientation.addEventListener('change', () => setTimeout(handleOrientationChange, 120));
}

// HUD Collapse / Expand & Disconnect
const overlayElem = document.getElementById('overlay');
const hudToggleBtn = document.getElementById('hud-toggle-btn');
if (hudToggleBtn && overlayElem) {
  hudToggleBtn.addEventListener('click', () => {
    overlayElem.classList.toggle('collapsed');
  });
}

const disconnectBtn = document.getElementById('disconnect-btn');
if (disconnectBtn) {
  disconnectBtn.addEventListener('click', () => {
    closePeerConnection();
    if (signalingWs && signalingWs.readyState === WebSocket.OPEN) {
      signalingWs.close();
    }
    setStatus('Disconnected', '#ef4444');
    welcomeModal.style.display = 'flex';
  });
}

// Highlight active mode card on Welcome Modal
const mirrorCard = document.getElementById('mode-card-mirror');
const extendCard = document.getElementById('mode-card-extend');
document.querySelectorAll('input[name="display-mode"]').forEach((radio) => {
  radio.addEventListener('change', (e) => {
    const isExtend = e.target.value === '1';
    if (mirrorCard && extendCard) {
      mirrorCard.classList.toggle('active-mirror', !isExtend);
      extendCard.classList.toggle('active-extend', isExtend);
    }
  });
});

function initSignaling(pin, deviceName, trustedToken, email, password) {
  const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${wsProto}//${window.location.host}/ws`;

  setStatus('Connecting to host...', '#f59e0b');
  signalingWs = new WebSocket(wsUrl);

  signalingWs.onopen = () => {
    setStatus('Requesting pairing...', '#f59e0b');
    // Register web device
    const registerMsg = {
      type: 'register',
      device: {
        id: myDeviceId,
        name: deviceName,
        os: /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'linux',
        capabilities: {
          receiveRemoteDesktop: true,
          receiveExtendedDisplay: true,
          touchInput: true,
          audioStreaming: true
        }
      }
    };
    signalingWs.send(JSON.stringify(registerMsg));

    // Request Pair with Open Mode, First-Time PIN, Email/Password, or Trusted Token
    const pairMsg = {
      type: 'pair_request',
      sessionId: 'sess_' + Date.now(),
      fromDeviceId: myDeviceId,
      toDeviceId: 'host', // server routes to host
      timestamp: Date.now(),
      senderDevice: registerMsg.device,
      requestedMode: currentScreenMode === 0 ? 'remote_desktop' : 'extended_display',
      pinRequired: hostAuthMode !== 'none' && !trustedToken,
      pinCode: pin || undefined,
      email: email || undefined,
      password: password || undefined,
      authToken: trustedToken || undefined,
      rememberDevice: rememberCheck ? rememberCheck.checked : true
    };
    signalingWs.send(JSON.stringify(pairMsg));
  };

  signalingWs.onmessage = async (event) => {
    const msg = JSON.parse(event.data);
    handleSignalingMessage(msg);
  };

  signalingWs.onclose = () => {
    closePeerConnection();
    setStatus('Disconnected', '#ef4444');
    setTimeout(() => { welcomeModal.style.display = 'flex'; }, 1000);
  };
}

async function handleSignalingMessage(msg) {
  switch (msg.type) {
    case 'pair_response':
      if (msg.approved) {
        if (msg.trusted && msg.authToken) {
          localStorage.setItem(TRUSTED_TOKEN_KEY, msg.authToken);
          refreshTrustedButton();
        }
        updateViewOnlyUi(msg.viewOnly);
        setStatus('Paired. Waiting for stream...', '#3b82f6');
        hostDeviceId = msg.fromDeviceId;
        currentSessionId = msg.sessionId;
        setupWebRTC();
      } else {
        localStorage.removeItem(TRUSTED_TOKEN_KEY);
        refreshTrustedButton();
        alert('Pairing rejected: ' + (msg.reason || 'Invalid PIN'));
        welcomeModal.style.display = 'flex';
      }
      break;

    case 'view_only':
      updateViewOnlyUi(msg.viewOnly);
      break;

    case 'offer':
      await handleOffer(msg);
      break;

    case 'ice_candidate':
      if (peerConnection && msg.candidate) {
        if (peerConnection.remoteDescription) {
          await peerConnection.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } else {
          pendingIceCandidates.push(msg.candidate);
        }
      }
      break;

    case 'session_stop':
      setStatus('Session stopped by host', '#ef4444');
      closePeerConnection();
      welcomeModal.style.display = 'flex';
      break;
  }
}

function setupWebRTC() {
  const config = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' }
    ]
  };

  peerConnection = new RTCPeerConnection(config);

  peerConnection.ontrack = (event) => {
    console.log('Received remote track:', event.track.kind);
    const stream = (event.streams && event.streams[0]) ? event.streams[0] : new MediaStream([event.track]);
    videoElem.srcObject = stream;
    setStatus('Live Stream Connected', '#10b981');
    videoElem.play().catch(e => console.log('Autoplay handled:', e));
  };

  peerConnection.ondatachannel = (event) => {
    dataChannel = event.channel;
    setupDataChannel(dataChannel);
  };

  peerConnection.onicecandidate = (event) => {
    if (event.candidate && signalingWs.readyState === WebSocket.OPEN) {
      signalingWs.send(JSON.stringify({
        type: 'ice_candidate',
        sessionId: currentSessionId,
        fromDeviceId: myDeviceId,
        toDeviceId: hostDeviceId,
        candidate: event.candidate,
        timestamp: Date.now()
      }));
    }
  };
}

async function handleOffer(msg) {
  if (!peerConnection) setupWebRTC();

  await peerConnection.setRemoteDescription(new RTCSessionDescription(msg.sdp));
  for (const candidate of pendingIceCandidates) {
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  }
  pendingIceCandidates = [];

  const answer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answer);

  signalingWs.send(JSON.stringify({
    type: 'answer',
    sessionId: msg.sessionId,
    fromDeviceId: myDeviceId,
    toDeviceId: msg.fromDeviceId,
    sdp: answer,
    timestamp: Date.now()
  }));
}

function setupDataChannel(channel) {
  channel.onopen = () => {
    console.log('WebRTC DataChannel ready for input events');
    setupInputListeners();
    // Sync initial display mode with host
    sendInput({
      type: 'switch_screen',
      sourceIndex: currentScreenMode,
    });
  };
}

function sendInput(event) {
  if (isViewOnlyMode && event && !['switch_screen'].includes(event.type)) {
    return;
  }
  if (dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify(event));
  }
}

let inputListenersAttached = false;
let zoomScale = 1.0;
let panX = 0;
let panY = 0;
let activeTouchCount = 0;
let isPinching = false;
let pinchStartDist = 0;
let pinchStartScale = 1.0;
let pinchLastMid = { x: 0, y: 0 };
let isZoomPanning = false;
let zoomPanStart = { x: 0, y: 0 };
let zoomPanLast = { x: 0, y: 0 };

function applyVideoTransform() {
  if (!videoElem) return;
  if (zoomScale <= 1.01) {
    videoElem.style.transform = '';
    if (resetZoomBtn) resetZoomBtn.style.display = 'none';
  } else {
    videoElem.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomScale})`;
    if (resetZoomBtn) {
      resetZoomBtn.style.display = 'inline-block';
      resetZoomBtn.textContent = `🔍 ${zoomScale.toFixed(1)}×`;
    }
  }
}

function clampPan() {
  if (zoomScale <= 1.01) {
    panX = 0;
    panY = 0;
    return;
  }
  const rect = streamContainer.getBoundingClientRect();
  const maxPanX = (rect.width * (zoomScale - 1)) / 2;
  const maxPanY = (rect.height * (zoomScale - 1)) / 2;
  panX = Math.max(-maxPanX, Math.min(maxPanX, panX));
  panY = Math.max(-maxPanY, Math.min(maxPanY, panY));
}

function resetZoom() {
  zoomScale = 1.0;
  panX = 0;
  panY = 0;
  applyVideoTransform();
}

if (resetZoomBtn) {
  resetZoomBtn.addEventListener('click', resetZoom);
}

function getTouchMetrics(touches) {
  const t0 = touches[0];
  const t1 = touches[1];
  return {
    dist: Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY),
    mid: { x: (t0.clientX + t1.clientX) / 2, y: (t0.clientY + t1.clientY) / 2 },
  };
}

function getNormalizedVideoCoords(clientX, clientY) {
  const rect = videoElem.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;

  // When CSS 90deg clockwise rotation is active, screen X maps to top->bottom and screen Y maps to right->left
  if (isForcedLandscape) {
    const rawX = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const rawY = Math.max(0, Math.min(1, 1 - (clientX - rect.left) / rect.width));
    return { x: rawX, y: rawY };
  }

  let renderLeft = rect.left;
  let renderTop = rect.top;
  let renderWidth = rect.width;
  let renderHeight = rect.height;

  // Account for object-fit: contain letterboxing/pillarboxing
  if (videoElem.videoWidth > 0 && videoElem.videoHeight > 0) {
    const videoAspect = videoElem.videoWidth / videoElem.videoHeight;
    const containerAspect = rect.width / rect.height;
    if (videoAspect > containerAspect) {
      renderHeight = rect.width / videoAspect;
      renderTop = rect.top + (rect.height - renderHeight) / 2;
    } else {
      renderWidth = rect.height * videoAspect;
      renderLeft = rect.left + (rect.width - renderWidth) / 2;
    }
  }

  return {
    x: Math.max(0, Math.min(1, (clientX - renderLeft) / renderWidth)),
    y: Math.max(0, Math.min(1, (clientY - renderTop) / renderHeight)),
  };
}

function getMouseButtonName(button) {
  return button === 2 ? 'right' : button === 1 ? 'middle' : 'left';
}

function isTypingInUi(e) {
  const tag = e.target && e.target.tagName;
  return welcomeModal.style.display !== 'none' || tag === 'INPUT' || tag === 'TEXTAREA';
}

function setupInputListeners() {
  if (inputListenersAttached) return;
  inputListenersAttached = true;

  // Native TouchEvents for 2-finger pinch-to-zoom & 1-finger scroll/pan when zoomed in
  streamContainer.addEventListener('touchstart', (e) => {
    activeTouchCount = e.touches.length;
    if (e.touches.length >= 2) {
      e.preventDefault();
      isPinching = true;
      isZoomPanning = false;
      const metrics = getTouchMetrics(e.touches);
      pinchStartDist = metrics.dist || 1;
      pinchStartScale = zoomScale;
      pinchLastMid = metrics.mid;
    } else if (e.touches.length === 1 && zoomScale > 1.05) {
      isZoomPanning = false;
      zoomPanStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      zoomPanLast = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  }, { passive: false });

  streamContainer.addEventListener('touchmove', (e) => {
    activeTouchCount = e.touches.length;
    if (e.touches.length >= 2) {
      e.preventDefault();
      if (!isPinching) {
        isPinching = true;
        const m = getTouchMetrics(e.touches);
        pinchStartDist = m.dist || 1;
        pinchStartScale = zoomScale;
        pinchLastMid = m.mid;
        return;
      }
      const metrics = getTouchMetrics(e.touches);
      const nextScale = Math.max(1.0, Math.min(4.0, pinchStartScale * (metrics.dist / pinchStartDist)));
      const dx = metrics.mid.x - pinchLastMid.x;
      const dy = metrics.mid.y - pinchLastMid.y;
      pinchLastMid = metrics.mid;

      zoomScale = nextScale;
      if (isForcedLandscape) {
        panX += dy;
        panY -= dx;
      } else {
        panX += dx;
        panY += dy;
      }
      clampPan();
      applyVideoTransform();
    } else if (e.touches.length === 1 && zoomScale > 1.05 && !isPinching) {
      const tx = e.touches[0].clientX;
      const ty = e.touches[0].clientY;
      const moved = Math.hypot(tx - zoomPanStart.x, ty - zoomPanStart.y);
      if (moved > 6) {
        e.preventDefault();
        isZoomPanning = true;
        const dx = tx - zoomPanLast.x;
        const dy = ty - zoomPanLast.y;
        zoomPanLast = { x: tx, y: ty };
        if (isForcedLandscape) {
          panX += dy;
          panY -= dx;
        } else {
          panX += dx;
          panY += dy;
        }
        clampPan();
        applyVideoTransform();
      }
    }
  }, { passive: false });

  streamContainer.addEventListener('touchend', (e) => {
    activeTouchCount = e.touches.length;
    if (e.touches.length < 2) {
      setTimeout(() => {
        if (activeTouchCount < 2) isPinching = false;
      }, 60);
    }
    if (e.touches.length === 0) {
      setTimeout(() => {
        isZoomPanning = false;
      }, 40);
    }
  }, { passive: false });

  streamContainer.addEventListener('touchcancel', (e) => {
    activeTouchCount = e.touches.length;
    if (e.touches.length < 2) isPinching = false;
    isZoomPanning = false;
  });

  // Single-finger / mouse pointer forwarding (suppressed while pinching or scrolling zoomed view)
  streamContainer.addEventListener('pointerdown', (e) => {
    if (isPinching || activeTouchCount >= 2 || isZoomPanning) return;

    if (touchIndicator) {
      touchIndicator.style.left = `${e.clientX}px`;
      touchIndicator.style.top = `${e.clientY}px`;
      touchIndicator.style.display = 'block';
      setTimeout(() => {
        touchIndicator.style.display = 'none';
      }, 220);
    }

    const coords = getNormalizedVideoCoords(e.clientX, e.clientY);
    if (!coords) return;

    sendInput({
      type: 'mouse_down',
      button: getMouseButtonName(e.button),
      x: coords.x,
      y: coords.y,
      normalized: true
    });
  });

  streamContainer.addEventListener('pointermove', (e) => {
    if (isPinching || activeTouchCount >= 2 || isZoomPanning) return;

    const coords = getNormalizedVideoCoords(e.clientX, e.clientY);
    if (!coords) return;

    sendInput({
      type: 'mouse_move',
      x: coords.x,
      y: coords.y,
      normalized: true
    });
  });

  streamContainer.addEventListener('pointerup', (e) => {
    if (isPinching || activeTouchCount >= 2 || isZoomPanning) return;

    const coords = getNormalizedVideoCoords(e.clientX, e.clientY);
    if (!coords) return;

    sendInput({
      type: 'mouse_up',
      button: getMouseButtonName(e.button),
      x: coords.x,
      y: coords.y,
      normalized: true
    });
  });

  window.addEventListener('wheel', (e) => {
    sendInput({
      type: 'mouse_wheel',
      deltaX: e.deltaX,
      deltaY: e.deltaY
    });
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (isTypingInUi(e)) return;
    sendInput({
      type: 'key_down',
      key: e.key,
      code: e.code,
      keyCode: e.keyCode,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
      metaKey: e.metaKey
    });
  });

  window.addEventListener('keyup', (e) => {
    if (isTypingInUi(e)) return;
    sendInput({
      type: 'key_up',
      key: e.key,
      code: e.code,
      keyCode: e.keyCode,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
      metaKey: e.metaKey
    });
  });

  // Hidden native keyboard trigger (no visible HUD bar)
  const kbBtn = document.getElementById('keyboard-btn');
  const kbInput = document.getElementById('mobile-type-input');

  function sendSpecialKey(vk, keyName) {
    sendInput({ type: 'key_down', key: keyName, code: keyName, keyCode: vk, altKey: false, ctrlKey: false, shiftKey: false, metaKey: false });
    sendInput({ type: 'key_up', key: keyName, code: keyName, keyCode: vk, altKey: false, ctrlKey: false, shiftKey: false, metaKey: false });
  }

  if (kbBtn && kbInput) {
    kbBtn.addEventListener('click', () => {
      if (document.activeElement === kbInput) {
        kbInput.blur();
      } else {
        kbInput.value = '';
        kbInput.focus();
      }
    });

    kbInput.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && kbInput.value.length === 0) {
        e.preventDefault();
        sendSpecialKey(8, 'Backspace');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        sendSpecialKey(13, 'Enter');
        kbInput.value = '';
      } else if (e.key === 'Tab') {
        e.preventDefault();
        sendSpecialKey(9, 'Tab');
      } else if (e.key === 'Escape') {
        kbInput.blur();
      }
    });

    let isComposing = false;
    function flushKbInput() {
      const text = kbInput.value;
      if (text) {
        sendInput({ type: 'text_input', text });
        kbInput.value = '';
      }
    }

    kbInput.addEventListener('compositionstart', () => {
      isComposing = true;
    });

    kbInput.addEventListener('compositionend', () => {
      isComposing = false;
      flushKbInput();
    });

    kbInput.addEventListener('input', (e) => {
      if (isComposing || e.isComposing) return;
      flushKbInput();
    });
  }
}

function closePeerConnection() {
  pendingIceCandidates = [];
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }
  if (dataChannel) {
    dataChannel.close();
    dataChannel = null;
  }
}
