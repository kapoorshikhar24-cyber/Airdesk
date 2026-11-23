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

const myDeviceId = 'web_' + Math.random().toString(36).substring(2, 9);
let hostDeviceId = null;
let currentSessionId = null;

function setStatus(status, color) {
  statusText.textContent = status;
  if (color) {
    statusDot.style.background = color;
    statusDot.style.boxShadow = `0 0 8px ${color}`;
  }
}

document.getElementById('connect-btn').addEventListener('click', () => {
  const pin = document.getElementById('pin-input').value.trim();
  const deviceName = document.getElementById('device-name-input').value.trim() || 'Web Device';
  
  if (!pin) {
    alert('Please enter the 6-digit PIN shown on the AirDesk Host');
    return;
  }

  welcomeModal.style.display = 'none';
  initSignaling(pin, deviceName);
});

// Auto-detect PIN and connect automatically when scanned via QR code
window.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const pinParam = urlParams.get('pin');
  const autoConnect = urlParams.get('auto');

  if (pinParam) {
    const pinInput = document.getElementById('pin-input');
    if (pinInput) pinInput.value = pinParam;

    if (autoConnect === '1' || autoConnect === 'true') {
      const deviceName = document.getElementById('device-name-input')?.value.trim() || 'Mobile Device';
      welcomeModal.style.display = 'none';
      setStatus('Connecting via QR Code...', '#38bdf8');
      initSignaling(pinParam, deviceName);
    }
  }
});

document.getElementById('fullscreen-btn').addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(err => console.error(err));
  } else {
    document.exitFullscreen().catch(err => console.error(err));
  }
});

function initSignaling(pin, deviceName) {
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

    // Request Pair with PIN
    const pairMsg = {
      type: 'pair_request',
      sessionId: 'sess_' + Date.now(),
      fromDeviceId: myDeviceId,
      toDeviceId: 'host', // server routes to host
      timestamp: Date.now(),
      senderDevice: registerMsg.device,
      requestedMode: 'extended_display',
      pinRequired: true,
      pinCode: pin
    };
    signalingWs.send(JSON.stringify(pairMsg));
  };

  signalingWs.onmessage = async (event) => {
    const msg = JSON.parse(event.data);
    handleSignalingMessage(msg);
  };

  signalingWs.onclose = () => {
    setStatus('Disconnected', '#ef4444');
    setTimeout(() => { welcomeModal.style.display = 'flex'; }, 1000);
  };
}

async function handleSignalingMessage(msg) {
  switch (msg.type) {
    case 'pair_response':
      if (msg.approved) {
        setStatus('Paired. Waiting for stream...', '#3b82f6');
        hostDeviceId = msg.fromDeviceId;
        currentSessionId = msg.sessionId;
        setupWebRTC();
      } else {
        alert('Pairing rejected: ' + (msg.reason || 'Invalid PIN'));
        welcomeModal.style.display = 'flex';
      }
      break;

    case 'offer':
      await handleOffer(msg);
      break;

    case 'ice_candidate':
      if (peerConnection && msg.candidate) {
        await peerConnection.addIceCandidate(new RTCIceCandidate(msg.candidate));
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
    if (event.streams && event.streams[0]) {
      videoElem.srcObject = event.streams[0];
      setStatus('Live Stream Connected', '#10b981');
      videoElem.play().catch(e => console.log('Autoplay handled:', e));
    }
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
  };
}

function sendInput(event) {
  if (dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify(event));
  }
}

function setupInputListeners() {
  // Touch events for tablets & phones
  streamContainer.addEventListener('pointermove', (e) => {
    const rect = videoElem.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    sendInput({
      type: 'mouse_move',
      x: normX,
      y: normY,
      normalized: true
    });
  });

  streamContainer.addEventListener('pointerdown', (e) => {
    const rect = videoElem.getBoundingClientRect();
    const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    sendInput({
      type: 'mouse_down',
      button: e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left',
      x: normX,
      y: normY,
      normalized: true
    });
  });

  streamContainer.addEventListener('pointerup', (e) => {
    const rect = videoElem.getBoundingClientRect();
    const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    sendInput({
      type: 'mouse_up',
      button: e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left',
      x: normX,
      y: normY,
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
}

function closePeerConnection() {
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }
  if (dataChannel) {
    dataChannel.close();
    dataChannel = null;
  }
}
