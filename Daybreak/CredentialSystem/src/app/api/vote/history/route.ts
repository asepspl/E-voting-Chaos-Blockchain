import { NextResponse } from 'next/server';
import { getVoteTransactions } from '@/lib/mockDb';
import crypto from 'crypto';
import { checkRateLimit, rateLimitHeaders, RATE_CONFIGS, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const rawHmacKey = process.env.HISTORY_HMAC_KEY;
if (!rawHmacKey || rawHmacKey.length < 32) {
  throw new Error('[FATAL] HISTORY_HMAC_KEY tidak dikonfigurasi atau terlalu pendek (min 32 karakter). Set di .env sebelum menjalankan server.');
}
const HISTORY_HMAC_KEY: string = rawHmacKey;

function pseudonymizeLeaf(voterLeaf: string): string {
  return crypto
    .createHmac('sha256', HISTORY_HMAC_KEY)
    .update(voterLeaf)
    .digest('hex')
    .slice(0, 16);
}

export async function GET(request: Request) {
  try {

    const ip = getClientIp(request);
    const rl = checkRateLimit('vote-history', ip, RATE_CONFIGS.voteHistory);

    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' },
        { status: 429, headers: rateLimitHeaders(rl, RATE_CONFIGS.voteHistory.maxRequests) },
      );
    }

    const { searchParams } = new URL(request.url);
    const page  = Math.max(1, parseInt(searchParams.get('page')  ?? '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') ?? '20', 10)));

    const allHistory = getVoteTransactions();
    const totalItems = allHistory.length;
    const totalPages = Math.ceil(totalItems / limit);
    const start      = (page - 1) * limit;
    const pageData   = allHistory.slice(start, start + limit);

    const sanitized = pageData.map(tx => ({
      txHash:      tx.txHash,
      tpsId:       tx.tpsId,

      voterCode:   pseudonymizeLeaf(tx.voterLeaf),

      timestamp:   Math.floor(tx.timestamp / 60000) * 60000,
    }));

    return NextResponse.json({
      success:     true,
      data:        sanitized,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    });

  } catch (error: unknown) {
    console.error('Error in /api/vote/history:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil riwayat.' },
      { status: 500 },
    );
  }
}
