import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface User {
  nik: string;
  nama: string;
  publicKey: string;
  registeredAt: number;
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
}

const DATA_DIR          = path.join(process.cwd(), '.data');
const USERS_FILE        = path.join(DATA_DIR, 'users.enc');
const TRANSACTIONS_FILE = path.join(DATA_DIR, 'transactions.enc');
const ALGORITHM         = 'aes-256-gcm';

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
  const iv  = crypto.randomBytes(12);

  const cipher    = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag   = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decrypt(encryptedData: string): string {
  const key   = getEncryptionKey();
  const parts = encryptedData.split(':');

  if (parts.length !== 3) throw new Error('[mockDb] Format data terenkripsi tidak valid.');

  const iv         = Buffer.from(parts[0], 'hex');
  const authTag    = Buffer.from(parts[1], 'hex');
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

  // Windows fallback: renameSync dapat gagal dengan EPERM/EEXIST saat
  // file tujuan sedang dikunci (antivirus, concurrent read, dsb).
  // copyFileSync + unlink menjaga data tetap aman.
  try {
    fs.copyFileSync(tmpPath, filePath);
    try { fs.unlinkSync(tmpPath); } catch {}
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

    const legacyFile = path.join(DATA_DIR, 'voteHistory.json');
    if (fs.existsSync(legacyFile) && !fs.existsSync(TRANSACTIONS_FILE)) {
      const legacyData = fs.readFileSync(legacyFile, 'utf-8');
      const transactions: VoteTransaction[] = JSON.parse(legacyData);
      saveTransactions(transactions);
      fs.unlinkSync(legacyFile);
      if (process.env.NODE_ENV !== 'production') console.log(`[mockDb] 🔄 Migrasi ${transactions.length} transaksi dari plaintext ke enkripsi selesai.`);
      return transactions;
    }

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

const globalForDb = global as unknown as {
  mockUsers: Map<string, User>;
  mockSessions: Map<string, KemSession>;
  mockTransactions: VoteTransaction[];
  _kemCleanupInterval?: ReturnType<typeof setInterval>;
};

export const mockUsers        = globalForDb.mockUsers        ?? loadUsers();
export const mockSessions     = globalForDb.mockSessions     ?? new Map<string, KemSession>();
export const mockTransactions = globalForDb.mockTransactions ?? loadTransactions();

globalForDb.mockUsers        = mockUsers;
globalForDb.mockSessions     = mockSessions;
globalForDb.mockTransactions = mockTransactions;

if (!globalForDb._kemCleanupInterval) {
  globalForDb._kemCleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [id, s] of mockSessions.entries()) {
      if (now > s.expiresAt) mockSessions.delete(id);
    }
  }, 60_000);
}

export function registerUser(nik: string, nama: string, publicKey: string): User {
  const newUser: User = {
    nik,
    nama,
    publicKey,
    registeredAt: Date.now(),
  };
  mockUsers.set(nik, newUser);
  saveUsers(mockUsers);
  return newUser;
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
  mockTransactions.unshift(tx);
  saveTransactions(mockTransactions);
}

export function getVoteTransactions(): VoteTransaction[] {
  return mockTransactions;
}
