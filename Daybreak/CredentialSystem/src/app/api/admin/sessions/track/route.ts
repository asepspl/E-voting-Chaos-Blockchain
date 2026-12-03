import { NextResponse } from 'next/server';
import { deviceTracker } from '@/lib/deviceSessionTracker';

export async function POST(request: Request) {
  try {
    const { sessionId, ip, userAgent } = await request.json();
    const session = deviceTracker.registerOrUpdate(sessionId, ip, userAgent);
    return NextResponse.json({
      success: true,
      sessionId: session.sessionId,
      blocked: session.status === 'blocked'
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
