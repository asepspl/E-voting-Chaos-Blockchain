/**
 * ZK-DID Issuer Utility — RegistrySystem (Internal Dukcapil Authority)
 *
 * RegistrySystem berperan sebagai ZK-DID Issuer resmi yang menggantikan Dukcapil RI.
 * Setiap voter yang terdaftar mendapatkan Verifiable Credential (VC) yang ditandatangani
 * oleh master keypair ML-DSA-65 milik RegistrySystem.
 *
 * Keamanan:
 * - Master secret key TIDAK pernah meninggalkan RegistrySystem
 * - Master public key dibagikan ke CredentialSystem untuk verifikasi
 * - VC tidak dimasukkan ke QR code — hanya disimpan di encrypted voter file
 * - Tanpa VC yang valid (ditandatangani master key), vote akan ditolak
 */

import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { Buffer } from 'buffer';

// ─── Tipe Data VC ─────────────────────────────────────────────────────────────

export interface ZkDidCredential {
  /** Versi context VC */
  context: 'glassview-zkdid-v1';
  /** DID identifier: "did:glassview:0x{subjectHash}" */
  id: string;
  /** Penerbit: "did:glassview:authority" */
  issuer: string;
  /** Waktu penerbitan (Unix timestamp detik) */
  issuanceTimestamp: number;
  /** Subjek credential — identitas tanpa NIK asli */
  credentialSubject: {
    /** sha256(NIK + "_" + salt) — deterministik, tidak reversibel ke NIK */
    subjectHash: string;
    /** Merkle leaf hash voter */
    voterLeaf: string;
    /** TPS yang berhak digunakan voter ini */
    tpsId: number;
    /** Voter berhak memilih */
    eligibleToVote: true;
  };
  /** Bukti kriptografis dari authority */
  proof: {
    type: 'MlDsa65Signature2024';
    verificationMethod: 'did:glassview:authority#master-key';
    /** Signature ML-DSA-65 dari master secret key (hex, no 0x prefix) */
    signature: string;
  };
}

export interface ZkDidMasterKeypair {
  publicKey: string;  // hex
  secretKey: string;  // hex — JANGAN PERNAH DIKIRIM KE CLIENT
}

// ─── Fungsi Helper ────────────────────────────────────────────────────────────

function sha256Hex(input: string): string {
  return Buffer.from(sha256(new TextEncoder().encode(input))).toString('hex');
}

/**
 * Serialize credential content untuk ditandatangani.
 * Hanya field yang substantif — bukan termasuk `proof`.
 */
function serializeCredentialForSigning(vc: Omit<ZkDidCredential, 'proof'>): Uint8Array {
  const content = JSON.stringify({
    context: vc.context,
    id: vc.id,
    issuer: vc.issuer,
    issuanceTimestamp: vc.issuanceTimestamp,
    credentialSubject: vc.credentialSubject,
  });
  return new TextEncoder().encode(content);
}

// ─── Fungsi Utama ─────────────────────────────────────────────────────────────

/**
 * Generate master keypair ML-DSA-65 untuk ZK-DID Authority.
 * Hanya dipanggil SEKALI saat setup awal — hasilnya disimpan di .env.
 */
export function generateMasterKeypair(): ZkDidMasterKeypair {
  const keypair = ml_dsa65.keygen();
  return {
    publicKey: Buffer.from(keypair.publicKey).toString('hex'),
    secretKey: Buffer.from(keypair.secretKey).toString('hex'),
  };
}

/**
 * Terbitkan Verifiable Credential untuk satu voter.
 *
 * @param nik - NIK asli (hanya digunakan untuk hashing, tidak disimpan di VC)
 * @param salt - salt voter (dari voter file)
 * @param voterLeaf - Merkle leaf hex (dengan prefix 0x)
 * @param tpsId - ID TPS tempat voter terdaftar
 * @param masterSecretKeyHex - master secret key (dari env ZKDID_MASTER_SECRET_KEY)
 */
export function issueVoterCredential(
  nik: string,
  salt: string,
  voterLeaf: string,
  tpsId: number,
  masterSecretKeyHex: string
): ZkDidCredential {
  const subjectHash = '0x' + sha256Hex(`${nik}_${salt}`);
  const issuanceTimestamp = Math.floor(Date.now() / 1000);

  const vcWithoutProof: Omit<ZkDidCredential, 'proof'> = {
    context: 'glassview-zkdid-v1',
    id: `did:glassview:${subjectHash}`,
    issuer: 'did:glassview:authority',
    issuanceTimestamp,
    credentialSubject: {
      subjectHash,
      voterLeaf,
      tpsId,
      eligibleToVote: true,
    },
  };

  const message = serializeCredentialForSigning(vcWithoutProof);
  const masterSecretKey = new Uint8Array(Buffer.from(masterSecretKeyHex, 'hex'));
  const signatureBytes = ml_dsa65.sign(message, masterSecretKey);

  return {
    ...vcWithoutProof,
    proof: {
      type: 'MlDsa65Signature2024',
      verificationMethod: 'did:glassview:authority#master-key',
      signature: Buffer.from(signatureBytes).toString('hex'),
    },
  };
}

/**
 * Verifikasi Verifiable Credential menggunakan master public key.
 * Digunakan oleh CredentialSystem — master pubkey dari env, BUKAN dari dalam VC.
 *
 * @param vc - VC yang akan diverifikasi
 * @param masterPublicKeyHex - master public key (dari env ZKDID_MASTER_PUBLIC_KEY)
 */
export function verifyVoterCredential(
  vc: ZkDidCredential,
  masterPublicKeyHex: string
): boolean {
  try {
    if (!vc?.proof?.signature || !vc?.credentialSubject) return false;

    const vcWithoutProof: Omit<ZkDidCredential, 'proof'> = {
      context: vc.context,
      id: vc.id,
      issuer: vc.issuer,
      issuanceTimestamp: vc.issuanceTimestamp,
      credentialSubject: vc.credentialSubject,
    };

    const message = serializeCredentialForSigning(vcWithoutProof);
    const masterPublicKey = new Uint8Array(Buffer.from(masterPublicKeyHex, 'hex'));
    const signature = new Uint8Array(Buffer.from(vc.proof.signature, 'hex'));

    return ml_dsa65.verify(signature, message, masterPublicKey);
  } catch {
    return false;
  }
}
