import http from 'http';
import fs from 'fs';
import path from 'path';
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

  constructor(localDeviceId: string) {
    super();
    this.localDeviceId = localDeviceId;
    this.generateNewPin();
  }

  public generateNewPin(): string {
    const pin = Math.floor(100000 + Math.random() * 900000).toString();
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
          this.handleIncomingMessage(ws, data);
        });

        ws.on('close', () => {
          this.handleClientDisconnect(ws);
        });
      });

      this.httpServer.listen(AIRDESK_PORTS.SIGNALING_WS, '0.0.0.0', () => {
        console.log(
          `[AirDesk Signaling] Server listening at http://0.0.0.0:${AIRDESK_PORTS.SIGNALING_WS}`
        );
        resolve(AIRDESK_PORTS.SIGNALING_WS);
      });

      this.httpServer.on('error', (err) => {
        reject(err);
      });
    });
  }

  public stop(): void {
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
      authToken: 'token_' + Date.now(),
    };

    ws.send(JSON.stringify(response));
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

    ws.send(JSON.stringify(response));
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

  private handleIncomingMessage(ws: WebSocket, raw: Buffer | string): void {
    try {
      const msg: any = JSON.parse(raw.toString('utf-8'));

      if (msg.type === 'pair_request') {
        const pairReq = msg as PairRequestMessage;
        this.handlePairRequest(ws, pairReq);
        return;
      }

      // Handle SDP Offer / Answer / ICE Candidates
      if (['offer', 'answer', 'ice_candidate', 'display_config', 'session_stop'].includes(msg.type)) {
        this.emit('signaling-message', msg);
      }
    } catch (err) {
      console.error('[AirDesk Signaling] Error parsing message:', err);
    }
  }

  private handlePairRequest(ws: WebSocket, msg: PairRequestMessage): void {
    const sessionId = msg.sessionId || 'sess_' + Date.now();
    const providedPin = msg.pinCode?.trim();

    // Verify PIN
    const isValidPin = providedPin === this.currentPin;

    if (!isValidPin) {
      console.log(`[AirDesk Signaling] Invalid PIN attempt: "${providedPin}"`);
      const response: PairResponseMessage = {
        type: 'pair_response',
        sessionId,
        fromDeviceId: this.localDeviceId,
        toDeviceId: msg.fromDeviceId,
        approved: false,
        reason: 'Invalid or expired 6-digit PIN',
        timestamp: Date.now(),
      };
      ws.send(JSON.stringify(response));
      return;
    }

    // Auto-approve or ask user on UI
    this.pendingPairings.set(sessionId, { msg, ws });
    this.emit('incoming-pair-request', { sessionId, msg });

    // Auto-approve if correct PIN was entered
    this.approvePairing(sessionId);
  }

  private handleClientDisconnect(ws: WebSocket): void {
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
        ? 'application/javascript'
        : 'text/html';
      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404);
      res.end('Not Found');
    }
  }
}
