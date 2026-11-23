/**
 * AirDesk Constants
 * Default ports, timeouts, and WebRTC STUN configurations
 */

export const AIRDESK_PORTS = {
  DISCOVERY_UDP: 42888,
  SIGNALING_WS: 42889,
  HTTP_RECEIVER: 42889, // Embedded HTTP server serves web receiver on the same port
} as const;

export const AIRDESK_PROTOCOL_VERSION = '1.0.0';

export const DEFAULT_RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
  iceCandidatePoolSize: 10,
};

export const HEARTBEAT_INTERVAL_MS = 2500;
export const PEER_OFFLINE_THRESHOLD_MS = 7500;
export const PIN_EXPIRY_MS = 60000; // 60 seconds PIN validity

export const DISPLAY_PRESETS = [
  { name: '1080p Full HD (1920x1080)', width: 1920, height: 1080, fps: 60 },
  { name: '720p HD (1280x720)', width: 1280, height: 720, fps: 60 },
  { name: '2K QHD (2560x1440)', width: 2560, height: 1440, fps: 60 },
  { name: 'Tablet 16:10 (1920x1200)', width: 1920, height: 1200, fps: 60 },
  { name: 'Retina / iPad (2048x1536)', width: 2048, height: 1536, fps: 60 },
] as const;
