/**
 * PATCH /api/vote/snark-proof-update
 *
 * Endpoint internal: dipanggil oleh background Groth16 generator di client
 * setelah proof selesai dibuat, untuk menyimpan hasilnya ke transaksi yang sudah ada.
 *
 * Ini BUKAN endpoint publik — hanya dipanggil oleh browser voter itu sendiri.
 * Tidak ada auth khusus karena data proof tidak sensitif (bisa diverifikasi publik).
 */

import { NextResponse } from 'next/server';
import { updateSnarkProof } from '@/lib/mockDb';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { txHash, proof, status } = body;

    if (!txHash || typeof txHash !== 'string') {
      return NextResponse.json({ success: false, message: 'txHash wajib diisi' }, { status: 400 });
    }
    if (!['done', 'failed'].includes(status)) {
      return NextResponse.json({ success: false, message: 'status harus "done" atau "failed"' }, { status: 400 });
    }

    const updated = updateSnarkProof(txHash, proof ?? null, status);

    if (!updated) {
      return NextResponse.json(
        { success: false, message: `Transaksi ${txHash.substring(0, 12)} tidak ditemukan` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `SNARK proof disimpan untuk txHash ${txHash.substring(0, 12)}... → ${status}`,
    });

  } catch (error: any) {
    console.error('[PATCH /api/vote/snark-proof-update]', error.message);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
