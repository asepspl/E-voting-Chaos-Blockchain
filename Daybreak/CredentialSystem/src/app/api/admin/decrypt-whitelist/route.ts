import { NextResponse } from 'next/server';
import { decryptData } from '@/utils/cryptoUtils';

export async function POST(request: Request) {
  try {
    const { encryptedData, password } = await request.json();
    if (!encryptedData || !password) {
      return NextResponse.json({ success: false, message: 'Data terenkripsi dan password harus diisi' }, { status: 400 });
    }

    const decrypted = await decryptData(encryptedData, password);
    const parsed = JSON.parse(decrypted);

    // If it is the signedPayload structure, the actual list is under 'data'
    // parsed.mode = 'STANDARD' | 'CHAOS' | 'TESTING' — dari RegistrySystem input-data/page.tsx L1550
    const whitelist = parsed.data ? parsed.data : parsed;
    const saltMode: 'STANDARD' | 'CHAOS' | 'TESTING' | undefined = parsed.mode ?? undefined;

    return NextResponse.json({ success: true, whitelist, saltMode });
  } catch (error: any) {
    console.error('Error in /api/admin/decrypt-whitelist:', error);
    return NextResponse.json({ success: false, message: `Gagal mendekripsi: ${error.message}` }, { status: 400 });
  }
}
