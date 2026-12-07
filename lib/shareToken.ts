import crypto from 'crypto';
import { getShareTokenSecret } from './env';
import {
  ALL_SHARE_CURRENCIES,
  ALL_SHARE_SECTIONS,
  type ShareCurrencyKey,
  type ShareSectionKey,
} from './shareConfig';

export interface SharePayload {
  v: 1;
  u: string; // owner user_id
  b?: string[]; // optional scoped bot names
  l?: string; // optional shop/order label
  h?: number; // default & max hours window
  s?: ShareSectionKey[]; // visible sections (omitted = all)
  c?: ShareCurrencyKey[]; // visible currency tiles (omitted = all)
  f?: string[]; // optional item/reward focus keyword filter
  iat: number; // issued-at unix timestamp (seconds)
  exp?: number; // optional expiry unix timestamp (seconds)
  tv?: number; // token_version for bulk revocation (default 1)
}

function getSigningKey(): string {
  const secret = getShareTokenSecret();
  return crypto.createHash('sha256').update(`${secret}:nexty-hub-share-v1`).digest('hex');
}

export function createShareToken(payload: Omit<SharePayload, 'v' | 'iat'>): string {
  const cleanSections = Array.isArray(payload.s)
    ? payload.s.filter((k) => ALL_SHARE_SECTIONS.includes(k))
    : undefined;
  const cleanCurrencies = Array.isArray(payload.c)
    ? payload.c.filter((k) => ALL_SHARE_CURRENCIES.includes(k))
    : undefined;
  const cleanKeywords = Array.isArray(payload.f)
    ? payload.f.map((x) => String(x).trim().slice(0, 32)).filter(Boolean).slice(0, 15)
    : undefined;

  const includeSections =
    cleanSections &&
    cleanSections.length > 0 &&
    cleanSections.length < ALL_SHARE_SECTIONS.length;

  const includeCurrencies =
    cleanCurrencies &&
    cleanCurrencies.length > 0 &&
    cleanCurrencies.length < ALL_SHARE_CURRENCIES.length;

  const nowSec = Math.floor(Date.now() / 1000);
  const tv = typeof payload.tv === 'number' && Number.isInteger(payload.tv) && payload.tv >= 1
    ? payload.tv
    : 1;

  const full: SharePayload = {
    v: 1,
    u: payload.u,
    ...(payload.b && payload.b.length > 0 ? { b: payload.b.slice(0, 20) } : {}),
    ...(payload.l ? { l: payload.l.slice(0, 60) } : {}),
    ...(payload.h ? { h: payload.h } : {}),
    ...(includeSections ? { s: cleanSections } : {}),
    ...(includeCurrencies ? { c: cleanCurrencies } : {}),
    ...(cleanKeywords && cleanKeywords.length > 0 ? { f: cleanKeywords } : {}),
    iat: nowSec,
    ...(typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? { exp: Math.floor(payload.exp) } : {}),
    tv,
  };

  const data = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyShareToken(token: string, nowSec = Math.floor(Date.now() / 1000)): SharePayload | null {
  try {
    const parts = token.trim().split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    if (!data || !sig || data.length > 8192) return null;

    const expectedSig = crypto
      .createHmac('sha256', getSigningKey())
      .update(data)
      .digest('base64url');

    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SharePayload;
    if (!parsed || parsed.v !== 1 || typeof parsed.u !== 'string' || !parsed.u) return null;
    if (typeof parsed.exp === 'number' && parsed.exp <= nowSec) return null;

    return {
      ...parsed,
      tv: typeof parsed.tv === 'number' && Number.isInteger(parsed.tv) && parsed.tv >= 1 ? parsed.tv : 1,
    };
  } catch {
    return null;
  }
}
