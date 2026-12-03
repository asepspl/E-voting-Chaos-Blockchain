import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { scrypt } from '@noble/hashes/scrypt.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { Buffer } from 'buffer';
import { keccak256, toUtf8Bytes, Wallet } from 'ethers';
import CryptoJS from 'crypto-js';

function hexToBytes(hex: string): Uint8Array {
  const len = hex.length / 2;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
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

export async function generateChaosSalt(iterations: number = 2000, x0 = 3, y0 = 0, z0 = 3): Promise<string> {
  const randomValues = new Uint32Array(3);
  globalThis.crypto.getRandomValues(randomValues);

  let curr = {
    x: x0 + (randomValues[0] / 0xffffffff || 0),
    y: y0 + (randomValues[1] / 0xffffffff || 0),
    z: z0 + (randomValues[2] / 0xffffffff || 0)
  };

  for (let i = 0; i < iterations; i++) {
    curr = nextChaosStep(curr.x, curr.y, curr.z);
  }
  const entropySource = `${curr.x}${curr.y}${curr.z}`;

  const enc = new TextEncoder();
  let hashArray: number[];
  if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
    try {
      const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', enc.encode(entropySource));
      hashArray = Array.from(new Uint8Array(hashBuffer));
    } catch {
      const hashBytes = sha256(enc.encode(entropySource));
      hashArray = Array.from(hashBytes);
    }
  } else {
    const hashBytes = sha256(enc.encode(entropySource));
    hashArray = Array.from(hashBytes);
  }
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

const SCRYPT_PARAMS = { N: 2 ** 16, r: 8, p: 1, dkLen: 32 } as const;

function bufferToBase64(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function encryptData(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const encodedData = enc.encode(data);

  const saltBytes = globalThis.crypto.getRandomValues(new Uint8Array(16));

  // Fallback to crypto-js AES-CBC if subtle crypto is not available (insecure context)
  if (!globalThis.crypto?.subtle) {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const derivedKey = scrypt(enc.encode(secret), saltBytes, SCRYPT_PARAMS);

    const keyWA = CryptoJS.lib.WordArray.create(derivedKey);
    const ivWA = CryptoJS.lib.WordArray.create(iv);
    const encrypted = CryptoJS.AES.encrypt(data, keyWA, { iv: ivWA });
    const ciphertextHex = encrypted.ciphertext.toString(CryptoJS.enc.Hex);
    const ciphertextBytes = hexToBytes(ciphertextHex);

    const combined = new Uint8Array(1 + saltBytes.length + iv.length + ciphertextBytes.length);
    combined[0] = 0x03;
    combined.set(saltBytes, 1);
    combined.set(iv, 1 + saltBytes.length);
    combined.set(ciphertextBytes, 1 + saltBytes.length + iv.length);

    return bufferToBase64(combined.buffer);
  }

  // Native AES-GCM
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const derivedKey = scrypt(enc.encode(secret), saltBytes, SCRYPT_PARAMS);

  const key = await globalThis.crypto.subtle.importKey(
    'raw', derivedKey, { name: 'AES-GCM' }, false, ['encrypt']
  );

  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, key, encodedData
  );

  const combined = new Uint8Array(1 + saltBytes.length + iv.length + encrypted.byteLength);
  combined[0] = 0x02;
  combined.set(saltBytes, 1);
  combined.set(iv, 1 + saltBytes.length);
  combined.set(new Uint8Array(encrypted), 1 + saltBytes.length + iv.length);

  return bufferToBase64(combined.buffer);
}

export async function decryptData(encryptedBase64: string, secret: string): Promise<string> {
  // Clean whitespace/newlines yang sering disertakan oleh pembacaan file text browser
  const cleanBase64 = encryptedBase64.trim().replace(/\s+/g, '');
  
  let combined: Uint8Array;
  if (typeof Buffer !== 'undefined') {
    combined = new Uint8Array(Buffer.from(cleanBase64, 'base64'));
  } else {
    combined = new Uint8Array(base64ToBuffer(cleanBase64));
  }

  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const MAX_ENCRYPTED_SIZE = 20 * 1024 * 1024; // Naikkan batas ke 20MB untuk menampung DPT besar (dengan ZK-DID keys + Merkle paths)
  if (combined.length > MAX_ENCRYPTED_SIZE) {
    throw new Error(`[decryptData] Payload terlalu besar (${(combined.length / 1024 / 1024).toFixed(2)}MB). Maksimum 20MB.`);
  }



  try {
    // Handle crypto-js AES-CBC fallback (prefix 0x03)
    if (combined[0] === 0x03 && combined.length >= 33) {
      const salt = combined.slice(1, 17);
      const iv = combined.slice(17, 33);
      const ciphertext = combined.slice(33);

      const derivedKey = scrypt(enc.encode(secret), salt, SCRYPT_PARAMS);
      const keyWA = CryptoJS.lib.WordArray.create(derivedKey);
      const ivWA = CryptoJS.lib.WordArray.create(iv);
      const ciphertextWA = CryptoJS.lib.WordArray.create(ciphertext);

      const cipherParams = CryptoJS.lib.CipherParams.create({ ciphertext: ciphertextWA });
      const decrypted = CryptoJS.AES.decrypt(cipherParams, keyWA, { iv: ivWA });
      return decrypted.toString(CryptoJS.enc.Utf8);
    }

    // Handle native Web Crypto AES-GCM (prefix 0x02)
    if (combined[0] === 0x02 && combined.length >= 29) {
      const salt = combined.slice(1, 17);
      const iv = combined.slice(17, 29);
      const ciphertext = combined.slice(29);

      const derivedKey = scrypt(enc.encode(secret), salt, SCRYPT_PARAMS);

      // Server-side node subtle fallback using native Node.js crypto module if subtle is missing
      if (!globalThis.crypto?.subtle) {
        const cryptoNode = require('crypto');
        const authTag = ciphertext.slice(-16);
        const actualCiphertext = ciphertext.slice(0, -16);
        const decipher = cryptoNode.createDecipheriv('aes-256-gcm', Buffer.from(derivedKey), iv);
        decipher.setAuthTag(Buffer.from(authTag));
        const decrypted = Buffer.concat([decipher.update(Buffer.from(actualCiphertext)), decipher.final()]);
        return dec.decode(decrypted);
      }

      const key = await globalThis.crypto.subtle.importKey(
        'raw', derivedKey, { name: 'AES-GCM' }, false, ['decrypt']
      );

      const decrypted = await globalThis.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv }, key, ciphertext
      );
      return dec.decode(decrypted);
    }

    throw new Error(`Format enkripsi tidak dikenal. Prefix byte: 0x${combined[0]?.toString(16).padStart(2, '0') || 'none'}, length: ${combined.length}`);
  } catch (err: any) {
    console.error(`[decryptData] ❌ Decryption error:`, err.message);
    console.error(`[decryptData] Debug Info - combined length: ${combined.length}, prefix: 0x${combined[0]?.toString(16).padStart(2, '0') || 'none'}`);
    throw err;
  }

}

export function generatePQCKeyPair() {
  const keys = ml_dsa65.keygen();
  return {
    publicKey: Buffer.from(keys.publicKey).toString('hex'),
    secretKey: Buffer.from(keys.secretKey).toString('hex')
  };
}

export async function generateDeterministicPQCKeyPair(nik: string, merkleLeaf: string, chaosSalt: string) {
  if (!chaosSalt || chaosSalt.length < 32) {
    throw new Error('[FATAL] chaosSalt tidak valid atau terlalu pendek (min 32 karakter).');
  }

  const ikm = Buffer.from(chaosSalt, 'hex');
  const salt = Buffer.from(merkleLeaf.replace('0x', ''), 'hex');
  const info = new TextEncoder().encode(`PQC_VOTER_${nik}`);
  const seed = hkdf(sha256, ikm, salt, info, 32);

  const keys = ml_dsa65.keygen(seed);
  const result = {
    publicKey: Buffer.from(keys.publicKey).toString('hex'),
    secretKey: Buffer.from(keys.secretKey).toString('hex')
  };

  // Zero-out seed & temporary keys to prevent memory exposure
  seed.fill(0);
  keys.publicKey.fill(0);
  keys.secretKey.fill(0);

  return result;
}

export function signDataPQC(data: any, secretKeyHex: string) {
  const msg = new TextEncoder().encode(typeof data === 'string' ? data : JSON.stringify(data));
  const secretKey = new Uint8Array(Buffer.from(secretKeyHex, 'hex'));
  const signature = ml_dsa65.sign(msg, secretKey);
  const sigHex = Buffer.from(signature).toString('hex');

  // Zero-out secret key and signature memory
  secretKey.fill(0);
  signature.fill(0);

  return sigHex;
}

export function verifySignaturePQC(data: any, signatureHex: string, publicKeyHex: string): boolean {
  try {
    const msg = new TextEncoder().encode(typeof data === 'string' ? data : JSON.stringify(data));
    const signature = new Uint8Array(Buffer.from(signatureHex, 'hex'));
    const publicKey = new Uint8Array(Buffer.from(publicKeyHex, 'hex'));
    const isValid = ml_dsa65.verify(signature, msg, publicKey);

    // Clean up temporary keys
    signature.fill(0);
    publicKey.fill(0);

    return isValid;
  } catch (error) {
    return false;
  }
}

export function generateKEMKeyPair() {
  const keys = ml_kem768.keygen();
  const result = {
    publicKey: Buffer.from(keys.publicKey).toString('hex'),
    secretKey: Buffer.from(keys.secretKey).toString('hex')
  };

  keys.publicKey.fill(0);
  keys.secretKey.fill(0);

  return result;
}

export function encapsulateKeyKEM(publicKeyHex: string) {
  const publicKey = new Uint8Array(Buffer.from(publicKeyHex, 'hex'));
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(publicKey);
  const result = {
    cipherText: Buffer.from(cipherText).toString('hex'),
    sharedSecret: Buffer.from(sharedSecret).toString('hex')
  };

  publicKey.fill(0);
  cipherText.fill(0);
  sharedSecret.fill(0);

  return result;
}

export function decapsulateKeyKEM(cipherTextHex: string, secretKeyHex: string) {
  const cipherText = new Uint8Array(Buffer.from(cipherTextHex, 'hex'));
  const secretKey = new Uint8Array(Buffer.from(secretKeyHex, 'hex'));
  const sharedSecret = ml_kem768.decapsulate(cipherText, secretKey);
  const sharedSecretHex = Buffer.from(sharedSecret).toString('hex');

  cipherText.fill(0);
  secretKey.fill(0);
  sharedSecret.fill(0);

  return sharedSecretHex;
}

export function deriveVoterAuthPrivateKey(pseudoNik: string, voterLeaf: string, chaosSalt: string): string {
  if (!chaosSalt || chaosSalt.length < 32) {
    throw new Error('[FATAL] chaosSalt tidak valid atau terlalu pendek (min 32 karakter).');
  }
  const ikm = Buffer.from(chaosSalt, 'hex');
  const salt = Buffer.from(voterLeaf.replace('0x', ''), 'hex');
  const info = new TextEncoder().encode(`ECDSA_AUTH_${pseudoNik}`);
  const derivedKey = hkdf(sha256, ikm, salt, info, 32);
  const privateKey = '0x' + Buffer.from(derivedKey).toString('hex');

  // Zero-out derived key to prevent memory exposure
  derivedKey.fill(0);

  return privateKey;
}

export async function signVoteAuthorization(
  tpsId: number,
  pseudoNik: string,
  voterLeaf: string,
  candidateIds: number[],
  deadline: number,
  contractAddress: string,
  chainId: number,
  chaosSalt: string
): Promise<string> {
  const privateKey = deriveVoterAuthPrivateKey(pseudoNik, voterLeaf, chaosSalt);
  const wallet = new Wallet(privateKey);

  const domain = {
    name: 'Glasslink',
    version: '1',
    chainId: chainId,
    verifyingContract: contractAddress,
  };

  const types = {
    CastVote: [
      { name: 'tpsId', type: 'uint256' },
      { name: 'voterLeaf', type: 'bytes32' },
      { name: 'candidateIds', type: 'uint256[]' },
      { name: 'deadline', type: 'uint256' },
    ],
  };

  const message = {
    tpsId: BigInt(tpsId),
    voterLeaf: voterLeaf,
    candidateIds: candidateIds.map(id => BigInt(id)),
    deadline: BigInt(deadline),
  };

  return wallet.signTypedData(domain, types, message);
}
