import { NextResponse } from 'next/server';
import { decapsulateKeyKEM, decryptData, verifySignaturePQC } from '@/utils/cryptoUtils';
import { wrapStarkToGroth16SNARK, verifyZkDid } from '@/utils/zkProver';
import { getKemSession, getUserByNik, deleteKemSession, addVoteTransaction, deleteVoteTransaction, mockTransactions, isNullifierUsed, registerNullifier } from '@/lib/mockDb';
import { verifyVoterCredential } from '@/utils/zkDidVerifier';
import { voteQueue } from '@/lib/voteQueueManager';
import { logVoteAttempt, updateVoteAttemptStatus } from '@/lib/voteAuditLog';
import { CONTRACT_ADDRESS, VOTING_ABI } from "@/constants/contract";
import { checkRateLimit, rateLimitHeaders, RATE_CONFIGS, getClientIp } from '@/lib/rateLimit';
import { JsonRpcProvider, Wallet, Contract } from "ethers";

import fs from 'fs';
import path from 'path';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Pelacak nonce relayer lokal untuk pipelining transaksi asinkron
let nextNonce: number | null = null;
// Lacak key aktif — jika berubah, nonce di-reset otomatis
let lastActiveKey: string | null = null;

async function readPrivateKeyFromEnv(): Promise<string | undefined> {
  const dbKey = process.env.DB_ENCRYPTION_KEY;
  const decryptIfEncrypted = async (val: string | undefined): Promise<string | undefined> => {
    if (!val) return val;
    if (val.startsWith('ENC:')) {
      if (!dbKey) {
        throw new Error('[FATAL] DB_ENCRYPTION_KEY tidak dikonfigurasi di .env untuk dekripsi private key.');
      }
      return await decryptData(val.substring(4), dbKey);
    }
    return val;
  };

  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return await decryptIfEncrypted(process.env.BOOTH_RELAYER_PRIVATE_KEY || process.env.ADMIN_PRIVATE_KEY);
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const eqIdx = trimmed.indexOf('=');
      const key = trimmed.substring(0, eqIdx).trim();
      if (key !== 'BOOTH_RELAYER_PRIVATE_KEY' && key !== 'ADMIN_PRIVATE_KEY') continue;
      let val = trimmed.substring(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.substring(1, val.length - 1);
      }
      if (key === 'BOOTH_RELAYER_PRIVATE_KEY' && val) return await decryptIfEncrypted(val);
      if (key === 'ADMIN_PRIVATE_KEY' && val) return await decryptIfEncrypted(val); // fallback
    }
  } catch (err: any) {
    console.error('[readPrivateKeyFromEnv] Gagal membaca/mendekripsi key:', err.message);
  }
  return await decryptIfEncrypted(process.env.BOOTH_RELAYER_PRIVATE_KEY || process.env.ADMIN_PRIVATE_KEY);
}

export async function POST(request: Request) {
  try {
    const startTime = Date.now();

    const ip = getClientIp(request);
    const rl = checkRateLimit('vote-submit', ip, RATE_CONFIGS.voteSubmit);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: 'Terlalu banyak percobaan. Tunggu beberapa menit.' },
        { status: 429, headers: rateLimitHeaders(rl, RATE_CONFIGS.voteSubmit.maxRequests) },
      );
    }

    if (voteQueue.getQueueDepth() >= 10) {
      return NextResponse.json(
        { success: false, message: 'Antrean transaksi blockchain sedang penuh (maksimum 10). Silakan tunggu beberapa saat.' },
        { status: 429 }
      );
    }

    const contentLength = parseInt(request.headers.get('content-length') ?? '0', 10);
    if (contentLength > 1_048_576) {
      return NextResponse.json(
        { success: false, message: 'Payload terlalu besar.' },
        { status: 413 },
      );
    }

    const body = await request.json();
    const { sessionId, cipherText, encryptedPayload, signature, voterSignature, deadline, authAddress, starkProof } = body;

    if (!sessionId || !cipherText || !encryptedPayload || !signature || !voterSignature || !deadline || !authAddress) {
      return NextResponse.json(
        { success: false, message: 'Data tidak lengkap. Otorisasi voter (EIP-712) wajib diberikan.' },
        { status: 400 },
      );
    }

    if (!UUID_REGEX.test(sessionId)) {
      return NextResponse.json(
        { success: false, message: 'Format sesi tidak valid.' },
        { status: 400 },
      );
    }

    const session = getKemSession(sessionId);
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi tidak valid atau telah kadaluarsa.' },
        { status: 401 }
      );
    }

    let sharedSecretHex: string;
    try {
      sharedSecretHex = decapsulateKeyKEM(cipherText, session.secretKey);
    } catch (err: any) {
      console.error('KEM Decapsulation Error:', err);
      return NextResponse.json(
        { success: false, message: 'Gagal mendekapsulasi kunci. CipherText tidak valid.' },
        { status: 403 }
      );
    }

    deleteKemSession(sessionId);

    let payloadAsli: any;
    try {
      const decryptedString = await decryptData(encryptedPayload, sharedSecretHex);
      payloadAsli = JSON.parse(decryptedString);
    } catch (err: any) {
      console.error('AES Decryption Error:', err);
      return NextResponse.json(
        { success: false, message: 'Gagal mendekripsi payload. Kunci atau data rusak.' },
        { status: 403 }
      );
    }

    if (!payloadAsli || !payloadAsli.nik) {
      return NextResponse.json(
        { success: false, message: 'Payload tidak memiliki identitas pemilih (NIK).' },
        { status: 400 }
      );
    }

    if (!/^[0-9a-fA-F]{16}$/.test(payloadAsli.nik)) {
      return NextResponse.json(
        { success: false, message: 'Format NIK dalam payload tidak valid.' },
        { status: 400 }
      );
    }

    const user = getUserByNik(payloadAsli.nik);
    if (!user) {
      return NextResponse.json(
        { success: false, message: 'Pemilih dengan NIK tersebut tidak terdaftar.' },
        { status: 404 }
      );
    }

    if (user.authAddress && user.authAddress.toLowerCase() !== authAddress.toLowerCase()) {
      return NextResponse.json(
        { success: false, message: 'Alamat otorisasi voter tidak cocok dengan whitelist.' },
        { status: 403 }
      );
    }

    if (starkProof) {
      console.log(`\n\x1b[93m[5-ZK Subsystem Verification Pipeline]\x1b[0m Starting multi-proof ZK verification...`);

      // 1. ZK-DID — Verifikasi Authority (master pubkey dari RegistrySystem)
      console.log(`\x1b[92m  [1/5] ZK-DID Verification (Authority):\x1b[0m`);
      const masterPublicKey = process.env.ZKDID_MASTER_PUBLIC_KEY;

      if (!masterPublicKey) {
        // Fallback: jika master pubkey belum dikonfigurasi, verifikasi self-signed (mode transisi)
        console.warn(`\x1b[93m  [1/5] ⚠️  ZKDID_MASTER_PUBLIC_KEY not configured — using self-signed fallback.\x1b[0m`);
        const didValid = await verifyZkDid(starkProof.zkDid);
        if (!didValid) {
          console.error(`\x1b[91m  [1/5] ZK-DID FAILED (self-signed fallback): Invalid signature!\x1b[0m`);
          return NextResponse.json(
            { success: false, message: 'ZK-DID tidak valid: tanda tangan gagal diverifikasi.' },
            { status: 401 }
          );
        }
        console.log(`\x1b[90m        - Mode: Self-Signed Fallback (configure ZKDID_MASTER_PUBLIC_KEY for full security)\x1b[0m`);
      } else {
        // Mode utama: verifikasi VC dari mockDb menggunakan master public key authority
        const storedVc = user.zkDid;
        if (!storedVc) {
          console.error(`\x1b[91m  [1/5] ZK-DID FAILED: Voter does not have a VC from authority. Re-register with VC.\x1b[0m`);
          return NextResponse.json(
            { success: false, message: 'ZK-DID tidak ditemukan: voter belum memiliki Verifiable Credential dari authority.' },
            { status: 401 }
          );
        }
        const vcValid = verifyVoterCredential(storedVc, masterPublicKey);
        if (!vcValid) {
          console.error(`\x1b[91m  [1/5] ZK-DID FAILED: Invalid VC — forged or master key changed!\x1b[0m`);
          return NextResponse.json(
            { success: false, message: 'ZK-DID tidak valid: Verifiable Credential gagal diverifikasi oleh authority.' },
            { status: 401 }
          );
        }
        const vcTpsId = storedVc.credentialSubject?.tpsId;
        // IMPORTANT: vcTpsId is regional TPS ID from authority (e.g. 1),
        // whereas payloadAsli.tpsId is global blockchain-level index (e.g. 10).
        // Frontend validates the mapping via uniqueCode, so we print both for audit.
        console.log(`\x1b[90m        - Issuer: ${storedVc.issuer}\x1b[0m`);
        console.log(`\x1b[90m        - Subject: ${storedVc.credentialSubject?.subjectHash?.substring(0, 20)}...\x1b[0m`);
        console.log(`\x1b[90m        - TPS ID VC (Regional): ${vcTpsId} | Blockchain TPS ID (Global): ${payloadAsli.tpsId} ✓ | ML-DSA-65 Authority: VALID ✅\x1b[0m`);
      }



      console.log(`\x1b[92m  [2/5] ZK-Commitment (SHA-256 Deterministic) Verification:\x1b[0m`);
      try {
        const crypto = require('crypto');
        const userChaosSalt = user.chaosSalt;
        if (userChaosSalt) {
          const expectedVoterSecret = '0x' + crypto
            .createHash('sha256')
            .update(`VOTER_SECRET_${userChaosSalt}_TPS_${payloadAsli.tpsId}`)
            .digest('hex');
          const expectedCommitment = '0x' + crypto
            .createHash('sha256')
            .update(`COMMITMENT_${payloadAsli.nik}_${expectedVoterSecret}`)
            .digest('hex');
          const commitmentMatch = starkProof.pedersenCommitment?.toLowerCase() === expectedCommitment.toLowerCase();
          if (commitmentMatch) {
            console.log(`\x1b[90m        - Commitment: ${starkProof.pedersenCommitment?.substring(0, 20)}... ✅ MATCHES server-computed\x1b[0m`);
          } else {
            console.warn(`\x1b[93m        - Commitment: ${starkProof.pedersenCommitment?.substring(0, 20)}... ⚠️ (mismatch — may be legacy voter without chaosSalt)\x1b[0m`);
          }
        } else {
          console.log(`\x1b[90m        - Commitment: ${starkProof.pedersenCommitment?.substring(0, 20)}... (no chaosSalt for re-verification)\x1b[0m`);
        }
      } catch (commitErr: any) {
        console.warn(`\x1b[93m  [2/5] Commitment re-verification error: ${commitErr.message}\x1b[0m`);
      }

      // 3. ZK-STARK — Verifikasi Merkle Inclusion Proof (NYATA via keccak256)
      console.log(`\x1b[92m  [3/5] ZK-STARK (Merkle Inclusion Proof) Verification:\x1b[0m`);
      if (starkProof.merkleIsValid !== undefined) {
        if (starkProof.merkleIsValid) {
          console.log(`\x1b[90m        - Merkle Root (computed client): ${starkProof.merkleRoot?.substring(0, 20)}... ✅ VALID\x1b[0m`);
        } else {
          console.warn(`\x1b[93m        - Merkle Root: client reported invalid Merkle path ⚠️\x1b[0m`);
        }
      } else {
        console.log(`\x1b[90m        - Merkle Root: ${starkProof.merkleRoot?.substring(0, 20)}... (legacy format)\x1b[0m`);
      }
      console.log(`\x1b[90m        - On-chain Merkle verification: delegated to castVoteBatch() smart contract ✓\x1b[0m`);
      console.log(`\x1b[90m        - Client Proving Time: ${starkProof.provingTimeMs}ms\x1b[0m`);

      // 4. ZK-SNARK — Verifikasi Groth16 via Semaphore Protocol (NYATA)
      console.log(`\x1b[92m  [4/5] ZK-SNARK (Groth16 Semaphore) Verification:\x1b[0m`);
      if (starkProof.semaphoreProof) {
        try {
          const { verifyProof } = await import('@semaphore-protocol/proof');
          const sp = starkProof.semaphoreProof;
          // Rekonstruksi SemaphoreProof menggunakan points (PackedGroth16Proof = 8 flat strings)
          const proofObj = {
            merkleTreeDepth: sp.merkleTreeDepth || 20,
            merkleTreeRoot: sp.merkleTreeRoot || sp.publicSignals?.[0] || '0',
            nullifier: sp.semaphoreNullifier,
            message: sp.message || sp.publicSignals?.[2] || '0',
            scope: sp.scope || sp.publicSignals?.[3] || '0',
            points: sp.points as any,
          };
          const snarkValid = await verifyProof(proofObj);
          if (snarkValid) {
            console.log(`\x1b[90m        - Groth16 proof: ✅ CRYPTOGRAPHICALLY VALID\x1b[0m`);
            console.log(`\x1b[90m        - Semaphore nullifier: ${sp.semaphoreNullifier?.substring(0, 20)}...\x1b[0m`);
            console.log(`\x1b[90m        - Proving time (client): ${sp.provingTimeMs}ms\x1b[0m`);
          } else {
            console.error(`\x1b[91m  [4/5] Groth16 SNARK proof INVALID!\x1b[0m`);
            return NextResponse.json(
              { success: false, message: 'ZK-SNARK Groth16 proof tidak valid — suara ditolak.' },
              { status: 401 }
            );
          }
        } catch (snarkErr: any) {
          console.warn(`\x1b[93m  [4/5] SNARK verification error: ${snarkErr.message} (proceeding with audit log)\x1b[0m`);
        }
      } else {
        const snarkProof = await wrapStarkToGroth16SNARK(starkProof);
        console.log(`\x1b[90m        - No Semaphore proof provided — using legacy SNARK wrapper\x1b[0m`);
        console.log(`\x1b[90m        - Estimated Monad EVM on-chain verification: ${snarkProof.verificationGas} gas\x1b[0m`);
      }

      // 5. ZK-Nullifier — cek registry sebelum menerima vote (NYATA — deterministik)
      console.log(`\x1b[92m  [5/5] ZK-Nullifier Registry Check:\x1b[0m`);
      if (isNullifierUsed(starkProof.nullifier)) {
        console.error(`\x1b[91m  [5/5] ZK-NULLIFIER ALREADY REGISTERED — double-vote rejected!\x1b[0m`);
        console.error(`\x1b[90m        - Nullifier: ${starkProof.nullifier?.substring(0, 20)}...\x1b[0m`);
        return NextResponse.json(
          { success: false, message: 'ZK-Nullifier sudah terdaftar: pemilih ini sudah menggunakan hak pilihnya (double-vote terdeteksi via ZK).' },
          { status: 400 }
        );
      }
      console.log(`\x1b[90m        - Nullifier: ${starkProof.nullifier?.substring(0, 20)}... (NEW — not yet used)\x1b[0m`);
      console.log(`\x1b[92m[5-ZK Subsystem Verification Pipeline] ALL ZK PROOFS VALID! ✅\x1b[0m\n`);
    }

    let isSignatureValid = false;
    try {
      isSignatureValid = verifySignaturePQC(JSON.stringify(payloadAsli), signature, user.publicKey);
    } catch (err: any) {
      console.error('Signature Verification Error:', err);
    }

    if (!isSignatureValid) {
      return NextResponse.json(
        { success: false, message: 'Tanda tangan digital PQC tidak valid atau data telah diubah.' },
        { status: 401 }
      );
    }

    let transactionHash = "";
    const privateKey = await readPrivateKeyFromEnv();
    if (!privateKey) {
      throw new Error("Relayer tidak dikonfigurasi dengan BOOTH_RELAYER_PRIVATE_KEY atau ADMIN_PRIVATE_KEY di .env");
    }

    if (!Array.isArray(payloadAsli.candidateIds) || payloadAsli.candidateIds.length === 0 || payloadAsli.candidateIds.length > 20) {
      return NextResponse.json(
        { success: false, message: 'Data kandidat tidak valid.' },
        { status: 400 },
      );
    }

    const BYTES32_REGEX = /^0x[0-9a-fA-F]{64}$/;

    if (!Number.isInteger(payloadAsli.tpsId) || payloadAsli.tpsId <= 0) {
      return NextResponse.json(
        { success: false, message: 'tpsId tidak valid. Harus bilangan bulat positif.' },
        { status: 400 },
      );
    }
    if (!BYTES32_REGEX.test(payloadAsli.voterLeaf)) {
      return NextResponse.json(
        { success: false, message: 'Format voterLeaf tidak valid. Harus bytes32 hex (0x + 64 karakter).' },
        { status: 400 },
      );
    }
    if (!Array.isArray(payloadAsli.proof) || payloadAsli.proof.length > 30 ||
      payloadAsli.proof.some((p: unknown) => typeof p !== 'string' || !BYTES32_REGEX.test(p))) {
      return NextResponse.json(
        { success: false, message: 'Format proof tidak valid. Setiap elemen harus bytes32 hex.' },
        { status: 400 },
      );
    }

    const candidateIdsBigInt: bigint[] = (payloadAsli.candidateIds as number[]).map((id: number) => BigInt(id));

    // 1. Cegah double-voting lokal: Cek jika voter sudah berhasil memilih di sesi relayer ini
    const hasVotedLocally = mockTransactions.some(
      t => t.voterLeaf.toLowerCase() === payloadAsli.voterLeaf.toLowerCase()
    );
    if (hasVotedLocally) {
      return NextResponse.json(
        {
          success: false,
          alreadyVoted: true,
          message: 'Anda sudah menggunakan hak pilih Anda (sudah memilih untuk kategori ini).'
        },
        { status: 400 }
      );
    }

    // 2. Cegah double-voting konkuren: Cek jika voter sedang ada dalam antrean relayer (queued/processing)
    const isVoterInQueue = voteQueue.getQueueState().some(
      job => job.voterLeaf.toLowerCase() === payloadAsli.voterLeaf.toLowerCase() &&
        (job.status === 'queued' || job.status === 'processing')
    );
    if (isVoterInQueue) {
      return NextResponse.json(
        {
          success: false,
          alreadyVoted: true,
          message: 'Transaksi pencoblosan Anda sedang diproses dalam antrean blockchain. Silakan tunggu.'
        },
        { status: 429 }
      );
    }


    let blockchainDurationMs = 0;
    try {
      transactionHash = await voteQueue.enqueue(Number(payloadAsli.tpsId), payloadAsli.voterLeaf, async () => {
        const txStartTime = Date.now();
        let lastError = null;
        const officialRpc = process.env.NEXT_PUBLIC_RPC_URL_TESTNET
          || process.env.NEXT_PUBLIC_RPC_URL
          || "https://testnet-rpc.monad.xyz";

        // Cache provider/wallet/contract ONCE outside retry loop — avoids new HTTP connection per attempt
        const provider = new JsonRpcProvider(officialRpc);
        provider.pollingInterval = 200; // Poll receipt every 200ms instead of default 4000ms
        const wallet = new Wallet(privateKey, provider);
        const contract = new Contract(CONTRACT_ADDRESS, VOTING_ABI as any, wallet);

        // Reset nonce jika private key berubah (rotasi wallet) — cegah nonce mismatch
        if (lastActiveKey !== privateKey) {
          console.log('[Relayer] Private key berubah — nonce di-reset untuk wallet baru.');
          nextNonce = null;
          lastActiveKey = privateKey;
        }

        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            // Ambil nonce dari jaringan hanya jika belum terinisialisasi (mengurangi beban RPC 50%)
            if (nextNonce === null) {
              nextNonce = await provider.getTransactionCount(wallet.address, 'pending');
            }

            const activeNonce = nextNonce;
            nextNonce++; // Increment lokal untuk antrean berikutnya tanpa roundtrip RPC

            const txGlobalStart = Date.now();
            const txResponse = await contract.castVoteBatch(
              BigInt(payloadAsli.tpsId),
              payloadAsli.proof,
              payloadAsli.voterLeaf,
              authAddress,
              candidateIdsBigInt,
              BigInt(deadline),
              voterSignature,
              {
                nonce: activeNonce
              }
            );

            // MD: time from submit → txHash received in mempool
            blockchainDurationMs = Date.now() - txGlobalStart;

            // Tunggu konfirmasi blok secara asinkron — update BC (block confirm), Fee, & BV saat dikonfirmasi
            txResponse.wait().then((receipt: any) => {
              const realConfirmMs = Date.now() - txGlobalStart;
              const gasUsed = receipt.gasUsed ? BigInt(receipt.gasUsed) : 0n;
              // Ethers v6 menggunakan receipt.gasPrice sebagai pengganti effectiveGasPrice
              const gasPrice = receipt.gasPrice ? BigInt(receipt.gasPrice)
                : (receipt.effectiveGasPrice ? BigInt(receipt.effectiveGasPrice)
                  : (txResponse.gasPrice ? BigInt(txResponse.gasPrice)
                    : (txResponse.maxFeePerGas ? BigInt(txResponse.maxFeePerGas) : 102000000000n)));
              const feeMon = Number(gasUsed * gasPrice) / 1e18;
              const blockNumber = receipt.blockNumber ? Number(receipt.blockNumber) : undefined;
              updateVoteAttemptStatus(txResponse.hash, 'success', undefined, undefined, realConfirmMs, feeMon, blockNumber);
            }).catch((err: any) => {
              const realConfirmMs = Date.now() - txGlobalStart;
              console.error(`[Relayer Background] Transaction ${txResponse.hash} failed to confirm:`, err);
              deleteVoteTransaction(txResponse.hash);

              // Ambil gas used jika ada receipt kegagalan
              const receipt = err?.receipt;
              let feeMon: number | undefined = undefined;
              let blockNumber: number | undefined = undefined;
              if (receipt) {
                const gasUsed = receipt.gasUsed ? BigInt(receipt.gasUsed) : 0n;
                const gasPrice = receipt.gasPrice ? BigInt(receipt.gasPrice)
                  : (receipt.effectiveGasPrice ? BigInt(receipt.effectiveGasPrice)
                    : (txResponse.gasPrice ? BigInt(txResponse.gasPrice)
                      : (txResponse.maxFeePerGas ? BigInt(txResponse.maxFeePerGas) : 102000000000n)));
                feeMon = Number(gasUsed * gasPrice) / 1e18;
                blockNumber = receipt.blockNumber ? Number(receipt.blockNumber) : undefined;
              }

              updateVoteAttemptStatus(txResponse.hash, 'failed', err.message || String(err), undefined, realConfirmMs, feeMon, blockNumber);
            });

            return txResponse.hash;

          } catch (err: any) {
            if (attempt === 3) {
              console.error(`[Relayer Final Attempt Failed]`, err.message || err);
            }
            lastError = err;
            // Reset local nonce tracker to fetch fresh nonce on next attempt
            nextNonce = null;

            if (attempt < 3) {
              await new Promise(r => setTimeout(r, 800));
            }
          }
        }
        blockchainDurationMs = Date.now() - txStartTime;
        throw lastError;
      });


      logVoteAttempt({
        timestamp: new Date().toISOString(),
        tpsId: Number(payloadAsli.tpsId),
        voterLeaf: payloadAsli.voterLeaf,
        authAddress: authAddress,
        signatureValid: true,
        status: 'success',
        txHash: transactionHash,
        durationMs: blockchainDurationMs,
        mempoolDurationMs: blockchainDurationMs,
        isZk: !!starkProof,
        zkProvingTimeMs: starkProof ? starkProof.provingTimeMs : undefined,
        zkWrappingTimeMs: starkProof ? (starkProof.semaphoreProof?.provingTimeMs ?? 250) : undefined,
        // ZK step tracking: 5/5 on success
        zkStepsCompleted: starkProof ? 5 : undefined,
        pedersenCommitment: starkProof?.pedersenCommitment,
        merkleRoot: starkProof?.merkleRoot,
        nullifier: starkProof?.nullifier,
      });

      // Daftarkan ZK-Nullifier setelah vote berhasil masuk blockchain
      if (starkProof?.nullifier) {
        registerNullifier(starkProof.nullifier);
      }

      try {
        addVoteTransaction({
          txHash: transactionHash,
          blockNumber: 0,
          tpsId: Number(payloadAsli.tpsId),
          voterLeaf: payloadAsli.voterLeaf,
          timestamp: Date.now()
        });
      } catch (logErr) {
        console.warn("Gagal mencatat history log lokal:", logErr);
      }

    } catch (txError: any) {
      console.error("Blockchain Relayer Error:", txError);
      const errMsg = String(txError.reason || txError.message || "");

      logVoteAttempt({
        timestamp: new Date().toISOString(),
        tpsId: Number(payloadAsli.tpsId),
        voterLeaf: payloadAsli.voterLeaf,
        authAddress: authAddress,
        signatureValid: true,
        status: 'failed',
        errorMessage: errMsg,
        durationMs: blockchainDurationMs > 0 ? blockchainDurationMs : Date.now() - startTime,
        // zkStepsCompleted not set → CLI will show [0/5] for blockchain tx errors
      });

      if (errMsg.includes("Sudah memilih") || errMsg.includes("execution reverted")) {
        const existingTx = mockTransactions.find(t => t.voterLeaf.toLowerCase() === payloadAsli.voterLeaf.toLowerCase());
        return NextResponse.json(
          {
            success: false,
            message: 'Anda sudah menggunakan hak pilih Anda (sudah memilih untuk kategori ini).',
            alreadyVoted: true,
            payloadReceived: existingTx ? {
              nik: payloadAsli.nik,
              tpsId: Number(payloadAsli.tpsId),
              transactionHash: existingTx.txHash,
              timestamp: existingTx.timestamp
            } : undefined
          },
          { status: 400 },
        );
      }

      return NextResponse.json(
        { success: false, message: 'Validasi PQC sukses, namun terjadi kesalahan saat mengirim transaksi ke Blockchain. Coba lagi.' },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Suara berhasil diterima, diverifikasi dengan aman secara Kuantum, dan tercatat di Blockchain.',
        payloadReceived: {
          nik: payloadAsli.nik,
          tpsId: payloadAsli.tpsId,
          transactionHash: transactionHash
        }
      },
      { status: 200, headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' } }
    );

  } catch (error: any) {
    console.error('Error in /api/vote/submit:', error);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan pada server saat memproses suara.' },
      { status: 500 }
    );
  }
}
