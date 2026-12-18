import { contextBridge, ipcRenderer } from 'electron';
import { AirDeskInputEvent, MonitorDisplay, DeviceInfo, SignalingMessage } from '../shared/protocol';

contextBridge.exposeInMainWorld('airdeskApi', {
  // Device & Discovery
  getLocalDevice: (): Promise<DeviceInfo> => ipcRenderer.invoke('get-local-device'),
  getDiscoveredPeers: (): Promise<DeviceInfo[]> => ipcRenderer.invoke('get-discovered-peers'),
  getNetworkInterfaces: (): Promise<Array<{ name: string; address: string }>> =>
    ipcRenderer.invoke('get-network-interfaces'),
  getSystemStatus: (): Promise<{ inputHelperReady: boolean; displayCount: number; virtualDisplayActive: boolean }> =>
    ipcRenderer.invoke('get-system-status'),
  getCurrentPin: (): Promise<string> => ipcRenderer.invoke('get-current-pin'),
  refreshPin: (): Promise<string> => ipcRenderer.invoke('refresh-pin'),

  // Displays & Capture
  getDisplays: (): Promise<MonitorDisplay[]> => ipcRenderer.invoke('get-displays'),
  getVirtualDisplayConfig: (): Promise<any> => ipcRenderer.invoke('get-virtual-display-config'),
  plugVirtualDisplay: (width?: number, height?: number, fps?: number): Promise<any> =>
    ipcRenderer.invoke('plug-virtual-display', width, height, fps),
  unplugVirtualDisplay: (): Promise<any> => ipcRenderer.invoke('unplug-virtual-display'),
  getScreenSources: (): Promise<
    Array<{ id: string; name: string; displayId: string; isPrimary: boolean; thumbnail: string }>
  > => ipcRenderer.invoke('get-screen-sources'),
  setWindowsDisplayMode: (mode: 'extend' | 'clone'): Promise<boolean> =>
    ipcRenderer.invoke('set-windows-display-mode', mode),

  // Pairing & Sessions
  approveSession: (sessionId: string): Promise<boolean> =>
    ipcRenderer.invoke('approve-session', sessionId),
  rejectSession: (sessionId: string, reason?: string): Promise<boolean> =>
    ipcRenderer.invoke('reject-session', sessionId, reason),
  stopSession: (sessionId: string): Promise<boolean> =>
    ipcRenderer.invoke('stop-session', sessionId),
  setActiveDisplaySource: (sourceIndex: number): Promise<{ x: number; y: number; width: number; height: number }> =>
    ipcRenderer.invoke('set-active-display-source', sourceIndex),

  // Input Forwarding
  sendInputEvent: (event: AirDeskInputEvent): void => {
    ipcRenderer.send('send-input-event', event);
  },

  // Signaling Relay
  sendSignalingMessage: (sessionId: string, message: SignalingMessage): Promise<boolean> =>
    ipcRenderer.invoke('send-signaling-message', sessionId, message),

  // Subscriptions & Events
  onPeerDiscovered: (callback: (peer: DeviceInfo) => void) => {
    const handler = (_event: any, peer: DeviceInfo) => callback(peer);
    ipcRenderer.on('peer-discovered', handler);
    return () => ipcRenderer.removeListener('peer-discovered', handler);
  },
  onPeerLost: (callback: (peer: DeviceInfo) => void) => {
    const handler = (_event: any, peer: DeviceInfo) => callback(peer);
    ipcRenderer.on('peer-lost', handler);
    return () => ipcRenderer.removeListener('peer-lost', handler);
  },
  onPeerUpdated: (callback: (peer: DeviceInfo) => void) => {
    const handler = (_event: any, peer: DeviceInfo) => callback(peer);
    ipcRenderer.on('peer-updated', handler);
    return () => ipcRenderer.removeListener('peer-updated', handler);
  },
  onPinUpdated: (callback: (pin: string) => void) => {
    const handler = (_event: any, pin: string) => callback(pin);
    ipcRenderer.on('pin-updated', handler);
    return () => ipcRenderer.removeListener('pin-updated', handler);
  },
  onIncomingPairRequest: (callback: (req: any) => void) => {
    const handler = (_event: any, req: any) => callback(req);
    ipcRenderer.on('incoming-pair-request', handler);
    return () => ipcRenderer.removeListener('incoming-pair-request', handler);
  },
  onSessionStarted: (callback: (session: any) => void) => {
    const handler = (_event: any, session: any) => callback(session);
    ipcRenderer.on('session-started', handler);
    return () => ipcRenderer.removeListener('session-started', handler);
  },
  onSessionEnded: (callback: (session: any) => void) => {
    const handler = (_event: any, session: any) => callback(session);
    ipcRenderer.on('session-ended', handler);
    return () => ipcRenderer.removeListener('session-ended', handler);
  },
  onSignalingMessage: (callback: (msg: SignalingMessage) => void) => {
    const handler = (_event: any, msg: SignalingMessage) => callback(msg);
    ipcRenderer.on('signaling-message', handler);
    return () => ipcRenderer.removeListener('signaling-message', handler);
  },
});
