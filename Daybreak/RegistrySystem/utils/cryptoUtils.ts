import { sha512 } from '@noble/hashes/sha2.js';
import { keccak_256, sha3_512 } from '@noble/hashes/sha3.js';
import { scrypt } from '@noble/hashes/scrypt.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { MerkleTree } from 'merkletreejs';
import { Buffer } from 'buffer';

import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { solidityPackedKeccak256, keccak256, toUtf8Bytes, Wallet } from 'ethers';

export function deriveVoterAuthAddress(pseudoNik: string, voterLeaf: string, salt: string): string {
  const ikm = Buffer.from(salt, 'hex');
  const saltBytes = Buffer.from(voterLeaf.replace('0x', ''), 'hex');
  const info = new TextEncoder().encode(`ECDSA_AUTH_${pseudoNik}`);
  const derivedKey = hkdf(sha256, ikm, saltBytes, info, 32);
  const privateKey = '0x' + Buffer.from(derivedKey).toString('hex');
  const wallet = new Wallet(privateKey);

  // Memory cleanup
  derivedKey.fill(0);

  return wallet.address;
}

export function buildCombinedMerkleTree(combinedLeaves: Buffer[]) {
  const tree = new MerkleTree(combinedLeaves, keccak_256, {
    sortPairs: true,
    hashLeaves: false,
  });
  return { tree, root: tree.getRoot() };
}

const CHAOS_CONFIG = {
  p: 0.05,
  q: 1,
  r: 0.3,
  dt: 0.01
};

export function nextChaosStep(x: number, y: number, z: number) {
  const { p, q, r, dt } = CHAOS_CONFIG;
  const dx = (p * y + x * z) * dt;
  const dy = (-q * x + r * Math.sin(x) + y * z) * dt;
  const dz = (1 - Math.abs(x) - Math.abs(y)) * dt;
  return { x: x + dx, y: y + dy, z: z + dz };
}

export function generateChaosSalt(
  iterations: number = 2000,
  x0?: number,
  y0?: number,
  z0?: number
) {

  const secureRandFloat = (): number => {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return (arr[0] / 0xFFFFFFFF) * 20 - 10;
  };

  const _x0 = x0 ?? secureRandFloat();
  const _y0 = y0 ?? secureRandFloat();
  const _z0 = z0 ?? secureRandFloat();

  let curr = { x: _x0, y: _y0, z: _z0 };

  for (let i = 0; i < iterations; i++) {
    curr = nextChaosStep(curr.x, curr.y, curr.z);
  }

  const chaosEntropy = new TextEncoder().encode(`${curr.x}${curr.y}${curr.z}`);
  const extraEntropy = new Uint8Array(32);
  globalThis.crypto.getRandomValues(extraEntropy);
  const combined = new Uint8Array(chaosEntropy.length + extraEntropy.length);
  combined.set(chaosEntropy);
  combined.set(extraEntropy, chaosEntropy.length);

  return Buffer.from(sha3_512(combined)).toString('hex');
}

export function hashNIK(nik: string, salt: string) {
  const sha512Hash = sha512(new TextEncoder().encode(nik));
  const saltBytes = Buffer.from(salt, 'hex');
  const combined = Buffer.concat([Buffer.from(sha512Hash), saltBytes]);

  const sha3Layer = sha3_512(combined);
  return Buffer.from(keccak_256(sha3Layer));
}

export function buildMerkleTree(voterIds: Buffer[]) {
  const tree = new MerkleTree(voterIds, keccak_256, {
    sortPairs: true,
    hashLeaves: true,
  });
  return { tree, root: tree.getRoot() };
}

export function getVoterLeaf(voterId: Buffer) {
  return Buffer.from(keccak_256(voterId));
}

export function getMerkleProof(tree: MerkleTree, voterLeaf: Buffer) {
  return tree.getProof(voterLeaf).map((p: any) => '0x' + p.data.toString('hex'));
}

const SCRYPT_PARAMS = { N: 2 ** 16, r: 8, p: 1, dkLen: 32 } as const;

export async function encryptData(data: any, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const encodedData = enc.encode(JSON.stringify(data));

  const saltBytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));

  const derivedKey = scrypt(enc.encode(secret), saltBytes, SCRYPT_PARAMS);

  const key = await globalThis.crypto.subtle.importKey(
    'raw', derivedKey, { name: 'AES-GCM' }, false, ['encrypt']
  );

  const ciphertext = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, key, encodedData
  );

  const combined = new Uint8Array(1 + saltBytes.length + iv.length + ciphertext.byteLength);
  combined[0] = 0x02;
  combined.set(saltBytes, 1);
  combined.set(iv, 1 + saltBytes.length);
  combined.set(new Uint8Array(ciphertext), 1 + saltBytes.length + iv.length);

  return Buffer.from(combined).toString('base64');
}

export async function decryptData(encryptedData: string, secret: string): Promise<any | null> {
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  let combined: Uint8Array;
  try {
    combined = new Uint8Array(Buffer.from(encryptedData, 'base64'));
  } catch {
    console.error('Gagal decode base64 — format file tidak valid.');
    return null;
  }

  const MAX_ENCRYPTED_SIZE = 20 * 1024 * 1024; // Naikkan batas ke 20MB untuk DPT besar (dengan ZK-DID keys + Merkle paths)
  if (combined.length > MAX_ENCRYPTED_SIZE) {
    console.error(`[decryptData] Payload terenkripsi terlalu besar (${(combined.length / 1024 / 1024).toFixed(2)}MB). Maksimum 20MB.`);
    return null;
  }


  if (combined[0] === 0x02 && combined.length >= 29) {
    try {
      const salt = combined.slice(1, 17);
      const iv = combined.slice(17, 29);
      const ciphertext = combined.slice(29);

      const derivedKey = scrypt(enc.encode(secret), salt, SCRYPT_PARAMS);
      const key = await globalThis.crypto.subtle.importKey(
        'raw', derivedKey, { name: 'AES-GCM' }, false, ['decrypt']
      );

      const decrypted = await globalThis.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv }, key, ciphertext
      );
      return JSON.parse(dec.decode(decrypted));
    } catch (e) {
      console.error('Dekripsi scrypt+AES-GCM gagal:', e);
      return null;
    }
  }

  console.error('Dekripsi gagal: format tidak dikenali atau bukan format scrypt (byte[0] != 0x02).');
  return null;
}

export function extractPayload(decryptedResult: any): {
  data: any[];
  verified: boolean;
  publicKey?: string;
  timestamp?: number;
  mode?: string;
} {
  if (
    decryptedResult &&
    typeof decryptedResult === 'object' &&
    !Array.isArray(decryptedResult) &&
    Array.isArray(decryptedResult.data)
  ) {

    let verified = false;
    if (decryptedResult.signature && decryptedResult.publicKey) {
      try {
        verified = verifySignaturePQC(
          decryptedResult.data,
          decryptedResult.signature,
          decryptedResult.publicKey
        );
      } catch { verified = false; }
    }
    return {
      data: decryptedResult.data,
      verified,
      publicKey: decryptedResult.publicKey,
      timestamp: decryptedResult.timestamp,
      mode: decryptedResult.mode,
    };
  }

  return { data: decryptedResult, verified: false };
}

export function generatePQCKeyPair() {
  const keys = ml_dsa65.keygen();
  return {
    publicKey: Buffer.from(keys.publicKey).toString('hex'),
    secretKey: Buffer.from(keys.secretKey).toString('hex')
  };
}

export function signDataPQC(data: any, secretKeyHex: string) {
  const msg = new TextEncoder().encode(typeof data === 'string' ? data : JSON.stringify(data));
  const secretKey = new Uint8Array(Buffer.from(secretKeyHex, 'hex'));
  const signature = ml_dsa65.sign(msg, secretKey);
  return Buffer.from(signature).toString('hex');
}

export function verifySignaturePQC(data: any, signatureHex: string, publicKeyHex: string): boolean {
  try {
    const msg = new TextEncoder().encode(typeof data === 'string' ? data : JSON.stringify(data));
    const signature = new Uint8Array(Buffer.from(signatureHex, 'hex'));
    const publicKey = new Uint8Array(Buffer.from(publicKeyHex, 'hex'));
    return ml_dsa65.verify(signature, msg, publicKey);
  } catch (error) {

    console.error('[verifySignaturePQC] Gagal verifikasi tanda tangan:', error instanceof Error ? error.message : error);
    return false;
  }
}

export function generateKEMKeyPair() {
  const keys = ml_kem768.keygen();
  return {
    publicKey: Buffer.from(keys.publicKey).toString('hex'),
    secretKey: Buffer.from(keys.secretKey).toString('hex')
  };
}

export function encapsulateKeyKEM(publicKeyHex: string) {
  const publicKey = new Uint8Array(Buffer.from(publicKeyHex, 'hex'));
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(publicKey);
  return {
    cipherText: Buffer.from(cipherText).toString('hex'),
    sharedSecret: Buffer.from(sharedSecret).toString('hex')
  };
}

export function decapsulateKeyKEM(cipherTextHex: string, secretKeyHex: string) {
  const cipherText = new Uint8Array(Buffer.from(cipherTextHex, 'hex'));
  const secretKey = new Uint8Array(Buffer.from(secretKeyHex, 'hex'));
  const sharedSecret = ml_kem768.decapsulate(cipherText, secretKey);
  return Buffer.from(sharedSecret).toString('hex');
}

export function getCombinedLeaf(voterLeafHex: string, authAddress: string): Buffer {
  const combinedHex = solidityPackedKeccak256(
    ['bytes32', 'address'],
    [voterLeafHex, authAddress]
  );
  return Buffer.from(combinedHex.slice(2), 'hex');
}
