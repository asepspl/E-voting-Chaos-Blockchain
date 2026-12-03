import { NextResponse } from 'next/server';
import { exec } from 'child_process';

export async function POST(request: Request) {
  try {
    let body: any = {};
    try {
      body = await request.json();
    } catch {}

    if (body && body.type === 'monitor') {
      exec('start "DayBreak Transaction Monitor TUI" cmd.exe /k npx tsx scripts/voteMonitorCli.ts', (error) => {
        if (error) {
          console.error('Gagal meluncurkan CLI monitor:', error);
        }
      });
    } else if (body && body.type === 'monitor-dashboard') {
      exec('start "DayBreak Cryptographic Audit TUI" cmd.exe /k npx tsx scripts/voteDashboardCli.ts', (error) => {
        if (error) {
          console.error('Gagal meluncurkan CLI dashboard:', error);
        }
      });

    } else {
      exec('start cmd.exe /k node scripts/update-key.js', (error) => {
        if (error) {
          console.error('Gagal meluncurkan CLI update-key:', error);
        }
      });
    }

    return NextResponse.json({ success: true, message: 'CLI bilik suara berhasil diluncurkan.' });
  } catch (err: any) {
    console.error('Error in /api/admin/launch-cli:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
