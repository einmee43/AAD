'use client';

import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Candy,
  Clock,
  Heart,
  Search,
  Shield,
  Sparkles,
  Ticket,
  Waves,
  X,
} from 'lucide-react';
import { StatusPill } from '@/components/ui/StatusPill';
import { Sparkline } from '@/components/ui/Sparkline';
import {
  CATEGORY_LABEL_TH,
  formatDuration,
  formatItemMods,
  formatRewardDisplayName,
  getItemCategoryBucket,
  getItemIcon,
  getMapThumbnail,
  getRarityStyle,
  getTraitIcon,
  getUnitCardTheme,
  isJunkReward,
  timeAgo,
  type Account,
  type CollectionUnit,
  type DashboardVisibility,
  type GroupedCollectionUnit,
  type InventoryTab,
  type ItemCategoryTab,
  type RewardItem,
  type RunLog,
  type TeamUnit,
} from '@/lib/aaHelpers';

interface InventoryPanelProps {
  activeAccount: Account;
  accountsLength: number;
  vis: DashboardVisibility;
  activeTeam: TeamUnit[];
  activeCollectionUnits: CollectionUnit[];
  groupedUnits: GroupedCollectionUnit[];
  unitStats: { total: number; unique: number; shiny: number; withTrait: number };
  allBotItems: RewardItem[];
  categoryCounts: Record<ItemCategoryTab, number>;
  logs?: RunLog[];
  analytics: {
    onlineCount: number;
    gemsPerHr: number;
    gemsPerRun: number;
    pearlsPerHr: number;
    pearlsPerRun: number;
    avgSec: number;
    totalRuns: number;
  };
  activeBotRunStats: {
    latestRun: RunLog | null;
    runCount: number;
    denominator: number;
    sortedLoot: Array<{
      name: string;
      amount: number;
      runsWithDrop: number;
      category?: string;
      rarity?: string;
    }>;
  };
  allowedInventoryTabs: InventoryTab[];
  inventoryTab: InventoryTab;
  setInventoryTab: (t: InventoryTab) => void;
  unitFilter: 'ALL' | 'shiny' | 'trait' | 'equipped';
  setUnitFilter: (f: 'ALL' | 'shiny' | 'trait' | 'equipped') => void;
  rarityFilter: 'ALL' | 'Secret' | 'Exclusive' | 'Mythic' | 'Legendary' | 'Epic' | 'Rare';
  setRarityFilter: (
    r: 'ALL' | 'Secret' | 'Exclusive' | 'Mythic' | 'Legendary' | 'Epic' | 'Rare'
  ) => void;
  portalKind: string;
  setPortalKind: (k: string) => void;
  portalTier: string;
  setPortalTier: (t: string) => void;
  search: string;
  setSearch: (s: string) => void;
  lootViewMode: 'total' | 'latest';
  setLootViewMode: (m: 'total' | 'latest') => void;
  lootScope: 'bot' | 'all';
  setLootScope: (s: 'bot' | 'all') => void;
  hours: number;
  setHours: (h: number) => void;
  onOpenHistory: () => void;
  onSelectUnitModal: (u: GroupedCollectionUnit) => void;
  getUnitPortrait: (name: string) => string;
  getRewardIcon: (item: RewardItem) => string | null;
}

type PrimaryTabId = 'gained' | 'bag' | 'units' | 'team';
type UnitSortKey = 'rarity' | 'level' | 'amount' | 'name';
type ItemSortKey = 'amount' | 'rarity' | 'name';

const RARITY_RANK: Record<string, number> = {
  Secret: 1,
  Exclusive: 2,
  Mythic: 3,
  Legendary: 4,
  Epic: 5,
  Rare: 6,
  Common: 7,
};

const BAG_SUB_TABS: ReadonlyArray<{ id: ItemCategoryTab; label: string }> = [
  { id: 'portals', label: 'ประตู' },
  { id: 'material', label: 'วัตถุดิบ' },
  { id: 'star', label: 'ดาว' },
  { id: 'relic', label: 'เรลิก' },
  { id: 'key', label: 'คีย์' },
  { id: 'skin', label: 'สกิน' },
  { id: 'xp_food', label: 'อาหาร XP' },
  { id: 'other', label: 'อื่นๆ' },
];

export default function InventoryPanel({
  activeAccount,
  accountsLength,
  vis,
  activeTeam,
  activeCollectionUnits,
  groupedUnits,
  unitStats,
  allBotItems,
  categoryCounts,
  logs = [],
  analytics,
  activeBotRunStats,
  allowedInventoryTabs,
  inventoryTab,
  setInventoryTab,
  unitFilter,
  setUnitFilter,
  rarityFilter,
  setRarityFilter,
  portalKind,
  setPortalKind,
  portalTier,
  setPortalTier,
  search,
  setSearch,
  lootViewMode,
  setLootViewMode,
  lootScope,
  setLootScope,
  hours,
  setHours,
  onOpenHistory,
  onSelectUnitModal,
  getUnitPortrait,
  getRewardIcon,
}: InventoryPanelProps) {
  const [unitSort, setUnitSort] = useState<UnitSortKey>('rarity');
  const [itemSort, setItemSort] = useState<ItemSortKey>('amount');
  const [lootCategory, setLootCategory] = useState<'all' | 'currency' | 'item' | 'unit'>('all');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const classifyLootBucket = (item: {
    name: string;
    category?: string;
  }): 'currency' | 'item' | 'unit' => {
    if (item.category === 'unit') return 'unit';
    if (item.category === 'currency') return 'currency';
    const low = item.name.toLowerCase();
    if (
      low === 'gems' ||
      low === 'gold' ||
      low === 'money' ||
      low === 'jewels' ||
      low === 'candies' ||
      low.includes('summer pearl') ||
      low.includes('stadium cand') ||
      low.includes('halloween cand') ||
      low.includes('dawn coin') ||
      low.includes('april coin') ||
      low.includes('holiday star')
    ) {
      return 'currency';
    }
    return 'item';
  };

  const getLootCategoryLabel = (item: { name: string; category?: string }): string => {
    if (item.category === 'unit') return 'ยูนิต';
    if (item.category === 'portal' || item.name.toLowerCase().includes('portal')) return 'Portal';
    if (item.category === 'relic') return 'เรลิก';
    if (classifyLootBucket(item) === 'currency') return 'สกุลเงิน';
    return 'ไอเทม';
  };

  const lootCategoryCounts = useMemo(() => {
    const counts = { all: activeBotRunStats.sortedLoot.length, currency: 0, item: 0, unit: 0 };
    for (const it of activeBotRunStats.sortedLoot) {
      counts[classifyLootBucket(it)] += 1;
    }
    return counts;
  }, [activeBotRunStats.sortedLoot]);

  const displayedLoot = useMemo(() => {
    if (lootCategory === 'all') return activeBotRunStats.sortedLoot;
    return activeBotRunStats.sortedLoot.filter((it) => classifyLootBucket(it) === lootCategory);
  }, [activeBotRunStats.sortedLoot, lootCategory]);

  const isBagTab =
    inventoryTab !== 'gained' && inventoryTab !== 'units' && inventoryTab !== 'team';
  const activePrimaryTab: PrimaryTabId = isBagTab ? 'bag' : inventoryTab;

  const primaryTabs = useMemo(() => {
    const list: Array<{ id: PrimaryTabId; target: InventoryTab; label: string }> = [];
    if (allowedInventoryTabs.includes('gained')) {
      list.push({
        id: 'gained',
        target: 'gained',
        label: `✨ ของที่ได้ (${activeBotRunStats.sortedLoot.length})`,
      });
    }
    if (allowedInventoryTabs.includes('all')) {
      list.push({
        id: 'bag',
        target: 'all',
        label: `กระเป๋า (${allBotItems.length})`,
      });
    }
    if (allowedInventoryTabs.includes('units')) {
      list.push({
        id: 'units',
        target: 'units',
        label: `ยูนิต (${unitStats.total})`,
      });
    }
    if (allowedInventoryTabs.includes('team')) {
      list.push({
        id: 'team',
        target: 'team',
        label: `ทีม (${activeTeam.length})`,
      });
    }
    return list;
  }, [
    allowedInventoryTabs,
    activeBotRunStats.sortedLoot.length,
    allBotItems.length,
    unitStats.total,
    activeTeam.length,
  ]);

  const visibleBagSubTabs = useMemo(
    () =>
      BAG_SUB_TABS.filter(
        (sub) =>
          allowedInventoryTabs.includes(sub.id) &&
          (categoryCounts[sub.id] > 0 || inventoryTab === sub.id)
      ),
    [allowedInventoryTabs, categoryCounts, inventoryTab]
  );

  const handlePrimaryTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const len = primaryTabs.length;
    if (len === 0) return;
    const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % len : (idx - 1 + len) % len;
    const nextTab = primaryTabs[nextIdx];
    if (nextTab) {
      setInventoryTab(nextTab.target);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  // Memoized filtered + sorted inventory items for active bot
  const activeItems = useMemo(() => {
    const base =
      inventoryTab === 'all'
        ? allBotItems
        : !isBagTab
        ? []
        : allBotItems.filter((it) => getItemCategoryBucket(it) === inventoryTab);

    const filtered = base.filter((it) => {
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

    return [...filtered].sort((a, b) => {
      if (itemSort === 'amount') {
        if (b.amount !== a.amount) return b.amount - a.amount;
        return a.name.localeCompare(b.name);
      }
      if (itemSort === 'rarity') {
        const ra = RARITY_RANK[getRarityStyle(a.rarity, a.name).label] ?? 9;
        const rb = RARITY_RANK[getRarityStyle(b.rarity, b.name).label] ?? 9;
        if (ra !== rb) return ra - rb;
        if (b.amount !== a.amount) return b.amount - a.amount;
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [allBotItems, inventoryTab, isBagTab, rarityFilter, portalKind, portalTier, search, itemSort]);

  // Sorted grouped units
  const sortedUnits = useMemo(() => {
    if (unitSort === 'rarity') return groupedUnits;
    return [...groupedUnits].sort((a, b) => {
      if (unitSort === 'level') {
        const la = a.bestLevel || 0;
        const lb = b.bestLevel || 0;
        if (lb !== la) return lb - la;
        if (b.maxXp !== a.maxXp) return b.maxXp - a.maxXp;
        return a.name.localeCompare(b.name);
      }
      if (unitSort === 'amount') {
        if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [groupedUnits, unitSort]);

  // Gems/hr Sparkline computed from logs scoped to lootScope
  const gemsSparkline = useMemo(() => {
    const scoped =
      lootScope === 'bot' && activeAccount?.bot_name
        ? logs.filter((l) => l.bot_name === activeAccount.bot_name)
        : logs;
    if (scoped.length === 0) return [];
    let maxTs = 0;
    for (const l of scoped) {
      const t = new Date(l.created_at).getTime();
      if (Number.isFinite(t) && t > maxTs) maxTs = t;
    }
    if (maxTs === 0) return [];
    const bucketCount = hours <= 1 ? 6 : 10;
    const spanMs = Math.max(60_000, hours * 3600 * 1000);
    const startTs = maxTs - spanMs;
    const buckets = new Array<number>(bucketCount).fill(0);
    for (const l of scoped) {
      const t = new Date(l.created_at).getTime();
      if (!Number.isFinite(t)) continue;
      const ratio = (t - startTs) / spanMs;
      const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor(ratio * bucketCount)));
      for (const r of l.rewards || []) {
        if (r.name === 'Gems') buckets[idx] += Number(r.amount) || 0;
      }
    }
    return buckets;
  }, [logs, lootScope, activeAccount, hours]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      rarityFilter !== 'ALL' ||
      unitFilter !== 'ALL' ||
      portalKind !== 'ALL' ||
      portalTier !== 'ALL'
  );

  const resetFilters = () => {
    setSearch('');
    setRarityFilter('ALL');
    setUnitFilter('ALL');
    setPortalKind('ALL');
    setPortalTier('ALL');
  };

  return (
    <section className="lg:col-span-8 lg:h-full lg:min-h-0 flex flex-col gap-4">
      {/* Live Match & 6-Unit Team Banner (Ambient Editorial Card) */}
      {(vis.status || vis.units) && (
        <div className="shrink-0 relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0c0c10]/90 backdrop-blur-xl p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {vis.status && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <img
                src={getMapThumbnail(activeAccount.current_map, activeAccount.current_mode)}
                alt=""
                className="w-2/3 h-full object-cover opacity-[0.16] blur-[2px] scale-105"
                style={{
                  WebkitMaskImage:
                    'linear-gradient(to right, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0) 85%)',
                  maskImage:
                    'linear-gradient(to right, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0) 85%)',
                }}
              />
              <div
                className="absolute inset-x-0 bottom-0 h-16"
                style={{
                  backgroundImage:
                    'radial-gradient(ellipse 60% 100% at 30% 100%, rgba(214,174,114,0.08), transparent 70%)',
                }}
              />
            </div>
          )}

          {vis.status ? (
            <div className="relative z-10 flex items-center gap-3.5 min-w-0">
              <div className="relative w-20 h-14 rounded-2xl overflow-hidden shrink-0 border border-white/15 bg-[#08080b] shadow-lg">
                <img
                  src={getMapThumbnail(activeAccount.current_map, activeAccount.current_mode)}
                  alt={activeAccount.current_map || 'Lobby'}
                  width={80}
                  height={56}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
              </div>
              <div className="min-w-0 space-y-1">
                <StatusPill status={activeAccount.live_status} size="sm" />
                <div
                  className="text-base sm:text-lg font-bold tracking-tight text-white truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {activeAccount.current_mode || 'Lobby'}
                </div>
                <div className="text-xs text-zinc-400 truncate">
                  {activeAccount.current_map || 'Main Lobby'}
                </div>
              </div>
            </div>
          ) : (
            <div className="relative z-10 text-xs font-semibold text-zinc-300 tabular-nums">
              ทีมยูนิตที่ใช้งาน ({activeTeam.length} ตัว)
            </div>
          )}

          <div className="relative z-10 flex flex-wrap items-center gap-2">
            {/* 6 Equipped Unit Slots */}
            {vis.units &&
              [1, 2, 3, 4, 5, 6].map((slotNum) => {
                const unit = activeTeam.find((u) => u.slot === slotNum);
                const unitImg = unit ? getUnitPortrait(unit.name) : '';
                const traitImg = unit ? getTraitIcon(unit.trait) : null;
                const cardTheme = unit ? getUnitCardTheme(unit.name, unit.trait) : null;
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
                      cardTheme ? cardTheme.frame : 'border border-white/10 bg-black/30 opacity-45'
                    }`}
                  >
                    <div
                      className="relative w-full h-full rounded-[9.5px] overflow-hidden flex items-center justify-center"
                      style={cardTheme ? { background: cardTheme.innerBg } : undefined}
                    >
                      {unit ? (
                        <>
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
                              width={80}
                              height={80}
                              loading="lazy"
                              className="relative z-10 w-full h-full object-contain object-bottom pt-1"
                            />
                          ) : (
                            <Shield className="relative z-10 w-6 h-6 text-purple-300/80" />
                          )}
                          <div className="absolute inset-x-0 bottom-0 h-9 z-20 bg-gradient-to-t from-black/95 via-black/65 to-transparent pointer-events-none" />
                          {unit.level ? (
                            <span className="absolute top-1 left-1.5 z-30 text-[10px] font-extrabold text-white leading-none tabular-nums [text-shadow:0_1px_3px_#000,0_0_4px_#000]">
                              Lv. {unit.level}
                            </span>
                          ) : null}
                          {traitImg && (
                            <img
                              src={traitImg}
                              alt={unit.trait || 'trait'}
                              width={16}
                              height={16}
                              loading="lazy"
                              className="absolute top-1 right-1 z-30 w-4 h-4 object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,1)]"
                            />
                          )}
                          {unit.cost ? (
                            <span className="absolute bottom-4 right-1.5 z-30 text-[10px] font-extrabold text-amber-300 leading-none tabular-nums [text-shadow:0_1px_2px_#000]">
                              {unit.cost} ¥
                            </span>
                          ) : null}
                          <span className="absolute bottom-0.5 inset-x-1 z-30 text-center text-[10px] font-bold text-white truncate leading-tight [text-shadow:0_1px_3px_#000,0_0_4px_#000]">
                            {unit.name}
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] text-zinc-400">ว่าง</span>
                      )}
                    </div>
                  </div>
                );
              })}

            {/* Live Wave Badge */}
            {vis.status && (
              <div className="w-[74px] h-[74px] sm:w-20 sm:h-20 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-inset)] flex flex-col items-center justify-center shrink-0 text-center">
                <div className="flex items-center justify-center gap-0.5 text-[10px] text-zinc-400 leading-none">
                  <Waves className="w-3 h-3" />
                  <span>เวฟ</span>
                </div>
                <div className="text-xl font-bold text-white leading-tight mt-0.5 tabular-nums">
                  {activeAccount.current_wave && activeAccount.current_wave !== '-'
                    ? activeAccount.current_wave.replace(/Wave\s*/i, '')
                    : '-'}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Unified Hairline KPI Strip — promotes real earned rates instead of showing 0s */}
      {(vis.status ||
        (vis.currencies && (vis.curSet.has('gems') || vis.curSet.has('pearls'))) ||
        vis.history) && (() => {
        const denom = Math.max(1, activeBotRunStats.denominator || 1);
        const topEarned = activeBotRunStats.sortedLoot.slice(0, 2);
        const showGemsRate = analytics.gemsPerHr > 0 || topEarned.length === 0;
        const showPearlsRate = analytics.pearlsPerHr > 0 || topEarned.length < 2;
        const slotA = showGemsRate ? null : topEarned[0];
        const slotB = showPearlsRate ? null : (showGemsRate ? topEarned[0] : topEarned[1]);
        const hasSpark = gemsSparkline.some((v) => v > 0);
        return (
          <div className="shrink-0 rounded-3xl border border-white/[0.08] bg-[#0c0c10]/85 backdrop-blur-xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06] overflow-hidden">
            {vis.status && (
              <div className="px-4 py-3.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                  <span>บอทออนไลน์</span>
                  <Bot className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-xl font-bold text-white tabular-nums">
                  {analytics.onlineCount}{' '}
                  <span className="text-xs font-normal text-zinc-500">/ {accountsLength}</span>
                </div>
              </div>
            )}

            {vis.currencies && vis.curSet.has('gems') && (
              slotA ? (
                <div className="px-4 py-3.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 mb-1">
                    <span className="truncate">{formatRewardDisplayName(slotA.name)} / ตา</span>
                  </div>
                  <div className="text-xl font-bold text-white flex flex-wrap items-baseline gap-1.5 tabular-nums">
                    <span>{Math.round(slotA.amount / denom).toLocaleString()}</span>
                    <span className="text-[10px] font-medium text-emerald-300/90">
                      +{slotA.amount.toLocaleString()}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="px-4 py-3.5">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                    <span>Gems / ชม.</span>
                    <img
                      src="/icons/gems.webp"
                      alt="Gems"
                      width={14}
                      height={14}
                      className="w-3.5 h-3.5 object-contain opacity-85"
                    />
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <div className="text-xl font-bold text-white flex flex-wrap items-baseline gap-1.5 tabular-nums">
                      <span>{analytics.gemsPerHr.toLocaleString()}</span>
                      {analytics.gemsPerRun > 0 && (
                        <span className="text-[11px] font-medium text-emerald-300">
                          +{analytics.gemsPerRun}/ตา
                        </span>
                      )}
                    </div>
                    {hasSpark && (
                      <Sparkline
                        data={gemsSparkline}
                        width={52}
                        height={20}
                        stroke="rgba(255,255,255,0.85)"
                        ariaLabel="แนวโน้ม Gems ต่อชั่วโมง"
                        className="shrink-0"
                      />
                    )}
                  </div>
                </div>
              )
            )}

            {vis.currencies && vis.curSet.has('pearls') && (
              slotB ? (
                <div className="px-4 py-3.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 mb-1">
                    <span className="truncate">{formatRewardDisplayName(slotB.name)} / ตา</span>
                  </div>
                  <div className="text-xl font-bold text-white flex flex-wrap items-baseline gap-1.5 tabular-nums">
                    <span>{Math.round(slotB.amount / denom).toLocaleString()}</span>
                    <span className="text-[10px] font-medium text-amber-200/90">
                      +{slotB.amount.toLocaleString()}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="px-4 py-3.5">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                    <span>Pearls / ชม.</span>
                    <img
                      src="/icons/pearls.png"
                      alt="Pearls"
                      width={14}
                      height={14}
                      className="w-3.5 h-3.5 object-contain opacity-85"
                    />
                  </div>
                  <div className="text-xl font-bold text-white flex flex-wrap items-baseline gap-1.5 tabular-nums">
                    <span>{analytics.pearlsPerHr.toLocaleString()}</span>
                    {analytics.pearlsPerRun > 0 && (
                      <span className="text-[11px] font-medium text-zinc-300">
                        +{analytics.pearlsPerRun}/ตา
                      </span>
                    )}
                  </div>
                </div>
              )
            )}

            {vis.history && (
              <div className="px-4 py-3.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                  <span>เฉลี่ยต่อรอบ</span>
                  <Clock className="w-3.5 h-3.5 text-zinc-300" />
                </div>
                <div className="text-xl font-bold text-white flex flex-wrap items-baseline gap-1.5 tabular-nums">
                  <span>{formatDuration(analytics.avgSec)}</span>
                  {analytics.totalRuns > 0 && (
                    <span className="text-[11px] font-normal text-zinc-500">
                      ({analytics.totalRuns} ตา)
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Primary Mode Switch (4 Primary Tabs) + Sub-Category Strip + Filters */}
      {allowedInventoryTabs.length > 0 && (
        <div className="shrink-0 rounded-3xl border border-white/[0.08] bg-[#0c0c10]/85 backdrop-blur-xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="หมวดคลังหลัก"
            >
              {primaryTabs.map((t, idx) => {
                const isSelected = activePrimaryTab === t.id;
                return (
                  <button
                    key={t.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setInventoryTab(t.target)}
                    onKeyDown={(e) => handlePrimaryTabKeyDown(e, idx)}
                    aria-selected={isSelected}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer border tabular-nums ${
                      isSelected
                        ? 'bg-white text-zinc-950 border-white shadow-[0_6px_20px_-8px_rgba(255,255,255,0.35)]'
                        : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-zinc-100 hover:border-white/[0.16]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {inventoryTab === 'units' && (
                <select
                  value={unitSort}
                  onChange={(e) => setUnitSort(e.target.value as UnitSortKey)}
                  aria-label="เรียงลำดับยูนิต"
                  className="px-2.5 py-1.5 text-xs rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] text-zinc-100"
                >
                  <option value="rarity">เรียง: ความหายาก</option>
                  <option value="level">เรียง: เลเวลสูงสุด</option>
                  <option value="amount">เรียง: จำนวนมากสุด</option>
                  <option value="name">เรียง: ชื่อ A-Z</option>
                </select>
              )}

              {isBagTab && (
                <select
                  value={itemSort}
                  onChange={(e) => setItemSort(e.target.value as ItemSortKey)}
                  aria-label="เรียงลำดับไอเทม"
                  className="px-2.5 py-1.5 text-xs rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] text-zinc-100"
                >
                  <option value="amount">เรียง: จำนวนมากสุด</option>
                  <option value="rarity">เรียง: ความหายาก</option>
                  <option value="name">เรียง: ชื่อ A-Z</option>
                </select>
              )}

              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาของที่ได้ / ยูนิต / ไอเทม..."
                  aria-label="ค้นหาของที่ได้ ยูนิต หรือไอเทม"
                  className="w-full sm:w-56 pl-8 pr-7 py-1.5 text-xs rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] focus:border-[var(--ember-1)] text-zinc-100"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="ล้างคำค้นหา"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Compact Horizontal Scrollable Sub-Category Strip inside Bag (hides 0-count buckets) */}
          {isBagTab && (
            <div
              className="flex flex-nowrap items-center gap-1.5 overflow-x-auto kage-scroll pt-2 border-t border-white/5 pb-0.5"
              role="group"
              aria-label="หมวดหมู่ไอเทมในกระเป๋า"
            >
              <button
                type="button"
                aria-pressed={inventoryTab === 'all'}
                onClick={() => setInventoryTab('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer shrink-0 tabular-nums ${
                  inventoryTab === 'all'
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                ทั้งหมด ({allBotItems.length})
              </button>
              {visibleBagSubTabs.map((sub) => {
                const active = inventoryTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setInventoryTab(sub.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer shrink-0 tabular-nums ${
                      active
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {sub.label} ({categoryCounts[sub.id]})
                  </button>
                );
              })}
            </div>
          )}

          {inventoryTab === 'gained' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="โหมดดูของที่ได้">
                {(
                  [
                    { id: 'total', label: `รวม (${activeBotRunStats.runCount})` },
                    { id: 'latest', label: 'ล่าสุด' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={lootViewMode === m.id}
                    onClick={() => setLootViewMode(m.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer tabular-nums ${
                      lootViewMode === m.id
                        ? 'bg-white/[0.12] text-white'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
                <span className="h-3.5 w-px bg-white/[0.08] mx-1" aria-hidden="true" />
                {(
                  [
                    { id: 'bot', label: activeAccount.bot_name },
                    { id: 'all', label: 'ทุกบอท' },
                  ] as const
                ).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    aria-pressed={lootScope === sc.id}
                    onClick={() => setLootScope(sc.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                      lootScope === sc.id
                        ? 'bg-white/[0.12] text-white'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
                {activeBotRunStats.sortedLoot.length > 0 && (
                  <>
                    <span className="h-3.5 w-px bg-white/[0.08] mx-1 hidden sm:inline-block" aria-hidden="true" />
                    {(
                      [
                        { id: 'all', label: 'ทุกหมวด' },
                        { id: 'currency', label: `สกุลเงิน (${lootCategoryCounts.currency})` },
                        { id: 'item', label: `ไอเทม (${lootCategoryCounts.item})` },
                        { id: 'unit', label: `ยูนิต (${lootCategoryCounts.unit})` },
                      ] as const
                    )
                      .filter((cat) => cat.id === 'all' || lootCategoryCounts[cat.id] > 0)
                      .map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={lootCategory === cat.id}
                          onClick={() => setLootCategory(cat.id)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer tabular-nums ${
                            lootCategory === cat.id
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="ช่วงเวลาของที่ได้">
                {[1, 24, 168].map((h) => (
                  <button
                    key={h}
                    type="button"
                    aria-pressed={hours === h}
                    onClick={() => setHours(h)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                      hours === h
                        ? 'bg-white text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    {h === 1 ? '1 ชม.' : h === 24 ? '24 ชม.' : '7 วัน'}
                  </button>
                ))}
                {vis.history && (
                  <button
                    type="button"
                    onClick={onOpenHistory}
                    className="text-[11px] text-zinc-400 hover:text-white ml-1.5 cursor-pointer font-medium"
                  >
                    ทุกรอบ →
                  </button>
                )}
              </div>
            </div>
          )}

          {inventoryTab === 'units' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="กรองยูนิต">
                {(
                  [
                    { id: 'ALL', label: `ทั้งหมด (${unitStats.unique})` },
                    { id: 'shiny', label: `✦ Shiny (${unitStats.shiny})` },
                    { id: 'trait', label: `มี Trait (${unitStats.withTrait})` },
                    { id: 'equipped', label: 'กำลังใส่' },
                  ] as const
                ).map((uf) => (
                  <button
                    key={uf.id}
                    type="button"
                    aria-pressed={unitFilter === uf.id}
                    onClick={() => setUnitFilter(uf.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer tabular-nums ${
                      unitFilter === uf.id
                        ? 'bg-white text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    {uf.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-zinc-500">
                คลิกการ์ดเพื่อดู Shiny / Trait แยกตัว
              </span>
            </div>
          )}

          {inventoryTab !== 'team' && (
            <div
              className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-white/[0.05]"
              role="group"
              aria-label="กรองตามความหายาก"
            >
              {(inventoryTab === 'units'
                ? (['ALL', 'Secret', 'Exclusive', 'Mythic', 'Legendary', 'Epic', 'Rare'] as const)
                : (['ALL', 'Secret', 'Mythic', 'Legendary', 'Epic', 'Rare'] as const)
              ).map((r) => {
                const isActive = rarityFilter === r;
                const dotColor =
                  r === 'Secret'
                    ? 'bg-rose-400'
                    : r === 'Exclusive'
                    ? 'bg-cyan-400'
                    : r === 'Mythic'
                    ? 'bg-violet-400'
                    : r === 'Legendary'
                    ? 'bg-amber-400'
                    : r === 'Epic'
                    ? 'bg-indigo-400'
                    : r === 'Rare'
                    ? 'bg-sky-400'
                    : '';
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRarityFilter(r)}
                    aria-pressed={isActive}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    {r !== 'ALL' && (
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-zinc-950' : dotColor}`}
                      />
                    )}
                    {r === 'ALL' ? 'ทุกระดับ' : r}
                  </button>
                );
              })}
            </div>
          )}

          {inventoryTab === 'portals' && (
            <div className="space-y-2 pt-2 border-t border-white/5">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="ชนิดประตู">
                {['ALL', 'Eclipse', 'Explosion', 'Alien', 'Puppet', 'Shibuya', 'Sky', 'Demon'].map(
                  (kind) => (
                    <button
                      key={kind}
                      type="button"
                      aria-pressed={portalKind === kind}
                      onClick={() => setPortalKind(kind)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        portalKind === kind
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {kind === 'ALL' ? 'ทุกชนิด' : kind}
                    </button>
                  )
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="ระดับ Tier ประตู">
                {['ALL', 'T10', 'T9', 'T8', 'T7', 'T6', 'T5', 'T4', 'T3', 'T0'].map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    aria-pressed={portalTier === tier}
                    onClick={() => setPortalTier(tier)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer tabular-nums ${
                      portalTier === tier
                        ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                        : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-400 hover:text-zinc-200'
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
      <div
        role="tabpanel"
        className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto kage-scroll pr-1 space-y-4 pb-2"
      >
        {allowedInventoryTabs.length > 0 &&
          (inventoryTab === 'gained' ? (
            displayedLoot.length > 0 ? (
              <div
                key={`gained-${lootScope}-${lootViewMode}-${lootCategory}-${rarityFilter}-${hours}-${activeAccount.id}`}
                className="awge-view-enter grid grid-cols-2 sm:grid-cols-3 gap-3.5"
              >
                {displayedLoot.map((item, idx) => {
                  const style = getRarityStyle(item.rarity, item.name);
                  const icon = getRewardIcon(item);
                  const denom = Math.max(1, activeBotRunStats.denominator || 1);
                  const avg = item.amount / denom;
                  const avgStr = avg >= 10 ? Math.round(avg).toLocaleString() : avg.toFixed(1);
                  const dropPct = Math.min(100, Math.round((item.runsWithDrop / denom) * 100));
                  return (
                    <div
                      key={`${item.name}-${idx}`}
                      style={{ animationDelay: `${Math.min(idx * 35, 245)}ms` }}
                      className="awge-card group relative overflow-hidden rounded-3xl p-4 flex flex-col justify-between min-h-[164px] hover:-translate-y-1 animate-fade-slide"
                    >
                      <div className="relative z-10 flex items-center justify-between gap-2 tabular-nums">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300">
                          {lootViewMode === 'latest' ? 'ตาล่าสุด' : `${avgStr}/ตา`}
                        </span>
                        <span className="text-xs font-bold text-white">
                          +{item.amount.toLocaleString()}
                        </span>
                      </div>

                      <div className="relative flex items-center justify-center py-3">
                        {/* Subtle radial floating spotlight halo */}
                        <div
                          aria-hidden="true"
                          className="absolute w-16 h-16 rounded-full bg-white/[0.06] blur-xl opacity-70 group-hover:opacity-100 transition-opacity"
                        />
                        {icon ? (
                          <img
                            src={icon}
                            alt={formatRewardDisplayName(item.name)}
                            width={64}
                            height={64}
                            loading="lazy"
                            className={`relative w-14 h-14 sm:w-16 sm:h-16 drop-shadow-[0_14px_24px_rgba(0,0,0,0.8)] transition-transform duration-300 group-hover:scale-105 ${
                              icon.includes('dawn_coin')
                                ? 'rounded-full object-cover'
                                : 'rounded-xl object-contain'
                            }`}
                          />
                        ) : item.name.toLowerCase().includes('cand') ? (
                          <div className="relative w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-fuchsia-300 transition-transform duration-300 group-hover:scale-105">
                            <Candy className="w-7 h-7" />
                          </div>
                        ) : item.name.toLowerCase().includes('ticket') ? (
                          <div className="relative w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-amber-300 transition-transform duration-300 group-hover:scale-105">
                            <Ticket className="w-7 h-7" />
                          </div>
                        ) : (
                          <Sparkles className={`relative w-9 h-9 ${style.text}`} />
                        )}
                      </div>

                      <div className="relative z-10">
                        <div className="text-xs font-semibold text-white truncate">
                          {formatRewardDisplayName(item.name)}
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1 tabular-nums">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-zinc-400 truncate">
                            <span
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                style.label === 'Secret'
                                  ? 'bg-rose-400'
                                  : style.label === 'Mythic'
                                  ? 'bg-violet-400'
                                  : style.label === 'Legendary'
                                  ? 'bg-amber-400'
                                  : style.label === 'Epic'
                                  ? 'bg-indigo-400'
                                  : style.label === 'Rare'
                                  ? 'bg-sky-400'
                                  : 'bg-zinc-500'
                              }`}
                            />
                            <span className="truncate">
                              {getLootCategoryLabel(item)} · {style.label}
                            </span>
                          </span>
                          <span className="text-[10px] text-zinc-500 font-medium shrink-0">
                            {lootViewMode === 'latest'
                              ? activeBotRunStats.latestRun?.map_name || 'Latest'
                              : `${item.runsWithDrop}/${denom} ตา (${dropPct}%)`}
                          </span>
                        </div>
                      </div>

                      {/* 2px Drop Consistency Micro-Bar */}
                      {lootViewMode !== 'latest' && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-[2px] bg-white/[0.04]"
                        >
                          <div
                            className="h-full bg-white/35 transition-all duration-300"
                            style={{ width: `${dropPct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80 p-6 text-center space-y-2 animate-fade-slide">
                <p className="text-xs font-semibold text-zinc-200">
                  {hasActiveFilters
                    ? 'ไม่พบของที่ได้ตามตัวกรองที่เลือก'
                    : activeBotRunStats.runCount === 0
                    ? 'ยังไม่มีรอบที่จบบันทึกไว้ในช่วงเวลานี้'
                    : 'รอบก่อนหน้ายังไม่มีรายการของดรอป (อัปเดตสคริปต์ MuMu เพื่อเริ่มเทียบของที่ได้ต่อตา)'}
                </p>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="aa-btn !h-8 !px-3 !text-xs"
                  >
                    ล้างตัวกรอง
                  </button>
                ) : (
                  <p className="text-[11px] text-zinc-400">
                    หรือกดแท็บ <strong className="text-zinc-200">กระเป๋า / ยูนิต / ทีม</strong>{' '}
                    ด้านบนเพื่อดูของในกระเป๋าได้ทันที
                  </p>
                )}
              </div>
            )
          ) : inventoryTab === 'units' ? (
            sortedUnits.length > 0 ? (
              <div
                key={`units-${unitFilter}-${rarityFilter}-${unitSort}-${activeAccount.id}`}
                className="awge-view-enter grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3"
              >
                {sortedUnits.map((gu, idx) => {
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
                      onClick={() => onSelectUnitModal(gu)}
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
                            width={160}
                            height={160}
                            loading="lazy"
                            className="relative z-10 w-full h-full object-contain object-bottom pt-3"
                          />
                        ) : (
                          <Shield className="relative z-10 w-9 h-9 mb-8 text-purple-300/80" />
                        )}
                        <div className="absolute inset-x-0 bottom-0 h-16 z-20 bg-gradient-to-t from-black/95 via-black/65 to-transparent pointer-events-none" />

                        <div className="absolute top-1.5 left-1.5 z-30 flex flex-col gap-1 items-start">
                          {gu.equippedCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/90 text-black text-[10px] font-extrabold leading-none shadow">
                              EQUIP
                            </span>
                          )}
                          {gu.bestLevel ? (
                            <span className="text-[10px] font-extrabold text-white leading-none tabular-nums [text-shadow:0_1px_3px_#000]">
                              Lv.{gu.bestLevel}
                            </span>
                          ) : null}
                          {gu.shinyAmount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-400/90 text-zinc-950 text-[10px] font-black leading-none shadow">
                              ✦ SHINY
                            </span>
                          )}
                        </div>

                        <div className="absolute top-1.5 right-1.5 z-30 flex flex-col items-end gap-1">
                          <span className="px-1.5 py-0.5 rounded-md bg-black/75 border border-white/15 text-white text-[10px] font-bold leading-none tabular-nums">
                            x{gu.totalAmount}
                          </span>
                          {traitImg && (
                            <img
                              src={traitImg}
                              alt={gu.primaryTraitName || 'trait'}
                              title={gu.primaryTraitName || undefined}
                              width={20}
                              height={20}
                              loading="lazy"
                              className="w-5 h-5 object-contain drop-shadow-[0_1px_4px_rgba(0,0,0,1)]"
                            />
                          )}
                        </div>

                        <div className="absolute bottom-1 inset-x-1.5 z-30 text-center">
                          <div className="text-[11px] font-extrabold text-white leading-tight truncate [text-shadow:0_1.5px_3px_#000,0_0_6px_#000]">
                            {gu.name}
                          </div>
                          <div className="text-[10px] font-semibold text-zinc-200 leading-tight">
                            {gu.rarity}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80 p-6 text-center space-y-2">
                <p className="text-xs text-zinc-200 font-semibold">
                  {activeCollectionUnits.length === 0
                    ? 'ยังไม่มีข้อมูลยูนิตทั้งหมดจากบอทนี้'
                    : 'ไม่พบยูนิตที่ตรงกับตัวกรอง'}
                </p>
                {activeCollectionUnits.length > 0 && hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="aa-btn !h-8 !px-3 !text-xs"
                  >
                    ล้างตัวกรอง
                  </button>
                ) : activeCollectionUnits.length === 0 ? (
                  <p className="text-[11px] text-zinc-400">
                    รันสคริปต์เวอร์ชันล่าสุด (หลังอัปเดต) ใน MuMu เพื่อให้บอทดึงยูนิตทั้งคลังขึ้นมาอัตโนมัติครับ
                  </p>
                ) : null}
              </div>
            )
          ) : inventoryTab === 'team' ? (
            activeTeam.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                {activeTeam.map((unit) => {
                  const cardTheme = getUnitCardTheme(unit.name, unit.trait);
                  const traitImg = getTraitIcon(unit.trait);
                  const teamImg = getUnitPortrait(unit.name);
                  return (
                    <div
                      key={unit.slot}
                      className={`aspect-square rounded-2xl transition-transform hover:-translate-y-1 animate-fade-slide ${cardTheme.frame}`}
                    >
                      <div
                        className="relative w-full h-full rounded-[13px] overflow-hidden flex items-end justify-center"
                        style={{ background: cardTheme.innerBg }}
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
                            width={160}
                            height={160}
                            loading="lazy"
                            className="relative z-10 w-full h-full object-contain object-bottom pt-2"
                          />
                        ) : (
                          <Shield className="relative z-10 w-10 h-10 mb-8 text-purple-300/80" />
                        )}
                        <div className="absolute inset-x-0 bottom-0 h-14 z-20 bg-gradient-to-t from-black/95 via-black/65 to-transparent pointer-events-none" />
                        {unit.level ? (
                          <span className="absolute top-2 left-2 z-30 text-[11px] font-extrabold text-white tabular-nums [text-shadow:0_1px_3px_#000]">
                            Lv. {unit.level}
                          </span>
                        ) : null}
                        {traitImg && (
                          <img
                            src={traitImg}
                            alt={unit.trait || 'trait'}
                            width={20}
                            height={20}
                            loading="lazy"
                            className="absolute top-2 right-2 z-30 w-5 h-5 object-contain drop-shadow-[0_1px_4px_rgba(0,0,0,1)]"
                          />
                        )}
                        {unit.cost ? (
                          <span className="absolute bottom-6 right-2 z-30 text-[11px] font-extrabold text-amber-300 tabular-nums [text-shadow:0_1px_3px_#000]">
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
              <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80 p-5 text-center space-y-1">
                <p className="text-xs text-zinc-300">
                  ยังไม่มีข้อมูลทีมยูนิตจากบอทนี้ (รันสคริปต์เวอร์ชันล่าสุดเพื่อซิงค์ทีม 6 ตัว)
                </p>
              </div>
            )
          ) : activeItems.length > 0 ? (
            <div
              key={`${inventoryTab}-${rarityFilter}-${portalKind}-${portalTier}-${itemSort}-${activeAccount.id}`}
              className="awge-view-enter grid grid-cols-2 sm:grid-cols-3 gap-3.5"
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
                const modsLabel = formatItemMods(item);
                const dotColor =
                  style.label === 'Secret'
                    ? 'bg-rose-400'
                    : style.label === 'Mythic'
                    ? 'bg-violet-400'
                    : style.label === 'Legendary'
                    ? 'bg-amber-400'
                    : style.label === 'Epic'
                    ? 'bg-indigo-400'
                    : style.label === 'Rare'
                    ? 'bg-sky-400'
                    : 'bg-zinc-500';
                return (
                  <div
                    key={`${item.name}-${idx}`}
                    style={{ animationDelay: `${Math.min(idx * 25, 240)}ms` }}
                    className="awge-card group relative overflow-hidden rounded-3xl p-4 flex flex-col justify-between min-h-[164px] hover:-translate-y-1 animate-fade-slide"
                  >
                    <div className="relative z-10 flex items-center justify-between gap-2 tabular-nums">
                      {tierTag ? (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/[0.08] text-amber-200">
                          {tierTag}
                        </span>
                      ) : catBadge ? (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/[0.05] text-zinc-400">
                          {catBadge}
                        </span>
                      ) : (
                        <span />
                      )}
                      <div className="flex items-center gap-1.5">
                        {item.hearts ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-200">
                            <Heart className="w-2.5 h-2.5 fill-rose-400 text-rose-400" />
                            {item.hearts}
                          </span>
                        ) : null}
                        <span className="text-xs font-bold text-white">
                          x{item.amount.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="relative flex items-center justify-center py-3">
                      <div
                        aria-hidden="true"
                        className="absolute w-16 h-16 rounded-full bg-white/[0.05] blur-xl opacity-70 group-hover:opacity-100 transition-opacity"
                      />
                      {icon ? (
                        <img
                          src={icon}
                          alt={item.name}
                          width={64}
                          height={64}
                          loading="lazy"
                          className={`relative w-14 h-14 sm:w-16 sm:h-16 drop-shadow-[0_14px_24px_rgba(0,0,0,0.8)] transition-transform duration-300 group-hover:scale-105 ${
                            icon.includes('dawn_coin')
                              ? 'rounded-full object-cover'
                              : 'rounded-xl object-contain'
                          }`}
                        />
                      ) : (
                        <Sparkles className={`relative w-9 h-9 ${style.text}`} />
                      )}
                    </div>

                    <div className="relative z-10">
                      <div className="text-xs font-semibold text-white truncate">{item.name}</div>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-zinc-400">
                          <span
                            aria-hidden="true"
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`}
                          />
                          {style.label}
                        </span>
                        <div className="flex items-center gap-1.5 truncate">
                          {modsLabel ? (
                            <span className="text-[10px] font-medium text-amber-200/85">
                              {modsLabel}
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
              className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80 p-5 text-center space-y-2 animate-fade-slide"
            >
              <p className="text-xs text-zinc-300">
                {hasActiveFilters
                  ? 'ไม่พบไอเทมที่ตรงกับตัวกรอง'
                  : inventoryTab === 'portals'
                  ? 'ยังไม่มี Portal ที่ตรงกับเงื่อนไข (เปิดหน้า Items ใน Lobby เพื่อให้บอทซิงค์รายการพอร์ทัล)'
                  : 'ยังไม่มีรายการไอเทมจากบอทนี้ (ระบบจะซิงค์เมื่อเปิดกระเป๋า Items หรือจบ Dungeon Room)'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="aa-btn !h-8 !px-3 !text-xs"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          ))}

        {/* Quick Recent Runs Preview */}
        {vis.history && (
          <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/85 overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--color-border-subtle)] flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200 flex items-center gap-2 tabular-nums">
                <Activity className="w-4 h-4 text-[var(--ember-1)]" />
                รอบล่าสุด ({logs.slice(0, 5).length})
              </h2>
              <button
                type="button"
                onClick={onOpenHistory}
                className="text-xs text-[var(--ember-soft)] hover:text-white cursor-pointer"
              >
                ดูทั้งหมด →
              </button>
            </div>
            <div className="divide-y divide-white/5">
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
                    {(log.rewards || [])
                      .filter((r) => !isJunkReward(r))
                      .map((r, i) => {
                        const icon = getRewardIcon(r);
                        const st = getRarityStyle(r.rarity, r.name);
                        return (
                          <span
                            key={i}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] tabular-nums ${st.badge}`}
                          >
                            {icon && (
                              <img
                                src={icon}
                                alt={r.name}
                                width={14}
                                height={14}
                                loading="lazy"
                                className="w-3.5 h-3.5 rounded object-contain"
                              />
                            )}
                            <span>{r.name}</span>
                            <strong>+{r.amount.toLocaleString()}</strong>
                          </span>
                        );
                      })}
                    <span className="text-zinc-400 ml-1 tabular-nums">
                      {timeAgo(log.created_at)}
                    </span>
                  </div>
                </div>
              ))}
              {logs.length === 0 && (
                <div className="p-6 text-center text-xs text-zinc-400">
                  ยังไม่มีประวัติการจบรอบ
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
