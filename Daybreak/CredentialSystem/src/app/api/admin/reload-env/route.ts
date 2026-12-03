import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function POST() {
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const lines = content.split(/\r?\n/);
      
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
          const eqIdx = trimmed.indexOf('=');
          const key = trimmed.substring(0, eqIdx).trim();
          let val = trimmed.substring(eqIdx + 1).trim();
          
          // Hapus tanda kutip jika ada
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.substring(1, val.length - 1);
          }
          
          process.env[key] = val;
        }
      }
      
      console.log('[reload-env] ✅ Environment variables successfully reloaded in CredentialSystem memory!');
      return NextResponse.json({ 
        success: true, 
        message: 'Konfigurasi .env Bilik Suara berhasil dimuat ulang ke memori!' 
      });
    }
    return NextResponse.json({ success: false, message: 'Berkas .env tidak ditemukan.' }, { status: 404 });
  } catch (err: any) {
    console.error('Error reloading env in CredentialSystem:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
