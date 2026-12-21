import { z } from 'zod';

const DISCORD_WEBHOOK_HOSTS = new Set(['discord.com', 'discordapp.com']);
const DISCORD_WEBHOOK_PATH_RE = /^\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+$/;

export function isValidDiscordWebhookUrl(raw: string): boolean {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:') return false;
    if (!DISCORD_WEBHOOK_HOSTS.has(url.hostname.toLowerCase())) return false;
    if (url.port !== '') return false;
    if (url.username || url.password) return false;
    return DISCORD_WEBHOOK_PATH_RE.test(url.pathname);
  } catch {
    return false;
  }
}

export const discordWebhookUrlSchema = z
  .string()
  .trim()
  .max(512, 'Webhook URL is too long')
  .refine(isValidDiscordWebhookUrl, {
    message: 'Webhook URL must be a valid https://discord.com/api/webhooks/... URL',
  });

export function safeRedirectPath(next: string | null | undefined, origin: string): string {
  if (!next || typeof next !== 'string') return '/';
  const trimmed = next.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return '/';
  }
  try {
    const resolved = new URL(trimmed, origin);
    if (resolved.origin !== origin) return '/';
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return '/';
  }
}

const RESERVED_STRIPPED_CURRENCY_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  '_team',
  '_units',
]);

export const towerInfoSchema = z
  .object({
    infinite_room: z.number().finite().int().min(0).max(1_000_000).optional(),
    active_room: z.number().finite().int().min(0).max(1_000_000).optional(),
    active_event_floor: z.number().finite().int().min(0).max(1_000_000).optional(),
    season: z.string().max(64).optional(),
    rank_title: z.string().max(64).optional(),
    rank_pct: z.string().max(32).optional(),
    event_floors: z
      .record(z.string().max(64), z.number().finite().int().min(0).max(1_000_000))
      .optional(),
    event_name: z.string().max(128).optional(),
    event_world: z.string().max(128).optional(),
    event_cleared: z.number().finite().int().min(0).max(1_000_000).optional(),
    event_rank_pct: z.string().max(32).optional(),
    event_rank: z.string().max(64).optional(),
    dungeon_depth: z.number().finite().int().min(0).max(1_000_000).optional(),
    arena_floor: z.number().finite().int().min(0).max(1_000_000).optional(),
    arena_best: z.number().finite().int().min(0).max(1_000_000).optional(),
    arena_hp: z.number().finite().int().min(0).max(1_000_000).optional(),
    arena_max_hp: z.number().finite().int().min(0).max(1_000_000).optional(),
    arena_sr: z.number().finite().int().min(0).max(1_000_000).optional(),
    arena_sr_cap: z.number().finite().int().min(0).max(1_000_000).optional(),
    arena_max_floor: z.number().finite().int().min(0).max(1_000_000).optional(),
    active_arena_floor: z.number().finite().int().min(0).max(1_000_000).optional(),
    arena_keys: z.number().finite().int().min(0).max(10_000).optional(),
    arena_keys_max: z.number().finite().int().min(0).max(10_000).optional(),
    arena_keys_rate: z.number().finite().int().min(0).max(10_000).optional(),
    arena_keys_max_rate: z.boolean().optional(),
    arena_boost_used: z.boolean().optional(),
    arena_boost_label: z.string().max(64).optional(),
    arena_reset_at: z.number().finite().int().min(0).max(4_000_000_000).optional(),
  })
  .strict();

export const battlePassTierSchema = z.object({
  tier: z.number().finite().int().min(0).max(10_000),
  xp_req: z.number().finite().min(0).max(1_000_000_000),
  normal: z.string().max(256).nullable().optional(),
  premium: z.string().max(256).nullable().optional(),
  n_claimed: z.boolean().optional(),
  p_claimed: z.boolean().optional(),
});

export const battlePassSeasonSchema = z.object({
  id: z.string().max(128),
  name: z.string().max(128),
  xp: z.number().finite().min(0).max(1_000_000_000),
  has_premium: z.boolean().optional(),
  normal_claimed: z.number().finite().int().min(0).max(10_000).optional(),
  premium_claimed: z.number().finite().int().min(0).max(10_000).optional(),
});

export const battlePassSchema = z
  .object({
    season_id: z.string().max(128).optional(),
    season_name: z.string().max(128).optional(),
    has_premium: z.boolean().optional(),
    normal_claimed: z.number().finite().int().min(0).max(10_000).optional(),
    premium_claimed: z.number().finite().int().min(0).max(10_000).optional(),
    level: z.number().finite().min(0).max(10_000).optional(),
    tier: z.number().finite().min(0).max(10_000).optional(),
    xp: z.number().finite().min(0).max(1_000_000_000).optional(),
    max_xp: z.number().finite().min(0).max(1_000_000_000).optional(),
    max_level: z.number().finite().min(0).max(10_000).optional(),
    season: z.string().max(64).optional(),
    name: z.string().max(128).optional(),
    premium: z.boolean().optional(),
    claimed: z.number().finite().min(0).max(10_000).optional(),
    tiers: z.array(battlePassTierSchema).max(200).optional(),
    seasons: z.array(battlePassSeasonSchema).max(100).optional(),
  })
  .strict();

export const rewardItemSchema = z.object({
  name: z.string().trim().min(1).max(128),
  amount: z.number().finite().min(0).max(1e15).default(0),
  category: z.string().trim().max(64).optional(),
  rarity: z.string().trim().max(32).optional(),
  tier: z.union([z.string().max(32), z.number().finite()]).optional(),
  map: z.string().max(128).optional(),
  modifier: z.string().max(128).optional(),
  mod_count: z.union([z.number().finite().int().min(0).max(100), z.string().max(32)]).optional(),
});

const unitEntrySchema = z
  .object({
    name: z.string().max(128).optional(),
    unit_id: z.string().max(128).optional(),
    id: z.string().max(128).optional(),
    level: z.number().finite().min(0).max(10_000).optional(),
    trait: z.string().max(64).optional(),
    traits: z.array(z.string().max(64)).max(10).optional(),
    rarity: z.string().max(32).optional(),
    shiny: z.boolean().optional(),
    evolved: z.boolean().optional(),
    slot: z.number().finite().int().min(0).max(20).optional(),
    stats: z
      .record(z.string().max(32), z.union([z.string().max(32), z.number().finite()]))
      .optional(),
  })
  .catchall(z.union([z.string().max(128), z.number().finite(), z.boolean(), z.null()]));

export const ingestPayloadSchema = z.object({
  api_key: z.string().trim().min(1).max(128).optional(),
  event_type: z.enum(['heartbeat', 'run_complete']).default('heartbeat'),
  client_version: z.string().trim().max(32).optional(),
  run_id: z.string().trim().min(1).max(128).optional(),
  bot_name: z.string().trim().min(1).max(64).default('Bot 1'),
  roblox_username: z.string().trim().max(64).optional(),
  roblox_user_id: z.number().finite().int().positive().max(9_007_199_254_740_991).optional(),
  status: z.enum(['farming', 'lobby', 'offline']).optional(),
  current_mode: z.string().trim().max(64).nullable().optional(),
  current_map: z.string().trim().max(128).nullable().optional(),
  current_wave: z
    .union([z.string().trim().max(32), z.number().finite().transform((n) => String(n))])
    .nullable()
    .optional(),
  mode: z.string().trim().max(64).optional(),
  map_name: z.string().trim().max(128).optional(),
  result: z.enum(['Win', 'Lose']).optional(),
  duration_sec: z.number().finite().min(0).max(604_800).optional(),
  items_complete: z.boolean().optional(),
  suppress_discord: z.boolean().optional(),
  currencies: z.record(z.string().max(64), z.unknown()).optional(),
  items: z.array(rewardItemSchema).max(500).optional(),
  rewards: z.array(rewardItemSchema).max(200).optional(),
  team: z.array(unitEntrySchema).max(12).optional(),
  units: z.array(unitEntrySchema).max(500).optional(),
});

export type IngestPayload = z.infer<typeof ingestPayloadSchema>;
export type TowerInfo = z.infer<typeof towerInfoSchema>;

export function sanitizeIncomingCurrencies(
  raw: Record<string, unknown> | undefined
): {
  currencies: Record<string, unknown>;
  tower: TowerInfo | null;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { currencies: {}, tower: null };
  }

  const out: Record<string, unknown> = {};
  let tower: TowerInfo | null = null;
  let count = 0;

  for (const [key, val] of Object.entries(raw)) {
    if (count >= 100) break;
    if (!key || key.length > 64 || RESERVED_STRIPPED_CURRENCY_KEYS.has(key)) continue;

    if (key === '_tower') {
      const parsedTower = towerInfoSchema.safeParse(val);
      if (parsedTower.success) {
        tower = parsedTower.data;
      }
      continue;
    }

    if (key === '_battlepass') {
      const parsedBp = battlePassSchema.safeParse(val);
      if (parsedBp.success) {
        out._battlepass = parsedBp.data;
        count++;
      }
      continue;
    }

    if (
      (typeof val === 'number' && Number.isFinite(val)) ||
      (typeof val === 'string' && val.length <= 128) ||
      typeof val === 'boolean'
    ) {
      out[key] = val;
      count++;
    }
  }

  return { currencies: out, tower };
}
