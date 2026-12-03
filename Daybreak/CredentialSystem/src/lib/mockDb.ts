import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface User {
  nik: string;
  nama: string;
  publicKey: string;
  registeredAt: number;
  authAddress?: string;
  /**
   * Salt kriptografis per-voter (ML-KEM shared secret atau CSPRNG 32 bytes).
   * Disimpan sebagai 'chaosSalt' untuk backward-compatibility dengan voter lama.
   * Gunakan 'saltMode' untuk membedakan apakah voter berasal dari mode STANDARD atau CHAOS.
   */
  chaosSalt?: string;
  /**
   * Mode registrasi voter:
   * - 'STANDARD' : salt normal (ML-KEM/CSPRNG), tersedia di production
   * - 'CHAOS'    : [EXPERIMENTAL] salt dari Chaos Map + CSPRNG, hanya tersedia di dev mode
   * - 'TESTING'  : [EXPERIMENTAL] bulk testing mode, hanya tersedia di dev mode
   * Undefined berarti voter lama yang diimport sebelum field ini ditambahkan.
   */
  saltMode?: 'STANDARD' | 'CHAOS' | 'TESTING';
  /** ZK-DID Verifiable Credential dari RegistrySystem Authority (opsional, null jika belum di-issue) */
  zkDid?: any | null;
}

export interface KemSession {
  sessionId: string;
  secretKey: string;
  expiresAt: number;
}

export interface VoteTransaction {
  txHash: string;
  blockNumber: number;
  tpsId: number;
  voterLeaf: string;
  timestamp: number;
  /**
   * Groth16 ZK-SNARK proof dari Semaphore Protocol.
   * Diisi SETELAH vote berhasil disimpan (background async generation).
   * null = belum selesai atau tidak tersedia.
   */
  semaphoreProof?: any | null;
  /**
   * Status generasi SNARK proof:
   * - 'pending'  : sedang di-generate di background
   * - 'done'     : proof berhasil di-generate
   * - 'failed'   : gagal generate (tidak mempengaruhi validitas vote)
   * - undefined  : vote lama (sebelum fitur ini)
   */
  snarkStatus?: 'pending' | 'done' | 'failed';
  /** Waktu selesai proof generation (ms dari epoch) */
  snarkCompletedAt?: number;
}

const DATA_DIR = path.join(process.cwd(), '.data');
const USERS_FILE = path.join(DATA_DIR, 'users.enc');
const TRANSACTIONS_FILE = path.join(DATA_DIR, 'transactions.enc');
const NULLIFIERS_FILE = path.join(DATA_DIR, 'nullifiers.enc');
const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey(): Buffer {
  const keyHex = process.env.DB_ENCRYPTION_KEY;

  if (!keyHex || keyHex.length !== 64) {
    throw new Error(
      '[FATAL] DB_ENCRYPTION_KEY tidak dikonfigurasi atau tidak valid (harus 64 hex chars). ' +
      'Jalankan: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))" ' +
      'dan tambahkan hasilnya ke .env sebagai DB_ENCRYPTION_KEY.'
    );
  }

  return Buffer.from(keyHex, 'hex');
}

function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decrypt(encryptedData: string): string {
  const key = getEncryptionKey();
  const parts = encryptedData.split(':');

  if (parts.length !== 3) throw new Error('[mockDb] Format data terenkripsi tidak valid.');

  const iv = Buffer.from(parts[0], 'hex');
  const authTag = Buffer.from(parts[1], 'hex');
  const ciphertext = Buffer.from(parts[2], 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

function initializeDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function atomicWriteFile(filePath: string, data: string): void {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, data, 'utf-8');

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      fs.renameSync(tmpPath, filePath);
      return;
    } catch (err) {
      lastErr = err;
    }
  }

  // Windows fallback: renameSync can fail with EPERM/EEXIST when the
  // destination file is locked (e.g. by antivirus or a concurrent read).
  // copyFileSync + unlink preserves data without throwing.
  try {
    fs.copyFileSync(tmpPath, filePath);
    try { fs.unlinkSync(tmpPath); } catch { }
  } catch (fallbackErr) {
    console.error('[mockDb] \u274c atomicWriteFile gagal sepenuhnya:', (lastErr as any)?.code, fallbackErr);
    throw lastErr;
  }
}


function loadUsers(): Map<string, User> {
  try {
    initializeDataDir();
    if (!fs.existsSync(USERS_FILE)) return new Map();

    const encryptedData = fs.readFileSync(USERS_FILE, 'utf-8');
    const entries: [string, User][] = JSON.parse(decrypt(encryptedData));
    if (process.env.NODE_ENV !== 'production') console.log(`[mockDb] ✅ ${entries.length} user berhasil dimuat dari disk.`);
    return new Map(entries);
  } catch (error) {
    console.error('[mockDb] ❌ Gagal memuat users:', error);
    return new Map();
  }
}

function saveUsers(users: Map<string, User>) {
  try {
    initializeDataDir();
    const plaintext = JSON.stringify(Array.from(users.entries()));
    atomicWriteFile(USERS_FILE, encrypt(plaintext));
  } catch (error) {
    console.error('[mockDb] ❌ Gagal menyimpan users:', error);
  }
}

function loadTransactions(): VoteTransaction[] {
  try {
    initializeDataDir();
    if (!fs.existsSync(TRANSACTIONS_FILE)) return [];

    const encryptedData = fs.readFileSync(TRANSACTIONS_FILE, 'utf-8');
    const transactions: VoteTransaction[] = JSON.parse(decrypt(encryptedData));
    if (process.env.NODE_ENV !== 'production') console.log(`[mockDb] ✅ ${transactions.length} transaksi berhasil dimuat dari disk.`);
    return transactions;
  } catch (error) {
    console.error('[mockDb] ❌ Gagal memuat transactions:', error);
    return [];
  }
}

function saveTransactions(transactions: VoteTransaction[]) {
  try {
    initializeDataDir();
    const plaintext = JSON.stringify(transactions);
    atomicWriteFile(TRANSACTIONS_FILE, encrypt(plaintext));
  } catch (error) {
    console.error('[mockDb] ❌ Gagal menyimpan transactions:', error);
  }
}

function loadNullifiers(): Set<string> {
  try {
    initializeDataDir();
    if (!fs.existsSync(NULLIFIERS_FILE)) return new Set();
    const encryptedData = fs.readFileSync(NULLIFIERS_FILE, 'utf-8');
    const entries: string[] = JSON.parse(decrypt(encryptedData));
    if (process.env.NODE_ENV !== 'production') console.log(`[mockDb] ✅ ${entries.length} ZK-Nullifier berhasil dimuat dari disk.`);
    return new Set(entries);
  } catch (error) {
    console.error('[mockDb] ❌ Gagal memuat nullifiers:', error);
    return new Set();
  }
}

function saveNullifiers(nullifiers: Set<string>) {
  try {
    initializeDataDir();
    const plaintext = JSON.stringify(Array.from(nullifiers));
    atomicWriteFile(NULLIFIERS_FILE, encrypt(plaintext));
  } catch (error) {
    console.error('[mockDb] ❌ Gagal menyimpan nullifiers:', error);
  }
}

const globalForDb = global as unknown as {
  mockUsers: Map<string, User>;
  mockSessions: Map<string, KemSession>;
  mockTransactions: VoteTransaction[];
  mockNullifiers: Set<string>;
  _kemCleanupInterval?: ReturnType<typeof setInterval>;
};

export const mockUsers = globalForDb.mockUsers ?? loadUsers();
export const mockSessions = globalForDb.mockSessions ?? new Map<string, KemSession>();
export const mockTransactions = globalForDb.mockTransactions ?? loadTransactions();
export const mockNullifiers = globalForDb.mockNullifiers ?? loadNullifiers();

globalForDb.mockUsers = mockUsers;
globalForDb.mockSessions = mockSessions;
globalForDb.mockTransactions = mockTransactions;
globalForDb.mockNullifiers = mockNullifiers;

if (!globalForDb._kemCleanupInterval) {
  globalForDb._kemCleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [id, s] of mockSessions.entries()) {
      if (now > s.expiresAt) mockSessions.delete(id);
    }
  }, 60_000);
}

export function registerUser(nik: string, nama: string, publicKey: string, authAddress?: string, chaosSalt?: string, zkDid?: any, saltMode?: 'STANDARD' | 'CHAOS' | 'TESTING'): User {
  const newUser: User = {
    nik,
    nama,
    publicKey,
    registeredAt: Date.now(),
    authAddress,
    chaosSalt,
    saltMode,
    zkDid: zkDid ?? null,
  };
  mockUsers.set(nik, newUser);
  saveUsers(mockUsers);
  return newUser;
}

export function registerUsersBatch(usersData: { nik: string; nama: string; publicKey: string; authAddress?: string; chaosSalt?: string; saltMode?: 'STANDARD' | 'CHAOS' | 'TESTING'; zkDid?: any }[]): void {
  for (const u of usersData) {
    const newUser: User = {
      nik: u.nik,
      nama: u.nama,
      publicKey: u.publicKey,
      registeredAt: Date.now(),
      authAddress: u.authAddress,
      chaosSalt: u.chaosSalt,
      saltMode: u.saltMode,
      zkDid: u.zkDid ?? null,
    };
    mockUsers.set(u.nik, newUser);
  }
  saveUsers(mockUsers);
}

export function getUserByNik(nik: string): User | undefined {
  return mockUsers.get(nik);
}

const MAX_KEM_SESSIONS = 500;

export function createKemSession(sessionId: string, secretKey: string, ttlMinutes: number = 5): KemSession {

  const now = Date.now();
  for (const [id, s] of mockSessions.entries()) {
    if (now > s.expiresAt) mockSessions.delete(id);
  }

  if (mockSessions.size >= MAX_KEM_SESSIONS) {
    throw new Error('[mockDb] Server terlalu sibuk: terlalu banyak sesi KEM aktif. Coba lagi nanti.');
  }

  const session: KemSession = {
    sessionId,
    secretKey,
    expiresAt: Date.now() + ttlMinutes * 60 * 1000,
  };
  mockSessions.set(sessionId, session);
  return session;
}

export function getKemSession(sessionId: string): KemSession | undefined {
  const session = mockSessions.get(sessionId);
  if (!session) return undefined;

  if (Date.now() > session.expiresAt) {
    mockSessions.delete(sessionId);
    return undefined;
  }
  return session;
}

export function deleteKemSession(sessionId: string) {
  mockSessions.delete(sessionId);
}

export function addVoteTransaction(tx: VoteTransaction) {
  // Set snarkStatus ke 'pending' jika tidak ada proof saat submit
  if (!tx.semaphoreProof) {
    tx.snarkStatus = 'pending';
  }
  mockTransactions.unshift(tx);
  saveTransactions(mockTransactions);
}

/**
 * Update SNARK proof pada transaksi yang sudah ada.
 * Dipanggil oleh background Groth16 generator setelah proof selesai.
 *
 * @param txHash - Hash transaksi yang perlu diupdate
 * @param proof - Groth16 proof result (null jika gagal)
 * @param status - 'done' atau 'failed'
 */
export function updateSnarkProof(txHash: string, proof: any | null, status: 'done' | 'failed'): boolean {
  const tx = mockTransactions.find(t => t.txHash === txHash);
  if (!tx) {
    console.warn(`[mockDb] updateSnarkProof: txHash tidak ditemukan: ${txHash?.substring(0, 12)}...`);
    return false;
  }
  tx.semaphoreProof = proof;
  tx.snarkStatus = status;
  tx.snarkCompletedAt = Date.now();
  saveTransactions(mockTransactions);
  console.log(`[mockDb] ✅ SNARK proof updated: ${txHash?.substring(0, 12)}... → ${status}`);
  return true;
}



export function deleteVoteTransaction(txHash: string) {
  const initialLength = mockTransactions.length;
  const filtered = mockTransactions.filter(t => t.txHash !== txHash);
  if (filtered.length !== initialLength) {
    mockTransactions.length = 0;
    mockTransactions.push(...filtered);
    saveTransactions(mockTransactions);
  }
}

export function getVoteTransactions(): VoteTransaction[] {
  return mockTransactions;
}

// ─── ZK-Nullifier Registry ───────────────────────────────────────────────────

/**
 * Cek apakah ZK-Nullifier sudah pernah digunakan (mencegah double-vote via ZK).
 * Ini adalah lapisan keamanan kriptografis sesungguhnya — bukan hanya pengecekan voterLeaf.
 */
export function isNullifierUsed(nullifier: string): boolean {
  return mockNullifiers.has(nullifier.toLowerCase());
}

/**
 * Daftarkan ZK-Nullifier ke registry setelah vote berhasil diproses.
 * Nullifier disimpan terenkripsi ke disk agar persisten antar restart server.
 */
export function registerNullifier(nullifier: string): void {
  mockNullifiers.add(nullifier.toLowerCase());
  saveNullifiers(mockNullifiers);
  console.log(`[ZK-Nullifier] ✅ Nullifier registered: ${nullifier.substring(0, 18)}...`);
}

export function getNullifierCount(): number {
  return mockNullifiers.size;
}

export function getWhitelistCountForTps(tpsId: number): number {
  let count = 0;
  const targetPrefix = `Voter #${tpsId}`;
  for (const u of mockUsers.values()) {
    if (u.nama === targetPrefix) {
      count++;
    }
  }
  return count;
}

export function revokeTpsWhitelist(tpsId: number): void {
  const targetPrefix = `Voter #${tpsId}`;
  for (const [nik, u] of mockUsers.entries()) {
    if (u.nama === targetPrefix) {
      mockUsers.delete(nik);
    }
  }
  saveUsers(mockUsers);
}
