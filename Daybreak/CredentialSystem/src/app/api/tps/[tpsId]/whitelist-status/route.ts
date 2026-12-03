import { NextResponse } from 'next/server';
import { getWhitelistCountForTps } from '@/lib/mockDb';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ tpsId: string }> }
) {
  try {
    const { tpsId: tpsIdStr } = await params;
    const tpsId = parseInt(tpsIdStr, 10);
    if (isNaN(tpsId)) {
      return NextResponse.json({ success: false, message: 'TPS ID tidak valid' }, { status: 400 });
    }

    const count = getWhitelistCountForTps(tpsId);

    return NextResponse.json({
      success: true,
      tpsId,
      imported: count > 0,
      voterCount: count,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
