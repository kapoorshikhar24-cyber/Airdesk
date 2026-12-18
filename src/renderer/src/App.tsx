import React, { useState } from 'react';
import { HomeDashboard } from './components/HomeDashboard';
import { PinModal } from './components/PinModal';
import { IncomingRequestModal } from './components/IncomingRequestModal';
import { RemoteSessionViewer } from './components/RemoteSessionViewer';
import { ExtendedDisplaySettings } from './components/ExtendedDisplaySettings';
import { QrCodeModal } from './components/QrCodeModal';
import { useAirDesk } from './hooks/useAirDesk';
import { useWebRTC } from './hooks/useWebRTC';
import { useHostStreaming } from './hooks/useHostStreaming';
import { DeviceInfo, SessionMode } from '@shared/protocol';
import {
  ArrowLeft,
  ArrowRight,
  Cast,
  Check,
  Copy,
  Cpu,
  LayoutDashboard,
  Monitor,
  MonitorPlay,
  Network,
  Power,
  QrCode,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
} from 'lucide-react';

export function App() {
  const {
    localDevice,
    discoveredPeers,
    currentPin,
    displays,
    networkInterfaces,
    selectedIp,
    setSelectedIp,
    systemStatus,
    incomingRequest,
    activeSession,
    setActiveSession,
    refreshPin,
    approveIncomingRequest,
    rejectIncomingRequest,
  } = useAirDesk();

  const {
    remoteStream,
    connectToHost,
    closeSession,
    sendInput,
  } = useWebRTC(localDevice);

  // Broadcast desktop stream to mobile receiver when hosting
  const {
    isStreaming: isHostStreaming,
    streamError: hostStreamError,
    activeSourceIndex,
    switchScreenSource,
    teleportWindow,
  } = useHostStreaming(activeSession, localDevice);

  // Tab & Modal State
  const [activeTab, setActiveTab] = useState<'devices' | 'displays' | 'settings'>('devices');
  const [showQrCodeModal, setShowQrCodeModal] = useState<boolean>(false);
  const [copiedPin, setCopiedPin] = useState<boolean>(false);

  // PIN modal state
  const [pinModalTarget, setPinModalTarget] = useState<{
    device: DeviceInfo;
    mode: SessionMode;
  } | null>(null);

  // Extended display configuration state
  const [extWidth, setExtWidth] = useState(1920);
  const [extHeight, setExtHeight] = useState(1080);
  const [arrangement, setArrangement] = useState<'left' | 'right' | 'top' | 'bottom'>('right');

  const handleConnectRemote = (target: DeviceInfo) => {
    setPinModalTarget({ device: target, mode: 'remote_desktop' });
  };

  const handleConnectExtend = (target: DeviceInfo) => {
    setPinModalTarget({ device: target, mode: 'extended_display' });
  };

  const handlePinSubmit = (pin: string) => {
    if (!pinModalTarget) return;
    const { device, mode } = pinModalTarget;
    setPinModalTarget(null);

    setActiveSession({
      sessionId: 'sess_' + Date.now(),
      targetDevice: device,
      mode,
      isHost: false,
    });

    connectToHost(device, mode, pin);
  };

  const handleManualConnect = (ip: string, port: number) => {
    const dummyTarget: DeviceInfo = {
      id: 'manual_' + ip,
      name: `Device (${ip})`,
      os: 'windows',
      ip,
      port,
      version: '1.0.0',
      capabilities: {
        hostRemoteDesktop: true,
        receiveRemoteDesktop: true,
        hostExtendedDisplay: true,
        receiveExtendedDisplay: true,
        touchInput: false,
        audioStreaming: true,
        clipboardSync: true,
      },
      lastSeen: Date.now(),
      status: 'online',
    };
    handleConnectRemote(dummyTarget);
  };

  const handleDisconnect = async () => {
    const airdeskApi = window.airdeskApi;
    if (activeSession?.isHost && airdeskApi?.stopSession) {
      await airdeskApi.stopSession(activeSession.sessionId);
    }
    closeSession();
    setActiveSession(null);
  };

  const copyPin = () => {
    if (!currentPin) return;
    navigator.clipboard.writeText(currentPin);
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 2000);
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#090d16] text-slate-100 font-sans select-none overflow-hidden">
      {/* If actively viewing remote desktop / extended display, show full-screen stream viewer */}
      {activeSession && !activeSession.isHost ? (
        <RemoteSessionViewer
          remoteStream={remoteStream}
          targetDevice={activeSession.targetDevice}
          mode={activeSession.mode}
          onSendInput={sendInput}
          onDisconnect={handleDisconnect}
        />
      ) : (
        <>
          {/* Custom Windows 11 Titlebar Strip (matches titleBarOverlay height: 40px) */}
          <div className="h-[40px] shrink-0 bg-[#0b101b] border-b border-white/[0.06] flex items-center justify-between pl-4 pr-[148px] titlebar-drag z-30">
            <div className="flex items-center gap-2.5">
              <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-sm">
                <Monitor className="w-3 h-3 text-white" />
              </div>
              <span className="text-xs font-semibold text-slate-200 tracking-tight">AirDesk</span>
              <span className="text-[10px] font-medium text-slate-500">Wireless External Desktop</span>
            </div>

            <div className="flex items-center gap-2 titlebar-no-drag">
              {activeSession && activeSession.isHost ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  <span>{isHostStreaming ? `Streaming to ${activeSession.targetDevice?.name || 'Device'}` : 'Connecting...'}</span>
                </span>
              ) : (
                <span className="text-[11px] font-mono text-slate-400">
                  {selectedIp || localDevice?.ip || '127.0.0.1'}:{localDevice?.port || 42889}
                </span>
              )}
            </div>
          </div>

          {/* Desktop App Body: Left Navigation Rail + Main Content */}
          <div className="flex-1 min-h-0 flex">
            {/* Left Navigation Rail */}
            <aside className="w-[232px] shrink-0 bg-[#0b101b] border-r border-white/[0.06] p-4 flex flex-col justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="px-2.5 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Workspace
                </div>

                <button
                  onClick={() => setActiveTab('devices')}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                    activeTab === 'devices'
                      ? 'bg-cyan-500/12 border-cyan-500/40 text-cyan-300'
                      : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Home</span>
                  </span>
                  {discoveredPeers.length > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800 font-bold">
                      {discoveredPeers.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab('displays')}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                    activeTab === 'displays'
                      ? 'bg-purple-500/12 border-purple-500/40 text-purple-300'
                      : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <Cast className="w-4 h-4" />
                  <span>Extended Display</span>
                </button>

                <button
                  onClick={() => setActiveTab('settings')}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                    activeTab === 'settings'
                      ? 'bg-blue-500/12 border-blue-500/40 text-blue-300'
                      : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <Sliders className="w-4 h-4" />
                  <span>Architecture</span>
                </button>
              </div>

              {/* Bottom-Pinned Host Security PIN & Quick QR */}
              <div className="flex flex-col gap-3 pt-4 border-t border-white/[0.06]">
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                      <Shield className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Host PIN</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={copyPin}
                        title="Copy PIN"
                        className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                      >
                        {copiedPin ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={refreshPin}
                        title="Generate new PIN"
                        className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="font-mono text-xl font-bold tracking-[0.22em] text-cyan-300 text-center py-1.5 rounded-lg bg-slate-950 border border-cyan-900/50">
                    {currentPin || '------'}
                  </div>

                  <button
                    onClick={() => setShowQrCodeModal(true)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 text-xs font-semibold transition cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Show QR Code</span>
                  </button>
                </div>
              </div>
            </aside>

            {/* Right Main Workspace */}
            <div className="flex-1 min-w-0 flex flex-col">
              {/* Active Host Stream Control Deck */}
              {activeSession && activeSession.isHost && (
                <div className="px-6 py-3 bg-gradient-to-r from-purple-950/50 via-slate-900 to-cyan-950/40 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={`w-2.5 h-2.5 rounded-full ${isHostStreaming ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-pulse'}`} />
                    <div>
                      <div className="text-xs font-bold text-white">
                        Live Session: {activeSession.targetDevice?.name || 'Mobile Receiver'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {hostStreamError
                          ? `Stream error: ${hostStreamError}`
                          : activeSourceIndex === 0
                          ? 'Mirroring Primary Display (Screen 1)'
                          : 'Extending Desktop to Display 2 — press Win + Shift + → to move windows'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center bg-slate-950 p-0.5 rounded-xl border border-slate-800">
                      <button
                        onClick={() => switchScreenSource(0)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          activeSourceIndex === 0 ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        <span>Mirror PC</span>
                      </button>
                      <button
                        onClick={() => switchScreenSource(1)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          activeSourceIndex === 1 ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Extend (Disp 2)</span>
                      </button>
                    </div>

                    {activeSourceIndex === 1 && (
                      <>
                        <button
                          onClick={() => teleportWindow('left')}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer transition"
                          title="Move focused window back to PC (Win + Shift + Left)"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>To PC</span>
                        </button>
                        <button
                          onClick={() => teleportWindow('right')}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer transition"
                          title="Move focused window to Extended Display (Win + Shift + Right)"
                        >
                          <span>To Display 2</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    <button
                      onClick={handleDisconnect}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/90 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer transition"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>End</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Scrollable Content Canvas */}
              <main className="flex-1 min-h-0 overflow-y-auto p-6 lg:p-8">
                <div className="max-w-6xl mx-auto">
                  {activeTab === 'devices' && (
                    <HomeDashboard
                      localDevice={localDevice}
                      peers={discoveredPeers}
                      currentPin={currentPin}
                      displays={displays}
                      networkInterfaces={networkInterfaces}
                      selectedIp={selectedIp}
                      onSelectIp={setSelectedIp}
                      systemStatus={systemStatus}
                      selectedPreset={{ width: extWidth, height: extHeight }}
                      onSelectPreset={(w, h) => {
                        setExtWidth(w);
                        setExtHeight(h);
                      }}
                      onConnectRemote={handleConnectRemote}
                      onConnectExtend={handleConnectExtend}
                      onManualConnect={handleManualConnect}
                      onOpenQrCode={() => setShowQrCodeModal(true)}
                      onOpenDisplayLayout={() => setActiveTab('displays')}
                    />
                  )}

                  {activeTab === 'displays' && (
                    <ExtendedDisplaySettings
                      currentWidth={extWidth}
                      currentHeight={extHeight}
                      arrangement={arrangement}
                      onUpdateConfig={(w, h, arr) => {
                        setExtWidth(w);
                        setExtHeight(h);
                        setArrangement(arr);
                      }}
                    />
                  )}

                  {activeTab === 'settings' && (
                    <div className="flex flex-col gap-6">
                      <div className="airdesk-card p-6 lg:p-8 flex flex-col gap-5">
                        <div className="flex flex-col gap-1.5">
                          <h3 className="text-lg font-bold text-white flex items-center gap-2.5">
                            <ShieldCheck className="w-5 h-5 text-cyan-400" />
                            <span>Security, WebRTC & Transport Architecture</span>
                          </h3>
                          <p className="text-xs text-slate-400 leading-relaxed max-w-3xl">
                            AirDesk operates in a zero-trust, local-first topology. Video, audio, and keyboard/mouse
                            events are encrypted end-to-end using DTLS-SRTP. No screen content is ever routed through an external cloud server.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                                <Network className="w-4 h-4 text-cyan-400" />
                                <span>Local UDP Discovery</span>
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                                Active
                              </span>
                            </div>
                            <p className="text-xs font-mono text-cyan-300 font-semibold">Port 42888 (Broadcast)</p>
                            <p className="text-xs text-slate-400">
                              Zero-configuration discovery broadcasting beacons every 2.5 seconds on LAN and hotspots.
                            </p>
                          </div>

                          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                                <MonitorPlay className="w-4 h-4 text-purple-400" />
                                <span>Signaling & Web Receiver</span>
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                                Active
                              </span>
                            </div>
                            <p className="text-xs font-mono text-cyan-300 font-semibold">Port 42889 (WebSocket + HTTP)</p>
                            <p className="text-xs text-slate-400">
                              Embedded web server serving instant zero-install viewer to iPads, iPhones, and Android tablets.
                            </p>
                          </div>

                          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                                <Cpu className="w-4 h-4 text-blue-400" />
                                <span>Hardware Video Encoder</span>
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
                                DXGI / WGC
                              </span>
                            </div>
                            <p className="text-xs font-mono text-emerald-400 font-semibold">H.264 / NVENC / Intel QuickSync</p>
                            <p className="text-xs text-slate-400">
                              Low-latency GPU frame capture pipeline delivering 60 FPS streaming over local Wi-Fi.
                            </p>
                          </div>

                          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                                <Cpu className="w-4 h-4 text-purple-400" />
                                <span>Native Input Daemon</span>
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  systemStatus.inputHelperReady
                                    ? 'bg-emerald-950 text-emerald-400 border-emerald-800'
                                    : 'bg-amber-950 text-amber-400 border-amber-800'
                                }`}
                              >
                                {systemStatus.inputHelperReady ? 'Ready' : 'Fallback'}
                              </span>
                            </div>
                            <p className="text-xs font-mono text-purple-300 font-semibold">AirDesk.InputHelper.exe</p>
                            <p className="text-xs text-slate-400">
                              High-speed .NET 10 Win32 input engine for mouse, keyboard, and window teleportation.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </main>
            </div>
          </div>
        </>
      )}

      {/* QR Code Modal */}
      {showQrCodeModal && (
        <QrCodeModal
          localDevice={localDevice}
          currentPin={currentPin}
          hostIpOverride={selectedIp}
          onClose={() => setShowQrCodeModal(false)}
        />
      )}

      {/* Security PIN Modal */}
      {pinModalTarget && (
        <PinModal
          targetDevice={pinModalTarget.device}
          mode={pinModalTarget.mode}
          onSubmitPin={handlePinSubmit}
          onCancel={() => setPinModalTarget(null)}
        />
      )}

      {/* Incoming Connection Request Modal */}
      {incomingRequest && (
        <IncomingRequestModal
          request={incomingRequest}
          onApprove={approveIncomingRequest}
          onReject={rejectIncomingRequest}
        />
      )}
    </div>
  );
}

export default App;
