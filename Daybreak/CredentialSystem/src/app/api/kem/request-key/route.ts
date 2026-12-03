import { NextResponse } from 'next/server';
import { generateKEMKeyPair } from '@/utils/cryptoUtils';
import { createKemSession } from '@/lib/mockDb';
import crypto from 'crypto';
import { checkRateLimit, rateLimitHeaders, RATE_CONFIGS, getClientIp } from '@/lib/rateLimit';

export async function GET(request: Request) {
  try {

    const ip = getClientIp(request);
    const rl = checkRateLimit('kem', ip, RATE_CONFIGS.kem);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: 'Terlalu banyak permintaan kunci KEM. Coba lagi dalam 1 menit.' },
        { status: 429, headers: rateLimitHeaders(rl, RATE_CONFIGS.kem.maxRequests) }
      );
    }

    const kemKeys = generateKEMKeyPair();

    const publicKeyHex = kemKeys.publicKey;
    const secretKeyHex = kemKeys.secretKey;

    const sessionId = crypto.randomUUID();

    createKemSession(sessionId, secretKeyHex, 5);

    return NextResponse.json(
      {
        success: true,
        sessionId: sessionId,
        serverPublicKey: publicKeyHex
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' },
      }
    );

  } catch (error: any) {
    console.error('Error in /api/kem/request-key:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal men-generate kunci KEM.' },
      { status: 500 }
    );
  }
}
