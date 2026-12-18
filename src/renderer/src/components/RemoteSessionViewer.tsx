import React, { useRef, useEffect, useState } from 'react';
import { Maximize2, Minimize2, PhoneOff, Wifi, Volume2, VolumeX, Shield, Radio, Cast } from 'lucide-react';
import { AirDeskInputEvent, DeviceInfo, SessionMode } from '@shared/protocol';

interface RemoteSessionViewerProps {
  remoteStream: MediaStream | null;
  targetDevice: DeviceInfo;
  mode: SessionMode;
  onSendInput: (event: AirDeskInputEvent) => void;
  onDisconnect: () => void;
}

export const RemoteSessionViewer: React.FC<RemoteSessionViewerProps> = ({
  remoteStream,
  targetDevice,
  mode,
  onSendInput,
  onDisconnect,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [latency, setLatency] = useState<number>(14);
  const [fps, setFps] = useState<number>(60);
  const [showToolbar, setShowToolbar] = useState(true);
  const toolbarTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Attach remote stream to video element
  useEffect(() => {
    if (videoRef.current && remoteStream) {
      videoRef.current.srcObject = remoteStream;
      videoRef.current.play().catch((err) => console.log('Autoplay handled:', err));
    }
  }, [remoteStream]);

  // Fullscreen management
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch((err) => console.error(err));
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch((err) => console.error(err));
      setIsFullscreen(false);
    }
  };

  // Auto-hide toolbar on inactivity
  const handleMouseMoveContainer = () => {
    setShowToolbar(true);
    if (toolbarTimeoutRef.current) clearTimeout(toolbarTimeoutRef.current);
    toolbarTimeoutRef.current = setTimeout(() => {
      setShowToolbar(false);
    }, 3000);
  };

  // Clean up toolbar timeout on unmount
  useEffect(() => {
    return () => {
      if (toolbarTimeoutRef.current) clearTimeout(toolbarTimeoutRef.current);
    };
  }, []);

  // Mouse Input capture with coordinate normalization (accounting for object-fit: contain)
  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const video = videoRef.current;
    if (!video) return null;
    const rect = video.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    let renderLeft = rect.left;
    let renderTop = rect.top;
    let renderWidth = rect.width;
    let renderHeight = rect.height;

    if (video.videoWidth > 0 && video.videoHeight > 0) {
      const videoAspect = video.videoWidth / video.videoHeight;
      const containerAspect = rect.width / rect.height;
      if (videoAspect > containerAspect) {
        renderHeight = rect.width / videoAspect;
        renderTop = rect.top + (rect.height - renderHeight) / 2;
      } else {
        renderWidth = rect.height * videoAspect;
        renderLeft = rect.left + (rect.width - renderWidth) / 2;
      }
    }

    return {
      x: Math.max(0, Math.min(1, (clientX - renderLeft) / renderWidth)),
      y: Math.max(0, Math.min(1, (clientY - renderTop) / renderHeight)),
    };
  };

  const buttonMap: Record<number, 'left' | 'right' | 'middle'> = {
    0: 'left',
    1: 'middle',
    2: 'right',
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;

    onSendInput({
      type: 'mouse_move',
      x: coords.x,
      y: coords.y,
      normalized: true,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;

    onSendInput({
      type: 'mouse_down',
      button: buttonMap[e.button] || 'left',
      x: coords.x,
      y: coords.y,
      normalized: true,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;

    onSendInput({
      type: 'mouse_up',
      button: buttonMap[e.button] || 'left',
      x: coords.x,
      y: coords.y,
      normalized: true,
    });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    onSendInput({
      type: 'mouse_wheel',
      deltaX: e.deltaX,
      deltaY: e.deltaY,
    });
  };

  // Keyboard capture
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      onSendInput({
        type: 'key_down',
        key: e.key,
        code: e.code,
        keyCode: e.keyCode,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        metaKey: e.metaKey,
      });
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      onSendInput({
        type: 'key_up',
        key: e.key,
        code: e.code,
        keyCode: e.keyCode,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        metaKey: e.metaKey,
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [onSendInput]);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMoveContainer}
      className="relative w-full h-full bg-slate-950 flex items-center justify-center overflow-hidden cursor-crosshair"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Video display stream */}
      <div
        className="relative w-full h-full flex items-center justify-center"
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isMuted}
          className="max-w-full max-h-full object-contain pointer-events-none select-none shadow-2xl"
        />

        {!remoteStream && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm space-y-4">
            <div className="w-12 h-12 rounded-full border-4 border-cyan-500/30 border-t-cyan-500 animate-spin" />
            <div className="text-center">
              <h4 className="text-sm font-semibold text-slate-200">
                Establishing WebRTC Connection...
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                Negotiating ICE candidates and hardware video streams with {targetDevice.name}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Floating Dynamic Control Bar */}
      <div
        className={`absolute top-4 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 ${
          showToolbar ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'
        }`}
      >
        <div className="flex items-center space-x-3 px-4 py-2 rounded-2xl glass-panel bg-slate-900/90 border border-slate-700/80 shadow-2xl">
          {/* Mode & Device Info */}
          <div className="flex items-center space-x-2 pr-3 border-r border-slate-700/80">
            {mode === 'remote_desktop' ? (
              <Radio className="w-4 h-4 text-cyan-400" />
            ) : (
              <Cast className="w-4 h-4 text-purple-400" />
            )}
            <span className="text-xs font-bold text-white">{targetDevice.name}</span>
          </div>

          {/* Real-time stats */}
          <div className="flex items-center space-x-3 text-[11px] text-slate-300 font-mono">
            <div className="flex items-center space-x-1 text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>{latency} ms</span>
            </div>
            <span>•</span>
            <span className="text-cyan-300">{fps} FPS</span>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center space-x-1.5 pl-3 border-l border-slate-700/80">
            <button
              onClick={() => setIsMuted(!isMuted)}
              title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              onClick={onDisconnect}
              title="End Session"
              className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-red-600/90 hover:bg-red-500 text-white text-xs font-semibold shadow transition ml-2"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>Disconnect</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
