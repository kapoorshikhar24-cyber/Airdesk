import React from 'react';
import { Monitor, Laptop, Smartphone, Tablet, Cast, Radio, ShieldCheck, Wifi } from 'lucide-react';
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
      case 'macos': return 'macOS Workstation';
      case 'android': return 'Android Tablet / Phone';
      case 'ios': return 'iPad / iPhone';
      default: return 'Linux Device';
    }
  };

  return (
    <div
      className={`glass-card p-6 flex flex-col justify-between relative overflow-hidden transition-all duration-300 ${
        isLocal
          ? 'border-cyan-500/40 bg-slate-800/50 shadow-lg'
          : 'hover:border-cyan-500/50 hover:shadow-cyan-500/10'
      }`}
    >
      {/* Decorative ambient gradient */}
      <div className="absolute top-0 right-0 w-36 h-36 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Device Info Header */}
      <div>
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-slate-800/90 border border-slate-700/80 flex items-center justify-center shadow-inner">
              {getDeviceIcon(device.os)}
            </div>

            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-white tracking-tight">{device.name}</h3>
                {isLocal && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                    This Device
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                <span>{getOsLabel(device.os)}</span>
                <span>•</span>
                <span className="font-mono text-slate-300">{device.ip}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-800/60 text-emerald-400 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Online</span>
          </div>
        </div>

        {/* Feature Badges */}
        <div className="flex flex-wrap gap-2 mb-6">
          {device.capabilities?.hostRemoteDesktop && (
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-800/80 text-slate-300 border border-slate-700/80 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-cyan-400" /> Remote Host
            </span>
          )}
          {device.capabilities?.receiveExtendedDisplay && (
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-800/80 text-slate-300 border border-slate-700/80 flex items-center gap-1.5">
              <Cast className="w-3.5 h-3.5 text-purple-400" /> Wireless Display
            </span>
          )}
          {device.capabilities?.touchInput && (
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-800/80 text-slate-300 border border-slate-700/80">
              Touch Input
            </span>
          )}
        </div>
      </div>

      {/* Action Footer */}
      {!isLocal ? (
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800">
          <button
            onClick={() => onConnectRemote(device)}
            className="btn-secondary w-full"
          >
            <Radio className="w-4 h-4 text-cyan-400" />
            <span>Remote Control</span>
          </button>

          <button
            onClick={() => onConnectExtend(device)}
            className="btn-extend w-full"
          >
            <Cast className="w-4 h-4" />
            <span>Extend Display</span>
          </button>
        </div>
      ) : (
        <div className="py-2.5 px-3.5 rounded-xl bg-slate-800/40 border border-slate-700/50 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>Broadcasting screen capture & virtual display services</span>
        </div>
      )}
    </div>
  );
};
