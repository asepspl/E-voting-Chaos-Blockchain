import { NextResponse } from 'next/server';
import { deviceTracker } from '@/lib/deviceSessionTracker';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const sessions = deviceTracker.getAllSessions();
    return NextResponse.json(
      { success: true, sessions },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { sessionId, action } = await request.json();
    if (!sessionId || !action) {
      return NextResponse.json({ success: false, message: 'Invalid payload' }, { status: 400 });
    }

    if (action === 'block') {
      deviceTracker.blockSession(sessionId);
    } else if (action === 'unblock') {
      deviceTracker.unblockSession(sessionId);
    } else {
      return NextResponse.json({ success: false, message: 'Invalid action' }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
