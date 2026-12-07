import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createShareToken, verifyShareToken } from '@/lib/shareToken';

const VALID_SECRET = 'a'.repeat(64);

describe('shareToken', () => {
  const originalSecret = process.env.SHARE_TOKEN_SECRET;

  beforeEach(() => {
    process.env.SHARE_TOKEN_SECRET = VALID_SECRET;
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.SHARE_TOKEN_SECRET;
    } else {
      process.env.SHARE_TOKEN_SECRET = originalSecret;
    }
  });

  it('signs and verifies a payload roundtrip', () => {
    const token = createShareToken({
      u: 'user-123',
      b: ['BotA', 'BotB'],
      l: 'Order #42',
      h: 24,
      s: ['overview', 'history'],
      c: ['gems', 'gold'],
      f: ['Portal', 'Star'],
    });

    const decoded = verifyShareToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.v).toBe(1);
    expect(decoded?.u).toBe('user-123');
    expect(decoded?.b).toEqual(['BotA', 'BotB']);
    expect(decoded?.l).toBe('Order #42');
    expect(decoded?.h).toBe(24);
    expect(decoded?.s).toEqual(['overview', 'history']);
    expect(decoded?.c).toEqual(['gems', 'gold']);
    expect(decoded?.f).toEqual(['Portal', 'Star']);
    expect(decoded?.tv).toBe(1);
    expect(typeof decoded?.iat).toBe('number');
  });

  it('roundtrips custom token_version (tv)', () => {
    const token = createShareToken({ u: 'user-123', tv: 7 });
    const decoded = verifyShareToken(token);
    expect(decoded?.tv).toBe(7);
  });

  it('rejects tampered signature or tampered payload', () => {
    const token = createShareToken({ u: 'user-123', tv: 1 });
    const [data, sig] = token.split('.');

    // Flip last character of signature
    const badChar = sig.endsWith('A') ? 'B' : 'A';
    const tamperedSig = `${data}.${sig.slice(0, -1)}${badChar}`;
    expect(verifyShareToken(tamperedSig)).toBeNull();

    // Tamper payload (change user id)
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    parsed.u = 'attacker-999';
    const tamperedData = Buffer.from(JSON.stringify(parsed), 'utf8').toString('base64url');
    expect(verifyShareToken(`${tamperedData}.${sig}`)).toBeNull();

    // Malformed tokens
    expect(verifyShareToken('')).toBeNull();
    expect(verifyShareToken('not-a-valid-token')).toBeNull();
    expect(verifyShareToken('a.b.c')).toBeNull();
  });

  it('enforces exp timestamp and rejects expired tokens', () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const token = createShareToken({ u: 'user-123', exp: nowSec + 3600 });

    // Valid before expiry
    expect(verifyShareToken(token, nowSec + 100)?.u).toBe('user-123');

    // Rejected at exact expiry and after expiry
    expect(verifyShareToken(token, nowSec + 3600)).toBeNull();
    expect(verifyShareToken(token, nowSec + 7200)).toBeNull();
  });

  it('fails fast when SHARE_TOKEN_SECRET is missing or shorter than 32 chars', () => {
    delete process.env.SHARE_TOKEN_SECRET;
    expect(() => createShareToken({ u: 'user-123' })).toThrow(/SHARE_TOKEN_SECRET/);

    process.env.SHARE_TOKEN_SECRET = 'too-short-secret-12345';
    expect(() => createShareToken({ u: 'user-123' })).toThrow(/SHARE_TOKEN_SECRET/);
  });

  it('rejects tokens signed with a different secret', () => {
    const token = createShareToken({ u: 'user-123' });
    process.env.SHARE_TOKEN_SECRET = 'b'.repeat(64);
    expect(verifyShareToken(token)).toBeNull();
  });
});
