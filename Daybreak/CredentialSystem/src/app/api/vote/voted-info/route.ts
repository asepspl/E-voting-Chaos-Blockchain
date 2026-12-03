import { NextResponse } from 'next/server';
import { mockTransactions } from '@/lib/mockDb';
import { checkRateLimit, rateLimitHeaders, RATE_CONFIGS, getClientIp } from '@/lib/rateLimit';

const BYTES32_REGEX = /^0x[0-9a-fA-F]{64}$/;

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);

    const rl = checkRateLimit('vote-voted-info', ip, RATE_CONFIGS.voteHistory);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' },
        { status: 429, headers: rateLimitHeaders(rl, RATE_CONFIGS.voteHistory.maxRequests) },
      );
    }

    const { searchParams } = new URL(request.url);
    const leaf = searchParams.get('leaf');

    if (!leaf || !BYTES32_REGEX.test(leaf)) {
      return NextResponse.json(
        { success: false, message: 'Format voterLeaf tidak valid.' },
        { status: 400 },
      );
    }

    const tx = mockTransactions.find(t => t.voterLeaf.toLowerCase() === leaf.toLowerCase());

    if (!tx) {
      return NextResponse.json({
        success: true,
        found: false,
        message: 'Transaksi tidak ditemukan di database lokal.'
      });
    }

    return NextResponse.json({
      success: true,
      found: true,
      transactionHash: tx.txHash,
      timestamp: tx.timestamp
    });

  } catch (error) {
    console.error('Error in /api/vote/voted-info:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memproses data.' },
      { status: 500 },
    );
  }
}
