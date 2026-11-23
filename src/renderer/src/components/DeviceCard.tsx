import React from 'react';
import { Monitor, Laptop, Smartphone, Tablet, Cast, Radio, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { DeviceInfo, OperatingSystem } from '@shared/protocol';

interface DeviceCardProps {
  device: DeviceInfo;
  isLocal: boolean;
  onConnectRemote: (device: DeviceInfo) => void;
  onConnectExtend: (device: DeviceInfo) => void;
}

export const DeviceCard: React.FC<DeviceCardProps> = ({
  device,
  isLocal,
  onConnectRemote,
  onConnectExtend,
}) => {
  const getDeviceIcon = (os: OperatingSystem) => {
    switch (os) {
      case 'windows':
        return <Laptop className="w-7 h-7 text-cyan-400" />;
      case 'macos':
        return <Monitor className="w-7 h-7 text-indigo-400" />;
      case 'android':
        return <Smartphone className="w-7 h-7 text-emerald-400" />;
      case 'ios':
        return <Tablet className="w-7 h-7 text-purple-400" />;
      default:
        return <Monitor className="w-7 h-7 text-cyan-400" />;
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
      className={`airdesk-card p-6 flex flex-col justify-between relative overflow-hidden ${
        isLocal ? 'airdesk-card-local' : ''
      }`}
    >
      {/* Decorative ambient gradient */}
      <div className="absolute top-0 right-0 w-40 h-40 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Device Info */}
      <div className="flex flex-col gap-4">
        {/* Header Row */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-slate-800/90 border border-slate-700/80 flex items-center justify-center shadow-md">
              {getDeviceIcon(device.os)}
            </div>

            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-tight">{device.name}</h3>
                {isLocal && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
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
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-800/70 text-emerald-400 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Online</span>
          </div>
        </div>

        {/* Feature Badges */}
        <div className="flex flex-wrap gap-2 pt-1">
          {device.capabilities?.hostRemoteDesktop && (
            <span className="text-xs font-medium px-3 py-1 rounded-xl bg-slate-800/90 text-slate-300 border border-slate-700/80 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-cyan-400" /> Remote Host
            </span>
          )}
          {device.capabilities?.receiveExtendedDisplay && (
            <span className="text-xs font-medium px-3 py-1 rounded-xl bg-slate-800/90 text-slate-300 border border-slate-700/80 flex items-center gap-1.5">
              <Cast className="w-3.5 h-3.5 text-purple-400" /> Wireless Display
            </span>
          )}
          {device.capabilities?.touchInput && (
            <span className="text-xs font-medium px-3 py-1 rounded-xl bg-slate-800/90 text-slate-300 border border-slate-700/80">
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
          <div className="py-3 px-4 rounded-xl bg-slate-900/60 border border-slate-800/80 text-xs text-slate-400 flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="font-medium">Active Host • Ready to stream & accept display extensions</span>
          </div>
        )}
      </div>
    </div>
  );
};
