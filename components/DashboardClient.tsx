'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import KageBackdrop from '@/components/KageBackdrop';
import NextyLogo from '@/components/NextyLogo';
import AvatarStage3D from '@/components/AvatarStage3D';
import unitRarities from '@/lib/unitRarities.json';
import unitPortraits from '@/lib/unitPortraits.json';
import itemIcons from '@/lib/itemIcons.json';
import mapIcons from '@/lib/mapIcons.json';
import {
  ALL_SHARE_CURRENCIES,
  ALL_SHARE_SECTIONS,
  SHARE_CURRENCY_META,
  SHARE_PRESETS,
  SHARE_SECTION_META,
  type ShareCurrencyKey,
  type ShareSectionKey,
  type ShareVisibilityConfig,
} from '@/lib/shareConfig';

const unitRarityMap = unitRarities as Record<string, string>;
const localUnitPortraitMap = unitPortraits as Record<string, string>;
const localItemIconMap = itemIcons as Record<string, string>;
const localMapIconMap = mapIcons as Record<string, string>;
import {
  Activity,
  Bell,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Contrast,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  Heart,
  KeyRound,
  Layers,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Waves,
  X,
} from 'lucide-react';

interface UserInfo {
  id: string;
  name: string;
  avatar?: string;
}

interface DashboardClientProps {
  user: UserInfo;
  readOnly?: boolean;
  shareToken?: string;
  shareLabel?: string;
  initialHours?: number;
  initialShareConfig?: ShareVisibilityConfig;
}

interface BattlePassTier {
  tier: number;
  xp_req: number;
  normal?: string | null;
  premium?: string | null;
  n_claimed?: boolean;
  p_claimed?: boolean;
}

interface BattlePassSeason {
  id: string;
  name: string;
  xp: number;
  has_premium?: boolean;
  normal_claimed?: number;
  premium_claimed?: number;
}

interface BattlePassInfo {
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

interface TowerInfo {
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
}

function formatEventTowerLabel(key: string): string {
  return key
    .replace(/^event_tower_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

interface Account {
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

interface RewardItem {
  name: string;
  amount: number;
  category?: string;
  rarity?: string;
  tier?: string;
  hearts?: number;
  multiplier?: string;
  mods?: string;
}

interface TeamUnit {
  slot: number;
  name: string;
  level?: number | null;
  cost?: number | null;
  trait?: string | null;
}

interface CollectionUnit {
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

interface GroupedCollectionUnit {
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

type InventoryTab =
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

const TRAIT_ALIAS: Record<string, string> = {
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

const TRAIT_DISPLAY_NAME: Record<string, string> = {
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

const CATEGORY_LABEL_TH: Record<string, string> = {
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

type ItemCategoryTab = Exclude<InventoryTab, 'gained' | 'all' | 'units' | 'team'>;

function getItemCategoryBucket(it: RewardItem): ItemCategoryTab {
  const cat = (it.category || '').toLowerCase();
  const n = (it.name || '').toLowerCase();
  if (cat === 'portal' || n.includes('portal')) return 'portals';
  if (cat === 'relic' || n.includes('relic')) return 'relic';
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
  if (cat === 'boost' || cat === 'gift' || cat === 'other') return 'other';
  if (cat === 'material') return 'material';
  return 'material';
}

function getTraitIcon(trait?: string | null): string | null {
  const t = (trait || '').trim().toLowerCase();
  const mapped = TRAIT_ALIAS[t];
  if (mapped) return `/traits/${mapped}.png`;
  return null;
}

function normalizeUnitRarityLabel(raw?: string, name?: string): string {
  const r = (raw || unitRarityMap[(name || '').toLowerCase()] || '').trim().toLowerCase();
  if (r === 'secret') return 'Secret';
  if (r === 'exclusive') return 'Exclusive';
  if (r === 'legendary') return 'Legendary';
  if (r === 'epic') return 'Epic';
  if (r === 'rare') return 'Rare';
  if (r === 'common') return 'Common';
  return 'Mythic';
}

function getUnitCardTheme(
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
  if (r === 'rare' || r === 'common') {
    return {
      frame:
        'p-[2.5px] bg-gradient-to-b from-sky-300 via-sky-500 to-slate-700 shadow-[0_0_10px_rgba(56,189,248,0.2)]',
      innerBg: 'linear-gradient(180deg, #16293d 0%, #0b1622 100%)',
    };
  }
  return {
    frame:
      'p-[2.5px] bg-gradient-to-b from-fuchsia-400 via-purple-600 to-indigo-800 shadow-[0_0_14px_rgba(168,85,247,0.28)]',
    innerBg: 'linear-gradient(180deg, #2d1849 0%, #140b24 100%)',
  };
}

interface RunLog {
  id: string;
  bot_name: string;
  mode: string;
  map_name: string;
  result: 'Win' | 'Lose';
  duration_sec: number;
  rewards: RewardItem[];
  created_at: string;
}

interface Snapshot {
  account_id: string;
  currencies: Record<string, unknown>;
  items: RewardItem[];
  updated_at: string;
}

interface ApiKeyRow {
  id: string;
  label: string;
  api_key: string;
  discord_webhook_url: string | null;
  alert_on_rare: boolean;
  last_used_at: string | null;
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function formatDuration(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h} ชม. ${m} น.`;
  return `${m}m ${s}s`;
}

function timeAgo(iso: string) {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return `${diff} วิ ที่แล้ว`;
  if (diff < 3600) return `${Math.floor(diff / 60)} นาทีที่แล้ว`;
  return `${Math.floor(diff / 3600)} ชม. ที่แล้ว`;
}

const GENERIC_MAP_KEYS = new Set(['story', 'raid', 'raids', 'challenge', 'daily challenge', 'lobby', 'main lobby']);

function getMapThumbnail(mapName?: string | null, mode?: string | null): string {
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
    return localItemIconMap['rare chest (dungeon)'] || localMapIconMap['dungeon'] || '/maps/default.png';
  }
  if (m.includes('chest') || raw.includes('treasure chest')) {
    return (
      localItemIconMap['rare chest (dungeon)'] ||
      localItemIconMap['treasure chest'] ||
      localMapIconMap['dungeon'] ||
      '/maps/default.png'
    );
  }
  if (m.includes('challenge') || raw.includes('challenge')) {
    return localMapIconMap['challenge'] || '/maps/default.png';
  }
  if (m.includes('raid') || raw.includes('raid')) {
    return localMapIconMap['raid'] || '/maps/default.png';
  }
  if (m.includes('story') || m.includes('legend') || m.includes('infinite')) {
    return localMapIconMap['story'] || '/maps/default.png';
  }
  return '/maps/default.png';
}

function isJunkReward(nameOrItem: string | { name: string; category?: string }): boolean {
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
  // Old ResultsUI scrapes mistook equipped Unit EXP cards (category !== 'unit') for item drops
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

function getItemIcon(name: string): string | null {
  const n = name.trim().toLowerCase();
  if (localItemIconMap[n]) return localItemIconMap[n];
  const stripped = n.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (stripped && localItemIconMap[stripped]) return localItemIconMap[stripped];
  if (n.includes('dawn')) return '/icons/dawn_coin.jpg';
  if (n.includes('gem')) return '/icons/gems.png';
  if (n.includes('gold') || n.includes('coin') || n.includes('yen')) return '/icons/gold.png';
  if (n.includes('pearl')) return '/icons/pearls.png';
  if (n.includes('perfect') && n.includes('cube')) return '/icons/perfect_stat_cube.png';
  if (n.includes('cube')) return '/icons/stat_cube.png';
  if (n.includes('remnant')) return '/icons/star_remnant.png';
  if (n.includes('portal') && (n.includes('secret') || n.includes('explosion') || n.includes('demon')))
    return '/icons/portal_secret.png';
  if (n.includes('portal')) return '/icons/portal_mythic.png';
  for (const [k, url] of Object.entries(localItemIconMap)) {
    if (k.length >= 5 && (n.includes(k) || k.includes(n))) return url;
  }
  return null;
}

function getRarityStyle(rarity?: string, name?: string) {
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
  if (r === 'rare' || r === 'common') {
    return {
      label: r === 'common' ? 'Common' : 'Rare',
      card: 'border-sky-400/40 bg-gradient-to-b from-sky-950/35 to-[#0c1522] shadow-[0_0_12px_rgba(56,189,248,0.12)]',
      text: 'text-sky-300',
      badge: 'bg-sky-500/15 text-sky-200 border-sky-400/35',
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

export default function DashboardClient({
  user,
  readOnly = false,
  shareToken,
  shareLabel,
  initialHours = 24,
  initialShareConfig,
}: DashboardClientProps) {
  const [rawTab, setTab] = useState<'profile' | 'overview' | 'history' | 'keys'>('profile');
  const [theme, setTheme] = useState<'kage' | 'mono'>('kage');
  const [hours, setHours] = useState(initialHours);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [logs, setLogs] = useState<RunLog[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [avatarCache, setAvatarCache] = useState<Record<number, string>>({});
  const [unitIconCache, setUnitIconCache] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  // Filters & Modals
  const [rawInventoryTab, setInventoryTab] = useState<InventoryTab>('gained');
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'shiny' | 'trait' | 'equipped'>('ALL');
  const [rarityFilter, setRarityFilter] = useState<
    'ALL' | 'Secret' | 'Exclusive' | 'Mythic' | 'Legendary' | 'Epic' | 'Rare'
  >('ALL');
  const [portalKind, setPortalKind] = useState<string>('ALL');
  const [portalTier, setPortalTier] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [selectedUnitModal, setSelectedUnitModal] = useState<GroupedCollectionUnit | null>(null);
  const [showBpModal, setShowBpModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareSelectedBots, setShareSelectedBots] = useState<string[]>([]);
  const [shareOrderLabel, setShareOrderLabel] = useState('Nexty Shop • Live Farm');
  const [shareHours, setShareHours] = useState(24);
  const [shareSections, setShareSections] = useState<ShareSectionKey[]>(ALL_SHARE_SECTIONS);
  const [shareCurrencies, setShareCurrencies] = useState<ShareCurrencyKey[]>(ALL_SHARE_CURRENCIES);
  const [shareFocusText, setShareFocusText] = useState('');
  const [shareConfig, setShareConfig] = useState<ShareVisibilityConfig | null>(
    initialShareConfig || null
  );
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [lootViewMode, setLootViewMode] = useState<'total' | 'latest'>('total');
  const [lootScope, setLootScope] = useState<'bot' | 'all'>('bot');
  const [botFilter, setBotFilter] = useState('ALL');
  const [resultFilter, setResultFilter] = useState('ALL');

  // Key form state
  const [newLabel, setNewLabel] = useState('MuMu Farm');
  const [newWebhook, setNewWebhook] = useState('');
  const [webhookDrafts, setWebhookDrafts] = useState<Record<string, string>>({});
  const [savingWebhookId, setSavingWebhookId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [scriptBotName, setScriptBotName] = useState('Bot 1');
  const [selectedKeyId, setSelectedKeyId] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);

  // In-web notifications
  type WebAlert = {
    id: string;
    title: string;
    subtitle: string;
    rewards: string;
    isRare: boolean;
    result: 'Win' | 'Lose';
    createdAt: string;
  };
  const [alerts, setAlerts] = useState<WebAlert[]>([]);
  const [toasts, setToasts] = useState<WebAlert[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showAlerts, setShowAlerts] = useState(false);
  const seenLogIdsRef = useRef<Set<string>>(new Set());
  const logsInitializedRef = useRef(false);
  const seenTowerStateRef = useRef<
    Map<string, { inf: number; act: number; ev: Record<string, number>; evCleared: number; actEv: number }>
  >(new Map());
  const towerInitializedRef = useRef(false);

  const vis = useMemo(() => {
    if (!readOnly || !shareConfig) {
      return {
        status: true,
        currencies: true,
        gained: true,
        inventory: true,
        units: true,
        battlepass: true,
        tower: true,
        history: true,
        overview: true,
        curSet: new Set<ShareCurrencyKey>(ALL_SHARE_CURRENCIES),
        focusKeywords: [] as string[],
      };
    }
    const sec = new Set(shareConfig.sections);
    return {
      status: sec.has('status'),
      currencies: sec.has('currencies'),
      gained: sec.has('gained'),
      inventory: sec.has('inventory'),
      units: sec.has('units'),
      battlepass: sec.has('battlepass'),
      tower: sec.has('tower'),
      history: sec.has('history'),
      overview: sec.has('overview'),
      curSet: new Set<ShareCurrencyKey>(shareConfig.currencies),
      focusKeywords: shareConfig.focusKeywords,
    };
  }, [readOnly, shareConfig]);

  const tab = useMemo(() => {
    if (rawTab === 'overview' && !vis.overview) return 'profile';
    if (rawTab === 'history' && !vis.history) return 'profile';
    if (rawTab === 'keys' && readOnly) return 'profile';
    return rawTab;
  }, [rawTab, vis.overview, vis.history, readOnly]);

  const allowedInventoryTabs = useMemo<InventoryTab[]>(() => {
    const out: InventoryTab[] = [];
    if (vis.gained) out.push('gained');
    if (vis.inventory) out.push('all');
    if (vis.units) out.push('units', 'team');
    if (vis.inventory) {
      out.push('portals', 'material', 'star', 'relic', 'key', 'skin', 'xp_food', 'other');
    }
    return out;
  }, [vis.gained, vis.inventory, vis.units]);

  const inventoryTab = useMemo<InventoryTab>(
    () =>
      allowedInventoryTabs.includes(rawInventoryTab)
        ? rawInventoryTab
        : allowedInventoryTabs[0] || 'gained',
    [allowedInventoryTabs, rawInventoryTab]
  );

  const loadDashboard = useCallback(async () => {
    const endpoint = shareToken
      ? `/api/share?token=${encodeURIComponent(shareToken)}&hours=${hours}`
      : `/api/dashboard?hours=${hours}`;
    const res = await fetch(endpoint);
    if (res.ok) {
      const data = await res.json();
      setAccounts(data.accounts || []);
      setLogs(data.run_logs || []);
      setSnapshots(data.snapshots || []);
      if (data.share_config) setShareConfig(data.share_config);
    }
  }, [hours, shareToken]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      await loadDashboard();
    } finally {
      setLoading(false);
    }
  }, [loadDashboard]);

  const fetchKeys = useCallback(async () => {
    if (readOnly) return;
    const res = await fetch('/api/keys');
    if (res.ok) {
      const data = await res.json();
      setKeys(data.keys || []);
    }
  }, [readOnly]);

  useEffect(() => {
    let cancelled = false;
    const runFetch = async () => {
      const endpoint = shareToken
        ? `/api/share?token=${encodeURIComponent(shareToken)}&hours=${hours}`
        : `/api/dashboard?hours=${hours}`;
      const [dashRes, keysRes] = await Promise.all([
        fetch(endpoint),
        readOnly ? Promise.resolve(null) : fetch('/api/keys'),
      ]);
      if (cancelled) return;
      if (dashRes.ok) {
        const data = await dashRes.json();
        setAccounts(data.accounts || []);
        setLogs(data.run_logs || []);
        setSnapshots(data.snapshots || []);
        if (data.share_config) setShareConfig(data.share_config);
      }
      if (keysRes && keysRes.ok) {
        const kData = await keysRes.json();
        setKeys(kData.keys || []);
      }
    };
    void runFetch();
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        void loadDashboard();
      }
    }, 15000);
    const onVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        void loadDashboard();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }
    return () => {
      cancelled = true;
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [hours, loadDashboard, readOnly, shareToken]);

  // Theme persistence (Kage Crimson <-> Noir White/Black)
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('nexty_theme');
      if (saved === 'mono') {
        const id = requestAnimationFrame(() => setTheme('mono'));
        return () => cancelAnimationFrame(id);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'kage' ? 'mono' : 'kage';
      try {
        localStorage.setItem('nexty_theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Detect new run_logs on auto-refresh and fire in-web alerts + toasts
  useEffect(() => {
    if (!logsInitializedRef.current) {
      if (logs.length > 0) {
        logs.forEach((l) => seenLogIdsRef.current.add(l.id));
        logsInitializedRef.current = true;
      }
      return;
    }

    const freshLogs = logs.filter((l) => !seenLogIdsRef.current.has(l.id));
    if (freshLogs.length === 0) return;

    freshLogs.forEach((l) => seenLogIdsRef.current.add(l.id));
    const newAlerts: WebAlert[] = freshLogs.map((l) => {
      const cleanRewards = (l.rewards || []).filter((r) => !isJunkReward(r));
      const isChest = (l.mode || '').toLowerCase().includes('chest');
      const isRare =
        (isChest && (l.map_name || '').toLowerCase().includes('rare')) ||
        cleanRewards.some((r) => {
          const rr = (r.rarity || '').toLowerCase();
          const rn = r.name.toLowerCase();
          return (
            ['secret', 'mythic', 'legendary'].includes(rr) ||
            rn.includes('portal') ||
            rn.includes('remnant') ||
            rn.includes('reroll') ||
            rn.includes('cube') ||
            rn.includes('curse') ||
            rn.includes('relic') ||
            rn.includes('dawn')
          );
        });
      const shownRewards = cleanRewards.slice(0, 6);
      const extraCount = cleanRewards.length - shownRewards.length;
      const rewardSummary =
        shownRewards.length > 0
          ? shownRewards
              .map((r) => `${r.name} x${r.amount.toLocaleString()}`)
              .join(' • ') + (extraCount > 0 ? ` (+อีก ${extraCount} อย่าง)` : '')
          : isChest
          ? 'เปิดกล่องแล้ว (รอซิงค์รายการของ)'
          : 'ไม่มีของดรอปเพิ่ม';
      return {
        id: l.id,
        title: isChest
          ? `📦 ${l.bot_name} • เปิดกล่อง Dungeon`
          : `${l.bot_name} • ${l.mode} (${l.result})`,
        subtitle: isChest ? l.map_name : `${l.map_name} • ${formatDuration(l.duration_sec)}`,
        rewards: rewardSummary,
        isRare,
        result: l.result,
        createdAt: l.created_at,
      };
    });

    setAlerts((prev) => [...newAlerts, ...prev].slice(0, 15));
    setUnreadCount((c) => c + newAlerts.length);
    setToasts((prev) => [...newAlerts, ...prev].slice(0, 3));

    const timer = setTimeout(() => {
      const ids = new Set(newAlerts.map((a) => a.id));
      setToasts((prev) => prev.filter((t) => !ids.has(t.id)));
    }, 7000);
    return () => clearTimeout(timer);
  }, [logs]);

  // Detect Infinity Mansion / Event Tower climb on auto-refresh and fire in-web alerts + toasts
  useEffect(() => {
    if (accounts.length === 0) return;
    const snapByAcc = new Map<string, Record<string, unknown>>();
    for (const s of snapshots) {
      if (s.currencies && typeof s.currencies === 'object') {
        snapByAcc.set(s.account_id, s.currencies as Record<string, unknown>);
      }
    }

    if (!towerInitializedRef.current) {
      for (const acc of accounts) {
        const tw = snapByAcc.get(acc.id)?._tower as TowerInfo | undefined;
        if (tw) {
          seenTowerStateRef.current.set(acc.id, {
            inf: Number(tw.infinite_room || 0),
            act: Number(tw.active_room || 0),
            ev: { ...(tw.event_floors || {}) },
            evCleared: Number(tw.event_cleared || 0),
            actEv: Number(tw.active_event_floor || 0),
          });
        }
      }
      if (snapshots.length > 0) towerInitializedRef.current = true;
      return;
    }

    const towerAlerts: WebAlert[] = [];
    for (const acc of accounts) {
      const tw = snapByAcc.get(acc.id)?._tower as TowerInfo | undefined;
      if (!tw) continue;
      const curInf = Number(tw.infinite_room || 0);
      const curAct = Number(tw.active_room || 0);
      const curEv = tw.event_floors || {};
      const curEvCleared = Number(tw.event_cleared || 0);
      const curActEv = Number(tw.active_event_floor || 0);
      const prev = seenTowerStateRef.current.get(acc.id);

      if (prev) {
        const msgParts: string[] = [];
        if (prev.inf > 0 && curInf > prev.inf) {
          msgParts.push(`Infinity Mansion: Room ${prev.inf} ➔ Room ${curInf}`);
        }
        if (curAct > 0 && curAct !== prev.act) {
          msgParts.push(`กำลังไต่ Room ${curAct}`);
        }
        let reportedEvCleared = false;
        for (const [k, fl] of Object.entries(curEv)) {
          const prevFl = Number(prev.ev[k] || 0);
          if (prevFl > 0 && fl > prevFl) {
            msgParts.push(`${tw.event_name || formatEventTowerLabel(k)}: Floor ${prevFl} ➔ Floor ${fl}`);
            reportedEvCleared = true;
          }
        }
        if (!reportedEvCleared && prev.evCleared > 0 && curEvCleared > prev.evCleared) {
          msgParts.push(
            `${tw.event_name || 'Event Tower'}: Floor ${prev.evCleared} ➔ Floor ${curEvCleared}`
          );
        }
        if (curActEv > 0 && curActEv !== prev.actEv) {
          msgParts.push(`กำลังลง ${tw.event_name || 'Event Tower'} Floor ${curActEv}`);
        }

        if (msgParts.length > 0) {
          const rankDesc = [
            tw.season,
            tw.rank_title,
            tw.rank_pct,
            tw.event_rank ? `${tw.event_name || 'Event'} ${tw.event_rank}` : null,
          ]
            .filter(Boolean)
            .join(' • ');
          towerAlerts.push({
            id: `tower-${acc.id}-${Date.now()}-${curInf}-${curAct}-${curEvCleared}-${curActEv}`,
            title: `🏰 ${acc.bot_name} • หอคอยอัปเดต`,
            subtitle: rankDesc || 'Tower Tracker',
            rewards: msgParts.join(' • '),
            isRare: true,
            result: 'Win',
            createdAt: new Date().toISOString(),
          });
        }
      }

      seenTowerStateRef.current.set(acc.id, {
        inf: curInf,
        act: curAct,
        ev: { ...curEv },
        evCleared: curEvCleared,
        actEv: curActEv,
      });
    }

    if (towerAlerts.length > 0) {
      const ids = new Set(towerAlerts.map((a) => a.id));
      const rafId = requestAnimationFrame(() => {
        setAlerts((prev) => [...towerAlerts, ...prev].slice(0, 15));
        setUnreadCount((c) => c + towerAlerts.length);
        setToasts((prev) => [...towerAlerts, ...prev].slice(0, 3));
      });
      const timer = setTimeout(() => {
        setToasts((prev) => prev.filter((t) => !ids.has(t.id)));
      }, 7000);
      return () => {
        cancelAnimationFrame(rafId);
        clearTimeout(timer);
      };
    }
  }, [accounts, snapshots]);

  // Keep selectedIdx valid
  const activeAccount = accounts[selectedIdx] || accounts[0] || null;

  // Fetch Roblox Avatar PNG for active account
  useEffect(() => {
    const uid = activeAccount?.roblox_user_id;
    if (!uid || avatarCache[uid]) return;
    fetch(`/api/avatar?userId=${uid}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.imageUrl) {
          setAvatarCache((prev) => ({ ...prev, [uid]: d.imageUrl }));
        }
      })
      .catch(() => {});
  }, [activeAccount?.roblox_user_id, avatarCache]);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.reload();
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setKeyError(null);
    const res = await fetch('/api/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: newLabel, discord_webhook_url: newWebhook || null }),
    });
    if (res.ok) {
      setNewWebhook('');
      fetchKeys();
    } else {
      const data = await res.json().catch(() => ({}));
      setKeyError(data.error || `Failed (${res.status})`);
    }
  };

  const handleDeleteKey = async (id: string) => {
    await fetch(`/api/keys?id=${id}`, { method: 'DELETE' });
    fetchKeys();
  };

  const handleSaveWebhook = async (id: string, currentVal: string) => {
    setSavingWebhookId(id);
    setKeyError(null);
    const res = await fetch('/api/keys', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, discord_webhook_url: currentVal.trim() || null }),
    });
    setSavingWebhookId(null);
    if (res.ok) {
      fetchKeys();
    } else {
      const data = await res.json().catch(() => ({}));
      setKeyError(data.error || `Failed (${res.status})`);
    }
  };

  const handleClearLogs = async () => {
    if (readOnly) return;
    if (!confirm('ลบประวัติ Run Logs ทั้งหมดใช่ไหมครับ?')) return;
    const res = await fetch('/api/dashboard?action=clear_logs', { method: 'DELETE' });
    if (res.ok) fetchDashboard();
  };

  const handleGenerateShareLink = async () => {
    if (readOnly) return;
    setShareBusy(true);
    setShareError(null);
    try {
      const focusKeywords = shareFocusText
        .split(/[,|\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botNames: shareSelectedBots,
          label: shareOrderLabel,
          hours: shareHours,
          sections: shareSections,
          currencies: shareSections.includes('currencies') ? shareCurrencies : [],
          focusKeywords,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.path) {
        setShareError(data?.error || `สร้างลิงก์ไม่สำเร็จ (${res.status})`);
      } else {
        const url = `${originUrl}${data.path}`;
        setGeneratedShareUrl(url);
        navigator.clipboard?.writeText(url).catch(() => {});
        setCopiedId('share-link-url');
        setTimeout(() => setCopiedId(null), 2000);
      }
    } finally {
      setShareBusy(false);
    }
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const snapshotMap = useMemo(() => {
    const map = new Map<string, Snapshot>();
    snapshots.forEach((s) => map.set(s.account_id, s));
    return map;
  }, [snapshots]);

  const activeSnap = activeAccount ? snapshotMap.get(activeAccount.id) : undefined;
  const activeCurrencies = useMemo(() => activeSnap?.currencies || {}, [activeSnap]);
  const rawLevel = Number(activeCurrencies['_level']) || 0;
  const rawXp = Number(activeCurrencies['_xp']) || 0;
  const rawMaxXp = Number(activeCurrencies['_max_xp']) || 0;
  const isPlaceholderLvl = rawLevel >= 999 || rawMaxXp === 999999;
  const level = isPlaceholderLvl ? 0 : rawLevel;
  const xp = isPlaceholderLvl ? 0 : rawXp;
  const maxXp = isPlaceholderLvl ? 0 : rawMaxXp;
  const xpPct =
    level > 0 && maxXp > 0
      ? Math.min(100, Math.round((xp / maxXp) * 1000) / 10)
      : level > 0
      ? 100
      : 0;

  const activeTraitRerolls = Number(activeCurrencies['Trait Reroll'] || 0);
  const activeTotalRerolls = Number(activeCurrencies['_total_trait_rerolls'] || 0);
  const activeStarRemLimited = Number(activeCurrencies['_star_remnant_limited'] || 0);
  const activeStarRemRegular = Number(activeCurrencies['_star_remnant_regular'] || 0);
  const activeStarRemnants =
    Number(activeCurrencies['Star Remnant'] || 0) ||
    activeStarRemLimited + activeStarRemRegular;
  const activeBattlePass = (activeCurrencies['_battlepass'] as BattlePassInfo | undefined) || null;
  const activeTower = (activeCurrencies['_tower'] as TowerInfo | undefined) || null;

  const multiBotTotals = useMemo(() => {
    let gems = 0;
    let gold = 0;
    let pearls = 0;
    let dawnCoins = 0;
    let traitRerolls = 0;
    let starRemnants = 0;
    let totalUnits = 0;
    for (const acc of accounts) {
      const c = snapshotMap.get(acc.id)?.currencies || {};
      gems += Number(c['Gems'] || 0);
      gold += Number(c['Gold'] || 0);
      pearls += Number(c['Summer Pearls'] || 0);
      dawnCoins += Number(c['Dawn Coins'] || 0);
      traitRerolls += Number(c['Trait Reroll'] || 0);
      starRemnants +=
        Number(c['Star Remnant'] || 0) ||
        Number(c['_star_remnant_limited'] || 0) + Number(c['_star_remnant_regular'] || 0);
      const unitsArr = Array.isArray(c['_units']) ? (c['_units'] as CollectionUnit[]) : [];
      totalUnits += unitsArr.reduce((s, u) => s + (Number(u.amount) || 1), 0);
    }
    return { gems, gold, pearls, dawnCoins, traitRerolls, starRemnants, totalUnits };
  }, [accounts, snapshotMap]);

  const activeTeam: TeamUnit[] = useMemo(
    () =>
      Array.isArray(activeCurrencies['_team']) ? (activeCurrencies['_team'] as TeamUnit[]) : [],
    [activeCurrencies]
  );

  const activeCollectionUnits: CollectionUnit[] = useMemo(
    () =>
      Array.isArray(activeCurrencies['_units'])
        ? (activeCurrencies['_units'] as CollectionUnit[])
        : [],
    [activeCurrencies]
  );

  const getUnitPortrait = useCallback(
    (name: string) => {
      const low = name.trim().toLowerCase();
      if (localUnitPortraitMap[low]) return localUnitPortraitMap[low];
      const baseName = low.replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (baseName && localUnitPortraitMap[baseName]) return localUnitPortraitMap[baseName];
      return unitIconCache[name] || '';
    },
    [unitIconCache]
  );

  const getRewardIcon = useCallback(
    (item: RewardItem) => {
      if ((item.category || '').toLowerCase() === 'unit') {
        const up = getUnitPortrait(item.name);
        if (up) return up;
      }
      return getItemIcon(item.name) || getUnitPortrait(item.name) || null;
    },
    [getUnitPortrait]
  );

  const unitStats = useMemo(() => {
    let total = 0;
    let shiny = 0;
    let withTrait = 0;
    const uniqueNames = new Set<string>();
    for (const u of activeCollectionUnits) {
      const amt = Number(u.amount) || 1;
      total += amt;
      uniqueNames.add(u.name.toLowerCase());
      if (u.shiny) shiny += amt;
      if (u.trait) withTrait += amt;
    }
    return { total, unique: uniqueNames.size, shiny, withTrait };
  }, [activeCollectionUnits]);

  const groupedUnits: GroupedCollectionUnit[] = useMemo(() => {
    const map = new Map<string, GroupedCollectionUnit>();
    for (const u of activeCollectionUnits) {
      if (unitFilter === 'shiny' && !u.shiny) continue;
      if (unitFilter === 'trait' && !u.trait) continue;
      if (unitFilter === 'equipped' && !u.equipped) continue;

      const normRarity = normalizeUnitRarityLabel(u.rarity, u.name);
      if (rarityFilter !== 'ALL' && normRarity !== rarityFilter) continue;

      if (search.trim()) {
        const q = search.toLowerCase();
        const tDisp = (u.trait_name || (u.trait ? TRAIT_DISPLAY_NAME[u.trait] || u.trait : '')).toLowerCase();
        if (!u.name.toLowerCase().includes(q) && !tDisp.includes(q)) continue;
      }

      const key = u.name.toLowerCase();
      const amt = Number(u.amount) || 1;
      const lvl = typeof u.level === 'number' && u.level > 0 ? u.level : null;
      const xpVal = Number(u.max_xp) || 0;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          name: u.name,
          rarity: normRarity,
          totalAmount: amt,
          shinyAmount: u.shiny ? amt : 0,
          equippedCount: u.equipped ? amt : 0,
          bestLevel: lvl,
          maxXp: xpVal,
          primaryTrait: u.trait || null,
          primaryTraitName:
            u.trait_name || (u.trait ? TRAIT_DISPLAY_NAME[u.trait] || u.trait : null),
          variants: [u],
        });
      } else {
        existing.totalAmount += amt;
        if (u.shiny) existing.shinyAmount += amt;
        if (u.equipped) existing.equippedCount += amt;
        if (lvl && (!existing.bestLevel || lvl > existing.bestLevel)) existing.bestLevel = lvl;
        if (xpVal > existing.maxXp) existing.maxXp = xpVal;
        if (!existing.primaryTrait && u.trait) {
          existing.primaryTrait = u.trait;
          existing.primaryTraitName =
            u.trait_name || TRAIT_DISPLAY_NAME[u.trait] || u.trait;
        }
        existing.variants.push(u);
      }
    }

    const rank: Record<string, number> = {
      Secret: 1,
      Exclusive: 2,
      Mythic: 3,
      Legendary: 4,
      Epic: 5,
      Rare: 6,
      Common: 7,
    };
    return Array.from(map.values()).sort((a, b) => {
      if ((a.equippedCount > 0) !== (b.equippedCount > 0)) return a.equippedCount > 0 ? -1 : 1;
      const ra = rank[a.rarity] ?? 9;
      const rb = rank[b.rarity] ?? 9;
      if (ra !== rb) return ra - rb;
      if ((a.shinyAmount > 0) !== (b.shinyAmount > 0)) return a.shinyAmount > 0 ? -1 : 1;
      if (a.maxXp !== b.maxXp) return b.maxXp - a.maxXp;
      return a.name.localeCompare(b.name);
    });
  }, [activeCollectionUnits, unitFilter, rarityFilter, search]);

  // Fetch unit portraits dynamically only for units missing from bundled localPortraits
  useEffect(() => {
    const namesToCheck = [
      ...activeTeam.map((u) => u.name),
      ...(inventoryTab === 'units' ? groupedUnits.slice(0, 60).map((u) => u.name) : []),
    ];
    const missing = Array.from(
      new Set(
        namesToCheck.filter(
          (n) => n && !localUnitPortraitMap[n.toLowerCase()] && unitIconCache[n] === undefined
        )
      )
    ).slice(0, 12);
    if (missing.length === 0) return;
    let cancelled = false;
    fetch(`/api/unit-icons?names=${encodeURIComponent(missing.join('|'))}`)
      .then((r) => r.json())
      .then((d: { icons?: Record<string, string> }) => {
        if (cancelled) return;
        const fetched = d?.icons || {};
        setUnitIconCache((prev) => {
          const next = { ...prev };
          for (const m of missing) {
            next[m] = fetched[m] || '';
          }
          return next;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTeam, groupedUnits, inventoryTab, unitIconCache]);

  const allBotItems = useMemo(() => activeSnap?.items || [], [activeSnap]);

  const categoryCounts = useMemo(() => {
    const counts: Record<ItemCategoryTab, number> = {
      portals: 0,
      relic: 0,
      key: 0,
      skin: 0,
      star: 0,
      xp_food: 0,
      material: 0,
      other: 0,
    };
    for (const it of allBotItems) {
      counts[getItemCategoryBucket(it)] += 1;
    }
    return counts;
  }, [allBotItems]);

  // Filtered inventory items for active bot
  const activeItems = (
    inventoryTab === 'all'
      ? allBotItems
      : inventoryTab === 'gained' || inventoryTab === 'units' || inventoryTab === 'team'
      ? []
      : allBotItems.filter((it) => getItemCategoryBucket(it) === inventoryTab)
  ).filter((it) => {
    const style = getRarityStyle(it.rarity, it.name);
    if (rarityFilter !== 'ALL' && style.label !== rarityFilter) return false;
    if (inventoryTab === 'portals') {
      if (portalKind !== 'ALL' && !it.name.toLowerCase().includes(portalKind.toLowerCase())) {
        return false;
      }
      if (portalTier !== 'ALL') {
        const t = it.tier || (it.name.match(/T(\d+)/i)?.[0]?.toUpperCase() ?? '');
        if (t !== portalTier) return false;
      }
    }
    if (search.trim() && !it.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  // Filtered logs
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (botFilter !== 'ALL' && log.bot_name !== botFilter) return false;
      if (resultFilter !== 'ALL' && log.result !== resultFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const inMap = log.map_name.toLowerCase().includes(q) || log.mode.toLowerCase().includes(q);
        const inRewards = (log.rewards || []).some((r) => r.name.toLowerCase().includes(q));
        return inMap || inRewards;
      }
      return true;
    });
  }, [logs, botFilter, resultFilter, search]);

  // Analytics (overall + per-bot + per-run averages; exclude 0s chest-opening events from run/winrate counts)
  const analytics = useMemo(() => {
    const matchLogs = logs.filter((l) => !(l.mode || '').toLowerCase().includes('chest'));
    const totalRuns = matchLogs.length;
    const wins = matchLogs.filter((l) => l.result === 'Win').length;
    const winrate = totalRuns > 0 ? Math.round((wins / totalRuns) * 100) : 0;
    const totalSec = matchLogs.reduce((acc, l) => acc + (l.duration_sec || 0), 0);
    const avgSec = totalRuns > 0 ? Math.round(totalSec / totalRuns) : 0;

    const lootTotals: Record<string, { amount: number; category?: string; rarity?: string }> = {};
    for (const log of logs) {
      for (const r of log.rewards || []) {
        if (isJunkReward(r)) continue;
        const prev = lootTotals[r.name];
        const amt = Number(r.amount) || 0;
        if (!prev) {
          lootTotals[r.name] = { amount: amt, category: r.category, rarity: r.rarity };
        } else {
          prev.amount += amt;
        }
      }
    }

    const activeHours = totalSec > 0 ? Math.max(1 / 60, totalSec / 3600) : Math.max(1 / 60, hours);
    const gemsTotal = lootTotals['Gems']?.amount || 0;
    const pearlsTotal = lootTotals['Summer Pearls']?.amount || 0;
    const gemsPerHr = Math.round(gemsTotal / activeHours);
    const pearlsPerHr = Math.round(pearlsTotal / activeHours);
    const gemsPerRun = totalRuns > 0 ? Math.round((gemsTotal / totalRuns) * 10) / 10 : 0;
    const pearlsPerRun = totalRuns > 0 ? Math.round((pearlsTotal / totalRuns) * 10) / 10 : 0;
    const onlineCount = accounts.filter((a) => a.live_status !== 'offline').length;

    return {
      totalRuns,
      winrate,
      totalSec,
      avgSec,
      lootTotals,
      gemsPerHr,
      pearlsPerHr,
      gemsPerRun,
      pearlsPerRun,
      onlineCount,
    };
  }, [logs, accounts, hours]);

  const activeBotRunStats = useMemo(() => {
    const botName = activeAccount?.bot_name;
    const scoped =
      lootScope === 'bot' && botName ? logs.filter((l) => l.bot_name === botName) : logs;
    const latestRun = scoped[0] || null;
    const matchCount = scoped.filter(
      (l) => !(l.mode || '').toLowerCase().includes('chest')
    ).length;
    const runCount = matchCount > 0 ? matchCount : scoped.length;
    const mapTotals: Record<
      string,
      { name: string; amount: number; runsWithDrop: number; category?: string; rarity?: string }
    > = {};

    const sourceLogs = lootViewMode === 'latest' ? (latestRun ? [latestRun] : []) : scoped;
    const denominator = lootViewMode === 'latest' ? (latestRun ? 1 : 0) : runCount;

    for (const log of sourceLogs) {
      const seenThisRun = new Set<string>();
      for (const r of log.rewards || []) {
        if (isJunkReward(r)) continue;
        const amt = Number(r.amount) || 0;
        if (amt <= 0) continue;
        const key = r.name.toLowerCase();
        if (!mapTotals[key]) {
          mapTotals[key] = {
            name: r.name,
            amount: 0,
            runsWithDrop: 0,
            category: r.category,
            rarity: r.rarity,
          };
        }
        mapTotals[key].amount += amt;
        if (!seenThisRun.has(key)) {
          seenThisRun.add(key);
          mapTotals[key].runsWithDrop += 1;
        }
      }
    }

    const sortedLoot = Object.values(mapTotals)
      .filter((item) => {
        const st = getRarityStyle(item.rarity, item.name);
        if (rarityFilter !== 'ALL' && st.label !== rarityFilter) return false;
        if (search.trim() && !item.name.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => b.amount - a.amount);

    return { latestRun, runCount, denominator, sortedLoot };
  }, [logs, activeAccount?.bot_name, lootScope, lootViewMode, rarityFilter, search]);

  const filteredLootSummary = useMemo(() => {
    const runCount = filteredLogs.length;
    const map: Record<
      string,
      { name: string; amount: number; runsWithDrop: number; category?: string; rarity?: string }
    > = {};
    for (const log of filteredLogs) {
      const seen = new Set<string>();
      for (const r of log.rewards || []) {
        if (isJunkReward(r)) continue;
        const amt = Number(r.amount) || 0;
        if (amt <= 0) continue;
        const key = r.name.toLowerCase();
        if (!map[key]) {
          map[key] = {
            name: r.name,
            amount: 0,
            runsWithDrop: 0,
            category: r.category,
            rarity: r.rarity,
          };
        }
        map[key].amount += amt;
        if (!seen.has(key)) {
          seen.add(key);
          map[key].runsWithDrop += 1;
        }
      }
    }
    return { runCount, items: Object.values(map).sort((a, b) => b.amount - a.amount) };
  }, [filteredLogs]);

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://aad-hazel.vercel.app';

  const isKage = true;

  return (
    <div
      className={`kage-mono-shell text-zinc-100 relative overflow-x-hidden flex flex-col transition-colors duration-300 ${
        theme === 'mono' ? 'bg-[#060607]' : 'bg-[#070506]'
      } ${
        tab === 'profile' ? 'min-h-screen lg:h-screen lg:overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* Kage / Noir Three.js + Blurred Artwork Backdrop */}
      <KageBackdrop theme={theme} />

      {/* Top Navbar */}
      <header className="sticky top-0 z-20 shrink-0 border-b border-red-500/25 bg-[#0c0709]/85 backdrop-blur-xl">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <NextyLogo size="sm" />

          <div className="flex items-center gap-2 sm:gap-3">
            <nav className="aa-seg" aria-label="เมนูหลัก">
              <button
                onClick={() => setTab('profile')}
                aria-current={tab === 'profile' ? 'page' : undefined}
              >
                โปรไฟล์ &amp; คลัง
              </button>
              {vis.overview && (
                <button
                  onClick={() => setTab('overview')}
                  aria-current={tab === 'overview' ? 'page' : undefined}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>ภาพรวม ({accounts.length})</span>
                </button>
              )}
              {vis.history && (
                <button
                  onClick={() => setTab('history')}
                  aria-current={tab === 'history' ? 'page' : undefined}
                >
                  ประวัติดรอป
                </button>
              )}
              {!readOnly && (
                <button
                  onClick={() => setTab('keys')}
                  aria-current={tab === 'keys' ? 'page' : undefined}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">API Keys</span>
                </button>
              )}
            </nav>

            {!readOnly && accounts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setGeneratedShareUrl(null);
                  setShareError(null);
                  setShowShareModal(true);
                }}
                title="สร้างลิงก์แชร์แบบดูอย่างเดียวให้ลูกค้า"
                className="aa-btn !px-3"
              >
                <Share2 className="w-3.5 h-3.5 text-emerald-300" />
                <span className="hidden sm:inline text-xs">แชร์ลิงก์</span>
              </button>
            )}

            {readOnly && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 border border-emerald-400/35 text-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {shareLabel || 'Live View'}
                {vis.focusKeywords.length > 0 && (
                  <span className="text-[10px] text-amber-200/90 border-l border-emerald-400/30 pl-1.5">
                    เฉพาะ: {vis.focusKeywords.join(', ')}
                  </span>
                )}
              </span>
            )}

            <div className="relative">
              <button
                onClick={() => {
                  setShowAlerts((v) => !v);
                  setUnreadCount(0);
                }}
                title="แจ้งเตือนในเว็บ"
                className="aa-btn aa-btn--icon relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center shadow-[0_0_8px_rgba(239,68,68,0.8)]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showAlerts && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-red-500/30 bg-[#12070a]/95 backdrop-blur-xl shadow-2xl p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-white/10">
                    <span className="text-xs font-bold text-red-200">แจ้งเตือนในเว็บล่าสุด</span>
                    {alerts.length > 0 && (
                      <button
                        onClick={() => setAlerts([])}
                        className="text-[11px] text-zinc-400 hover:text-red-300 cursor-pointer"
                      >
                        ล้างทั้งหมด
                      </button>
                    )}
                  </div>
                  {alerts.length === 0 ? (
                    <div className="py-5 text-center text-xs text-zinc-400">
                      ยังไม่มีแจ้งเตือนใหม่ (ระบบเช็กอัตโนมัติทุก 15 วิ)
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                      {alerts.map((a) => (
                        <div
                          key={a.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            a.isRare
                              ? 'border-amber-500/45 bg-amber-950/25'
                              : 'border-red-500/20 bg-black/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white truncate">{a.title}</span>
                            <span className="text-[10px] text-zinc-400 shrink-0">
                              {timeAgo(a.createdAt)}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate mt-0.5">{a.subtitle}</div>
                          <div className="text-[11px] text-emerald-300 break-words whitespace-normal mt-1">
                            {a.rewards}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={toggleTheme}
              title={theme === 'mono' ? 'สลับกลับธีม Kage แดง-ดำ' : 'สลับเป็นธีมขาวดำ'}
              className="aa-btn !px-3"
              aria-pressed={theme === 'mono'}
            >
              <Contrast className="w-4 h-4" />
              <span className="hidden sm:inline text-xs">
                {theme === 'mono' ? 'ขาวดำ' : 'Kage'}
              </span>
            </button>

            <button
              onClick={fetchDashboard}
              title="Refresh"
              className="aa-btn aa-btn--icon"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <div className="flex items-center gap-2 pl-2 border-l border-red-500/20">
              {user.avatar && (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-7 h-7 rounded-full border border-red-400/50"
                />
              )}
              <span className="text-xs font-medium hidden md:inline text-red-100">
                {user.name}
              </span>
              {!readOnly && (
                <button
                  onClick={handleSignOut}
                  title="Sign out"
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-red-500/20 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main
        className={`relative z-10 w-full max-w-[1520px] mx-auto px-4 sm:px-8 py-5 ${
          tab === 'profile' ? 'lg:flex-1 lg:min-h-0 lg:overflow-hidden flex flex-col' : 'space-y-6'
        }`}
      >
        {tab === 'profile' && (
          <>
            {accounts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-red-500/30 bg-[#13080b]/60 p-10 text-center space-y-3">
                <Bot className="w-10 h-10 text-red-400 mx-auto" />
                <h2 className="text-base font-semibold">ยังไม่มีบอทเชื่อมต่อเข้ามา</h2>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  ไปที่แท็บ <strong>API Keys</strong> เพื่อคัดลอกโค้ด 6 บรรทัดไปรันใน MuMu แล้วการ์ดโปรไฟล์ตัวละครจะเด้งขึ้นมาอัตโนมัติครับ
                </p>
              </div>
            ) : (
              <div
                key={activeAccount.id}
                className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:flex-1 lg:min-h-0 items-stretch animate-fade-slide"
              >
                {/* LEFT COLUMN: Locked Profile Card */}
                <section
                  className={`${
                    !vis.status && !vis.units && allowedInventoryTabs.length === 0 && !vis.history
                      ? 'lg:col-span-12 max-w-2xl w-full mx-auto'
                      : 'lg:col-span-4'
                  } rounded-2xl border p-5 relative overflow-y-auto kage-scroll transition-all duration-300 ${
                    isKage
                      ? 'border-red-500/35 bg-gradient-to-b from-[#1a0b0f]/92 via-[#11080a]/92 to-[#0b0607]/95 shadow-[0_0_40px_rgba(220,38,38,0.16)]'
                      : 'border-purple-500/35 bg-gradient-to-b from-[#171130]/95 via-[#110c24]/95 to-[#0d091c]/95 shadow-[0_0_40px_rgba(139,92,246,0.15)]'
                  }`}
                >
                  {/* Header */}
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="text-sm font-bold tracking-wider uppercase text-white flex items-center gap-2">
                        {isKage ? (
                          <Flame className="w-4 h-4 text-red-400" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-red-400" />
                        )}
                        {activeAccount.bot_name}
                      </div>
                      <div
                        className={`text-[11px] ${
                          isKage ? 'text-red-300/60' : 'text-red-300/60'
                        }`}
                      >
                        {activeAccount.roblox_username || 'Roblox Player'}
                      </div>
                    </div>

                    {vis.status && (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-medium ${
                          activeAccount.live_status === 'farming'
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : activeAccount.live_status === 'lobby'
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                            : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            activeAccount.live_status === 'farming'
                              ? 'bg-emerald-400 animate-pulse'
                              : activeAccount.live_status === 'lobby'
                              ? 'bg-amber-400'
                              : 'bg-rose-500'
                          }`}
                        />
                        {activeAccount.live_status === 'farming'
                          ? 'ออนไลน์'
                          : activeAccount.live_status === 'lobby'
                          ? 'Lobby'
                          : 'ไม่เชื่อมต่อ'}
                      </span>
                    )}
                  </div>

                  {/* Real Three.js 3D Avatar Stage & Layered Podium */}
                  <AvatarStage3D
                    robloxUserId={activeAccount.roblox_user_id}
                    fallbackAvatarUrl={
                      activeAccount.roblox_user_id
                        ? avatarCache[activeAccount.roblox_user_id]
                        : null
                    }
                    alt={activeAccount.roblox_username || activeAccount.bot_name}
                    theme={theme}
                  />

                  {/* Bot Switcher + Level Badge */}
                  <div className="flex items-center justify-center gap-3 my-3">
                    <button
                      onClick={() =>
                        setSelectedIdx((i) => (i - 1 + accounts.length) % accounts.length)
                      }
                      disabled={accounts.length <= 1}
                      className="aa-btn aa-btn--icon"
                      aria-label="บอทก่อนหน้า"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="aa-btn aa-btn--level">
                      {vis.currencies && vis.curSet.has('level') && level > 0
                        ? `LV. ${level}`
                        : activeAccount.bot_name}
                    </div>

                    <button
                      onClick={() => setSelectedIdx((i) => (i + 1) % accounts.length)}
                      disabled={accounts.length <= 1}
                      className="aa-btn aa-btn--icon"
                      aria-label="บอทถัดไป"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* XP Progress Bar */}
                  {vis.currencies && vis.curSet.has('level') && (
                    <div className="space-y-1.5 mb-5">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-zinc-400">XP Progress</span>
                        <span
                          className={`font-semibold ${isKage ? 'text-red-300' : 'text-red-300'}`}
                        >
                          {level > 0
                            ? `${xpPct}%`
                            : vis.status
                            ? activeAccount.current_wave || 'Ready'
                            : 'Ready'}
                        </span>
                      </div>
                      <div
                        className={`h-2 rounded-full border overflow-hidden ${
                          isKage
                            ? 'bg-[#0c0608] border-red-500/25'
                            : 'bg-[#090506] border-red-500/25'
                        }`}
                      >
                        <div
                          className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${
                            theme === 'mono'
                              ? 'from-zinc-400 via-zinc-100 to-white'
                              : 'from-red-600 via-rose-500 to-amber-400'
                          }`}
                          style={{ width: `${level > 0 ? xpPct : 100}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-zinc-400 flex justify-between">
                        {vis.status ? (
                          <span>
                            {activeAccount.current_mode || 'Lobby'}{' '}
                            {activeAccount.current_map ? `• ${activeAccount.current_map}` : ''}
                          </span>
                        ) : (
                          <span>Level Progress</span>
                        )}
                        {maxXp > 0 && (
                          <span>
                            {xp.toLocaleString()} / {maxXp.toLocaleString()} XP
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Currency & Stats Grid */}
                  <div className="grid grid-cols-2 gap-2.5 mb-3">
                    {vis.currencies && vis.curSet.has('gems') && (
                      <div className="rounded-xl border border-red-500/25 bg-[#12070a]/90 p-3 flex items-center gap-2.5">
                        <img src="/icons/gems.png" alt="Gems" className="w-8 h-8 object-contain shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] text-zinc-400">เพชร (Gems)</div>
                          <div className="text-sm font-bold text-white truncate">
                            {formatCompact(Number(activeCurrencies['Gems'] || 0))}
                          </div>
                        </div>
                      </div>
                    )}

                    {vis.currencies && vis.curSet.has('pearls') && (
                      <div className="rounded-xl border border-red-500/25 bg-[#12070a]/90 p-3 flex items-center gap-2.5">
                        <img
                          src="/icons/pearls.png"
                          alt="Summer Pearls"
                          className="w-8 h-8 object-contain shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] text-zinc-400">SummerPearls</div>
                          <div className="text-sm font-bold text-pink-200 truncate">
                            {formatCompact(Number(activeCurrencies['Summer Pearls'] || 0))}
                          </div>
                        </div>
                      </div>
                    )}

                    {vis.currencies && vis.curSet.has('gold') && (
                      <div className="rounded-xl border border-red-500/25 bg-[#12070a]/90 p-3 flex items-center gap-2.5">
                        <img src="/icons/gold.png" alt="Gold" className="w-8 h-8 object-contain shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] text-zinc-400">ทอง (Gold)</div>
                          <div className="text-sm font-bold text-amber-200 truncate">
                            {Number(activeCurrencies['Gold'] || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    )}

                    {vis.currencies && vis.curSet.has('dawn') && (
                      <div className="rounded-xl border border-amber-500/35 bg-[#160a0d]/90 p-3 flex items-center gap-2.5">
                        <img
                          src="/icons/dawn_coin.jpg"
                          alt="Dawn Coins"
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] text-amber-300/80">Dawn Coins</div>
                          <div className="text-sm font-bold text-amber-300 truncate">
                            {Number(activeCurrencies['Dawn Coins'] || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    )}

                    {vis.currencies && vis.curSet.has('reroll') && (
                      <div
                        title={
                          activeTotalRerolls > 0
                            ? `ใช้ Reroll ไปแล้วทั้งหมด ${activeTotalRerolls.toLocaleString()} ครั้ง`
                            : undefined
                        }
                        className="rounded-xl border border-purple-500/35 bg-[#13091a]/90 p-3 flex items-center gap-2.5"
                      >
                        <img
                          src="/item-icons/Reroll_Token.png"
                          alt="Trait Reroll"
                          className="w-8 h-8 object-contain shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] text-purple-300/80">Trait Reroll</div>
                          <div className="text-sm font-bold text-purple-200 truncate">
                            {activeTraitRerolls.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    )}

                    {vis.currencies && vis.curSet.has('remnant') && (
                      <div
                        title={`Limited: ${activeStarRemLimited.toLocaleString()} • ปกติ: ${activeStarRemRegular.toLocaleString()}`}
                        className="rounded-xl border border-cyan-500/35 bg-[#09131a]/90 p-3 flex items-center gap-2.5"
                      >
                        <img
                          src="/icons/star_remnant.png"
                          alt="Star Remnant"
                          className="w-8 h-8 object-contain shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] text-cyan-300/80">Star Remnant</div>
                          <div className="text-sm font-bold text-cyan-200 truncate">
                            {activeStarRemnants.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Battle Pass Compact Card (Click for Tier Details) */}
                    {vis.battlepass && (
                      <button
                        type="button"
                        onClick={() => activeBattlePass && setShowBpModal(true)}
                        className={`col-span-2 rounded-xl border p-3 text-left transition ${
                          activeBattlePass
                            ? 'border-amber-400/35 bg-gradient-to-r from-[#1b1106]/95 to-[#12070a]/95 hover:border-amber-300/60 cursor-pointer'
                            : 'border-white/10 bg-[#12070a]/60 cursor-default'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Crown
                              className={`w-4 h-4 shrink-0 ${
                                activeBattlePass?.has_premium ? 'text-amber-400' : 'text-zinc-400'
                              }`}
                            />
                            <span className="text-xs font-bold text-white truncate">
                              {activeBattlePass?.season_name
                                ? `Battle Pass • ${activeBattlePass.season_name}`
                                : 'Battle Pass'}
                            </span>
                            {activeBattlePass?.has_premium && (
                              <span className="text-[9.5px] font-extrabold px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-200 shrink-0">
                                PREMIUM
                              </span>
                            )}
                          </div>
                          {activeBattlePass ? (
                            <span className="text-xs font-extrabold text-amber-300 shrink-0">
                              {activeBattlePass.level || 0}/{activeBattlePass.max_level || 60}
                            </span>
                          ) : (
                            <span className="text-[10px] text-zinc-500">รอซิงค์จากสคริปต์</span>
                          )}
                        </div>
                        {activeBattlePass && (
                          <>
                            <div className="h-1.5 rounded-full bg-black/50 overflow-hidden mb-1">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.round(
                                      ((activeBattlePass.level || 0) /
                                        Math.max(1, activeBattlePass.max_level || 60)) *
                                        100
                                    )
                                  )}%`,
                                }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-zinc-400">
                              <span>{(activeBattlePass.xp || 0).toLocaleString()} XP</span>
                              <span className="text-amber-300/90">
                                รับแล้ว {activeBattlePass.normal_claimed || 0}/
                                {activeBattlePass.max_level || 60} • กดดูรายละเอียด →
                              </span>
                            </div>
                          </>
                        )}
                      </button>
                    )}

                    {/* Infinity Mansion / Tower Card */}
                    {vis.tower && (
                      <div
                        className={`col-span-2 rounded-xl border p-3 ${
                          activeTower
                            ? 'border-purple-400/35 bg-gradient-to-br from-purple-950/35 via-[#12070a]/90 to-[#12070a]/90'
                            : 'border-red-500/20 bg-[#12070a]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Layers
                              className={`w-4 h-4 shrink-0 ${
                                activeTower ? 'text-purple-300' : 'text-zinc-500'
                              }`}
                            />
                            <span className="text-[11px] font-semibold text-zinc-200 truncate">
                              Infinity Mansion
                            </span>
                            {activeTower?.season && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[9px] font-bold text-emerald-300 shrink-0">
                                {activeTower.season}
                              </span>
                            )}
                          </div>
                          {activeTower?.active_room ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/25 border border-purple-400/45 text-[10px] font-bold text-purple-200 animate-pulse shrink-0">
                              ⚔️ กำลังไต่ Room {activeTower.active_room}
                            </span>
                          ) : activeTower?.infinite_room ? (
                            <span className="text-xs font-extrabold text-purple-200 shrink-0">
                              Room {activeTower.infinite_room}
                            </span>
                          ) : (
                            <span className="text-[11px] text-zinc-500">รอซิงค์ข้อมูลหอคอย</span>
                          )}
                        </div>

                        {activeTower && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="flex items-center gap-1.5 text-zinc-300">
                              {activeTower.infinite_room ? (
                                <span className="font-bold text-purple-200">
                                  Furthest Room {activeTower.infinite_room}
                                </span>
                              ) : null}
                              {(activeTower.rank_title || activeTower.rank_pct) && (
                                <span className="text-zinc-400">
                                  •{' '}
                                  <span className="text-fuchsia-300 font-semibold">
                                    {activeTower.rank_title || 'Ranked'}
                                  </span>
                                  {activeTower.rank_pct ? ` (${activeTower.rank_pct})` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Event Tower (Misty Tower) Card */}
                    {vis.tower &&
                      (() => {
                        const evMaxFromMap = activeTower?.event_floors
                          ? Math.max(0, ...Object.values(activeTower.event_floors))
                          : 0;
                        const evCleared =
                          typeof activeTower?.event_cleared === 'number'
                            ? activeTower.event_cleared
                            : evMaxFromMap;
                        const hasEventTower =
                          Boolean(activeTower?.event_name) ||
                          evCleared > 0 ||
                          Boolean(activeTower?.active_event_floor);
                        return (
                          <div
                            className={`col-span-2 rounded-xl border p-3 ${
                              hasEventTower
                                ? 'border-teal-400/35 bg-gradient-to-br from-teal-950/35 via-[#071214]/90 to-[#12070a]/90'
                                : 'border-red-500/20 bg-[#12070a]/70'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <Flame
                                  className={`w-4 h-4 shrink-0 ${
                                    hasEventTower ? 'text-teal-300' : 'text-zinc-500'
                                  }`}
                                />
                                <span className="text-[11px] font-semibold text-zinc-200 truncate">
                                  {activeTower?.event_name || 'Event Tower'}
                                </span>
                                {activeTower?.event_world && (
                                  <span className="px-1.5 py-0.5 rounded bg-teal-500/15 border border-teal-400/30 text-[9px] font-bold text-teal-200 shrink-0">
                                    {activeTower.event_world}
                                  </span>
                                )}
                              </div>
                              {activeTower?.active_event_floor ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-500/25 border border-teal-400/45 text-[10px] font-bold text-teal-200 animate-pulse shrink-0">
                                  ⚔️ กำลังไต่ Floor {activeTower.active_event_floor}
                                </span>
                              ) : hasEventTower ? (
                                <span className="text-xs font-extrabold text-teal-200 shrink-0">
                                  Floor {evCleared + 1}
                                </span>
                              ) : (
                                <span className="text-[11px] text-zinc-500">รอซิงค์ Event Tower</span>
                              )}
                            </div>

                            {hasEventTower && (
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <div className="flex flex-wrap items-center gap-1.5 text-zinc-300">
                                  <span className="font-bold text-teal-200">
                                    Cleared {evCleared} ชั้น
                                  </span>
                                  {activeTower?.event_rank_pct && (
                                    <span className="text-zinc-400">
                                      •{' '}
                                      <span className="text-rose-300 font-semibold">
                                        {activeTower.event_rank_pct}
                                      </span>
                                    </span>
                                  )}
                                  {activeTower?.event_rank && (
                                    <span className="text-sky-300 font-semibold">
                                      ({activeTower.event_rank})
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                    {vis.history && (
                      <div className="col-span-2 rounded-xl border border-red-500/25 bg-[#12070a]/90 p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-300 shrink-0">
                            <Clock className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-[11px] text-zinc-400">เวลาแมตช์ที่บันทึก</div>
                            <div className="text-sm font-bold text-white">
                              {formatDuration(analytics.totalSec)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[11px] text-zinc-400">Winrate</div>
                          <div className="text-sm font-bold text-emerald-400">
                            {analytics.winrate}% ({analytics.totalRuns} รอบ)
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3 border-t border-red-500/20 flex items-center justify-between text-xs text-zinc-400">
                    <span>อัปเดต: {timeAgo(activeAccount.last_heartbeat)}</span>
                    <span className="text-red-300 font-medium">
                      บอท {selectedIdx + 1} / {accounts.length}
                    </span>
                  </div>
                </section>

                {/* RIGHT COLUMN: Fixed Header/Filters + Scrollable Inventory Grid */}
                {(vis.status || vis.units || allowedInventoryTabs.length > 0 || vis.history) && (
                  <section className="lg:col-span-8 lg:h-full lg:min-h-0 flex flex-col gap-4">
                    {/* Live Match & 6-Unit Team Banner */}
                    {(vis.status || vis.units) && (
                      <div className="shrink-0 rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                        {vis.status ? (
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative w-20 h-12 rounded-xl overflow-hidden shrink-0 border border-white/15 bg-[#090506]">
                              <img
                                src={getMapThumbnail(activeAccount.current_map, activeAccount.current_mode)}
                                alt={activeAccount.current_map || 'Lobby'}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                            </div>
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 text-xs">
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    activeAccount.live_status === 'farming'
                                      ? 'bg-emerald-400 animate-pulse'
                                      : activeAccount.live_status === 'lobby'
                                      ? 'bg-sky-400'
                                      : 'bg-zinc-500'
                                  }`}
                                />
                                <span className="font-semibold text-zinc-200">
                                  {activeAccount.live_status === 'farming'
                                    ? 'อยู่ในแมตช์'
                                    : activeAccount.live_status === 'lobby'
                                    ? 'อยู่ใน Lobby'
                                    : 'ออฟไลน์'}
                                </span>
                              </div>
                              <div className="text-base font-bold text-white truncate">
                                {activeAccount.current_mode || 'Lobby'}
                              </div>
                              <div className="text-xs text-zinc-400 truncate">
                                {activeAccount.current_map || 'Main Lobby'}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs font-semibold text-zinc-300">
                            ทีมยูนิตที่ใช้งาน ({activeTeam.length} ตัว)
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                          {/* 6 Equipped Unit Slots (aavalues.trade halftone + rarity frame style) */}
                          {vis.units &&
                            [1, 2, 3, 4, 5, 6].map((slotNum) => {
                        const unit = activeTeam.find((u) => u.slot === slotNum);
                        const unitImg = unit ? getUnitPortrait(unit.name) : '';
                        const traitImg = unit ? getTraitIcon(unit.trait) : null;
                        const theme = unit ? getUnitCardTheme(unit.name, unit.trait) : null;
                        return (
                          <div
                            key={slotNum}
                            title={
                              unit
                                ? `${unit.name}${unit.level ? ` (Lv.${unit.level})` : ''}${
                                    unit.trait ? ` • ${unit.trait}` : ''
                                  }`
                                : `ช่องที่ ${slotNum} ว่าง`
                            }
                            className={`w-[74px] h-[74px] sm:w-20 sm:h-20 rounded-xl shrink-0 transition-transform hover:-translate-y-0.5 ${
                              theme ? theme.frame : 'border border-white/10 bg-black/30 opacity-45'
                            }`}
                          >
                            <div
                              className="relative w-full h-full rounded-[9.5px] overflow-hidden flex items-center justify-center"
                              style={theme ? { background: theme.innerBg } : undefined}
                            >
                              {unit ? (
                                <>
                                  {/* Halftone polka-dot texture */}
                                  <div
                                    className="absolute inset-0 pointer-events-none opacity-65"
                                    style={{
                                      backgroundImage:
                                        'radial-gradient(rgba(0,0,0,0.42) 1.5px, transparent 1.5px)',
                                      backgroundSize: '8px 8px',
                                    }}
                                  />
                                  {unitImg ? (
                                    <img
                                      src={unitImg}
                                      alt={unit.name}
                                      className="relative z-10 w-full h-full object-contain object-bottom pt-1"
                                    />
                                  ) : (
                                    <Shield className="relative z-10 w-6 h-6 text-purple-300/80" />
                                  )}
                                  <div className="absolute inset-x-0 bottom-0 h-8 z-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />
                                  {unit.level ? (
                                    <span className="absolute top-1 left-1.5 z-30 text-[10px] font-extrabold text-white leading-none [text-shadow:0_1px_3px_#000,0_0_4px_#000]">
                                      Lv. {unit.level}
                                    </span>
                                  ) : null}
                                  {traitImg && (
                                    <img
                                      src={traitImg}
                                      alt={unit.trait || 'trait'}
                                      className="absolute top-1 right-1 z-30 w-4 h-4 object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,1)]"
                                    />
                                  )}
                                  {unit.cost ? (
                                    <span className="absolute bottom-3.5 right-1.5 z-30 text-[9.5px] font-extrabold text-amber-300 leading-none [text-shadow:0_1px_2px_#000]">
                                      {unit.cost} ¥
                                    </span>
                                  ) : null}
                                  <span className="absolute bottom-0.5 inset-x-1 z-30 text-center text-[9px] font-bold text-white truncate leading-tight [text-shadow:0_1px_3px_#000,0_0_4px_#000]">
                                    {unit.name}
                                  </span>
                                </>
                              ) : (
                                <span className="text-[10px] text-zinc-500">ว่าง</span>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Live Wave Badge (exact same 80x80 size as unit slots) */}
                      {vis.status && (
                        <div className="w-[74px] h-[74px] sm:w-20 sm:h-20 rounded-xl border border-red-500/35 bg-[#0b0406] flex flex-col items-center justify-center shrink-0 text-center">
                          <div className="flex items-center justify-center gap-0.5 text-[10px] text-red-300/80 leading-none">
                            <Waves className="w-3 h-3" />
                            <span>เวฟ</span>
                          </div>
                          <div className="text-xl font-bold text-white leading-tight mt-0.5">
                            {activeAccount.current_wave && activeAccount.current_wave !== '-'
                              ? activeAccount.current_wave.replace(/Wave\s*/i, '')
                              : '-'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                    )}

                  {/* Live KPI Strip */}
                  {(vis.status ||
                    (vis.currencies && (vis.curSet.has('gems') || vis.curSet.has('pearls'))) ||
                    vis.history) && (
                    <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {vis.status && (
                        <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-3.5">
                          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                            <span>บอทออนไลน์</span>
                            <Bot className="w-4 h-4 text-emerald-400" />
                          </div>
                          <div className="text-xl font-bold text-white">
                            {analytics.onlineCount}{' '}
                            <span className="text-xs font-normal text-zinc-500">/ {accounts.length}</span>
                          </div>
                        </div>
                      )}

                      {vis.currencies && vis.curSet.has('gems') && (
                        <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-3.5">
                          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                            <span>Gems / ชม.</span>
                            <img src="/icons/gems.png" alt="Gems" className="w-4 h-4 object-contain" />
                          </div>
                          <div className="text-xl font-bold text-white flex items-baseline gap-1.5">
                            <span>{analytics.gemsPerHr.toLocaleString()}</span>
                            {analytics.gemsPerRun > 0 && (
                              <span className="text-[11px] font-medium text-emerald-300">
                                +{analytics.gemsPerRun}/ตา
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {vis.currencies && vis.curSet.has('pearls') && (
                        <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-3.5">
                          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                            <span>Pearls / ชม.</span>
                            <img src="/icons/pearls.png" alt="Pearls" className="w-4 h-4 object-contain" />
                          </div>
                          <div className="text-xl font-bold text-pink-200 flex items-baseline gap-1.5">
                            <span>{analytics.pearlsPerHr.toLocaleString()}</span>
                            {analytics.pearlsPerRun > 0 && (
                              <span className="text-[11px] font-medium text-pink-300/90">
                                +{analytics.pearlsPerRun}/ตา
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {vis.history && (
                        <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-3.5">
                          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                            <span>เฉลี่ยต่อรอบ</span>
                            <Clock className="w-4 h-4 text-red-400" />
                          </div>
                          <div className="text-xl font-bold text-white flex items-baseline gap-1.5">
                            <span>{formatDuration(analytics.avgSec)}</span>
                            {analytics.totalRuns > 0 && (
                              <span className="text-[11px] font-normal text-zinc-400">
                                ({analytics.totalRuns} ตา)
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Primary Mode Switch: ของที่ได้ (Default Hero) + กระเป๋า (On-Demand) */}
                  {allowedInventoryTabs.length > 0 && (
                    <div className="shrink-0 rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="หมวดคลัง">
                          {(
                            [
                              { id: 'gained', label: `✨ ของที่ได้ (${activeBotRunStats.sortedLoot.length})` },
                              { id: 'all', label: `กระเป๋า (${allBotItems.length})` },
                              { id: 'units', label: `ยูนิต (${unitStats.total})` },
                              { id: 'team', label: `ทีม (${activeTeam.length})` },
                              { id: 'portals', label: `ประตู (${categoryCounts.portals})` },
                              { id: 'material', label: `วัตถุดิบ (${categoryCounts.material})` },
                              { id: 'star', label: `ดาว (${categoryCounts.star})` },
                              { id: 'relic', label: `เรลิก (${categoryCounts.relic})` },
                              { id: 'key', label: `คีย์ (${categoryCounts.key})` },
                              { id: 'skin', label: `สกิน (${categoryCounts.skin})` },
                              { id: 'xp_food', label: `อาหาร XP (${categoryCounts.xp_food})` },
                              { id: 'other', label: `อื่นๆ (${categoryCounts.other})` },
                            ] as const
                          )
                            .filter((t) => allowedInventoryTabs.includes(t.id))
                            .map((t) => (
                          <button
                            key={t.id}
                            role="tab"
                            onClick={() => setInventoryTab(t.id)}
                            aria-selected={inventoryTab === t.id}
                            className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                              inventoryTab === t.id
                                ? theme === 'mono'
                                  ? 'bg-white text-zinc-950 border-white shadow-[0_0_12px_rgba(255,255,255,0.3)]'
                                  : 'bg-red-600/25 border-red-500/60 text-white shadow-[0_0_12px_rgba(239,68,68,0.25)]'
                                : 'bg-[#090506]/70 border-white/10 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-red-300/60 absolute left-3 top-2.5" />
                        <input
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="ค้นหาของที่ได้ / ยูนิต / ไอเทม..."
                          className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400 text-zinc-100"
                        />
                      </div>
                    </div>

                    {inventoryTab === 'gained' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              { id: 'total', label: `รวม + เฉลี่ย/ตา (${activeBotRunStats.runCount} รอบ)` },
                              { id: 'latest', label: 'เฉพาะตาล่าสุด' },
                            ] as const
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setLootViewMode(m.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                lootViewMode === m.id
                                  ? theme === 'mono'
                                    ? 'bg-white text-zinc-950 border-white'
                                    : 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                                  : 'bg-black/35 border-white/10 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                          <span className="text-zinc-600 mx-0.5">|</span>
                          {(
                            [
                              { id: 'bot', label: `เฉพาะ ${activeAccount.bot_name}` },
                              { id: 'all', label: 'รวมทุกบอท' },
                            ] as const
                          ).map((sc) => (
                            <button
                              key={sc.id}
                              type="button"
                              onClick={() => setLootScope(sc.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                lootScope === sc.id
                                  ? theme === 'mono'
                                    ? 'bg-zinc-200 text-zinc-950 border-zinc-200'
                                    : 'bg-red-500/25 border-red-400/60 text-red-100'
                                  : 'bg-black/35 border-white/10 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {sc.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {[1, 24, 168].map((h) => (
                            <button
                              key={h}
                              type="button"
                              onClick={() => setHours(h)}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                                hours === h
                                  ? theme === 'mono'
                                    ? 'bg-white text-zinc-950 border-white'
                                    : 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                                  : 'bg-black/35 border-white/10 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {h === 1 ? '1 ชม.' : h === 24 ? '24 ชม.' : '7 วัน'}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setTab('history')}
                            className="text-[11px] text-red-300 hover:text-white ml-1 cursor-pointer font-medium"
                          >
                            ดูทุกรอบ →
                          </button>
                        </div>
                      </div>
                    )}

                    {inventoryTab === 'units' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              { id: 'ALL', label: `ทั้งหมด (${unitStats.unique} ชนิด)` },
                              { id: 'shiny', label: `✦ Shiny (${unitStats.shiny})` },
                              { id: 'trait', label: `มี Trait (${unitStats.withTrait})` },
                              { id: 'equipped', label: 'กำลังใส่ (Equipped)' },
                            ] as const
                          ).map((uf) => (
                            <button
                              key={uf.id}
                              type="button"
                              onClick={() => setUnitFilter(uf.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                unitFilter === uf.id
                                  ? theme === 'mono'
                                    ? 'bg-white text-zinc-950 border-white'
                                    : 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                                  : 'bg-black/35 border-white/10 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {uf.label}
                            </button>
                          ))}
                        </div>
                        <span className="text-[11px] text-zinc-400">
                          คลิกการ์ดเพื่อดู Shiny / Trait แยกตัว
                        </span>
                      </div>
                    )}

                    {inventoryTab !== 'team' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/5" role="group" aria-label="กรองตามความหายาก">
                        {(inventoryTab === 'units'
                          ? (['ALL', 'Secret', 'Exclusive', 'Mythic', 'Legendary', 'Epic', 'Rare'] as const)
                          : (['ALL', 'Secret', 'Mythic', 'Legendary', 'Epic', 'Rare'] as const)
                        ).map((r) => (
                          <button
                            key={r}
                            onClick={() => setRarityFilter(r)}
                            data-rarity={r === 'ALL' ? undefined : r.toLowerCase()}
                            aria-pressed={rarityFilter === r}
                            className="aa-chip"
                          >
                            {r === 'ALL' ? 'ทุกระดับ' : r}
                          </button>
                        ))}
                      </div>
                    )}

                    {inventoryTab === 'portals' && (
                      <div className="space-y-2 pt-2 border-t border-white/5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {['ALL', 'Eclipse', 'Explosion', 'Alien', 'Puppet', 'Shibuya', 'Sky', 'Demon'].map((kind) => (
                            <button
                              key={kind}
                              onClick={() => setPortalKind(kind)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                                portalKind === kind
                                  ? 'bg-red-500/25 border-red-400/60 text-red-100'
                                  : 'bg-black/35 border-white/10 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {kind === 'ALL' ? 'ทุกชนิด' : kind}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {['ALL', 'T10', 'T9', 'T8', 'T7', 'T6', 'T5', 'T4', 'T3', 'T0'].map((tier) => (
                            <button
                              key={tier}
                              onClick={() => setPortalTier(tier)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                portalTier === tier
                                  ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                                  : 'bg-black/35 border-white/10 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {tier === 'ALL' ? 'ทุก Tier' : tier}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    </div>
                  )}

                  {/* Scrollable Gained Loot / Inventory / Team / Recent Runs Area */}
                  <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto kage-scroll pr-1 space-y-4 pb-2">
                  {allowedInventoryTabs.length > 0 && (
                    inventoryTab === 'gained' ? (
                    activeBotRunStats.sortedLoot.length > 0 ? (
                      <div
                        key={`gained-${lootScope}-${lootViewMode}-${rarityFilter}-${hours}-${activeAccount.id}`}
                        className="grid grid-cols-2 sm:grid-cols-3 gap-3.5"
                      >
                        {activeBotRunStats.sortedLoot.map((item, idx) => {
                          const style = getRarityStyle(item.rarity, item.name);
                          const icon = getRewardIcon(item);
                          const denom = Math.max(1, activeBotRunStats.denominator || 1);
                          const avg = item.amount / denom;
                          const avgStr =
                            avg >= 10 ? Math.round(avg).toLocaleString() : avg.toFixed(1);
                          const dropPct = Math.round((item.runsWithDrop / denom) * 100);
                          return (
                            <div
                              key={`${item.name}-${idx}`}
                              style={{ animationDelay: `${Math.min(idx * 30, 240)}ms` }}
                              className={`rounded-2xl border p-4 flex flex-col justify-between min-h-[156px] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.01] animate-fade-slide ${style.card}`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200">
                                  {lootViewMode === 'latest'
                                    ? 'ตาล่าสุด'
                                    : `${avgStr}/ตา`}
                                </span>
                                <span className="text-xs font-extrabold px-2 py-0.5 rounded-lg bg-black/50 border border-white/15 text-white">
                                  +{item.amount.toLocaleString()}
                                </span>
                              </div>

                              <div className="flex items-center justify-center py-2">
                                {icon ? (
                                  <img
                                    src={icon}
                                    alt={item.name}
                                    className={`w-16 h-16 drop-shadow-[0_0_12px_rgba(220,38,38,0.4)] ${
                                      icon.includes('dawn_coin')
                                        ? 'rounded-full object-cover'
                                        : 'rounded-xl object-contain'
                                    }`}
                                  />
                                ) : (
                                  <Sparkles className={`w-10 h-10 ${style.text}`} />
                                )}
                              </div>

                              <div>
                                <div className="text-xs font-bold text-white truncate">
                                  {item.name}
                                </div>
                                <div className="flex items-center justify-between gap-2 mt-0.5">
                                  <span className={`text-[11px] font-medium ${style.text}`}>
                                    {item.category === 'unit' ? 'Unit Drop' : style.label}
                                  </span>
                                  <span className="text-[10px] text-zinc-300/90 font-medium">
                                    {lootViewMode === 'latest'
                                      ? activeBotRunStats.latestRun?.map_name || 'Latest'
                                      : `${item.runsWithDrop}/${denom} ตา (${dropPct}%)`}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/70 p-6 text-center space-y-1.5 animate-fade-slide">
                        <p className="text-xs font-semibold text-zinc-200">
                          {activeBotRunStats.runCount === 0
                            ? 'ยังไม่มีรอบที่จบบันทึกไว้ในช่วงเวลานี้'
                            : 'รอบก่อนหน้ายังไม่มีรายการของดรอป (อัปเดตสคริปต์ MuMu เพื่อเริ่มเทียบของที่ได้ต่อตา)'}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          หรือกดแท็บ <strong className="text-zinc-200">กระเป๋า / ยูนิต / ประตู</strong> ด้านบนเพื่อดูของในกระเป๋าได้ทันที
                        </p>
                      </div>
                    )
                  ) : inventoryTab === 'units' ? (
                    groupedUnits.length > 0 ? (
                      <div
                        key={`units-${unitFilter}-${rarityFilter}-${activeAccount.id}`}
                        className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3"
                      >
                        {groupedUnits.map((gu, idx) => {
                          const cardTheme = getUnitCardTheme(
                            gu.name,
                            gu.primaryTrait,
                            gu.rarity,
                            gu.shinyAmount > 0
                          );
                          const portraitUrl = getUnitPortrait(gu.name);
                          const traitImg = getTraitIcon(gu.primaryTrait);
                          return (
                            <button
                              key={`${gu.name}-${idx}`}
                              type="button"
                              onClick={() => setSelectedUnitModal(gu)}
                              style={{ animationDelay: `${Math.min(idx * 20, 240)}ms` }}
                              className={`aspect-square rounded-2xl transition-transform hover:-translate-y-0.5 text-left cursor-pointer animate-fade-slide ${cardTheme.frame}`}
                            >
                              <div
                                className="relative w-full h-full rounded-[13px] overflow-hidden flex items-end justify-center"
                                style={{ background: cardTheme.innerBg }}
                              >
                                <div
                                  className="absolute inset-0 pointer-events-none opacity-65"
                                  style={{
                                    backgroundImage:
                                      'radial-gradient(rgba(0,0,0,0.42) 1.6px, transparent 1.6px)',
                                    backgroundSize: '9px 9px',
                                  }}
                                />
                                {portraitUrl ? (
                                  <img
                                    src={portraitUrl}
                                    alt={gu.name}
                                    loading="lazy"
                                    className="relative z-10 w-full h-full object-contain object-bottom pt-3"
                                  />
                                ) : (
                                  <Shield className="relative z-10 w-9 h-9 mb-8 text-purple-300/80" />
                                )}
                                <div className="absolute inset-x-0 bottom-0 h-14 z-20 bg-gradient-to-t from-black/95 via-black/55 to-transparent pointer-events-none" />

                                {/* Top Left: Equipped or Best Lv + Shiny */}
                                <div className="absolute top-1.5 left-1.5 z-30 flex flex-col gap-1 items-start">
                                  {gu.equippedCount > 0 && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/85 text-black text-[9.5px] font-extrabold leading-none shadow">
                                      EQUIP
                                    </span>
                                  )}
                                  {gu.bestLevel ? (
                                    <span className="text-[10px] font-extrabold text-white leading-none [text-shadow:0_1px_3px_#000]">
                                      Lv.{gu.bestLevel}
                                    </span>
                                  ) : null}
                                  {gu.shinyAmount > 0 && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-400/90 text-zinc-950 text-[9px] font-black leading-none shadow">
                                      ✦ SHINY
                                    </span>
                                  )}
                                </div>

                                {/* Top Right: Amount + Trait Icon */}
                                <div className="absolute top-1.5 right-1.5 z-30 flex flex-col items-end gap-1">
                                  <span className="px-1.5 py-0.5 rounded-md bg-black/75 border border-white/15 text-white text-[10px] font-bold leading-none">
                                    x{gu.totalAmount}
                                  </span>
                                  {traitImg && (
                                    <img
                                      src={traitImg}
                                      alt={gu.primaryTraitName || 'trait'}
                                      title={gu.primaryTraitName || undefined}
                                      className="w-5 h-5 object-contain drop-shadow-[0_1px_4px_rgba(0,0,0,1)]"
                                    />
                                  )}
                                </div>

                                <div className="absolute bottom-1 inset-x-1.5 z-30 text-center">
                                  <div className="text-[11px] font-extrabold text-white leading-tight truncate [text-shadow:0_1.5px_3px_#000,0_0_6px_#000]">
                                    {gu.name}
                                  </div>
                                  <div className="text-[9.5px] font-semibold text-zinc-300/90 leading-tight">
                                    {gu.rarity}
                                  </div>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/70 p-6 text-center space-y-1.5">
                        <p className="text-xs text-zinc-200 font-semibold">
                          {activeCollectionUnits.length === 0
                            ? 'ยังไม่มีข้อมูลยูนิตทั้งหมดจากบอทนี้'
                            : 'ไม่พบยูนิตที่ตรงกับตัวกรอง'}
                        </p>
                        {activeCollectionUnits.length === 0 && (
                          <p className="text-[11px] text-zinc-400">
                            รันสคริปต์เวอร์ชันล่าสุด (หลังอัปเดต) ใน MuMu เพื่อให้บอทดึงยูนิตทั้งคลังขึ้นมาอัตโนมัติครับ
                          </p>
                        )}
                      </div>
                    )
                  ) : inventoryTab === 'team' ? (
                    activeTeam.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                        {activeTeam.map((unit) => {
                          const theme = getUnitCardTheme(unit.name, unit.trait);
                          const traitImg = getTraitIcon(unit.trait);
                          const teamImg = getUnitPortrait(unit.name);
                          return (
                            <div
                              key={unit.slot}
                              className={`aspect-square rounded-2xl transition-transform hover:-translate-y-1 animate-fade-slide ${theme.frame}`}
                            >
                              <div
                                className="relative w-full h-full rounded-[13px] overflow-hidden flex items-end justify-center"
                                style={{ background: theme.innerBg }}
                              >
                                <div
                                  className="absolute inset-0 pointer-events-none opacity-65"
                                  style={{
                                    backgroundImage:
                                      'radial-gradient(rgba(0,0,0,0.42) 1.8px, transparent 1.8px)',
                                    backgroundSize: '10px 10px',
                                  }}
                                />
                                {teamImg ? (
                                  <img
                                    src={teamImg}
                                    alt={unit.name}
                                    className="relative z-10 w-full h-full object-contain object-bottom pt-2"
                                  />
                                ) : (
                                  <Shield className="relative z-10 w-10 h-10 mb-8 text-purple-300/80" />
                                )}
                                <div className="absolute inset-x-0 bottom-0 h-12 z-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />
                                {unit.level ? (
                                  <span className="absolute top-2 left-2 z-30 text-[11px] font-extrabold text-white [text-shadow:0_1px_3px_#000]">
                                    Lv. {unit.level}
                                  </span>
                                ) : null}
                                {traitImg && (
                                  <img
                                    src={traitImg}
                                    alt={unit.trait || 'trait'}
                                    className="absolute top-2 right-2 z-30 w-5 h-5 object-contain drop-shadow-[0_1px_4px_rgba(0,0,0,1)]"
                                  />
                                )}
                                {unit.cost ? (
                                  <span className="absolute bottom-6 right-2 z-30 text-[11px] font-extrabold text-amber-300 [text-shadow:0_1px_3px_#000]">
                                    {unit.cost} ¥
                                  </span>
                                ) : null}
                                <div className="absolute bottom-1.5 inset-x-1.5 z-30 text-center text-xs font-extrabold text-white leading-tight truncate [text-shadow:0_1.5px_3px_#000,0_0_6px_#000]">
                                  {unit.name}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/70 p-5 text-center space-y-1">
                        <p className="text-xs text-zinc-300">
                          ยังไม่มีข้อมูลทีมยูนิตจากบอทนี้ (รันสคริปต์เวอร์ชันล่าสุดเพื่อซิงค์ทีม 6 ตัว)
                        </p>
                      </div>
                    )
                  ) : activeItems.length > 0 ? (
                    <div
                      key={`${inventoryTab}-${rarityFilter}-${portalKind}-${portalTier}-${activeAccount.id}`}
                      className="grid grid-cols-2 sm:grid-cols-3 gap-3.5"
                    >
                      {activeItems.map((item, idx) => {
                        const style = getRarityStyle(item.rarity, item.name);
                        const icon = getItemIcon(item.name);
                        const tierTag =
                          item.tier || (item.name.match(/T(\d+)/i)?.[0]?.toUpperCase() ?? null);
                        const catBadge =
                          CATEGORY_LABEL_TH[(item.category || '').toLowerCase()] ||
                          CATEGORY_LABEL_TH[getItemCategoryBucket(item)] ||
                          null;
                        return (
                          <div
                            key={`${item.name}-${idx}`}
                            style={{ animationDelay: `${Math.min(idx * 30, 240)}ms` }}
                            className={`rounded-2xl border p-4 flex flex-col justify-between min-h-[156px] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.01] animate-fade-slide ${style.card}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              {tierTag ? (
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200">
                                  {tierTag}
                                </span>
                              ) : catBadge ? (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-zinc-300">
                                  {catBadge}
                                </span>
                              ) : (
                                <span />
                              )}
                              <div className="flex items-center gap-1.5">
                                {item.hearts ? (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-200">
                                    <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
                                    {item.hearts}
                                  </span>
                                ) : null}
                                <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-black/40 border border-white/10 text-zinc-100">
                                  x{item.amount.toLocaleString()}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-center py-2">
                              {icon ? (
                                <img
                                  src={icon}
                                  alt={item.name}
                                  className={`w-16 h-16 drop-shadow-[0_0_12px_rgba(220,38,38,0.4)] ${
                                    icon.includes('dawn_coin')
                                      ? 'rounded-full object-cover'
                                      : 'rounded-xl object-contain'
                                  }`}
                                />
                              ) : (
                                <Sparkles className={`w-10 h-10 ${style.text}`} />
                              )}
                            </div>

                            <div>
                              <div className="text-xs font-bold text-white truncate">
                                {item.name}
                              </div>
                              <div className="flex items-center justify-between gap-2 mt-0.5">
                                <span className={`text-[11px] font-medium ${style.text}`}>
                                  {style.label}
                                </span>
                                <div className="flex items-center gap-1.5 truncate">
                                  {item.mods ? (
                                    <span className="text-[10px] font-medium text-amber-300/90">
                                      {item.mods}
                                    </span>
                                  ) : null}
                                  {item.multiplier ? (
                                    <span className="text-[10px] font-semibold text-emerald-300 truncate">
                                      {item.multiplier}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      key={`empty-${inventoryTab}-${rarityFilter}-${activeAccount.id}`}
                      className="rounded-2xl border border-red-500/25 bg-[#13080b]/70 p-5 text-center space-y-1 animate-fade-slide"
                    >
                      <p className="text-xs text-zinc-300">
                        {inventoryTab === 'portals'
                          ? 'ยังไม่มี Portal ที่ตรงกับเงื่อนไข (เปิดหน้า Items ใน Lobby เพื่อให้บอทซิงค์รายการพอร์ทัล)'
                          : 'ยังไม่มีรายการไอเทมจากบอทนี้ (ระบบจะซิงค์เมื่อเปิดกระเป๋า Items หรือจบ Dungeon Room)'}
                      </p>
                    </div>
                  ))}

                  {/* Quick Recent Runs Preview */}
                  {vis.history && (
                    <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/80 overflow-hidden">
                    <div className="px-4 py-3 border-b border-red-500/20 flex items-center justify-between">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-red-200 flex items-center gap-2">
                        <Activity className="w-4 h-4 text-red-400" />
                        รอบล่าสุด ({logs.slice(0, 5).length})
                      </h2>
                      <button
                        onClick={() => setTab('history')}
                        className="text-xs text-red-300 hover:text-white cursor-pointer"
                      >
                        ดูทั้งหมด →
                      </button>
                    </div>
                    <div className="divide-y divide-red-500/10">
                      {logs.slice(0, 5).map((log) => (
                        <div
                          key={log.id}
                          className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                log.result === 'Win'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-rose-500/15 text-rose-300'
                              }`}
                            >
                              {log.result}
                            </span>
                            <span className="font-medium text-white">{log.bot_name}</span>
                            <span className="text-zinc-400">
                              {log.mode} • {log.map_name}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(log.rewards || []).filter((r) => !isJunkReward(r)).map((r, i) => {
                              const icon = getRewardIcon(r);
                              const st = getRarityStyle(r.rarity, r.name);
                              return (
                                <span
                                  key={i}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] ${st.badge}`}
                                >
                                  {icon && <img src={icon} alt={r.name} className="w-3.5 h-3.5 rounded object-contain" />}
                                  <span>{r.name}</span>
                                  <strong>+{r.amount.toLocaleString()}</strong>
                                </span>
                              );
                            })}
                            <span className="text-zinc-500 ml-1">{timeAgo(log.created_at)}</span>
                          </div>
                        </div>
                      ))}
                      {logs.length === 0 && (
                        <div className="p-6 text-center text-xs text-zinc-500">
                          ยังไม่มีประวัติการจบรอบ
                        </div>
                      )}
                    </div>
                  </div>
                  )}
                  </div>
                </section>
                )}
              </div>
            )}
          </>
        )}

        {tab === 'overview' && (
          <div className="space-y-5 animate-fade-slide">
            {/* Multi-Bot Aggregate Shop KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {vis.status && (
                <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
                  <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                    <span>บอทออนไลน์รวม</span>
                    <Bot className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-bold text-white">
                    {analytics.onlineCount}{' '}
                    <span className="text-sm font-normal text-zinc-500">/ {accounts.length}</span>
                  </div>
                </div>
              )}

              {vis.currencies && vis.curSet.has('gems') && (
                <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
                  <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                    <span>รวม Gems ทุกบอท</span>
                    <img src="/icons/gems.png" alt="Gems" className="w-4 h-4 object-contain" />
                  </div>
                  <div className="text-2xl font-bold text-white">
                    {formatCompact(multiBotTotals.gems)}
                  </div>
                </div>
              )}

              {vis.currencies && vis.curSet.has('pearls') && (
                <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
                  <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                    <span>รวม Pearls ทุกบอท</span>
                    <img src="/icons/pearls.png" alt="Pearls" className="w-4 h-4 object-contain" />
                  </div>
                  <div className="text-2xl font-bold text-pink-200">
                    {formatCompact(multiBotTotals.pearls)}
                  </div>
                </div>
              )}

              {vis.currencies && vis.curSet.has('reroll') && (
                <div className="rounded-2xl border border-purple-500/30 bg-[#130816]/85 p-4">
                  <div className="flex items-center justify-between text-xs text-purple-300/80 mb-1">
                    <span>รวม Trait Reroll</span>
                    <img
                      src="/item-icons/Reroll_Token.png"
                      alt="Trait Reroll"
                      className="w-4 h-4 object-contain"
                    />
                  </div>
                  <div className="text-2xl font-bold text-purple-200">
                    {multiBotTotals.traitRerolls.toLocaleString()}
                  </div>
                </div>
              )}

              {vis.currencies && vis.curSet.has('remnant') && (
                <div className="rounded-2xl border border-cyan-500/30 bg-[#08131a]/85 p-4">
                  <div className="flex items-center justify-between text-xs text-cyan-300/80 mb-1">
                    <span>รวม Star Remnant</span>
                    <img
                      src="/icons/star_remnant.png"
                      alt="Star Remnant"
                      className="w-4 h-4 object-contain"
                    />
                  </div>
                  <div className="text-2xl font-bold text-cyan-200">
                    {multiBotTotals.starRemnants.toLocaleString()}
                  </div>
                </div>
              )}
            </div>

            {/* Multi-Bot Comparison Table */}
            <section className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 overflow-hidden">
              <div className="p-4 border-b border-red-500/20 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-red-400" />
                    ตารางสถานะบอททั้งหมด ({accounts.length} บัญชี)
                  </h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    กดที่แถวเพื่อสลับไปดูหน้าของที่ได้ &amp; กระเป๋าของบอทนั้นทันที
                  </p>
                </div>

                {!readOnly && accounts.length > 0 && (
                  <div className="flex items-center gap-2">
                    {shareSelectedBots.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShareSelectedBots([])}
                        className="text-xs text-zinc-400 hover:text-white cursor-pointer"
                      >
                        ล้างที่เลือก ({shareSelectedBots.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setGeneratedShareUrl(null);
                        setShareError(null);
                        setShowShareModal(true);
                      }}
                      className="aa-btn aa-btn--primary !h-9 !px-3.5 text-xs"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>
                        {shareSelectedBots.length > 0
                          ? `แชร์ลิงก์ (${shareSelectedBots.length} บอท)`
                          : 'สร้าง Share Link'}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {accounts.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  ยังไม่มีบอทเชื่อมต่อเข้ามา
                </div>
              ) : (
                <div className="overflow-x-auto kage-scroll">
                  <table className="w-full text-xs text-left whitespace-nowrap">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider text-zinc-400 border-b border-white/10 bg-black/25">
                        {!readOnly && <th className="py-3 px-3 w-8" />}
                        {vis.status && <th className="py-3 px-3 font-semibold">สถานะ</th>}
                        <th className="py-3 px-3 font-semibold">บอท / ไอดี</th>
                        {vis.currencies && vis.curSet.has('level') && (
                          <th className="py-3 px-3 font-semibold">Level</th>
                        )}
                        {vis.status && <th className="py-3 px-3 font-semibold">ด่าน / เวฟ</th>}
                        {vis.currencies && vis.curSet.has('gems') && (
                          <th className="py-3 px-3 font-semibold">Gems</th>
                        )}
                        {vis.currencies && vis.curSet.has('pearls') && (
                          <th className="py-3 px-3 font-semibold">Pearls</th>
                        )}
                        {vis.currencies && vis.curSet.has('gold') && (
                          <th className="py-3 px-3 font-semibold">Gold</th>
                        )}
                        {vis.currencies && vis.curSet.has('dawn') && (
                          <th className="py-3 px-3 font-semibold">Dawn</th>
                        )}
                        {vis.currencies && vis.curSet.has('reroll') && (
                          <th className="py-3 px-3 font-semibold">Reroll</th>
                        )}
                        {vis.currencies && vis.curSet.has('remnant') && (
                          <th className="py-3 px-3 font-semibold">Remnant</th>
                        )}
                        {vis.battlepass && <th className="py-3 px-3 font-semibold">Battle Pass</th>}
                        {vis.tower && <th className="py-3 px-3 font-semibold">หอคอย</th>}
                        {vis.units && <th className="py-3 px-3 font-semibold">ทีม &amp; คลัง</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {accounts.map((acc, idx) => {
                        const snap = snapshotMap.get(acc.id);
                        const cur = snap?.currencies || {};
                        const accLvl = Number(cur['_level']) || 0;
                        const accTeam = Array.isArray(cur['_team'])
                          ? (cur['_team'] as TeamUnit[])
                          : [];
                        const accUnits = Array.isArray(cur['_units'])
                          ? (cur['_units'] as CollectionUnit[])
                          : [];
                        const totalUnitsCnt = accUnits.reduce(
                          (sum, u) => sum + (Number(u.amount) || 1),
                          0
                        );
                        const rr = Number(cur['Trait Reroll'] || 0);
                        const rem =
                          Number(cur['Star Remnant'] || 0) ||
                          Number(cur['_star_remnant_limited'] || 0) +
                            Number(cur['_star_remnant_regular'] || 0);
                        const bp = cur['_battlepass'] as BattlePassInfo | undefined;
                        const isSelected = shareSelectedBots.includes(acc.bot_name);

                        return (
                          <tr
                            key={acc.id}
                            onClick={() => {
                              setSelectedIdx(idx);
                              setTab('profile');
                            }}
                            className="hover:bg-white/[0.04] cursor-pointer transition-colors"
                          >
                            {!readOnly && (
                              <td
                                className="py-3 px-3"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShareSelectedBots((prev) =>
                                    prev.includes(acc.bot_name)
                                      ? prev.filter((b) => b !== acc.bot_name)
                                      : [...prev, acc.bot_name]
                                  );
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {}}
                                  className="w-3.5 h-3.5 rounded accent-red-500 cursor-pointer"
                                  aria-label={`เลือก ${acc.bot_name}`}
                                />
                              </td>
                            )}
                            {vis.status && (
                              <td className="py-3 px-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                                    acc.live_status === 'farming'
                                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                      : acc.live_status === 'lobby'
                                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                      : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      acc.live_status === 'farming'
                                        ? 'bg-emerald-400 animate-pulse'
                                        : acc.live_status === 'lobby'
                                        ? 'bg-amber-400'
                                        : 'bg-rose-500'
                                    }`}
                                  />
                                  {acc.live_status === 'farming'
                                    ? 'ฟาร์ม'
                                    : acc.live_status === 'lobby'
                                    ? 'Lobby'
                                    : 'ออฟไลน์'}
                                  <span className="opacity-70">• {timeAgo(acc.last_heartbeat)}</span>
                                </span>
                              </td>
                            )}
                            <td className="py-3 px-3">
                              <div className="font-bold text-white">{acc.bot_name}</div>
                              <div className="text-[11px] text-zinc-400">
                                {acc.roblox_username || '-'}
                              </div>
                            </td>
                            {vis.currencies && vis.curSet.has('level') && (
                              <td className="py-3 px-3">
                                {accLvl > 0 && accLvl < 999 ? (
                                  <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-200 font-bold">
                                    Lv.{accLvl}
                                  </span>
                                ) : (
                                  <span className="text-zinc-500">-</span>
                                )}
                              </td>
                            )}
                            {vis.status && (
                              <td className="py-3 px-3">
                                <div className="text-zinc-100 font-medium">
                                  {acc.current_map || 'Main Lobby'}
                                </div>
                                <div className="text-[11px] text-zinc-400">
                                  {acc.current_mode || 'Lobby'}
                                  {acc.current_wave && acc.current_wave !== '-'
                                    ? ` • ${acc.current_wave}`
                                    : ''}
                                </div>
                              </td>
                            )}
                            {vis.currencies && vis.curSet.has('gems') && (
                              <td className="py-3 px-3 font-bold text-white">
                                {formatCompact(Number(cur['Gems'] || 0))}
                              </td>
                            )}
                            {vis.currencies && vis.curSet.has('pearls') && (
                              <td className="py-3 px-3 font-bold text-pink-200">
                                {formatCompact(Number(cur['Summer Pearls'] || 0))}
                              </td>
                            )}
                            {vis.currencies && vis.curSet.has('gold') && (
                              <td className="py-3 px-3 font-semibold text-amber-200">
                                {formatCompact(Number(cur['Gold'] || 0))}
                              </td>
                            )}
                            {vis.currencies && vis.curSet.has('dawn') && (
                              <td className="py-3 px-3 font-semibold text-amber-300">
                                {Number(cur['Dawn Coins'] || 0).toLocaleString()}
                              </td>
                            )}
                            {vis.currencies && vis.curSet.has('reroll') && (
                              <td className="py-3 px-3 font-bold text-purple-200">
                                {rr.toLocaleString()}
                              </td>
                            )}
                            {vis.currencies && vis.curSet.has('remnant') && (
                              <td className="py-3 px-3 font-bold text-cyan-200">
                                {rem.toLocaleString()}
                              </td>
                            )}
                            {vis.battlepass && (
                              <td className="py-3 px-3">
                                {bp ? (
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold ${
                                      bp.has_premium
                                        ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                                        : 'bg-white/5 border-white/10 text-zinc-200'
                                    }`}
                                  >
                                    {bp.has_premium && <Crown className="w-3 h-3 text-amber-300" />}
                                    {bp.level || 0}/{bp.max_level || 60}
                                  </span>
                                ) : (
                                  <span className="text-zinc-500">-</span>
                                )}
                              </td>
                            )}
                            {vis.tower && (
                              <td className="py-3 px-3">
                                {(() => {
                                  const tw = (cur['_tower'] as TowerInfo | undefined) || null;
                                  if (!tw) return <span className="text-zinc-500">-</span>;
                                  const evFromMap = tw.event_floors
                                    ? Math.max(0, ...Object.values(tw.event_floors))
                                    : 0;
                                  const evCleared =
                                    typeof tw.event_cleared === 'number' ? tw.event_cleared : evFromMap;
                                  const hasEv =
                                    Boolean(tw.event_name) ||
                                    evCleared > 0 ||
                                    Boolean(tw.active_event_floor);
                                  return (
                                    <div className="space-y-1">
                                      {(tw.active_room || tw.infinite_room) && (
                                        <div className="flex items-center gap-1.5">
                                          {tw.active_room ? (
                                            <span className="px-2 py-0.5 rounded-lg border border-purple-400/45 bg-purple-500/20 text-[11px] font-bold text-purple-200 animate-pulse">
                                              ⚔️ Room {tw.active_room}
                                            </span>
                                          ) : (
                                            <span className="px-2 py-0.5 rounded-lg border border-purple-400/30 bg-purple-500/10 text-[11px] font-bold text-purple-200">
                                              Room {tw.infinite_room}
                                            </span>
                                          )}
                                          {tw.rank_pct && (
                                            <span className="text-[10px] text-fuchsia-300/90 font-semibold">
                                              {tw.rank_pct}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                      {hasEv && (
                                        <div className="flex items-center gap-1.5">
                                          {tw.active_event_floor ? (
                                            <span className="px-2 py-0.5 rounded-lg border border-teal-400/45 bg-teal-500/20 text-[10px] font-bold text-teal-200 animate-pulse">
                                              ⚔️ Fl.{tw.active_event_floor}
                                            </span>
                                          ) : (
                                            <span className="px-2 py-0.5 rounded-lg border border-teal-400/30 bg-teal-500/10 text-[10px] font-bold text-teal-200">
                                              {tw.event_name ? tw.event_name.replace(/\s*\([^)]*\)/, '') : 'Event'} Fl.{evCleared + 1}
                                            </span>
                                          )}
                                          {tw.event_rank && (
                                            <span className="text-[10px] text-sky-300 font-semibold">
                                              {tw.event_rank}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                            )}
                            {vis.units && (
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-1.5">
                                  <div className="flex -space-x-1.5">
                                    {accTeam.slice(0, 6).map((tu) => {
                                      const img = getUnitPortrait(tu.name);
                                      return img ? (
                                        <img
                                          key={tu.slot}
                                          src={img}
                                          alt={tu.name}
                                          title={tu.name}
                                          className="w-6 h-6 rounded-full border border-white/25 bg-[#12070a] object-cover"
                                        />
                                      ) : null;
                                    })}
                                  </div>
                                  <span className="text-[11px] text-zinc-300 font-semibold">
                                    {totalUnitsCnt > 0 ? `${totalUnitsCnt} ตัว` : ''}
                                  </span>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-5 animate-fade-slide">
            {/* Timeframe + Clear */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {[1, 24, 168].map((h) => (
                  <button
                    key={h}
                    onClick={() => setHours(h)}
                    aria-pressed={hours === h}
                    className="aa-chip"
                  >
                    {h === 1 ? '1 ชม. ล่าสุด' : h === 24 ? '24 ชม. ล่าสุด' : '7 วันล่าสุด'}
                  </button>
                ))}
              </div>
              {!readOnly && (
                <button
                  onClick={handleClearLogs}
                  className="aa-btn aa-btn--danger"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  ล้างประวัติ
                </button>
              )}
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                  <span>บอทออนไลน์</span>
                  <Bot className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold">
                  {analytics.onlineCount}{' '}
                  <span className="text-sm font-normal text-zinc-500">/ {accounts.length}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                  <span>จำนวนรอบ &amp; Winrate</span>
                  <Trophy className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl font-bold">
                  {analytics.totalRuns}{' '}
                  <span className="text-sm font-normal text-emerald-400">
                    ({analytics.winrate}%)
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                  <span>เวลาเฉลี่ยต่อรอบ</span>
                  <Clock className="w-4 h-4 text-sky-400" />
                </div>
                <div className="text-2xl font-bold">{formatDuration(analytics.avgSec)}</div>
              </div>

              <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                  <span>Gems / ชั่วโมง</span>
                  <TrendingUp className="w-4 h-4 text-red-400" />
                </div>
                <div className="text-2xl font-bold">{analytics.gemsPerHr.toLocaleString()}</div>
              </div>
            </div>

            {/* Total & Per-Run Loot Summary */}
            {filteredLootSummary.items.length > 0 && (
              <section className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-red-300">
                    สรุปของที่ได้ ({filteredLootSummary.runCount} ตา) — ยอดรวม &amp; เฉลี่ยต่อตา
                  </h2>
                  <span className="text-[11px] text-zinc-400">
                    แสดงยอดรวมทั้งหมด + เฉลี่ยที่ดรอปต่อ 1 รอบ
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {filteredLootSummary.items.map((item) => {
                    const icon = getRewardIcon(item);
                    const st = getRarityStyle(item.rarity, item.name);
                    const avg =
                      filteredLootSummary.runCount > 0
                        ? item.amount / filteredLootSummary.runCount
                        : item.amount;
                    const avgStr = avg >= 10 ? Math.round(avg).toLocaleString() : avg.toFixed(1);
                    return (
                      <span
                        key={item.name}
                        className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl border font-medium ${st.badge}`}
                      >
                        {icon && (
                          <img
                            src={icon}
                            alt={item.name}
                            className="w-4 h-4 rounded object-contain shrink-0"
                          />
                        )}
                        <span>
                          {item.name}:{' '}
                          <strong className="ml-0.5 text-white">
                            +{item.amount.toLocaleString()}
                          </strong>
                          <span className="ml-1.5 text-[11px] opacity-80">
                            (เฉลี่ย {avgStr}/ตา)
                          </span>
                        </span>
                      </span>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Run History Table */}
            <section className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 overflow-hidden">
              <div className="p-4 border-b border-red-500/20 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold">ตารางประวัติดรอปทุกรอบ</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="ค้นหาด่าน / ไอเทม..."
                      className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400"
                    />
                  </div>
                  <select
                    value={botFilter}
                    onChange={(e) => setBotFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-xl bg-[#090506] border border-red-500/25"
                  >
                    <option value="ALL">ทุกบอท</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.bot_name}>
                        {a.bot_name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={resultFilter}
                    onChange={(e) => setResultFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-xl bg-[#090506] border border-red-500/25"
                  >
                    <option value="ALL">Win &amp; Lose</option>
                    <option value="Win">Win</option>
                    <option value="Lose">Lose</option>
                  </select>
                </div>
              </div>

              <div className="divide-y divide-red-500/10">
                {filteredLogs.length === 0 ? (
                  <div className="px-4 py-10 text-center text-xs text-zinc-500">
                    ไม่พบประวัติการฟาร์ม
                  </div>
                ) : (
                  filteredLogs.map((log) => {
                    const lowMap = (log.map_name || '').toLowerCase();
                    const lowMode = (log.mode || '').toLowerCase();
                    const isChestLog = lowMode.includes('chest');
                    const isPortal = lowMode.includes('portal') || lowMap.includes('portal');
                    const isSky = lowMap.includes('sky');
                    const isDungeon = !isChestLog && (lowMode.includes('dungeon') || lowMap.includes('dungeon'));
                    const isChallenge = lowMap.includes('challenge');

                    const thumbGradient = isChestLog
                      ? 'from-amber-500/70 via-yellow-800/75 to-[#1a1004]'
                      : isSky
                      ? 'from-sky-500/70 via-indigo-700/75 to-[#0b1024]'
                      : isPortal
                      ? 'from-fuchsia-600/70 via-purple-800/75 to-[#12071d]'
                      : isDungeon
                      ? 'from-red-600/70 via-rose-900/75 to-[#160508]'
                      : isChallenge
                      ? 'from-amber-500/70 via-orange-800/75 to-[#190d05]'
                      : 'from-rose-600/60 via-red-900/75 to-[#120609]';

                    const modeLabel = isChestLog
                      ? 'เปิดกล่อง'
                      : isPortal
                      ? 'Portal'
                      : isDungeon
                      ? 'Dungeon'
                      : isChallenge
                      ? 'Challenge'
                      : log.mode || 'Match';

                    const d = new Date(log.created_at);
                    const hhmm = d.toLocaleTimeString('th-TH', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    });
                    const ddmm = `${String(d.getDate()).padStart(2, '0')}/${String(
                      d.getMonth() + 1
                    ).padStart(2, '0')}`;

                    const cleanRewards = (log.rewards || []).filter((r) => !isJunkReward(r));

                    return (
                      <div
                        key={log.id}
                        className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-red-500/5 transition-colors"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          {/* Real Map Thumbnail */}
                          <div className="relative w-28 sm:w-32 h-[68px] rounded-xl overflow-hidden shrink-0 border border-white/15 bg-[#090506]">
                            <img
                              src={getMapThumbnail(log.map_name, log.mode)}
                              alt={log.map_name}
                              className="w-full h-full object-cover"
                            />
                            <div
                              className={`absolute inset-0 bg-gradient-to-br ${thumbGradient} opacity-40 mix-blend-color`}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                            <span className="absolute bottom-1.5 left-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/70 text-white/95 backdrop-blur-sm">
                              {modeLabel}
                            </span>
                          </div>

                          {/* Center Info & Reward Chips */}
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-sm font-bold ${
                                  isChestLog
                                    ? 'text-amber-300'
                                    : log.result === 'Win'
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                                }`}
                              >
                                {isChestLog ? 'เปิดกล่อง' : log.result === 'Win' ? 'ชนะ' : 'แพ้'}
                              </span>
                              <span className="text-sm font-bold text-white truncate">
                                {log.map_name}
                              </span>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500/15 border border-red-500/30 text-red-200">
                                {log.bot_name}
                              </span>
                            </div>

                            <div className="text-xs text-zinc-400">
                              {isChestLog
                                ? 'Dungeon Chest'
                                : `${log.mode} • ${formatDuration(log.duration_sec)}`}
                            </div>

                            {cleanRewards.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {cleanRewards.map((r, idx) => {
                                  const icon = getRewardIcon(r);
                                  return (
                                    <span
                                      key={idx}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#090506] border border-white/10 text-xs font-semibold text-zinc-100"
                                    >
                                      {icon ? (
                                        <img
                                          src={icon}
                                          alt={r.name}
                                          className="w-4 h-4 rounded object-contain shrink-0"
                                        />
                                      ) : (
                                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                      )}
                                      <span>{r.name}</span>
                                      <span className="text-zinc-300 font-bold">
                                        +{r.amount.toLocaleString()}
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="pt-1">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.03] border border-white/10 text-[11px] text-zinc-400">
                                  ไม่มีข้อมูลของดรอปเพิ่มในรอบนี้
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right Timestamp */}
                        <div className="text-right shrink-0 sm:pl-4">
                          <div className="text-xs font-medium text-zinc-400 tabular-nums">
                            {hhmm} • {ddmm}
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-0.5">
                            {timeAgo(log.created_at)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}

        {tab === 'keys' && !readOnly && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-5 space-y-5">
              <div>
                <h2 className="text-base font-semibold">Generate New API Key</h2>
                <p className="text-xs text-zinc-400 mt-1">
                  นำ Key ไปใส่ในโค้ด Lua เพื่อส่งข้อมูลเข้าหน้าโปรไฟล์ของพี่โดยตรง
                </p>
              </div>

              <form onSubmit={handleCreateKey} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">ชื่อ Key</label>
                  <input
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="e.g. MuMu Farm"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Discord Webhook URL (ไม่ใส่ก็ได้ — เอาไว้แจ้งเตือน Rare Drop)
                  </label>
                  <input
                    value={newWebhook}
                    onChange={(e) => setNewWebhook(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="w-full px-3 py-2 text-sm rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400"
                  />
                </div>
                <button
                  type="submit"
                  className="aa-btn aa-btn--primary"
                >
                  <Plus className="w-4 h-4" />
                  Create API Key
                </button>
                {keyError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {keyError}
                  </div>
                )}
              </form>

              <div className="space-y-2.5 pt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-red-300/70">
                  Keys ของคุณ ({keys.length})
                </h3>
                {keys.map((k) => {
                  const draft = webhookDrafts[k.id] ?? (k.discord_webhook_url || '');
                  const fullScript = `getgenv().AA_TRACKER_CONFIG = {\n    API_URL  = "${originUrl}/api/ingest",\n    API_KEY  = "${k.api_key}",\n    BOT_NAME = "${scriptBotName}"\n}\nloadstring(game:HttpGet("https://raw.githubusercontent.com/einmee43/AAD/main/aa_tracker.lua?v=" .. tostring(os.time())))()`;
                  return (
                    <div
                      key={k.id}
                      className="rounded-xl border border-red-500/20 bg-[#090506]/80 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold">{k.label}</div>
                          <div className="text-xs font-mono text-red-300 truncate">{k.api_key}</div>
                          <div className="text-[11px] text-zinc-500 mt-0.5">
                            ใช้งานล่าสุด: {k.last_used_at ? timeAgo(k.last_used_at) : 'ยังไม่เคยใช้'}
                            {k.discord_webhook_url ? ' • Discord Alert ON' : ' • ยังไม่ใส่ Webhook'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedKeyId(k.id);
                              copyText(`script-${k.id}`, fullScript);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold shadow-sm transition active:scale-95 cursor-pointer"
                            title="คัดลอกสคริปต์ Lua พร้อมคีย์นี้"
                          >
                            {copiedId === `script-${k.id}` ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Code2 className="w-3.5 h-3.5 stroke-[2.2]" />
                                <span>Get Script</span>
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => copyText(k.id, k.api_key)}
                            className="p-2 rounded-lg bg-[#1a0b0f] hover:bg-red-500/20 text-zinc-300 cursor-pointer"
                            title="Copy API Key"
                          >
                            {copiedId === k.id ? (
                              <Check className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteKey(k.id)}
                            className="p-2 rounded-lg bg-[#1a0b0f] hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 cursor-pointer"
                            title="Delete Key"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1 border-t border-white/5">
                        <input
                          value={draft}
                          onChange={(e) =>
                            setWebhookDrafts((prev) => ({ ...prev, [k.id]: e.target.value }))
                          }
                          placeholder="วาง Discord Webhook URL เพื่อแจ้งเตือน Portal / Rare Drop..."
                          className="flex-1 px-2.5 py-1.5 text-[11px] rounded-lg bg-[#12070a] border border-red-500/20 focus:outline-none focus:border-red-400 text-zinc-200"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveWebhook(k.id, draft)}
                          disabled={savingWebhookId === k.id}
                          className="px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-red-600/25 hover:bg-red-600/40 border border-red-500/40 text-red-100 cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          {savingWebhookId === k.id ? 'กำลังบันทึก...' : 'บันทึก Webhook'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-5 space-y-4">
              {(() => {
                const activeKey = keys.find((k) => k.id === selectedKeyId) || keys[0];
                const scriptStr = `getgenv().AA_TRACKER_CONFIG = {\n    API_URL  = "${originUrl}/api/ingest",\n    API_KEY  = "${activeKey?.api_key || 'PASTE_YOUR_API_KEY_HERE'}",\n    BOT_NAME = "${scriptBotName}"\n}\nloadstring(game:HttpGet("https://raw.githubusercontent.com/einmee43/AAD/main/aa_tracker.lua?v=" .. tostring(os.time())))()`;
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold">โค้ดสำหรับรันใน MuMu (6 บรรทัด)</h2>
                        <p className="text-xs text-zinc-400 mt-1">
                          ก๊อปโค้ดนี้ไปรันใน Executor หรือวางในโฟลเดอร์ <code>autoexec</code> ได้เลย:
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {(['Bot 1', 'Bot 2', 'Bot 3'] as const).map((b) => (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setScriptBotName(b)}
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition ${
                              scriptBotName === b
                                ? 'bg-white text-zinc-900 border-white'
                                : 'bg-black/40 border-white/15 text-zinc-300 hover:text-white'
                            }`}
                          >
                            {b}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => copyText('main-script', scriptStr)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold shadow-sm transition active:scale-95 cursor-pointer"
                        >
                          {copiedId === 'main-script' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Code2 className="w-3.5 h-3.5 stroke-[2.2]" />
                              <span>Get Script</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <pre className="rounded-xl bg-[#090506] border border-red-500/25 p-4 text-xs font-mono text-emerald-300 overflow-x-auto">
                      {scriptStr}
                    </pre>
                  </>
                );
              })()}
            </section>
          </div>
        )}
      </main>

      {/* Unit Breakdown Modal */}
      {selectedUnitModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedUnitModal(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-red-500/35 bg-[#11080b]/95 shadow-2xl overflow-hidden animate-fade-slide"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const portraitUrl = getUnitPortrait(selectedUnitModal.name);
              const cardTheme = getUnitCardTheme(
                selectedUnitModal.name,
                selectedUnitModal.primaryTrait,
                selectedUnitModal.rarity,
                selectedUnitModal.shinyAmount > 0
              );
              const crossBotRows: Array<{ botName: string; unit: CollectionUnit }> = [];
              for (const acc of accounts) {
                const snap = snapshotMap.get(acc.id);
                const list = Array.isArray(snap?.currencies?.['_units'])
                  ? (snap!.currencies['_units'] as CollectionUnit[])
                  : [];
                for (const u of list) {
                  if (u.name.toLowerCase() === selectedUnitModal.name.toLowerCase()) {
                    crossBotRows.push({ botName: acc.bot_name, unit: u });
                  }
                }
              }
              const allBotsTotal = crossBotRows.reduce(
                (sum, r) => sum + (Number(r.unit.amount) || 1),
                0
              );
              const allBotsShiny = crossBotRows.reduce(
                (sum, r) => sum + (r.unit.shiny ? Number(r.unit.amount) || 1 : 0),
                0
              );

              return (
                <>
                  <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={`w-16 h-16 rounded-xl shrink-0 ${cardTheme.frame}`}>
                        <div
                          className="w-full h-full rounded-[9px] overflow-hidden flex items-end justify-center"
                          style={{ background: cardTheme.innerBg }}
                        >
                          {portraitUrl ? (
                            <img
                              src={portraitUrl}
                              alt={selectedUnitModal.name}
                              className="w-full h-full object-contain object-bottom pt-1"
                            />
                          ) : (
                            <Shield className="w-7 h-7 mb-3 text-purple-300/80" />
                          )}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-base font-bold text-white truncate">
                          {selectedUnitModal.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white/10 text-zinc-200">
                            {selectedUnitModal.rarity}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                            รวมทั้งหมด {allBotsTotal || selectedUnitModal.totalAmount} ตัว
                          </span>
                          {(allBotsShiny || selectedUnitModal.shinyAmount) > 0 && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/40 text-amber-200">
                              ✦ Shiny {allBotsShiny || selectedUnitModal.shinyAmount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedUnitModal(null)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
                      aria-label="ปิดหน้าต่าง"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-4 sm:p-5 max-h-[60vh] overflow-y-auto kage-scroll">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="text-[11px] uppercase tracking-wider text-zinc-400 border-b border-white/10">
                          <th className="pb-2 font-semibold">บอท</th>
                          <th className="pb-2 font-semibold">ระดับ / Lv</th>
                          <th className="pb-2 font-semibold">Shiny</th>
                          <th className="pb-2 font-semibold">Trait</th>
                          <th className="pb-2 font-semibold">สถานะ</th>
                          <th className="pb-2 font-semibold text-right">จำนวน</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {(crossBotRows.length > 0
                          ? crossBotRows
                          : selectedUnitModal.variants.map((u) => ({
                              botName: activeAccount?.bot_name || 'Bot 1',
                              unit: u,
                            }))
                        ).map(({ botName, unit: v }, i) => {
                          const tImg = getTraitIcon(v.trait);
                          const tName =
                            v.trait_name ||
                            (v.trait ? TRAIT_DISPLAY_NAME[v.trait] || v.trait : null);
                          return (
                            <tr key={i} className="hover:bg-white/5">
                              <td className="py-2.5 font-semibold text-white">{botName}</td>
                              <td className="py-2.5 text-zinc-200">
                                {v.level ? `Lv.${v.level}` : v.max_xp ? `${v.max_xp.toLocaleString()} XP` : 'Lv.1'}
                              </td>
                              <td className="py-2.5">
                                {v.shiny ? (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 font-bold text-[10px]">
                                    ✦ SHINY
                                  </span>
                                ) : (
                                  <span className="text-zinc-500">ปกติ</span>
                                )}
                              </td>
                              <td className="py-2.5">
                                {tName ? (
                                  <span className="inline-flex items-center gap-1.5 text-zinc-100 font-medium">
                                    {tImg && (
                                      <img
                                        src={tImg}
                                        alt={tName}
                                        className="w-4 h-4 object-contain"
                                      />
                                    )}
                                    {tName}
                                    {v.trait_tier ? ` ${v.trait_tier}` : ''}
                                  </span>
                                ) : (
                                  <span className="text-zinc-500">-</span>
                                )}
                              </td>
                              <td className="py-2.5">
                                {v.equipped ? (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                                    ใส่ทีม
                                  </span>
                                ) : (
                                  <span className="text-zinc-500">ในคลัง</span>
                                )}
                              </td>
                              <td className="py-2.5 text-right font-bold text-white">
                                x{v.amount}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Battle Pass Detail Modal */}
      {showBpModal && activeBattlePass && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowBpModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-amber-400/35 bg-[#12090c]/95 shadow-2xl overflow-hidden animate-fade-slide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                  <Crown className="w-6 h-6 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-white truncate">
                      {activeBattlePass.season_name || 'Battle Pass'}
                    </h3>
                    {activeBattlePass.has_premium && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/45 text-amber-200">
                        ★ PREMIUM
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    {activeAccount?.bot_name} • {(activeBattlePass.xp || 0).toLocaleString()} XP
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBpModal(false)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 max-h-[70vh] overflow-y-auto kage-scroll">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] text-zinc-400">ระดับปัจจุบัน</div>
                  <div className="text-lg font-bold text-amber-300">
                    {activeBattlePass.level || 0}/{activeBattlePass.max_level || 60}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] text-zinc-400">XP สะสม</div>
                  <div className="text-lg font-bold text-white">
                    {(activeBattlePass.xp || 0).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] text-zinc-400">รับสายฟรี</div>
                  <div className="text-lg font-bold text-emerald-300">
                    {activeBattlePass.normal_claimed || 0}/{activeBattlePass.max_level || 60}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] text-zinc-400">รับ Premium</div>
                  <div className="text-lg font-bold text-amber-200">
                    {activeBattlePass.has_premium
                      ? `${activeBattlePass.premium_claimed || 0}/${activeBattlePass.max_level || 60}`
                      : 'ยังไม่มี'}
                  </div>
                </div>
              </div>

              {Array.isArray(activeBattlePass.tiers) && activeBattlePass.tiers.length > 0 ? (
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-zinc-400 border-b border-white/10">
                      <th className="pb-2 font-semibold">Tier</th>
                      <th className="pb-2 font-semibold">XP</th>
                      <th className="pb-2 font-semibold">สายฟรี</th>
                      <th className="pb-2 font-semibold">Premium</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {activeBattlePass.tiers.map((t) => {
                      const unlocked = (activeBattlePass.xp || 0) >= t.xp_req;
                      return (
                        <tr key={t.tier} className={unlocked ? 'bg-emerald-500/[0.03]' : 'opacity-65'}>
                          <td className="py-2 font-bold text-white">Tier {t.tier}</td>
                          <td className="py-2 text-zinc-400">{t.xp_req.toLocaleString()}</td>
                          <td className="py-2">
                            <span className="text-zinc-200">{t.normal || '-'}</span>
                            {t.n_claimed && (
                              <span className="ml-1.5 text-[10px] text-emerald-400 font-bold">
                                ✓
                              </span>
                            )}
                          </td>
                          <td className="py-2">
                            <span className="text-amber-200">{t.premium || '-'}</span>
                            {t.p_claimed && (
                              <span className="ml-1.5 text-[10px] text-amber-300 font-bold">
                                ✓
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                Array.isArray(activeBattlePass.seasons) &&
                activeBattlePass.seasons.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-zinc-300">
                      ประวัติซีซั่นที่มีความคืบหน้า (เปิดหน้า Battle Pass ในเกม 1 ครั้งหากต้องการซิงค์ตารางของรางวัลราย Tier)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeBattlePass.seasons.map((s) => (
                        <div
                          key={s.id}
                          className="rounded-xl border border-white/10 bg-black/30 p-3 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-white">{s.name}</div>
                            <div className="text-[11px] text-zinc-400">
                              {s.xp.toLocaleString()} XP • รับแล้ว {s.normal_claimed || 0} Tier
                            </div>
                          </div>
                          {s.has_premium && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-400/20 text-amber-200">
                              PREMIUM
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Read-Only Share Link Generator Modal */}
      {showShareModal && !readOnly && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-red-500/35 bg-[#12080c]/95 shadow-2xl overflow-hidden animate-fade-slide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <Share2 className="w-5 h-5 text-emerald-300" />
                <div>
                  <h3 className="text-sm font-bold text-white">สร้างลิงก์แชร์ให้ลูกค้า (Read-Only)</h3>
                  <p className="text-[11px] text-zinc-400">
                    เลือกว่าจะให้ลูกค้าเห็นส่วนไหนบ้าง (ซ่อนส่วนอื่นทั้งหน้าเว็บและ API อัตโนมัติ)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto kage-scroll">
              <div>
                <label className="block text-zinc-400 mb-1.5">ชื่อร้าน / ชื่อออเดอร์ (โชว์ให้ลูกค้าเห็น)</label>
                <input
                  value={shareOrderLabel}
                  onChange={(e) => setShareOrderLabel(e.target.value)}
                  placeholder="เช่น Nexty Shop • Order คุณเอ"
                  className="w-full px-3 py-2 rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400 text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-zinc-400">
                    เลือกบอทที่ต้องการให้ลูกค้าดู ({shareSelectedBots.length === 0 ? 'ทุกบอท' : `${shareSelectedBots.length} บอท`})
                  </span>
                  {shareSelectedBots.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShareSelectedBots([])}
                      className="text-red-300 hover:text-white cursor-pointer"
                    >
                      เลือกทั้งหมด
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {accounts.map((a) => {
                    const active = shareSelectedBots.includes(a.bot_name);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setShareSelectedBots((prev) =>
                            prev.includes(a.bot_name)
                              ? prev.filter((b) => b !== a.bot_name)
                              : [...prev, a.bot_name]
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                          active
                            ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                            : 'bg-black/40 border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        {a.bot_name} ({a.roblox_username || '?'})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Shop Order Presets */}
              <div className="pt-2 border-t border-white/10">
                <label className="block text-zinc-400 mb-1.5">Preset งานรับจ้าง (เลือกด่วน)</label>
                <div className="flex flex-wrap gap-1.5">
                  {SHARE_PRESETS.map((p) => {
                    const isSame =
                      p.sections.length === shareSections.length &&
                      p.sections.every((s) => shareSections.includes(s)) &&
                      p.currencies.length === shareCurrencies.length &&
                      p.currencies.every((c) => shareCurrencies.includes(c));
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setShareSections(p.sections);
                          setShareCurrencies(p.currencies);
                          if (p.focusKeywords) setShareFocusText(p.focusKeywords.join(', '));
                        }}
                        className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                          isSame
                            ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                            : 'bg-black/40 border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Granular Section Checkboxes */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-zinc-400">
                    เลือกรายละเอียดที่จะให้ลูกค้าเห็น ({shareSections.length}/{ALL_SHARE_SECTIONS.length} หมวด)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setShareSections((prev) =>
                        prev.length === ALL_SHARE_SECTIONS.length ? ['status'] : ALL_SHARE_SECTIONS
                      )
                    }
                    className="text-red-300 hover:text-white cursor-pointer"
                  >
                    {shareSections.length === ALL_SHARE_SECTIONS.length ? 'เลือกเฉพาะสถานะ' : 'เปิดทั้งหมด'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {SHARE_SECTION_META.map((sec) => {
                    const checked = shareSections.includes(sec.key);
                    return (
                      <label
                        key={sec.key}
                        className={`flex items-start gap-2 p-2 rounded-xl border cursor-pointer transition ${
                          checked
                            ? 'bg-emerald-500/15 border-emerald-400/45 text-white'
                            : 'bg-black/35 border-white/10 text-zinc-400 hover:border-white/25'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setShareSections((prev) => {
                              if (prev.includes(sec.key)) {
                                const next = prev.filter((k) => k !== sec.key);
                                return next.length > 0 ? next : prev;
                              }
                              return [...prev, sec.key];
                            })
                          }
                          className="mt-0.5 w-3.5 h-3.5 rounded accent-emerald-500 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[11px] leading-tight truncate">
                            {sec.label}
                          </div>
                          <div className="text-[10px] text-zinc-400 truncate mt-0.5">{sec.desc}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Currency Sub-Filter when 'currencies' is selected */}
              {shareSections.includes('currencies') && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-zinc-400">
                      เลือกสกุลเงิน / แต้มที่จะแสดง ({shareCurrencies.length}/{ALL_SHARE_CURRENCIES.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setShareCurrencies((prev) =>
                          prev.length === ALL_SHARE_CURRENCIES.length ? ['gems'] : ALL_SHARE_CURRENCIES
                        )
                      }
                      className="text-red-300 hover:text-white cursor-pointer"
                    >
                      {shareCurrencies.length === ALL_SHARE_CURRENCIES.length ? 'เหลือเฉพาะ Gems' : 'เปิดทุกสกุลเงิน'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SHARE_CURRENCY_META.map((cm) => {
                      const active = shareCurrencies.includes(cm.key);
                      return (
                        <button
                          key={cm.key}
                          type="button"
                          onClick={() =>
                            setShareCurrencies((prev) =>
                              prev.includes(cm.key)
                                ? prev.filter((k) => k !== cm.key)
                                : [...prev, cm.key]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                            active
                              ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                              : 'bg-black/40 border-white/10 text-zinc-400 hover:border-white/25'
                          }`}
                        >
                          {cm.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Optional Keyword Filter for Loot & Bag */}
              <div>
                <label className="block text-zinc-400 mb-1">
                  กรองเฉพาะชื่อไอเทมที่ลูกค้าจ้าง (ไม่บังคับ — เว้นว่าง = แสดงทุกไอเทม)
                </label>
                <input
                  value={shareFocusText}
                  onChange={(e) => setShareFocusText(e.target.value)}
                  placeholder="เช่น Gems, Dawn Coin, Portal, Star Fruit, Remnant (คั่นด้วยคอมม่า)"
                  className="w-full px-3 py-2 rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400 text-white"
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {['Gems', 'Dawn Coin', 'Star Remnant', 'Trait Reroll', 'Portal', 'Star Fruit'].map(
                    (tag) => {
                      const parts = shareFocusText
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const hasTag = parts.some((p) => p.toLowerCase() === tag.toLowerCase());
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            const next = hasTag
                              ? parts.filter((p) => p.toLowerCase() !== tag.toLowerCase())
                              : [...parts, tag];
                            setShareFocusText(next.join(', '));
                          }}
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer ${
                            hasTag
                              ? 'bg-purple-500/25 border-purple-400/60 text-purple-100'
                              : 'bg-black/40 border-white/10 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          + {tag}
                        </button>
                      );
                    }
                  )}
                  {shareFocusText.trim() && (
                    <button
                      type="button"
                      onClick={() => setShareFocusText('')}
                      className="px-2 py-0.5 rounded-md text-[10px] text-rose-300 hover:text-white cursor-pointer"
                    >
                      ล้างตัวกรอง
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1.5">ช่วงเวลาเริ่มต้นสำหรับนับของที่ได้</label>
                <div className="flex gap-2">
                  {[1, 24, 168].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setShareHours(h)}
                      className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                        shareHours === h
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-black/40 border-white/10 text-zinc-300'
                      }`}
                    >
                      {h === 1 ? '1 ชม.' : h === 24 ? '24 ชม.' : '7 วัน'}
                    </button>
                  ))}
                </div>
              </div>

              {shareError && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-rose-300">
                  {shareError}
                </div>
              )}

              {generatedShareUrl && (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-3 space-y-2">
                  <div className="font-semibold text-emerald-300 flex items-center justify-between">
                    <span>ลิงก์แชร์พร้อมส่งให้ลูกค้าแล้ว!</span>
                    <a
                      href={generatedShareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-white hover:underline"
                    >
                      เปิดดูตัวอย่าง <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      readOnly
                      value={generatedShareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 font-mono text-[11px] text-zinc-200"
                    />
                    <button
                      type="button"
                      onClick={() => copyText('share-link-url', generatedShareUrl)}
                      className="px-3 py-1.5 rounded-lg bg-white text-zinc-950 font-bold cursor-pointer shrink-0"
                    >
                      {copiedId === 'share-link-url' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowShareModal(false)}
                  className="aa-btn !h-9 !px-4"
                >
                  ปิด
                </button>
                <button
                  type="button"
                  disabled={shareBusy}
                  onClick={handleGenerateShareLink}
                  className="aa-btn aa-btn--primary !h-9 !px-4 disabled:opacity-50"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{shareBusy ? 'กำลังสร้าง...' : 'สร้าง & คัดลอกลิงก์'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live In-Web Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl animate-fade-slide ${
                t.isRare
                  ? 'border-amber-400/60 bg-[#1a0d08]/95'
                  : 'border-red-500/40 bg-[#14080b]/95'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{t.title}</div>
                  <div className="text-[11px] text-zinc-400 truncate">{t.subtitle}</div>
                  <div className="text-[11px] font-medium text-emerald-300 mt-1 break-words whitespace-normal line-clamp-2">
                    {t.rewards}
                  </div>
                </div>
                <button
                  onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                  className="text-zinc-400 hover:text-white cursor-pointer shrink-0"
                  aria-label="ปิดแจ้งเตือน"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
