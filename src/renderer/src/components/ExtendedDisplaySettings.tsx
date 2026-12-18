import React, { useState } from 'react';
import { Monitor, LayoutGrid, Check, Info, Power, ShieldCheck, RefreshCw } from 'lucide-react';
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
  const [isVirtualPlugged, setIsVirtualPlugged] = useState(true);
  const [pluggingStatus, setPluggingStatus] = useState<string>('');

  const handlePresetChange = (preset: typeof DISPLAY_PRESETS[number]) => {
    setSelectedPreset(`${preset.width}x${preset.height}`);
    onUpdateConfig(preset.width, preset.height, currentArrangement);
  };

  const handleArrangementChange = (arr: 'left' | 'right' | 'top' | 'bottom') => {
    setCurrentArrangement(arr);
    const [w, h] = selectedPreset.split('x').map(Number);
    onUpdateConfig(w, h, arr);
  };

  const toggleVirtualDisplay = async () => {
    const airdeskApi = (window as any).airdeskApi;
    if (!airdeskApi) return;

    if (isVirtualPlugged) {
      setPluggingStatus('Unplugging virtual display...');
      await airdeskApi.unplugVirtualDisplay();
      setIsVirtualPlugged(false);
      setPluggingStatus('Virtual display disconnected.');
    } else {
      const [w, h] = selectedPreset.split('x').map(Number);
      setPluggingStatus('Plugging virtual display into Windows DWM...');
      await airdeskApi.plugVirtualDisplay(w, h, 60);
      setIsVirtualPlugged(true);
      setPluggingStatus('Display 2 active.');
    }
    setTimeout(() => setPluggingStatus(''), 3000);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Tab Header & Quick Status */}
      <div className="pb-4 border-b border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <LayoutGrid className="w-6 h-6 text-purple-400" />
            <span>Wireless Extended Display (Display 2)</span>
          </h2>
          <p className="text-xs text-slate-400">
            Configure virtual monitor resolution and positioning relative to your primary PC monitor.
          </p>
        </div>

        {/* Plug/Unplug Virtual Monitor Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {pluggingStatus && (
            <span className="text-xs text-cyan-300 font-medium animate-pulse">{pluggingStatus}</span>
          )}
          <button
            onClick={toggleVirtualDisplay}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition shadow-md cursor-pointer ${
              isVirtualPlugged
                ? 'bg-purple-600 hover:bg-purple-500 text-white glow-purple'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{isVirtualPlugged ? 'Display 2 Active' : 'Plug In Display 2'}</span>
          </button>
        </div>
      </div>

      {/* Multi-Monitor & Duplication Guide */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900/90 via-purple-950/20 to-slate-900/90 border border-slate-700/80 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs uppercase tracking-wide">
          <Info className="w-4 h-4 text-cyan-400" />
          <span>Multi-Monitor & Duplication Essentials:</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-300">
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-col gap-1.5">
            <span className="font-bold text-white flex items-center gap-1.5">
              <span>🚀 1-Click Window Jump</span>
            </span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Click any active window on your PC, then press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono font-bold">Win + Shift + →</kbd> to immediately teleport it to your phone!
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-col gap-1.5">
            <span className="font-bold text-white flex items-center gap-1.5">
              <span>🖱️ Dragging Over the Edge</span>
            </span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Drag windows by their top title bar in the upper half of your screen all the way past the right edge onto your phone.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-col gap-1.5">
            <span className="font-bold text-white flex items-center gap-1.5">
              <span>🖥️ Mirror PC (Duplication)</span>
            </span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Want your phone to show your PC screen instead of a blank 2nd monitor? Click <strong>Mirror PC</strong> in the top bar or tap <strong>Switch</strong> on mobile!
            </p>
          </div>
        </div>
      </div>

      {/* Visual Multi-Monitor Arrangement Canvas */}
      <div className="airdesk-card p-8 sm:p-10 flex flex-col items-center justify-center min-h-[280px] bg-slate-900/60 relative overflow-hidden">
        <div className="absolute top-4 left-6 text-xs font-bold text-slate-400 uppercase tracking-wider">
          Interactive Desktop Layout Preview
        </div>

        <div
          className={`relative flex items-center justify-center gap-6 sm:gap-8 ${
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
          <div className="w-48 sm:w-56 h-32 sm:h-36 rounded-2xl bg-slate-800/90 border-2 border-cyan-500 flex flex-col items-center justify-center shadow-2xl relative glow-cyan">
            <div className="w-8 h-8 rounded-xl bg-cyan-950 flex items-center justify-center text-cyan-400 mb-2">
              <Monitor className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-white">Display 1</span>
            <span className="text-xs text-cyan-300 font-medium">Primary (This PC)</span>
            <span className="absolute bottom-2.5 right-3 text-[10px] text-slate-400 font-mono">1920×1080</span>
          </div>

          {/* Virtual Extended Monitor */}
          <div
            className={`w-44 sm:w-52 h-28 sm:h-32 rounded-2xl border-2 flex flex-col items-center justify-center shadow-2xl relative transition-all ${
              isVirtualPlugged
                ? 'bg-purple-950/50 border-purple-400 glow-purple'
                : 'bg-slate-900/40 border-dashed border-slate-700 opacity-60'
            }`}
          >
            <div className="w-8 h-8 rounded-xl bg-purple-900/80 flex items-center justify-center text-purple-300 mb-2">
              <Monitor className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-white">Display 2</span>
            <span className="text-xs text-purple-300 font-bold">
              {isVirtualPlugged ? 'Wireless Extended' : 'Virtual Monitor Unplugged'}
            </span>
            <span className="absolute bottom-2.5 right-3 text-[10px] text-purple-300 font-mono font-bold">
              {selectedPreset}
            </span>
          </div>
        </div>
      </div>

      {/* Arrangement Selector */}
      <div className="airdesk-card p-6 flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-bold text-slate-200">Screen Position Arrangement</h3>
          <p className="text-xs text-slate-400">
            Choose which edge your mouse and application windows will cross over to the smartphone screen.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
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
              <LayoutGrid className="w-4 h-4" />
              <span>Extend to {pos}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Resolution Presets */}
      <div className="airdesk-card p-6 flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-bold text-slate-200">Resolution & Aspect Ratio Presets</h3>
          <p className="text-xs text-slate-400">
            Select the resolution tailored to your smartphone, tablet, or external monitor.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          {DISPLAY_PRESETS.map((preset) => {
            const isSelected = selectedPreset === `${preset.width}x${preset.height}`;
            return (
              <button
                key={preset.name}
                onClick={() => handlePresetChange(preset)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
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
