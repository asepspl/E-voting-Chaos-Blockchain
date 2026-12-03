/**
 * GET /api/vote/group-commitments?tpsId=N
 *
 * Mengembalikan array commitment identitas semua voter (untuk membangun Semaphore group).
 * Data ini digunakan oleh Semaphore Protocol untuk membangun Merkle tree group
 * di sisi client sebelum menghasilkan ZK-SNARK proof.
 *
 * PRIVASI: Endpoint ini TIDAK mengembalikan NIK, nama, atau data pribadi apapun.
 * Hanya mengembalikan commitment hash yang merupakan "public key" ZK voter.
 */

import { NextResponse } from 'next/server';
import { mockUsers } from '@/lib/mockDb';
import { checkRateLimit, getClientIp, RATE_CONFIGS } from '@/lib/rateLimit';
// @semaphore-protocol/identity adalah ESM-only package — gunakan dynamic import di dalam handler
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit('group-commitments', ip, RATE_CONFIGS.kem);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: 'Terlalu banyak permintaan.' },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const tpsIdStr = searchParams.get('tpsId');
    const tpsId = tpsIdStr ? parseInt(tpsIdStr, 10) : null;

    if (!tpsId || isNaN(tpsId) || tpsId <= 0) {
      return NextResponse.json(
        { success: false, message: 'tpsId tidak valid.' },
        { status: 400 }
      );
    }

    // Dynamic import — ESM-only package, pola sama dengan submit/route.ts dan verify-snark/route.ts
    const { Identity } = await import('@semaphore-protocol/identity');

    // Kumpulkan commitments semua voter
    // Group yang lebih besar = anonymity set yang lebih besar = privasi ZK lebih kuat
    const commitments: string[] = [];

    for (const user of mockUsers.values()) {
      if (user.chaosSalt && user.chaosSalt.length >= 32) {
        try {
          // Derive voterSecret dari chaosSalt + tpsId — IDENTIK dengan client
          // voting/[code]/page.tsx L349: voterSecret = '0x' + sha256Hex(...)
          const voterSecret = '0x' + crypto
            .createHash('sha256')
            .update(`VOTER_SECRET_${user.chaosSalt}_TPS_${tpsId}`)
            .digest('hex');

          // Compute Identity commitment menggunakan Poseidon hash via @semaphore-protocol/identity
          // IDENTIK dengan client: new Identity(voterSecret) di semaphoreProver.ts L35
          // Poseidon hash = ZK-friendly, kompatibel penuh dengan circuit Semaphore
          const identity = new Identity(voterSecret);
          commitments.push(identity.commitment.toString());
        } catch {
          // Skip user yang tidak bisa di-compute
        }
      }
    }

    // Pastikan ada minimal 1 commitment (minimum anonymity set)
    if (commitments.length === 0) {
      // Fallback: tambahkan dummy commitment untuk minimal group size menggunakan Poseidon
      for (let i = 0; i < 3; i++) {
        const dummySecret = crypto.createHash('sha256').update(`DUMMY_${tpsId}_${i}`).digest('hex');
        const identity = new Identity(dummySecret);
        commitments.push(identity.commitment.toString());
      }
    }

    // Log breakdown per saltMode untuk audit
    const standardCount = Array.from(mockUsers.values()).filter(u => u.chaosSalt && u.saltMode === 'STANDARD').length;
    const chaosCount    = Array.from(mockUsers.values()).filter(u => u.chaosSalt && u.saltMode === 'CHAOS').length;
    const legacyCount   = Array.from(mockUsers.values()).filter(u => u.chaosSalt && !u.saltMode).length;
    console.log(
      `[Group Commitments] TPS ${tpsId}: ${commitments.length} commitments` +
      ` (STANDARD: ${standardCount}, CHAOS[experimental]: ${chaosCount}, legacy: ${legacyCount})`
    );

    return NextResponse.json(
      {
        success: true,
        tpsId,
        commitments,
        count: commitments.length,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' },
      }
    );

  } catch (error: any) {
    console.error('[GET /api/vote/group-commitments]', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil group commitments.' },
      { status: 500 }
    );
  }
}
