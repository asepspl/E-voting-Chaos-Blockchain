#!/usr/bin/env node
/**
 * ZK-DID Authority — Master Key Manager (CLI)
 *
 * Jalankan dari direktori RegistrySystem:
 *   npx tsx scripts/set-zkdid-key.ts
 *
 * Menu:
 *   [1] Generate Master Key Baru
 *   [2] Ganti Master Key (paste dari backup)
 *   [3] Exit
 *
 * KEAMANAN: Jalankan HANYA di server produksi via SSH, bukan dari browser.
 */

import fs from 'fs';
import path from 'path';
import readline from 'readline';

const ENV_PATH = path.resolve(process.cwd(), '.env');
const SK_LEN = 8064; // ml_dsa65 secretKey = 4032 bytes = 8064 hex chars
const PK_LEN = 3904; // ml_dsa65 publicKey = 1952 bytes = 3904 hex chars

// ─── I/O Helper ──────────────────────────────────────────────────────────────
function ask(prompt: string): Promise<string> {
  const iface = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => iface.question(prompt, ans => { iface.close(); resolve(ans.trim()); }));
}

const CREDENTIAL_ENV_PATH = path.resolve(process.cwd(), '..', 'CredentialSystem', '.env');

// ─── .env Helpers ────────────────────────────────────────────────────────────
function readEnv(): string {
  return fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf-8') : '';
}

function readCredentialEnv(): string {
  return fs.existsSync(CREDENTIAL_ENV_PATH) ? fs.readFileSync(CREDENTIAL_ENV_PATH, 'utf-8') : '';
}

function parseKey(content: string, name: string): string | null {
  const m = content.match(new RegExp(`^${name}=([0-9a-fA-F]+)`, 'm'));
  return m?.[1]?.trim() ?? null;
}

function writeKeys(sk: string, pk: string): void {
  const timestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB';
  
  // 1. Tulis ke RegistrySystem/.env
  let cRegistry = readEnv();
  cRegistry = cRegistry.split(/\r?\n/)
    .filter(l => !l.startsWith('ZKDID_MASTER_SECRET_KEY=') && !l.startsWith('ZKDID_MASTER_PUBLIC_KEY=') && !l.startsWith('# ZK-DID Authority'))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
  cRegistry += `\n\n# ZK-DID Authority Master Keypair — Terakhir Diperbarui: ${timestamp}\n`;
  cRegistry += `ZKDID_MASTER_PUBLIC_KEY=${pk}\n`;
  cRegistry += `ZKDID_MASTER_SECRET_KEY=${sk}\n`;
  fs.writeFileSync(ENV_PATH, cRegistry, 'utf-8');

  // 2. Tulis ke CredentialSystem/.env (jika folder/file ada)
  if (fs.existsSync(path.dirname(CREDENTIAL_ENV_PATH))) {
    let cCredential = readCredentialEnv();
    cCredential = cCredential.split(/\r?\n/)
      .filter(l => !l.startsWith('ZKDID_MASTER_PUBLIC_KEY=') && !l.startsWith('# ZK-DID Authority'))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd();
    cCredential += `\n\n# ZK-DID Authority Master Public Key — Terakhir Diperbarui: ${timestamp}\n`;
    cCredential += `ZKDID_MASTER_PUBLIC_KEY=${pk}\n`;
    fs.writeFileSync(CREDENTIAL_ENV_PATH, cCredential, 'utf-8');
    console.log(`  [Auto-Sync] Sukses menulis Public Key ke CredentialSystem/.env`);
  } else {
    console.log('  [Auto-Sync] Warning: Folder CredentialSystem tidak ditemukan di tingkat folder yang sama.');
  }
}

// ─── Status ───────────────────────────────────────────────────────────────────
function showStatus(): void {
  const c = readEnv();
  const sk = parseKey(c, 'ZKDID_MASTER_SECRET_KEY');
  const pk = parseKey(c, 'ZKDID_MASTER_PUBLIC_KEY');
  const ok = sk?.length === SK_LEN && pk?.length === PK_LEN;
  
  // Baca timestamp dari komentar env
  const timeMatch = c.match(/# ZK-DID Authority Master Keypair — Terakhir Diperbarui: (.*)$/m);
  const lastUpdated = timeMatch ? timeMatch[1].trim() : 'Tidak diketahui';

  console.log('─── Status Kunci ────────────────────────────────────────────');
  if (ok) {
    console.log(`  Status         : Terkonfigurasi`);
    console.log(`  Terakhir Update: ${lastUpdated}`);
    console.log(`  SK             : ${sk!.slice(0, 16)}...${sk!.slice(-8)}  (${sk!.length} hex chars)`);
    console.log(`  PK             : ${pk!.slice(0, 16)}...${pk!.slice(-8)}  (${pk!.length} hex chars)`);
  } else {
    console.log('  Status         : Belum terkonfigurasi atau kunci tidak valid');
  }
  console.log('─────────────────────────────────────────────────────────────\n');
}

// ─── Opsi 1: Generate Keypair Baru ───────────────────────────────────────────
async function opsiGenerate(): Promise<void> {
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('  OPSI 1 — Generate Master Key Baru');
  console.log('═══════════════════════════════════════════════════════════════\n');
  console.log('  PERINGATAN: Keypair baru akan MEMBATALKAN semua Verifiable');
  console.log('  Credential voter yang sudah ada. Semua voter perlu diproses');
  console.log('  ulang dari halaman Input Data RegistrySystem.\n');

  const confirm = await ask('  Ketik "YA" untuk konfirmasi: ');
  if (confirm !== 'YA') { console.log('\n  Dibatalkan.\n'); return; }

  console.log('\n  Generating ML-DSA-65 keypair...');
  try {
    const { ml_dsa65 } = await import('@noble/post-quantum/ml-dsa.js' as string) as any;
    const kp = ml_dsa65.keygen();
    const sk = Buffer.from(kp.secretKey).toString('hex');
    const pk = Buffer.from(kp.publicKey).toString('hex');

    console.log(`\n  Keypair berhasil digenerate!`);
    console.log(`  SK: ${sk.length} hex chars  |  PK: ${pk.length} hex chars\n`);

    const save = await ask('  Simpan ke kedua file .env otomatis? (yes/no): ');
    if (save.toLowerCase() !== 'yes') { console.log('\n  Tidak disimpan.\n'); return; }

    writeKeys(sk, pk);
    console.log(`\n  Disimpan ke RegistrySystem/.env & CredentialSystem/.env`);
    console.log('\n  Langkah selanjutnya:');
    console.log('  1. Restart server atau panggil /api/admin/reload-env');
    console.log('  2. Proses ulang semua voter dari halaman Input Data\n');
  } catch (e: any) {
    console.error('\n  Gagal:', e.message);
    console.error('  Coba: npm install @noble/post-quantum\n');
  }
}

// ─── Opsi 2: Ganti Key (paste dari backup) ───────────────────────────────────
async function opsiGanti(): Promise<void> {
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('  OPSI 2 — Ganti Master Key');
  console.log('═══════════════════════════════════════════════════════════════\n');
  console.log('  Metode Input:');
  console.log('  [1] Paste langsung ke terminal (hati-hati terpotong di Windows)');
  console.log('  [2] Baca dari file teks (Sangat Direkomendasikan untuk kunci panjang)\n');

  const method = await ask('  Pilih metode input (1/2): ');
  let sk = '';

  if (method === '2') {
    console.log('\n  Cara penggunaan:');
    console.log('  1. Buat file bernama "temp_key.txt" di direktori RegistrySystem.');
    console.log('  2. Tempelkan (paste) Secret Key lengkap Anda ke file tersebut.');
    console.log('  3. Simpan file tersebut.\n');
    await ask('  Tekan [Enter] jika file "temp_key.txt" sudah siap...');

    const tempPath = path.resolve(process.cwd(), 'temp_key.txt');
    if (!fs.existsSync(tempPath)) {
      console.error('\n  Error: File temp_key.txt tidak ditemukan.\n');
      return;
    }
    sk = fs.readFileSync(tempPath, 'utf-8').trim();
    // Hapus file setelah dibaca demi keamanan
    try { fs.unlinkSync(tempPath); } catch {}
  } else {
    console.log(`\n  Paste Master Secret Key (${SK_LEN} hex chars) di bawah:`);
    sk = await ask('  Secret Key: ');
  }

  // Bersihkan prefix/suffix jika terikut saat disalin (contoh: "ZKDID_MASTER_SECRET_KEY=xxx" atau "Secret Key: xxx")
  sk = sk.replace(/^(ZKDID_MASTER_SECRET_KEY|Secret Key|SK)\s*[:=]\s*/i, '').trim();

  if (!/^[0-9a-fA-F]+$/.test(sk)) { 
    console.error('\n  Kunci mengandung karakter non-hex.\n'); 
    return; 
  }
  
  if (sk.length !== SK_LEN) { 
    console.error(`\n  Panjang tidak valid: ${sk.length} chars (harus ${SK_LEN}).`);
    if (sk.length === PK_LEN) {
      console.error('  Analisis: Panjang 3904 adalah panjang PUBLIC KEY. Anda mungkin salah menyalin Public Key sebagai Secret Key.\n');
    } else {
      console.error('  Tip: Terminal Windows cmd.exe terkadang memotong teks yang terlalu panjang. Gunakan Metode 2 (Baca dari file teks).\n');
    }
    return; 
  }

  console.log('\n  Format Secret Key valid.');

  // Cek public key yang ada
  const existingPk = parseKey(readEnv(), 'ZKDID_MASTER_PUBLIC_KEY');
  let pk = '';

  if (existingPk?.length === PK_LEN) {
    console.log('  Memverifikasi pasangan kunci...');
    try {
      const { ml_dsa65 } = await import('@noble/post-quantum/ml-dsa.js' as string) as any;
      const msg = new TextEncoder().encode('zkdid-verify');
      const sig = ml_dsa65.sign(new Uint8Array(Buffer.from(sk, 'hex')), msg);
      const valid = ml_dsa65.verify(new Uint8Array(Buffer.from(existingPk, 'hex')), msg, sig);
      if (valid) {
        console.log('  Secret key cocok dengan public key yang ada.');
        pk = existingPk;
      } else {
        console.log('  Secret key TIDAK cocok dengan public key yang tersimpan!');
        pk = await inputPublicKey();
        if (!pk) return;
      }
    } catch (e: any) {
      console.log('  Tidak bisa verifikasi otomatis, gunakan public key yang ada.');
      pk = existingPk;
    }
  } else {
    console.log(`\n  Public key belum ada. Masukkan public key (${PK_LEN} hex chars):\n`);
    pk = await inputPublicKey();
    if (!pk) return;
  }

  const confirm = await ask('\n  Simpan ke kedua file .env otomatis? (yes/no): ');
  if (confirm.toLowerCase() !== 'yes') { console.log('\n  Dibatalkan.\n'); return; }

  writeKeys(sk, pk);
  console.log(`\n  Disimpan ke RegistrySystem/.env & CredentialSystem/.env`);
  console.log('\n  Langkah selanjutnya:');
  console.log('  1. Restart server atau panggil /api/admin/reload-env');
  console.log('  2. Verifikasi di Settings > Keamanan > Master Key Authority\n');
}

async function inputPublicKey(): Promise<string> {
  const pk = await ask('  Public Key: ');
  if (!/^[0-9a-fA-F]+$/.test(pk) || pk.length !== PK_LEN) {
    console.error(`\n  Public key tidak valid (panjang: ${pk.length}, harus: ${PK_LEN}).\n`);
    return '';
  }
  return pk;
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main(): Promise<void> {
  console.clear();
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║         ZK-DID Authority — Master Key Manager            ║');
  console.log('║         Kriptografi: ML-DSA-65 (Post-Quantum)            ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  let running = true;
  while (running) {
    showStatus();
    console.log('  [1] Generate Master Key Baru');
    console.log('  [2] Ganti Master Key (paste dari backup)');
    console.log('  [3] Exit\n');

    const choice = await ask('Pilih opsi (1/2/3): ');

    switch (choice) {
      case '1': await opsiGenerate(); break;
      case '2': await opsiGanti();    break;
      case '3': running = false; console.log('\n  Keluar.\n'); break;
      default:  console.log('\n  Pilihan tidak valid. Ketik 1, 2, atau 3.\n');
    }

    if (running && choice !== '3') {
      const back = await ask('Kembali ke menu? (yes/no): ');
      if (back.toLowerCase() !== 'yes') { running = false; console.log('\n  Keluar.\n'); }
      else { console.clear(); }
    }
  }
  process.exit(0);
}

main().catch(e => { console.error('\nFatal:', e.message); process.exit(1); });

