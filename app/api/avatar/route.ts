import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/rateLimit';

function isAllowedRbxCdnUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    if (!/^[a-z0-9-]+\.rbxcdn\.com$/i.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`avatar:${ip}`, { limit: 120, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { imageUrl: null, error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!userId || !/^\d+$/.test(userId) || Number(userId) <= 0) {
    return NextResponse.json({ imageUrl: null }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://thumbnails.roblox.com/v1/users/avatar?userIds=${userId}&size=720x720&format=Png&isCircular=false`,
      {
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 3600 },
      }
    );
    if (!res.ok) {
      return NextResponse.json({ imageUrl: null }, { status: 502 });
    }
    const json = await res.json();
    const imageUrl = isAllowedRbxCdnUrl(json?.data?.[0]?.imageUrl);
    return NextResponse.json(
      { imageUrl },
      {
        headers: {
          'Cache-Control': 'public, max-age=3600, s-maxage=3600',
          ...rateLimitHeaders(rl),
        },
      }
    );
  } catch {
    return NextResponse.json({ imageUrl: null }, { status: 500 });
  }
}
