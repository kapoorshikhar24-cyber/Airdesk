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
    width: 1180,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    backgroundColor: '#090d16',
    title: 'AirDesk - Wireless External Desktop',
    ...(process.platform === 'win32'
      ? {
          titleBarStyle: 'hidden',
          titleBarOverlay: {
            color: '#0b101b',
            symbolColor: '#94a3b8',
            height: 40,
          },
        }
      : {}),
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
  ipcMain.handle('get-network-interfaces', () => discoveryService.getNetworkInterfaces());
  ipcMain.handle('get-system-status', async () => {
    const displays = await displayManager.getAvailableDisplays();
    return {
      inputHelperReady: inputManager.isHelperReady(),
      displayCount: displays.length,
      virtualDisplayActive: displayManager.isVirtualActive(),
    };
  });
  ipcMain.handle('get-current-pin', () => signalingService.getCurrentPin());
  ipcMain.handle('refresh-pin', () => signalingService.generateNewPin());

  // Displays & Virtual Monitors
  ipcMain.handle('get-displays', async () => await displayManager.getAvailableDisplays());
  ipcMain.handle('get-virtual-display-config', () => displayManager.getVirtualDisplayConfig());
  ipcMain.handle('plug-virtual-display', async (_event, width?: number, height?: number, fps?: number) => {
    return await displayManager.plugVirtualDisplay(width, height, fps);
  });
  ipcMain.handle('unplug-virtual-display', async () => {
    return await displayManager.unplugVirtualDisplay();
  });
  ipcMain.handle('get-screen-sources', async () => {
    const sources = await displayManager.getScreenCaptureSources();
    return sources.map((s) => ({
      id: s.id,
      name: s.name,
      displayId: s.displayId,
      isPrimary: s.isPrimary,
      thumbnail: s.thumbnail.toDataURL(),
    }));
  });
  ipcMain.handle('set-windows-display-mode', async (_event, mode: 'extend' | 'clone') => {
    return await displayManager.setWindowsDisplayMode(mode);
  });

  // Pairing & Sessions
  ipcMain.handle('approve-session', (_event, sessionId: string) => {
    return signalingService.approvePairing(sessionId);
  });

  ipcMain.handle('reject-session', (_event, sessionId: string, reason?: string) => {
    return signalingService.rejectPairing(sessionId, reason);
  });

  ipcMain.handle('stop-session', (_event, sessionId: string) => {
    return signalingService.stopSession(sessionId);
  });

  ipcMain.handle('set-active-display-source', async (_event, sourceIndex: number) => {
    const bounds = await displayManager.getDisplayBoundsBySourceIndex(sourceIndex);
    inputManager.setDisplayBounds(bounds);
    return bounds;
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
    const { clientWs: _ws, ...safeSession } = session;
    mainWindow?.webContents.send('session-started', safeSession);
  });

  signalingService.on('session-ended', (session) => {
    const { clientWs: _ws, ...safeSession } = session;
    mainWindow?.webContents.send('session-ended', safeSession);
  });

  signalingService.on('signaling-message', (msg) => {
    mainWindow?.webContents.send('signaling-message', msg);
  });
}

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  console.log('[AirDesk Main] Another instance of AirDesk is already running. Focusing primary instance.');
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    registerIpcHandlers();
    setupServiceEventRelays();

    // Start background services with safe error boundary
    try {
      discoveryService.start();
      await signalingService.start();
      inputManager.start();
    } catch (err) {
      console.error('[AirDesk Main] Error initializing services:', err);
    }

    await createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  discoveryService.stop();
  signalingService.stop();
  inputManager.stop();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
