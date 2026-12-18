import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, QrCode, Wifi, Copy, Check, Globe, Shield, Smartphone } from 'lucide-react';
import { DeviceInfo } from '@shared/protocol';

interface QrCodeModalProps {
  localDevice: DeviceInfo | null;
  currentPin: string;
  hostIpOverride?: string;
  onClose: () => void;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({
  localDevice,
  currentPin,
  hostIpOverride,
  onClose,
}) => {
  const [svgContent, setSvgContent] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const hostIp = hostIpOverride || localDevice?.ip || '127.0.0.1';
  const hostPort = localDevice?.port || 42889;
  const connectUrl = `http://${hostIp}:${hostPort}/?pin=${currentPin}&auto=1`;

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    // Generate vector SVG QR code (zero canvas dependencies, 100% reliable)
    QRCode.toString(connectUrl, {
      type: 'svg',
      margin: 1,
      color: {
        dark: '#080c14',
        light: '#ffffff',
      },
    })
      .then((svg) => {
        setSvgContent(svg);
      })
      .catch((err) => {
        console.error('[AirDesk QR] Error generating SVG QR code:', err);
      });
  }, [connectUrl]);

  const copyUrl = () => {
    navigator.clipboard.writeText(connectUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(2, 6, 23, 0.88)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
      }}
      className="p-4 select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md p-7 md:p-8 rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl relative flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          title="Close (Esc)"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-1.5">
          <div className="w-10 h-10 rounded-2xl bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400 shadow-md">
            <QrCode className="w-5 h-5" />
          </div>
          <h3 className="text-xl font-bold text-white tracking-tight">Scan to Connect</h3>
        </div>

        <p className="text-xs text-slate-400 max-w-xs mb-5 leading-relaxed">
          Open your iPhone, iPad, or Android camera to start streaming your extended desktop wirelessly.
        </p>

        {/* QR Code Container */}
        <div className="p-3 bg-white rounded-2xl shadow-2xl border-4 border-cyan-400/60 mb-5 flex items-center justify-center glow-cyan">
          {svgContent ? (
            <div
              dangerouslySetInnerHTML={{ __html: svgContent }}
              className="w-56 h-56 [&>svg]:w-full [&>svg]:h-full"
            />
          ) : (
            <div className="w-56 h-56 flex items-center justify-center bg-slate-100 rounded-xl">
              <span className="text-xs text-slate-500 font-semibold animate-pulse">
                Generating QR code...
              </span>
            </div>
          )}
        </div>

        {/* Embedded PIN Notice */}
        <div className="flex items-center gap-2 mb-4 px-4 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-xs shadow-inner">
          <Shield className="w-4 h-4 text-cyan-400" />
          <span className="text-slate-400 font-medium">Auto-Approved PIN:</span>
          <span className="font-mono text-cyan-300 font-bold tracking-widest text-sm">{currentPin}</span>
          <span className="text-slate-600">•</span>
          <span className="text-emerald-400 font-semibold flex items-center gap-1">
            <Check className="w-3 h-3" />
            <span>Ready</span>
          </span>
        </div>

        {/* Direct URL Box */}
        <div className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-xs mb-4">
          <div className="flex items-center gap-2 overflow-hidden text-left">
            <Globe className="w-4 h-4 text-slate-500 shrink-0" />
            <span className="font-mono text-slate-300 truncate font-medium text-[11px]">{connectUrl}</span>
          </div>

          <button
            onClick={copyUrl}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold shrink-0 transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        {/* Wi-Fi Requirement Note */}
        <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-800/40 px-4 py-2 rounded-xl border border-slate-800">
          <Wifi className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>Both devices must be on the same local Wi-Fi network.</span>
        </div>
      </div>
    </div>
  );
};
