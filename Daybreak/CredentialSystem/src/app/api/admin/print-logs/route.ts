import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const LOG_PATH = path.resolve('.data/laporan/barcode-print.log.jsonl');

export async function GET() {
  try {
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
      { success: true, logs },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' } }
    );
  } catch (error: any) {
    console.error('Error in /api/admin/print-logs GET:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const entry = await request.json();
    const dir = path.dirname(LOG_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.appendFileSync(LOG_PATH, JSON.stringify(entry) + '\n', 'utf-8');
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error in /api/admin/print-logs POST:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    if (fs.existsSync(LOG_PATH)) {
      fs.writeFileSync(LOG_PATH, '', 'utf-8'); // Clear
    }
    return NextResponse.json({ success: true, message: 'Logs cleared successfully' });
  } catch (error: any) {
    console.error('Error in /api/admin/print-logs DELETE:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
