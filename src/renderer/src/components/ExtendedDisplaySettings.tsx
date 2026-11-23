import React, { useState } from 'react';
import { Monitor, LayoutGrid, Check, Info } from 'lucide-react';
import { DISPLAY_PRESETS } from '@shared/constants';

interface ExtendedDisplaySettingsProps {
  currentWidth: number;
  currentHeight: number;
  arrangement: 'left' | 'right' | 'top' | 'bottom';
  onUpdateConfig: (width: number, height: number, arrangement: 'left' | 'right' | 'top' | 'bottom') => void;
}

export const ExtendedDisplaySettings: React.FC<ExtendedDisplaySettingsProps> = ({
  currentWidth,
  currentHeight,
  arrangement,
  onUpdateConfig,
}) => {
  const [selectedPreset, setSelectedPreset] = useState(`${currentWidth}x${currentHeight}`);
  const [currentArrangement, setCurrentArrangement] = useState(arrangement);

  const handlePresetChange = (preset: typeof DISPLAY_PRESETS[number]) => {
    setSelectedPreset(`${preset.width}x${preset.height}`);
    onUpdateConfig(preset.width, preset.height, currentArrangement);
  };

  const handleArrangementChange = (arr: 'left' | 'right' | 'top' | 'bottom') => {
    setCurrentArrangement(arr);
    const [w, h] = selectedPreset.split('x').map(Number);
    onUpdateConfig(w, h, arr);
  };

  return (
    <div className="space-y-6">
      <div className="pb-2 border-b border-slate-800/60">
        <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2.5">
          <LayoutGrid className="w-5 h-5 text-purple-400" />
          <span>Wireless Extended Display Configuration</span>
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Configure virtual monitor resolution and arrange its position relative to your main PC desktop.
        </p>
      </div>

      {/* Visual Monitor Canvas */}
      <div className="glass-card p-8 flex flex-col items-center justify-center min-h-[260px] bg-slate-900/60">
        <div
          className={`relative flex items-center justify-center gap-6 ${
            currentArrangement === 'top'
              ? 'flex-col-reverse'
              : currentArrangement === 'bottom'
              ? 'flex-col'
              : currentArrangement === 'left'
              ? 'flex-row-reverse'
              : 'flex-row'
          }`}
        >
          {/* Main Primary Monitor */}
          <div className="w-52 h-34 rounded-2xl bg-slate-800/90 border-2 border-cyan-500 flex flex-col items-center justify-center shadow-2xl relative glow-cyan">
            <div className="w-8 h-8 rounded-lg bg-cyan-950 flex items-center justify-center text-cyan-400 mb-1.5">
              <Monitor className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-white">Display 1</span>
            <span className="text-[10px] text-cyan-300 font-medium">Primary (This PC)</span>
            <span className="absolute bottom-2 right-2 text-[9px] text-slate-400 font-mono">1920x1080</span>
          </div>

          {/* Virtual Extended Monitor */}
          <div className="w-48 h-30 rounded-2xl bg-purple-950/40 border-2 border-dashed border-purple-400 flex flex-col items-center justify-center shadow-2xl relative glow-purple">
            <div className="w-8 h-8 rounded-lg bg-purple-900/70 flex items-center justify-center text-purple-300 mb-1.5">
              <Monitor className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-white">Display 2</span>
            <span className="text-[10px] text-purple-300 font-semibold">Wireless Virtual Display</span>
            <span className="absolute bottom-2 right-2 text-[9px] text-purple-300 font-mono font-bold">
              {selectedPreset}
            </span>
          </div>
        </div>
      </div>

      {/* Arrangement Selector */}
      <div className="glass-card p-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-200">Screen Position Arrangement</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Choose which side your mouse cursor and windows will traverse to reach the extended screen.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(['left', 'right', 'top', 'bottom'] as const).map((pos) => (
            <button
              key={pos}
              onClick={() => handleArrangementChange(pos)}
              className={`py-3 px-4 rounded-xl border text-xs font-bold capitalize transition-all cursor-pointer flex items-center justify-center gap-2 ${
                currentArrangement === pos
                  ? 'bg-purple-600/30 border-purple-500 text-purple-200 shadow-md glow-purple'
                  : 'bg-slate-800/60 border-slate-700/80 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Extend to {pos}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Resolution Presets */}
      <div className="glass-card p-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-200">Resolution & Aspect Ratio Presets</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Select optimal resolution tailored to your secondary monitor, tablet, or laptop.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {DISPLAY_PRESETS.map((preset) => {
            const isSelected = selectedPreset === `${preset.width}x${preset.height}`;
            return (
              <button
                key={preset.name}
                onClick={() => handlePresetChange(preset)}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                  isSelected
                    ? 'bg-purple-950/70 border-purple-500 text-white shadow-md glow-purple'
                    : 'bg-slate-800/60 border-slate-700/70 text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-slate-100">{preset.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    {preset.width} × {preset.height} @ {preset.fps}Hz
                  </div>
                </div>
                {isSelected && <Check className="w-4 h-4 text-purple-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
