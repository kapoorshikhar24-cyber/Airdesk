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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md p-6 rounded-2xl glass-panel bg-slate-900 border border-cyan-500/30 shadow-2xl relative">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-12 h-12 rounded-xl bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400 shadow-md">
            {requestedMode === 'remote_desktop' ? (
              <Radio className="w-6 h-6 text-cyan-400" />
            ) : (
              <Cast className="w-6 h-6 text-purple-400" />
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Incoming Connection Request</h3>
            <p className="text-xs text-slate-400">
              A device is requesting to connect to your computer.
            </p>
          </div>
        </div>

        {/* Device Details Box */}
        <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/80 mb-5 space-y-2">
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
          <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-700">
            <span className="text-slate-400">Requested Mode:</span>
            <span className="font-semibold text-purple-300">
              {requestedMode === 'remote_desktop' ? 'Full Remote Control' : 'Wireless Extended Display'}
            </span>
          </div>
        </div>

        {/* Permission Notice */}
        <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-800/40 text-[11px] text-amber-300 flex items-start space-x-2 mb-5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Only approve requests from devices you recognize and trust. You can disconnect at any time.
          </span>
        </div>

        {/* Actions */}
        <div className="flex space-x-3">
          <button
            onClick={() => onReject(sessionId)}
            className="flex-1 flex items-center justify-center space-x-1.5 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition"
          >
            <X className="w-4 h-4" />
            <span>Decline</span>
          </button>

          <button
            onClick={() => onApprove(sessionId)}
            className="flex-1 flex items-center justify-center space-x-1.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold shadow-md glow-cyan transition"
          >
            <Check className="w-4 h-4" />
            <span>Approve Connection</span>
          </button>
        </div>
      </div>
    </div>
  );
};
