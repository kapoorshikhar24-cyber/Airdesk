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
    <header className="h-[72px] shrink-0 px-6 sm:px-8 airdesk-header flex items-center justify-between z-30 select-none">
      {/* Brand & Local Host Status */}
      <div className="flex items-center gap-3.5 shrink-0">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center glow-cyan shadow-lg shrink-0">
          <Monitor className="w-5 h-5 text-white" />
        </div>

        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold tracking-tight text-white">AirDesk</h1>
            <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800 uppercase">
              v1.0.0
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-emerald-400 font-semibold">Online</span>
            </div>
            <span className="text-slate-600">•</span>
            <span className="text-slate-300 font-medium truncate max-w-[140px]">
              {localDevice?.name || 'Local PC'}
            </span>
            <span className="text-slate-600">•</span>
            <button
              onClick={copyWebUrl}
              title="Click to copy Web Receiver URL"
              className="flex items-center gap-1 font-mono text-cyan-400 text-[11px] px-1.5 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 transition cursor-pointer"
            >
              <span>{localDevice?.ip || '127.0.0.1'}:{localDevice?.port || 42889}</span>
              {copiedUrl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-400" />}
            </button>
            {activeSessionCount > 0 && (
              <>
                <span className="text-slate-600">•</span>
                <span className="text-[11px] font-semibold text-emerald-400">
                  {activeSessionCount} active stream
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right Controls: QR Code, Tablet Link, Host PIN */}
      <div className="flex items-center gap-3 shrink-0">
        {/* QR Code Quick Connect Button */}
        <button
          onClick={onOpenQrCode}
          title="Open QR Code to connect mobile tablet or phone"
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-200 text-xs font-bold transition shadow-sm cursor-pointer glow-cyan shrink-0"
        >
          <QrCode className="w-4 h-4 text-cyan-400" />
          <span>Scan QR Code</span>
        </button>

        {/* Security PIN Display Pill */}
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-800/90 border border-slate-700 shadow-md shrink-0">
          <div className="flex items-center gap-1.5 text-slate-300 text-xs font-bold">
            <Shield className="w-3.5 h-3.5 text-cyan-400" />
            <span>Host PIN:</span>
          </div>

          <div className="flex items-center gap-1">
            <span className="font-mono text-base sm:text-lg font-bold tracking-widest text-cyan-300 px-2.5 py-0.5 bg-slate-950 rounded-lg border border-cyan-900/80 shadow-inner">
              {currentPin || '------'}
            </span>

            <button
              onClick={copyPin}
              title="Copy PIN"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={onRefreshPin}
              title="Generate new PIN"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
