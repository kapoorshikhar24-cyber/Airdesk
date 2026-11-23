import { screen, desktopCapturer, Display } from 'electron';
import { MonitorDisplay } from '../shared/protocol';

export class DisplayManager {
  /**
   * Retrieves all active physical and virtual displays configured in Windows
   */
  public async getAvailableDisplays(): Promise<MonitorDisplay[]> {
    const displays: Display[] = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();

    // Map electron displays to AirDesk protocol format
    return displays.map((disp, index) => {
      const isPrimary = disp.id === primary.id;
      return {
        id: disp.id.toString(),
        name: `Display ${index + 1} (${disp.bounds.width}x${disp.bounds.height})`,
        width: disp.bounds.width,
        height: disp.bounds.height,
        x: disp.bounds.x,
        y: disp.bounds.y,
        scaleFactor: disp.scaleFactor,
        isPrimary,
        isVirtual: index > 0, // Flag secondary/virtual monitors
      };
    });
  }

  /**
   * Retrieves desktop capturer sources for WebRTC video streams
   */
  public async getScreenCaptureSources() {
    return await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: false,
    });
  }
}
