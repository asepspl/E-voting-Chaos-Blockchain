import { NextResponse } from 'next/server';
import { getTwoFactorConfig } from '@/lib/twoFactor';

export async function GET() {
  try {
    const config = getTwoFactorConfig();
    return NextResponse.json({ success: true, enabled: config.enabled });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
