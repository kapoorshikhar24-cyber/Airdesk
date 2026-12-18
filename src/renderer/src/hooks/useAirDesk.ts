import { useState, useEffect, useCallback } from 'react';
import { DeviceInfo, MonitorDisplay, SessionMode, AirDeskInputEvent } from '@shared/protocol';
import { NetworkInterfaceOption, SystemStatusInfo } from '@shared/airdesk-api';

export function useAirDesk() {
  const [localDevice, setLocalDevice] = useState<DeviceInfo | null>(null);
  const [discoveredPeers, setDiscoveredPeers] = useState<DeviceInfo[]>([]);
  const [currentPin, setCurrentPin] = useState<string>('------');
  const [displays, setDisplays] = useState<MonitorDisplay[]>([]);
  const [networkInterfaces, setNetworkInterfaces] = useState<NetworkInterfaceOption[]>([]);
  const [selectedIp, setSelectedIp] = useState<string>('');
  const [systemStatus, setSystemStatus] = useState<SystemStatusInfo>({
    inputHelperReady: false,
    displayCount: 1,
    virtualDisplayActive: false,
  });
  const [incomingRequest, setIncomingRequest] = useState<{
    sessionId: string;
    senderDevice: DeviceInfo;
    requestedMode: SessionMode;
  } | null>(null);
  const [activeSession, setActiveSession] = useState<{
    sessionId: string;
    targetDevice: DeviceInfo;
    mode: SessionMode;
    isHost: boolean;
  } | null>(null);

  // Initialize and subscribe to IPC events from Electron
  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).airdeskApi) {
      const api = (window as any).airdeskApi;

      // Load initial state
      api.getLocalDevice().then((dev: DeviceInfo) => {
        setLocalDevice(dev);
        setSelectedIp((prev) => prev || dev.ip);
      });
      api.getDiscoveredPeers().then((peers: DeviceInfo[]) => setDiscoveredPeers(peers));
      api.getCurrentPin().then((pin: string) => setCurrentPin(pin));
      api.getDisplays().then((d: MonitorDisplay[]) => setDisplays(d));
      api.getNetworkInterfaces?.().then((ifaces: NetworkInterfaceOption[]) => setNetworkInterfaces(ifaces));
      api.getSystemStatus?.().then((status: SystemStatusInfo) => setSystemStatus(status));

      // Event listeners
      const unsubPeerFound = api.onPeerDiscovered((peer: DeviceInfo) => {
        setDiscoveredPeers((prev) => {
          const index = prev.findIndex((p) => p.id === peer.id);
          if (index >= 0) {
            const next = [...prev];
            next[index] = peer;
            return next;
          }
          return [...prev, peer];
        });
      });

      const unsubPeerLost = api.onPeerLost((peer: DeviceInfo) => {
        setDiscoveredPeers((prev) => prev.filter((p) => p.id !== peer.id));
      });

      const unsubPeerUpdated = api.onPeerUpdated((peer: DeviceInfo) => {
        setDiscoveredPeers((prev) =>
          prev.map((p) => (p.id === peer.id ? peer : p))
        );
      });

      const unsubPin = api.onPinUpdated((pin: string) => {
        setCurrentPin(pin);
      });

      const unsubIncoming = api.onIncomingPairRequest((req: any) => {
        setIncomingRequest({
          sessionId: req.sessionId,
          senderDevice: req.msg.senderDevice,
          requestedMode: req.msg.requestedMode,
        });
      });

      const unsubSessionStart = api.onSessionStarted((session: any) => {
        setIncomingRequest(null);
        setActiveSession({
          sessionId: session.sessionId,
          targetDevice: session.peerDevice,
          mode: session.mode,
          isHost: true,
        });
      });

      const unsubSessionEnd = api.onSessionEnded(() => {
        setActiveSession(null);
      });

      return () => {
        unsubPeerFound();
        unsubPeerLost();
        unsubPeerUpdated();
        unsubPin();
        unsubIncoming();
        unsubSessionStart();
        unsubSessionEnd();
      };
    }
  }, []);

  const refreshPin = useCallback(async () => {
    if ((window as any).airdeskApi) {
      const newPin = await (window as any).airdeskApi.refreshPin();
      setCurrentPin(newPin);
    }
  }, []);

  const approveIncomingRequest = useCallback(async (sessionId: string) => {
    if ((window as any).airdeskApi) {
      await (window as any).airdeskApi.approveSession(sessionId);
      setIncomingRequest(null);
    }
  }, []);

  const rejectIncomingRequest = useCallback(async (sessionId: string) => {
    if ((window as any).airdeskApi) {
      await (window as any).airdeskApi.rejectSession(sessionId);
      setIncomingRequest(null);
    }
  }, []);

  const sendInputEvent = useCallback((event: AirDeskInputEvent) => {
    if ((window as any).airdeskApi) {
      (window as any).airdeskApi.sendInputEvent(event);
    }
  }, []);

  return {
    localDevice,
    discoveredPeers,
    currentPin,
    displays,
    networkInterfaces,
    selectedIp,
    setSelectedIp,
    systemStatus,
    incomingRequest,
    activeSession,
    setActiveSession,
    refreshPin,
    approveIncomingRequest,
    rejectIncomingRequest,
    sendInputEvent,
  };
}
