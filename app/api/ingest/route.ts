import { after, NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/server';
import {
  ingestPayloadSchema,
  isValidDiscordWebhookUrl,
  sanitizeIncomingCurrencies,
  type TowerInfo,
} from '@/lib/validators';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/rateLimit';
import { logError, logWarn } from '@/lib/logger';

const MAX_BODY_BYTES = 256 * 1024; // 256 KB
const LAST_USED_THROTTLE_MS = 5 * 60 * 1000; // 5 minutes

interface RewardItem {
  name: string;
  amount: number;
  category?: string;
  rarity?: string;
}

const RARE_KEYWORDS = ['secret', 'mythic', 'portal', 'gold chest', 'relic', 'star remnant', 'divine'];

function isRareReward(item: RewardItem): boolean {
  const r = (item.rarity || '').toLowerCase();
  if (['secret', 'mythic', 'legendary', 'exotic'].includes(r)) return true;
  const n = (item.name || '').toLowerCase();
  return RARE_KEYWORDS.some((kw) => n.includes(kw));
}

async function sendDiscordAlert(
  webhookUrl: string,
  botName: string,
  mode: string,
  mapName: string,
  result: string,
  durationSec: number,
  allRewards: RewardItem[],
  rareItems: RewardItem[]
): Promise<void> {
  if (!isValidDiscordWebhookUrl(webhookUrl)) {
    logWarn('ingest_invalid_discord_webhook_skipped', { botName });
    return;
  }

  try {
    const mins = Math.floor(durationSec / 60);
    const secs = durationSec % 60;
    const isPortal =
      mode.toLowerCase().includes('portal') || mapName.toLowerCase().includes('portal');

    const title =
      rareItems.length > 0
        ? `✨ Rare Drop! (${botName})`
        : isPortal
        ? `${result === 'Win' ? '🌌' : '💀'} Portal ${result === 'Win' ? 'Cleared' : 'Failed'}! (${botName})`
        : `🎮 Run ${result} (${botName})`;

    const rareNames = new Set(rareItems.map((i) => i.name.toLowerCase()));
    const rewardLines =
      allRewards.length > 0
        ? allRewards
            .map((i) => {
              const tag = rareNames.has(i.name.toLowerCase()) ? '🔥 **[RARE]** ' : '• ';
              return `${tag}**${i.name}** x${Number(i.amount || 0).toLocaleString()}`;
            })
            .join('\n')
        : 'ไม่มีข้อมูลของดรอป (หรือไม่ได้รับเพิ่ม)';

    await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Nexty Hub Tracker',
        embeds: [
          {
            title,
            color:
              rareItems.length > 0 ? 0xf59e0b : result === 'Win' ? 0x22c55e : 0xef4444,
            fields: [
              { name: 'โหมด / ด่าน', value: `${mode} — ${mapName}`, inline: true },
              { name: 'ผลลัพธ์ / เวลา', value: `${result} (${mins}m ${secs}s)`, inline: true },
              { name: 'ของรางวัลที่ได้', value: rewardLines.slice(0, 1000), inline: false },
            ],
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch (err) {
    logWarn('ingest_discord_alert_failed', { botName, err });
  }
}

async function fallbackMergeSnapshot(
  admin: ReturnType<typeof createAdminSupabase>,
  params: {
    userId: string;
    accountId: string;
    incomingCurrencies: Record<string, unknown>;
    incomingTower: TowerInfo | null;
    isLobby: boolean;
    team?: unknown[];
    units?: unknown[];
    incomingItems: RewardItem[];
    itemsComplete: boolean;
    nowIso: string;
  }
): Promise<{ error: { message: string } | null }> {
  const { data: existingSnap, error: readErr } = await admin
    .from('inventory_snapshots')
    .select('currencies, items')
    .eq('account_id', params.accountId)
    .maybeSingle();

  if (readErr) return { error: readErr };

  const prevCurrencies =
    existingSnap?.currencies && typeof existingSnap.currencies === 'object'
      ? (existingSnap.currencies as Record<string, unknown>)
      : {};

  const mergedCurrencies: Record<string, unknown> = {
    ...prevCurrencies,
    ...params.incomingCurrencies,
  };

  const prevTower =
    prevCurrencies._tower && typeof prevCurrencies._tower === 'object'
      ? (prevCurrencies._tower as TowerInfo)
      : null;

  if (prevTower || params.incomingTower) {
    const mergedEventFloors: Record<string, number> = {
      ...(prevTower?.event_floors || {}),
      ...(params.incomingTower?.event_floors || {}),
    };
    const resolvedTower: TowerInfo = {
      ...(prevTower || {}),
      ...(params.incomingTower || {}),
      event_floors: Object.keys(mergedEventFloors).length > 0 ? mergedEventFloors : undefined,
    };
    if (params.isLobby) {
      delete resolvedTower.active_room;
      delete resolvedTower.active_event_floor;
      delete resolvedTower.active_arena_floor;
    } else if (params.incomingTower) {
      resolvedTower.active_room = params.incomingTower.active_room;
      resolvedTower.active_event_floor = params.incomingTower.active_event_floor;
      resolvedTower.active_arena_floor = params.incomingTower.active_arena_floor;
    }
    mergedCurrencies._tower = resolvedTower;
  }

  if (Array.isArray(params.team) && params.team.length > 0) {
    mergedCurrencies._team = params.team;
  }

  if (Array.isArray(params.units) && params.units.length > 0) {
    mergedCurrencies._units = params.units;
  }

  const existingItems: RewardItem[] = Array.isArray(existingSnap?.items)
    ? (existingSnap.items as RewardItem[])
    : [];

  const isPortalItem = (it: RewardItem) =>
    it.category === 'portal' || (it.name || '').toLowerCase().includes('portal');

  for (const it of params.incomingItems) {
    if ((it.name || '').toLowerCase().includes('dawn coin') && typeof it.amount === 'number') {
      mergedCurrencies['Dawn Coins'] = it.amount;
    }
  }

  const incomingPortals = params.incomingItems.filter(isPortalItem);
  const incomingRegular = params.incomingItems.filter((it) => !isPortalItem(it));
  const existingPortals = existingItems.filter(
    (it) => isPortalItem(it) && (it.name || '').toLowerCase() !== 'portals'
  );
  const existingRegular = existingItems.filter((it) => !isPortalItem(it));

  const mergedItems = params.itemsComplete
    ? params.incomingItems.filter((it) => (it.name || '').toLowerCase() !== 'portals')
    : [
        ...(incomingPortals.length > 0 ? incomingPortals : existingPortals),
        ...(incomingRegular.length > 0 ? incomingRegular : existingRegular),
      ];

  const { error: upsertErr } = await admin.from('inventory_snapshots').upsert(
    {
      user_id: params.userId,
      account_id: params.accountId,
      currencies: mergedCurrencies,
      items: mergedItems,
      updated_at: params.nowIso,
    },
    { onConflict: 'account_id' }
  );

  return { error: upsertErr };
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipRl = await checkRateLimit(`ingest-ip:${ip}`, { limit: 240, windowMs: 60_000 });
  if (!ipRl.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(ipRl) }
    );
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Payload too large (max 256KB)' }, { status: 413 });
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json({ error: 'Failed to read request body' }, { status: 400 });
  }

  if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Payload too large (max 256KB)' }, { status: 413 });
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = ingestPayloadSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid payload schema' },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const headerKey =
    request.headers.get('x-api-key') ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const apiKey = (headerKey || body.api_key || '').trim();

  if (!apiKey) {
    return NextResponse.json({ error: 'Missing API key' }, { status: 401 });
  }

  const keyRl = await checkRateLimit(`ingest-key:${apiKey.slice(0, 24)}`, {
    limit: 120,
    windowMs: 60_000,
  });
  if (!keyRl.ok) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for API key' },
      { status: 429, headers: rateLimitHeaders(keyRl) }
    );
  }

  const admin = createAdminSupabase();

  const { data: keyRow, error: keyErr } = await admin
    .from('api_keys')
    .select('id, user_id, discord_webhook_url, alert_on_rare, last_used_at')
    .eq('api_key', apiKey)
    .single();

  if (keyErr || !keyRow) {
    return NextResponse.json({ error: 'Invalid API key' }, { status: 401 });
  }

  const userId = keyRow.user_id;
  const eventType = body.event_type;
  const botName = body.bot_name;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // Throttle api_keys.last_used_at writes to >= 5 minutes to reduce lock contention
  const lastUsedMs = keyRow.last_used_at ? new Date(keyRow.last_used_at).getTime() : 0;
  if (!lastUsedMs || Number.isNaN(lastUsedMs) || nowMs - lastUsedMs >= LAST_USED_THROTTLE_MS) {
    const { error: touchErr } = await admin
      .from('api_keys')
      .update({ last_used_at: nowIso })
      .eq('id', keyRow.id);
    if (touchErr) {
      logWarn('ingest_last_used_update_failed', { keyId: keyRow.id, err: touchErr.message });
    }
  }

  // Upsert account status (preserve current_wave when omitted on run_complete)
  const accountPayload: Record<string, unknown> = {
    user_id: userId,
    bot_name: botName,
    status: body.status || (eventType === 'run_complete' ? 'farming' : 'lobby'),
    last_heartbeat: nowIso,
    updated_at: nowIso,
  };

  if (body.roblox_username) accountPayload.roblox_username = body.roblox_username;
  if (body.roblox_user_id !== undefined) accountPayload.roblox_user_id = body.roblox_user_id;

  const resolvedMode = body.current_mode ?? body.mode;
  if (resolvedMode !== undefined) accountPayload.current_mode = resolvedMode;
  const resolvedMap = body.current_map ?? body.map_name;
  if (resolvedMap !== undefined) accountPayload.current_map = resolvedMap;
  if (body.current_wave !== undefined) {
    accountPayload.current_wave = body.current_wave;
  } else if (eventType !== 'run_complete') {
    accountPayload.current_wave = null;
  }

  const { data: accountRow, error: accErr } = await admin
    .from('accounts')
    .upsert(accountPayload, { onConflict: 'user_id,bot_name' })
    .select('id')
    .single();

  if (accErr || !accountRow) {
    logError('ingest_account_upsert_failed', { userId, botName, err: accErr?.message });
    return NextResponse.json({ error: 'Account update failed' }, { status: 500 });
  }

  // Atomic inventory snapshot merge if any inventory/currency/unit fields provided
  if (
    body.currencies !== undefined ||
    body.items !== undefined ||
    body.items_complete === true ||
    (Array.isArray(body.team) && body.team.length > 0) ||
    (Array.isArray(body.units) && body.units.length > 0)
  ) {
    const { currencies: incomingCurrencies, tower: incomingTower } = sanitizeIncomingCurrencies(
      body.currencies
    );
    const incomingItems: RewardItem[] = Array.isArray(body.items) ? body.items : [];
    const itemsComplete = body.items_complete === true;
    const isLobby = body.status === 'lobby';

    const { error: rpcErr } = await admin.rpc('merge_inventory_snapshot', {
      p_user_id: userId,
      p_account_id: accountRow.id,
      p_currencies: incomingCurrencies,
      p_tower: incomingTower,
      p_is_lobby: isLobby,
      p_team: Array.isArray(body.team) && body.team.length > 0 ? body.team : null,
      p_units: Array.isArray(body.units) && body.units.length > 0 ? body.units : null,
      p_items: incomingItems,
      p_items_complete: itemsComplete,
      p_updated_at: nowIso,
    });

    if (rpcErr) {
      const isMissingRpc =
        rpcErr.code === '42883' ||
        rpcErr.code === 'PGRST202' ||
        rpcErr.message.toLowerCase().includes('merge_inventory_snapshot');

      if (isMissingRpc) {
        const { error: fbErr } = await fallbackMergeSnapshot(admin, {
          userId,
          accountId: accountRow.id,
          incomingCurrencies,
          incomingTower,
          isLobby,
          team: body.team,
          units: body.units,
          incomingItems,
          itemsComplete,
          nowIso,
        });
        if (fbErr) {
          logError('ingest_snapshot_fallback_failed', { userId, accountId: accountRow.id, err: fbErr.message });
          return NextResponse.json({ error: 'Inventory snapshot update failed' }, { status: 500 });
        }
      } else {
        logError('ingest_snapshot_rpc_failed', { userId, accountId: accountRow.id, err: rpcErr.message });
        return NextResponse.json({ error: 'Inventory snapshot update failed' }, { status: 500 });
      }
    }
  }

  let deduplicated = false;

  // Insert run_log on run_complete with run_id deduplication
  if (eventType === 'run_complete') {
    const rawRewards: RewardItem[] = Array.isArray(body.rewards) ? body.rewards : [];
    const rewards = rawRewards.filter((r) => {
      const n = String(r?.name || '').trim().toLowerCase();
      if (!n) return false;
      if (
        /\b(xp|exp)\b/i.test(n) ||
        n.includes('xp progress') ||
        n.includes('unit exp') ||
        n.includes('unit xp') ||
        n.includes('player xp') ||
        n.includes('player exp')
      ) {
        return false;
      }
      return true;
    });
    const mode = body.mode || 'Dungeon';
    const mapName = body.map_name || 'Unknown';
    const result = body.result === 'Lose' ? 'Lose' : 'Win';
    const durationSec = Math.max(0, Math.floor(Number(body.duration_sec) || 0));

    const insertRow: Record<string, unknown> = {
      user_id: userId,
      account_id: accountRow.id,
      bot_name: botName,
      mode,
      map_name: mapName,
      result,
      duration_sec: durationSec,
      rewards,
      ...(body.run_id ? { run_id: body.run_id } : {}),
    };

    const { error: logErr } = await admin.from('run_logs').insert(insertRow);

    if (logErr) {
      if (logErr.code === '23505' && body.run_id) {
        // Idempotent retry of an already-recorded run — do not re-send Discord alert
        deduplicated = true;
      } else {
        logError('ingest_run_log_insert_failed', { userId, botName, err: logErr.message });
        return NextResponse.json({ error: 'Failed to save run log' }, { status: 500 });
      }
    }

    const suppressDiscord =
      deduplicated || body.suppress_discord === true || mode.toLowerCase().includes('chest');

    if (keyRow.discord_webhook_url && !suppressDiscord) {
      const rareItems = rewards.filter(isRareReward);
      const isPortalRun =
        mode.toLowerCase().includes('portal') || mapName.toLowerCase().includes('portal');
      if ((keyRow.alert_on_rare && rareItems.length > 0) || isPortalRun) {
        const webhookUrl = keyRow.discord_webhook_url;
        after(() =>
          sendDiscordAlert(
            webhookUrl,
            botName,
            mode,
            mapName,
            result,
            durationSec,
            rewards,
            rareItems
          )
        );
      }
    }
  }

  return NextResponse.json(
    {
      ok: true,
      event_type: eventType,
      account_id: accountRow.id,
      ...(deduplicated ? { deduplicated: true } : {}),
    },
    { headers: rateLimitHeaders(keyRl) }
  );
}
