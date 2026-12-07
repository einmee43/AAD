import { NextResponse } from 'next/server';
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server';
import { checkRateLimit, rateLimitHeaders } from '@/lib/rateLimit';
import { logError, logInfo } from '@/lib/logger';

export async function POST() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = await checkRateLimit(`share-revoke:${user.id}`, { limit: 10, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  try {
    const admin = createAdminSupabase();
    const { data: existing, error: readErr } = await admin
      .from('user_share_settings')
      .select('token_version')
      .eq('user_id', user.id)
      .maybeSingle();

    if (readErr) {
      logError('share_revoke_read_failed', { userId: user.id, err: readErr.message });
      return NextResponse.json({ error: 'Failed to revoke share links' }, { status: 500 });
    }

    const nextVersion = (existing?.token_version ?? 1) + 1;
    const { error: upsertErr } = await admin.from('user_share_settings').upsert(
      {
        user_id: user.id,
        token_version: nextVersion,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (upsertErr) {
      logError('share_revoke_write_failed', { userId: user.id, err: upsertErr.message });
      return NextResponse.json({ error: 'Failed to revoke share links' }, { status: 500 });
    }

    logInfo('share_links_revoked', { userId: user.id, tokenVersion: nextVersion });
    return NextResponse.json(
      { ok: true, tokenVersion: nextVersion },
      { headers: { 'Cache-Control': 'private, no-store', ...rateLimitHeaders(rl) } }
    );
  } catch (err) {
    logError('share_revoke_unexpected', { userId: user.id, err });
    return NextResponse.json({ error: 'Failed to revoke share links' }, { status: 500 });
  }
}
