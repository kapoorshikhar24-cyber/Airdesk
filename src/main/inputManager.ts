import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import path from 'path';
import fs from 'fs';
import { AirDeskInputEvent } from '../shared/protocol';

export class InputManager {
  private helperProcess: ChildProcessWithoutNullStreams | null = null;
  private isReady: boolean = false;
  private helperPath: string;

  constructor() {
    // Path to compiled .NET 10 InputHelper
    this.helperPath = path.join(
      __dirname,
      '../../helper/AirDesk.InputHelper/bin/Debug/net10.0/AirDesk.InputHelper.exe'
    );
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
        const text = data.toString().trim();
        try {
          const parsed = JSON.parse(text);
          if (parsed.status === 'ready') {
            this.isReady = true;
            console.log(`[AirDesk InputManager] Native helper ready (PID: ${parsed.pid})`);
          }
        } catch {
          // ignore non-json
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

  public handleInputEvent(event: AirDeskInputEvent): void {
    if (!this.helperProcess || !this.isReady) {
      // Fallback or attempt restart
      if (!this.helperProcess) this.start();
      return;
    }

    try {
      const line = JSON.stringify(event) + '\n';
      this.helperProcess.stdin.write(line);
    } catch (err) {
      console.error('[AirDesk InputManager] Error writing to helper stdin:', err);
    }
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
