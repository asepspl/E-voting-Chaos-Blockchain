import { TOTP, NobleCryptoPlugin, ScureBase32Plugin } from 'otplib';
import fs from 'fs';
import path from 'path';

const CONFIG_PATH = path.resolve('.data/2fa-config.json');

const totp = new TOTP({
  crypto: new NobleCryptoPlugin(),
  base32: new ScureBase32Plugin()
});

export interface TwoFactorConfig {
  enabled: boolean;
  secret: string;
}

export function getTwoFactorConfig(): TwoFactorConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }
  } catch (err) {
    console.error('Gagal membaca konfigurasi 2FA:', err);
  }
  return { enabled: false, secret: '' };
}

export function saveTwoFactorConfig(config: TwoFactorConfig): void {
  try {
    fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
  } catch (err) {
    console.error('Gagal menulis konfigurasi 2FA:', err);
  }
}

export function generate2FASecret() {
  const secret = totp.generateSecret();
  const otpauth = totp.toURI({ label: 'KPU-Admin', issuer: 'Daybreak', secret });
  return { secret, otpauth };
}

export async function verify2FAToken(token: string, secret: string): Promise<boolean> {
  try {
    const result = await totp.verify(token, { secret, epochTolerance: 60 });
    return !!result?.valid;
  } catch {
    return false;
  }
}
