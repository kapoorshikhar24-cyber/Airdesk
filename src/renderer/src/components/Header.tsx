import React, { useState } from 'react';
import { RefreshCw, Shield, Monitor, Laptop, Smartphone, Tablet, Copy, Check, QrCode } from 'lucide-react';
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
  const [copied, setCopied] = useState(false);

  const copyPin = () => {
    if (currentPin) {
      navigator.clipboard.writeText(currentPin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <header className="h-20 px-8 glass-panel border-b border-slate-800/80 flex items-center justify-between z-30 select-none bg-slate-900/90">
      {/* Brand & Local Host Status */}
      <div className="flex items-center space-x-5">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center glow-cyan shadow-lg">
          <Monitor className="w-6 h-6 text-white" />
        </div>

        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>AirDesk</span>
            </h1>
            <span className="text-[10px] font-semibold tracking-wider px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 uppercase">
              v1.0.0
            </span>
          </div>

          <div className="flex items-center space-x-2.5 text-xs text-slate-400 mt-0.5">
            <div className="flex items-center space-x-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-emerald-400 font-medium">Ready to Stream</span>
            </div>
            <span className="text-slate-600">•</span>
            <span className="text-slate-300 font-medium">
              {localDevice?.name || 'Local PC'}
            </span>
            <span className="text-slate-600">•</span>
            <span className="font-mono text-cyan-400/90 text-[11px]">
              {localDevice?.ip || '127.0.0.1'}
            </span>
          </div>
        </div>
      </div>

      {/* Security PIN Box & Quick URL */}
      <div className="flex items-center space-x-4">
        {/* Web/Tablet Receiver Pill */}
        {localDevice && (
          <div className="hidden md:flex items-center space-x-2.5 px-3.5 py-2 rounded-xl bg-slate-800/50 border border-slate-700/60 text-xs">
            <span className="text-slate-400">Tablet / Mobile URL:</span>
            <span className="font-mono text-cyan-400 font-semibold selection:bg-cyan-950">
              http://{localDevice.ip}:{localDevice.port}
            </span>
          </div>
        )}

        {/* Security PIN Display Pill */}
        <div className="flex items-center space-x-3 px-4 py-2 rounded-xl bg-slate-800/80 border border-slate-700 shadow-md">
          <div className="flex items-center space-x-1.5 text-slate-300 text-xs font-semibold">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span>Host PIN:</span>
          </div>

          <div className="flex items-center space-x-1.5">
            <span className="font-mono text-lg font-bold tracking-widest text-cyan-300 px-2.5 py-0.5 bg-slate-950 rounded-lg border border-cyan-900/60 shadow-inner">
              {currentPin || '------'}
            </span>

            <button
              onClick={copyPin}
              title="Copy PIN"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/70 transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>

            <button
              onClick={onRefreshPin}
              title="Generate new PIN"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/70 transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
