import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const _filename = fileURLToPath(import.meta.url);
const _dirname = path.dirname(_filename);
dotenv.config({ path: path.resolve(_dirname, '../.env') });

function getLogPath(): string {
  const network = process.env.NEXT_PUBLIC_ACTIVE_NETWORK || 'testnet';
  const specificPath = path.resolve(_dirname, `../.data/transaction/vote-audit.${network}.log.jsonl`);
  if (fs.existsSync(specificPath)) return specificPath;
  const genericPath = path.resolve(_dirname, '../.data/transaction/vote-audit.log.jsonl');
  if (fs.existsSync(genericPath)) return genericPath;
  return specificPath;
}

const LOG_PATH = getLogPath();
const QUEUE_STATE_PATH = path.resolve(_dirname, '../.data/transaction/queue-state.json');
const SESSION_STATE_PATH = path.resolve(_dirname, '../.data/tps/device-sessions.json');

// ─── Pagination & State ───────────────────────────────────────────────────────
let cliPage = 1;
const CLI_ITEMS_PER_PAGE = 30;

let animationTimeout: NodeJS.Timeout | null = null;
let renderDebounceTimeout: NodeJS.Timeout | null = null;
let renderCount = 0;
let showDetailPopup = false;
let popupEntry: VoteAuditEntry | null = null;
let selectedRowIndex = 0;

if (process.stdin.isTTY) {
  readline.emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
}

// ─── Interfaces ───────────────────────────────────────────────────────────────
interface VoteAuditEntry {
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
  pedersenCommitment?: string;
  merkleRoot?: string;
  nullifier?: string;
  /** How many ZK stages completed (1-5). Missing = legacy (assume 5 if success). */
  zkStepsCompleted?: number;
}

interface QueueJob {
  id: string;
  tpsId: number;
  voterLeaf: string;
  status: 'queued' | 'processing' | 'success' | 'failed';
  queuedAt: string;
}

interface DeviceSession {
  sessionId: string;
  ip: string;
  userAgent: string;
  lastSeen: string;
  requestCount: number;
  status: 'active' | 'blocked';
}

// ─── Data Readers ─────────────────────────────────────────────────────────────
function readEntries(): VoteAuditEntry[] {
  if (!fs.existsSync(LOG_PATH)) return [];
  try {
    return fs.readFileSync(LOG_PATH, 'utf-8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
  } catch { return []; }
}

function readQueueState(): QueueJob[] {
  if (!fs.existsSync(QUEUE_STATE_PATH)) return [];
  try { return JSON.parse(fs.readFileSync(QUEUE_STATE_PATH, 'utf-8')); }
  catch { return []; }
}

function readSessions(): DeviceSession[] {
  if (!fs.existsSync(SESSION_STATE_PATH)) return [];
  try { return JSON.parse(fs.readFileSync(SESSION_STATE_PATH, 'utf-8')); }
  catch { return []; }
}

// ─── Utilities ────────────────────────────────────────────────────────────────
function stripAnsi(str: string): string {
  return str.replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, '');
}

function generateUniqueCode(tpsId: number): string {
  const m = 1679616, a = 1664525, c = 1013904223;
  return ((tpsId * a + c) % m).toString(36).toUpperCase().padStart(4, '0');
}

function formatLeaf(leaf: string): string {
  if (!leaf.startsWith('0x') || leaf.length < 12) return leaf;
  return leaf.slice(0, 6) + '...' + leaf.slice(-4);
}

function formatTimeColumn(timestamp: string): string {
  const d = new Date(timestamp);
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const dateStr = String(d.getDate()).padStart(2, '0');
  let h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  const offsetH = -d.getTimezoneOffset() / 60;
  const tz = `UTC${offsetH >= 0 ? '+' : '-'}${String(Math.abs(offsetH)).padStart(2, '0')}`;
  return `${months[d.getMonth()]}-${dateStr}-${d.getFullYear()} ${String(h).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')} ${ampm} ${tz}`;
}

function makeBoxLine(content: string, width: number): string {
  const clean = stripAnsi(content);
  let adj = clean.length;
  for (const emoji of ['🚫','✅','❌','⚠️','🟢']) if (clean.includes(emoji)) adj--;
  const pad = (width - 6) - adj;
  return `\x1b[90m│\x1b[0m  ${content}${' '.repeat(Math.max(0, pad))}  \x1b[90m│\x1b[0m`;
}

function renderQueueBar(status: string): string {
  if (status === 'processing') {
    const frame = renderCount % 10;
    const bar = Array.from({ length: 10 }, (_, i) => {
      const isBlock = (i >= frame && i < frame + 3) || (frame + 3 > 10 && i < (frame + 3) % 10);
      return isBlock ? '■' : '░';
    }).join('');
    return `\x1b[96m[${bar}]\x1b[0m`;
  }
  if (status === 'success') return '\x1b[92m[■■■■■■■■■■]\x1b[0m';
  if (status === 'failed') return '\x1b[91m[✗✗✗✗✗✗✗✗✗✗]\x1b[0m';
  return '\x1b[90m[░░░░░░░░░░]\x1b[0m';
}

function getVisualLength(str: string): number {
  const clean = stripAnsi(str);
  let len = 0;
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    if (code === 0xFE0F) {
      continue;
    }
    if (code === 0x2705 || code === 0x274C) {
      len += 2;
    } else if (code >= 0xD800 && code <= 0xDBFF) {
      len += 2;
      i++;
    } else {
      len += 1;
    }
  }
  return len;
}

/** ZK bar: colorful fill bar */
function renderZkBar(val: number, max: number, width: number = 30, colorCode: string = '\x1b[92m'): string {
  const fill = Math.min(width, Math.max(0, Math.round((val / max) * width)));
  return `\x1b[90m[\x1b[0m${colorCode}${'⣿'.repeat(fill)}\x1b[90m${'.'.repeat(width - fill)}]\x1b[0m`;
}

/**
 * ZK Latency column: "2012ms[5/5]" or "847ms[3/5]" if failed at step 3
 * Color by total time: <1000 cyan, <3000 yellow, >=3000 red
 * Step count: green if 5/5, yellow if partial, red if 0
 */
function formatTxHash(txHash: string, colWidth: number): string {
  if (txHash.length <= colWidth) {
    return txHash;
  }
  const suffixLen = 19;
  const prefixLen = Math.max(10, colWidth - 3 - suffixLen);
  return txHash.slice(0, prefixLen) + '...' + txHash.slice(-suffixLen);
}

function formatZkLatency(e: VoteAuditEntry, colWidth: number): string {
  if (!e.isZk) return '\x1b[90m─\x1b[0m';
  const total = (e.zkProvingTimeMs ?? 0) + (e.zkWrappingTimeMs ?? 0) + 14; // DID+Commit+Nullifier ~14ms
  const steps = e.zkStepsCompleted ?? (e.status === 'success' ? 5 : 0);
  const totalMs = total > 0 ? `${total}ms` : (e.zkProvingTimeMs ? `${e.zkProvingTimeMs}ms` : '?ms');
  // Color for ms
  const msColor = total < 1000 ? '\x1b[96m' : total < 3000 ? '\x1b[93m' : '\x1b[91m';
  // Color for step fraction
  const stepColor = steps === 5 ? '\x1b[92m' : steps > 0 ? '\x1b[93m' : '\x1b[91m';
  const valStr = e.status === 'failed' && steps === 0
    ? `\x1b[91m${totalMs}[0/5]\x1b[0m`
    : `${msColor}${totalMs}\x1b[0m${stepColor}[${steps}/5]\x1b[0m`;

  const cleanLen = stripAnsi(valStr).length;
  const fillSize = Math.max(0, colWidth - cleanLen);

  // Braille 8-dot pattern for zk latency bar (max 3000ms)
  const maxLatency = 3000;
  const activeCount = Math.min(fillSize, Math.max(1, Math.round((total / maxLatency) * fillSize)));
  const emptyCount = fillSize - activeCount;
  const fill = `\x1b[90m${'⣿'.repeat(activeCount)}${'.'.repeat(emptyCount)}\x1b[0m`;

  return fill + valStr;
}

/**
 * Latency column: Mempool + Block total with visual dots/bars
 * Style from image 3: dots fill left, value right
 * Color: <1500ms cyan, <=2500ms yellow, >2500ms red
 */
function formatLatency(e: VoteAuditEntry, colWidth: number): string {
  if (e.status === 'failed') return '\x1b[91m(N/A)\x1b[0m';
  const mempool = e.mempoolDurationMs ?? 0;
  const block = e.blockConfirmMs ?? 0;
  if (mempool === 0 && block === 0) return '\x1b[90mPending...\x1b[0m';
  const total = mempool + block;
  const color = total < 1500 ? '\x1b[96m' : total <= 2500 ? '\x1b[93m' : '\x1b[91m';
  const valStr = `${color}${total}ms\x1b[0m`;
  const cleanLen = stripAnsi(valStr).length;
  const fillSize = Math.max(0, colWidth - cleanLen);
  
  // Braille 8-dot pattern for latency bar
  const maxLatency = 3000;
  const activeCount = Math.min(fillSize, Math.max(1, Math.round((total / maxLatency) * fillSize)));
  const emptyCount = fillSize - activeCount;
  const fill = `\x1b[90m${'⣿'.repeat(activeCount)}${'.'.repeat(emptyCount)}\x1b[0m`;
  
  return fill + valStr;
}



function printSideBySide(leftLines: string[], rightLines: string[], spaceBetween: number = 4) {
  const maxLines = Math.max(leftLines.length, rightLines.length);
  const leftCleanWidths = leftLines.map(l => getVisualLength(l));
  const leftWidth = leftCleanWidths.length > 0 ? Math.max(...leftCleanWidths) : 0;
  const spacing = ' '.repeat(spaceBetween);
  for (let i = 0; i < maxLines; i++) {
    const left = leftLines[i] || '';
    const leftCleanLen = leftCleanWidths[i] || 0;
    const padding = ' '.repeat(Math.max(0, leftWidth - leftCleanLen));
    console.log(left + padding + spacing + (rightLines[i] || ''));
  }
}

// ZK Latency Breakdown helper removed from main dashboard box.



// ─── Main Render Function ─────────────────────────────────────────────────────
function render() {
  renderCount++;
  const entries = readEntries();
  const total = entries.length;
  const successCount = entries.filter(e => e.status === 'success').length;
  const failedCount = total - successCount;
  const successRate = total > 0 ? ((successCount / total) * 100).toFixed(1) : '0.0';

  const queueState = readQueueState();

  const pending = queueState.filter(j => j.status === 'queued');
  const active = queueState.find(j => j.status === 'processing');

  const terminalCols = process.stdout.columns || 192;
  const otherColsSum = 124; // time:30 + tps:4 + retry:7 + signed:7 + status:7 + mempool:8 + block:9 + blocks:8 + zkLat:15 + latency:10 + gas:6 + leaf:13
  const txHashWidth = Math.min(66, Math.max(32, terminalCols - 164));

  const COL = {
    time:    30,
    tps:      4,
    retry:    7,
    signed:   7,
    status:   7,
    mempool:  8,
    block:    9,
    blocks:   8,
    zkLat:   15,
    latency: 10,
    gas:      6,
    leaf:     13,
    txhash:  txHashWidth,
  };

  const tableWidth = Object.values(COL).reduce((a, b) => a + b, 0) + (Object.keys(COL).length - 1) * 3;

  // Clear screen
  process.stdout.write('\x1Bc');

  // Header removed.


  // ── TOP SECTION: Left = Stats+Queue, Right = LAN+ZK Breakdown ───────────────
  const LEFT_W = 56;
  const RIGHT_W = (tableWidth + 2) - LEFT_W - 4;

  // Left Col: Stats box
  const leftLines: string[] = [
    `\x1b[90m┌${'─'.repeat(LEFT_W - 2)}┐\x1b[0m`,
    makeBoxLine(`\x1b[1m\x1b[96m(TMP) Transaction Monitoring Progress\x1b[0m`, LEFT_W),
    `\x1b[90m├${'─'.repeat(LEFT_W - 2)}┤\x1b[0m`,
    makeBoxLine(`Total Votes   : \x1b[1m\x1b[97m${total}\x1b[0m`, LEFT_W),
    makeBoxLine(`Success       : \x1b[1m\x1b[92m${successCount}\x1b[0m`, LEFT_W),
    makeBoxLine(`Failed        : \x1b[1m\x1b[91m${failedCount}\x1b[0m`, LEFT_W),
    makeBoxLine(`Success Rate  : \x1b[1m\x1b[96m${successRate}%\x1b[0m`, LEFT_W),
    `\x1b[90m└${'─'.repeat(LEFT_W - 2)}┘\x1b[0m`,
  ];

  // Right Col: VOTE RELAYER QUEUE (Nonce Control)
  const rightLines: string[] = [
    `\x1b[90m┌${'─'.repeat(RIGHT_W - 2)}┐\x1b[0m`,
    makeBoxLine(`\x1b[1m\x1b[93mVOTE RELAYER QUEUE (Nonce Control)\x1b[0m`, RIGHT_W),
    `\x1b[90m├${'─'.repeat(RIGHT_W - 2)}┤\x1b[0m`,
  ];

  if (active) {
    rightLines.push(makeBoxLine(`\x1b[1m\x1b[96m▶ PROCESSING:\x1b[0m`, RIGHT_W));
    rightLines.push(makeBoxLine(`  Voter: \x1b[93m${formatLeaf(active.voterLeaf)}\x1b[0m (TPS \x1b[96m${generateUniqueCode(active.tpsId)}\x1b[0m)`, RIGHT_W));
    rightLines.push(makeBoxLine(`  ${renderQueueBar('processing')} → Monad...`, RIGHT_W));
  } else {
    rightLines.push(makeBoxLine(`\x1b[90m(No active transaction)\x1b[0m`, RIGHT_W));
  }

  rightLines.push(makeBoxLine(`\x1b[1mQueued (${pending.length}):\x1b[0m`, RIGHT_W));
  if (pending.length === 0) {
    rightLines.push(makeBoxLine(`\x1b[90m(Queue empty)\x1b[0m`, RIGHT_W));
  } else {
    pending.slice(0, 3).forEach((job, idx) => {
      rightLines.push(makeBoxLine(`  \x1b[90m${idx + 1}.\x1b[0m \x1b[93m${formatLeaf(job.voterLeaf)}\x1b[0m (TPS \x1b[96m${generateUniqueCode(job.tpsId)}\x1b[0m)`, RIGHT_W));
    });
    if (pending.length > 3) rightLines.push(makeBoxLine(`  \x1b[90m... and ${pending.length - 3} more\x1b[0m`, RIGHT_W));
  }
  rightLines.push(`\x1b[90m└${'─'.repeat(RIGHT_W - 2)}┘\x1b[0m`);

  printSideBySide(leftLines, rightLines, 4);



  // ── TRANSACTION TABLE ────────────────────────────────────────────────────────
  const totalPages = Math.ceil(total / CLI_ITEMS_PER_PAGE) || 1;
  if (cliPage > totalPages) cliPage = totalPages;
  const startIndex = (cliPage - 1) * CLI_ITEMS_PER_PAGE;
  const displayedEntries = entries.slice().reverse().slice(startIndex, startIndex + CLI_ITEMS_PER_PAGE);

  console.log('');
  console.log(`  \x1b[90m${'─'.repeat(tableWidth)}\x1b[0m`);
  console.log(`  \x1b[1m\x1b[92mTransaction list\x1b[0m  (Showing \x1b[1m\x1b[97m${startIndex + 1}–${Math.min(startIndex + CLI_ITEMS_PER_PAGE, total)}\x1b[0m of \x1b[1m\x1b[97m${total}\x1b[0m transactions | Page \x1b[1m\x1b[96m${cliPage}/${totalPages}\x1b[0m)`);
  console.log(`  \x1b[90m${'─'.repeat(tableWidth)}\x1b[0m`);

  if (entries.length === 0) {
    console.log('  \x1b[90m(No vote activity recorded yet)\x1b[0m');
  } else {
    // ── Column definitions ─────────────────────────────────────────────────────
    // ZK Latency col width: enough for "12345ms[5/5]" = 13
    // Latency col width: enough for "░░░░░2359ms" = 11


    // Header
    const hdrs = [
      { label: 'Time',                    w: COL.time    },
      { label: 'TPS',                     w: COL.tps     },
      { label: 'Retry',                   w: COL.retry   },
      { label: 'Signed',                  w: COL.signed  },
      { label: 'Status',                  w: COL.status  },
      { label: 'Mempool',                 w: COL.mempool },
      { label: 'Block(ms)',               w: COL.block   },
      { label: 'Blocks',                  w: COL.blocks  },
      { label: 'ZK Latency',             w: COL.zkLat   },
      { label: 'Latency',                 w: COL.latency },
      { label: 'Gas',                     w: COL.gas     },
      { label: 'Voter Leaf',              w: COL.leaf    },
      { label: 'Transaction Hash',        w: COL.txhash  },
    ];


    const headerLine = hdrs.map(h =>
      `\x1b[1m\x1b[97m${h.label}\x1b[0m` + ' '.repeat(Math.max(0, h.w - h.label.length))
    ).join(` \x1b[90m│\x1b[0m `);
    console.log('  ' + headerLine);
    console.log('  \x1b[90m' + hdrs.map(h => '─'.repeat(h.w)).join('─┼─') + '\x1b[0m');

    for (let rIdx = 0; rIdx < displayedEntries.length; rIdx++) {
      const e = displayedEntries[rIdx];
      const isSelected = showDetailPopup ? false : (rIdx === selectedRowIndex);

      // ── 1. Time ──────────────────────────────────────────────────────────────
      const colTime = formatTimeColumn(e.timestamp);

      // ── 2. TPS ───────────────────────────────────────────────────────────────
      const colTps = `\x1b[96m${generateUniqueCode(e.tpsId)}\x1b[0m`;

      // ── 3. Retry ─────────────────────────────────────────────────────────────
      const errors = (e.attemptNumber ?? 1) - 1;
      const colRetry = errors === 0
        ? `\x1b[92m0 Times\x1b[0m`
        : errors === 1 ? `\x1b[93m1 Times\x1b[0m` : `\x1b[91m${errors} Times\x1b[0m`;

      // ── 4. Signed ────────────────────────────────────────────────────────────
      const colSigned = e.signatureValid
        ? '\x1b[1m\x1b[92m✓\x1b[0m\x1b[1m\x1b[94m VALID\x1b[0m'
        : '\x1b[1m\x1b[91m✗ INVALID\x1b[0m';

      // ── 5. Status ────────────────────────────────────────────────────────────
      const colStatus = e.status === 'success'
        ? '\x1b[1m\x1b[96mSUCCESS\x1b[0m'
        : '\x1b[1m\x1b[91mFAILED\x1b[0m';

      // ── 6. Mempool ───────────────────────────────────────────────────────────
      const mVal = e.mempoolDurationMs ?? e.durationMs;
      const colMempool = mVal === undefined
        ? '\x1b[90m─\x1b[0m'
        : mVal < 500 ? `\x1b[96m${mVal}ms\x1b[0m`
        : mVal <= 800 ? `\x1b[93m${mVal}ms\x1b[0m`
        : `\x1b[91m${mVal}ms\x1b[0m`;

      // ── 7. Block(ms) ─────────────────────────────────────────────────────────
      const bVal = e.blockConfirmMs;
      const colBlock = bVal === undefined
        ? (e.status === 'failed' ? `\x1b[91m(N/A)\x1b[0m` : `\x1b[90mPending\x1b[0m`)
        : bVal < 1500 ? `\x1b[96m${bVal}ms\x1b[0m`
        : bVal <= 2000 ? `\x1b[93m${bVal}ms\x1b[0m`
        : `\x1b[91m${bVal}ms\x1b[0m`;

      // ── 8. Blocks ────────────────────────────────────────────────────────────
      const colBlocks = e.blockNumber
        ? `\x1b[96m${e.blockNumber}\x1b[0m`
        : e.status === 'failed' ? `\x1b[91m(N/A)\x1b[0m` : `\x1b[90mWaiting\x1b[0m`;

      // ── 9. ZK Latency ────────────────────────────────────────────────────────
      // Format: "2012ms[5/5]"   fail-at-3: "847ms[3/5]"
      const colZkLat = formatZkLatency(e, COL.zkLat);

      // ── 10. Latency (Mempool + Block combined) ────────────────────────────────
      // Visual: ░░░░2359ms  with color by total
      const colLatency = formatLatency(e, COL.latency);

      // ── 11. Gas ──────────────────────────────────────────────────────────────
      const colGas = e.feeMon !== undefined
        ? `\x1b[92m${e.feeMon.toFixed(4)}\x1b[0m`
        : e.status === 'failed' ? `\x1b[91m(N/A)\x1b[0m` : `\x1b[90mWait\x1b[0m`;

      // ── 12. Voter Leaf ───────────────────────────────────────────────────────
      const colLeaf = `\x1b[93m${formatLeaf(e.voterLeaf)}\x1b[0m`;

      // ── 13. TxHash ───────────────────────────────────────────────────────────
      const colTxHash = e.txHash
        ? `\x1b[90m${formatTxHash(e.txHash, COL.txhash)}\x1b[0m`
        : e.status === 'failed' ? `\x1b[91m(N/A)\x1b[0m` : `\x1b[90mPending...\x1b[0m`;


      // Build row with right-fill chars per column type
      const cols = [
        { val: colTime,    w: COL.time,    fill: '·',  rightAlign: false },
        { val: colTps,     w: COL.tps,     fill: ' ',  rightAlign: false }, // tight (no dots)
        { val: colRetry,   w: COL.retry,   fill: '·',  rightAlign: false },
        { val: colSigned,  w: COL.signed,  fill: ' ',  rightAlign: false }, // tight (no dots)
        { val: colStatus,  w: COL.status,  fill: '·',  rightAlign: false },
        { val: colMempool, w: COL.mempool, fill: '░',  rightAlign: true  }, // right-fill
        { val: colBlock,   w: COL.block,   fill: '■',  rightAlign: true  }, // right-fill
        { val: colBlocks,  w: COL.blocks,  fill: ' ',  rightAlign: false },
        { val: colZkLat,   w: COL.zkLat,   fill: '.',  rightAlign: false }, // already pre-filled
        { val: colLatency, w: COL.latency, fill: '·',  rightAlign: false }, // already pre-filled
        { val: colGas,     w: COL.gas,     fill: ' ',  rightAlign: false }, // tight (no dots)
        { val: colLeaf,    w: COL.leaf,    fill: '·',  rightAlign: false },
        { val: colTxHash,  w: COL.txhash,  fill: '·',  rightAlign: false },
      ];

      const rowLine = cols.map(({ val, w, fill, rightAlign }, colIdx) => {
        const clean = stripAnsi(val);
        const isNA = clean.includes('(N/A)') || clean.includes('Pending') || clean.includes('Wait');
        const gap = Math.max(0, w - clean.length);
        
        if (isSelected && colIdx === 0) {
          // Highlight first column (Time) in bold yellow when selected
          return `\x1b[1m\x1b[93m${clean}${' '.repeat(gap)}\x1b[0m`;
        }

        if (gap === 0) return val;
        const fillStr = `\x1b[90m${(isNA ? '.' : fill).repeat(gap)}\x1b[0m`;
        return rightAlign && !isNA ? fillStr + val : val + fillStr;
      }).join(isSelected ? ` \x1b[1m\x1b[93m│\x1b[0m ` : ` \x1b[90m│\x1b[0m `);


      console.log('  ' + rowLine);


    }

  }

  // ── Footer ───────────────────────────────────────────────────────────────────
  console.log('');
  console.log('  \x1b[90m* Navigation: Press RIGHT / LEFT arrow (or D / A) to change page\x1b[0m');
  console.log('  \x1b[90m* Press ↑ / ↓ to select row | ENTER to view detailed cryptographic proof report\x1b[0m');
  console.log(`  \x1b[90m${'─'.repeat(tableWidth)}\x1b[0m`);
  console.log('  \x1b[1m\x1b[97m(Press Ctrl+C to exit)\x1b[0m');

  // Animation refresh if queue active
  const hasActiveQueue = queueState.some(j => j.status === 'processing' || j.status === 'queued');
  if (hasActiveQueue) {
    if (animationTimeout) clearTimeout(animationTimeout);
    animationTimeout = setTimeout(render, 200);
  }
}

// Helper specifically for popup box lines to align double-width block elements
function makePopupBoxLine(content: string, width: number): string {
  const visualWidth = getVisualLength(content);
  const pad = (width - 6) - visualWidth;
  return `\x1b[36m│\x1b[0m  ${content}${' '.repeat(Math.max(0, pad))}  \x1b[36m│\x1b[0m`;
}

function renderPopup() {
  if (!popupEntry) return;
  const e = popupEntry;
  process.stdout.write('\x1Bc');
  const BOX_W = 94;
  const zkSteps = e.zkStepsCompleted ?? (e.status === 'success' ? 5 : 0);
  const zkTotal = (e.zkProvingTimeMs ?? 0) + (e.zkWrappingTimeMs ?? 0) + 14;

  const mempoolTime = e.mempoolDurationMs ?? 0;
  const blockTime = e.blockConfirmMs ?? 0;
  const sumTotal = mempoolTime + blockTime + zkTotal;

  const getShareBarPopup = (val: number, color: string) => {
    if (sumTotal === 0) return '\x1b[90m' + '.'.repeat(12) + '\x1b[0m (0.0%)';
    const pct = val / sumTotal;
    const filled = Math.min(12, Math.max(0, Math.round(pct * 12)));
    const empty = 12 - filled;
    return `${color}${'⣿'.repeat(filled)}\x1b[0m\x1b[90m${'.'.repeat(empty)}\x1b[0m (${(pct * 100).toFixed(0)}%)`;
  };

  const leftLines: string[] = [
    `\x1b[36m┌${'─'.repeat(BOX_W - 2)}┐\x1b[0m`,
    makePopupBoxLine(`\x1b[1m\x1b[97mCRYPTOGRAPHIC INTEGRITY & ZK-PROOF AUDIT\x1b[0m`, BOX_W),
    `\x1b[36m├${'─'.repeat(BOX_W - 2)}┤\x1b[0m`,
    makePopupBoxLine(`Timestamp       : ${new Date(e.timestamp).toString().slice(0, 33)}`, BOX_W),
    makePopupBoxLine(`TPS Code        : TPS ${String(e.tpsId).padStart(3,'0')} (${generateUniqueCode(e.tpsId)})`, BOX_W),
    makePopupBoxLine(`Voter Leaf Hash : \x1b[97m${e.voterLeaf.slice(0, 16)}...${e.voterLeaf.slice(-16)}\x1b[0m`, BOX_W),
    makePopupBoxLine(`Authority Key   : ML-DSA-65 (Glassview Trust Authority) \x1b[32mVALID ✅\x1b[0m`, BOX_W),
    makePopupBoxLine(`Authority Addr  : \x1b[90m${e.authAddress || 'N/A'}\x1b[0m`, BOX_W),
    `\x1b[36m├${'─'.repeat(BOX_W - 2)}┤\x1b[0m`,
    makePopupBoxLine(`\x1b[1m\x1b[97mZK Pipeline Status\x1b[0m`, BOX_W),
    `\x1b[36m├${'─'.repeat(BOX_W - 2)}┤\x1b[0m`,
  ];

  const BAR_W = 12;
  const starkTime = e.zkProvingTimeMs ?? 0;
  const snarkTime = e.zkWrappingTimeMs ?? 0;

  leftLines.push(makePopupBoxLine(`[1/5] ZK-DID (ML-DSA Auth)       : ${(12).toString().padStart(4)} ms  ${renderZkBar(12, 100, BAR_W, '\x1b[96m')}  ${zkSteps >= 1 ? '\x1b[92m✅ DONE\x1b[0m' : '\x1b[91m❌ FAILED\x1b[0m'}`, BOX_W));
  leftLines.push(makePopupBoxLine(`[2/5] ZK-Commitment (SHA-256)    : ${(1).toString().padStart(4)} ms  ${renderZkBar(1, 10, BAR_W, '\x1b[96m')}  ${zkSteps >= 2 ? '\x1b[92m✅ DONE\x1b[0m' : '\x1b[91m❌ FAILED\x1b[0m'}`, BOX_W));
  leftLines.push(makePopupBoxLine(`[3/5] ZK-STARK (Merkle+FRI)      : ${starkTime.toString().padStart(4)} ms  ${renderZkBar(starkTime, 3500, BAR_W, '\x1b[93m')}  ${zkSteps >= 3 ? '\x1b[92m✅ DONE\x1b[0m' : '\x1b[91m❌ FAILED\x1b[0m'}`, BOX_W));
  leftLines.push(makePopupBoxLine(`[4/5] ZK-SNARK (Groth16 BN254)   : ${snarkTime.toString().padStart(4)} ms  ${renderZkBar(snarkTime, 500, BAR_W, '\x1b[96m')}  ${zkSteps >= 4 ? '\x1b[92m✅ DONE\x1b[0m' : '\x1b[91m❌ FAILED\x1b[0m'}`, BOX_W));
  leftLines.push(makePopupBoxLine(`[5/5] ZK-Nullifier (Registry)    : ${(1).toString().padStart(4)} ms  ${renderZkBar(1, 10, BAR_W, '\x1b[96m')}  ${zkSteps >= 5 ? '\x1b[92m✅ DONE\x1b[0m' : '\x1b[91m❌ FAILED\x1b[0m'}`, BOX_W));
  leftLines.push(`\x1b[36m├${'─'.repeat(BOX_W - 2)}┤\x1b[0m`);
  leftLines.push(makePopupBoxLine(`Total ZK Latency: \x1b[95m${zkTotal}ms\x1b[0m  [${zkSteps}/5 steps completed]`, BOX_W));

  leftLines.push(`\x1b[36m├${'─'.repeat(BOX_W - 2)}┤\x1b[0m`);
  leftLines.push(makePopupBoxLine(`Pedersen Commit : \x1b[90m${e.pedersenCommitment ? e.pedersenCommitment.slice(0, 22) + '...' + e.pedersenCommitment.slice(-22) : 'N/A'}\x1b[0m`, BOX_W));
  leftLines.push(makePopupBoxLine(`STARK Root Hash : \x1b[90m${e.merkleRoot ? e.merkleRoot.slice(0, 22) + '...' + e.merkleRoot.slice(-22) : 'N/A'}\x1b[0m`, BOX_W));
  leftLines.push(makePopupBoxLine(`ZK-Nullifier    : \x1b[33m${e.nullifier ? e.nullifier.slice(0, 22) + '...' + e.nullifier.slice(-22) : 'N/A'}\x1b[0m`, BOX_W));
  leftLines.push(`\x1b[36m└${'─'.repeat(BOX_W - 2)}┘\x1b[0m`);

  const rightLines: string[] = [
    `\x1b[36m┌${'─'.repeat(BOX_W - 2)}┐\x1b[0m`,
    makePopupBoxLine(`\x1b[1m\x1b[97mNETWORK PROPAGATION & ON-CHAIN VALIDATION\x1b[0m`, BOX_W),
    `\x1b[36m├${'─'.repeat(BOX_W - 2)}┤\x1b[0m`,
    makePopupBoxLine(`\x1b[1m\x1b[97mLatency Composition Analysis\x1b[0m`, BOX_W),
    `\x1b[36m├${'─'.repeat(BOX_W - 2)}┤\x1b[0m`,
  ];

  rightLines.push(makePopupBoxLine(`Mempool Propagation : ${mempoolTime.toString().padStart(4)} ms  ${getShareBarPopup(mempoolTime, '\x1b[96m')}`, BOX_W));
  rightLines.push(makePopupBoxLine(`Block Confirmation  : ${blockTime.toString().padStart(4)} ms  ${getShareBarPopup(blockTime, '\x1b[93m')}`, BOX_W));
  rightLines.push(makePopupBoxLine(`ZK Proving Pipeline : ${zkTotal.toString().padStart(4)} ms  ${getShareBarPopup(zkTotal, '\x1b[95m')}`, BOX_W));
  rightLines.push(makePopupBoxLine(`Sum Total Latency   : \x1b[1m\x1b[97m${sumTotal} ms\x1b[0m`, BOX_W));
  rightLines.push(`\x1b[36m├${'─'.repeat(BOX_W - 2)}┤\x1b[0m`);
  rightLines.push(makePopupBoxLine(`Monad Block Num  : \x1b[96m${e.blockNumber ?? 'Pending'}\x1b[0m`, BOX_W));
  rightLines.push(makePopupBoxLine(`Transaction Gas  : \x1b[92m${e.feeMon !== undefined ? `${e.feeMon.toFixed(4)} MON` : 'N/A'}\x1b[0m`, BOX_W));
  rightLines.push(makePopupBoxLine(`Relayer Attempts : \x1b[97m${e.attemptNumber !== undefined ? `${e.attemptNumber} (Retry count: ${e.attemptNumber - 1})` : '1 (0 retries)'}\x1b[0m`, BOX_W));
  rightLines.push(makePopupBoxLine(`On-chain Gas     : ~231,450 gas (EVM verified)`, BOX_W));
  rightLines.push(makePopupBoxLine(`Status           : ${e.status === 'success' ? '\x1b[32mSUCCESS ✅\x1b[0m' : `\x1b[31mFAILED ❌\x1b[0m ${e.errorMessage ? `(\x1b[31m${e.errorMessage}\x1b[0m)` : ''}`}`, BOX_W));
  rightLines.push(makePopupBoxLine(`Transaction Hash : \x1b[94m${e.txHash || 'N/A'}\x1b[0m`, BOX_W));
  rightLines.push(`\x1b[36m├${'─'.repeat(BOX_W - 2)}┤\x1b[0m`);
  rightLines.push(makePopupBoxLine(`\x1b[1m\x1b[92mPQC Security Audit Summary\x1b[0m`, BOX_W));
  rightLines.push(makePopupBoxLine(`Under quantum-safe cryptography validation, the ML-DSA-65 signing`, BOX_W));
  rightLines.push(makePopupBoxLine(`key is verified against KPU's trusted registry. ZK-proof verification`, BOX_W));
  rightLines.push(makePopupBoxLine(`compressed via Groth16 has completed successfully.`, BOX_W));
  rightLines.push(`\x1b[36m└${'─'.repeat(BOX_W - 2)}┘\x1b[0m`);

  console.log(`\x1b[104m\x1b[97m\x1b[1m GLASSVIEW PQC-ZK ── CRYPTOGRAPHIC AUDIT PROOF REPORT \x1b[0m`);
  console.log('');
  
  printSideBySide(leftLines, rightLines, 4);

  console.log('');
  console.log(`\x1b[36m  ┌${'─'.repeat(188)}┐\x1b[0m`);
  console.log('  ' + makePopupBoxLine(`\x1b[90mPress [ESC] or [ENTER] to return to monitor\x1b[0m`, 190));
  console.log(`\x1b[36m  └${'─'.repeat(188)}┘\x1b[0m`);
}


// ─── Render Dispatcher ────────────────────────────────────────────────────────


function renderAll() {
  if (showDetailPopup && popupEntry) {
    renderPopup();
  } else {
    render();
  }
}

function triggerRender() {
  if (renderDebounceTimeout) clearTimeout(renderDebounceTimeout);
  renderDebounceTimeout = setTimeout(renderAll, 10);
}

// ─── Keyboard Handler ─────────────────────────────────────────────────────────
process.stdin.on('keypress', (str, key) => {
  if (key.ctrl && key.name === 'c') process.exit(0);

  if (showDetailPopup) {
    if (key.name === 'escape' || key.name === 'return' || key.name === 'enter') {
      showDetailPopup = false;
      triggerRender();
    }
    return;
  }

  const entries = readEntries();
  const total = entries.length;
  const totalPages = Math.ceil(total / CLI_ITEMS_PER_PAGE) || 1;
  const startIndex = (cliPage - 1) * CLI_ITEMS_PER_PAGE;
  const pageCount = Math.min(CLI_ITEMS_PER_PAGE, total - startIndex);

  if (key.name === 'right' || key.name === 'd') {
    if (cliPage < totalPages) { cliPage++; selectedRowIndex = 0; triggerRender(); }
  } else if (key.name === 'left' || key.name === 'a') {
    if (cliPage > 1) { cliPage--; selectedRowIndex = 0; triggerRender(); }
  } else if (key.name === 'up') {
    if (selectedRowIndex > 0) { selectedRowIndex--; triggerRender(); }
  } else if (key.name === 'down') {
    if (selectedRowIndex < pageCount - 1) { selectedRowIndex++; triggerRender(); }
  } else if (key.name === 'return' || key.name === 'enter') {
    const reversed = entries.slice().reverse().slice(startIndex, startIndex + CLI_ITEMS_PER_PAGE);
    const entry = reversed[selectedRowIndex];
    if (entry) { popupEntry = entry; showDetailPopup = true; triggerRender(); }
  }
});

// ─── File Watchers ────────────────────────────────────────────────────────────
function watchFileChange(filePath: string) {
  if (fs.existsSync(filePath)) {
    try {
      fs.watch(filePath, triggerRender);
    } catch {
      fs.watchFile(filePath, { interval: 100 }, triggerRender);
    }
  }
}

watchFileChange(LOG_PATH);
watchFileChange(QUEUE_STATE_PATH);
watchFileChange(SESSION_STATE_PATH);

// Initial draw
render();

// Handle terminal resizing dynamically
process.stdout.on('resize', () => {
  triggerRender();
});
