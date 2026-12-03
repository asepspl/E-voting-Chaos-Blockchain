#!/usr/bin/env node
/**
 * Download Semaphore Groth16 circuit artifacts (WASM + ZKEY) ke /public/snark-artifacts/
 *
 * Jalankan satu kali sebelum dev/production:
 *   node scripts/download-snark-artifacts.js
 *
 * File-file ini TIDAK di-commit ke git (ada di .gitignore).
 * Tanpa file ini, browser akan fallback ke PSE CDN saat generate proof
 * yang bisa lambat atau gagal jika tidak ada koneksi internet.
 *
 * Version: sesuai @semaphore-protocol/proof v4.14.3 yang menggunakan artifacts 4.13.0
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const BASE_URL = 'https://snark-artifacts.pse.dev/semaphore/4.13.0';
const OUT_DIR = path.join(__dirname, '..', 'public', 'snark-artifacts');

// Depth 1-20 mencakup semua ukuran group:
// depth 1 = 1 voter, depth 10 = ~1000 voter, depth 17 = ~100k voter
const MAX_DEPTH = 20;

function download(url, dest) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(dest)) {
      const sizeMB = (fs.statSync(dest).size / 1024 / 1024).toFixed(2);
      console.log(`  ✓ ${path.basename(dest)} (${sizeMB}MB) — sudah ada, skip`);
      return resolve();
    }

    const file = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode === 404) {
        file.close();
        fs.unlinkSync(dest);
        return reject(new Error(`404 Not Found: ${url}`));
      }
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        const sizeMB = (fs.statSync(dest).size / 1024 / 1024).toFixed(2);
        console.log(`  ✓ ${path.basename(dest)} (${sizeMB}MB)`);
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

async function main() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  console.log(`\n🔽 Downloading Semaphore circuit artifacts → public/snark-artifacts/`);
  console.log(`   Source : ${BASE_URL}`);
  console.log(`   Depths : 1–${MAX_DEPTH}\n`);

  let success = 0;
  let failed = 0;

  for (let d = 1; d <= MAX_DEPTH; d++) {
    console.log(`[depth ${d}]`);
    try {
      await download(`${BASE_URL}/semaphore-${d}.wasm`, path.join(OUT_DIR, `semaphore-${d}.wasm`));
      await download(`${BASE_URL}/semaphore-${d}.zkey`, path.join(OUT_DIR, `semaphore-${d}.zkey`));
      success++;
    } catch (err) {
      console.warn(`  ⚠ depth ${d}: ${err.message}`);
      failed++;
    }
  }

  const total = (
    fs.readdirSync(OUT_DIR)
      .reduce((acc, f) => acc + fs.statSync(path.join(OUT_DIR, f)).size, 0)
    / 1024 / 1024
  ).toFixed(1);

  console.log(`\n✅ Selesai: ${success} depth berhasil${failed ? `, ${failed} gagal` : ''}`);
  console.log(`   Total size: ${total}MB\n`);

  // Referensi depth yang diperlukan per jumlah voter
  console.log('📊 Referensi depth berdasarkan jumlah voter:');
  [[1,'1'],[3,'2-3'],[5,'3'],[10,'4'],[20,'5'],[50,'6'],[100,'7'],
   [500,'9'],[1000,'10'],[2000,'11'],[5000,'13'],[10000,'14'],[100000,'17']
  ].forEach(([voters, depth]) => {
    console.log(`   ${String(voters).padStart(7)} voter → semaphore-${depth}`);
  });
  console.log('');
}

main().catch(console.error);
