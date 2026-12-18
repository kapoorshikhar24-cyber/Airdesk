import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Cast,
  Check,
  Copy,
  Cpu,
  Globe,
  HardDrive,
  History,
  Maximize2,
  Monitor,
  Network,
  Plus,
  Radio,
  Search,
  Shield,
  Sliders,
  Smartphone,
  Tablet,
  Wifi,
  X,
} from 'lucide-react';
import { DISPLAY_PRESETS } from '@shared/constants';
import { DeviceInfo, MonitorDisplay } from '@shared/protocol';
import { NetworkInterfaceOption, SystemStatusInfo } from '@shared/airdesk-api';
import { DeviceCard } from './DeviceCard';

export type QuickWorkflowMode = 'extend' | 'mirror' | 'touch';

interface RecentTarget {
  ip: string;
  port: number;
  name: string;
  lastUsed: number;
}

interface HomeDashboardProps {
  localDevice: DeviceInfo | null;
  peers: DeviceInfo[];
  currentPin: string;
  displays: MonitorDisplay[];
  networkInterfaces: NetworkInterfaceOption[];
  selectedIp: string;
  onSelectIp: (ip: string) => void;
  systemStatus: SystemStatusInfo;
  selectedPreset: { width: number; height: number };
  onSelectPreset: (width: number, height: number) => void;
  onConnectRemote: (device: DeviceInfo) => void;
  onConnectExtend: (device: DeviceInfo) => void;
  onManualConnect: (ip: string, port: number) => void;
  onOpenQrCode: () => void;
  onOpenDisplayLayout: () => void;
}

const RECENT_STORAGE_KEY = 'airdesk_recent_targets_v1';

function loadRecentTargets(): RecentTarget[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
  } catch {
    return [];
  }
}

function saveRecentTarget(ip: string, port: number): RecentTarget[] {
  const existing = loadRecentTargets().filter((t) => t.ip !== ip);
  const next: RecentTarget[] = [{ ip, port, name: ip, lastUsed: Date.now() }, ...existing].slice(0, 4);
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  localDevice,
  peers,
  currentPin,
  displays,
  networkInterfaces,
  selectedIp,
  onSelectIp,
  systemStatus,
  selectedPreset,
  onSelectPreset,
  onConnectRemote,
  onConnectExtend,
  onManualConnect,
  onOpenQrCode,
  onOpenDisplayLayout,
}) => {
  const [workflowMode, setWorkflowMode] = useState<QuickWorkflowMode>('extend');
  const [searchFilter, setSearchFilter] = useState('');
  const [manualIp, setManualIp] = useState('');
  const [showManualModal, setShowManualModal] = useState(false);
  const [recentTargets, setRecentTargets] = useState<RecentTarget[]>(() => loadRecentTargets());
  const [qrSvg, setQrSvg] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const hostIp = selectedIp || localDevice?.ip || '127.0.0.1';
  const hostPort = localDevice?.port || 42889;
  const qrModeParam = workflowMode === 'mirror' ? 'mirror' : 'extend';
  const connectUrl = `http://${hostIp}:${hostPort}/?pin=${currentPin}&auto=1&mode=${qrModeParam}`;

  useEffect(() => {
    QRCode.toString(connectUrl, {
      type: 'svg',
      margin: 1,
      color: { dark: '#090d16', light: '#ffffff' },
    })
      .then((svg) => setQrSvg(svg))
      .catch((err) => console.error('[AirDesk QR] Error:', err));
  }, [connectUrl]);

  const copyConnectUrl = () => {
    navigator.clipboard.writeText(connectUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleWorkflowSelect = (mode: QuickWorkflowMode) => {
    setWorkflowMode(mode);
    if (mode === 'touch') {
      onSelectPreset(1920, 1200);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualIp.trim();
    if (!trimmed) return;
    setRecentTargets(saveRecentTarget(trimmed, 42889));
    onManualConnect(trimmed, 42889);
    setShowManualModal(false);
    setManualIp('');
  };

  const handleRecentClick = (target: RecentTarget) => {
    setRecentTargets(saveRecentTarget(target.ip, target.port));
    onManualConnect(target.ip, target.port);
  };

  const filteredPeers = peers.filter(
    (p) =>
      p.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      p.ip.includes(searchFilter)
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Top Hero Row: Workflow Launcher + Instant QR Connect */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Columns: Quick-Launch & Host Controls */}
        <div className="lg:col-span-7 airdesk-card p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Windows Host Ready</span>
                </span>
                <span className="text-xs text-slate-400 truncate max-w-[180px]">
                  {localDevice?.name || 'Local PC'}
                </span>
              </div>

              <button
                onClick={onOpenDisplayLayout}
                className="text-xs font-medium text-slate-400 hover:text-cyan-300 flex items-center gap-1.5 transition cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Display Layout</span>
              </button>
            </div>

            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                Wireless Display & Remote Workspace
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Pick a session profile for your mobile or secondary device, then scan the QR code or connect by IP.
              </p>
            </div>

            {/* 3 Workflow Mode Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <button
                onClick={() => handleWorkflowSelect('extend')}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                  workflowMode === 'extend'
                    ? 'bg-purple-500/15 border-purple-500/50 text-white'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Cast className={`w-4 h-4 ${workflowMode === 'extend' ? 'text-purple-400' : 'text-slate-400'}`} />
                  {workflowMode === 'extend' && <Check className="w-3.5 h-3.5 text-purple-400" />}
                </div>
                <span className="text-xs font-bold text-slate-100">Extended Display</span>
                <span className="text-[11px] text-slate-400 leading-snug">Independent 2nd monitor</span>
              </button>

              <button
                onClick={() => handleWorkflowSelect('mirror')}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                  workflowMode === 'mirror'
                    ? 'bg-cyan-500/15 border-cyan-500/50 text-white'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Monitor className={`w-4 h-4 ${workflowMode === 'mirror' ? 'text-cyan-400' : 'text-slate-400'}`} />
                  {workflowMode === 'mirror' && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                </div>
                <span className="text-xs font-bold text-slate-100">Mirror PC</span>
                <span className="text-[11px] text-slate-400 leading-snug">Duplicate primary screen</span>
              </button>

              <button
                onClick={() => handleWorkflowSelect('touch')}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                  workflowMode === 'touch'
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Tablet className={`w-4 h-4 ${workflowMode === 'touch' ? 'text-emerald-400' : 'text-slate-400'}`} />
                  {workflowMode === 'touch' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                </div>
                <span className="text-xs font-bold text-slate-100">Tablet Touch</span>
                <span className="text-[11px] text-slate-400 leading-snug">16:10 touch workspace</span>
              </button>
            </div>
          </div>

          {/* Network Interface + Resolution Quick Controls */}
          <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Network Adapter Selector */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs">
                <Network className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                {networkInterfaces.length > 1 ? (
                  <select
                    value={hostIp}
                    onChange={(e) => onSelectIp(e.target.value)}
                    title="Select LAN Network Adapter IP for QR Code"
                    className="bg-transparent text-slate-200 font-mono text-[11px] focus:outline-none cursor-pointer"
                  >
                    {networkInterfaces.map((iface) => (
                      <option key={`${iface.name}-${iface.address}`} value={iface.address} className="bg-slate-900">
                        {iface.address} ({iface.name})
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-mono text-[11px] text-slate-200">{hostIp}</span>
                )}
              </div>

              {/* Resolution Preset Selector */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs">
                <Monitor className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                <select
                  value={`${selectedPreset.width}x${selectedPreset.height}`}
                  onChange={(e) => {
                    const [w, h] = e.target.value.split('x').map(Number);
                    onSelectPreset(w, h);
                  }}
                  title="Target Stream Resolution"
                  className="bg-transparent text-slate-200 text-[11px] focus:outline-none cursor-pointer"
                >
                  {DISPLAY_PRESETS.map((p) => (
                    <option key={p.name} value={`${p.width}x${p.height}`} className="bg-slate-900">
                      {p.width}×{p.height} @ {p.fps}Hz
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              onClick={() => setShowManualModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-cyan-400" />
              <span>Connect by IP</span>
            </button>
          </div>
        </div>

        {/* Right 5 Columns: Instant Mobile Connect Card */}
        <div className="lg:col-span-5 airdesk-card p-6 flex flex-col justify-between gap-4 bg-gradient-to-br from-slate-900/90 via-slate-900/80 to-cyan-950/30 border-cyan-500/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-cyan-400" />
              <span className="text-sm font-bold text-white">Instant Mobile Connect</span>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              {qrModeParam === 'extend' ? 'Extend Mode' : 'Mirror Mode'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div
              onClick={onOpenQrCode}
              title="Click to enlarge QR code"
              className="p-2.5 bg-white rounded-xl border-2 border-cyan-400/50 cursor-pointer hover:scale-[1.03] transition-transform shrink-0 relative group"
            >
              {qrSvg ? (
                <div
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                  className="w-28 h-28 [&>svg]:w-full [&>svg]:h-full"
                />
              ) : (
                <div className="w-28 h-28 flex items-center justify-center bg-slate-100 rounded-lg text-[11px] text-slate-500">
                  Loading...
                </div>
              )}
              <div className="absolute inset-0 bg-slate-950/55 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <Maximize2 className="w-5 h-5 text-white" />
              </div>
            </div>

            <div className="flex flex-col gap-2 min-w-0 flex-1">
              <p className="text-xs text-slate-300 leading-relaxed">
                Scan with your phone or iPad camera on the same Wi-Fi. No app install needed.
              </p>

              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800">
                <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="text-[11px] text-slate-400">PIN</span>
                <span className="font-mono text-sm font-bold tracking-widest text-cyan-300">
                  {currentPin}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={copyConnectUrl}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 transition cursor-pointer"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Copy URL</span>
                    </>
                  )}
                </button>
                <button
                  onClick={onOpenQrCode}
                  className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-[11px] font-semibold text-cyan-200 transition cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Enlarge</span>
                </button>
              </div>
            </div>
          </div>

          <div className="text-[11px] font-mono text-slate-400 truncate px-2.5 py-1.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
            http://{hostIp}:{hostPort}
          </div>
        </div>
      </div>

      {/* Middle Section: Discovered & Recent Devices */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-white tracking-tight">Nearby & Recent Devices</h3>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-medium">
              {peers.length} discovered
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {recentTargets.length > 0 && (
              <div className="flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-slate-500" />
                {recentTargets.map((target) => (
                  <button
                    key={target.ip}
                    onClick={() => handleRecentClick(target)}
                    title={`Reconnect to ${target.ip}:${target.port}`}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-[11px] font-mono text-slate-300 transition cursor-pointer"
                  >
                    {target.ip}
                  </button>
                ))}
              </div>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Filter devices..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="pl-8 pr-3 py-1.5 bg-slate-900/90 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-44 transition"
              />
            </div>
          </div>
        </div>

        {filteredPeers.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPeers.map((peer) => (
              <DeviceCard
                key={peer.id}
                device={peer}
                isLocal={false}
                onConnectRemote={onConnectRemote}
                onConnectExtend={onConnectExtend}
              />
            ))}
          </div>
        ) : (
          <div className="airdesk-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900/40">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-800/60 flex items-center justify-center text-cyan-400 shrink-0">
                <Wifi className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">
                  {peers.length === 0 ? 'Listening for AirDesk Desktop or Android Receivers' : 'No matching devices'}
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  {peers.length === 0
                    ? 'Broadcasting UDP beacons on port 42888. For iOS/Android browsers, use the Instant Mobile Connect QR code above.'
                    : 'Try clearing your search filter or connect directly via IP address.'}
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowManualModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400" />
              <span>Direct IP</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Row: Live System Readiness Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="airdesk-card p-3.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-400 shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-slate-400">Signaling & Web</div>
            <div className="text-xs font-semibold text-slate-100 truncate">Port {hostPort} • Active</div>
          </div>
        </div>

        <div className="airdesk-card p-3.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <Wifi className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-slate-400">UDP Discovery</div>
            <div className="text-xs font-semibold text-slate-100 truncate">Port 42888 • Live</div>
          </div>
        </div>

        <div className="airdesk-card p-3.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-400 shrink-0">
            <HardDrive className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-slate-400">Windows Displays</div>
            <div className="text-xs font-semibold text-slate-100 truncate">
              {displays.length || systemStatus.displayCount} monitor{(displays.length || systemStatus.displayCount) === 1 ? '' : 's'} active
            </div>
          </div>
        </div>

        <div className="airdesk-card p-3.5 flex items-center gap-3">
          <div
            className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
              systemStatus.inputHelperReady
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/25 text-amber-400'
            }`}
          >
            <Cpu className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-slate-400">Input Engine</div>
            <div className="text-xs font-semibold text-slate-100 truncate">
              {systemStatus.inputHelperReady ? '.NET 10 Helper Ready' : 'Helper Fallback'}
            </div>
          </div>
        </div>
      </div>

      {/* Direct IP Modal */}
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
            className="w-full max-w-md p-7 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowManualModal(false)}
              className="absolute top-5 right-5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-11 h-11 rounded-xl bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Direct IP Connection</h3>
                <p className="text-xs text-slate-400">
                  Connect across subnets, VPNs, or mobile hotspots.
                </p>
              </div>
            </div>

            <form onSubmit={handleManualSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Target Host IPv4 Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.150"
                  value={manualIp}
                  onChange={(e) => setManualIp(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500 font-mono"
                  autoFocus
                  required
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-control-remote">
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
