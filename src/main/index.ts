import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import crypto from 'crypto';
import { DeviceDiscoveryService } from './discovery';
import { SignalingService } from './signaling';
import { InputManager } from './inputManager';
import { DisplayManager } from './displayManager';
import { SecurityManager } from './security';
import { AirDeskInputEvent, SignalingMessage } from '../shared/protocol';

let mainWindow: BrowserWindow | null = null;
const localDeviceId = 'desk_' + crypto.randomBytes(4).toString('hex');

// Core services
const discoveryService = new DeviceDiscoveryService(localDeviceId);
const signalingService = new SignalingService(localDeviceId);
const inputManager = new InputManager();
const displayManager = new DisplayManager();
const securityManager = new SecurityManager();

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 700,
    minWidth: 800,
    minHeight: 550,
    backgroundColor: '#080c14',
    title: 'AirDesk - Wireless External Desktop',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    console.log(`[Renderer Console] ${message} (${sourceId}:${line})`);
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    await mainWindow.loadURL(devServerUrl);
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers() {
  // Discovery & Device info
  ipcMain.handle('get-local-device', () => discoveryService.getLocalDevice());
  ipcMain.handle('get-discovered-peers', () => discoveryService.getDiscoveredPeers());
  ipcMain.handle('get-current-pin', () => signalingService.getCurrentPin());
  ipcMain.handle('refresh-pin', () => signalingService.generateNewPin());

  // Displays
  ipcMain.handle('get-displays', async () => await displayManager.getAvailableDisplays());
  ipcMain.handle('get-screen-sources', async () => {
    const sources = await displayManager.getScreenCaptureSources();
    return sources.map((s) => ({
      id: s.id,
      name: s.name,
      thumbnail: s.thumbnail.toDataURL(),
    }));
  });

  // Pairing & Sessions
  ipcMain.handle('approve-session', (_event, sessionId: string) => {
    return signalingService.approvePairing(sessionId);
  });

  ipcMain.handle('reject-session', (_event, sessionId: string, reason?: string) => {
    return signalingService.rejectPairing(sessionId, reason);
  });

  // Inputs
  ipcMain.on('send-input-event', (_event, inputEvent: AirDeskInputEvent) => {
    inputManager.handleInputEvent(inputEvent);
  });

  // Signaling Relay
  ipcMain.handle('send-signaling-message', (_event, sessionId: string, message: SignalingMessage) => {
    return signalingService.sendSignalingMessageToSession(sessionId, message);
  });
}

function setupServiceEventRelays() {
  discoveryService.on('peer-discovered', (peer) => {
    mainWindow?.webContents.send('peer-discovered', peer);
  });

  discoveryService.on('peer-lost', (peer) => {
    mainWindow?.webContents.send('peer-lost', peer);
  });

  discoveryService.on('peer-updated', (peer) => {
    mainWindow?.webContents.send('peer-updated', peer);
  });

  signalingService.on('pin-updated', (pin) => {
    mainWindow?.webContents.send('pin-updated', pin);
  });

  signalingService.on('incoming-pair-request', (req) => {
    mainWindow?.webContents.send('incoming-pair-request', req);
  });

  signalingService.on('session-started', (session) => {
    mainWindow?.webContents.send('session-started', session);
  });

  signalingService.on('session-ended', (session) => {
    mainWindow?.webContents.send('session-ended', session);
  });

  signalingService.on('signaling-message', (msg) => {
    mainWindow?.webContents.send('signaling-message', msg);
  });
}

app.whenReady().then(async () => {
  registerIpcHandlers();
  setupServiceEventRelays();

  // Start background services
  discoveryService.start();
  await signalingService.start();
  inputManager.start();

  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  discoveryService.stop();
  signalingService.stop();
  inputManager.stop();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
