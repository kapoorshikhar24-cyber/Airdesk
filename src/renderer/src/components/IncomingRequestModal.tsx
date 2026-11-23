import React from 'react';
import { Radio, Cast, Check, X, ShieldAlert } from 'lucide-react';
import { DeviceInfo, SessionMode } from '@shared/protocol';

interface IncomingRequestModalProps {
  request: {
    sessionId: string;
    senderDevice: DeviceInfo;
    requestedMode: SessionMode;
  };
  onApprove: (sessionId: string) => void;
  onReject: (sessionId: string) => void;
}

export const IncomingRequestModal: React.FC<IncomingRequestModalProps> = ({
  request,
  onApprove,
  onReject,
}) => {
  const { sessionId, senderDevice, requestedMode } = request;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(2, 6, 23, 0.85)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
      className="p-4 animate-in fade-in duration-200"
    >
      <div className="w-full max-w-md p-7 rounded-2xl glass-panel bg-slate-900 border border-cyan-500/40 shadow-2xl relative">
        <div className="flex items-center space-x-3.5 mb-5">
          <div className="w-12 h-12 rounded-2xl bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400 shadow-md glow-cyan">
            {requestedMode === 'remote_desktop' ? (
              <Radio className="w-6 h-6 text-cyan-400" />
            ) : (
              <Cast className="w-6 h-6 text-purple-400" />
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Incoming Connection Request</h3>
            <p className="text-xs text-slate-400">
              A device is requesting to connect to your screen.
            </p>
          </div>
        </div>

        {/* Device Details Box */}
        <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/80 mb-5 space-y-2.5">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400">Requesting Device:</span>
            <span className="font-semibold text-white">{senderDevice.name}</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400">IP Address:</span>
            <span className="font-mono text-cyan-300">{senderDevice.ip}</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400">Operating System:</span>
            <span className="capitalize text-slate-200">{senderDevice.os}</span>
          </div>
          <div className="flex justify-between items-center text-xs pt-2 border-t border-slate-700/80">
            <span className="text-slate-400">Requested Mode:</span>
            <span className="font-semibold text-purple-300">
              {requestedMode === 'remote_desktop' ? 'Remote Desktop Control' : 'Wireless Extended Display'}
            </span>
          </div>
        </div>

        {/* Security Alert */}
        <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/40 text-[11px] text-amber-300 flex items-start space-x-2.5 mb-6">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Only approve requests from devices you recognize and trust. You can disconnect at any time.
          </span>
        </div>

        {/* Actions */}
        <div className="flex space-x-3">
          <button
            onClick={() => onReject(sessionId)}
            className="btn-secondary flex-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Decline</span>
          </button>

          <button
            onClick={() => onApprove(sessionId)}
            className="btn-primary flex-1 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Approve Connection</span>
          </button>
        </div>
      </div>
    </div>
  );
};
