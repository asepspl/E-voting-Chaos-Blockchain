/**
 * GET /api/vote/get-vc?voterLeaf=0x...
 *
 * Mengembalikan ZK-DID Verifiable Credential (VC) milik voter berdasarkan voterLeaf.
 * VC hanya berisi data publik (subjectHash, bukan NIK) — aman untuk dikembalikan ke client.
 *
 * Endpoint ini digunakan oleh voting page untuk mendapatkan VC nyata dari DB
 * agar dapat menggantikan data ZK-DID acak yang sebelumnya di-generate di client.
 */

import { NextResponse } from 'next/server';
import { mockUsers } from '@/lib/mockDb';
import { checkRateLimit, getClientIp, RATE_CONFIGS } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const BYTES32_REGEX = /^0x[0-9a-fA-F]{64}$/;

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit('get-vc', ip, RATE_CONFIGS.kem);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: 'Terlalu banyak permintaan.' },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const voterLeaf = searchParams.get('voterLeaf');

    if (!voterLeaf || !BYTES32_REGEX.test(voterLeaf)) {
      return NextResponse.json(
        { success: false, message: 'Format voterLeaf tidak valid.' },
        { status: 400 }
      );
    }

    // Cari user berdasarkan voterLeaf dengan memeriksa VC yang tersimpan
    const user = findUserByLeaf(voterLeaf);

    if (!user) {
      return NextResponse.json(
        { success: true, hasVc: false, message: 'Voter tidak ditemukan atau belum terdaftar VC.' },
        { status: 200 }
      );
    }

    // Jika user memiliki VC dari RegistrySystem Authority
    if (user.zkDid) {
      return NextResponse.json(
        {
          success: true,
          hasVc: true,
          vc: user.zkDid,
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' },
        }
      );
    }

    // Fallback: voter belum memiliki VC (belum di-issue oleh RegistrySystem)
    return NextResponse.json(
      {
        success: true,
        hasVc: false,
        message: 'Voter belum memiliki Verifiable Credential dari RegistrySystem Authority.',
      },
      { status: 200 }
    );

  } catch (error: any) {
    console.error('[GET /api/vote/get-vc]', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil data VC voter.' },
      { status: 500 }
    );
  }
}

/**
 * Cari user berdasarkan voterLeaf.
 * Cek apakah VC user menyimpan voterLeaf yang cocok.
 */
function findUserByLeaf(voterLeaf: string) {
  for (const user of mockUsers.values()) {
    if (
      user.zkDid?.credentialSubject?.voterLeaf?.toLowerCase() === voterLeaf.toLowerCase()
    ) {
      return user;
    }
  }
  return null;
}
