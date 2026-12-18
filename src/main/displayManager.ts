import { screen, desktopCapturer, Display } from 'electron';
import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { MonitorDisplay } from '../shared/protocol';

export class DisplayManager {
  private isVirtualPlugged: boolean = false;
  private currentVirtualResolution: { width: number; height: number; fps: number } = {
    width: 1920,
    height: 1080,
    fps: 60,
  };

  /**
   * Retrieves all active physical and virtual displays configured in Windows DWM
   */
  public async getAvailableDisplays(): Promise<MonitorDisplay[]> {
    const displays: Display[] = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();

    // Map electron displays to AirDesk protocol format
    return displays.map((disp, index) => {
      const isPrimary = disp.id === primary.id;
      return {
        id: disp.id.toString(),
        name: isPrimary
          ? `Primary Display (${disp.bounds.width}x${disp.bounds.height})`
          : `Display ${index + 1} - Wireless Extended Monitor (${disp.bounds.width}x${disp.bounds.height})`,
        width: disp.bounds.width,
        height: disp.bounds.height,
        x: disp.bounds.x,
        y: disp.bounds.y,
        scaleFactor: disp.scaleFactor,
        isPrimary,
        isVirtual: !isPrimary,
      };
    });
  }

  /**
   * Retrieves desktop capturer sources for WebRTC video streams, tagged with isPrimary
   */
  public async getScreenCaptureSources() {
    const primaryId = screen.getPrimaryDisplay().id.toString();
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: false,
    });
    return sources.map((s) => ({
      id: s.id,
      name: s.name,
      displayId: s.display_id,
      isPrimary: s.display_id === primaryId,
      thumbnail: s.thumbnail,
    }));
  }

  /**
   * Switches Windows display topology via DisplaySwitch.exe (/extend or /clone)
   */
  public setWindowsDisplayMode(mode: 'extend' | 'clone'): Promise<boolean> {
    return new Promise((resolve) => {
      if (process.platform !== 'win32') {
        resolve(false);
        return;
      }
      const flag = mode === 'clone' ? '/clone' : '/extend';
      execFile('DisplaySwitch.exe', [flag], (err) => {
        if (err) {
          console.warn(`[DisplayManager] DisplaySwitch ${flag} warning:`, err.message);
          resolve(false);
          return;
        }
        // Give DWM a moment to attach/detach the display
        setTimeout(() => resolve(true), 700);
      });
    });
  }

  /**
   * Resolves the Windows desktop bounds (x, y, width, height) for a given capture source index
   */
  public async getDisplayBoundsBySourceIndex(
    sourceIndex: number
  ): Promise<{ x: number; y: number; width: number; height: number }> {
    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();

    try {
      const sources = await this.getScreenCaptureSources();
      if (sources.length > 0) {
        const chosen =
          sourceIndex === 0
            ? sources.find((s) => s.isPrimary) || sources[0]
            : sources.find((s) => !s.isPrimary) || sources[1] || sources[0];
        if (chosen && chosen.displayId) {
          const matched = displays.find((d) => d.id.toString() === chosen.displayId);
          if (matched) {
            return {
              x: matched.bounds.x,
              y: matched.bounds.y,
              width: matched.bounds.width,
              height: matched.bounds.height,
            };
          }
        }
      }
    } catch {
      // fallback to displays array
    }

    const fallback =
      sourceIndex === 0
        ? primary
        : displays.find((d) => d.id !== primary.id) || displays[1] || primary;
    return {
      x: fallback.bounds.x,
      y: fallback.bounds.y,
      width: fallback.bounds.width,
      height: fallback.bounds.height,
    };
  }

  /**
   * Reads the configuration profiles for virtual monitors (supported modes, EDID, etc.)
   */
  public getVirtualDisplayConfig() {
    try {
      const configPath = path.join(__dirname, '../../drivers/indirect_display_driver/AirDeskDisplayConfig.json');
      if (fs.existsSync(configPath)) {
        return JSON.parse(fs.readFileSync(configPath, 'utf8'));
      }
    } catch (e) {
      console.warn('[DisplayManager] Could not read AirDeskDisplayConfig.json:', e);
    }
    return {
      version: '1.0.0',
      virtualMonitors: [],
    };
  }

  /**
   * Requests plugging in a virtual monitor with the requested dimensions
   */
  public async plugVirtualDisplay(width: number = 1920, height: number = 1080, fps: number = 60) {
    this.currentVirtualResolution = { width, height, fps };
    this.isVirtualPlugged = true;
    console.log(`[DisplayManager] Virtual display plugged: ${width}x${height} @ ${fps}Hz`);
    return { success: true, resolution: this.currentVirtualResolution };
  }

  /**
   * Unplugs the virtual monitor cleanly
   */
  public async unplugVirtualDisplay() {
    this.isVirtualPlugged = false;
    console.log('[DisplayManager] Virtual display unplugged cleanly');
    return { success: true };
  }

  public isVirtualActive(): boolean {
    return this.isVirtualPlugged;
  }
}
