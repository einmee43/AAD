import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockCreateAdminSupabase = vi.fn();
const mockCreateServerSupabase = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabase: (...args: unknown[]) => mockCreateAdminSupabase(...args),
  createServerSupabase: (...args: unknown[]) => mockCreateServerSupabase(...args),
}));

import { GET as healthGET } from '@/app/api/health/route';
import { GET as scriptGET } from '@/app/api/script/route';
import { GET as unitIconsGET } from '@/app/api/unit-icons/route';
import { GET as authCallbackGET } from '@/app/auth/callback/route';

describe('API route handlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('GET /api/health', () => {
    it('returns 200 ok with no-store when DB ping succeeds', async () => {
      mockCreateAdminSupabase.mockReturnValue({
        from: () => ({
          select: () => ({
            limit: async () => ({ error: null }),
          }),
        }),
      });

      const res = await healthGET();
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.status).toBe('ok');
      expect(body.db).toBe('connected');
    });

    it('returns 503 degraded when DB ping returns an error', async () => {
      mockCreateAdminSupabase.mockReturnValue({
        from: () => ({
          select: () => ({
            limit: async () => ({ error: { message: 'connection refused' } }),
          }),
        }),
      });

      const res = await healthGET();
      expect(res.status).toBe(503);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.db).toBe('error');
    });
  });

  describe('GET /api/script', () => {
    it('serves aa_tracker.lua as text/plain with nosniff', async () => {
      const res = await scriptGET();
      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      const text = await res.text();
      expect(text.length).toBeGreaterThan(100);
      expect(text).toContain('AA_TRACKER');
    });
  });

  describe('GET /api/unit-icons', () => {
    it('rejects disallowed hosts, non-https, and path traversal with 400', async () => {
      const badUrls = [
        'https://evil.com/animeadventures/icon.png',
        'http://static.wikia.nocookie.net/animeadventures/images/a.png',
        'https://static.wikia.nocookie.net/otherwiki/images/a.png',
        'https://static.wikia.nocookie.net/animeadventures/../../secret.png',
      ];

      for (const bad of badUrls) {
        const req = new NextRequest(
          `https://aad-hazel.vercel.app/api/unit-icons?img=${encodeURIComponent(bad)}`,
          { headers: { 'x-forwarded-for': '198.51.100.1' } }
        );
        const res = await unitIconsGET(req);
        expect(res.status).toBe(400);
      }
    });

    it('rejects disallowed MIME types (e.g. image/svg+xml, text/html) with 415', async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response('<svg onload=alert(1)></svg>', {
          status: 200,
          headers: { 'content-type': 'image/svg+xml' },
        })
      );
      vi.stubGlobal('fetch', fetchMock);

      const validWikiaUrl = 'https://static.wikia.nocookie.net/animeadventures/images/test.svg';
      const req = new NextRequest(
        `https://aad-hazel.vercel.app/api/unit-icons?img=${encodeURIComponent(validWikiaUrl)}`,
        { headers: { 'x-forwarded-for': '198.51.100.2' } }
      );
      const res = await unitIconsGET(req);
      expect(res.status).toBe(415);
    });

    it('proxies allowed Wikia PNG images with nosniff and sandbox CSP', async () => {
      const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(pngBytes, {
          status: 200,
          headers: { 'content-type': 'image/png', 'content-length': '4' },
        })
      );
      vi.stubGlobal('fetch', fetchMock);

      const validWikiaUrl = 'https://static.wikia.nocookie.net/animeadventures/images/unit.png';
      const req = new NextRequest(
        `https://aad-hazel.vercel.app/api/unit-icons?img=${encodeURIComponent(validWikiaUrl)}`,
        { headers: { 'x-forwarded-for': '198.51.100.3' } }
      );
      const res = await unitIconsGET(req);
      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe('image/png');
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(res.headers.get('Content-Security-Policy')).toBe('sandbox');
    });
  });

  describe('GET /auth/callback', () => {
    it('redirects to safe relative next path when OAuth exchange succeeds', async () => {
      mockCreateServerSupabase.mockResolvedValue({
        auth: {
          exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }),
        },
      });

      const req = new Request('https://aad-hazel.vercel.app/auth/callback?code=valid-code&next=/dashboard');
      const res = await authCallbackGET(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe('https://aad-hazel.vercel.app/dashboard');
    });

    it('blocks open redirect attempts and falls back to origin root', async () => {
      mockCreateServerSupabase.mockResolvedValue({
        auth: {
          exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }),
        },
      });

      for (const maliciousNext of ['//evil.com', 'https://evil.com/steal', '/\\evil.com']) {
        const req = new Request(
          `https://aad-hazel.vercel.app/auth/callback?code=valid-code&next=${encodeURIComponent(maliciousNext)}`
        );
        const res = await authCallbackGET(req);
        expect(res.status).toBe(307);
        expect(res.headers.get('location')).toBe('https://aad-hazel.vercel.app/');
      }
    });

    it('redirects to /?error=auth_failed when code is missing or exchange fails', async () => {
      const reqMissing = new Request('https://aad-hazel.vercel.app/auth/callback');
      const resMissing = await authCallbackGET(reqMissing);
      expect(resMissing.status).toBe(307);
      expect(resMissing.headers.get('location')).toBe('https://aad-hazel.vercel.app/?error=auth_failed');

      mockCreateServerSupabase.mockResolvedValue({
        auth: {
          exchangeCodeForSession: vi.fn().mockResolvedValue({ error: new Error('bad code') }),
        },
      });
      const reqBad = new Request('https://aad-hazel.vercel.app/auth/callback?code=bad');
      const resBad = await authCallbackGET(reqBad);
      expect(resBad.status).toBe(307);
      expect(resBad.headers.get('location')).toBe('https://aad-hazel.vercel.app/?error=auth_failed');
    });
  });
});
