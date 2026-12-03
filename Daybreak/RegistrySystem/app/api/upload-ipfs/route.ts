import { NextResponse } from "next/server";
import { getClientIp, checkRateLimit, rateLimitHeaders, RATE_CONFIGS } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const PINATA_JWT = process.env.PINATA_JWT;

const IMAGE_MAGIC_BYTES: Array<{ name: string; check: (b: Uint8Array) => boolean }> = [
  { name: "JPEG", check: (b) => b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF },
  { name: "PNG",  check: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47 },
  { name: "GIF",  check: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 },
  { name: "WebP", check: (b) => b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 },
  { name: "BMP",  check: (b) => b[0] === 0x42 && b[1] === 0x4D },
];

export async function POST(request: Request) {
  if (!PINATA_JWT) {
    return NextResponse.json(
      { success: false, message: "PINATA_JWT tidak dikonfigurasi di server." },
      { status: 500 }
    );
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit('upload-ipfs', ip, RATE_CONFIGS.register);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, message: "Terlalu banyak upload. Coba lagi dalam 1 menit." },
      { status: 429, headers: rateLimitHeaders(rl, RATE_CONFIGS.register.maxRequests) }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, message: "Tidak ada file yang dikirim." },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, message: "Ukuran file maksimal 5MB." },
        { status: 413 }
      );
    }

    const fileBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(fileBuffer);

    if (bytes.length < 12) {
      return NextResponse.json(
        { success: false, message: "File terlalu kecil atau tidak valid." },
        { status: 400 }
      );
    }

    const isValidImage = IMAGE_MAGIC_BYTES.some(({ check }) => check(bytes));
    if (!isValidImage) {
      return NextResponse.json(
        { success: false, message: "Hanya file gambar valid yang diizinkan (JPEG, PNG, GIF, WebP, BMP). File yang dikirim bukan gambar." },
        { status: 400 }
      );
    }

    const verifiedBlob = new Blob([fileBuffer], { type: file.type });

    const pinataForm = new FormData();
    pinataForm.append("file", verifiedBlob, file.name);
    pinataForm.append(
      "pinataMetadata",
      JSON.stringify({ name: `kandidat-${Date.now()}-${file.name}` })
    );
    pinataForm.append(
      "pinataOptions",
      JSON.stringify({ cidVersion: 1 })
    );

    const pinataRes = await fetch(
      "https://api.pinata.cloud/pinning/pinFileToIPFS",
      {
        method: "POST",
        headers: { Authorization: `Bearer ${PINATA_JWT}` },
        body: pinataForm,
      }
    );

    if (!pinataRes.ok) {
      const errText = await pinataRes.text();
      console.error("Pinata upload gagal:", errText);
      return NextResponse.json(
        { success: false, message: "Upload ke Pinata gagal. Coba lagi." },
        { status: 502 }
      );
    }

    const pinataData = await pinataRes.json();
    const cid: string = pinataData.IpfsHash;

    return NextResponse.json({ success: true, cid });

  } catch (error: unknown) {
    console.error("Upload IPFS error:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan saat mengupload." },
      { status: 500 }
    );
  }
}
