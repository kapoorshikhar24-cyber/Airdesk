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
    <div className="flex flex-col gap-8">
      {/* Tab Header */}
      <div className="pb-4 border-b border-slate-800/80 flex flex-col gap-1">
        <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
          <LayoutGrid className="w-6 h-6 text-purple-400" />
          <span>Wireless Extended Display Configuration</span>
        </h2>
        <p className="text-xs text-slate-400">
          Configure the virtual monitor resolution and arrange its position relative to your primary PC monitor.
        </p>
      </div>

      {/* Visual Multi-Monitor Arrangement Canvas */}
      <div className="airdesk-card p-10 flex flex-col items-center justify-center min-h-[300px] bg-slate-900/60 relative overflow-hidden">
        <div className="absolute top-4 left-6 text-xs font-bold text-slate-400 uppercase tracking-wider">
          Interactive Desktop Layout Preview
        </div>

        <div
          className={`relative flex items-center justify-center gap-8 ${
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
          <div className="w-56 h-36 rounded-2xl bg-slate-800/90 border-2 border-cyan-500 flex flex-col items-center justify-center shadow-2xl relative glow-cyan">
            <div className="w-9 h-9 rounded-xl bg-cyan-950 flex items-center justify-center text-cyan-400 mb-2">
              <Monitor className="w-5 h-5" />
            </div>
            <span className="text-sm font-bold text-white">Display 1</span>
            <span className="text-xs text-cyan-300 font-medium">Primary (This PC)</span>
            <span className="absolute bottom-2.5 right-3 text-[10px] text-slate-400 font-mono">1920×1080</span>
          </div>

          {/* Virtual Extended Monitor */}
          <div className="w-52 h-32 rounded-2xl bg-purple-950/40 border-2 border-dashed border-purple-400 flex flex-col items-center justify-center shadow-2xl relative glow-purple">
            <div className="w-9 h-9 rounded-xl bg-purple-900/80 flex items-center justify-center text-purple-300 mb-2">
              <Monitor className="w-5 h-5" />
            </div>
            <span className="text-sm font-bold text-white">Display 2</span>
            <span className="text-xs text-purple-300 font-bold">Wireless Virtual Monitor</span>
            <span className="absolute bottom-2.5 right-3 text-[10px] text-purple-300 font-mono font-bold">
              {selectedPreset}
            </span>
          </div>
        </div>
      </div>

      {/* Arrangement Selector */}
      <div className="airdesk-card p-7 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-bold text-slate-200">Screen Position Arrangement</h3>
          <p className="text-xs text-slate-400">
            Choose which edge your mouse and application windows will cross over to the secondary screen.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(['left', 'right', 'top', 'bottom'] as const).map((pos) => (
            <button
              key={pos}
              onClick={() => handleArrangementChange(pos)}
              className={`py-3.5 px-4 rounded-xl border text-xs font-bold capitalize transition-all cursor-pointer flex items-center justify-center gap-2 ${
                currentArrangement === pos
                  ? 'bg-purple-600/30 border-purple-500 text-purple-200 shadow-md glow-purple'
                  : 'bg-slate-800/60 border-slate-700/80 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Extend to {pos}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Resolution Presets */}
      <div className="airdesk-card p-7 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-bold text-slate-200">Resolution & Aspect Ratio Presets</h3>
          <p className="text-xs text-slate-400">
            Select the resolution tailored to your secondary laptop, iPad, or external monitor.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {DISPLAY_PRESETS.map((preset) => {
            const isSelected = selectedPreset === `${preset.width}x${preset.height}`;
            return (
              <button
                key={preset.name}
                onClick={() => handlePresetChange(preset)}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                  isSelected
                    ? 'bg-purple-950/80 border-purple-500 text-white shadow-md glow-purple'
                    : 'bg-slate-800/60 border-slate-700/70 text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <div className="flex flex-col gap-0.5">
                  <div className="text-xs font-bold text-slate-100">{preset.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono">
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
