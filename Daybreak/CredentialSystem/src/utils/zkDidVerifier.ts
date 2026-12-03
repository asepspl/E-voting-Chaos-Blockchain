/**
 * ZK-DID Verifier untuk CredentialSystem
 *
 * Wrapper server-side yang memverifikasi Verifiable Credential (VC)
 * menggunakan master public key dari RegistrySystem Authority.
 *
 * PENTING: Master public key harus diambil dari env (ZKDID_MASTER_PUBLIC_KEY),
 * bukan dari dalam VC itu sendiri. Ini mencegah pemalsuan VC oleh pihak ketiga.
 */

import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { Buffer } from 'buffer';

interface ZkDidCredential {
  context: string;
  id: string;
  issuer: string;
  issuanceTimestamp: number;
  credentialSubject: {
    subjectHash: string;
    voterLeaf: string;
    tpsId: number;
    eligibleToVote: true;
  };
  proof: {
    type: string;
    verificationMethod: string;
    signature: string;  // hex, no 0x prefix
  };
}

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

/**
 * Verifikasi Verifiable Credential menggunakan master public key dari server env.
 *
 * @param vc - VC yang tersimpan di mockDb (bukan dari payload request)
 * @param masterPublicKeyHex - ZKDID_MASTER_PUBLIC_KEY dari process.env
 * @returns true jika signature valid, false jika tidak
 */
export function verifyVoterCredential(
  vc: ZkDidCredential,
  masterPublicKeyHex: string
): boolean {
  try {
    if (!vc?.proof?.signature || !vc?.credentialSubject || !masterPublicKeyHex) {
      return false;
    }

    // Validasi issuer
    if (vc.issuer !== 'did:glassview:authority') {
      console.warn('[ZK-DID Verifier] VC issuer tidak dikenali:', vc.issuer);
      return false;
    }

    // Validasi eligibility flag
    if (!vc.credentialSubject?.eligibleToVote) {
      console.warn('[ZK-DID Verifier] VC tidak memiliki eligibleToVote flag.');
      return false;
    }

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
  } catch (error) {
    console.error('[ZK-DID Verifier] Error saat verifikasi VC:', error);
    return false;
  }
}
