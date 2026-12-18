import { useState, useRef, useCallback, useEffect } from 'react';
import { DEFAULT_RTC_CONFIG } from '@shared/constants';
import { AirDeskInputEvent, DeviceInfo, SessionMode, SignalingMessage } from '@shared/protocol';

export function useWebRTC(localDevice: DeviceInfo | null) {
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [latencyMs, setLatencyMs] = useState<number>(0);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const signalingWsRef = useRef<WebSocket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  // Clean up WebRTC session
  const closeSession = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (dataChannelRef.current) {
      dataChannelRef.current.close();
      dataChannelRef.current = null;
    }
    if (signalingWsRef.current) {
      signalingWsRef.current.close();
      signalingWsRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    pendingIceCandidatesRef.current = [];
    setRemoteStream(null);
    setIsConnected(false);
  }, []);

  useEffect(() => {
    return () => {
      closeSession();
    };
  }, [closeSession]);

  // Connect to Remote Host as a Client/Receiver
  const connectToHost = useCallback(
    async (targetDevice: DeviceInfo, mode: SessionMode, pin: string) => {
      closeSession();

      const wsUrl = `ws://${targetDevice.ip}:${targetDevice.port || 42889}/ws`;
      const ws = new WebSocket(wsUrl);
      signalingWsRef.current = ws;

      const sessionId = 'sess_' + Date.now();

      ws.onopen = () => {
        // Send Pair Request with PIN
        const pairReq = {
          type: 'pair_request',
          sessionId,
          fromDeviceId: localDevice?.id || 'client_' + Date.now(),
          toDeviceId: targetDevice.id,
          timestamp: Date.now(),
          senderDevice: localDevice,
          requestedMode: mode,
          pinRequired: true,
          pinCode: pin,
        };
        ws.send(JSON.stringify(pairReq));
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'pair_response') {
            if (msg.approved) {
              // Initialize RTCPeerConnection as receiver
              initReceiverPeerConnection(ws, sessionId, targetDevice.id);
            } else {
              alert('Pairing declined: ' + (msg.reason || 'Invalid PIN'));
              closeSession();
            }
          } else if (msg.type === 'offer') {
            if (!pcRef.current) {
              initReceiverPeerConnection(ws, sessionId, targetDevice.id);
            }
            await pcRef.current!.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            for (const candidate of pendingIceCandidatesRef.current) {
              await pcRef.current!.addIceCandidate(new RTCIceCandidate(candidate));
            }
            pendingIceCandidatesRef.current = [];

            const answer = await pcRef.current!.createAnswer();
            await pcRef.current!.setLocalDescription(answer);

            ws.send(
              JSON.stringify({
                type: 'answer',
                sessionId,
                fromDeviceId: localDevice?.id,
                toDeviceId: targetDevice.id,
                sdp: answer,
                timestamp: Date.now(),
              })
            );
          } else if (msg.type === 'ice_candidate') {
            if (pcRef.current && msg.candidate) {
              if (pcRef.current.remoteDescription) {
                await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.candidate));
              } else {
                pendingIceCandidatesRef.current.push(msg.candidate);
              }
            }
          } else if (msg.type === 'session_stop') {
            closeSession();
          }
        } catch (err) {
          console.error('[AirDesk WebRTC] Signaling error:', err);
        }
      };

      ws.onclose = () => {
        closeSession();
      };
    },
    [localDevice, closeSession]
  );

  const initReceiverPeerConnection = (ws: WebSocket, sessionId: string, hostDeviceId: string) => {
    const pc = new RTCPeerConnection(DEFAULT_RTC_CONFIG);
    pcRef.current = pc;

    // Create low-latency DataChannel for sending mouse/keyboard events
    const dc = pc.createDataChannel('airdesk-input', {
      ordered: false, // Low latency UDP-like delivery
      maxRetransmits: 0,
    });
    dataChannelRef.current = dc;

    pc.ondatachannel = (event) => {
      if (!dataChannelRef.current || dataChannelRef.current.readyState !== 'open') {
        dataChannelRef.current = event.channel;
      }
    };

    pc.ontrack = (event) => {
      console.log('[AirDesk WebRTC] Received remote stream track:', event.track.kind);
      const stream = event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
      setRemoteStream(stream);
      setIsConnected(true);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'ice_candidate',
            sessionId,
            fromDeviceId: localDevice?.id,
            toDeviceId: hostDeviceId,
            candidate: event.candidate,
            timestamp: Date.now(),
          })
        );
      }
    };
  };

  // Send input events over low-latency DataChannel
  const sendInput = useCallback((event: AirDeskInputEvent) => {
    if (dataChannelRef.current && dataChannelRef.current.readyState === 'open') {
      dataChannelRef.current.send(JSON.stringify(event));
    }
  }, []);

  return {
    remoteStream,
    isConnected,
    latencyMs,
    connectToHost,
    closeSession,
    sendInput,
  };
}
