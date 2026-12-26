'use client';

import dynamic from 'next/dynamic';
import {
  Candy,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  KeyRound,
  Layers,
  Swords,
} from 'lucide-react';
import StatusPill from '@/components/ui/StatusPill';
import {
  formatCompact,
  formatDuration,
  formatResetCountdown,
  timeAgo,
  type Account,
  type BattlePassInfo,
  type DashboardVisibility,
  type TowerInfo,
} from '@/lib/aaHelpers';

const AvatarStage3D = dynamic(() => import('@/components/AvatarStage3D'), {
  ssr: false,
  loading: () => (
    <div className="h-72 my-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)]/80 flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[var(--color-border-subtle)] border-t-[var(--ember-1)] animate-spin" />
    </div>
  ),
});

interface ProfileSidebarProps {
  accounts?: Account[];
  activeAccount: Account;
  accountsLength: number;
  selectedIdx: number;
  onSelectBot?: (idx: number) => void;
  onPrevBot: () => void;
  onNextBot: () => void;
  vis: DashboardVisibility;
  hasRightColumn: boolean;
  shareToken?: string;
  fallbackAvatarUrl?: string | null;
  level: number;
  xp: number;
  maxXp: number;
  xpPct: number;
  activeCurrencies: Record<string, unknown>;
  activeTraitRerolls: number;
  activeTotalRerolls: number;
  activeStarRemnants: number;
  activeStarRemLimited: number;
  activeStarRemRegular: number;
  activeBattlePass: BattlePassInfo | null;
  activeTower: TowerInfo | null;
  analytics: {
    totalSec: number;
    winrate: number;
    totalRuns: number;
  };
  analyticsScopeLabel?: string;
  onOpenBattlePass: () => void;
}

export default function ProfileSidebar({
  accounts = [],
  activeAccount,
  accountsLength,
  selectedIdx,
  onSelectBot,
  onPrevBot,
  onNextBot,
  vis,
  hasRightColumn,
  shareToken,
  fallbackAvatarUrl,
  level,
  xp,
  maxXp,
  xpPct,
  activeCurrencies,
  activeTraitRerolls,
  activeTotalRerolls,
  activeStarRemnants,
  activeStarRemLimited,
  activeStarRemRegular,
  activeBattlePass,
  activeTower,
  analytics,
  analyticsScopeLabel = 'สถิติบอทนี้',
  onOpenBattlePass,
}: ProfileSidebarProps) {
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
  const stadiumCandies = Number(
    activeCurrencies['Stadium Candies'] ?? activeCurrencies['HalloweenCandies'] ?? 0
  );
  const hasArena =
    typeof activeTower?.arena_floor === 'number' ||
    typeof activeTower?.arena_best === 'number' ||
    Boolean(activeTower?.active_arena_floor);
  const isJunkTowerText = (val?: string | null) => {
    if (!val) return true;
    const low = val.trim().toLowerCase();
    return low === '' || low === '???' || low === 'placeholder' || low.startsWith('loading');
  };
  const cleanEventWorld = !isJunkTowerText(activeTower?.event_world)
    ? activeTower?.event_world
    : null;
  const cleanEventRankPct = !isJunkTowerText(activeTower?.event_rank_pct)
    ? activeTower?.event_rank_pct
    : null;
  const cleanEventRank = !isJunkTowerText(activeTower?.event_rank)
    ? activeTower?.event_rank
    : null;
  const arenaFloorDisplay = activeTower?.arena_floor ?? activeTower?.arena_best ?? 0;
  const arenaMaxFloor = activeTower?.arena_max_floor ?? 200;
  const arenaClearedMax = arenaFloorDisplay >= arenaMaxFloor;
  const arenaSrCap = activeTower?.arena_sr_cap ?? 25;
  const arenaSrLeft =
    typeof activeTower?.arena_sr === 'number'
      ? Math.max(0, arenaSrCap - activeTower.arena_sr)
      : null;
  const arenaHasDailyBoost =
    typeof activeTower?.arena_keys === 'number' ||
    typeof activeTower?.arena_boost_used === 'boolean' ||
    typeof activeTower?.arena_reset_at === 'number';
  const arenaResetText = formatResetCountdown(activeTower?.arena_reset_at);
  const arenaKeysMax = activeTower?.arena_keys_max ?? 56;
  const arenaBoostLabel = activeTower?.arena_boost_label || 'x3 Candies & Odds';

  return (
    <section
      className={`${
        !hasRightColumn
          ? 'lg:col-span-12 max-w-2xl w-full mx-auto'
          : 'lg:col-span-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start'
      } rounded-3xl border p-5 relative overflow-hidden lg:overflow-y-auto kage-scroll transition-all duration-300 border-white/[0.08] bg-[#0c0c10]/88 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.07)]`}
    >
      {/* Subtle Top Silver Specular Rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-10 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
      />
      {/* Quick Bot Selector Dropdown only when managing 3+ bots (prevents duplicate header for 2 bots) */}
      {accountsLength > 2 && accounts.length > 2 && onSelectBot && (
        <div className="mb-3.5">
          <label htmlFor="profile-bot-select" className="sr-only">
            เลือกบอท
          </label>
          <div className="relative">
            <select
              id="profile-bot-select"
              value={selectedIdx}
              onChange={(e) => onSelectBot(Number(e.target.value))}
              className="w-full appearance-none pl-3 pr-9 py-2 text-xs font-semibold rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] text-zinc-100 hover:border-[var(--color-border-strong)] cursor-pointer transition-colors"
            >
              {accounts.map((acc, idx) => {
                const dot =
                  acc.live_status === 'farming'
                    ? '🟢'
                    : acc.live_status === 'lobby'
                    ? '🟡'
                    : '🔴';
                return (
                  <option key={acc.id} value={idx} className="bg-zinc-950 text-zinc-100">
                    {dot} {acc.bot_name}
                    {acc.roblox_username ? ` (${acc.roblox_username})` : ''}
                  </option>
                );
              })}
            </select>
            <ChevronDown className="w-4 h-4 text-zinc-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-wider uppercase text-white flex items-center gap-2 truncate">
            <Flame className="w-4 h-4 text-[var(--ember-1)] shrink-0" />
            <span className="truncate">{activeAccount.bot_name}</span>
          </div>
          <div className="text-[11px] text-[var(--color-muted)] truncate">
            {activeAccount.roblox_username || 'Roblox Player'}
          </div>
        </div>

        {vis.status && <StatusPill status={activeAccount.live_status} size="md" />}
      </div>

      {/* Real Three.js 3D Avatar Stage & Layered Podium */}
      <AvatarStage3D
        robloxUserId={activeAccount.roblox_user_id}
        fallbackAvatarUrl={fallbackAvatarUrl}
        alt={activeAccount.roblox_username || activeAccount.bot_name}
        shareToken={shareToken}
      />

      {/* Bot Switcher Steppers + Level Badge */}
      <div className="flex items-center justify-center gap-3 my-3">
        <button
          type="button"
          onClick={onPrevBot}
          disabled={accountsLength <= 1}
          className="aa-btn aa-btn--icon"
          aria-label="บอทก่อนหน้า"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="aa-btn aa-btn--level tabular-nums">
          {vis.currencies && vis.curSet.has('level') && level > 0
            ? `LV. ${level}`
            : activeAccount.bot_name}
        </div>

        <button
          type="button"
          onClick={onNextBot}
          disabled={accountsLength <= 1}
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
            <span className="font-semibold text-[var(--ember-soft)] tabular-nums">
              {level > 0
                ? `${xpPct}%`
                : vis.status
                ? activeAccount.current_wave || 'Ready'
                : 'Ready'}
            </span>
          </div>
          <div className="h-2 rounded-full border overflow-hidden bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)]">
            <div
              className="awge-bar-sheen h-full rounded-full bg-gradient-to-r from-zinc-400 via-zinc-100 to-white transition-all duration-700 ease-out"
              style={{ width: `${level > 0 ? xpPct : 100}%` }}
            />
          </div>
          <div className="text-[11px] text-zinc-400 flex justify-between gap-2">
            {vis.status ? (
              <span className="truncate">
                {activeAccount.current_mode || 'Lobby'}{' '}
                {activeAccount.current_map ? `• ${activeAccount.current_map}` : ''}
              </span>
            ) : (
              <span>Level Progress</span>
            )}
            {maxXp > 0 && (
              <span className="shrink-0 tabular-nums">
                {xp.toLocaleString()} / {maxXp.toLocaleString()} XP
              </span>
            )}
          </div>
        </div>
      )}

      {/* Currency & Stats Grid — Calm Uniform Editorial Obsidian */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        {vis.currencies && vis.curSet.has('gems') && (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04] transition-colors p-3 flex items-center gap-2.5">
            <img
              src="/icons/gems.webp"
              alt="Gems"
              width={28}
              height={28}
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] text-zinc-400">Gems</div>
              <div className="text-sm font-semibold text-white truncate tabular-nums">
                {formatCompact(Number(activeCurrencies['Gems'] || 0))}
              </div>
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('pearls') && (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04] transition-colors p-3 flex items-center gap-2.5">
            <img
              src="/icons/pearls.png"
              alt="Summer Pearls"
              width={28}
              height={28}
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] text-zinc-400">Summer Pearls</div>
              <div className="text-sm font-semibold text-white truncate tabular-nums">
                {formatCompact(Number(activeCurrencies['Summer Pearls'] || 0))}
              </div>
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('gold') && (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04] transition-colors p-3 flex items-center gap-2.5">
            <img
              src="/icons/gold.png"
              alt="Gold"
              width={28}
              height={28}
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] text-zinc-400">Gold</div>
              <div className="text-sm font-semibold text-white truncate tabular-nums">
                {Number(activeCurrencies['Gold'] || 0).toLocaleString()}
              </div>
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('dawn') && (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04] transition-colors p-3 flex items-center gap-2.5">
            <img
              src="/icons/dawn_coin.webp"
              alt="Dawn Coins"
              width={28}
              height={28}
              className="w-7 h-7 rounded-full object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] text-zinc-400">Dawn Coins</div>
              <div className="text-sm font-semibold text-white truncate tabular-nums">
                {Number(activeCurrencies['Dawn Coins'] || 0).toLocaleString()}
              </div>
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('candies') && stadiumCandies > 0 && (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04] transition-colors p-3 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white/[0.06] flex items-center justify-center text-fuchsia-300 shrink-0">
              <Candy className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-zinc-400">Stadium Candies</div>
              <div className="text-sm font-semibold text-white truncate tabular-nums">
                {stadiumCandies.toLocaleString()}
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
            className="rounded-2xl border border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04] transition-colors p-3 flex items-center gap-2.5"
          >
            <img
              src="/item-icons/Reroll_Token.png"
              alt="Trait Reroll"
              width={28}
              height={28}
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] text-zinc-400">Trait Reroll</div>
              <div className="text-sm font-semibold text-white truncate tabular-nums">
                {activeTraitRerolls.toLocaleString()}
              </div>
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('remnant') && (
          <div
            title={`Limited: ${activeStarRemLimited.toLocaleString()} • ปกติ: ${activeStarRemRegular.toLocaleString()}`}
            className="col-span-2 rounded-2xl border border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04] transition-colors px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/icons/star_remnant.webp"
                alt="Star Remnant"
                width={28}
                height={28}
                className="w-7 h-7 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[10px] text-zinc-400">Star Remnant</div>
                <div className="text-sm font-semibold text-white truncate tabular-nums">
                  {activeStarRemnants.toLocaleString()}
                </div>
              </div>
            </div>
            {(activeStarRemLimited > 0 || activeStarRemRegular > 0) && (
              <div className="text-right text-[10px] text-zinc-400 tabular-nums shrink-0 leading-snug">
                <div>Limited <span className="text-zinc-200 font-medium">{activeStarRemLimited.toLocaleString()}</span></div>
                <div>Regular <span className="text-zinc-200 font-medium">{activeStarRemRegular.toLocaleString()}</span></div>
              </div>
            )}
          </div>
        )}

        {/* Battle Pass Compact Card */}
        {vis.battlepass && (
          <button
            type="button"
            onClick={() => activeBattlePass && onOpenBattlePass()}
            className={`col-span-2 rounded-2xl border p-3.5 text-left transition ${
              activeBattlePass
                ? 'border-white/[0.08] bg-white/[0.03] hover:border-white/[0.16] hover:bg-white/[0.05] cursor-pointer'
                : 'border-white/[0.05] bg-white/[0.015] cursor-default'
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
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-200 shrink-0">
                    PREMIUM
                  </span>
                )}
              </div>
              {activeBattlePass ? (
                <span className="text-xs font-extrabold text-amber-300 shrink-0 tabular-nums">
                  {activeBattlePass.level || 0}/{activeBattlePass.max_level || 60}
                </span>
              ) : (
                <span className="text-[10px] text-zinc-400">รอซิงค์จากสคริปต์</span>
              )}
            </div>
            {activeBattlePass && (
              <>
                <div className="h-1.5 rounded-full bg-black/50 overflow-hidden mb-1">
                  <div
                    className="awge-bar-sheen h-full rounded-full bg-gradient-to-r from-zinc-400 via-amber-200 to-white transition-all duration-700"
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
                <div className="flex items-center justify-between text-[10px] text-zinc-400 tabular-nums">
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
            className={`col-span-2 rounded-2xl border p-3.5 transition-colors ${
              activeTower
                ? 'border-white/[0.08] bg-white/[0.025] hover:border-white/[0.14]'
                : 'border-white/[0.05] bg-white/[0.015]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Layers
                  className={`w-4 h-4 shrink-0 ${
                    activeTower ? 'text-purple-300' : 'text-zinc-400'
                  }`}
                />
                <span className="text-[11px] font-semibold text-zinc-200 truncate">
                  Infinity Mansion
                </span>
                {activeTower?.season && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300 shrink-0">
                    {activeTower.season}
                  </span>
                )}
              </div>
              {activeTower?.active_room ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/25 border border-purple-400/45 text-[10px] font-bold text-purple-200 animate-pulse shrink-0 tabular-nums">
                  ⚔️ กำลังไต่ Room {activeTower.active_room}
                </span>
              ) : activeTower?.infinite_room ? (
                <span className="text-xs font-extrabold text-purple-200 shrink-0 tabular-nums">
                  Room {activeTower.infinite_room}
                </span>
              ) : (
                <span className="text-[11px] text-zinc-400">รอซิงค์ข้อมูลหอคอย</span>
              )}
            </div>

            {activeTower && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 text-zinc-300 tabular-nums">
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

        {/* Event Tower Card */}
        {vis.tower && (
          <div
            className={`col-span-2 rounded-2xl border p-3.5 transition-colors ${
              hasEventTower
                ? 'border-white/[0.08] bg-white/[0.025] hover:border-white/[0.14]'
                : 'border-white/[0.05] bg-white/[0.015]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Flame
                  className={`w-4 h-4 shrink-0 ${
                    hasEventTower ? 'text-teal-300' : 'text-zinc-400'
                  }`}
                />
                <span className="text-[11px] font-semibold text-zinc-200 truncate">
                  {activeTower?.event_name || 'Event Tower'}
                </span>
                {cleanEventWorld && (
                  <span className="px-1.5 py-0.5 rounded bg-teal-500/15 border border-teal-400/30 text-[10px] font-bold text-teal-200 shrink-0">
                    {cleanEventWorld}
                  </span>
                )}
              </div>
              {activeTower?.active_event_floor ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-500/25 border border-teal-400/45 text-[10px] font-bold text-teal-200 animate-pulse shrink-0 tabular-nums">
                  ⚔️ กำลังไต่ Floor {activeTower.active_event_floor}
                </span>
              ) : hasEventTower ? (
                <span className="text-xs font-extrabold text-teal-200 shrink-0 tabular-nums">
                  Floor {evCleared + 1}
                </span>
              ) : (
                <span className="text-[11px] text-zinc-400">รอซิงค์ Event Tower</span>
              )}
            </div>

            {hasEventTower && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5 text-zinc-300 tabular-nums">
                  <span className="font-bold text-teal-200">Cleared {evCleared} ชั้น</span>
                  {cleanEventRankPct && (
                    <span className="text-zinc-400">
                      •{' '}
                      <span className="text-zinc-200 font-semibold">
                        {cleanEventRankPct}
                      </span>
                    </span>
                  )}
                  {cleanEventRank && (
                    <span className="text-sky-300 font-semibold">({cleanEventRank})</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Heaven's Stadium (UPD 21.6.0) */}
        {vis.tower && hasArena && (
          <div className="col-span-2 rounded-2xl border border-white/[0.09] bg-[#111115]/90 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Swords className="w-4 h-4 shrink-0 text-fuchsia-300" />
                <span className="text-[11px] font-semibold text-zinc-200 truncate">
                  Heaven&apos;s Stadium
                </span>
                {arenaClearedMax && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-bold text-emerald-200 shrink-0">
                    Cleared!
                  </span>
                )}
              </div>
              {activeTower?.active_arena_floor ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/45 text-[10px] font-bold text-fuchsia-200 animate-pulse shrink-0 tabular-nums">
                  ⚔️ Floor {activeTower.active_arena_floor}
                </span>
              ) : (
                <span className="text-xs font-extrabold text-fuchsia-200 shrink-0 tabular-nums">
                  Floor {arenaFloorDisplay}/{arenaMaxFloor}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-zinc-300 tabular-nums">
              {typeof activeTower?.arena_hp === 'number' && (
                <span>
                  HP:{' '}
                  <strong className="text-emerald-300">
                    {activeTower.arena_hp}
                    {typeof activeTower?.arena_max_hp === 'number'
                      ? `/${activeTower.arena_max_hp}`
                      : ''}
                  </strong>
                </span>
              )}
              {arenaSrLeft !== null && (
                <span className="text-zinc-400">
                  • Remnants:{' '}
                  <strong className={arenaSrLeft > 0 ? 'text-cyan-300' : 'text-zinc-300'}>
                    {arenaSrLeft}/{arenaSrCap} left
                  </strong>
                </span>
              )}
            </div>

            {arenaHasDailyBoost && (
              <div className="mt-2.5 rounded-xl border border-white/[0.07] bg-[#09090d] p-2.5">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                    <Flame className="w-3 h-3 text-amber-300" />
                    Daily Boost
                  </span>
                  {arenaResetText && (
                    <span className="text-zinc-400 font-medium tabular-nums">{arenaResetText}</span>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-md bg-[var(--color-surface-2)]/70 border border-white/5 px-2 py-1.5 min-w-0">
                    <div className="font-bold text-fuchsia-200 truncate">{arenaBoostLabel}</div>
                    <div
                      className={`text-[10px] font-medium truncate ${
                        activeTower?.arena_boost_used === false
                          ? 'text-emerald-300'
                          : activeTower?.arena_boost_used === true
                          ? 'text-zinc-400'
                          : 'text-zinc-500'
                      }`}
                    >
                      {activeTower?.arena_boost_used === false
                        ? 'Available today'
                        : activeTower?.arena_boost_used === true
                        ? 'Used up for today'
                        : 'Daily bonus'}
                    </div>
                  </div>
                  <div className="rounded-md bg-[var(--color-surface-2)]/70 border border-white/5 px-2 py-1.5 min-w-0">
                    <div className="inline-flex items-center gap-1 font-bold text-amber-200 tabular-nums truncate">
                      <KeyRound className="w-3 h-3 shrink-0 text-amber-300" />
                      {typeof activeTower?.arena_keys === 'number'
                        ? `${activeTower.arena_keys}/${arenaKeysMax} Keys`
                        : `--/${arenaKeysMax} Keys`}
                    </div>
                    {typeof activeTower?.arena_keys_rate === 'number' && (
                      <div className="text-[10px] text-zinc-400 font-medium truncate tabular-nums">
                        +{activeTower.arena_keys_rate}/day
                        {activeTower.arena_keys_max_rate ? ' (Max rate)' : ''}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {vis.history && (
          <div className="col-span-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-2)]/85 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--ember-soft)] shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">
                  เวลาแมตช์ ({analyticsScopeLabel})
                </div>
                <div className="text-sm font-bold text-white tabular-nums">
                  {formatDuration(analytics.totalSec)}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-zinc-400">Winrate</div>
              <div className="text-sm font-bold text-emerald-400 tabular-nums">
                {analytics.winrate}% ({analytics.totalRuns} รอบ)
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="pt-3 border-t border-[var(--color-border-subtle)] flex items-center justify-between text-xs text-zinc-400 tabular-nums">
        <span>อัปเดต: {timeAgo(activeAccount.last_heartbeat)}</span>
        <span className="text-[var(--ember-soft)] font-medium">
          บอท {selectedIdx + 1} / {accountsLength}
        </span>
      </div>
    </section>
  );
}
