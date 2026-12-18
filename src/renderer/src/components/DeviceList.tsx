import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { DeviceCard } from './DeviceCard';
import { DeviceInfo } from '@shared/protocol';
import {
  Search,
  Plus,
  Wifi,
  Globe,
  X,
  ArrowRight,
  QrCode,
  Shield,
  Maximize2,
  Copy,
  Check,
  Smartphone,
  ExternalLink,
  Radar,
} from 'lucide-react';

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
  const [copiedUrl, setCopiedUrl] = useState(false);

  const hostIp = localDevice?.ip || '127.0.0.1';
  const hostPort = localDevice?.port || 42889;
  const connectUrl = `http://${hostIp}:${hostPort}/?pin=${currentPin}&auto=1`;

  useEffect(() => {
    QRCode.toString(connectUrl, {
      type: 'svg',
      margin: 1,
      color: {
        dark: '#080c14',
        light: '#ffffff',
      },
    })
      .then((svg) => setInlineQrSvg(svg))
      .catch((err) => console.error('[AirDesk QR] Error:', err));
  }, [connectUrl]);

  const copyConnectUrl = () => {
    navigator.clipboard.writeText(connectUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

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
    <div className="flex flex-col gap-6">
      {/* Hero: Wireless Mobile Connection & QR Code Section */}
      <div className="airdesk-card p-6 md:p-8 bg-gradient-to-r from-cyan-950/40 via-slate-900/70 to-purple-950/30 border border-cyan-800/50 shadow-xl relative overflow-hidden">
        {/* Subtle background glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
          {/* Left: Quick Connection Instructions */}
          <div className="flex-1 flex flex-col gap-3 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                <span>Instant Mobile Setup</span>
              </span>
              <span className="text-xs text-slate-400">• No App Install Required</span>
            </div>

            <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
              Use Your Phone or Tablet as a Second Monitor
            </h2>

            <p className="text-xs text-slate-300 leading-relaxed max-w-xl">
              Turn your Android phone, iPhone, or iPad into a genuine extended desktop wirelessly over local Wi-Fi.
            </p>

            {/* Step-by-step instructions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-400">
                  <span className="w-5 h-5 rounded-full bg-cyan-950 border border-cyan-800 flex items-center justify-center text-[11px]">1</span>
                  <span>Same Wi-Fi</span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Connect phone to this PC's Wi-Fi network.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-purple-400">
                  <span className="w-5 h-5 rounded-full bg-purple-950 border border-purple-800 flex items-center justify-center text-[11px]">2</span>
                  <span>Scan QR Code</span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Open Camera or AirDesk Receiver.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                  <span className="w-5 h-5 rounded-full bg-emerald-950 border border-emerald-800 flex items-center justify-center text-[11px]">3</span>
                  <span>Stream Starts</span>
                </div>
                <p className="text-[11px] text-slate-400">
                  PIN is auto-approved instantly.
                </p>
              </div>
            </div>

            {/* Quick Actions Row */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              <button
                onClick={onOpenQrCode}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition shadow-md cursor-pointer glow-cyan"
              >
                <Maximize2 className="w-4 h-4" />
                <span>Fullscreen QR Code</span>
              </button>

              <button
                onClick={copyConnectUrl}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                    <span>Copy Mobile Link</span>
                  </>
                )}
              </button>

              <span className="font-mono text-[11px] text-slate-400 hidden lg:inline-block px-3 py-1.5 bg-slate-950/60 rounded-lg border border-slate-800">
                http://{hostIp}:{hostPort}
              </span>
            </div>
          </div>

          {/* Right: Dedicated Vector QR Code Tile */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div
              onClick={onOpenQrCode}
              title="Click to view full-screen QR Code"
              className="p-3 bg-white rounded-2xl shadow-2xl border-4 border-cyan-400/50 cursor-pointer hover:scale-105 transition-transform flex items-center justify-center relative group"
            >
              {inlineQrSvg ? (
                <div
                  dangerouslySetInnerHTML={{ __html: inlineQrSvg }}
                  className="w-32 h-32 md:w-36 md:h-36 [&>svg]:w-full [&>svg]:h-full"
                />
              ) : (
                <div className="w-32 h-32 md:w-36 md:h-36 flex items-center justify-center bg-slate-100 rounded-xl">
                  <span className="text-xs text-slate-500 animate-pulse">Generating...</span>
                </div>
              )}

              {/* Hover Overlay */}
              <div className="absolute inset-0 bg-slate-950/60 rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-cyan-500/50">
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Enlarge</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
              <Shield className="w-3 h-3 text-cyan-400" />
              <span>PIN: <strong className="text-cyan-300 font-mono">{currentPin}</strong></span>
            </div>
          </div>
        </div>
      </div>

      {/* Discovered Devices Header Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <span>Devices & Local Network</span>
            {peers.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800">
                {peers.length} active
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-400">
            Auto-discovered PCs, phones, and tablets running AirDesk over UDP port 42888.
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
              className="pl-10 pr-4 py-2 bg-slate-800/90 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500 w-44 sm:w-52 transition shadow-inner"
            />
          </div>

          <button
            onClick={() => setShowManualModal(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-xs font-bold text-slate-200 hover:text-white transition cursor-pointer shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4 text-cyan-400" />
            <span>Connect by IP</span>
          </button>
        </div>
      </div>

      {/* Devices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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

        {/* Radar Scanner Placeholder when no remote peers found */}
        {peers.length === 0 && (
          <div className="airdesk-card p-6 flex flex-col justify-between relative overflow-hidden bg-slate-900/40 border border-slate-800 min-h-[180px]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-800/80 flex items-center justify-center text-cyan-400 shadow-md">
                  <Wifi className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white tracking-tight">
                    Listening for AirDesk Devices
                  </h4>
                  <p className="text-xs text-slate-400">UDP Broadcast on Port 42888</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
                Broadcasting
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed my-3">
              Open AirDesk on another Windows PC, or open the mobile URL on your Android or iPad to start an extended monitor session.
            </p>

            <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono text-cyan-400 text-[11px]">http://{hostIp}:{hostPort}</span>
              <button
                onClick={onOpenQrCode}
                className="text-xs font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer flex items-center gap-1"
              >
                <span>View QR Code</span>
                <ArrowRight className="w-3.5 h-3.5" />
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
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(2, 6, 23, 0.85)',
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
                  Connect directly across different subnets, VPNs, or mobile hotspots.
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
