import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Fix for ES module scope where __dirname is undefined
const _filename = fileURLToPath(import.meta.url);
const _dirname = path.dirname(_filename);

// Load environment variables from workspace root
dotenv.config({ path: path.resolve(_dirname, '../.env') });

function getLogPath(): string {
  const network = process.env.NEXT_PUBLIC_ACTIVE_NETWORK || 'testnet';
  const specificPath = path.resolve(_dirname, `../.data/transaction/vote-audit.${network}.log.jsonl`);
  if (fs.existsSync(specificPath)) return specificPath;
  const genericPath = path.resolve(_dirname, '../.data/transaction/vote-audit.log.jsonl');
  if (fs.existsSync(genericPath)) return genericPath;
  return specificPath; // default
}

const LOG_PATH = getLogPath();
const QUEUE_STATE_PATH = path.resolve(_dirname, '../.data/transaction/queue-state.json');
const SESSION_STATE_PATH = path.resolve(_dirname, '../.data/tps/device-sessions.json');
const REFRESH_MS = 500;

// Pagination and render state variables
let cliPage = 1;
const CLI_ITEMS_PER_PAGE = 25;
let animationTimeout: NodeJS.Timeout | null = null;
let renderDebounceTimeout: NodeJS.Timeout | null = null;

// Enable keyboard raw input reading
if (process.stdin.isTTY) {
  readline.emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
}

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

let renderCount = 0;

function generateUniqueCode(tpsId: number): string {
  const m = 1679616;
  const a = 1664525;
  const c = 1013904223;
  const scrambled = (tpsId * a + c) % m;
  return scrambled.toString(36).toUpperCase().padStart(4, "0");
}

function readEntries(): VoteAuditEntry[] {
  if (!fs.existsSync(LOG_PATH)) return [];
  try {
    return fs.readFileSync(LOG_PATH, 'utf-8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}

function readQueueState(): QueueJob[] {
  if (!fs.existsSync(QUEUE_STATE_PATH)) return [];
  try {
    return JSON.parse(fs.readFileSync(QUEUE_STATE_PATH, 'utf-8'));
  } catch {
    return [];
  }
}

function readSessions(): DeviceSession[] {
  if (!fs.existsSync(SESSION_STATE_PATH)) return [];
  try {
    return JSON.parse(fs.readFileSync(SESSION_STATE_PATH, 'utf-8'));
  } catch {
    return [];
  }
}

function stripAnsi(str: string): string {
  return str.replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, '');
}

function renderProgressBar(status: string): string {
  if (status === 'processing') {
    const frame = renderCount % 10;
    // Interactive sliding wave loading animation: [░░■■■░░░░░]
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

function formatTimeColumn(timestamp: string): string {
  const d = new Date(timestamp);
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = monthNames[d.getMonth()];
  const dateStr = String(d.getDate()).padStart(2, '0');
  const year = d.getFullYear();
  
  let hours = d.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const hoursStr = String(hours).padStart(2, '0');
  const minutesStr = String(d.getMinutes()).padStart(2, '0');
  const secondsStr = String(d.getSeconds()).padStart(2, '0');
  
  const offsetMinutes = d.getTimezoneOffset();
  const offsetHours = -offsetMinutes / 60;
  const absOffsetHours = Math.abs(offsetHours);
  const sign = offsetHours >= 0 ? '+' : '-';
  const tzStr = `UTC${sign}${String(absOffsetHours).padStart(2, '0')}`;
  
  return `${month}-${dateStr}-${year} ${hoursStr}:${minutesStr}:${secondsStr} ${ampm} ${tzStr}`;
}

function formatLeaf(leaf: string): string {
  if (!leaf.startsWith('0x') || leaf.length < 12) return leaf;
  return leaf.slice(0, 6) + '...' + leaf.slice(-4);
}

function makeBoxLine(content: string, width: number): string {
  const cleanContent = stripAnsi(content);
  let adjustedLength = cleanContent.length;
  // Adjust length for emoji characters which take 2 terminal cells
  if (cleanContent.includes('🚫')) adjustedLength -= 1;

  const padAmount = (width - 6) - adjustedLength;
  return `\x1b[90m│\x1b[0m  ${content}${' '.repeat(Math.max(0, padAmount))}  \x1b[90m│\x1b[0m`;
}

function printSideBySide(leftLines: string[], rightLines: string[], spaceBetween: number = 4) {
  const maxLines = Math.max(leftLines.length, rightLines.length);

  const leftCleanWidths = leftLines.map(l => stripAnsi(l).length);
  const leftWidth = leftCleanWidths.length > 0 ? Math.max(...leftCleanWidths) : 0;
  const spacing = ' '.repeat(spaceBetween);

  for (let i = 0; i < maxLines; i++) {
    const left = leftLines[i] || '';
    const leftCleanLen = leftCleanWidths[i] || 0;
    const padding = ' '.repeat(Math.max(0, leftWidth - leftCleanLen));
    const right = rightLines[i] || '';
    console.log(left + padding + spacing + right);
  }
}

function printTable(headers: string[], rows: string[][]) {
  const cleanHeaders = headers.map(h => stripAnsi(h));
  const cleanRows = rows.map(r => r.map(val => stripAnsi(val)));

  const colWidths = headers.map((_, i) => {
    const headerLen = cleanHeaders[i].length;
    const rowLens = cleanRows.map(r => r[i]?.length || 0);
    return Math.max(headerLen, ...rowLens);
  });

  // Print header
  const headerLine = headers.map((h, i) => {
    const cleanLen = cleanHeaders[i].length;
    const pad = ' '.repeat(colWidths[i] - cleanLen);
    return `\x1b[1m\x1b[97m${h}\x1b[0m` + pad;
  }).join(` \x1b[90m│\x1b[0m `);
  console.log('  ' + headerLine);

  // Print separator
  const separator = colWidths.map(w => '─'.repeat(w)).join('─┼─');
  console.log('  \x1b[90m' + separator + '\x1b[0m');

  // Print rows — fill trailing gap with dim characters for visual fullness
  // Column 6 = Block Confirm (░ right-aligned), Column 7 = Block Validated (■ solid block), others = · dot
  // N/A (Failed) cells always use · dots regardless of column
  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const row = rows[rIdx];
    const cleanRow = cleanRows[rIdx];
    const rowLine = row.map((val, i) => {
      const cleanLen = cleanRow[i]?.length || 0;
      const gapSize = colWidths[i] - cleanLen;
      if (gapSize <= 0) return val;
      // N/A cells always use · to avoid ■/▪ after an error label
      const isNA = (cleanRow[i] || '').includes('(N/A)');
      let fillChar = '·';
      if (!isNA && i === 5) fillChar = '░';  // Mempool — light block (right-aligned fill)
      if (!isNA && i === 6) fillChar = '■';  // Block(ms) — solid block (right-aligned fill)
      if (!isNA && i === 7) fillChar = '■';  // Blocks — solid block
      const fill = `\x1b[2m\x1b[90m${fillChar.repeat(gapSize)}\x1b[0m`;
      // Mempool (col 5) & Block(ms) (col 6): right-align — fill on LEFT, value on RIGHT
      if ((i === 5 || i === 6) && !isNA) return fill + val;
      return val + fill;
    }).join(` \x1b[90m│\x1b[0m `);
    console.log('  ' + rowLine);
  }
}


function render() {
  renderCount++;
  const entries = readEntries();
  const total = entries.length;
  const successCount = entries.filter((e) => e.status === 'success').length;
  const failedCount = total - successCount;
  const successRate = total > 0 ? ((successCount / total) * 100).toFixed(1) : '0.0';

  const sessions = readSessions();
  const queueState = readQueueState();
  const pending = queueState.filter((j) => j.status === 'queued');
  const active = queueState.find((j) => j.status === 'processing');

  // Clear console completely (Reset viewport + scrollback buffer on Windows & Unix)
  process.stdout.write('\x1Bc');

  // Top Row Left: Metrics Box
  const leftBoxWidth = 44;
  const leftLines = [
    `\x1b[90m┌${'─'.repeat(leftBoxWidth - 2)}┐\x1b[0m`,
    makeBoxLine(`\x1b[1m\x1b[96m(TMP) Transaction Monitoring Progress\x1b[0m`, leftBoxWidth),
    `\x1b[90m├${'─'.repeat(leftBoxWidth - 2)}┤\x1b[0m`,
    makeBoxLine(`Total Votes       : \x1b[1m\x1b[97m${total}\x1b[0m`, leftBoxWidth),
    makeBoxLine(`Success           : \x1b[1m\x1b[96m${successCount}\x1b[0m`, leftBoxWidth),
    makeBoxLine(`Failed            : \x1b[1m\x1b[91m${failedCount}\x1b[0m`, leftBoxWidth),
    makeBoxLine(`Success Rate      : \x1b[1m\x1b[96m${successRate}%\x1b[0m`, leftBoxWidth),
    `\x1b[90m└${'─'.repeat(leftBoxWidth - 2)}┘\x1b[0m`
  ];

  // Top Row Right: LAN Connections Box
  const activeThresholdMs = 25000; // 25 seconds (prunes refreshed stale sessions quickly)
  const now = Date.now();
  const activeSessions = sessions.filter(s => (now - new Date(s.lastSeen).getTime()) <= activeThresholdMs);

  const rightBoxWidth = 84;
  const rightLines = [
    `\x1b[90m┌${'─'.repeat(rightBoxWidth - 2)}┐\x1b[0m`,
    makeBoxLine(`\x1b[1m\x1b[93mBOOTH LAN CONNECTIONS \x1b[90m—\x1b[0m Detected: \x1b[1m\x1b[96m${activeSessions.length}\x1b[0m active device(s)`, rightBoxWidth),
    `\x1b[90m├${'─'.repeat(rightBoxWidth - 2)}┤\x1b[0m`
  ];

  if (activeSessions.length === 0) {
    rightLines.push(makeBoxLine(`\x1b[90m(No active booth devices at this time)\x1b[0m`, rightBoxWidth));
  } else {
    for (const s of activeSessions) {
      const timeStr = new Date(s.lastSeen).toLocaleTimeString('en-GB');
      const statusStr = s.status === 'blocked' ? '\x1b[1m\x1b[91m🚫 BLOCKED\x1b[0m' : '\x1b[1m\x1b[96m✓ active\x1b[0m';
      const content = `[\x1b[96m${s.sessionId.slice(0, 8)}\x1b[0m] IP: \x1b[90m${s.ip.padEnd(15)}\x1b[0m | Last: \x1b[97m${timeStr}\x1b[0m | Req: \x1b[96m${s.requestCount.toString().padEnd(3)}\x1b[0m | ${statusStr}`;
      rightLines.push(makeBoxLine(content, rightBoxWidth));
    }
  }
  rightLines.push(`\x1b[90m└${'─'.repeat(rightBoxWidth - 2)}┘\x1b[0m`);

  // Print Top Row (Metrics Box & LAN Connections Box side-by-side)
  printSideBySide(leftLines, rightLines, 4);

  // Construct Middle Row: Wide Queue Box (Nonce Control)
  // Inside the box: Left side is Active Process, Right side is Pending Queue.
  const queueBoxWidth = 132;
  const activeColWidth = 60;
  const pendingColWidth = 62;
  const spacingWidth = 4;

  const activeLines: string[] = [];
  if (active) {
    activeLines.push(`\x1b[1m\x1b[96m▶ PROCESSING:\x1b[0m`);
    activeLines.push(`  Voter: \x1b[93m${formatLeaf(active.voterLeaf)}\x1b[0m (TPS \x1b[96m${generateUniqueCode(active.tpsId)}\x1b[0m)`);
    activeLines.push(`  ${renderProgressBar('processing')} sending to Monad...`);
  } else {
    activeLines.push(`\x1b[90m(No active transaction)\x1b[0m`);
  }

  const pendingLines: string[] = [];
  pendingLines.push(`\x1b[1mQueued (${pending.length}):\x1b[0m`);
  if (pending.length === 0) {
    pendingLines.push(`\x1b[90m(Queue empty)\x1b[0m`);
  } else {
    pending.slice(0, 3).forEach((job, idx) => {
      pendingLines.push(`  \x1b[90m${idx + 1}.\x1b[0m \x1b[93m${formatLeaf(job.voterLeaf)}\x1b[0m (TPS \x1b[96m${generateUniqueCode(job.tpsId)}\x1b[0m)`);
    });
    if (pending.length > 3) {
      pendingLines.push(`  \x1b[90m... and ${pending.length - 3} more\x1b[0m`);
    }
  }

  const maxQueueHeight = Math.max(activeLines.length, pendingLines.length);
  const innerQueueRows: string[] = [];
  const spacing = ' '.repeat(spacingWidth);

  for (let i = 0; i < maxQueueHeight; i++) {
    const leftLine = activeLines[i] || '';
    const leftCleanLen = stripAnsi(leftLine).length;
    const leftPad = ' '.repeat(Math.max(0, activeColWidth - leftCleanLen));

    const rightLine = pendingLines[i] || '';
    const rightCleanLen = stripAnsi(rightLine).length;
    const rightPad = ' '.repeat(Math.max(0, pendingColWidth - rightCleanLen));

    innerQueueRows.push(leftLine + leftPad + spacing + rightLine + rightPad);
  }

  const queueBoxLines = [
    `\x1b[90m┌${'─'.repeat(queueBoxWidth - 2)}┐\x1b[0m`,
    makeBoxLine(`\x1b[1m\x1b[93mVOTE RELAYER QUEUE (Nonce Control)\x1b[0m`, queueBoxWidth),
    `\x1b[90m├${'─'.repeat(queueBoxWidth - 2)}┤\x1b[0m`,
    ...innerQueueRows.map(row => makeBoxLine(row, queueBoxWidth)),
    `\x1b[90m└${'─'.repeat(queueBoxWidth - 2)}┘\x1b[0m`
  ];

  // Print Queue Box
  console.log('');
  for (const line of queueBoxLines) {
    console.log(line);
  }

  // Transactions Table Section
  const totalPages = Math.ceil(total / CLI_ITEMS_PER_PAGE) || 1;
  if (cliPage > totalPages) {
    cliPage = totalPages;
  }
  const startIndex = (cliPage - 1) * CLI_ITEMS_PER_PAGE;

  console.log('');
  console.log(`\x1b[90m${'─'.repeat(132)}\x1b[0m`);
  console.log(`  \x1b[1m\x1b[92mTransaction list\x1b[0m  (Showing \x1b[1m\x1b[97m${startIndex + 1}-${Math.min(startIndex + CLI_ITEMS_PER_PAGE, total)}\x1b[0m of \x1b[1m\x1b[97m${total}\x1b[0m transactions | Page \x1b[1m\x1b[96m${cliPage}/${totalPages}\x1b[0m)`);
  console.log(`\x1b[90m${'─'.repeat(132)}\x1b[0m`);

  if (entries.length === 0) {
    console.log('  \x1b[90m(No vote activity recorded yet)\x1b[0m');
  } else {
    const headers = ['Time', 'TPS', 'Retry', 'Signed', 'Status', 'Mempool', 'Block(ms)', 'Blocks', 'Gas', 'Voter Leaf', 'Transaction Hash (TxHash)'];
    const displayedEntries = entries.slice().reverse().slice(startIndex, startIndex + CLI_ITEMS_PER_PAGE);
    const rows = displayedEntries.map((e) => [
      // 1. Time
      formatTimeColumn(e.timestamp),

      // 2. TPS
      `\x1b[96m${generateUniqueCode(e.tpsId)}\x1b[0m`,

      // 3. Retry: errors = attemptNumber - 1. 0 errors = green, 1 error = yellow, 2+ errors = red
      (() => {
        const errors = (e.attemptNumber ?? 1) - 1;
        if (errors === 0) return `\x1b[92m0 Times\x1b[0m`;
        if (errors === 1) return `\x1b[93m1 Times\x1b[0m`;
        return `\x1b[91m${errors} Times\x1b[0m`;
      })(),

      // 4. DSV (Digital Signature Verification): ✓ green, VALID bright magenta / ✗ INVALID red
      e.signatureValid ? '\x1b[1m\x1b[92m✓\x1b[0m\x1b[1m\x1b[94m VALID\x1b[0m' : '\x1b[1m\x1b[91m✗ INVALID\x1b[0m',

      // 5. Status: SUCCESS (bright cyan, same as Blocks) / FAILED (bright red)
      e.status === 'success' ? '\x1b[1m\x1b[96mSUCCESS\x1b[0m' : '\x1b[1m\x1b[91mFAILED\x1b[0m',

      // 6. MD (Mempool Duration): < 500 Cyan, <= 800 Yellow, > 800 Red
      (() => {
        const val = e.mempoolDurationMs ?? e.durationMs;
        if (val === undefined) return '\x1b[90m-\x1b[0m';
        if (val < 500) return `\x1b[96m${val}ms\x1b[0m`;
        if (val <= 800) return `\x1b[93m${val}ms\x1b[0m`;
        return `\x1b[91m${val}ms\x1b[0m`;
      })(),

      // 7. BC (Block Confirm): < 1500 Cyan, <= 2000 Yellow, > 2000 Red; failed = N/A, pending = Pending...
      (() => {
        const val = e.blockConfirmMs;
        if (val === undefined) {
          if (e.status === 'failed') return `\x1b[91m(N/A)\x1b[0m`;
          return `\x1b[90mPending...\x1b[0m`;
        }
        if (val < 1500) return `\x1b[96m${val}ms\x1b[0m`;
        if (val <= 2000) return `\x1b[93m${val}ms\x1b[0m`;
        return `\x1b[91m${val}ms\x1b[0m`;
      })(),

      // 8. BV (Block Validated): Cyan color (\x1b[96m); failed = N/A, pending = Waiting...
      e.blockNumber
        ? `\x1b[96m${e.blockNumber}\x1b[0m`
        : (e.status === 'failed'
          ? `\x1b[91m(N/A)\x1b[0m`
          : `\x1b[90mWaiting...\x1b[0m`),

      // 9. Gas: light green (\x1b[92m); (N/A) when failed
      e.feeMon !== undefined
        ? `\x1b[92m${e.feeMon.toFixed(4)}\x1b[0m`
        : (e.status === 'failed'
          ? `\x1b[91m(N/A)\x1b[0m`
          : `\x1b[90mPending...\x1b[0m`),

      // 10. Voter Leaf: Truncated
      `\x1b[93m${formatLeaf(e.voterLeaf)}\x1b[0m`,

      // 11. Tx Hash
      e.txHash
        ? `\x1b[90m${e.txHash}\x1b[0m`
        : (e.status === 'failed'
          ? `\x1b[91m(N/A)\x1b[0m`
          : `\x1b[90mPending...\x1b[0m`)

    ]);

    printTable(headers, rows);
  }

  // Footer Section
  console.log('');
  console.log('  \x1b[90m* Navigation: Press RIGHT / LEFT arrow (or D / A) to change page\x1b[0m');
  console.log('  \x1b[90m* Block illegal device: npm run block-session -- <session-id-8-char>\x1b[0m');
  console.log(`\x1b[90m${'─'.repeat(132)}\x1b[0m`);
  console.log('  \x1b[1m\x1b[97m(Press Ctrl+C to exit)\x1b[0m');

  // If there are active/pending transaction queue jobs, schedule smooth animation refresh frames
  const hasActiveQueue = queueState.some(j => j.status === 'processing' || j.status === 'queued');
  if (hasActiveQueue) {
    if (animationTimeout) clearTimeout(animationTimeout);
    animationTimeout = setTimeout(render, 200);
  }
}

// Listen to keyboard pagination keys
process.stdin.on('keypress', (str, key) => {
  if (key.ctrl && key.name === 'c') {
    process.exit(0);
  }

  const entries = readEntries();
  const total = entries.length;
  const totalPages = Math.ceil(total / CLI_ITEMS_PER_PAGE) || 1;

  if (key.name === 'right' || key.name === 'd') {
    if (cliPage < totalPages) {
      cliPage++;
      triggerRender();
    }
  } else if (key.name === 'left' || key.name === 'a') {
    if (cliPage > 1) {
      cliPage--;
      triggerRender();
    }
  }
});

// Event-driven render trigger (debounced to prevent double clear-screen flicker)
function triggerRender() {
  if (renderDebounceTimeout) clearTimeout(renderDebounceTimeout);
  renderDebounceTimeout = setTimeout(() => {
    render();
  }, 10);
}

// Watch data files for changes to trigger instant event-driven renders
const watchFileChange = (filePath: string) => {
  if (fs.existsSync(filePath)) {
    try {
      // Use standard OS-level event-driven watch for instant sub-millisecond reaction
      fs.watch(filePath, () => {
        triggerRender();
      });
    } catch {
      // Fallback if fs.watch is not supported on this environment
      fs.watchFile(filePath, { interval: 100 }, () => {
        triggerRender();
      });
    }
  }
};

watchFileChange(LOG_PATH);
watchFileChange(QUEUE_STATE_PATH);
watchFileChange(SESSION_STATE_PATH);

// Initial draw
render();
