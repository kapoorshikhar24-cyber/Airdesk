import React, { useState } from 'react';
import { X, ArrowRight, Lock } from 'lucide-react';
import { DeviceInfo, SessionMode } from '@shared/protocol';

interface PinModalProps {
  targetDevice: DeviceInfo;
  mode: SessionMode;
  onSubmitPin: (pin: string) => void;
  onCancel: () => void;
}

export const PinModal: React.FC<PinModalProps> = ({
  targetDevice,
  mode,
  onSubmitPin,
  onCancel,
}) => {
  const [pin, setPin] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim().length === 6) {
      onSubmitPin(pin.trim());
    }
  };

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
      className="p-4"
    >
      <div className="w-full max-w-sm p-7 rounded-2xl glass-panel bg-slate-900 border border-slate-700/80 shadow-2xl relative">
        <button
          onClick={onCancel}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-13 h-13 rounded-2xl bg-cyan-950/80 border border-cyan-800/70 flex items-center justify-center text-cyan-400 mx-auto mb-4 shadow-lg glow-cyan">
          <Lock className="w-6 h-6" />
        </div>

        <div className="text-center mb-6">
          <h3 className="text-lg font-bold text-white">Security PIN Verification</h3>
          <p className="text-xs text-slate-400 mt-1">
            Connecting to <span className="font-semibold text-slate-200">{targetDevice.name}</span>
          </p>
          <div className="inline-block mt-2 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-xs font-semibold text-cyan-400">
            {mode === 'remote_desktop' ? 'Remote Desktop Control' : 'Wireless Extended Display'}
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5">
            Enter the 6-digit PIN displayed on the host's AirDesk header.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <input
              type="text"
              maxLength={6}
              placeholder="••••••"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              className="w-full text-center font-mono text-3xl tracking-[0.4em] py-3.5 bg-slate-800/90 border border-slate-700 rounded-xl text-cyan-300 focus:outline-none focus:border-cyan-500 shadow-inner"
              autoFocus
              required
            />
          </div>

          <div className="flex space-x-3">
            <button
              type="button"
              onClick={onCancel}
              className="btn-secondary flex-1 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pin.length !== 6}
              className={`flex-1 ${
                pin.length === 6 ? 'btn-primary' : 'btn-secondary opacity-40 cursor-not-allowed'
              }`}
            >
              <span>Connect</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
