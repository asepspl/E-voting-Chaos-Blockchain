import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { proxyToBooth } from '@/utils/boothProxy';

export async function POST(request: NextRequest) {
  try {
    // 1. Muat ulang .env lokal RegistrySystem ke memori
    const envPath = path.resolve(process.cwd(), '.env');
    const updatedKeys: string[] = [];

    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const lines = content.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
          const eqIdx = trimmed.indexOf('=');
          const key = trimmed.substring(0, eqIdx).trim();
          let val = trimmed.substring(eqIdx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.substring(1, val.length - 1);
          }
          // Only update if value actually changed (avoid noise)
          if (process.env[key] !== val) {
            updatedKeys.push(key);
          }
          process.env[key] = val;
        }
      }
      console.log('[reload-env] ✅ RegistrySystem env reloaded! Updated keys:', updatedKeys.length > 0 ? updatedKeys.join(', ') : '(tidak ada perubahan)');
    }

    // 2. Proxy request ke CredentialSystem (Bilik Suara) agar memuat ulang .env miliknya
    try {
      const boothRes = await proxyToBooth('/api/admin/reload-env', request);
      return boothRes;
    } catch (proxyErr: any) {
      // CredentialSystem mungkin offline — tetap return sukses untuk RegistrySystem sendiri
      console.warn('[reload-env] CredentialSystem tidak tersedia:', proxyErr.message);
      return NextResponse.json({
        success: true,
        message: `RegistrySystem env berhasil dimuat ulang. ${updatedKeys.length > 0 ? `Keys diperbarui: ${updatedKeys.join(', ')}` : 'Tidak ada perubahan baru.'} CredentialSystem tidak tersedia (offline).`,
        updatedKeys,
      });
    }
  } catch (err: any) {
    console.error('Error in RegistrySystem reload-env:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

