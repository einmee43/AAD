'use client';

import { useMemo } from 'react';
import {
  Activity,
  Bot,
  Clock,
  Heart,
  Search,
  Shield,
  Sparkles,
  Waves,
} from 'lucide-react';
import {
  CATEGORY_LABEL_TH,
  formatDuration,
  formatItemMods,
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
  theme: 'kage' | 'mono';
  activeTeam: TeamUnit[];
  activeCollectionUnits: CollectionUnit[];
  groupedUnits: GroupedCollectionUnit[];
  unitStats: { total: number; unique: number; shiny: number; withTrait: number };
  allBotItems: RewardItem[];
  categoryCounts: Record<ItemCategoryTab, number>;
  logs: RunLog[];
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

export default function InventoryPanel({
  activeAccount,
  accountsLength,
  vis,
  theme,
  activeTeam,
  activeCollectionUnits,
  groupedUnits,
  unitStats,
  allBotItems,
  categoryCounts,
  logs,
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
  // Memoized filtered inventory items for active bot
  const activeItems = useMemo(() => {
    const base =
      inventoryTab === 'all'
        ? allBotItems
        : inventoryTab === 'gained' || inventoryTab === 'units' || inventoryTab === 'team'
        ? []
        : allBotItems.filter((it) => getItemCategoryBucket(it) === inventoryTab);

    return base.filter((it) => {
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
  }, [allBotItems, inventoryTab, rarityFilter, portalKind, portalTier, search]);

  return (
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
                  width={80}
                  height={48}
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
                              width={16}
                              height={16}
                              loading="lazy"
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

            {/* Live Wave Badge */}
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
                <span className="text-xs font-normal text-zinc-500">/ {accountsLength}</span>
              </div>
            </div>
          )}

          {vis.currencies && vis.curSet.has('gems') && (
            <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-3.5">
              <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                <span>Gems / ชม.</span>
                <img src="/icons/gems.webp" alt="Gems" width={16} height={16} className="w-4 h-4 object-contain" />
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
                <img src="/icons/pearls.png" alt="Pearls" width={16} height={16} className="w-4 h-4 object-contain" />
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

      {/* Primary Mode Switch + Filters */}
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
                    type="button"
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
                {vis.history && (
                  <button
                    type="button"
                    onClick={onOpenHistory}
                    className="text-[11px] text-red-300 hover:text-white ml-1 cursor-pointer font-medium"
                  >
                    ดูทุกรอบ →
                  </button>
                )}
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
            <div
              className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/5"
              role="group"
              aria-label="กรองตามความหายาก"
            >
              {(inventoryTab === 'units'
                ? (['ALL', 'Secret', 'Exclusive', 'Mythic', 'Legendary', 'Epic', 'Rare'] as const)
                : (['ALL', 'Secret', 'Mythic', 'Legendary', 'Epic', 'Rare'] as const)
              ).map((r) => (
                <button
                  key={r}
                  type="button"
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
                {['ALL', 'Eclipse', 'Explosion', 'Alien', 'Puppet', 'Shibuya', 'Sky', 'Demon'].map(
                  (kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setPortalKind(kind)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        portalKind === kind
                          ? 'bg-red-500/25 border-red-400/60 text-red-100'
                          : 'bg-black/35 border-white/10 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {kind === 'ALL' ? 'ทุกชนิด' : kind}
                    </button>
                  )
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {['ALL', 'T10', 'T9', 'T8', 'T7', 'T6', 'T5', 'T4', 'T3', 'T0'].map((tier) => (
                  <button
                    key={tier}
                    type="button"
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
        {allowedInventoryTabs.length > 0 &&
          (inventoryTab === 'gained' ? (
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
                  const avgStr = avg >= 10 ? Math.round(avg).toLocaleString() : avg.toFixed(1);
                  const dropPct = Math.round((item.runsWithDrop / denom) * 100);
                  return (
                    <div
                      key={`${item.name}-${idx}`}
                      style={{ animationDelay: `${Math.min(idx * 30, 240)}ms` }}
                      className={`rounded-2xl border p-4 flex flex-col justify-between min-h-[156px] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.01] animate-fade-slide ${style.card}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200">
                          {lootViewMode === 'latest' ? 'ตาล่าสุด' : `${avgStr}/ตา`}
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
                            width={64}
                            height={64}
                            loading="lazy"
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
                        <div className="text-xs font-bold text-white truncate">{item.name}</div>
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
                  หรือกดแท็บ <strong className="text-zinc-200">กระเป๋า / ยูนิต / ประตู</strong>{' '}
                  ด้านบนเพื่อดูของในกระเป๋าได้ทันที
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
                        <div className="absolute inset-x-0 bottom-0 h-14 z-20 bg-gradient-to-t from-black/95 via-black/55 to-transparent pointer-events-none" />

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

                        <div className="absolute top-1.5 right-1.5 z-30 flex flex-col items-end gap-1">
                          <span className="px-1.5 py-0.5 rounded-md bg-black/75 border border-white/15 text-white text-[10px] font-bold leading-none">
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
                            width={20}
                            height={20}
                            loading="lazy"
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
                const modsLabel = formatItemMods(item);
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
                          width={64}
                          height={64}
                          loading="lazy"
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
                      <div className="text-xs font-bold text-white truncate">{item.name}</div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className={`text-[11px] font-medium ${style.text}`}>
                          {style.label}
                        </span>
                        <div className="flex items-center gap-1.5 truncate">
                          {modsLabel ? (
                            <span className="text-[10px] font-medium text-amber-300/90">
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
                type="button"
                onClick={onOpenHistory}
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
                    {(log.rewards || [])
                      .filter((r) => !isJunkReward(r))
                      .map((r, i) => {
                        const icon = getRewardIcon(r);
                        const st = getRarityStyle(r.rarity, r.name);
                        return (
                          <span
                            key={i}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] ${st.badge}`}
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
  );
}
