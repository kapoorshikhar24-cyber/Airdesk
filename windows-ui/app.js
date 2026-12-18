(() => {
  const RECENT_KEY = 'airdesk_win_recent_ips_v1';

  const state = {
    mode: 'extend',
    selectedIp: '',
    pin: '123456',
    authMode: 'none',
    signalingPort: 42889,
    deviceId: 'desk_host',
    peers: [],
    lastQrUrl: '',
    isClosed: false,
    defaultViewOnly: false,
    allowRemoteInput: true,
    adminEmail: '',
    sessions: new Map(),
    trustedDevices: [],
  };

  const els = {
    hostName: document.getElementById('host-name'),
    ipSelect: document.getElementById('ip-select'),
    presetSelect: document.getElementById('preset-select'),
    mon1Res: document.getElementById('mon1-res'),
    mon2Res: document.getElementById('mon2-res'),
    topologyStage: document.getElementById('topology-stage'),
    peerCount: document.getElementById('peer-count'),
    peerSearch: document.getElementById('peer-search'),
    peersGrid: document.getElementById('peers-grid'),
    recentStrip: document.getElementById('recent-strip'),
    qrModeBadge: document.getElementById('qr-mode-badge'),
    qrSvgWrap: document.getElementById('qr-svg-wrap'),
    qrLargeWrap: document.getElementById('qr-large-wrap'),
    pinValue: document.getElementById('pin-value'),
    modalPinValue: document.getElementById('modal-pin-value'),
    authModeBadge: document.getElementById('auth-mode-badge'),
    authModeDesc: document.getElementById('auth-mode-desc'),
    pinDisplayRow: document.getElementById('pin-display-row'),
    connectUrl: document.getElementById('connect-url'),
    statSignaling: document.getElementById('stat-signaling'),
    statDiscovery: document.getElementById('stat-discovery'),
    statDisplays: document.getElementById('stat-displays'),
    statHelper: document.getElementById('stat-helper'),
    statFirewall: document.getElementById('stat-firewall'),
    btnAllowFirewall: document.getElementById('btn-allow-firewall'),
    modalIp: document.getElementById('modal-ip'),
    modalQr: document.getElementById('modal-qr'),
    modalClosed: document.getElementById('modal-closed'),
    inputDirectIp: document.getElementById('input-direct-ip'),
    sessionsPanel: document.getElementById('sessions-panel'),
    sessionsList: document.getElementById('sessions-list'),
    activeSessionCount: document.getElementById('active-session-count'),
    trustedCount: document.getElementById('trusted-count'),
    trustedList: document.getElementById('trusted-list'),
    btnOpenSettings: document.getElementById('btn-open-settings'),
    btnMinimizeTray: document.getElementById('btn-minimize-tray'),
    btnRevokeAll: document.getElementById('btn-revoke-all'),
    modalSettings: document.getElementById('modal-settings'),
    setAuthMode: document.getElementById('set-auth-mode'),
    setPinGroup: document.getElementById('set-pin-group'),
    setStaticPin: document.getElementById('set-static-pin'),
    setCredsGroup: document.getElementById('set-creds-group'),
    setAdminEmail: document.getElementById('set-admin-email'),
    setAdminPassword: document.getElementById('set-admin-password'),
    setAllowInput: document.getElementById('set-allow-input'),
    setViewOnly: document.getElementById('set-view-only'),
  };

  function handleBackendShutdown() {
    if (state.isClosed) return;
    state.isClosed = true;
    els.modalClosed.hidden = false;
    window.close();
  }

  function cleanupSessionStream(entry) {
    if (!entry) return;
    if (entry.localStream) {
      entry.localStream.getTracks().forEach((t) => t.stop());
      entry.localStream = null;
    }
    if (entry.pc) {
      entry.pc.close();
      entry.pc = null;
    }
    entry.pendingIce = [];
  }

  async function sendSignaling(sessionId, message) {
    await fetch('/api/signaling/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, message }),
    });
  }

  function renderSessions() {
    const entries = Array.from(state.sessions.values());
    els.activeSessionCount.textContent = String(entries.length);
    els.sessionsPanel.hidden = entries.length === 0;
    if (entries.length === 0) {
      els.sessionsList.innerHTML = '';
      return;
    }

    els.sessionsList.innerHTML = entries
      .map((s) => {
        const isExtend = s.sourceIndex === 1;
        return `
        <div class="session-row" data-sid="${escapeHtml(s.sessionId)}">
          <div class="session-row-meta">
            <strong>${escapeHtml(s.peerDevice?.name || 'Mobile Receiver')}</strong>
            <span class="mode-badge ${isExtend ? 'purple' : 'cyan'}">${isExtend ? 'Extend (Display 2)' : 'Mirror (Display 1)'}</span>
            <span class="muted small">Live DXGI Stream</span>
          </div>
          <div class="session-row-actions">
            <button class="btn ${!isExtend ? 'btn-primary' : 'btn-secondary'} btn-xs" data-action="mirror" type="button">Mirror PC</button>
            <button class="btn ${isExtend ? 'btn-primary' : 'btn-secondary'} btn-xs" data-action="extend" type="button">Extend (Disp 2)</button>
            <button class="btn btn-secondary btn-xs ${s.viewOnly ? 'btn-active-amber' : ''}" data-action="view-only" type="button">${s.viewOnly ? '👁️ View-Only' : 'Interactive'}</button>
            <button class="btn btn-danger-ghost btn-xs" data-action="stop" type="button">End</button>
          </div>
        </div>`;
      })
      .join('');
  }

  function renderTrustedDevices() {
    const list = state.trustedDevices || [];
    els.trustedCount.textContent = String(list.length);
    if (list.length === 0) {
      els.trustedList.innerHTML = '<p class="muted small">No remembered devices yet. Check "Remember this device" on mobile to enable 1-tap reconnect.</p>';
      return;
    }
    els.trustedList.innerHTML = list
      .map(
        (d) => `
        <div class="trusted-item">
          <div class="trusted-item-info">
            <strong>${escapeHtml(d.name || 'Mobile Device')}</strong>
            <span class="muted small">${escapeHtml((d.os || 'mobile').toUpperCase())}</span>
          </div>
          <button class="btn btn-secondary btn-xs" data-revoke-id="${escapeHtml(d.id)}" type="button">Revoke</button>
        </div>`
      )
      .join('');
  }

  async function startWebRtcStreamForSession(sessionId) {
    const entry = state.sessions.get(sessionId);
    if (!entry) return;
    cleanupSessionStream(entry);

    try {
      entry.status = 'Choose screen or monitor to share...';
      renderSessions();

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 60, max: 60 } },
        audio: false,
      });
      entry.localStream = stream;

      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun.cloudflare.com:3478' },
        ],
      });
      entry.pc = pc;

      stream.getTracks().forEach((track) => {
        track.onended = () => {
          cleanupSessionStream(entry);
          entry.status = 'Screen share stopped';
          renderSessions();
        };
        pc.addTrack(track, stream);
      });

      const dc = pc.createDataChannel('airdesk-input', { ordered: false, maxRetransmits: 0 });
      const onInputMsg = (raw) => {
        if (entry.viewOnly) return;
        try {
          const evt = JSON.parse(raw);
          fetch('/api/input', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, event: evt }),
          });
        } catch {
          // ignore
        }
      };
      dc.onmessage = (e) => onInputMsg(e.data);
      pc.ondatachannel = (e) => {
        e.channel.onmessage = (ev) => onInputMsg(ev.data);
      };

      pc.onicecandidate = (e) => {
        if (e.candidate && state.sessions.has(sessionId)) {
          sendSignaling(sessionId, {
            type: 'ice_candidate',
            sessionId,
            fromDeviceId: state.deviceId,
            toDeviceId: entry.peerDevice?.id || 'web',
            candidate: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate,
            timestamp: Date.now(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          entry.status = 'Live WebRTC stream connected';
          renderSessions();
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await sendSignaling(sessionId, {
        type: 'offer',
        sessionId,
        fromDeviceId: state.deviceId,
        toDeviceId: entry.peerDevice?.id || 'web',
        mode: entry.mode || 'extended_display',
        sdp: { type: offer.type, sdp: offer.sdp },
        timestamp: Date.now(),
      });
      entry.status = 'Connecting WebRTC stream...';
      renderSessions();
    } catch (err) {
      entry.status = `Share cancelled: ${err.message || err}`;
      renderSessions();
    }
  }

  function connectLifecycleEvents() {
    const es = new EventSource('/api/events');
    es.addEventListener('shutdown', handleBackendShutdown);
    es.addEventListener('pin', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.pin) {
          state.pin = data.pin;
          state.pinExpiresIn = data.expiresIn || 60;
          renderPinAndQr();
        }
      } catch {
        // ignore
      }
    });
    es.addEventListener('session_started', (ev) => {
      try {
        const sess = JSON.parse(ev.data);
        state.sessions.set(sess.sessionId, {
          sessionId: sess.sessionId,
          peerDevice: sess.peerDevice,
          mode: sess.mode,
          viewOnly: Boolean(sess.viewOnly),
          sourceIndex: Number(sess.sourceIndex || 0),
        });
        renderSessions();
      } catch {
        // ignore
      }
    });
    es.addEventListener('session_updated', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        const entry = state.sessions.get(data.sessionId);
        if (entry && typeof data.sourceIndex === 'number') {
          entry.sourceIndex = data.sourceIndex;
          renderSessions();
        }
      } catch {
        // ignore
      }
    });
    es.addEventListener('session_ended', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (state.sessions.has(data.sessionId)) {
          state.sessions.delete(data.sessionId);
          renderSessions();
        }
      } catch {
        // ignore
      }
    });
    es.onerror = async () => {
      try {
        const res = await fetch('/api/health', { cache: 'no-store' });
        if (!res.ok) handleBackendShutdown();
      } catch {
        handleBackendShutdown();
      }
    };
  }

  function getConnectUrl() {
    const ip = state.selectedIp || '127.0.0.1';
    const qrMode = state.mode === 'mirror' ? 'mirror' : 'extend';
    if (state.authMode === 'pin') {
      return `http://${ip}:${state.signalingPort}/?pin=${encodeURIComponent(state.pin)}&auto=1&mode=${qrMode}`;
    }
    return `http://${ip}:${state.signalingPort}/?auto=1&mode=${qrMode}`;
  }

  async function renderPinAndQr() {
    els.pinValue.textContent = state.pin;
    els.modalPinValue.textContent = state.authMode === 'none' ? 'None (Open Mode)' : state.authMode === 'credentials' ? 'Email & Password' : state.pin;

    if (state.authMode === 'none') {
      els.authModeBadge.textContent = 'Testing Mode (No PIN)';
      els.authModeBadge.className = 'mode-badge emerald';
      els.authModeDesc.textContent = 'Devices connect & stream immediately. Configure PIN or Email/Password in Settings.';
      els.pinDisplayRow.hidden = true;
    } else if (state.authMode === 'pin') {
      els.authModeBadge.textContent = 'First-Time PIN';
      els.authModeBadge.className = 'mode-badge cyan';
      els.authModeDesc.textContent = 'PIN is only needed on the first connection; remembered afterwards.';
      els.pinDisplayRow.hidden = false;
    } else {
      els.authModeBadge.textContent = 'Email & Password';
      els.authModeBadge.className = 'mode-badge purple';
      els.authModeDesc.textContent = 'Admin-controlled Email ID & Password required to connect.';
      els.pinDisplayRow.hidden = true;
    }

    const url = getConnectUrl();
    els.connectUrl.textContent = `http://${state.selectedIp || '127.0.0.1'}:${state.signalingPort}`;
    els.qrModeBadge.textContent = state.mode === 'mirror' ? 'Mirror Mode' : 'Extend Mode';

    if (url === state.lastQrUrl) return;
    state.lastQrUrl = url;

    try {
      const res = await fetch(`/api/qr?url=${encodeURIComponent(url)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const svg = await res.text();
      els.qrSvgWrap.innerHTML = svg;
      els.qrLargeWrap.innerHTML = svg;
    } catch {
      // ignore transient errors
    }
  }

  function renderPeers() {
    const q = (els.peerSearch.value || '').trim().toLowerCase();
    const filtered = state.peers.filter(
      (p) => (p.name || '').toLowerCase().includes(q) || (p.ip || '').includes(q)
    );
    els.peerCount.textContent = `${state.peers.length} discovered`;

    if (filtered.length === 0) {
      els.peersGrid.innerHTML = `
        <div class="empty-peers">
          <div class="pulse-ring"></div>
          <div>
            <strong>${state.peers.length === 0 ? 'Listening for AirDesk receivers on UDP 42888' : 'No matching devices'}</strong>
            <p class="muted small">For phones and iPads without the app, scan the QR code on the right.</p>
          </div>
        </div>`;
      return;
    }

    els.peersGrid.innerHTML = filtered
      .map(
        (p) => `
        <div class="peer-item">
          <div class="peer-item-head">
            <strong>${escapeHtml(p.name || 'Device')}</strong>
            <span class="mode-badge cyan">${escapeHtml((p.os || 'peer').toUpperCase())}</span>
          </div>
          <span class="peer-ip">${escapeHtml(p.ip || '')}:${p.port || 42889}</span>
        </div>`
      )
      .join('');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadRecents() {
    try {
      const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
    } catch {
      return [];
    }
  }

  function saveRecent(ip) {
    const next = [ip, ...loadRecents().filter((x) => x !== ip)].slice(0, 4);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    renderRecents();
  }

  function renderRecents() {
    const recents = loadRecents();
    if (recents.length === 0) {
      els.recentStrip.hidden = true;
      return;
    }
    els.recentStrip.hidden = false;
    els.recentStrip.innerHTML =
      `<span class="muted small">Recent:</span>` +
      recents
        .map((ip) => `<button class="recent-chip" data-ip="${escapeHtml(ip)}" type="button">${escapeHtml(ip)}</button>`)
        .join('');
  }

  async function refreshStatus() {
    if (state.isClosed) return;
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (!res.ok) {
        handleBackendShutdown();
        return;
      }
      const data = await res.json();
      if (!data.alive) {
        handleBackendShutdown();
        return;
      }

      els.hostName.textContent = data.hostname || 'Windows Host';
      state.deviceId = data.deviceId || state.deviceId;
      state.pin = data.pin;
      state.pinExpiresIn = data.pinExpiresIn ?? 60;
      state.signalingPort = data.signalingPort || 42889;
      state.peers = Array.isArray(data.peers) ? data.peers : [];

      if (Array.isArray(data.interfaces) && data.interfaces.length > 0) {
        const currentOptions = Array.from(els.ipSelect.options).map((o) => o.value).join(',');
        const nextOptions = data.interfaces.map((i) => i.address).join(',');
        if (currentOptions !== nextOptions) {
          els.ipSelect.innerHTML = data.interfaces
            .map((i) => `<option value="${escapeHtml(i.address)}">${escapeHtml(i.address)} (${escapeHtml(i.name)})</option>`)
            .join('');
        }
        if (!state.selectedIp) {
          state.selectedIp = data.defaultIp || data.interfaces[0].address;
        }
        els.ipSelect.value = state.selectedIp;
      }

      const displays = Array.isArray(data.displays) ? data.displays : [];
      if (displays[0]) {
        els.mon1Res.textContent = `${displays[0].width} × ${displays[0].height}`;
      }
      els.statDisplays.textContent = `${displays.length} monitor${displays.length === 1 ? '' : 's'} active`;
      els.statDisplays.className = 'ready-val ok';

      els.statSignaling.textContent = data.signalingActive
        ? `Port ${state.signalingPort} • Live`
        : `Port ${state.signalingPort} • Standby`;
      els.statSignaling.className = `ready-val ${data.signalingActive ? 'ok' : 'warn'}`;

      els.statDiscovery.textContent = data.discoveryActive
        ? `Port ${data.discoveryPort} • Live`
        : `Port ${data.discoveryPort} • Off`;
      els.statDiscovery.className = `ready-val ${data.discoveryActive ? 'ok' : 'warn'}`;

      els.statHelper.textContent = data.inputHelperReady ? 'Ready' : 'Win32 Fallback';
      els.statHelper.className = `ready-val ${data.inputHelperReady ? 'ok' : 'warn'}`;

      els.statFirewall.textContent = data.firewallAllowed ? 'Ports Allowed' : 'Needs Allow';
      els.statFirewall.className = `ready-val ${data.firewallAllowed ? 'ok' : 'warn'}`;
      els.btnAllowFirewall.hidden = Boolean(data.firewallAllowed);

      if (els.btnMinimizeTray) {
        els.btnMinimizeTray.hidden = !data.trayAvailable;
      }

      state.defaultViewOnly = Boolean(data.defaultViewOnly);
      if (data.settings) {
        state.authMode = data.settings.authMode || 'none';
        state.allowRemoteInput = Boolean(data.settings.allowRemoteInput ?? true);
        state.adminEmail = data.settings.adminEmail || '';
      }

      state.trustedDevices = Array.isArray(data.trustedDevices) ? data.trustedDevices : [];
      renderTrustedDevices();

      // Reconcile sessions list in case any were added before SSE connected
      if (Array.isArray(data.activeSessions)) {
        const liveIds = new Set(data.activeSessions.map((s) => s.sessionId));
        for (const s of data.activeSessions) {
          const existing = state.sessions.get(s.sessionId);
          if (!existing) {
            state.sessions.set(s.sessionId, {
              sessionId: s.sessionId,
              peerDevice: s.peerDevice,
              mode: s.mode,
              viewOnly: Boolean(s.viewOnly),
              sourceIndex: Number(s.sourceIndex || 0),
            });
          } else {
            existing.sourceIndex = Number(s.sourceIndex ?? existing.sourceIndex ?? 0);
            existing.viewOnly = Boolean(s.viewOnly);
          }
        }
        for (const existingId of state.sessions.keys()) {
          if (!liveIds.has(existingId)) {
            state.sessions.delete(existingId);
          }
        }
        renderSessions();
      }

      renderPinAndQr();
      renderPeers();
    } catch {
      handleBackendShutdown();
    }
  }

  // Event bindings
  document.querySelectorAll('.mode-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-card').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.mode = btn.dataset.mode || 'extend';
      if (state.mode === 'touch') {
        els.presetSelect.value = '1920x1200';
        els.mon2Res.textContent = '1920 × 1200';
      }
      renderPinAndQr();
    });
  });

  document.querySelectorAll('.arr-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.arr-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      els.topologyStage.dataset.arrangement = btn.dataset.arr || 'right';
    });
  });

  els.presetSelect.addEventListener('change', () => {
    const [w, h] = els.presetSelect.value.split('x');
    els.mon2Res.textContent = `${w} × ${h}`;
  });

  els.ipSelect.addEventListener('change', () => {
    state.selectedIp = els.ipSelect.value;
    renderPinAndQr();
  });

  els.peerSearch.addEventListener('input', renderPeers);

  document.getElementById('btn-copy-pin').addEventListener('click', (e) => {
    navigator.clipboard.writeText(state.pin);
    e.currentTarget.textContent = 'Copied!';
    setTimeout(() => (e.target.textContent = 'Copy'), 1500);
  });

  document.getElementById('btn-copy-url').addEventListener('click', (e) => {
    navigator.clipboard.writeText(getConnectUrl());
    e.currentTarget.textContent = 'Copied';
    setTimeout(() => (e.target.textContent = 'Copy'), 1500);
  });

  document.getElementById('btn-win-extend').addEventListener('click', async (e) => {
    document.getElementById('btn-win-clone').classList.remove('active');
    e.currentTarget.classList.add('active');
    await fetch('/api/display-mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'extend' }),
    });
  });

  document.getElementById('btn-win-clone').addEventListener('click', async (e) => {
    document.getElementById('btn-win-extend').classList.remove('active');
    e.currentTarget.classList.add('active');
    await fetch('/api/display-mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'clone' }),
    });
  });

  document.getElementById('btn-teleport-left').addEventListener('click', () => {
    fetch('/api/teleport', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction: 'left' }),
    });
  });

  document.getElementById('btn-teleport-right').addEventListener('click', () => {
    fetch('/api/teleport', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction: 'right' }),
    });
  });

  document.getElementById('btn-quit').addEventListener('click', async () => {
    await fetch('/api/shutdown', { method: 'POST' }).catch(() => {});
    handleBackendShutdown();
  });

  els.btnMinimizeTray.addEventListener('click', async () => {
    await fetch('/api/window/minimize-tray', { method: 'POST' }).catch(() => {});
  });

  function syncSettingsFormVisibility() {
    const mode = els.setAuthMode.value;
    els.setPinGroup.hidden = mode !== 'pin';
    els.setCredsGroup.style.display = mode === 'credentials' ? 'flex' : 'none';
  }

  els.btnOpenSettings.addEventListener('click', () => {
    els.setAuthMode.value = state.authMode || 'none';
    els.setStaticPin.value = state.pin || '123456';
    els.setAdminEmail.value = state.adminEmail || '';
    els.setAdminPassword.value = '';
    els.setAllowInput.checked = state.allowRemoteInput;
    els.setViewOnly.checked = state.defaultViewOnly;
    syncSettingsFormVisibility();
    els.modalSettings.hidden = false;
  });

  els.setAuthMode.addEventListener('change', syncSettingsFormVisibility);
  document.getElementById('btn-gen-static-pin').addEventListener('click', () => {
    els.setStaticPin.value = String(Math.floor(100000 + Math.random() * 900000));
  });
  document.getElementById('close-settings-modal').addEventListener('click', () => (els.modalSettings.hidden = true));
  document.getElementById('cancel-settings-modal').addEventListener('click', () => (els.modalSettings.hidden = true));
  els.modalSettings.addEventListener('click', (e) => {
    if (e.target === els.modalSettings) els.modalSettings.hidden = true;
  });

  document.getElementById('form-settings').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      authMode: els.setAuthMode.value,
      staticPin: els.setStaticPin.value.trim(),
      adminEmail: els.setAdminEmail.value.trim(),
      allowRemoteInput: els.setAllowInput.checked,
      defaultViewOnly: els.setViewOnly.checked,
    };
    if (els.setAdminPassword.value) {
      payload.adminPassword = els.setAdminPassword.value;
    }
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      els.modalSettings.hidden = true;
      state.lastQrUrl = '';
      refreshStatus();
    }
  });

  els.btnAllowFirewall.addEventListener('click', async () => {
    await fetch('/api/firewall/allow', { method: 'POST' });
    setTimeout(async () => {
      await fetch('/api/firewall/refresh', { method: 'POST' });
      refreshStatus();
    }, 2500);
  });

  els.btnRevokeAll.addEventListener('click', async () => {
    await fetch('/api/trusted/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    });
    refreshStatus();
  });

  els.trustedList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-revoke-id]');
    if (!btn) return;
    await fetch('/api/trusted/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: btn.dataset.revokeId }),
    });
    refreshStatus();
  });

  els.sessionsList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    const row = e.target.closest('[data-sid]');
    if (!btn || !row) return;
    const sid = row.dataset.sid;
    const entry = state.sessions.get(sid);
    if (!entry) return;

    const action = btn.dataset.action;
    if (action === 'mirror' || action === 'extend') {
      const targetIdx = action === 'extend' ? 1 : 0;
      const res = await fetch('/api/session/switch-screen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sid, sourceIndex: targetIdx }),
      });
      if (res.ok) {
        const data = await res.json();
        entry.sourceIndex = data.sourceIndex;
        renderSessions();
      }
    } else if (action === 'view-only') {
      const next = !entry.viewOnly;
      const res = await fetch('/api/session/view-only', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sid, viewOnly: next }),
      });
      if (res.ok) {
        entry.viewOnly = next;
        renderSessions();
      }
    } else if (action === 'stop') {
      await fetch('/api/session/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sid }),
      }).catch(() => {});
      state.sessions.delete(sid);
      renderSessions();
    }
  });

  // Modals
  document.getElementById('btn-direct-ip').addEventListener('click', () => {
    els.modalIp.hidden = false;
    els.inputDirectIp.focus();
  });
  document.getElementById('close-ip-modal').addEventListener('click', () => (els.modalIp.hidden = true));
  document.getElementById('cancel-ip-modal').addEventListener('click', () => (els.modalIp.hidden = true));
  els.modalIp.addEventListener('click', (e) => {
    if (e.target === els.modalIp) els.modalIp.hidden = true;
  });

  document.getElementById('form-direct-ip').addEventListener('submit', (e) => {
    e.preventDefault();
    const ip = els.inputDirectIp.value.trim();
    if (!ip) return;
    saveRecent(ip);
    els.inputDirectIp.value = '';
    els.modalIp.hidden = true;
    window.open(`http://${ip}:${state.signalingPort}/`, '_blank');
  });

  els.recentStrip.addEventListener('click', (e) => {
    const chip = e.target.closest('.recent-chip');
    if (!chip) return;
    const ip = chip.dataset.ip;
    if (ip) window.open(`http://${ip}:${state.signalingPort}/`, '_blank');
  });

  document.getElementById('qr-box').addEventListener('click', () => (els.modalQr.hidden = false));
  document.getElementById('close-qr-modal').addEventListener('click', () => (els.modalQr.hidden = true));
  els.modalQr.addEventListener('click', (e) => {
    if (e.target === els.modalQr) els.modalQr.hidden = true;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      els.modalIp.hidden = true;
      els.modalQr.hidden = true;
    }
  });

  // Initialize
  renderRecents();
  connectLifecycleEvents();
  refreshStatus();
  setInterval(refreshStatus, 2000);
})();
