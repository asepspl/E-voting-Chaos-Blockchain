/**
 * snarkProverWorker.js
 *
 * Node.js Worker Thread untuk menjalankan Groth16 ZK-SNARK proof generation.
 *
 * Memindahkan komputasi berat (MSM/NTT) keluar dari event loop utama Next.js
 * agar server tetap responsif (tidak freeze) saat memproses transaksi voting baru.
 */

const { parentPort, workerData } = require('worker_threads');
const path = require('path');
const fs = require('fs');

async function run() {
  const { voterSecret, groupCommitments, electionId, candidateIds, merkleTreeDepth } = workerData;

  try {
    // Dynamic imports di dalam worker
    const { Identity } = await import('@semaphore-protocol/identity');
    const { Group } = await import('@semaphore-protocol/group');
    const { generateProof } = await import('@semaphore-protocol/proof');
    const crypto = await import('crypto');

    // 1. Buat Identity
    const identity = new Identity(voterSecret);

    // 2. Buat Group
    const commitmentsBigInt = groupCommitments.map((c) => BigInt(c));
    const group = new Group(commitmentsBigInt);

    if (!group.members.some((m) => m === identity.commitment)) {
      group.addMember(identity.commitment);
    }

    // 3. Hash message & scope
    const msgHex = crypto.default
      .createHash('sha256')
      .update(candidateIds.join(','))
      .digest('hex')
      .substring(0, 62);
    const message = BigInt('0x' + msgHex || '1');

    const scopeHex = crypto.default
      .createHash('sha256')
      .update(electionId)
      .digest('hex')
      .substring(0, 62);
    const scope = BigInt('0x' + scopeHex || '1');

    // 4. Resolve circuit artifacts
    const artifactsDir = path.join(process.cwd(), 'public', 'snark-artifacts');
    const wasmPath = path.join(artifactsDir, `semaphore-${merkleTreeDepth}.wasm`);
    const zkeyPath = path.join(artifactsDir, `semaphore-${merkleTreeDepth}.zkey`);

    if (!fs.existsSync(wasmPath) || !fs.existsSync(zkeyPath)) {
      throw new Error(`Circuit artifacts tidak ditemukan untuk depth=${merkleTreeDepth}`);
    }

    const wasmBuf = fs.readFileSync(wasmPath);
    const zkeyBuf = fs.readFileSync(zkeyPath);

    const snarkArtifacts = {
      wasm: new Uint8Array(wasmBuf),
      zkey: new Uint8Array(zkeyBuf),
    };

    // 5. Generate Proof
    const proof = await generateProof(identity, group, message, scope, merkleTreeDepth, snarkArtifacts);

    // Kirim hasil kembali ke main thread
    parentPort.postMessage({
      success: true,
      proof: {
        points: proof.points,
        publicSignals: [
          proof.merkleTreeRoot.toString(),
          proof.nullifier.toString(),
          proof.message.toString(),
          proof.scope.toString(),
        ],
        merkleTreeDepth: proof.merkleTreeDepth,
        merkleTreeRoot: proof.merkleTreeRoot.toString(),
        semaphoreNullifier: proof.nullifier.toString(),
        message: proof.message.toString(),
        scope: proof.scope.toString(),
      }
    });

  } catch (error) {
    parentPort.postMessage({
      success: false,
      error: error.message
    });
  }
}

run();
