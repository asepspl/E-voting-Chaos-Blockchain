import { NextResponse } from 'next/server';
import { getUserByNik, registerUser } from '@/lib/mockDb';
import { checkRateLimit, rateLimitHeaders, RATE_CONFIGS, getClientIp } from '@/lib/rateLimit';

export async function POST(request: Request) {
  try {

    const ip = getClientIp(request);
    const rl = checkRateLimit('register', ip, RATE_CONFIGS.register);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: 'Terlalu banyak permintaan. Coba lagi dalam 1 menit.' },
        { status: 429, headers: rateLimitHeaders(rl, RATE_CONFIGS.register.maxRequests) }
      );
    }

    const contentLength = parseInt(request.headers.get('content-length') ?? '0', 10);
    if (contentLength > 1048576) {
      return NextResponse.json(
        { success: false, message: 'Payload terlalu besar. Maksimal 1 MB.' },
        { status: 413 }
      );
    }

    const body = await request.json();
    const { nik, nama, publicKey } = body;

    if (!nik || !nama || !publicKey) {
      return NextResponse.json(
        { success: false, message: 'Parameter NIK, nama, dan publicKey wajib diisi.' },
        { status: 400 }
      );
    }

    if (!/^\d{16}$/.test(nik)) {
      return NextResponse.json(
        { success: false, message: 'Format NIK tidak valid. NIK harus terdiri dari 16 digit angka.' },
        { status: 400 }
      );
    }

    if (typeof nama !== 'string' || nama.trim().length < 2 || nama.trim().length > 100) {
      return NextResponse.json(
        { success: false, message: 'Nama tidak valid. Nama harus antara 2-100 karakter.' },
        { status: 400 }
      );
    }

    if (!/^[0-9a-fA-F]{3904}$/.test(publicKey)) {
      return NextResponse.json(
        { success: false, message: 'Format Public Key tidak valid. Harus berupa hex string ML-DSA-65 (3904 karakter).' },
        { status: 400 }
      );
    }

    const existingUser = getUserByNik(nik);
    if (existingUser) {
      return NextResponse.json(
        { success: false, message: 'Pengguna dengan NIK ini sudah terdaftar.' },
        { status: 409 }
      );
    }

    const newUser = registerUser(nik.trim(), nama.trim(), publicKey);

    return NextResponse.json(
      {
        success: true,
        message: 'Registrasi berhasil. Public Key PQC telah disimpan.',
        user: { nik: newUser.nik, nama: newUser.nama },
      },
      { status: 201 }
    );

  } catch (error: unknown) {

    console.error('Error in /api/register:', error);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan pada server saat registrasi.' },
      { status: 500 }
    );
  }
}
