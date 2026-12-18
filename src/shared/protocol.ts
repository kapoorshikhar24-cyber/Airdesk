/**
 * AirDesk Protocol & Types Definition
 * Device Discovery, WebRTC Signaling, Authentication, Input Injection, and Extended Display
 */

export type OperatingSystem = 'windows' | 'macos' | 'linux' | 'android' | 'ios';

export type SessionMode = 'remote_desktop' | 'extended_display';

export type ConnectionState = 
  | 'idle' 
  | 'discovering' 
  | 'pairing' 
  | 'connecting' 
  | 'connected' 
  | 'rejected' 
  | 'disconnected' 
  | 'error';

export interface DeviceCapabilities {
  hostRemoteDesktop: boolean;
  receiveRemoteDesktop: boolean;
  hostExtendedDisplay: boolean;
  receiveExtendedDisplay: boolean;
  touchInput: boolean;
  audioStreaming: boolean;
  clipboardSync: boolean;
}

export interface DeviceInfo {
  id: string;                 // Unique UUID or stable machine ID
  name: string;               // Hostname / Friendly name (e.g. "Workstation-PC")
  os: OperatingSystem;
  ip: string;                 // Local IPv4 address
  port: number;               // Signaling port
  version: string;            // AirDesk protocol version
  capabilities: DeviceCapabilities;
  lastSeen: number;           // Unix timestamp
  status: 'online' | 'busy' | 'offline';
}

/**
 * UDP Broadcast Beacon for local network zero-config discovery
 */
export interface AirDeskDiscoveryBeacon {
  magic: 'AIRDESK_DISCOVER';
  device: DeviceInfo;
}

/**
 * Signaling Messages exchanged over WebSocket
 */
export type SignalingMessageType =
  | 'pair_request'
  | 'pair_response'
  | 'offer'
  | 'answer'
  | 'ice_candidate'
  | 'session_start'
  | 'session_stop'
  | 'display_config'
  | 'error';

export interface BaseSignalingMessage {
  type: SignalingMessageType;
  sessionId: string;
  fromDeviceId: string;
  toDeviceId: string;
  timestamp: number;
}

export interface PairRequestMessage extends BaseSignalingMessage {
  type: 'pair_request';
  senderDevice: DeviceInfo;
  requestedMode: SessionMode;
  pinRequired: boolean;
  pinCode?: string;
}

export interface PairResponseMessage extends BaseSignalingMessage {
  type: 'pair_response';
  approved: boolean;
  reason?: string;
  authToken?: string;
}

export interface SdpOfferMessage extends BaseSignalingMessage {
  type: 'offer';
  sdp: RTCSessionDescriptionInit;
  mode: SessionMode;
  targetDisplayId?: string;
}

export interface SdpAnswerMessage extends BaseSignalingMessage {
  type: 'answer';
  sdp: RTCSessionDescriptionInit;
}

export interface IceCandidateMessage extends BaseSignalingMessage {
  type: 'ice_candidate';
  candidate: RTCIceCandidateInit;
}

export interface SessionStopMessage extends BaseSignalingMessage {
  type: 'session_stop';
  reason?: string;
}

export interface DisplayConfigMessage extends BaseSignalingMessage {
  type: 'display_config';
  width: number;
  height: number;
  fps: number;
  scaleFactor: number;
  arrangement?: 'left' | 'right' | 'top' | 'bottom';
}

export type SignalingMessage =
  | PairRequestMessage
  | PairResponseMessage
  | SdpOfferMessage
  | SdpAnswerMessage
  | IceCandidateMessage
  | SessionStopMessage
  | DisplayConfigMessage;

/**
 * Input Events delivered over WebRTC RTCDataChannel (label: "airdesk-input")
 */
export type InputEventType =
  | 'mouse_move'
  | 'mouse_down'
  | 'mouse_up'
  | 'mouse_wheel'
  | 'key_down'
  | 'key_up'
  | 'touch_start'
  | 'touch_move'
  | 'touch_end'
  | 'clipboard_sync'
  | 'teleport_window'
  | 'teleport_window_left'
  | 'teleport_window_right';

export interface MouseMoveInput {
  type: 'mouse_move';
  x: number;       // Normalized coordinate (0.0 to 1.0) or absolute pixel
  y: number;       // Normalized coordinate (0.0 to 1.0) or absolute pixel
  normalized: boolean;
  originX?: number;
  originY?: number;
  displayWidth?: number;
  displayHeight?: number;
}

export interface MouseButtonInput {
  type: 'mouse_down' | 'mouse_up';
  button: 'left' | 'right' | 'middle';
  x: number;
  y: number;
  normalized: boolean;
  originX?: number;
  originY?: number;
  displayWidth?: number;
  displayHeight?: number;
}

export interface MouseWheelInput {
  type: 'mouse_wheel';
  deltaX: number;
  deltaY: number;
}

export interface KeyInput {
  type: 'key_down' | 'key_up';
  key: string;       // KeyboardEvent.key (e.g. "Enter", "a", "Control")
  code: string;      // KeyboardEvent.code (e.g. "KeyA", "Enter")
  keyCode: number;
  altKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

export interface TouchInput {
  type: 'touch_start' | 'touch_move' | 'touch_end';
  touches: Array<{
    id: number;
    x: number;
    y: number;
  }>;
  normalized: boolean;
  originX?: number;
  originY?: number;
  displayWidth?: number;
  displayHeight?: number;
}

export interface ClipboardInput {
  type: 'clipboard_sync';
  text: string;
}

export interface TeleportWindowInput {
  type: 'teleport_window' | 'teleport_window_left' | 'teleport_window_right';
  direction?: 'left' | 'right';
}

export type AirDeskInputEvent =
  | MouseMoveInput
  | MouseButtonInput
  | MouseWheelInput
  | KeyInput
  | TouchInput
  | ClipboardInput
  | TeleportWindowInput;

/**
 * Display Information for Monitors & Virtual Displays
 */
export interface MonitorDisplay {
  id: string;
  name: string;
  width: number;
  height: number;
  x: number;
  y: number;
  scaleFactor: number;
  isPrimary: boolean;
  isVirtual: boolean;
}
