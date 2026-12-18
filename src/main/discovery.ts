import dgram from 'dgram';
import { EventEmitter } from 'events';
import os from 'os';
import {
  AIRDESK_PORTS,
  AIRDESK_PROTOCOL_VERSION,
  HEARTBEAT_INTERVAL_MS,
  PEER_OFFLINE_THRESHOLD_MS,
} from '../shared/constants';
import {
  AirDeskDiscoveryBeacon,
  DeviceInfo,
  OperatingSystem,
} from '../shared/protocol';

export class DeviceDiscoveryService extends EventEmitter {
  private socket: dgram.Socket | null = null;
  private localDevice: DeviceInfo;
  private knownPeers: Map<string, DeviceInfo> = new Map();
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private cleanupTimer: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  constructor(deviceId: string, deviceName?: string) {
    super();

    const localIp = this.getLocalIPv4();
    const systemOS = this.detectOperatingSystem();

    this.localDevice = {
      id: deviceId,
      name: deviceName || os.hostname() || 'AirDesk Host',
      os: systemOS,
      ip: localIp,
      port: AIRDESK_PORTS.SIGNALING_WS,
      version: AIRDESK_PROTOCOL_VERSION,
      capabilities: {
        hostRemoteDesktop: true,
        receiveRemoteDesktop: true,
        hostExtendedDisplay: systemOS === 'windows',
        receiveExtendedDisplay: true,
        touchInput: false,
        audioStreaming: true,
        clipboardSync: true,
      },
      lastSeen: Date.now(),
      status: 'online',
    };
  }

  public start(): void {
    if (this.isRunning) return;
    this.isRunning = true;

    this.socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

    this.socket.on('error', (err) => {
      console.error('[AirDesk Discovery] Socket error:', err);
    });

    this.socket.on('message', (msg, rinfo) => {
      this.handleIncomingPacket(msg, rinfo);
    });

    this.socket.bind(AIRDESK_PORTS.DISCOVERY_UDP, '0.0.0.0', () => {
      if (!this.socket) return;
      try {
        this.socket.setBroadcast(true);
        console.log(
          `[AirDesk Discovery] Listening on UDP port ${AIRDESK_PORTS.DISCOVERY_UDP}`
        );
      } catch (err) {
        console.warn('[AirDesk Discovery] Could not enable broadcast flag:', err);
      }
    });

    // Start sending heartbeat announcements
    this.sendAnnouncement();
    this.heartbeatTimer = setInterval(() => {
      this.sendAnnouncement();
    }, HEARTBEAT_INTERVAL_MS);

    // Periodic sweep for peers that went offline
    this.cleanupTimer = setInterval(() => {
      this.pruneStalePeers();
    }, PEER_OFFLINE_THRESHOLD_MS);
  }

  public stop(): void {
    this.isRunning = false;
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);

    if (this.socket) {
      try {
        this.socket.close();
      } catch (e) {
        // ignore
      }
      this.socket = null;
    }
  }

  public getLocalDevice(): DeviceInfo {
    return this.localDevice;
  }

  public getDiscoveredPeers(): DeviceInfo[] {
    return Array.from(this.knownPeers.values());
  }

  public getNetworkInterfaces(): Array<{ name: string; address: string }> {
    const results: Array<{ name: string; address: string }> = [];
    const ifaces = os.networkInterfaces();
    for (const ifaceName of Object.keys(ifaces)) {
      const iface = ifaces[ifaceName];
      if (!iface) continue;
      for (const info of iface) {
        if (info.family === 'IPv4' && !info.internal) {
          results.push({ name: ifaceName, address: info.address });
        }
      }
    }
    return results;
  }

  private sendAnnouncement(): void {
    if (!this.socket || !this.isRunning) return;

    this.localDevice.ip = this.getLocalIPv4();
    this.localDevice.lastSeen = Date.now();

    const beacon: AirDeskDiscoveryBeacon = {
      magic: 'AIRDESK_DISCOVER',
      device: this.localDevice,
    };

    const payload = Buffer.from(JSON.stringify(beacon));

    // Send broadcast to LAN
    const broadcastAddresses = this.getBroadcastAddresses();
    for (const baddr of broadcastAddresses) {
      this.socket.send(
        payload,
        0,
        payload.length,
        AIRDESK_PORTS.DISCOVERY_UDP,
        baddr,
        (err) => {
          if (err && (err as any).code !== 'EHOSTUNREACH') {
            // normal broadcast dropped errors on some subnets can be ignored
          }
        }
      );
    }
  }

  private handleIncomingPacket(msg: Buffer, rinfo: dgram.RemoteInfo): void {
    try {
      const data = JSON.parse(msg.toString('utf-8'));
      if (data.magic !== 'AIRDESK_DISCOVER' || !data.device) return;

      const peer: DeviceInfo = data.device;

      // Ignore our own announcement
      if (peer.id === this.localDevice.id) return;

      // Set sender's real IP if local reporting differs
      peer.ip = rinfo.address;
      peer.lastSeen = Date.now();
      peer.status = 'online';

      const isNew = !this.knownPeers.has(peer.id);
      this.knownPeers.set(peer.id, peer);

      if (isNew) {
        console.log(
          `[AirDesk Discovery] Discovered new peer: ${peer.name} (${peer.ip}) [${peer.os}]`
        );
        this.emit('peer-discovered', peer);
      } else {
        this.emit('peer-updated', peer);
      }
    } catch (err) {
      // Malformed UDP packet, ignore
    }
  }

  private pruneStalePeers(): void {
    const now = Date.now();
    for (const [id, peer] of this.knownPeers.entries()) {
      if (now - peer.lastSeen > PEER_OFFLINE_THRESHOLD_MS) {
        console.log(`[AirDesk Discovery] Peer timed out: ${peer.name} (${peer.ip})`);
        this.knownPeers.delete(id);
        this.emit('peer-lost', peer);
      }
    }
  }

  private detectOperatingSystem(): OperatingSystem {
    const platform = os.platform();
    if (platform === 'win32') return 'windows';
    if (platform === 'darwin') return 'macos';
    if (platform === 'linux') return 'linux';
    return 'windows';
  }

  private getLocalIPv4(): string {
    const candidates = this.getNetworkInterfaces();
    // Prefer standard LAN addresses (192.168.x.x / 10.x.x.x) over virtual/link-local adapters
    const preferred =
      candidates.find((c) => c.address.startsWith('192.168.')) ||
      candidates.find((c) => c.address.startsWith('10.')) ||
      candidates.find((c) => !c.address.startsWith('169.254.')) ||
      candidates[0];
    return preferred ? preferred.address : '127.0.0.1';
  }

  private getBroadcastAddresses(): string[] {
    const list: string[] = ['255.255.255.255'];
    const ifaces = os.networkInterfaces();
    for (const ifaceName of Object.keys(ifaces)) {
      const iface = ifaces[ifaceName];
      if (!iface) continue;
      for (const info of iface) {
        if (info.family === 'IPv4' && !info.internal && info.netmask) {
          const ipParts = info.address.split('.').map(Number);
          const maskParts = info.netmask.split('.').map(Number);
          const bcastParts = ipParts.map((part, i) => (part | (~maskParts[i] & 255)));
          list.push(bcastParts.join('.'));
        }
      }
    }
    return Array.from(new Set(list));
  }
}
