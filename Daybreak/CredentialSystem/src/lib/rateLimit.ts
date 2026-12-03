

interface SlidingWindowEntry {

  timestamps: number[];

  lastSeen: number;
}

interface RateLimitConfig {

  maxRequests: number;

  windowMs: number;

  label?: string;
}

interface RateLimitResult {
  allowed: boolean;

  remaining: number;

  resetAt: number;

  retryAfterSec: number;
}

const MAX_ENTRIES = 10_000;

const GLOBAL_MAX_RPS = 200;
const GLOBAL_WINDOW_MS = 1_000;
let globalTimestamps: number[] = [];

const TRUSTED_PROXY_CIDRS: string[] = (process.env.TRUSTED_PROXY_IPS ?? '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

const store = new Map<string, SlidingWindowEntry>();

function slidingWindowCheck(
  key: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - config.windowMs;

  let entry = store.get(key);

  if (!entry) {

    entry = { timestamps: [], lastSeen: now };
    store.set(key, entry);
  }

  entry.timestamps = entry.timestamps.filter(ts => ts > windowStart);
  entry.lastSeen = now;

  const count = entry.timestamps.length;
  const remaining = Math.max(0, config.maxRequests - count);

  if (count >= config.maxRequests) {

    const oldestTs = entry.timestamps[0] ?? now;
    const resetAt = oldestTs + config.windowMs;
    const retryAfterSec = Math.ceil((resetAt - now) / 1000);

    return { allowed: false, remaining: 0, resetAt, retryAfterSec };
  }

  entry.timestamps.push(now);

  return {
    allowed: true,
    remaining: remaining - 1,
    resetAt: now + config.windowMs,
    retryAfterSec: 0,
  };
}

function checkGlobalLimit(): boolean {
  const now = Date.now();
  const windowStart = now - GLOBAL_WINDOW_MS;
  globalTimestamps = globalTimestamps.filter(ts => ts > windowStart);

  if (globalTimestamps.length >= GLOBAL_MAX_RPS) {
    return false;
  }

  globalTimestamps.push(now);
  return true;
}

let lastCleanup = 0;
function maybeCleanup(windowMs: number) {
  const now = Date.now();

  if (now - lastCleanup < 30_000) return;
  lastCleanup = now;

  const windowStart = now - windowMs;
  const toDelete: string[] = [];

  for (const [key, entry] of store.entries()) {

    const active = entry.timestamps.filter(ts => ts > windowStart);
    if (active.length === 0) {
      toDelete.push(key);
    } else {
      entry.timestamps = active;
    }
  }

  for (const key of toDelete) store.delete(key);

  if (store.size > MAX_ENTRIES) {
    const sorted = [...store.entries()].sort((a, b) => a[1].lastSeen - b[1].lastSeen);
    const toEvict = sorted.slice(0, store.size - MAX_ENTRIES);
    for (const [key] of toEvict) store.delete(key);
  }
}

const IPV4_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/;
const IPV6_REGEX = /^[0-9a-fA-F:]{3,39}$/;

export function getClientIp(request: Request): string {

  const realIp = request.headers.get('x-real-ip')?.trim() ?? '';

  if (TRUSTED_PROXY_CIDRS.length > 0) {

    if (realIp && TRUSTED_PROXY_CIDRS.includes(realIp)) {
      const forwarded = request.headers.get('x-forwarded-for');
      const candidate = forwarded ? forwarded.split(',')[0].trim() : '';
      if (candidate && (IPV4_REGEX.test(candidate) || IPV6_REGEX.test(candidate))) {
        return candidate;
      }
    }

    if (realIp && (IPV4_REGEX.test(realIp) || IPV6_REGEX.test(realIp))) {
      return realIp;
    }
  }

  if (realIp && (IPV4_REGEX.test(realIp) || IPV6_REGEX.test(realIp))) {
    return realIp;
  }

  return 'localhost';
}

export function checkRateLimit(
  endpoint: string,
  ip: string,
  config: RateLimitConfig
): RateLimitResult {

  if (ip === 'unknown') {
    return { allowed: false, remaining: 0, resetAt: Date.now() + config.windowMs, retryAfterSec: Math.ceil(config.windowMs / 1000) };
  }

  if (!checkGlobalLimit()) {
    return { allowed: false, remaining: 0, resetAt: Date.now() + 1000, retryAfterSec: 1 };
  }

  maybeCleanup(config.windowMs);

  const key = `${endpoint}:${ip}`;
  return slidingWindowCheck(key, config);
}

export function rateLimitHeaders(result: RateLimitResult, max: number): Record<string, string> {
  return {
    'X-RateLimit-Limit':     String(max),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset':     String(Math.ceil(result.resetAt / 1000)),
    'Retry-After':           String(result.retryAfterSec),
  };
}

export const RATE_CONFIGS = {

  register: { maxRequests: 5, windowMs: 60_000, label: 'register' } satisfies RateLimitConfig,

  kem: { maxRequests: 10, windowMs: 60_000, label: 'kem' } satisfies RateLimitConfig,

  voteSubmit: { maxRequests: 20, windowMs: 60_000, label: 'vote-submit' } satisfies RateLimitConfig,

  voteHistory: { maxRequests: 30, windowMs: 60_000, label: 'vote-history' } satisfies RateLimitConfig,

  votePrepareSig: { maxRequests: 20, windowMs: 60_000, label: 'vote-prepare-sig' } satisfies RateLimitConfig,
} as const;
