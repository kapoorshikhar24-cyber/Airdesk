import React from 'react';
import { Monitor, Laptop, Smartphone, Tablet, Cast, Radio, CheckCircle2, QrCode } from 'lucide-react';
import { DeviceInfo, OperatingSystem } from '@shared/protocol';

interface DeviceCardProps {
  device: DeviceInfo;
  isLocal: boolean;
  onConnectRemote: (device: DeviceInfo) => void;
  onConnectExtend: (device: DeviceInfo) => void;
  onOpenQrCode?: () => void;
}

export const DeviceCard: React.FC<DeviceCardProps> = ({
  device,
  isLocal,
  onConnectRemote,
  onConnectExtend,
  onOpenQrCode,
}) => {
  const getDeviceIcon = (os: OperatingSystem) => {
    switch (os) {
      case 'windows':
        return <Laptop className="w-6 h-6 text-cyan-400" />;
      case 'macos':
        return <Monitor className="w-6 h-6 text-indigo-400" />;
      case 'android':
        return <Smartphone className="w-6 h-6 text-emerald-400" />;
      case 'ios':
        return <Tablet className="w-6 h-6 text-purple-400" />;
      default:
        return <Monitor className="w-6 h-6 text-cyan-400" />;
    }
  };

  const getOsLabel = (os: OperatingSystem) => {
    switch (os) {
      case 'windows': return 'Windows PC';
      case 'macos': return 'macOS Device';
      case 'android': return 'Android Tablet / Phone';
      case 'ios': return 'iPad / iPhone';
      default: return 'Linux Workstation';
    }
  };

  return (
    <div
      className={`airdesk-card airdesk-card-interactive p-6 flex flex-col justify-between relative overflow-hidden w-full ${
        isLocal ? 'airdesk-card-local' : ''
      }`}
    >
      {/* Device Info */}
      <div className="flex flex-col gap-4">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700/80 flex items-center justify-center shadow-md shrink-0">
              {getDeviceIcon(device.os)}
            </div>

            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-tight truncate">{device.name}</h3>
                {isLocal && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shrink-0">
                    This PC
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>{getOsLabel(device.os)}</span>
                <span>•</span>
                <span className="font-mono text-slate-300 font-medium">{device.ip}</span>
              </div>
            </div>
          </div>

          {/* Online Status Pill */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/80 border border-emerald-800/70 text-emerald-400 text-xs font-semibold shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Online</span>
          </div>
        </div>

        {/* Feature Badges */}
        <div className="flex flex-wrap gap-2 pt-1">
          {device.capabilities?.hostRemoteDesktop && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-800/90 text-slate-300 border border-slate-700/80 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-cyan-400" /> Remote Host
            </span>
          )}
          {device.capabilities?.receiveExtendedDisplay && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-800/90 text-slate-300 border border-slate-700/80 flex items-center gap-1.5">
              <Cast className="w-3.5 h-3.5 text-purple-400" /> Wireless Display
            </span>
          )}
          {device.capabilities?.touchInput && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-800/90 text-slate-300 border border-slate-700/80">
              Touch Input
            </span>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="pt-5 mt-4 border-t border-slate-800/80">
        {!isLocal ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onConnectRemote(device)}
              className="btn-control-remote"
            >
              <Radio className="w-4 h-4 text-cyan-300" />
              <span>Remote Control</span>
            </button>

            <button
              onClick={() => onConnectExtend(device)}
              className="btn-control-extend"
            >
              <Cast className="w-4 h-4" />
              <span>Extend Display</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="font-medium">Active Host • Ready for connections</span>
            </div>

            {onOpenQrCode && (
              <button
                onClick={onOpenQrCode}
                title="Open QR Code to connect mobile devices"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-800 text-cyan-300 text-xs font-bold transition cursor-pointer self-start sm:self-auto shrink-0 glow-cyan"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Show QR Code</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
