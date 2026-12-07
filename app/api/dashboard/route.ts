import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { checkRateLimit, rateLimitHeaders } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';

const LOG_PAGE_LIMIT = 200;

export async function GET(request: Request) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = await checkRateLimit(`dashboard-read:${user.id}`, { limit: 120, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const { searchParams } = new URL(request.url);
  const hours = Math.min(720, Math.max(1, Number(searchParams.get('hours')) || 24));
  const sinceIso = new Date(Date.now() - hours * 3600 * 1000).toISOString();

  const [accountsRes, logsRes, snapshotsRes] = await Promise.all([
    supabase.from('accounts').select('*').order('bot_name', { ascending: true }),
    supabase
      .from('run_logs')
      .select('*')
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(LOG_PAGE_LIMIT + 1),
    supabase.from('inventory_snapshots').select('*'),
  ]);

  if (accountsRes.error || logsRes.error || snapshotsRes.error) {
    logError('dashboard_query_failed', {
      userId: user.id,
      accErr: accountsRes.error?.message,
      logsErr: logsRes.error?.message,
      snapErr: snapshotsRes.error?.message,
    });
    return NextResponse.json(
      { error: 'Failed to load dashboard data' },
      { status: 500, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const nowMs = Date.now();
  const OFFLINE_THRESHOLD_MS = 5 * 60 * 1000;

  const accounts = (accountsRes.data || []).map((acc) => {
    const lastMs = new Date(acc.last_heartbeat).getTime();
    const isOffline = Number.isNaN(lastMs) || nowMs - lastMs > OFFLINE_THRESHOLD_MS;
    return {
      ...acc,
      live_status: isOffline ? 'offline' : acc.status,
    };
  });

  const rawLogs = logsRes.data || [];
  const logsTruncated = rawLogs.length > LOG_PAGE_LIMIT;
  const runLogs = logsTruncated ? rawLogs.slice(0, LOG_PAGE_LIMIT) : rawLogs;

  return NextResponse.json(
    {
      accounts,
      run_logs: runLogs,
      logsTruncated,
      snapshots: snapshotsRes.data || [],
      hours,
    },
    { headers: { 'Cache-Control': 'private, no-store', ...rateLimitHeaders(rl) } }
  );
}

export async function DELETE(request: Request) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = await checkRateLimit(`dashboard-delete:${user.id}`, { limit: 10, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const { searchParams } = new URL(request.url);
  if (searchParams.get('action') === 'clear_logs') {
    const { error } = await supabase.from('run_logs').delete().eq('user_id', user.id);
    if (error) {
      logError('dashboard_clear_logs_failed', { userId: user.id, err: error.message });
      return NextResponse.json({ error: 'Failed to clear logs' }, { status: 500 });
    }
    return NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'private, no-store', ...rateLimitHeaders(rl) } }
    );
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
