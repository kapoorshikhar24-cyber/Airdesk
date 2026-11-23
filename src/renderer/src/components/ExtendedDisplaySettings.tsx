import React, { useState } from 'react';
import { Monitor, Move, LayoutGrid, Check, Settings2, Sliders } from 'lucide-react';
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
    <div className="p-6 rounded-2xl glass-card space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-purple-400" />
            <span>Wireless Extended Display Configuration</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Arrange where the virtual wireless monitor is located relative to your main PC screen.
          </p>
        </div>
      </div>

      {/* Visual Monitor Layout Canvas */}
      <div className="p-6 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-center min-h-[220px]">
        <div className={`relative flex items-center justify-center gap-4 ${
          currentArrangement === 'top' ? 'flex-col-reverse' :
          currentArrangement === 'bottom' ? 'flex-col' :
          currentArrangement === 'left' ? 'flex-row-reverse' : 'flex-row'
        }`}>
          {/* Main Monitor */}
          <div className="w-48 h-32 rounded-xl bg-slate-800 border-2 border-cyan-500/60 flex flex-col items-center justify-center shadow-lg relative glow-cyan">
            <Monitor className="w-8 h-8 text-cyan-400 mb-1" />
            <span className="text-xs font-bold text-white">Display 1</span>
            <span className="text-[10px] text-slate-400">Primary (Host PC)</span>
            <span className="absolute bottom-1 right-2 text-[9px] text-cyan-300 font-mono">1920x1080</span>
          </div>

          {/* Virtual Extended Monitor */}
          <div className="w-44 h-28 rounded-xl bg-slate-800/80 border-2 border-dashed border-purple-500 flex flex-col items-center justify-center shadow-lg relative">
            <Monitor className="w-7 h-7 text-purple-400 mb-1" />
            <span className="text-xs font-bold text-white">Display 2</span>
            <span className="text-[10px] text-purple-300 font-medium">Virtual Extended</span>
            <span className="absolute bottom-1 right-2 text-[9px] text-purple-300 font-mono">
              {selectedPreset}
            </span>
          </div>
        </div>
      </div>

      {/* Arrangement Selector */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-300">Monitor Position (Extend To):</label>
        <div className="grid grid-cols-4 gap-2.5">
          {(['left', 'right', 'top', 'bottom'] as const).map((pos) => (
            <button
              key={pos}
              onClick={() => handleArrangementChange(pos)}
              className={`py-2 px-3 rounded-xl border text-xs font-semibold capitalize transition ${
                currentArrangement === pos
                  ? 'bg-purple-950/70 border-purple-500 text-purple-300 shadow-md'
                  : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {pos}
            </button>
          ))}
        </div>
      </div>

      {/* Resolution Presets */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-300">Virtual Display Resolution:</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {DISPLAY_PRESETS.map((preset) => {
            const isSelected = selectedPreset === `${preset.width}x${preset.height}`;
            return (
              <button
                key={preset.name}
                onClick={() => handlePresetChange(preset)}
                className={`p-3 rounded-xl border text-left transition flex items-center justify-between ${
                  isSelected
                    ? 'bg-purple-950/70 border-purple-500 text-white shadow-md'
                    : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-slate-200">{preset.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{preset.width} x {preset.height} @ {preset.fps}Hz</div>
                </div>
                {isSelected && <Check className="w-4 h-4 text-purple-400" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
