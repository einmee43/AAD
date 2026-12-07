import { getOptionalUpstashEnv } from './env';
import { logWarn } from './logger';

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

const memoryStore = new Map<string, number[]>();
let lastSweepAt = Date.now();
const SWEEP_INTERVAL_MS = 60_000;
const MAX_KEYS_BEFORE_SWEEP = 2_000;

function sweepMemoryStore(now: number, maxWindowMs: number): void {
  if (now - lastSweepAt < SWEEP_INTERVAL_MS && memoryStore.size < MAX_KEYS_BEFORE_SWEEP) {
    return;
  }
  lastSweepAt = now;
  const cutoff = now - Math.max(maxWindowMs, 60_000);
  for (const [key, timestamps] of memoryStore.entries()) {
    const filtered = timestamps.filter((t) => t > cutoff);
    if (filtered.length === 0) {
      memoryStore.delete(key);
    } else {
      memoryStore.set(key, filtered);
    }
  }
}

function checkInMemory(key: string, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  sweepMemoryStore(now, opts.windowMs);

  const windowStart = now - opts.windowMs;
  const existing = memoryStore.get(key) ?? [];
  const recent = existing.filter((t) => t > windowStart);

  if (recent.length >= opts.limit) {
    memoryStore.set(key, recent);
    const oldest = recent[0] ?? now;
    return {
      ok: false,
      limit: opts.limit,
      remaining: 0,
      resetAt: oldest + opts.windowMs,
    };
  }

  recent.push(now);
  memoryStore.set(key, recent);
  return {
    ok: true,
    limit: opts.limit,
    remaining: Math.max(0, opts.limit - recent.length),
    resetAt: now + opts.windowMs,
  };
}

async function checkUpstash(
  key: string,
  opts: RateLimitOptions,
  upstash: { url: string; token: string }
): Promise<RateLimitResult | null> {
  const now = Date.now();
  const windowStart = now - opts.windowMs;
  const member = `${now}-${Math.random().toString(36).slice(2, 10)}`;
  const redisKey = `rl:${key}`;

  try {
    const res = await fetch(`${upstash.url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${upstash.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['ZREMRANGEBYSCORE', redisKey, '0', String(windowStart)],
        ['ZCARD', redisKey],
        ['ZADD', redisKey, String(now), member],
        ['PEXPIRE', redisKey, String(opts.windowMs)],
      ]),
      signal: AbortSignal.timeout(2500),
      cache: 'no-store',
    });

    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ result?: unknown }>;
    const countBefore = Number(data?.[1]?.result ?? 0);

    if (countBefore >= opts.limit) {
      // Remove the member we just added if over limit (best-effort)
      void fetch(`${upstash.url.replace(/\/$/, '')}/zrem/${encodeURIComponent(redisKey)}/${encodeURIComponent(member)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${upstash.token}` },
        signal: AbortSignal.timeout(1500),
        cache: 'no-store',
      }).catch(() => {});

      return {
        ok: false,
        limit: opts.limit,
        remaining: 0,
        resetAt: now + opts.windowMs,
      };
    }

    return {
      ok: true,
      limit: opts.limit,
      remaining: Math.max(0, opts.limit - countBefore - 1),
      resetAt: now + opts.windowMs,
    };
  } catch (err) {
    logWarn('rate_limit_upstash_fallback', { err });
    return null;
  }
}

export async function checkRateLimit(
  key: string,
  opts: RateLimitOptions
): Promise<RateLimitResult> {
  const upstash = getOptionalUpstashEnv();
  if (upstash) {
    const remote = await checkUpstash(key, opts, upstash);
    if (remote) return remote;
  }
  return checkInMemory(key, opts);
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const retryAfterSec = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
  return {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
    ...(result.ok ? {} : { 'Retry-After': String(retryAfterSec) }),
  };
}
