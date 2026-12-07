import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/rateLimit';

describe('rateLimit (in-memory sliding window)', () => {
  const origUpstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const origUpstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-07T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    if (origUpstashUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = origUpstashUrl;
    if (origUpstashToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = origUpstashToken;
  });

  it('allows requests up to limit, blocks excess, and resets after window expires', async () => {
    const key = `test-window-${Math.random()}`;
    const opts = { limit: 3, windowMs: 10_000 };

    const r1 = await checkRateLimit(key, opts);
    expect(r1.ok).toBe(true);
    expect(r1.remaining).toBe(2);

    const r2 = await checkRateLimit(key, opts);
    expect(r2.ok).toBe(true);
    expect(r2.remaining).toBe(1);

    const r3 = await checkRateLimit(key, opts);
    expect(r3.ok).toBe(true);
    expect(r3.remaining).toBe(0);

    // 4th request within window is blocked
    const r4 = await checkRateLimit(key, opts);
    expect(r4.ok).toBe(false);
    expect(r4.remaining).toBe(0);

    const blockedHeaders = rateLimitHeaders(r4);
    expect(blockedHeaders['X-RateLimit-Limit']).toBe('3');
    expect(blockedHeaders['X-RateLimit-Remaining']).toBe('0');
    expect(Number(blockedHeaders['Retry-After'])).toBeGreaterThanOrEqual(1);

    // Advance past window expiry
    vi.advanceTimersByTime(10_001);

    const r5 = await checkRateLimit(key, opts);
    expect(r5.ok).toBe(true);
    expect(r5.remaining).toBe(2);
    expect(rateLimitHeaders(r5)['Retry-After']).toBeUndefined();
  });

  it('extracts client IP from x-forwarded-for, x-real-ip, or falls back to unknown', () => {
    const reqForwarded = new Request('https://example.com', {
      headers: { 'x-forwarded-for': '203.0.113.10, 10.0.0.1' },
    });
    expect(getClientIp(reqForwarded)).toBe('203.0.113.10');

    const reqRealIp = new Request('https://example.com', {
      headers: { 'x-real-ip': '198.51.100.42' },
    });
    expect(getClientIp(reqRealIp)).toBe('198.51.100.42');

    const reqNone = new Request('https://example.com');
    expect(getClientIp(reqNone)).toBe('unknown');
  });
});
