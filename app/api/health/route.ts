import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/server';
import { logError } from '@/lib/logger';

export async function GET() {
  const startedAt = Date.now();
  try {
    const admin = createAdminSupabase();
    const { error } = await admin
      .from('accounts')
      .select('id', { head: true, count: 'exact' })
      .limit(1);

    if (error) {
      logError('health_db_ping_failed', { err: error.message });
      return NextResponse.json(
        { ok: false, status: 'degraded', db: 'error', ts: new Date().toISOString() },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        status: 'ok',
        db: 'connected',
        latencyMs: Date.now() - startedAt,
        ts: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    logError('health_unexpected_error', { err });
    return NextResponse.json(
      { ok: false, status: 'error', db: 'unreachable', ts: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
