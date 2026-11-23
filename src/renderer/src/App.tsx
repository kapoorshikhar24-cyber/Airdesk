import React, { useState } from 'react';
import { Header } from './components/Header';
import { DeviceList } from './components/DeviceList';
import { PinModal } from './components/PinModal';
import { IncomingRequestModal } from './components/IncomingRequestModal';
import { RemoteSessionViewer } from './components/RemoteSessionViewer';
import { ExtendedDisplaySettings } from './components/ExtendedDisplaySettings';
import { QrCodeModal } from './components/QrCodeModal';
import { useAirDesk } from './hooks/useAirDesk';
import { useWebRTC } from './hooks/useWebRTC';
import { DeviceInfo, SessionMode } from '@shared/protocol';
import { Radio, Cast, Sliders, ShieldCheck, Cpu, Network, MonitorPlay } from 'lucide-react';

export function App() {
  const {
    localDevice,
    discoveredPeers,
    currentPin,
    displays,
    incomingRequest,
    activeSession,
    setActiveSession,
    refreshPin,
    approveIncomingRequest,
    rejectIncomingRequest,
    sendInputEvent,
  } = useAirDesk();

  const {
    remoteStream,
    isConnected,
    connectToHost,
    closeSession,
    sendInput,
  } = useWebRTC(localDevice);

  // Tab State
  const [activeTab, setActiveTab] = useState<'devices' | 'displays' | 'settings'>('devices');
  const [showQrCodeModal, setShowQrCodeModal] = useState<boolean>(false);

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

  const handleDisconnect = () => {
    closeSession();
    setActiveSession(null);
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#080c14] text-slate-100 font-sans select-none overflow-hidden">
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
          {/* Top Header */}
          <Header
            localDevice={localDevice}
            currentPin={currentPin}
            onRefreshPin={refreshPin}
            onOpenQrCode={() => setShowQrCodeModal(true)}
            activeSessionCount={activeSession ? 1 : 0}
          />

          {/* Navigation Tab Bar */}
          <div className="h-[56px] shrink-0 px-8 bg-slate-900/60 border-b border-slate-800/80 flex items-center justify-between z-20">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveTab('devices')}
                className={`nav-tab-btn ${activeTab === 'devices' ? 'nav-tab-active-cyan' : ''}`}
              >
                <Radio className="w-4 h-4" />
                <span>Devices & Peers</span>
                {discoveredPeers.length > 0 && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 font-bold border border-cyan-800">
                    {discoveredPeers.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('displays')}
                className={`nav-tab-btn ${activeTab === 'displays' ? 'nav-tab-active-purple' : ''}`}
              >
                <Cast className="w-4 h-4" />
                <span>Extended Display Layout</span>
              </button>

              <button
                onClick={() => setActiveTab('settings')}
                className={`nav-tab-btn ${activeTab === 'settings' ? 'nav-tab-active-blue' : ''}`}
              >
                <Sliders className="w-4 h-4" />
                <span>Settings & Architecture</span>
              </button>
            </div>

            {/* Active Host Streaming Pill */}
            {activeSession && activeSession.isHost && (
              <div className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-cyan-950/90 border border-cyan-700/80 text-cyan-300 text-xs shadow-md glow-cyan">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
                <span>Streaming live to {activeSession.targetDevice?.name || 'Receiver'}</span>
                <button
                  onClick={handleDisconnect}
                  className="ml-2 px-2.5 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white font-bold text-[11px] cursor-pointer"
                >
                  End
                </button>
              </div>
            )}
          </div>

          {/* Main Workspace Body */}
          <main className="flex-1 min-h-0 overflow-y-auto p-8 max-w-7xl w-full mx-auto">
            {activeTab === 'devices' && (
              <DeviceList
                peers={discoveredPeers}
                localDevice={localDevice}
                currentPin={currentPin}
                onConnectRemote={handleConnectRemote}
                onConnectExtend={handleConnectExtend}
                onManualConnect={handleManualConnect}
                onOpenQrCode={() => setShowQrCodeModal(true)}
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
              <div className="flex flex-col gap-8">
                <div className="airdesk-card p-8 flex flex-col gap-6">
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-xl font-bold text-white flex items-center gap-3">
                      <ShieldCheck className="w-6 h-6 text-cyan-400" />
                      <span>Security, WebRTC & Transport Architecture</span>
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed max-w-3xl">
                      AirDesk operates in a zero-trust, local-first topology. Video, audio, and keyboard/mouse
                      events are encrypted end-to-end using DTLS-SRTP and TLS WebSockets. No screen content is ever
                      routed through an external cloud server.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                    <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
                          <Network className="w-4 h-4 text-cyan-400" />
                          <span>Local UDP Discovery</span>
                        </span>
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                          Active
                        </span>
                      </div>
                      <p className="text-xs font-mono text-cyan-300 font-semibold">Port 42888 (Broadcast / Multicast)</p>
                      <p className="text-xs text-slate-400">
                        Zero-configuration discovery engine broadcasting beacons every 2.5 seconds on LAN and mobile hotspots.
                      </p>
                    </div>

                    <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
                          <MonitorPlay className="w-4 h-4 text-purple-400" />
                          <span>Signaling & Web Receiver</span>
                        </span>
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                          Active
                        </span>
                      </div>
                      <p className="text-xs font-mono text-cyan-300 font-semibold">Port 42889 (WebSocket + Static HTTP)</p>
                      <p className="text-xs text-slate-400">
                        Embedded web server serving instant zero-install viewer to iPads, iPhones, and Android tablets.
                      </p>
                    </div>

                    <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-blue-400" />
                          <span>Hardware Video Encoder</span>
                        </span>
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
                          DXGI / WGC
                        </span>
                      </div>
                      <p className="text-xs font-mono text-emerald-400 font-semibold">H.264 / NVENC / Intel QuickSync</p>
                      <p className="text-xs text-slate-400">
                        Low-latency GPU frame capture pipeline delivering 60 FPS streaming with sub-30ms latency on Wi-Fi.
                      </p>
                    </div>

                    <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-purple-400" />
                          <span>Native Input Daemon</span>
                        </span>
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-purple-950 text-purple-400 border border-purple-800">
                          .NET 10
                        </span>
                      </div>
                      <p className="text-xs font-mono text-purple-300 font-semibold">AirDesk.InputHelper.exe</p>
                      <p className="text-xs text-slate-400">
                        High-performance C# engine executing Win32 SendInput and SetCursorPos with microsecond speed.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>
        </>
      )}

      {/* QR Code Modal */}
      {showQrCodeModal && (
        <QrCodeModal
          localDevice={localDevice}
          currentPin={currentPin}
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
