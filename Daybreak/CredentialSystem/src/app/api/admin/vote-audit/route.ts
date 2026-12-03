import { NextResponse } from 'next/server';
import fs from 'fs';
import { getLogPath, VoteNetwork } from '@/lib/voteAuditLog';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const network = (searchParams.get('network') as VoteNetwork) || 'testnet';
    const LOG_PATH = getLogPath(network);

    let logs = [];
    if (fs.existsSync(LOG_PATH)) {
      const fileContent = fs.readFileSync(LOG_PATH, 'utf-8');
      logs = fileContent
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    }
    return NextResponse.json(
      { success: true, logs, network },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' } }
    );
  } catch (error: any) {
    console.error('Error in /api/admin/vote-audit:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
