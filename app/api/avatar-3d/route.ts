import { NextRequest, NextResponse } from 'next/server';
import { getOptionalRobloxOpenCloudKey } from '@/lib/env';
import { createServerSupabase } from '@/lib/supabase/server';
import { verifyShareToken } from '@/lib/shareToken';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/rateLimit';

const HASH_RE = /^[A-Za-z0-9_-]{8,128}$/;
const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);
const MAX_TEXTURE_BYTES = 5 * 1024 * 1024; // 5 MB

function getCdnUrlFromHash(hash: string): string | null {
  const clean = hash.trim();
  if (!HASH_RE.test(clean)) return null;
  let i = 31;
  for (let t = 0; t < 38 && t < clean.length; t++) {
    i ^= clean.charCodeAt(t);
  }
  return `https://t${i % 8}.rbxcdn.com/${clean}`;
}

function isAllowedRbxCdnUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    if (url.port !== '' || url.username || url.password) return null;
    if (!/^[a-z0-9-]+\.rbxcdn\.com$/i.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function resolveManifestAssetUrl(ref: string): string | null {
  const trimmed = ref.trim();
  if (trimmed.startsWith('https://')) {
    return isAllowedRbxCdnUrl(trimmed);
  }
  return getCdnUrlFromHash(trimmed);
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`avatar-3d:${ip}`, { limit: 60, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  // Texture proxy branch (?hash=...)
  const hash = req.nextUrl.searchParams.get('hash');
  if (hash) {
    const targetUrl = getCdnUrlFromHash(hash);
    if (!targetUrl) {
      return NextResponse.json({ error: 'Invalid hash' }, { status: 400 });
    }
    try {
      const upstream = await fetch(targetUrl, {
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 86400 },
      });
      if (!upstream.ok) {
        return new NextResponse('Upstream error', { status: 502 });
      }

      const rawCt = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_IMAGE_MIMES.has(rawCt)) {
        return NextResponse.json({ error: 'Unsupported texture type' }, { status: 415 });
      }

      const cl = Number(upstream.headers.get('content-length') || 0);
      if (Number.isFinite(cl) && cl > MAX_TEXTURE_BYTES) {
        return NextResponse.json({ error: 'Texture too large' }, { status: 413 });
      }

      const buf = await upstream.arrayBuffer();
      if (buf.byteLength > MAX_TEXTURE_BYTES) {
        return NextResponse.json({ error: 'Texture too large' }, { status: 413 });
      }

      return new NextResponse(buf, {
        headers: {
          'Content-Type': rawCt,
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': 'sandbox',
          'Cache-Control': 'public, max-age=86400, s-maxage=86400',
          ...rateLimitHeaders(rl),
        },
      });
    } catch {
      return NextResponse.json({ error: 'CDN fetch failed' }, { status: 502 });
    }
  }

  // 3D Avatar mesh fetch branch (?userId=...) — requires authed user OR valid shareToken
  const shareToken = req.nextUrl.searchParams.get('shareToken') || '';
  const validShare = shareToken ? verifyShareToken(shareToken) : null;

  if (!validShare) {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const userId = req.nextUrl.searchParams.get('userId');
  if (!userId || !/^\d+$/.test(userId) || Number(userId) <= 0) {
    return NextResponse.json({ error: 'Invalid userId' }, { status: 400 });
  }

  const apiKey = getOptionalRobloxOpenCloudKey();
  if (!apiKey) {
    return NextResponse.json({ available: false, reason: 'NO_API_KEY' });
  }

  try {
    let imageUrl: string | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const thumbRes = await fetch(
        `https://thumbnails.roblox.com/v1/users/avatar-3d?userId=${userId}`,
        {
          headers: { 'x-api-key': apiKey },
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        }
      );
      if (!thumbRes.ok) {
        return NextResponse.json({
          available: false,
          reason: `UPSTREAM_${thumbRes.status}`,
        });
      }
      const thumbJson = (await thumbRes.json()) as {
        state?: string;
        imageUrl?: string;
      };
      if (thumbJson.state === 'Completed' && thumbJson.imageUrl) {
        const safeManifestUrl = isAllowedRbxCdnUrl(thumbJson.imageUrl);
        if (!safeManifestUrl) {
          return NextResponse.json({ available: false, reason: 'INVALID_MANIFEST_HOST' });
        }
        imageUrl = safeManifestUrl;
        break;
      }
      await new Promise((r) => setTimeout(r, 450));
    }

    if (!imageUrl) {
      return NextResponse.json({ available: false, reason: 'PENDING_TIMEOUT' });
    }

    const manifestRes = await fetch(imageUrl, {
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (!manifestRes.ok) {
      return NextResponse.json({ available: false, reason: 'MANIFEST_FAILED' });
    }
    const manifest = (await manifestRes.json()) as {
      obj?: string;
      mtl?: string;
      aabb?: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } };
    };

    const objUrl = manifest.obj ? resolveManifestAssetUrl(manifest.obj) : null;
    const mtlUrl = manifest.mtl ? resolveManifestAssetUrl(manifest.mtl) : null;
    if (!objUrl || !mtlUrl) {
      return NextResponse.json({ available: false, reason: 'INCOMPLETE_MANIFEST' });
    }

    const [objRes, mtlRes] = await Promise.all([
      fetch(objUrl, { signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } }),
      fetch(mtlUrl, { signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } }),
    ]);

    if (!objRes.ok || !mtlRes.ok) {
      return NextResponse.json({ available: false, reason: 'MESH_FAILED' });
    }

    const objText = await objRes.text();
    const rawMtl = await mtlRes.text();

    const mtlLines = rawMtl.split(/\r?\n/).flatMap((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('map_d ') || trimmed.startsWith('map_Ka ')) {
        return [];
      }
      if (trimmed.startsWith('map_Kd ')) {
        const ref = trimmed.slice(7).trim();
        const cleanHash = ref.replace(/^https?:\/\/[^/]+\//, '');
        if (!HASH_RE.test(cleanHash)) return [];
        return [`map_Kd /api/avatar-3d?hash=${encodeURIComponent(cleanHash)}`];
      }
      return [line];
    });

    return NextResponse.json(
      {
        available: true,
        objText,
        mtlText: mtlLines.join('\n'),
        aabb: manifest.aabb || null,
      },
      {
        headers: {
          'Cache-Control': 'private, max-age=3600',
          ...rateLimitHeaders(rl),
        },
      }
    );
  } catch {
    return NextResponse.json({ available: false, reason: 'FETCH_ERROR' });
  }
}
