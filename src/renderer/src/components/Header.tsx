import React from 'react';
import { Wifi, RefreshCw, Shield, Monitor, Laptop, Smartphone, Tablet } from 'lucide-react';
import { DeviceInfo, OperatingSystem } from '@shared/protocol';

interface HeaderProps {
  localDevice: DeviceInfo | null;
  currentPin: string;
  onRefreshPin: () => void;
  activeSessionCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  localDevice,
  currentPin,
  onRefreshPin,
  activeSessionCount,
}) => {
  const getDeviceIcon = (os?: OperatingSystem) => {
    switch (os) {
      case 'windows':
      case 'linux':
        return <Laptop className="w-5 h-5 text-cyan-400" />;
      case 'macos':
        return <Monitor className="w-5 h-5 text-indigo-400" />;
      case 'android':
        return <Smartphone className="w-5 h-5 text-emerald-400" />;
      case 'ios':
        return <Tablet className="w-5 h-5 text-purple-400" />;
      default:
        return <Monitor className="w-5 h-5 text-cyan-400" />;
    }
  };

  return (
    <header className="h-18 px-6 glass-panel border-b border-slate-800 flex items-center justify-between z-20">
      {/* Brand & Status */}
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center glow-cyan shadow-lg">
            <Monitor className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-bold tracking-tight text-white">AirDesk</h1>
              <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800 font-medium">
                v1.0.0
              </span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>Online</span>
              <span>•</span>
              <span>{localDevice ? `${localDevice.name} (${localDevice.ip})` : 'Initializing...'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Security PIN & Quick Actions */}
      <div className="flex items-center space-x-4">
        {/* Host PIN Badge */}
        <div className="flex items-center space-x-3 px-3.5 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700/60 shadow-inner">
          <div className="flex items-center space-x-1.5 text-slate-300 text-xs font-medium">
            <Shield className="w-3.5 h-3.5 text-cyan-400" />
            <span>Host Security PIN:</span>
          </div>
          <span className="font-mono text-base font-bold tracking-widest text-cyan-300 px-2 py-0.5 bg-slate-900 rounded border border-cyan-900/50">
            {currentPin || '------'}
          </span>
          <button
            onClick={onRefreshPin}
            title="Generate new PIN"
            className="p-1 hover:bg-slate-700 rounded transition text-slate-400 hover:text-white"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Web Receiver pill (Scan/Open on Mobile) */}
        {localDevice && (
          <div className="hidden lg:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-800/40 border border-slate-700/40 text-xs text-slate-400">
            <span>Web / Tablet URL:</span>
            <span className="font-mono text-cyan-400 font-semibold selection:bg-cyan-900">
              http://{localDevice.ip}:{localDevice.port}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};
