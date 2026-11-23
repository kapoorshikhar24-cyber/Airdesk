import React, { useState } from 'react';
import { Header } from './components/Header';
import { DeviceList } from './components/DeviceList';
import { PinModal } from './components/PinModal';
import { IncomingRequestModal } from './components/IncomingRequestModal';
import { RemoteSessionViewer } from './components/RemoteSessionViewer';
import { ExtendedDisplaySettings } from './components/ExtendedDisplaySettings';
import { useAirDesk } from './hooks/useAirDesk';
import { useWebRTC } from './hooks/useWebRTC';
import { DeviceInfo, SessionMode } from '@shared/protocol';
import { Radio, Cast, Sliders, Info, ShieldCheck } from 'lucide-react';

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

  // UI state
  const [activeTab, setActiveTab] = useState<'devices' | 'displays' | 'settings'>('devices');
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
    <div className="flex flex-col h-screen w-screen bg-[#090d16] text-slate-100 font-sans select-none overflow-hidden">
      {/* If an active client session is running, render the full-screen remote desktop / extended monitor viewer */}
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
            activeSessionCount={activeSession ? 1 : 0}
          />

          {/* Navigation Bar */}
          <div className="px-6 py-2.5 bg-slate-900/60 border-b border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setActiveTab('devices')}
                className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'devices'
                    ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Devices & Peers</span>
              </button>

              <button
                onClick={() => setActiveTab('displays')}
                className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'displays'
                    ? 'bg-purple-500/15 text-purple-400 border border-purple-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Cast className="w-3.5 h-3.5" />
                <span>Extended Display Layout</span>
              </button>

              <button
                onClick={() => setActiveTab('settings')}
                className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'settings'
                    ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Settings & Drivers</span>
              </button>
            </div>

            {/* Quick Live Mode Indicator */}
            {activeSession && activeSession.isHost && (
              <div className="flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-950/80 border border-cyan-800 text-cyan-300 text-xs animate-pulse">
                <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                <span>Hosting stream to {activeSession.targetDevice?.name || 'Peer'}</span>
                <button
                  onClick={handleDisconnect}
                  className="ml-2 text-red-400 hover:text-red-300 font-bold"
                >
                  End
                </button>
              </div>
            )}
          </div>

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto p-6 max-w-7xl w-full mx-auto">
            {activeTab === 'devices' && (
              <DeviceList
                peers={discoveredPeers}
                localDevice={localDevice}
                onConnectRemote={handleConnectRemote}
                onConnectExtend={handleConnectExtend}
                onManualConnect={handleManualConnect}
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
              <div className="space-y-6">
                <div className="p-6 rounded-2xl glass-card space-y-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-cyan-400" />
                    <span>Security & Transport Settings</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    AirDesk operates in a zero-trust model. All video, audio, and inputs are transmitted
                    directly peer-to-peer using DTLS-SRTP and TLS encryption.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                      <span className="text-xs font-semibold text-slate-200">Local UDP Discovery Port</span>
                      <p className="text-xs font-mono text-cyan-400">42888 (Broadcast / Multicast)</p>
                      <p className="text-[11px] text-slate-500">Automatically discovers other PCs on LAN/hotspot.</p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                      <span className="text-xs font-semibold text-slate-200">Signaling & Web Receiver Port</span>
                      <p className="text-xs font-mono text-cyan-400">42889 (WebSocket + HTTP Server)</p>
                      <p className="text-[11px] text-slate-500">Serves zero-install web client to phones and iPads.</p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                      <span className="text-xs font-semibold text-slate-200">Hardware Video Acceleration</span>
                      <p className="text-xs font-mono text-emerald-400">H.264 / NVENC / Intel QuickSync / AMF</p>
                      <p className="text-[11px] text-slate-500">Ultra-low latency GPU-accelerated encoding.</p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                      <span className="text-xs font-semibold text-slate-200">Windows Virtual Display Driver (IDD)</span>
                      <p className="text-xs font-mono text-purple-400">Microsoft IddCx UMDF Architecture</p>
                      <p className="text-[11px] text-slate-500">Allows genuine multi-monitor desktop extension.</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>
        </>
      )}

      {/* PIN Connection Modal */}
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
