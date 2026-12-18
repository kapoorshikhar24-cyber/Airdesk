import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import path from 'path';
import fs from 'fs';
import { AirDeskInputEvent } from '../shared/protocol';

export class InputManager {
  private helperProcess: ChildProcessWithoutNullStreams | null = null;
  private isReady: boolean = false;
  private helperPath: string;
  private activeBounds: { x: number; y: number; width: number; height: number } | null = null;
  private stdoutBuffer: string = '';

  constructor() {
    // Prefer Release build if available, otherwise Debug build of .NET 10 InputHelper
    const releasePath = path.join(
      __dirname,
      '../../helper/AirDesk.InputHelper/bin/Release/net10.0/AirDesk.InputHelper.exe'
    );
    const debugPath = path.join(
      __dirname,
      '../../helper/AirDesk.InputHelper/bin/Debug/net10.0/AirDesk.InputHelper.exe'
    );
    this.helperPath = fs.existsSync(releasePath) ? releasePath : debugPath;
  }

  public start(): void {
    if (this.helperProcess) return;

    if (!fs.existsSync(this.helperPath)) {
      console.warn(`[AirDesk InputManager] Native helper not found at ${this.helperPath}. Input will fallback.`);
      return;
    }

    try {
      this.helperProcess = spawn(this.helperPath, [], {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      this.helperProcess.stdout.on('data', (data) => {
        this.stdoutBuffer += data.toString('utf8');
        const lines = this.stdoutBuffer.split(/\r?\n/);
        this.stdoutBuffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const text = rawLine.trim();
          if (!text) continue;
          try {
            const parsed = JSON.parse(text);
            if (parsed.status === 'ready') {
              this.isReady = true;
              console.log(`[AirDesk InputManager] Native helper ready (PID: ${parsed.pid})`);
            }
          } catch {
            // ignore non-json
          }
        }
      });

      this.helperProcess.stderr.on('data', (data) => {
        console.error(`[AirDesk InputManager] Helper Error:`, data.toString().trim());
      });

      this.helperProcess.on('exit', (code) => {
        console.log(`[AirDesk InputManager] Helper exited with code ${code}`);
        this.helperProcess = null;
        this.isReady = false;
      });
    } catch (err) {
      console.error('[AirDesk InputManager] Failed to launch input helper:', err);
    }
  }

  public handleInputEvent(event: AirDeskInputEvent | Record<string, any>): void {
    if (!this.helperProcess || !this.isReady) {
      // Fallback or attempt restart
      if (!this.helperProcess) this.start();
      return;
    }

    try {
      const payload: Record<string, any> = { ...event };
      if (
        this.activeBounds &&
        !payload.displayWidth &&
        (payload.type === 'mouse_move' || payload.type === 'mouse_down' || payload.type === 'mouse_up')
      ) {
        payload.originX = this.activeBounds.x;
        payload.originY = this.activeBounds.y;
        payload.displayWidth = this.activeBounds.width;
        payload.displayHeight = this.activeBounds.height;
      }
      const line = JSON.stringify(payload) + '\n';
      if (this.helperProcess.stdin.writable) {
        this.helperProcess.stdin.write(line);
      }
    } catch (err) {
      console.error('[AirDesk InputManager] Error writing to helper stdin:', err);
    }
  }

  public setDisplayBounds(bounds: { x: number; y: number; width: number; height: number }): void {
    this.activeBounds = bounds;
  }

  public isHelperReady(): boolean {
    return this.isReady;
  }

  public stop(): void {
    if (this.helperProcess) {
      try {
        this.helperProcess.kill();
      } catch (e) {
        // ignore
      }
      this.helperProcess = null;
      this.isReady = false;
    }
  }
}
