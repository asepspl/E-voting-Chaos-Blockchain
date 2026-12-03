import { NextResponse } from 'next/server';
import { revokeTpsWhitelist } from '@/lib/mockDb';
import fs from 'fs';
import path from 'path';

const LOG_FILE = path.join(process.cwd(), '.data', 'voters', 'import-logs.json');

export async function POST(request: Request) {
  try {
    const { tpsId } = await request.json();
    const numericTpsId = parseInt(tpsId, 10);
    if (isNaN(numericTpsId)) {
      return NextResponse.json({ success: false, message: 'TPS ID tidak valid' }, { status: 400 });
    }

    // Revoke whitelist from database
    revokeTpsWhitelist(numericTpsId);

    // Delete log entry
    let logs: any[] = [];
    if (fs.existsSync(LOG_FILE)) {
      try {
        logs = JSON.parse(fs.readFileSync(LOG_FILE, 'utf-8'));
      } catch {}
    }

    logs = logs.filter(log => log.tpsId !== numericTpsId);
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    fs.writeFileSync(LOG_FILE, JSON.stringify(logs, null, 2));

    return NextResponse.json({ success: true, message: `DPT untuk TPS ${numericTpsId} berhasil dihapus.` });
  } catch (error: any) {
    console.error('Error in /api/admin/revoke-tps:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
