import { NextResponse } from 'next/server';
import { getTwoFactorConfig, saveTwoFactorConfig, verify2FAToken } from '@/lib/twoFactor';

export async function POST(request: Request) {
  try {
    const { action, token, secret } = await request.json();
    const config = getTwoFactorConfig();

    if (!action || !token) {
      return NextResponse.json({ success: false, message: 'Parameter tidak lengkap.' }, { status: 400 });
    }

    if (action === 'enable') {
      if (!secret) {
        return NextResponse.json({ success: false, message: 'Secret wajib disertakan saat aktivasi.' }, { status: 400 });
      }
      const isOk = await verify2FAToken(token, secret);
      if (isOk) {
        saveTwoFactorConfig({ enabled: true, secret });
        return NextResponse.json({ success: true, message: '2FA berhasil diaktifkan.' });
      } else {
        return NextResponse.json({ success: false, message: 'Kode OTP tidak valid.' }, { status: 400 });
      }
    }

    if (action === 'disable') {
      if (!config.enabled) {
        return NextResponse.json({ success: false, message: '2FA sudah dalam kondisi nonaktif.' }, { status: 400 });
      }
      const isOk = await verify2FAToken(token, config.secret);
      if (isOk) {
        saveTwoFactorConfig({ enabled: false, secret: '' });
        return NextResponse.json({ success: true, message: '2FA berhasil dinonaktifkan.' });
      } else {
        return NextResponse.json({ success: false, message: 'Kode OTP tidak valid.' }, { status: 400 });
      }
    }

    if (action === 'verify') {
      if (!config.enabled) {
        // Jika 2FA dinonaktifkan, selalu return true agar tidak menghalangi alur
        return NextResponse.json({ success: true, bypassed: true });
      }
      const isOk = await verify2FAToken(token, config.secret);
      if (isOk) {
        return NextResponse.json({ success: true });
      } else {
        return NextResponse.json({ success: false, message: 'Kode OTP tidak valid.' }, { status: 400 });
      }
    }

    return NextResponse.json({ success: false, message: 'Aksi tidak dikenal.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
