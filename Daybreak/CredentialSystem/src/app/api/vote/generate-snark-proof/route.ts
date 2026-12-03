/**
 * POST /api/vote/generate-snark-proof
 *
 * Generate Groth16 ZK-SNARK proof di SERVER (Node.js), bukan di browser.
 *
 * OPTIMASI:
 * - WASM + ZKEY di-cache sebagai Uint8Array di memory setelah load pertama
 *   → eliminasi disk I/O per request (depth=10: ~4MB setiap kali)
 * - Dynamic imports di-cache di module level
 *   → eliminasi re-load ESM module per request
 *
 * PRIVASI: voterSecret hanya di-hash, tidak disimpan di server.
 */

import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';

export const dynamic = 'force-dynamic';

const PROOF_TIMEOUT_MS = 60_000;
const ARTIFACTS_DIR = path.join(process.cwd(), 'public', 'snark-artifacts');

// ── In-memory cache untuk circuit artifacts ──────────────────────────────────
// Key: depth number. Value: { wasm: Uint8Array, zkey: Uint8Array }
// Di-load dari disk sekali, lalu reused untuk semua request berikutnya.
const artifactCache = new Map<number, { wasm: Uint8Array; zkey: Uint8Array }>();

// ── Cache modul Semaphore (ESM dynamic import sekali saja) ───────────────────
let _semaphoreModules: {
  Identity: any;
  Group: any;
  generateProof: any;
} | null = null;

async function getSemaphoreModules() {
  if (!_semaphoreModules) {
    const [identityMod, groupMod, proofMod] = await Promise.all([
      import('@semaphore-protocol/identity'),
      import('@semaphore-protocol/group'),
      import('@semaphore-protocol/proof'),
    ]);
    _semaphoreModules = {
      Identity: identityMod.Identity,
      Group: groupMod.Group,
      generateProof: proofMod.generateProof,
    };
    console.log('[generate-snark-proof] ✅ Semaphore modules cached');
  }
  return _semaphoreModules;
}

/**
 * Load circuit artifacts dari filesystem dan simpan ke cache memory.
 * Request berikutnya langsung pakai buffer dari RAM — tidak baca disk lagi.
 */
async function getArtifacts(depth: number): Promise<{ wasm: Uint8Array; zkey: Uint8Array }> {
  if (artifactCache.has(depth)) {
    return artifactCache.get(depth)!;
  }

  const wasmPath = path.join(ARTIFACTS_DIR, `semaphore-${depth}.wasm`);
  const zkeyPath = path.join(ARTIFACTS_DIR, `semaphore-${depth}.zkey`);

  if (!fs.existsSync(wasmPath) || !fs.existsSync(zkeyPath)) {
    throw new Error(`Circuit artifacts tidak ditemukan untuk depth=${depth}. Jalankan: npm run snark:setup`);
  }

  const t0 = Date.now();
  const [wasmBuf, zkeyBuf] = await Promise.all([
    fs.promises.readFile(wasmPath),
    fs.promises.readFile(zkeyPath),
  ]);

  const artifacts = {
    wasm: new Uint8Array(wasmBuf),
    zkey: new Uint8Array(zkeyBuf),
  };

  artifactCache.set(depth, artifacts);

  const sizeMB = ((wasmBuf.length + zkeyBuf.length) / 1024 / 1024).toFixed(1);
  console.log(`[generate-snark-proof] ✅ Cached artifacts depth=${depth} (${sizeMB}MB) in ${Date.now() - t0}ms`);

  return artifacts;
}

export async function POST(request: Request) {
  const startTime = Date.now();

  try {
    const body = await request.json();
    const { voterSecret, groupCommitments, electionId, candidateIds } = body;

    // Validasi input
    if (!voterSecret || typeof voterSecret !== 'string') {
      return NextResponse.json({ success: false, message: 'voterSecret wajib diisi' }, { status: 400 });
    }
    if (!Array.isArray(groupCommitments) || groupCommitments.length === 0) {
      return NextResponse.json({ success: false, message: 'groupCommitments kosong' }, { status: 400 });
    }
    if (!electionId || !Array.isArray(candidateIds)) {
      return NextResponse.json({ success: false, message: 'electionId dan candidateIds wajib diisi' }, { status: 400 });
    }

    const memberCount = groupCommitments.length;
    const merkleTreeDepth = Math.max(1, Math.ceil(Math.log2(memberCount + 1)));

    console.log(`[generate-snark-proof] Spawning ZK-SNARK worker thread (depth=${merkleTreeDepth}, members=${memberCount})...`);

    // Spawning Node.js Worker Thread
    const { Worker } = await import('worker_threads');
    
    // Path ke worker.js
    const workerPath = path.join(process.cwd(), 'src', 'utils', 'snarkProverWorker.js');

    const runWorker = () => {
      return new Promise<any>((resolve, reject) => {
        const worker = new Worker(workerPath, {
          workerData: {
            voterSecret,
            groupCommitments,
            electionId,
            candidateIds,
            merkleTreeDepth
          }
        });

        worker.on('message', (msg) => {
          if (msg.success) {
            resolve(msg.proof);
          } else {
            reject(new Error(msg.error));
          }
        });

        worker.on('error', (err) => reject(err));
        worker.on('exit', (code) => {
          if (code !== 0) {
            reject(new Error(`Worker stopped with exit code ${code}`));
          }
        });
      });
    };

    const workerPromise = runWorker();
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Worker timeout setelah ${PROOF_TIMEOUT_MS / 1000}s`)), PROOF_TIMEOUT_MS)
    );

    const proof = await Promise.race([workerPromise, timeoutPromise]);
    const totalMs = Date.now() - startTime;

    console.log(`[generate-snark-proof] ✅ Groth16 worker thread finished in ${totalMs}ms`);

    return NextResponse.json({
      success: true,
      proof: {
        points: proof.points,
        publicSignals: proof.publicSignals,
        merkleTreeDepth: proof.merkleTreeDepth,
        merkleTreeRoot: proof.merkleTreeRoot,
        semaphoreNullifier: proof.semaphoreNullifier,
        message: proof.message,
        scope: proof.scope,
        provingTimeMs: totalMs,
        pi_a: [(proof.points as string[])[0] || '0', (proof.points as string[])[1] || '0'],
        pi_b: [
          [(proof.points as string[])[2] || '0', (proof.points as string[])[3] || '0'],
          [(proof.points as string[])[4] || '0', (proof.points as string[])[5] || '0'],
        ],
        pi_c: [(proof.points as string[])[6] || '0', (proof.points as string[])[7] || '0'],
      },
    });

  } catch (error: any) {
    const totalMs = Date.now() - startTime;
    console.error(`[generate-snark-proof] ❌ Worker Thread Error (${totalMs}ms):`, error.message);
    return NextResponse.json(
      { success: false, message: error.message, provingTimeMs: totalMs },
      { status: 500 }
    );
  }
}
