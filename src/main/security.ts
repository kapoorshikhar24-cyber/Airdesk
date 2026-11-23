import crypto from 'crypto';

export class SecurityManager {
  private authorizedDevices: Map<string, { token: string; authorizedAt: number }> = new Map();

  public generateSessionToken(): string {
    return crypto.randomBytes(24).toString('hex');
  }

  public authorizeDevice(deviceId: string): string {
    const token = this.generateSessionToken();
    this.authorizedDevices.set(deviceId, {
      token,
      authorizedAt: Date.now(),
    });
    return token;
  }

  public isDeviceAuthorized(deviceId: string, token?: string): boolean {
    const auth = this.authorizedDevices.get(deviceId);
    if (!auth) return false;
    if (token && auth.token !== token) return false;
    return true;
  }

  public revokeDevice(deviceId: string): void {
    this.authorizedDevices.delete(deviceId);
  }
}
