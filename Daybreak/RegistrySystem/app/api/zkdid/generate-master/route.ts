/**
 * API: Generate ZK-DID Master Keypair
 * POST /api/zkdid/generate-master
 *
 * Endpoint ini hanya boleh dipanggil SEKALI saat setup awal.
 * Master keypair disimpan di .env — secret key TIDAK pernah dikirim ke client.
 * Hanya master public key yang dikembalikan.
 */
import { NextResponse } from 'next/server';
import { generateMasterKeypair } from '@/utils/zkDidIssuer';
import fs from 'fs';
import path from 'path';

export async function POST(request: Request) {
  try {
    // Proteksi: hanya bisa diakses jika ZKDID_MASTER_PUBLIC_KEY belum ada
    const existing = process.env.ZKDID_MASTER_PUBLIC_KEY;
    const { force } = await request.json().catch(() => ({ force: false }));

    if (existing && !force) {
      return NextResponse.json({
        success: false,
        message: 'Master keypair sudah ada. Kirim { "force": true } untuk regenerate (HATI-HATI: semua VC lama tidak akan valid).',
        masterPublicKey: existing.slice(0, 32) + '...',
      }, { status: 409 });
    }

    // Generate keypair baru
    const keypair = generateMasterKeypair();

    // Simpan ke .env file
    const envPath = path.resolve(process.cwd(), '.env');
    let envContent = '';
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf-8');
    }

    // Hapus entri lama jika ada
    envContent = envContent
      .split('\n')
      .filter(line => !line.startsWith('ZKDID_MASTER_SECRET_KEY=') && !line.startsWith('ZKDID_MASTER_PUBLIC_KEY='))
      .join('\n');

    // Tambahkan entri baru
    if (!envContent.endsWith('\n')) envContent += '\n';
    envContent += `\n# ZK-DID Authority Master Keypair (generated: ${new Date().toISOString()})\n`;
    envContent += `ZKDID_MASTER_PUBLIC_KEY=${keypair.publicKey}\n`;
    envContent += `ZKDID_MASTER_SECRET_KEY=${keypair.secretKey}\n`;

    fs.writeFileSync(envPath, envContent, 'utf-8');

    // Reload env in current process
    process.env.ZKDID_MASTER_PUBLIC_KEY = keypair.publicKey;
    process.env.ZKDID_MASTER_SECRET_KEY = keypair.secretKey;

    console.log(`\x1b[92m[ZK-DID Authority] ✅ Master keypair ML-DSA-65 berhasil digenerate.\x1b[0m`);
    console.log(`\x1b[90m  Public Key: ${keypair.publicKey.slice(0, 32)}...\x1b[0m`);

    return NextResponse.json({
      success: true,
      message: 'Master keypair ZK-DID Authority berhasil digenerate dan disimpan ke .env.',
      masterPublicKey: keypair.publicKey, // PUBLIC key boleh dikembalikan
      // SECRET KEY TIDAK pernah dikembalikan ke client
      instruction: `Salin ZKDID_MASTER_PUBLIC_KEY ke CredentialSystem/.env untuk mengaktifkan verifikasi ZK-DID.`,
    });
  } catch (error: any) {
    console.error('[ZK-DID] Gagal generate master keypair:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function GET() {
  const publicKey = process.env.ZKDID_MASTER_PUBLIC_KEY;
  if (!publicKey) {
    return NextResponse.json({
      success: false,
      message: 'Master keypair belum digenerate. Panggil POST /api/zkdid/generate-master terlebih dahulu.',
      configured: false,
    });
  }
  return NextResponse.json({
    success: true,
    configured: true,
    masterPublicKey: publicKey,
    publicKeyPreview: publicKey.slice(0, 64) + '...',
  });
}
