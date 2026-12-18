import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { EventEmitter } from 'events';
import { AIRDESK_PORTS, PIN_EXPIRY_MS } from '../shared/constants';
import {
  SignalingMessage,
  PairRequestMessage,
  PairResponseMessage,
  DeviceInfo,
} from '../shared/protocol';

export interface ActiveSession {
  sessionId: string;
  peerId: string;
  peerName: string;
  peerDevice: DeviceInfo;
  mode: 'remote_desktop' | 'extended_display';
  createdAt: number;
  approved: boolean;
  clientWs: WebSocket;
}

export class SignalingService extends EventEmitter {
  private httpServer: http.Server | null = null;
  private wss: WebSocketServer | null = null;
  private localDeviceId: string;
  private currentPin: string = '123456';
  private pinExpiresAt: number = 0;
  private activeSessions: Map<string, ActiveSession> = new Map();
  private pendingPairings: Map<string, { msg: PairRequestMessage; ws: WebSocket }> = new Map();
  private failedPinAttempts: Map<string, { count: number; resetAt: number }> = new Map();
  private pinRotationTimer: NodeJS.Timeout | null = null;

  constructor(localDeviceId: string) {
    super();
    this.localDeviceId = localDeviceId;
    this.generateNewPin();
  }

  public generateNewPin(): string {
    const pin = crypto.randomInt(100000, 1000000).toString();
    this.currentPin = pin;
    this.pinExpiresAt = Date.now() + PIN_EXPIRY_MS;
    this.emit('pin-updated', this.currentPin);
    return this.currentPin;
  }

  public getCurrentPin(): string {
    if (Date.now() > this.pinExpiresAt) {
      this.generateNewPin();
    }
    return this.currentPin;
  }

  public start(): Promise<number> {
    return new Promise((resolve, reject) => {
      // 1. Create HTTP Server to serve Web Receiver static files
      this.httpServer = http.createServer((req, res) => {
        this.serveStaticWebReceiver(req, res);
      });

      // 2. Attach WebSocket server to the same HTTP server
      this.wss = new WebSocketServer({ server: this.httpServer });

      this.wss.on('connection', (ws: WebSocket, req) => {
        const remoteIp = req.socket.remoteAddress || 'unknown';
        console.log(`[AirDesk Signaling] Client connected from ${remoteIp}`);

        ws.on('message', (data: Buffer | string) => {
          this.handleIncomingMessage(ws, data, remoteIp);
        });

        ws.on('close', () => {
          this.handleClientDisconnect(ws);
        });
      });

      this.httpServer.listen(AIRDESK_PORTS.SIGNALING_WS, '0.0.0.0', () => {
        console.log(
          `[AirDesk Signaling] Server listening at http://0.0.0.0:${AIRDESK_PORTS.SIGNALING_WS}`
        );
        this.schedulePinRotation();
        resolve(AIRDESK_PORTS.SIGNALING_WS);
      });

      this.httpServer.on('error', (err: any) => {
        if (err && err.code === 'EADDRINUSE') {
          console.warn(
            `[AirDesk Signaling] Port ${AIRDESK_PORTS.SIGNALING_WS} already in use. Reusing active port binding.`
          );
          resolve(AIRDESK_PORTS.SIGNALING_WS);
        } else {
          reject(err);
        }
      });
    });
  }

  public stop(): void {
    if (this.pinRotationTimer) {
      clearInterval(this.pinRotationTimer);
      this.pinRotationTimer = null;
    }
    for (const session of this.activeSessions.values()) {
      if (session.clientWs.readyState === WebSocket.OPEN) {
        session.clientWs.close();
      }
    }
    this.activeSessions.clear();
    this.pendingPairings.clear();

    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
    if (this.httpServer) {
      this.httpServer.close();
      this.httpServer = null;
    }
  }

  public approvePairing(sessionId: string): boolean {
    const pending = this.pendingPairings.get(sessionId);
    if (!pending) return false;

    const { msg, ws } = pending;
    this.pendingPairings.delete(sessionId);

    const session: ActiveSession = {
      sessionId,
      peerId: msg.fromDeviceId,
      peerName: msg.senderDevice?.name || 'Peer',
      peerDevice: msg.senderDevice,
      mode: msg.requestedMode,
      createdAt: Date.now(),
      approved: true,
      clientWs: ws,
    };

    this.activeSessions.set(sessionId, session);

    const response: PairResponseMessage = {
      type: 'pair_response',
      sessionId,
      fromDeviceId: this.localDeviceId,
      toDeviceId: msg.fromDeviceId,
      approved: true,
      timestamp: Date.now(),
      authToken: crypto.randomBytes(24).toString('hex'),
    };

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(response));
    }
    this.emit('session-started', session);
    return true;
  }

  public rejectPairing(sessionId: string, reason: string = 'Declined by host'): boolean {
    const pending = this.pendingPairings.get(sessionId);
    if (!pending) return false;

    const { msg, ws } = pending;
    this.pendingPairings.delete(sessionId);

    const response: PairResponseMessage = {
      type: 'pair_response',
      sessionId,
      fromDeviceId: this.localDeviceId,
      toDeviceId: msg.fromDeviceId,
      approved: false,
      reason,
      timestamp: Date.now(),
    };

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(response));
    }
    return true;
  }

  public stopSession(sessionId: string, reason: string = 'Session ended by host'): boolean {
    const session = this.activeSessions.get(sessionId);
    if (!session) return false;

    if (session.clientWs.readyState === WebSocket.OPEN) {
      session.clientWs.send(
        JSON.stringify({
          type: 'session_stop',
          sessionId,
          fromDeviceId: this.localDeviceId,
          toDeviceId: session.peerId,
          reason,
          timestamp: Date.now(),
        })
      );
    }

    this.activeSessions.delete(sessionId);
    this.emit('session-ended', session);
    return true;
  }

  public sendSignalingMessageToSession(sessionId: string, message: SignalingMessage): boolean {
    const session = this.activeSessions.get(sessionId);
    if (!session || session.clientWs.readyState !== WebSocket.OPEN) {
      return false;
    }
    session.clientWs.send(JSON.stringify(message));
    return true;
  }

  private schedulePinRotation(): void {
    if (this.pinRotationTimer) {
      clearInterval(this.pinRotationTimer);
    }
    this.pinRotationTimer = setInterval(() => {
      if (Date.now() >= this.pinExpiresAt) {
        this.generateNewPin();
      }
    }, 5000);
  }

  private handleIncomingMessage(ws: WebSocket, raw: Buffer | string, remoteIp: string): void {
    try {
      const msg: any = JSON.parse(raw.toString('utf-8'));

      if (msg.type === 'pair_request') {
        const pairReq = msg as PairRequestMessage;
        this.handlePairRequest(ws, pairReq, remoteIp);
        return;
      }

      // Only relay signaling messages from authenticated active session sockets
      if (['offer', 'answer', 'ice_candidate', 'display_config', 'session_stop'].includes(msg.type)) {
        const session = typeof msg.sessionId === 'string' ? this.activeSessions.get(msg.sessionId) : undefined;
        if (!session || session.clientWs !== ws) {
          console.warn(`[AirDesk Signaling] Unauthorized ${msg.type} for session ${msg.sessionId} from ${remoteIp}`);
          return;
        }

        if (msg.type === 'session_stop') {
          this.activeSessions.delete(session.sessionId);
          this.emit('session-ended', session);
        }

        this.emit('signaling-message', msg);
      }
    } catch (err) {
      console.error('[AirDesk Signaling] Error parsing message:', err);
    }
  }

  private handlePairRequest(ws: WebSocket, msg: PairRequestMessage, remoteIp: string): void {
    const sessionId = msg.sessionId || 'sess_' + crypto.randomBytes(6).toString('hex');
    const providedPin = msg.pinCode?.trim();
    const now = Date.now();

    // Rate-limit brute force PIN attempts per remote IP
    const attempt = this.failedPinAttempts.get(remoteIp);
    if (attempt && now < attempt.resetAt && attempt.count >= 5) {
      this.sendPairRejection(ws, sessionId, msg.fromDeviceId, 'Too many failed PIN attempts. Please wait and try again.');
      return;
    }

    // Verify PIN and expiry
    const isPinExpired = now > this.pinExpiresAt;
    const isValidPin = !isPinExpired && providedPin === this.currentPin;

    if (!isValidPin) {
      console.log(`[AirDesk Signaling] Invalid or expired PIN attempt from ${remoteIp}`);
      const nextCount = attempt && now < attempt.resetAt ? attempt.count + 1 : 1;
      this.failedPinAttempts.set(remoteIp, { count: nextCount, resetAt: now + 60_000 });
      this.sendPairRejection(ws, sessionId, msg.fromDeviceId, 'Invalid or expired 6-digit PIN');
      return;
    }

    this.failedPinAttempts.delete(remoteIp);

    // Auto-approve when valid 6-digit PIN is provided (avoid ghost approval modal)
    this.pendingPairings.set(sessionId, { msg, ws });
    this.approvePairing(sessionId);
  }

  private sendPairRejection(ws: WebSocket, sessionId: string, toDeviceId: string, reason: string): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    const response: PairResponseMessage = {
      type: 'pair_response',
      sessionId,
      fromDeviceId: this.localDeviceId,
      toDeviceId,
      approved: false,
      reason,
      timestamp: Date.now(),
    };
    ws.send(JSON.stringify(response));
  }

  private handleClientDisconnect(ws: WebSocket): void {
    for (const [sessionId, pending] of this.pendingPairings.entries()) {
      if (pending.ws === ws) {
        this.pendingPairings.delete(sessionId);
      }
    }
    for (const [sessionId, session] of this.activeSessions.entries()) {
      if (session.clientWs === ws) {
        console.log(`[AirDesk Signaling] Session disconnected: ${sessionId}`);
        this.activeSessions.delete(sessionId);
        this.emit('session-ended', session);
      }
    }
  }

  private serveStaticWebReceiver(req: http.IncomingMessage, res: http.ServerResponse): void {
    const safeUrl = req.url?.split('?')[0] || '/';
    let filePath = '';

    if (safeUrl === '/' || safeUrl === '/index.html') {
      filePath = path.join(__dirname, '../../web-receiver/index.html');
    } else if (safeUrl === '/client.js') {
      filePath = path.join(__dirname, '../../web-receiver/client.js');
    }

    if (filePath && fs.existsSync(filePath)) {
      const contentType = filePath.endsWith('.js')
        ? 'application/javascript; charset=utf-8'
        : 'text/html; charset=utf-8';
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404);
      res.end('Not Found');
    }
  }
}
