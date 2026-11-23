import React, { useState } from 'react';
import { Shield, X, ArrowRight, Lock } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="w-full max-w-sm p-6 rounded-2xl glass-panel bg-slate-900 border border-slate-700 shadow-2xl relative">
        <button
          onClick={onCancel}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-12 h-12 rounded-xl bg-cyan-950/80 border border-cyan-800/60 flex items-center justify-center text-cyan-400 mx-auto mb-4 shadow-lg glow-cyan">
          <Lock className="w-6 h-6" />
        </div>

        <div className="text-center mb-6">
          <h3 className="text-lg font-bold text-white">Enter Security PIN</h3>
          <p className="text-xs text-slate-400 mt-1">
            Connecting to <span className="font-semibold text-slate-200">{targetDevice.name}</span> for{' '}
            <span className="text-cyan-400 font-medium">
              {mode === 'remote_desktop' ? 'Remote Desktop Control' : 'Wireless Extended Display'}
            </span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Enter the 6-digit PIN displayed in the host's AirDesk top header.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="text"
              maxLength={6}
              placeholder="••••••"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              className="w-full text-center font-mono text-2xl tracking-[0.5em] py-3 bg-slate-800/80 border border-slate-700 rounded-xl text-cyan-300 focus:outline-none focus:border-cyan-500 shadow-inner"
              autoFocus
              required
            />
          </div>

          <div className="flex space-x-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-400 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pin.length !== 6}
              className={`flex-1 flex items-center justify-center space-x-1.5 py-2.5 rounded-xl text-xs font-semibold shadow transition ${
                pin.length === 6
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white glow-cyan'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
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
