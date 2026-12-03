import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export type VoteNetwork = 'mainnet' | 'testnet';

export function getLogPath(network: VoteNetwork): string {
  // If the specific file exists, use it; otherwise fallback to the generic log file
  const specificPath = path.resolve(`.data/transaction/vote-audit.${network}.log.jsonl`);
  if (fs.existsSync(specificPath)) return specificPath;
  const genericPath = path.resolve('.data/transaction/vote-audit.log.jsonl');
  if (fs.existsSync(genericPath)) return genericPath;
  return specificPath; // default
}

export interface VoteAuditEntry {
  timestamp: string;
  tpsId: number;
  voterLeaf: string;
  authAddress: string;
  signatureValid: boolean;
  status: 'success' | 'failed';
  txHash?: string;
  errorMessage?: string;
  attemptNumber?: number;
  durationMs?: number;
  mempoolDurationMs?: number;
  blockConfirmMs?: number;
  feeMon?: number;
  blockNumber?: number;
  isZk?: boolean;
  zkProvingTimeMs?: number;
  zkWrappingTimeMs?: number;
  /** How many ZK stages completed (1-5). Missing = legacy (assume 5 if isZk+success). */
  zkStepsCompleted?: number;
  pedersenCommitment?: string;
  merkleRoot?: string;
  nullifier?: string;
  prevHash?: string;
  hash?: string;
}

function calculateEntryHash(entry: Omit<VoteAuditEntry, 'hash' | 'prevHash'>, prevHash: string): string {
  const content = JSON.stringify({
    timestamp: entry.timestamp,
    tpsId: entry.tpsId,
    voterLeaf: entry.voterLeaf,
    authAddress: entry.authAddress,
    signatureValid: entry.signatureValid,
    status: entry.status,
    txHash: entry.txHash,
    errorMessage: entry.errorMessage,
    attemptNumber: entry.attemptNumber,
    durationMs: entry.durationMs,
    mempoolDurationMs: entry.mempoolDurationMs,
    blockConfirmMs: entry.blockConfirmMs,
    feeMon: entry.feeMon,
    blockNumber: entry.blockNumber,
    isZk: entry.isZk,
    zkProvingTimeMs: entry.zkProvingTimeMs,
    zkWrappingTimeMs: entry.zkWrappingTimeMs,
    zkStepsCompleted: entry.zkStepsCompleted,
    prevHash
  });
  return crypto.createHash('sha256').update(content).digest('hex');
}

function secureRechainLogs(lines: string[]): string[] {
  let prevHash = "0x0000000000000000000000000000000000000000000000000000000000000000";
  return lines.map(line => {
    try {
      const entry = JSON.parse(line) as VoteAuditEntry;
      delete entry.hash;
      delete entry.prevHash;
      const hash = calculateEntryHash(entry, prevHash);
      const chainedEntry = { ...entry, prevHash, hash };
      prevHash = hash;
      return JSON.stringify(chainedEntry);
    } catch {
      return line; // preserve corrupted lines to not hide failures
    }
  });
}

export function verifyLogChain(network: VoteNetwork): { valid: boolean; errorIndex?: number; expected?: string; found?: string } {
  try {
    const LOG_PATH = getLogPath(network);
    if (!fs.existsSync(LOG_PATH)) return { valid: true };

    const lines = fs.readFileSync(LOG_PATH, 'utf-8').trim().split('\n').filter(Boolean);
    let prevHash = "0x0000000000000000000000000000000000000000000000000000000000000000";

    for (let i = 0; i < lines.length; i++) {
      const entry = JSON.parse(lines[i]) as VoteAuditEntry;
      if (entry.prevHash !== prevHash) {
        return { valid: false, errorIndex: i, expected: prevHash, found: entry.prevHash };
      }

      const clone = { ...entry };
      delete clone.hash;
      delete clone.prevHash;
      const expectedHash = calculateEntryHash(clone, prevHash);
      if (entry.hash !== expectedHash) {
        return { valid: false, errorIndex: i, expected: expectedHash, found: entry.hash };
      }
      prevHash = entry.hash!;
    }
    return { valid: true };
  } catch (err) {
    return { valid: false };
  }
}

export function logVoteAttempt(entry: Omit<VoteAuditEntry, 'attemptNumber' | 'hash' | 'prevHash'>) {
  try {
    const activeNetwork = (process.env.NEXT_PUBLIC_ACTIVE_NETWORK || 'testnet') as VoteNetwork;
    const LOG_PATH = getLogPath(activeNetwork);

    const lines = fs.existsSync(LOG_PATH)
      ? fs.readFileSync(LOG_PATH, 'utf-8').trim().split('\n').filter(Boolean)
      : [];
    
    const existing = lines.map((l) => JSON.parse(l));
    const attemptNumber = existing.filter((e: VoteAuditEntry) => e.voterLeaf === entry.voterLeaf).length + 1;

    const newEntry = { ...entry, attemptNumber };
    lines.push(JSON.stringify(newEntry));

    const chainedLines = secureRechainLogs(lines);

    fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
    fs.writeFileSync(LOG_PATH, chainedLines.join('\n') + '\n', 'utf-8');
  } catch (err) {
    console.error('[VoteAuditLog] Gagal menulis log audit pencoblosan:', err);
  }
}

export function updateVoteAttemptStatus(
  voterLeafOrTxHash: string,
  status: 'success' | 'failed',
  errorMessage?: string,
  voterLeaf?: string,
  realConfirmMs?: number,
  feeMon?: number,
  blockNumber?: number
) {
  try {
    const activeNetwork = (process.env.NEXT_PUBLIC_ACTIVE_NETWORK || 'testnet') as VoteNetwork;
    const LOG_PATH = getLogPath(activeNetwork);

    if (!fs.existsSync(LOG_PATH)) return;

    const lines = fs.readFileSync(LOG_PATH, 'utf-8').trim().split('\n').filter(Boolean);
    const updatedLines = lines.map(line => {
      const entry = JSON.parse(line) as VoteAuditEntry;
      
      const matchesHash = !!(entry.txHash && entry.txHash.toLowerCase() === voterLeafOrTxHash.toLowerCase());
      const matchesLeaf = !!(voterLeaf && entry.voterLeaf && entry.voterLeaf.toLowerCase() === voterLeaf.toLowerCase());
      const matchesOrLeaf = !!(entry.voterLeaf && entry.voterLeaf.toLowerCase() === voterLeafOrTxHash.toLowerCase());

      if (matchesHash || matchesLeaf || matchesOrLeaf) {
        entry.status = status;
        if (errorMessage) entry.errorMessage = errorMessage;
        if (realConfirmMs !== undefined) {
          entry.durationMs = realConfirmMs;
          if (entry.mempoolDurationMs !== undefined) {
            entry.blockConfirmMs = Math.max(0, realConfirmMs - entry.mempoolDurationMs);
          } else {
            entry.blockConfirmMs = realConfirmMs;
          }
        }
        if (feeMon !== undefined) {
          entry.feeMon = feeMon;
        }
        if (blockNumber !== undefined) {
          entry.blockNumber = blockNumber;
        }
      }
      return JSON.stringify(entry);
    });

    const chainedLines = secureRechainLogs(updatedLines);
    fs.writeFileSync(LOG_PATH, chainedLines.join('\n') + '\n', 'utf-8');
  } catch (err) {
    console.error('[VoteAuditLog] Gagal memperbarui status log audit pencoblosan:', err);
  }
}
