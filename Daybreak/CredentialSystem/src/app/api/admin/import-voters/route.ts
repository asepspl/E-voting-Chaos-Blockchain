import { NextResponse } from 'next/server';
import { registerUser } from '@/lib/mockDb';
import { generateDeterministicPQCKeyPair } from '@/utils/cryptoUtils';

export async function POST(request: Request) {
  try {
    const { nik, nama, voterLeaf, authAddress, salt, chaosSalt } = await request.json();
    const activeSalt = salt || chaosSalt;
    if (!nik || !nama || !voterLeaf || !activeSalt) {
      return NextResponse.json({ success: false, message: 'Data tidak lengkap (salt/chaosSalt wajib).' }, { status: 400 });
    }

    // Use pseudo NIK derived from voterLeaf
    const pseudoNik = voterLeaf.slice(2, 18);
    const keys = await generateDeterministicPQCKeyPair(pseudoNik, voterLeaf, activeSalt);
    registerUser(pseudoNik, nama, keys.publicKey, authAddress, activeSalt);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error in /api/admin/import-voters:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
