/**
 * API: Update ZKDID_MASTER_PUBLIC_KEY di .env CredentialSystem
 * POST /api/admin/update-zkdid-key
 *
 * Digunakan dari halaman admin untuk memperbarui ZK-DID master public key
 * tanpa perlu edit .env manual. Setelah update, memori process.env juga
 * langsung diperbarui tanpa restart server.
 *
 * Keamanan:
 * - Hanya menerima PUBLIC key (tidak ada secret key di CredentialSystem)
 * - Validasi panjang key ML-DSA-65 public key (1952 bytes = 3904 hex chars)
 */
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const ML_DSA65_PUBKEY_HEX_LENGTH = 3904; // 1952 bytes × 2

export async function POST(request: Request) {
  try {
    const { masterPublicKey } = await request.json();

    if (!masterPublicKey || typeof masterPublicKey !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Field masterPublicKey wajib diisi.' },
        { status: 400 }
      );
    }

    // Validasi format: harus hex string panjang ML-DSA-65
    const cleaned = masterPublicKey.trim().replace(/^0x/, '');
    if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
      return NextResponse.json(
        { success: false, message: 'Format tidak valid: harus hex string (ML-DSA-65 public key).' },
        { status: 400 }
      );
    }
    if (cleaned.length !== ML_DSA65_PUBKEY_HEX_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          message: `Panjang key tidak valid: ${cleaned.length} chars (diharapkan ${ML_DSA65_PUBKEY_HEX_LENGTH} chars untuk ML-DSA-65).`,
        },
        { status: 400 }
      );
    }

    // Update .env file
    const envPath = path.resolve(process.cwd(), '.env');
    let envContent = '';

    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf-8');
    }

    const keyLine = `ZKDID_MASTER_PUBLIC_KEY=${cleaned}`;

    if (envContent.includes('ZKDID_MASTER_PUBLIC_KEY=')) {
      // Ganti baris yang ada (termasuk yang dikomentari)
      envContent = envContent
        .split('\n')
        .map(line => {
          const trimmed = line.trim();
          if (trimmed.startsWith('ZKDID_MASTER_PUBLIC_KEY=') || trimmed.startsWith('# ZKDID_MASTER_PUBLIC_KEY=')) {
            return keyLine;
          }
          return line;
        })
        .join('\n');
    } else {
      // Tambahkan baris baru
      if (!envContent.endsWith('\n')) envContent += '\n';
      envContent += `\n# ZK-DID Authority Master Public Key (dari RegistrySystem)\n${keyLine}\n`;
    }

    fs.writeFileSync(envPath, envContent, 'utf-8');

    // Langsung update process.env tanpa restart server
    process.env.ZKDID_MASTER_PUBLIC_KEY = cleaned;

    console.log(`\x1b[92m[ZK-DID] ✅ ZKDID_MASTER_PUBLIC_KEY berhasil diperbarui.\x1b[0m`);
    console.log(`\x1b[90m  Public Key: ${cleaned.slice(0, 32)}...\x1b[0m`);

    return NextResponse.json({
      success: true,
      message: 'ZKDID_MASTER_PUBLIC_KEY berhasil diperbarui di .env dan langsung aktif di memori server.',
      publicKeyPreview: cleaned.slice(0, 32) + '...',
    });
  } catch (error: any) {
    console.error('[ZK-DID] Gagal update master public key:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function GET() {
  const key = process.env.ZKDID_MASTER_PUBLIC_KEY;
  return NextResponse.json({
    configured: !!key,
    publicKeyPreview: key ? key.slice(0, 32) + '...' : null,
    publicKeyLength: key ? key.length : 0,
  });
}
