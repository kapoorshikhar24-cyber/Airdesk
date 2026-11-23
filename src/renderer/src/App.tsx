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
import { Radio, Cast, Sliders, ShieldCheck, Terminal, Layers } from 'lucide-react';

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
          {/* Top Header */}
          <Header
            localDevice={localDevice}
            currentPin={currentPin}
            onRefreshPin={refreshPin}
            activeSessionCount={activeSession ? 1 : 0}
          />

          {/* Navigation Tab Bar */}
          <div className="px-8 py-3 bg-slate-900/70 border-b border-slate-800/80 flex items-center justify-between z-20">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setActiveTab('devices')}
                className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'devices'
                    ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Radio className="w-4 h-4" />
                <span>Devices & Peers</span>
                {discoveredPeers.length > 0 && (
                  <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-cyan-950 text-cyan-300 font-bold border border-cyan-800">
                    {discoveredPeers.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('displays')}
                className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'displays'
                    ? 'bg-purple-500/15 text-purple-400 border border-purple-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Cast className="w-4 h-4" />
                <span>Extended Display Layout</span>
              </button>

              <button
                onClick={() => setActiveTab('settings')}
                className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'settings'
                    ? 'bg-blue-500/15 text-blue-400 border border-blue-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Sliders className="w-4 h-4" />
                <span>Settings & Architecture</span>
              </button>
            </div>

            {/* Active Host Streaming Pill */}
            {activeSession && activeSession.isHost && (
              <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-950/80 border border-cyan-700/80 text-cyan-300 text-xs shadow-md glow-cyan">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
                <span>Streaming live to {activeSession.targetDevice?.name || 'Receiver'}</span>
                <button
                  onClick={handleDisconnect}
                  className="ml-2 px-2 py-0.5 rounded bg-red-600/80 hover:bg-red-500 text-white font-bold text-[11px] cursor-pointer"
                >
                  End
                </button>
              </div>
            )}
          </div>

          {/* Main Workspace Body */}
          <main className="flex-1 overflow-y-auto p-8 max-w-7xl w-full mx-auto">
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
                <div className="glass-card p-6 space-y-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-cyan-400" />
                    <span>Security & Protocol Diagnostics</span>
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    AirDesk connects peer-to-peer using DTLS-SRTP encrypted WebRTC media pipes and encrypted
                    WebSocket signaling. Devices must exchange an authenticated 6-digit rolling PIN and obtain
                    host approval before streaming initiates.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-200">UDP Peer Discovery</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">Active</span>
                      </div>
                      <p className="text-xs font-mono text-cyan-400">Port 42888 (Broadcast / Multicast)</p>
                      <p className="text-[11px] text-slate-500">Auto-detects other AirDesk PCs and Macs on the same subnet.</p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-200">Signaling & Web Receiver</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">Active</span>
                      </div>
                      <p className="text-xs font-mono text-cyan-400">Port 42889 (WebSocket + Static HTTP)</p>
                      <p className="text-[11px] text-slate-500">Serves zero-install client to iPads, iPhones, and Android tablets.</p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-200">Video Pipeline</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">Hardware</span>
                      </div>
                      <p className="text-xs font-mono text-cyan-300">H.264 / DXGI Desktop Duplication</p>
                      <p className="text-[11px] text-slate-500">Low-latency GPU frame grabber for sub-30ms performance.</p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-200">Native Input Daemon</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-950 text-purple-400 border border-purple-800">.NET 10</span>
                      </div>
                      <p className="text-xs font-mono text-purple-300">AirDesk.InputHelper.exe</p>
                      <p className="text-[11px] text-slate-500">Dispatches Win32 SendInput and SetCursorPos with microsecond speed.</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>
        </>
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
