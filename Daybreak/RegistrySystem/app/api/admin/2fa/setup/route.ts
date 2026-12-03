import { NextResponse } from 'next/server';
import { generate2FASecret } from '@/lib/twoFactor';

export async function POST() {
  try {
    const { secret, otpauth } = generate2FASecret();
    return NextResponse.json({ success: true, secret, otpauth });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
