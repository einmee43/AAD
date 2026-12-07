import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { discordWebhookUrlSchema } from '@/lib/validators';
import { checkRateLimit, rateLimitHeaders } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';

const MAX_KEYS_PER_USER = 10;

export async function GET() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = await checkRateLimit(`keys-read:${user.id}`, { limit: 60, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const { data, error } = await supabase
    .from('api_keys')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    logError('keys_list_failed', { userId: user.id, err: error.message });
    return NextResponse.json({ error: 'Failed to load API keys' }, { status: 500 });
  }
  return NextResponse.json(
    { keys: data || [] },
    { headers: { 'Cache-Control': 'private, no-store', ...rateLimitHeaders(rl) } }
  );
}

export async function POST(request: Request) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = await checkRateLimit(`keys-write:${user.id}`, { limit: 20, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const { count, error: countErr } = await supabase
    .from('api_keys')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id);

  if (countErr) {
    logError('keys_count_failed', { userId: user.id, err: countErr.message });
    return NextResponse.json({ error: 'Failed to verify key quota' }, { status: 500 });
  }

  if ((count ?? 0) >= MAX_KEYS_PER_USER) {
    return NextResponse.json(
      { error: `Maximum of ${MAX_KEYS_PER_USER} API keys per account reached` },
      { status: 400 }
    );
  }

  const label = String((body as Record<string, unknown>).label || 'MuMu Farm')
    .trim()
    .slice(0, 50) || 'MuMu Farm';

  const rawWebhook = (body as Record<string, unknown>).discord_webhook_url;
  let webhook: string | null = null;
  if (rawWebhook !== undefined && rawWebhook !== null && String(rawWebhook).trim() !== '') {
    const parsedWebhook = discordWebhookUrlSchema.safeParse(String(rawWebhook));
    if (!parsedWebhook.success) {
      return NextResponse.json(
        { error: parsedWebhook.error.issues[0]?.message || 'Invalid Discord webhook URL' },
        { status: 400 }
      );
    }
    webhook = parsedWebhook.data;
  }

  const apiKey = `aa_live_${crypto.randomBytes(18).toString('hex')}`;

  const { data, error } = await supabase
    .from('api_keys')
    .insert({
      user_id: user.id,
      label,
      api_key: apiKey,
      discord_webhook_url: webhook,
      alert_on_rare: true,
    })
    .select()
    .single();

  if (error) {
    logError('keys_create_failed', { userId: user.id, err: error.message });
    return NextResponse.json({ error: 'Failed to create API key' }, { status: 500 });
  }

  return NextResponse.json(
    { key: data },
    { headers: { 'Cache-Control': 'private, no-store', ...rateLimitHeaders(rl) } }
  );
}

export async function PATCH(request: Request) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = await checkRateLimit(`keys-write:${user.id}`, { limit: 30, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  if (!payload.id || typeof payload.id !== 'string') {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (payload.label !== undefined) {
    updates.label = String(payload.label).trim().slice(0, 50) || 'MuMu Farm';
  }
  if (payload.discord_webhook_url !== undefined) {
    const raw = payload.discord_webhook_url ? String(payload.discord_webhook_url).trim() : '';
    if (!raw) {
      updates.discord_webhook_url = null;
    } else {
      const parsedWebhook = discordWebhookUrlSchema.safeParse(raw);
      if (!parsedWebhook.success) {
        return NextResponse.json(
          { error: parsedWebhook.error.issues[0]?.message || 'Invalid Discord webhook URL' },
          { status: 400 }
        );
      }
      updates.discord_webhook_url = parsedWebhook.data;
    }
  }
  if (payload.alert_on_rare !== undefined) {
    updates.alert_on_rare = Boolean(payload.alert_on_rare);
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('api_keys')
    .update(updates)
    .eq('id', payload.id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) {
    logError('keys_update_failed', { userId: user.id, keyId: payload.id, err: error.message });
    return NextResponse.json({ error: 'Failed to update API key' }, { status: 500 });
  }

  return NextResponse.json(
    { key: data },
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

  const rl = await checkRateLimit(`keys-write:${user.id}`, { limit: 20, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const { error } = await supabase
    .from('api_keys')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    logError('keys_delete_failed', { userId: user.id, keyId: id, err: error.message });
    return NextResponse.json({ error: 'Failed to delete API key' }, { status: 500 });
  }

  return NextResponse.json(
    { ok: true },
    { headers: { 'Cache-Control': 'private, no-store', ...rateLimitHeaders(rl) } }
  );
}
