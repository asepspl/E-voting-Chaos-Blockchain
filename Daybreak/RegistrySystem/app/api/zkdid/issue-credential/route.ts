/**
 * API: Issue ZK-DID Verifiable Credential untuk satu voter
 * POST /api/zkdid/issue-credential
 *
 * Perbaikan produksi: membaca ZKDID_MASTER_SECRET_KEY langsung dari file .env
 * (bukan process.env) agar selalu mendapat nilai terbaru yang lengkap.
 * Di production, process.env bisa saja tidak ter-update jika generate-master
 * berjalan di worker berbeda sebelum server restart.
 */
import { NextResponse } from 'next/server';
import { issueVoterCredential } from '@/utils/zkDidIssuer';
import fs from 'fs';
import path from 'path';

/** Baca ZKDID_MASTER_SECRET_KEY langsung dari .env file — lebih andal di production. */
function readSecretKeyFromEnv(): string | null {
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    console.log('[ZK-DID-DEBUG] Reading env from:', envPath, 'Exists:', fs.existsSync(envPath));
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      const match = envContent.match(/^ZKDID_MASTER_SECRET_KEY=([0-9a-fA-F]+)/m);
      console.log('[ZK-DID-DEBUG] Regex match found:', !!match, 'Length:', match?.[1]?.trim()?.length);
      if (match?.[1]) {
        const key = match[1].trim();
        if (key.length === 8064) {
          console.log('[ZK-DID-DEBUG] Successfully read valid 8064-char key from file.');
          return key;
        }
      }
    }
  } catch (err: any) {
    console.error('[ZK-DID-DEBUG] Error reading env file:', err.message);
  }
  const fromEnv = process.env.ZKDID_MASTER_SECRET_KEY;
  console.log('[ZK-DID-DEBUG] Falling back to process.env. Length:', fromEnv?.length);
  if (fromEnv && fromEnv.length === 8064) return fromEnv;
  return null;
}

export async function POST(request: Request) {
  try {
    const { nik, salt, voterLeaf, tpsId } = await request.json();

    if (!nik || !salt || !voterLeaf || tpsId === undefined) {
      return NextResponse.json(
        { success: false, message: 'Field nik, salt, voterLeaf, dan tpsId wajib diisi.' },
        { status: 400 }
      );
    }

    const masterSecretKey = readSecretKeyFromEnv();
    if (!masterSecretKey) {
      return NextResponse.json(
        { success: false, message: 'ZKDID_MASTER_SECRET_KEY belum dikonfigurasi atau panjang kunci tidak valid (harus 8064 hex chars). Jalankan Setup ZK-DID Authority terlebih dahulu.' },
        { status: 503 }
      );
    }

    const credential = issueVoterCredential(nik, salt, voterLeaf, Number(tpsId), masterSecretKey);

    return NextResponse.json({ success: true, credential });
  } catch (error: any) {
    console.error('[ZK-DID] Gagal menerbitkan credential:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

/**
 * Batch issuance — lebih efisien untuk whitelist besar
 * PUT /api/zkdid/issue-credential
 * Body: { voters: [{ nik, salt, voterLeaf, tpsId }] }
 */
export async function PUT(request: Request) {
  try {
    const { voters } = await request.json();

    if (!Array.isArray(voters) || voters.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Field voters (array) wajib diisi.' },
        { status: 400 }
      );
    }

    const masterSecretKey = readSecretKeyFromEnv();
    if (!masterSecretKey) {
      return NextResponse.json(
        { success: false, message: 'ZKDID_MASTER_SECRET_KEY belum dikonfigurasi atau panjang kunci tidak valid.' },
        { status: 503 }
      );
    }

    const credentials = voters.map((v: any) =>
      issueVoterCredential(v.nik, v.salt, v.voterLeaf, Number(v.tpsId), masterSecretKey)
    );

    console.log(`\x1b[92m[ZK-DID Authority] ✅ ${credentials.length} Verifiable Credential diterbitkan.\x1b[0m`);

    return NextResponse.json({ success: true, credentials });
  } catch (error: any) {
    console.error('[ZK-DID] Batch issuance gagal:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
