/**
 * Semaphore Protocol Groth16 Prover
 *
 * Proof generation dijalankan di SERVER (Node.js) melalui API /api/vote/generate-snark-proof.
 *
 * ALASAN server-side:
 * - ThirdwebProvider meng-inject CSP header yang memblokir blob: Web Worker di browser
 * - Node.js tidak punya CSP — snarkjs + WASM bebas berjalan
 * - Circuit files dibaca dari filesystem (/public/snark-artifacts/) tanpa fetch
 */

import type { SemaphoreProofPayload } from './zkProver';

/**
 * Generate Groth16 ZK-SNARK proof via server API.
 *
 * Mengirim voterSecret + groupCommitments ke /api/vote/generate-snark-proof
 * yang menjalankan snarkjs di Node.js (bebas CSP).
 *
 * @param voterSecret - Secret deterministik (sha256(chaosSalt + tpsId))
 * @param groupCommitments - Array bigint commitment semua voter terdaftar
 * @param electionId - ID pemilu sebagai "scope" proof
 * @param candidateIds - ID kandidat yang dipilih sebagai "message"
 * @returns SemaphoreProofPayload dengan proof Groth16 nyata
 */
export async function generateSemaphoreProof(
  voterSecret: string,
  groupCommitments: bigint[],
  electionId: string,
  candidateIds: number[]
): Promise<SemaphoreProofPayload> {
  const start = Date.now();

  // Log identity commitment client-side untuk transparansi (tanpa menjalankan snarkjs di browser)
  try {
    const { Identity } = await import('@semaphore-protocol/identity');
    const identity = new Identity(voterSecret);
    console.log(`[ZK-SNARK/Semaphore] Identity commitment: ${identity.commitment.toString().substring(0, 20)}...`);
    console.log(`[ZK-SNARK/Semaphore] Group size: ${groupCommitments.length} members`);
    const depth = Math.max(1, Math.ceil(Math.log2(groupCommitments.length + 1)));
    console.log(`[ZK-SNARK/Semaphore] merkleTreeDepth: ${depth} (${groupCommitments.length} members)`);
  } catch {
    // tidak kritis — hanya logging
  }

  console.log(`[ZK-SNARK/Semaphore] Mengirim proof request ke server (bebas CSP)...`);

  // Kirim ke server API — snarkjs + WASM berjalan di Node.js, tidak ada CSP
  const res = await fetch('/api/vote/generate-snark-proof', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voterSecret,
      // bigint tidak bisa di-serialize JSON langsung → convert ke string
      groupCommitments: groupCommitments.map(c => c.toString()),
      electionId,
      candidateIds,
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(`Server proof failed: ${errData.message}`);
  }

  const data = await res.json();
  if (!data.success) {
    throw new Error(`Server proof error: ${data.message}`);
  }

  const proof = data.proof as SemaphoreProofPayload;
  const provingTimeMs = Date.now() - start;

  console.log(`[ZK-SNARK/Semaphore] ✅ Groth16 proof generated (server) in ${provingTimeMs}ms`);
  console.log(`[ZK-SNARK/Semaphore]   Nullifier: ${proof.semaphoreNullifier?.substring(0, 20)}...`);

  return { ...proof, provingTimeMs };
}


/**
 * Verifikasi Semaphore Groth16 proof di client-side.
 */
export async function verifySemaphoreProofClient(
  proofPayload: SemaphoreProofPayload
): Promise<boolean> {
  try {
    const { verifyProof } = await import('@semaphore-protocol/proof');
    const proof = {
      merkleTreeDepth: proofPayload.merkleTreeDepth,
      merkleTreeRoot: proofPayload.merkleTreeRoot || proofPayload.publicSignals[0] || '0',
      nullifier: proofPayload.semaphoreNullifier,
      message: proofPayload.message || proofPayload.publicSignals[2] || '0',
      scope: proofPayload.scope || proofPayload.publicSignals[3] || '0',
      points: proofPayload.points as any,
    };
    return await verifyProof(proof);
  } catch (err: any) {
    console.error('[ZK-SNARK/Semaphore] Client verification failed:', err.message);
    return false;
  }
}

/**
 * Ambil semua identity commitments voter dari server.
 */
export async function fetchGroupCommitments(tpsId: number): Promise<bigint[]> {
  try {
    const res = await fetch(`/api/vote/group-commitments?tpsId=${tpsId}`);
    const data = await res.json();
    if (data.success && Array.isArray(data.commitments)) {
      return data.commitments.map((c: string) => BigInt(c));
    }
    return [];
  } catch {
    return [];
  }
}
