import React from 'react';
import { Monitor, Laptop, Smartphone, Tablet, Cast, Radio, ArrowRight, ShieldCheck } from 'lucide-react';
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
        return <Laptop className="w-6 h-6 text-blue-400" />;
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
      case 'macos': return 'macOS';
      case 'android': return 'Android Device';
      case 'ios': return 'iOS / iPadOS';
      default: return 'Linux / Other';
    }
  };

  return (
    <div className={`p-5 rounded-2xl glass-card flex flex-col justify-between relative overflow-hidden ${
      isLocal ? 'border-cyan-500/40 bg-slate-800/60' : ''
    }`}>
      {/* Background ambient gradient */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 rounded-full blur-2xl pointer-events-none" />

      {/* Top info */}
      <div>
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center shadow-md">
              {getDeviceIcon(device.os)}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-semibold text-white tracking-tight">{device.name}</h3>
                {isLocal && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    This Device
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {getOsLabel(device.os)} • {device.ip}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-950/60 border border-emerald-800/50 text-emerald-400 text-xs font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span>Online</span>
          </div>
        </div>

        {/* Feature Capability Badges */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {device.capabilities?.hostRemoteDesktop && (
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1">
              <Radio className="w-3 h-3 text-cyan-400" /> Remote Host
            </span>
          )}
          {device.capabilities?.receiveExtendedDisplay && (
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1">
              <Cast className="w-3 h-3 text-purple-400" /> Wireless Display
            </span>
          )}
          {device.capabilities?.touchInput && (
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
              Touch Input
            </span>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      {!isLocal ? (
        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-800/80">
          <button
            onClick={() => onConnectRemote(device)}
            className="flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 text-xs font-semibold transition"
          >
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
            <span>Remote Control</span>
          </button>

          <button
            onClick={() => onConnectExtend(device)}
            className="flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold shadow-md glow-cyan transition"
          >
            <Cast className="w-3.5 h-3.5" />
            <span>Extend Display</span>
          </button>
        </div>
      ) : (
        <div className="py-2 px-3 rounded-xl bg-slate-800/40 border border-slate-700/40 text-center text-xs text-slate-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <span>Broadcasting available display & remote host services</span>
        </div>
      )}
    </div>
  );
};
