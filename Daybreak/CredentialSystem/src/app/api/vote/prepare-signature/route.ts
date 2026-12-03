import { NextResponse } from 'next/server';
import { generateDeterministicPQCKeyPair, signDataPQC, signVoteAuthorization } from '@/utils/cryptoUtils';
import { checkRateLimit, rateLimitHeaders, RATE_CONFIGS, getClientIp } from '@/lib/rateLimit';
import { getUserByNik } from '@/lib/mockDb';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const BYTES32_REGEX = /^0x[0-9a-fA-F]{64}$/;

const NIK_HEX_REGEX = /^[0-9a-fA-F]{16}$/;

export async function POST(request: Request) {
  try {

    const ip = getClientIp(request);
    const rl = checkRateLimit('vote-prepare-sig', ip, RATE_CONFIGS.votePrepareSig);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' },
        { status: 429, headers: rateLimitHeaders(rl, RATE_CONFIGS.votePrepareSig.maxRequests) },
      );
    }

    const contentLength = parseInt(request.headers.get('content-length') ?? '0', 10);
    if (contentLength > 102400) {
      return NextResponse.json(
        { success: false, message: 'Payload terlalu besar.' },
        { status: 413 },
      );
    }

    const body = await request.json();

    const { nik, voterLeaf, payloadJson, network } = body;

    if (!nik || !NIK_HEX_REGEX.test(nik)) {
      return NextResponse.json(
        { success: false, message: 'NIK tidak valid atau tidak diberikan.' },
        { status: 400 },
      );
    }

    if (!voterLeaf || !BYTES32_REGEX.test(voterLeaf)) {
      return NextResponse.json(
        { success: false, message: 'Format voterLeaf tidak valid.' },
        { status: 400 },
      );
    }

    if (typeof payloadJson !== 'string' || payloadJson.length > 51200) {
      return NextResponse.json(
        { success: false, message: 'payloadJson tidak valid atau terlalu besar.' },
        { status: 400 },
      );
    }

    try {
      JSON.parse(payloadJson);
    } catch {
      return NextResponse.json(
        { success: false, message: 'payloadJson bukan JSON yang valid.' },
        { status: 400 },
      );
    }

    const registeredUser = getUserByNik(nik);
    if (!registeredUser) {
      return NextResponse.json(
        { success: false, message: 'NIK tidak terdaftar dalam sistem.' },
        { status: 404 },
      );
    }

    const chaosSalt = registeredUser.chaosSalt;
    if (!chaosSalt || chaosSalt.length < 32) {
      return NextResponse.json(
        { success: false, message: 'Data voter tidak valid (chaosSalt hilang). Hubungi panitia.' },
        { status: 500 },
      );
    }

    const keys = await generateDeterministicPQCKeyPair(nik, voterLeaf, chaosSalt);

    const bufGenerated = Buffer.from(keys.publicKey, 'hex');
    const bufRegistered = Buffer.from(registeredUser.publicKey, 'hex');
    const isKeysMatch = bufGenerated.length === bufRegistered.length &&
                        crypto.timingSafeEqual(bufGenerated, bufRegistered);

    if (!isKeysMatch) {
      return NextResponse.json(
        { success: false, message: 'Kredensial pemilih tidak konsisten. Hubungi panitia.' },
        { status: 403 },
      );
    }

    const signature = signDataPQC(payloadJson, keys.secretKey);

    const parsedPayload = JSON.parse(payloadJson);
    const { tpsId, candidateIds } = parsedPayload;

    const deadline = Math.floor(Date.now() / 1000) + 300; // 5 mins validity

    // Resolve network-specific contract address and chain ID
    const contractAddress = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS_TESTNET || process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || '';
    const chainId = 10143; // Monad Testnet Chain ID

    let voterSignature: string;
    try {
      voterSignature = await signVoteAuthorization(
        Number(tpsId),
        nik,
        voterLeaf,
        candidateIds,
        deadline,
        contractAddress,
        chainId,
        chaosSalt
      );
    } catch (signErr: any) {
      console.error('Error signing EIP-712 auth:', signErr);
      return NextResponse.json(
        { success: false, message: 'Gagal membuat otorisasi suara (EIP-712).' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, signature, voterSignature, deadline, chaosSalt },
      { status: 200, headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' } }
    );

  } catch (error: unknown) {
    console.error('Error in /api/vote/prepare-signature:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { success: false, message: 'Gagal mempersiapkan tanda tangan PQC.' },
      { status: 500 },
    );
  }
}
