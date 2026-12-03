import { NextRequest, NextResponse } from 'next/server';
import { proxyToBooth } from '@/utils/boothProxy';
import { getTwoFactorConfig, verify2FAToken } from '@/lib/twoFactor';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const clone = request.clone();
    const { otp } = await clone.json();

    const config = getTwoFactorConfig();
    if (config.enabled) {
      if (!otp) {
        return NextResponse.json({ success: false, message: 'Google Authenticator OTP wajib diisi.' }, { status: 400 });
      }
      const isOk = await verify2FAToken(otp, config.secret);
      if (!isOk) {
        return NextResponse.json({ success: false, message: 'Kode OTP tidak valid.' }, { status: 400 });
      }
    } else {
      return NextResponse.json({ success: false, message: 'Harap aktifkan Google Authenticator (2FA) terlebih dahulu.' }, { status: 400 });
    }

    return proxyToBooth('/api/admin/revoke-tps', request);
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
