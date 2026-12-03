import { NextResponse } from 'next/server';
import { voteQueue } from '@/lib/voteQueueManager';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const queue = voteQueue.getQueueState();
    return NextResponse.json({ success: true, queue });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
