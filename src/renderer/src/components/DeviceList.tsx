import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { DeviceCard } from './DeviceCard';
import { DeviceInfo } from '@shared/protocol';
import { Search, Plus, Wifi, Globe, X, ArrowRight, QrCode, Shield, Maximize2 } from 'lucide-react';

interface DeviceListProps {
  peers: DeviceInfo[];
  localDevice: DeviceInfo | null;
  currentPin: string;
  onConnectRemote: (device: DeviceInfo) => void;
  onConnectExtend: (device: DeviceInfo) => void;
  onManualConnect: (ip: string, port: number) => void;
  onOpenQrCode: () => void;
}

export const DeviceList: React.FC<DeviceListProps> = ({
  peers,
  localDevice,
  currentPin,
  onConnectRemote,
  onConnectExtend,
  onManualConnect,
  onOpenQrCode,
}) => {
  const [searchFilter, setSearchFilter] = useState('');
  const [manualIp, setManualIp] = useState('');
  const [showManualModal, setShowManualModal] = useState(false);
  const [inlineQrSvg, setInlineQrSvg] = useState<string>('');

  const hostIp = localDevice?.ip || '127.0.0.1';
  const hostPort = localDevice?.port || 42889;
  const connectUrl = `http://${hostIp}:${hostPort}/?pin=${currentPin}&auto=1`;

  useEffect(() => {
    QRCode.toString(connectUrl, {
      type: 'svg',
      margin: 1,
      color: {
        dark: '#090d16',
        light: '#ffffff',
      },
    })
      .then((svg) => setInlineQrSvg(svg))
      .catch((err) => console.error(err));
  }, [connectUrl]);

  const filteredPeers = peers.filter(
    (p) =>
      p.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      p.ip.includes(searchFilter)
  );

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualIp.trim()) {
      onManualConnect(manualIp.trim(), 42889);
      setShowManualModal(false);
      setManualIp('');
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Top Header & Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold text-white tracking-tight">Your Devices</h2>
          <p className="text-xs text-slate-400">
            Connect and stream screens across your computers, tablets, and phones over your local network.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by device or IP..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-800/90 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500 w-48 sm:w-56 transition shadow-inner"
            />
          </div>

          <button
            onClick={onOpenQrCode}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-950/80 hover:bg-cyan-900/80 border border-cyan-800 text-xs font-bold text-cyan-300 transition cursor-pointer shadow-sm glow-cyan"
          >
            <QrCode className="w-4 h-4 text-cyan-400" />
            <span>QR Code</span>
          </button>

          <button
            onClick={() => setShowManualModal(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-xs font-bold text-slate-200 hover:text-white transition cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4 text-cyan-400" />
            <span>Connect by IP</span>
          </button>
        </div>
      </div>

      {/* Grid of Devices (2-column layout to prevent narrow squishing) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Local Machine Card */}
        {localDevice && (
          <DeviceCard
            device={localDevice}
            isLocal={true}
            onConnectRemote={onConnectRemote}
            onConnectExtend={onConnectExtend}
            onOpenQrCode={onOpenQrCode}
          />
        )}

        {/* Remote Discovered Devices */}
        {filteredPeers.map((peer) => (
          <DeviceCard
            key={peer.id}
            device={peer}
            isLocal={false}
            onConnectRemote={onConnectRemote}
            onConnectExtend={onConnectExtend}
          />
        ))}

        {/* Companion QR Code & Scanning Card (Side-by-side with Local PC) */}
        {peers.length === 0 && (
          <div className="airdesk-card p-6 flex flex-col justify-between relative overflow-hidden bg-slate-900/40 border border-slate-800">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-800/80 flex items-center justify-center text-cyan-400 shadow-md">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-tight">Instant Mobile Connect</h3>
                  <p className="text-xs text-slate-400">Scan to stream screen to tablet or phone</p>
                </div>
              </div>

              <button
                onClick={onOpenQrCode}
                title="Open larger QR code view"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>

            {/* Middle QR Code & Instructions */}
            <div className="flex items-center gap-5 my-2">
              <div
                onClick={onOpenQrCode}
                title="Click to enlarge"
                className="p-2 bg-white rounded-xl shadow-lg border-2 border-cyan-500/40 cursor-pointer shrink-0 hover:scale-105 transition-transform"
              >
                {inlineQrSvg ? (
                  <div
                    dangerouslySetInnerHTML={{ __html: inlineQrSvg }}
                    className="w-28 h-28 [&>svg]:w-full [&>svg]:h-full"
                  />
                ) : (
                  <div className="w-28 h-28 flex items-center justify-center bg-slate-100 rounded-lg">
                    <span className="text-[10px] text-slate-400">Loading...</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-xs text-cyan-300 font-bold">
                  <Shield className="w-3.5 h-3.5 text-cyan-400" />
                  <span>PIN: {currentPin}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Point your phone or iPad camera at this QR code to connect as a wireless display.
                </p>
                <p className="text-[11px] text-slate-500 font-mono truncate">
                  http://{hostIp}:{hostPort}
                </p>
              </div>
            </div>

            {/* Bottom Status */}
            <div className="pt-3 mt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <Wifi className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                <span>Scanning for nearby AirDesk peers...</span>
              </div>
              <button
                onClick={onOpenQrCode}
                className="text-xs font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                Enlarge QR Code →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Manual IP Modal */}
      {showManualModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(2, 6, 23, 0.9)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
          className="p-4"
          onClick={() => setShowManualModal(false)}
        >
          <div
            className="w-full max-w-md p-7 rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowManualModal(false)}
              className="absolute top-5 right-5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400 shadow-md">
                <Globe className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-0.5">
                <h3 className="text-lg font-bold text-white">Direct IP Connection</h3>
                <p className="text-xs text-slate-400">
                  Connect directly across different subnets, VPNs, or hotspots.
                </p>
              </div>
            </div>

            <form onSubmit={handleManualSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2">
                  Target Host IPv4 Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.150"
                  value={manualIp}
                  onChange={(e) => setManualIp(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500 shadow-inner font-mono"
                  autoFocus
                  required
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-control-remote"
                >
                  <span>Connect</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
