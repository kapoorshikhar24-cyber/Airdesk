import { AirDeskInputEvent, DeviceInfo, MonitorDisplay, SignalingMessage } from './protocol';

export interface ScreenCaptureSource {
  id: string;
  name: string;
  displayId: string;
  isPrimary: boolean;
  thumbnail: string;
}

export interface NetworkInterfaceOption {
  name: string;
  address: string;
}

export interface SystemStatusInfo {
  inputHelperReady: boolean;
  displayCount: number;
  virtualDisplayActive: boolean;
}

export interface AirDeskBridgeApi {
  getLocalDevice: () => Promise<DeviceInfo>;
  getDiscoveredPeers: () => Promise<DeviceInfo[]>;
  getNetworkInterfaces: () => Promise<NetworkInterfaceOption[]>;
  getSystemStatus: () => Promise<SystemStatusInfo>;
  getCurrentPin: () => Promise<string>;
  refreshPin: () => Promise<string>;
  getDisplays: () => Promise<MonitorDisplay[]>;
  getVirtualDisplayConfig: () => Promise<any>;
  plugVirtualDisplay: (width?: number, height?: number, fps?: number) => Promise<any>;
  unplugVirtualDisplay: () => Promise<any>;
  getScreenSources: () => Promise<ScreenCaptureSource[]>;
  setWindowsDisplayMode: (mode: 'extend' | 'clone') => Promise<boolean>;
  approveSession: (sessionId: string) => Promise<boolean>;
  rejectSession: (sessionId: string, reason?: string) => Promise<boolean>;
  stopSession: (sessionId: string) => Promise<boolean>;
  setActiveDisplaySource: (sourceIndex: number) => Promise<{ x: number; y: number; width: number; height: number }>;
  sendInputEvent: (event: AirDeskInputEvent) => void;
  sendSignalingMessage: (sessionId: string, message: SignalingMessage) => Promise<boolean>;
  onPeerDiscovered: (callback: (peer: DeviceInfo) => void) => () => void;
  onPeerLost: (callback: (peer: DeviceInfo) => void) => () => void;
  onPeerUpdated: (callback: (peer: DeviceInfo) => void) => () => void;
  onPinUpdated: (callback: (pin: string) => void) => () => void;
  onIncomingPairRequest: (callback: (req: any) => void) => () => void;
  onSessionStarted: (callback: (session: any) => void) => () => void;
  onSessionEnded: (callback: (session: any) => void) => () => void;
  onSignalingMessage: (callback: (msg: SignalingMessage) => void) => () => void;
}

declare global {
  interface Window {
    airdeskApi?: AirDeskBridgeApi;
  }
}
