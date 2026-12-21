import unitRarities from '@/lib/unitRarities.json';
import unitPortraits from '@/lib/unitPortraits.json';
import itemIcons from '@/lib/itemIcons.json';
import mapIcons from '@/lib/mapIcons.json';
import type { ShareCurrencyKey, ShareVisibilityConfig } from '@/lib/shareConfig';

export const unitRarityMap = unitRarities as Record<string, string>;
export const localUnitPortraitMap = unitPortraits as Record<string, string>;
export const localItemIconMap = itemIcons as Record<string, string>;
export const localMapIconMap = mapIcons as Record<string, string>;

export interface UserInfo {
  id: string;
  name: string;
  avatar?: string;
}

export interface DashboardClientProps {
  user: UserInfo;
  readOnly?: boolean;
  shareToken?: string;
  shareLabel?: string;
  initialHours?: number;
  initialShareConfig?: ShareVisibilityConfig;
}

export interface BattlePassTier {
  tier: number;
  xp_req: number;
  normal?: string | null;
  premium?: string | null;
  n_claimed?: boolean;
  p_claimed?: boolean;
}

export interface BattlePassSeason {
  id: string;
  name: string;
  xp: number;
  has_premium?: boolean;
  normal_claimed?: number;
  premium_claimed?: number;
}

export interface BattlePassInfo {
  season_id?: string;
  season_name?: string;
  xp?: number;
  has_premium?: boolean;
  level?: number;
  max_level?: number;
  normal_claimed?: number;
  premium_claimed?: number;
  tiers?: BattlePassTier[];
  seasons?: BattlePassSeason[];
}

export interface TowerInfo {
  infinite_room?: number;
  active_room?: number;
  active_event_floor?: number;
  season?: string;
  rank_title?: string;
  rank_pct?: string;
  event_floors?: Record<string, number>;
  event_name?: string;
  event_world?: string;
  event_cleared?: number;
  event_rank_pct?: string;
  event_rank?: string;
  dungeon_depth?: number;
  arena_floor?: number;
  arena_best?: number;
  arena_hp?: number;
  arena_max_hp?: number;
  arena_sr?: number;
  arena_sr_cap?: number;
  arena_max_floor?: number;
  active_arena_floor?: number;
  arena_keys?: number;
  arena_keys_max?: number;
  arena_keys_rate?: number;
  arena_keys_max_rate?: boolean;
  arena_boost_used?: boolean;
  arena_boost_label?: string;
  arena_reset_at?: number;
}

export interface Account {
  id: string;
  bot_name: string;
  roblox_username?: string;
  roblox_user_id?: number;
  status: string;
  live_status: 'farming' | 'lobby' | 'offline';
  current_mode?: string;
  current_map?: string;
  current_wave?: string;
  last_heartbeat: string;
  started_at?: string;
}

export interface RewardItem {
  name: string;
  amount: number;
  category?: string;
  rarity?: string;
  tier?: string;
  hearts?: number;
  multiplier?: string;
  mods?: string;
  mod_count?: number;
}

export interface TeamUnit {
  slot: number;
  name: string;
  level?: number | null;
  cost?: number | null;
  trait?: string | null;
}

export interface CollectionUnit {
  id?: string;
  name: string;
  rarity?: string;
  shiny?: boolean;
  trait?: string | null;
  trait_name?: string | null;
  trait_tier?: string | null;
  equipped?: boolean;
  level?: number | null;
  max_xp?: number | null;
  amount: number;
}

export interface GroupedCollectionUnit {
  name: string;
  rarity: string;
  totalAmount: number;
  shinyAmount: number;
  equippedCount: number;
  bestLevel: number | null;
  maxXp: number;
  primaryTrait: string | null;
  primaryTraitName: string | null;
  variants: CollectionUnit[];
}

export type InventoryTab =
  | 'gained'
  | 'all'
  | 'units'
  | 'team'
  | 'portals'
  | 'relic'
  | 'key'
  | 'skin'
  | 'star'
  | 'xp_food'
  | 'material'
  | 'other';

export type ItemCategoryTab = Exclude<InventoryTab, 'gained' | 'all' | 'units' | 'team'>;

export interface RunLog {
  id: string;
  bot_name: string;
  mode: string;
  map_name: string;
  result: 'Win' | 'Lose';
  duration_sec: number;
  rewards: RewardItem[];
  created_at: string;
}

export interface Snapshot {
  account_id: string;
  currencies: Record<string, unknown>;
  items: RewardItem[];
  updated_at: string;
}

export interface ApiKeyRow {
  id: string;
  label: string;
  api_key: string;
  discord_webhook_url: string | null;
  alert_on_rare: boolean;
  last_used_at: string | null;
}

export interface WebAlert {
  id: string;
  title: string;
  subtitle: string;
  rewards: string;
  isRare: boolean;
  result: 'Win' | 'Lose';
  createdAt: string;
}

export interface DashboardVisibility {
  status: boolean;
  currencies: boolean;
  gained: boolean;
  inventory: boolean;
  units: boolean;
  battlepass: boolean;
  tower: boolean;
  history: boolean;
  overview: boolean;
  curSet: Set<ShareCurrencyKey>;
  focusKeywords: string[];
}

export const TRAIT_ALIAS: Record<string, string> = {
  vigorous: 'vigorous',
  superior: 'vigorous',
  range: 'range',
  marksman: 'range',
  swift: 'swift',
  nimble: 'swift',
  adept: 'adept',
  neuroplasticity: 'adept',
  culling: 'culling',
  sniper: 'sniper',
  godspeed: 'godspeed',
  reaper: 'reaper',
  celestial: 'celestial',
  ethereal: 'celestial',
  divine: 'divine',
  golden: 'golden',
  unique: 'unique',
};

export const TRAIT_DISPLAY_NAME: Record<string, string> = {
  vigorous: 'Vigorous',
  superior: 'Superior',
  range: 'Range',
  marksman: 'Marksman',
  swift: 'Swift',
  nimble: 'Nimble',
  adept: 'Adept',
  neuroplasticity: 'Adept',
  culling: 'Culling',
  sniper: 'Sniper',
  godspeed: 'Godspeed',
  reaper: 'Reaper',
  celestial: 'Celestial',
  ethereal: 'Celestial',
  divine: 'Divine',
  golden: 'Golden',
  unique: 'Unique',
};

export const CATEGORY_LABEL_TH: Record<string, string> = {
  portal: 'ประตู',
  relic: 'เรลิก',
  skin: 'สกิน',
  key: 'คีย์',
  star: 'ดาว',
  xp_food: 'อาหาร XP',
  material: 'วัตถุดิบ',
  boost: 'บูสต์',
  gift: 'ของขวัญ',
  other: 'อื่นๆ',
};

export function formatEventTowerLabel(key: string): string {
  return key
    .replace(/^event_tower_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatItemMods(item: RewardItem): string | null {
  if (typeof item.mod_count === 'number' && item.mod_count > 0) {
    return `${item.mod_count} ม็อด`;
  }
  return item.mods || null;
}

export function getItemCategoryBucket(it: RewardItem): ItemCategoryTab {
  const cat = (it.category || '').toLowerCase();
  const n = (it.name || '').toLowerCase();
  if (cat === 'portal' || n.includes('portal')) return 'portals';
  if (cat === 'relic' || cat === 'charm' || n.includes('relic')) return 'relic';
  if (cat === 'skin') return 'skin';
  if (cat === 'key' || n.startsWith('key ') || n.includes('key (') || n.includes('dungeon key')) {
    return 'key';
  }
  if (
    cat === 'star' ||
    n.includes('star fruit') ||
    n.includes('star remnant') ||
    n.endsWith(' star')
  ) {
    return 'star';
  }
  if (
    cat === 'xp_food' ||
    n.includes('ramen') ||
    n.includes('spirit bean') ||
    n.includes('cooked fish') ||
    n.includes('cupcake') ||
    n.includes('xp potion')
  ) {
    return 'xp_food';
  }
  if (cat === 'boost' || cat === 'gift' || cat === 'arena' || cat === 'other') return 'other';
  if (cat === 'material') return 'material';
  return 'material';
}

export function getTraitIcon(trait?: string | null): string | null {
  const t = (trait || '').trim().toLowerCase();
  const mapped = TRAIT_ALIAS[t];
  if (mapped) return `/traits/${mapped}.png`;
  return null;
}

export function normalizeUnitRarityLabel(raw?: string, name?: string): string {
  const r = (raw || unitRarityMap[(name || '').toLowerCase()] || '').trim().toLowerCase();
  if (r === 'secret') return 'Secret';
  if (r === 'exclusive') return 'Exclusive';
  if (r === 'legendary') return 'Legendary';
  if (r === 'epic') return 'Epic';
  if (r === 'rare') return 'Rare';
  if (r === 'common') return 'Common';
  return 'Mythic';
}

export function getUnitCardTheme(
  name: string,
  trait?: string | null,
  explicitRarity?: string,
  isShiny?: boolean
) {
  const n = name.toLowerCase();
  const r = (explicitRarity || unitRarityMap[n] || '').toLowerCase();
  const t = (trait || '').toLowerCase();
  const isRainbow =
    r === 'secret' ||
    r === 'exclusive' ||
    t === 'unique' ||
    n.includes('elyssia') ||
    n.includes('alucard') ||
    n.includes('ainz') ||
    n.includes('dazai') ||
    n.includes('roger') ||
    n.includes('homura');

  if (isRainbow) {
    return {
      frame:
        'p-[2.5px] bg-[linear-gradient(135deg,#22d3ee,#3b82f6,#22c55e,#eab308,#ef4444,#a855f7)] shadow-[0_0_16px_rgba(34,211,238,0.32)]',
      innerBg: 'linear-gradient(180deg, #1d4332 0%, #0f241b 100%)',
    };
  }
  if (isShiny) {
    return {
      frame:
        'p-[2.5px] bg-gradient-to-b from-cyan-300 via-amber-300 to-rose-400 shadow-[0_0_16px_rgba(251,191,36,0.34)]',
      innerBg: 'linear-gradient(180deg, #2a2145 0%, #140f24 100%)',
    };
  }
  if (r === 'legendary' || n.includes('windsong') || n.includes('bulby')) {
    return {
      frame:
        'p-[2.5px] bg-gradient-to-b from-amber-300 via-amber-500 to-yellow-700 shadow-[0_0_14px_rgba(245,158,11,0.28)]',
      innerBg: 'linear-gradient(180deg, #3c2a12 0%, #1c1207 100%)',
    };
  }
  if (r === 'epic') {
    return {
      frame:
        'p-[2.5px] bg-gradient-to-b from-indigo-300 via-indigo-500 to-blue-800 shadow-[0_0_12px_rgba(99,102,241,0.24)]',
      innerBg: 'linear-gradient(180deg, #1e2348 0%, #0f1228 100%)',
    };
  }
  if (r === 'rare') {
    return {
      frame:
        'p-[2.5px] bg-gradient-to-b from-sky-300 via-sky-500 to-slate-700 shadow-[0_0_10px_rgba(56,189,248,0.2)]',
      innerBg: 'linear-gradient(180deg, #16293d 0%, #0b1622 100%)',
    };
  }
  if (r === 'common') {
    return {
      frame:
        'p-[2.5px] bg-gradient-to-b from-zinc-400 via-zinc-500 to-zinc-700 shadow-[0_0_8px_rgba(161,161,170,0.14)]',
      innerBg: 'linear-gradient(180deg, #222328 0%, #121216 100%)',
    };
  }
  return {
    frame:
      'p-[2.5px] bg-gradient-to-b from-fuchsia-400 via-purple-600 to-indigo-800 shadow-[0_0_14px_rgba(168,85,247,0.28)]',
    innerBg: 'linear-gradient(180deg, #2d1849 0%, #140b24 100%)',
  };
}

export function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export function formatDuration(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${h} ชม. ${m} น.` : `${h} ชม.`;
  if (m > 0) return s > 0 ? `${m} น. ${s} วิ` : `${m} น.`;
  return `${s} วิ`;
}

export function formatResetCountdown(resetAtEpochSec?: number | null): string | null {
  if (typeof resetAtEpochSec !== 'number' || !Number.isFinite(resetAtEpochSec) || resetAtEpochSec <= 0) {
    return null;
  }
  const diffSec = Math.floor(resetAtEpochSec - Date.now() / 1000);
  if (diffSec <= 0) return 'Resetting soon';
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (h > 0) return `Resets in ${h}h ${m}m`;
  return `Resets in ${Math.max(1, m)}m`;
}

export function timeAgo(iso: string): string {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return `${diff} วิ ที่แล้ว`;
  if (diff < 3600) return `${Math.floor(diff / 60)} นาทีที่แล้ว`;
  return `${Math.floor(diff / 3600)} ชม. ที่แล้ว`;
}

const GENERIC_MAP_KEYS = new Set([
  'story',
  'raid',
  'raids',
  'challenge',
  'daily challenge',
  'lobby',
  'main lobby',
]);

export function getMapThumbnail(mapName?: string | null, mode?: string | null): string {
  const raw = (mapName || '').trim().toLowerCase();
  if (raw) {
    if (localMapIconMap[raw]) return localMapIconMap[raw];
    const stripped = raw
      .replace(/\s*[-–:]\s*(?:act|stage|infinite|legend|nightmare|hard).*$/i, '')
      .replace(/\s*\((?:infinite|nightmare|hard|normal)\)\s*$/i, '')
      .trim();
    if (stripped && localMapIconMap[stripped]) return localMapIconMap[stripped];

    let bestMatch = '';
    let bestKeyLen = 0;
    for (const [k, src] of Object.entries(localMapIconMap)) {
      if (GENERIC_MAP_KEYS.has(k) || k.length < 4) continue;
      if (raw.includes(k) && k.length > bestKeyLen) {
        bestKeyLen = k.length;
        bestMatch = src;
      }
    }
    if (bestMatch) return bestMatch;
  }

  const m = (mode || '').trim().toLowerCase();
  if (raw.includes('rare chest')) {
    return localItemIconMap['rare chest (dungeon)'] || localMapIconMap['dungeon'] || '/maps/default.webp';
  }
  if (m.includes('chest') || raw.includes('treasure chest')) {
    return (
      localItemIconMap['rare chest (dungeon)'] ||
      localItemIconMap['treasure chest'] ||
      localMapIconMap['dungeon'] ||
      '/maps/default.webp'
    );
  }
  if (m.includes('challenge') || raw.includes('challenge')) {
    return localMapIconMap['challenge'] || '/maps/default.webp';
  }
  if (m.includes('raid') || raw.includes('raid')) {
    return localMapIconMap['raid'] || '/maps/default.webp';
  }
  if (m.includes('story') || m.includes('legend') || m.includes('infinite')) {
    return localMapIconMap['story'] || '/maps/default.webp';
  }
  return '/maps/default.webp';
}

export function isJunkReward(nameOrItem: string | { name: string; category?: string }): boolean {
  const name = typeof nameOrItem === 'string' ? nameOrItem : nameOrItem?.name || '';
  const cat = typeof nameOrItem === 'string' ? '' : (nameOrItem?.category || '').toLowerCase();
  const n = name.trim().toLowerCase();
  if (!n) return true;
  if (
    n.includes('victory') ||
    n.includes('defeat') ||
    n.includes('first completion') ||
    n === 'score:' ||
    n === 'high score:' ||
    n.includes('xp progress') ||
    /\b(xp|exp)\b/i.test(n) ||
    n.endsWith(' xp') ||
    n.endsWith(' exp') ||
    n.includes('unit exp') ||
    n.includes('unit xp') ||
    n.includes('player xp') ||
    n.includes('player exp') ||
    n.includes('character xp') ||
    n.includes('character exp') ||
    n.includes('battle pass xp') ||
    n.includes('takedown')
  ) {
    return true;
  }
  if (
    cat !== 'unit' &&
    cat !== 'skin' &&
    cat !== 'portal' &&
    !localItemIconMap[n] &&
    !n.includes('portal') &&
    (unitRarityMap[n] !== undefined || localUnitPortraitMap[n] !== undefined)
  ) {
    return true;
  }
  return false;
}

const REWARD_DISPLAY_ALIAS: Record<string, string> = {
  halloweencandies: 'Stadium Candies',
  summerpearls: 'Summer Pearls',
  aprilcoins: 'Dawn Coins',
  holidaystars: 'Holiday Stars',
  gemslegacy: 'Legacy Gems',
};

export function formatRewardDisplayName(name: string): string {
  const trimmed = name.trim();
  return REWARD_DISPLAY_ALIAS[trimmed.toLowerCase()] || trimmed;
}

export function getItemIcon(name: string): string | null {
  const n = name.trim().toLowerCase();
  if (localItemIconMap[n]) return localItemIconMap[n];
  const stripped = n.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (stripped && localItemIconMap[stripped]) return localItemIconMap[stripped];
  if (n.includes('dawn') || n.includes('aprilcoin')) return '/icons/dawn_coin.webp';
  if (n.includes('gem')) return '/icons/gems.webp';
  if (n.includes('gold') || n.includes('coin') || n.includes('yen') || n === 'money') {
    return '/icons/gold.png';
  }
  if (n.includes('pearl')) return '/icons/pearls.png';
  if (n.includes('perfect') && n.includes('cube')) return '/icons/perfect_stat_cube.png';
  if (n.includes('cube')) return '/icons/stat_cube.png';
  if (n.includes('remnant')) return '/icons/star_remnant.webp';
  if (n.includes('portal') && (n.includes('secret') || n.includes('explosion') || n.includes('demon'))) {
    return '/icons/portal_secret.png';
  }
  if (n.includes('portal')) return '/icons/portal_mythic.png';
  if (n === 'candies' || n === 'candy' || n === 'halloweencandies' || n === 'stadium candies') {
    return null;
  }
  for (const [k, url] of Object.entries(localItemIconMap)) {
    if (k.length >= 5 && (n.includes(k) || k.includes(n))) return url;
  }
  return null;
}

export function getRarityStyle(rarity?: string, name?: string) {
  const r = (rarity || '').toLowerCase();
  const n = (name || '').toLowerCase();
  if (r === 'secret' || n.includes('secret') || n.includes('explosion') || n.includes('demon portal')) {
    return {
      label: 'Secret',
      card: 'border-rose-500/60 bg-gradient-to-b from-rose-950/50 to-[#140d1d] shadow-[0_0_20px_rgba(244,63,94,0.18)]',
      text: 'text-rose-400',
      badge: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    };
  }
  if (r === 'exclusive') {
    return {
      label: 'Exclusive',
      card: 'border-cyan-400/55 bg-gradient-to-b from-cyan-950/45 to-[#0c1420] shadow-[0_0_18px_rgba(34,211,238,0.18)]',
      text: 'text-cyan-300',
      badge: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40',
    };
  }
  if (r === 'epic') {
    return {
      label: 'Epic',
      card: 'border-indigo-400/45 bg-gradient-to-b from-indigo-950/40 to-[#101122] shadow-[0_0_14px_rgba(129,140,248,0.14)]',
      text: 'text-indigo-300',
      badge: 'bg-indigo-500/15 text-indigo-200 border-indigo-400/40',
    };
  }
  if (r === 'rare') {
    return {
      label: 'Rare',
      card: 'border-sky-400/40 bg-gradient-to-b from-sky-950/35 to-[#0c1522] shadow-[0_0_12px_rgba(56,189,248,0.12)]',
      text: 'text-sky-300',
      badge: 'bg-sky-500/15 text-sky-200 border-sky-400/35',
    };
  }
  if (r === 'common') {
    return {
      label: 'Common',
      card: 'border-zinc-500/35 bg-gradient-to-b from-zinc-900/50 to-[#111114] shadow-[0_0_10px_rgba(161,161,170,0.08)]',
      text: 'text-zinc-300',
      badge: 'bg-zinc-500/15 text-zinc-200 border-zinc-400/35',
    };
  }
  if (n.includes('dawn coin')) {
    return {
      label: 'Mythic',
      card: 'border-purple-500/50 bg-gradient-to-b from-purple-950/45 to-[#130e24] shadow-[0_0_18px_rgba(168,85,247,0.16)]',
      text: 'text-purple-400',
      badge: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
    };
  }
  if (r === 'legendary' || (!r && (n.includes('reroll') || n.includes('star')))) {
    return {
      label: 'Legendary',
      card: 'border-amber-500/50 bg-gradient-to-b from-amber-950/35 to-[#140d1d] shadow-[0_0_16px_rgba(245,158,11,0.12)]',
      text: 'text-amber-400',
      badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    };
  }
  return {
    label: 'Mythic',
    card: 'border-purple-500/50 bg-gradient-to-b from-purple-950/45 to-[#130e24] shadow-[0_0_18px_rgba(168,85,247,0.16)]',
    text: 'text-purple-400',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
  };
}
