import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import { getTwoFactorConfig, verify2FAToken } from '@/lib/twoFactor';
import { proxyToBooth } from '@/utils/boothProxy';

export async function POST(request: NextRequest) {
  try {
    const clone = request.clone();
    let body: any = {};
    try {
      body = await clone.json();
    } catch {}

    const { otp, type } = body;

    // 1. If it's the monitor CLI or the new monitor dashboard CLI, proxy directly
    if (type === 'monitor' || type === 'monitor-dashboard') {
      return proxyToBooth('/api/admin/launch-cli', request);
    }

    // 2. (Key Configuration CLI) — Enforce 2FA OTP verification.
    // Note: Wallet signature verification was intentionally removed.
    // Reason: Launching this CLI is specifically meant to UPDATE the private key,
    // so requiring a signature from the current key creates a circular dependency.
    // Google Authenticator 2FA is a sufficient and independent security layer.
    //
    // Note: RELAYER_PRIVATE_KEY is NOT used in RegistrySystem (TPS deployment goes
    // through the connected wallet directly via ThirdWeb). Only CredentialSystem's
    // BOOTH_RELAYER_PRIVATE_KEY is actively used for signing vote transactions.
    const config = getTwoFactorConfig();
    if (config.enabled) {
      if (!otp) {
        return NextResponse.json({ success: false, message: 'Google Authenticator OTP wajib diisi.' }, { status: 400 });
      }
      const isOtpOk = await verify2FAToken(otp, config.secret);
      if (!isOtpOk) {
        return NextResponse.json({ success: false, message: 'Kode OTP tidak valid atau sudah kadaluarsa.' }, { status: 400 });
      }
    } else {
      return NextResponse.json({ success: false, message: 'Harap aktifkan Google Authenticator (2FA) terlebih dahulu sebelum menggunakan fitur ini.' }, { status: 400 });
    }

    // 3a. Launch ZK-DID Key Manager CLI (RegistrySystem)
    if (type === 'zkdid') {
      const registryDir = process.cwd();
      const zkdidScript = path.join(registryDir, 'scripts', 'set-zkdid-key.ts');
      if (!fs.existsSync(zkdidScript)) {
        return NextResponse.json({
          success: false,
          message: `Script set-zkdid-key.ts tidak ditemukan di: ${zkdidScript}`,
        }, { status: 500 });
      }
      exec(
        `start "DayBreak ZK-DID Key Manager" cmd.exe /c "cd /d "${registryDir}" && npx tsx scripts/set-zkdid-key.ts"`,
        (error) => { if (error) console.error('[launch-cli] Gagal buka CLI ZK-DID:', error); }
      );
      return NextResponse.json({
        success: true,
        message: 'CLI ZK-DID Key Manager berhasil diluncurkan. Pilih opsi di jendela terminal yang terbuka, lalu klik "Terapkan Kunci Baru".',
      });
    }

    // 3b. Launch CredentialSystem update-key CLI using absolute path.
    // Only CredentialSystem needs its private key updated — RegistrySystem uses
    // the admin's connected wallet directly for all blockchain transactions.
    const registryDir = process.cwd(); // e.g. C:\...\RegistrySystem
    const credentialDir = path.resolve(registryDir, '..', 'CredentialSystem');
    const credentialScript = path.join(credentialDir, 'scripts', 'update-key.js');

    if (fs.existsSync(credentialScript)) {
      exec(
        `start "DayBreak Key Config [CredentialSystem]" cmd.exe /c "cd /d "${credentialDir}" && node scripts/update-key.js"`,
        (error) => { if (error) console.error('[launch-cli] Gagal buka CLI CredentialSystem:', error); }
      );
    } else {
      return NextResponse.json({
        success: false,
        message: `Script update-key.js tidak ditemukan di: ${credentialScript}`,
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'CLI CredentialSystem berhasil diluncurkan. Masukkan BOOTH_RELAYER_PRIVATE_KEY baru di jendela terminal yang terbuka, lalu klik "Reload Env".',
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
