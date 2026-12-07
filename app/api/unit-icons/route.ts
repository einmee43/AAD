import { NextRequest, NextResponse } from 'next/server';
import unitPortraits from '@/lib/unitPortraits.json';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/rateLimit';

const localPortraitMap = unitPortraits as Record<string, string>;

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

type WikiPage = {
  title?: string;
  thumbnail?: { source?: string };
  images?: Array<{ title?: string }>;
};

function parseAllowedWikiaImageUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    if (url.hostname.toLowerCase() !== 'static.wikia.nocookie.net') return null;
    if (url.port !== '') return null;
    if (url.username || url.password) return null;
    if (!url.pathname.startsWith('/animeadventures/')) return null;
    if (url.pathname.includes('..') || decodeURIComponent(url.pathname).includes('..')) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`unit-icons:${ip}`, { limit: 120, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const imgParam = req.nextUrl.searchParams.get('img');
  if (imgParam) {
    const safeUrl = parseAllowedWikiaImageUrl(imgParam);
    if (!safeUrl) {
      return NextResponse.json({ error: 'Invalid image host' }, { status: 400 });
    }
    try {
      const upstream = await fetch(safeUrl, {
        headers: { Referer: 'https://animeadventures.fandom.com/' },
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 86400 },
      });
      if (!upstream.ok) {
        return new NextResponse('Image fetch failed', { status: 502 });
      }

      const rawCt = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_IMAGE_MIMES.has(rawCt)) {
        return NextResponse.json({ error: 'Unsupported image content type' }, { status: 415 });
      }

      const cl = Number(upstream.headers.get('content-length') || 0);
      if (Number.isFinite(cl) && cl > MAX_IMAGE_BYTES) {
        return NextResponse.json({ error: 'Image too large' }, { status: 413 });
      }

      const buf = await upstream.arrayBuffer();
      if (buf.byteLength > MAX_IMAGE_BYTES) {
        return NextResponse.json({ error: 'Image too large' }, { status: 413 });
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
      return NextResponse.json({ error: 'Proxy failed' }, { status: 502 });
    }
  }

  const rawNames = req.nextUrl.searchParams.get('names') || '';
  const names = rawNames
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);

  if (names.length === 0) {
    return NextResponse.json({ icons: {} });
  }

  const result: Record<string, string> = {};
  const missingNames: string[] = [];

  for (const name of names) {
    const local = localPortraitMap[name.toLowerCase()];
    if (local) {
      result[name] = local;
    } else {
      missingNames.push(name);
    }
  }

  if (missingNames.length === 0) {
    return NextResponse.json(
      { icons: result },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
          ...rateLimitHeaders(rl),
        },
      }
    );
  }

  try {
    const queryUrl =
      'https://animeadventures.fandom.com/api.php?action=query&titles=' +
      encodeURIComponent(missingNames.join('|')) +
      '&prop=pageimages|images&pithumbsize=200&imlimit=50&format=json&redirects=1';

    const res = await fetch(queryUrl, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return NextResponse.json({ icons: result });
    }

    const data = (await res.json()) as {
      query?: {
        redirects?: Array<{ from: string; to: string }>;
        normalized?: Array<{ from: string; to: string }>;
        pages?: Record<string, WikiPage>;
      };
    };

    const aliasToTitle = new Map<string, string>();
    for (const r of data.query?.redirects || []) aliasToTitle.set(r.from, r.to);
    for (const n of data.query?.normalized || []) aliasToTitle.set(n.from, n.to);

    const icons: Record<string, string> = {};
    const fallbackFileToTitles = new Map<string, string[]>();

    for (const page of Object.values(data.query?.pages || {})) {
      const title = page.title;
      if (!title) continue;
      if (page.thumbnail?.source) {
        icons[title] = page.thumbnail.source;
      } else {
        const candidates = (page.images || [])
          .map((im) => im.title || '')
          .filter(
            (t) =>
              t &&
              !/Damage type|Star Fruit|Sacred Treasure|Mythic|Legendary|Secret|Gem|Gold|Trait|Icon/i.test(
                t
              )
          );
        const pick =
          candidates.find((c) => !c.toLowerCase().includes('shiny')) || candidates[0];
        if (pick) {
          const list = fallbackFileToTitles.get(pick) || [];
          list.push(title);
          fallbackFileToTitles.set(pick, list);
        }
      }
    }

    if (fallbackFileToTitles.size > 0) {
      const fileQuery =
        'https://animeadventures.fandom.com/api.php?action=query&titles=' +
        encodeURIComponent(Array.from(fallbackFileToTitles.keys()).join('|')) +
        '&prop=imageinfo&iiprop=url&iiurlwidth=200&format=json';

      const fRes = await fetch(fileQuery, {
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 86400 },
      });
      if (fRes.ok) {
        const fData = (await fRes.json()) as {
          query?: {
            pages?: Record<
              string,
              { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string }> }
            >;
          };
        };
        for (const fp of Object.values(fData.query?.pages || {})) {
          const fileTitle = fp.title;
          const imgUrl = fp.imageinfo?.[0]?.thumburl || fp.imageinfo?.[0]?.url;
          if (fileTitle && imgUrl) {
            for (const unitTitle of fallbackFileToTitles.get(fileTitle) || []) {
              icons[unitTitle] = imgUrl;
            }
          }
        }
      }
    }

    for (const reqName of missingNames) {
      let resolved = reqName;
      for (let i = 0; i < 3; i++) {
        const next = aliasToTitle.get(resolved);
        if (!next) break;
        resolved = next;
      }
      const rawUrl = icons[resolved] || icons[reqName];
      if (rawUrl && parseAllowedWikiaImageUrl(rawUrl)) {
        result[reqName] = `/api/unit-icons?img=${encodeURIComponent(rawUrl)}`;
      }
    }

    return NextResponse.json(
      { icons: result },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
          ...rateLimitHeaders(rl),
        },
      }
    );
  } catch {
    return NextResponse.json({ icons: result });
  }
}
