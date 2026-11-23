import React, { useState } from 'react';
import { RefreshCw, Shield, Monitor, Copy, Check, Globe, QrCode } from 'lucide-react';
import { DeviceInfo } from '@shared/protocol';

interface HeaderProps {
  localDevice: DeviceInfo | null;
  currentPin: string;
  onRefreshPin: () => void;
  onOpenQrCode: () => void;
  activeSessionCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  localDevice,
  currentPin,
  onRefreshPin,
  onOpenQrCode,
  activeSessionCount,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const copyPin = () => {
    if (currentPin) {
      navigator.clipboard.writeText(currentPin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyWebUrl = () => {
    if (localDevice) {
      const url = `http://${localDevice.ip}:${localDevice.port}`;
      navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  return (
    <header className="h-22 px-8 airdesk-header flex items-center justify-between z-30 select-none">
      {/* Brand & Local Host Status */}
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center glow-cyan shadow-lg">
          <Monitor className="w-6 h-6 text-white" />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-white">AirDesk</h1>
            <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-cyan-950/90 text-cyan-400 border border-cyan-800/70 uppercase">
              v1.0.0
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-emerald-400 font-semibold">Ready to Stream</span>
            </div>
            <span className="text-slate-600">•</span>
            <span className="text-slate-300 font-medium">
              {localDevice?.name || 'Local PC'}
            </span>
            <span className="text-slate-600">•</span>
            <span className="font-mono text-cyan-400/90 text-[11px] px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700/60">
              {localDevice?.ip || '127.0.0.1'}
            </span>
          </div>
        </div>
      </div>

      {/* Security PIN Box & Tablet Quick URL & QR Code */}
      <div className="flex items-center gap-3.5">
        {/* Scan QR Code Button */}
        <button
          onClick={onOpenQrCode}
          title="Scan QR Code to Connect Phone or Tablet"
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600/25 to-blue-600/25 hover:from-cyan-600/40 hover:to-blue-600/40 border border-cyan-500/50 text-cyan-300 text-xs font-bold transition shadow-sm cursor-pointer glow-cyan"
        >
          <QrCode className="w-4 h-4 text-cyan-400" />
          <span className="hidden sm:inline">Scan QR Code</span>
        </button>

        {/* Tablet / Mobile Quick URL */}
        {localDevice && (
          <div
            onClick={copyWebUrl}
            title="Click to copy mobile web viewer URL"
            className="hidden lg:flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/70 text-xs cursor-pointer transition"
          >
            <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="text-slate-400 font-medium">Tablet:</span>
            <span className="font-mono text-cyan-300 font-bold tracking-tight">
              http://{localDevice.ip}:{localDevice.port}
            </span>
            {copiedUrl ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 ml-1" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-500 ml-1 hover:text-white" />
            )}
          </div>
        )}

        {/* Security PIN Display Pill */}
        <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 shadow-md">
          <div className="flex items-center gap-1.5 text-slate-300 text-xs font-bold">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span>Host PIN:</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xl font-bold tracking-widest text-cyan-300 px-3 py-0.5 bg-slate-950 rounded-lg border border-cyan-900/80 shadow-inner">
              {currentPin || '------'}
            </span>

            <button
              onClick={copyPin}
              title="Copy PIN"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>

            <button
              onClick={onRefreshPin}
              title="Generate new PIN"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
