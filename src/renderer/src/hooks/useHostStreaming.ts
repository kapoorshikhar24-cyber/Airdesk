import { useEffect, useRef, useState, useCallback } from 'react';
import { DEFAULT_RTC_CONFIG } from '@shared/constants';
import { DeviceInfo, SessionMode, SignalingMessage } from '@shared/protocol';

interface ActiveHostSession {
  sessionId: string;
  targetDevice: DeviceInfo;
  mode: SessionMode;
  isHost: boolean;
}

export function useHostStreaming(
  activeSession: ActiveHostSession | null,
  localDevice: DeviceInfo | null,
  selectedSourceIndex: number = 0 // 0: Screen 1 (Duplicate/Mirror), 1: Screen 2 (Extended)
) {
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [availableSources, setAvailableSources] = useState<Array<{ id: string; name: string }>>([]);
  const [activeSourceIndex, setActiveSourceIndex] = useState<number>(selectedSourceIndex);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const currentSourceIdRef = useRef<string | null>(null);
  const activeSourceIndexRef = useRef<number>(selectedSourceIndex);
  const activeDisplayBoundsRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const captureDesktopStream = async (sourceId: string): Promise<MediaStream> => {
    return await (navigator.mediaDevices as any).getUserMedia({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: sourceId,
          minWidth: 640,
          maxWidth: 1920,
          minHeight: 480,
          maxHeight: 1080,
          maxFrameRate: 60,
        },
      },
    });
  };

  const updateDisplayBounds = useCallback(async (sourceIndex: number) => {
    const airdeskApi = (window as any).airdeskApi;
    if (!airdeskApi) return;
    try {
      const displays = await airdeskApi.getDisplays();
      if (!displays || displays.length === 0) return;
      const targetDisp = sourceIndex === 0
        ? (displays.find((d: any) => d.isPrimary) || displays[0])
        : (displays.find((d: any) => !d.isPrimary) || displays[1] || displays[0]);

      activeDisplayBoundsRef.current = {
        x: targetDisp.x || 0,
        y: targetDisp.y || 0,
        width: targetDisp.width || 1366,
        height: targetDisp.height || 768,
      };
      console.log(`[AirDesk HostStream] Active display bounds set for index ${sourceIndex}:`, activeDisplayBoundsRef.current);
    } catch (e) {
      console.warn('[AirDesk HostStream] Could not get display bounds:', e);
    }
  }, []);

  const teleportWindow = useCallback((direction: 'left' | 'right' = 'right') => {
    const airdeskApi = (window as any).airdeskApi;
    if (airdeskApi) {
      airdeskApi.sendInputEvent({
        type: direction === 'left' ? 'teleport_window_left' : 'teleport_window_right',
        direction,
      });
    }
  }, []);

  const resolveTargetSource = async (airdeskApi: any, requestedIndex: number) => {
    let sources = await airdeskApi.getScreenSources();
    if (!sources || sources.length === 0) return { sources: [], targetIndex: 0, chosenSource: null };

    // If user wants Extended Display (1) but Windows is currently in Single/Duplicate mode, switch Windows to /extend
    if (requestedIndex === 1 && sources.length < 2 && airdeskApi.setWindowsDisplayMode) {
      await airdeskApi.setWindowsDisplayMode('extend');
      sources = await airdeskApi.getScreenSources();
    }

    const primarySource = sources.find((s: any) => s.isPrimary) || sources[0];
    const extendedSource = sources.find((s: any) => !s.isPrimary) || sources[1];

    if (requestedIndex === 1 && extendedSource) {
      return { sources, targetIndex: 1, chosenSource: extendedSource };
    }
    return { sources, targetIndex: 0, chosenSource: primarySource };
  };

  // Switch screen track dynamically without dropping connection
  const switchScreenSource = useCallback(
    async (sourceIndex: number) => {
      const airdeskApi = (window as any).airdeskApi;
      if (!airdeskApi || !pcRef.current) return;

      try {
        const { targetIndex, chosenSource: newSource } = await resolveTargetSource(airdeskApi, sourceIndex);
        if (!newSource) return;

        await updateDisplayBounds(targetIndex);

        if (newSource.id === currentSourceIdRef.current && localStreamRef.current) {
          activeSourceIndexRef.current = targetIndex;
          setActiveSourceIndex(targetIndex);
          airdeskApi.setActiveDisplaySource?.(targetIndex);
          return; // Already streaming this source
        }

        console.log(`[AirDesk HostStream] Switching screen stream to [${targetIndex}]: ${newSource.name}`);

        const newStream = await captureDesktopStream(newSource.id);

        const newVideoTrack = newStream.getVideoTracks()[0];
        const senders = pcRef.current.getSenders();
        const videoSender = senders.find((s) => s.track && s.track.kind === 'video');

        if (!videoSender || !newVideoTrack) {
          newStream.getTracks().forEach((t: MediaStreamTrack) => t.stop());
          return;
        }

        await videoSender.replaceTrack(newVideoTrack);
        console.log('[AirDesk HostStream] WebRTC video sender track replaced seamlessly');

        // Stop previous track
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((t: MediaStreamTrack) => t.stop());
        }

        localStreamRef.current = newStream;
        currentSourceIdRef.current = newSource.id;
        activeSourceIndexRef.current = targetIndex;
        setActiveSourceIndex(targetIndex);
        airdeskApi.setActiveDisplaySource?.(targetIndex);
      } catch (err: any) {
        console.error('[AirDesk HostStream] Failed to switch screen source:', err);
      }
    },
    [updateDisplayBounds]
  );

  useEffect(() => {
    // Only run if we are the host of an active streaming session
    if (!activeSession || !activeSession.isHost) {
      cleanup();
      return;
    }

    let isCancelled = false;
    const airdeskApi = (window as any).airdeskApi;
    if (!airdeskApi) return;

    async function startBroadcasting() {
      try {
        console.log('[AirDesk HostStream] Starting host stream for session:', activeSession!.sessionId);
        setStreamError(null);

        // 1. Enumerate screen sources & match requested mode
        const initialRequested =
          activeSession!.mode === 'extended_display' ? 1 : activeSourceIndexRef.current;
        const { sources, targetIndex, chosenSource } = await resolveTargetSource(airdeskApi, initialRequested);
        if (!chosenSource) {
          throw new Error('No desktop capture sources available');
        }

        setAvailableSources(sources);
        console.log('[AirDesk HostStream] Available sources:', sources);

        currentSourceIdRef.current = chosenSource.id;
        activeSourceIndexRef.current = targetIndex;
        setActiveSourceIndex(targetIndex);
        airdeskApi.setActiveDisplaySource?.(targetIndex);

        await updateDisplayBounds(targetIndex);

        console.log(`[AirDesk HostStream] Streaming source [${targetIndex}]: ${chosenSource.name}`);

        if (isCancelled) return;

        // 2. Capture desktop stream via getUserMedia
        const stream = await captureDesktopStream(chosenSource.id);

        if (isCancelled) {
          stream.getTracks().forEach((t: MediaStreamTrack) => t.stop());
          return;
        }

        localStreamRef.current = stream;

        // 3. Setup RTCPeerConnection
        const pc = new RTCPeerConnection(DEFAULT_RTC_CONFIG);
        pcRef.current = pc;

        // 4. Add tracks to PeerConnection
        stream.getTracks().forEach((track: MediaStreamTrack) => {
          pc.addTrack(track, stream);
        });

        // 5. Setup DataChannel for input and control events
        const dc = pc.createDataChannel('airdesk-input', {
          ordered: false,
          maxRetransmits: 0,
        });
        dataChannelRef.current = dc;

        const handleDataChannelMessage = (data: string) => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.type === 'switch_screen') {
              const nextIndex = typeof parsed.sourceIndex === 'number'
                ? parsed.sourceIndex
                : (activeSourceIndexRef.current === 0 ? 1 : 0);
              console.log('[AirDesk HostStream] Client requested switch to screen index:', nextIndex);
              switchScreenSource(nextIndex);
              return;
            }

            if (parsed.type === 'teleport_window' || parsed.type === 'teleport_window_right') {
              teleportWindow('right');
              return;
            }

            if (parsed.type === 'teleport_window_left') {
              teleportWindow('left');
              return;
            }

            // Stamp multi-monitor display bounds for normalized pointer events
            if (parsed.normalized && activeDisplayBoundsRef.current) {
              parsed.originX = activeDisplayBoundsRef.current.x;
              parsed.originY = activeDisplayBoundsRef.current.y;
              parsed.displayWidth = activeDisplayBoundsRef.current.width;
              parsed.displayHeight = activeDisplayBoundsRef.current.height;
            }

            airdeskApi.sendInputEvent(parsed);
          } catch (e) {
            console.error('[AirDesk HostStream] Error handling channel event:', e);
          }
        };

        dc.onmessage = (event) => {
          handleDataChannelMessage(event.data);
        };

        pc.ondatachannel = (event) => {
          const remoteDc = event.channel;
          remoteDc.onmessage = (e) => {
            handleDataChannelMessage(e.data);
          };
        };

        // 6. Handle ICE candidates
        pc.onicecandidate = (event) => {
          if (event.candidate && activeSession) {
            airdeskApi.sendSignalingMessage(activeSession.sessionId, {
              type: 'ice_candidate',
              sessionId: activeSession.sessionId,
              fromDeviceId: localDevice?.id || 'host',
              toDeviceId: activeSession.targetDevice?.id || 'client',
              candidate: event.candidate.toJSON ? event.candidate.toJSON() : {
                candidate: event.candidate.candidate,
                sdpMid: event.candidate.sdpMid,
                sdpMLineIndex: event.candidate.sdpMLineIndex,
              },
              timestamp: Date.now(),
            });
          }
        };

        pc.onconnectionstatechange = () => {
          console.log('[AirDesk HostStream] Connection state changed:', pc.connectionState);
          if (pc.connectionState === 'connected') {
            setIsStreaming(true);
          } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
            setIsStreaming(false);
          }
        };

        // 7. Create and send WebRTC offer
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        await airdeskApi.sendSignalingMessage(activeSession!.sessionId, {
          type: 'offer',
          sessionId: activeSession!.sessionId,
          fromDeviceId: localDevice?.id || 'host',
          toDeviceId: activeSession!.targetDevice?.id || 'client',
          mode: activeSession!.mode,
          sdp: { type: offer.type, sdp: offer.sdp },
          timestamp: Date.now(),
        });
      } catch (err: any) {
        console.error('[AirDesk HostStream] Error starting host stream:', err);
        setStreamError(err.message || 'Stream initiation failed');
        setIsStreaming(false);
      }
    }

    const unsubSignaling = airdeskApi.onSignalingMessage(async (msg: SignalingMessage) => {
      if (msg.sessionId !== activeSession.sessionId) return;

      try {
        if (msg.type === 'answer' && pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          for (const candidate of pendingIceCandidatesRef.current) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
          }
          pendingIceCandidatesRef.current = [];
          setIsStreaming(true);
        } else if (msg.type === 'ice_candidate' && pcRef.current && (msg as any).candidate) {
          if (pcRef.current.remoteDescription) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate((msg as any).candidate));
          } else {
            pendingIceCandidatesRef.current.push((msg as any).candidate);
          }
        }
      } catch (e) {
        console.error('[AirDesk HostStream] Error handling signaling message:', e);
      }
    });

    startBroadcasting();

    return () => {
      isCancelled = true;
      unsubSignaling();
      cleanup();
    };
  }, [activeSession?.sessionId, activeSession?.isHost, localDevice?.id]);

  function cleanup() {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (dataChannelRef.current) {
      dataChannelRef.current.close();
      dataChannelRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    currentSourceIdRef.current = null;
    pendingIceCandidatesRef.current = [];
    setIsStreaming(false);
  }

  return {
    isStreaming,
    streamError,
    availableSources,
    activeSourceIndex,
    switchScreenSource,
    teleportWindow,
  };
}
