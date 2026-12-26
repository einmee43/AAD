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
  getMapThumbnail,
  timeAgo,
  type Account,
  type BattlePassInfo,
  type DashboardVisibility,
  type TowerInfo,
} from '@/lib/aaHelpers';

const AvatarStage3D = dynamic(() => import('@/components/AvatarStage3D'), {
  ssr: false,
  loading: () => (
    <div className="h-72 lg:h-[310px] w-full flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-white/15 border-t-white animate-spin" />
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
  void hasRightColumn;
  void analyticsScopeLabel;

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

  const mapThumb = getMapThumbnail(activeAccount.current_map, activeAccount.current_mode);
  const watermarkText = (activeAccount.bot_name || 'BOT').toUpperCase();

  // Build calm hairline currency rows (no rainbow boxes, no orphan gaps)
  const currencyRows: Array<{
    key: string;
    label: string;
    value: string;
    sub?: string;
    title?: string;
    icon?: string;
    roundIcon?: boolean;
    fallbackIcon?: 'candy';
  }> = [];

  if (vis.currencies) {
    if (vis.curSet.has('gems')) {
      currencyRows.push({
        key: 'gems',
        label: 'Gems',
        value: formatCompact(Number(activeCurrencies['Gems'] || 0)),
        icon: '/icons/gems.webp',
      });
    }
    if (vis.curSet.has('pearls')) {
      currencyRows.push({
        key: 'pearls',
        label: 'Summer Pearls',
        value: formatCompact(Number(activeCurrencies['Summer Pearls'] || 0)),
        icon: '/icons/pearls.png',
      });
    }
    if (vis.curSet.has('gold')) {
      currencyRows.push({
        key: 'gold',
        label: 'Gold',
        value: Number(activeCurrencies['Gold'] || 0).toLocaleString(),
        icon: '/icons/gold.png',
      });
    }
    if (vis.curSet.has('dawn')) {
      currencyRows.push({
        key: 'dawn',
        label: 'Dawn Coins',
        value: Number(activeCurrencies['Dawn Coins'] || 0).toLocaleString(),
        icon: '/icons/dawn_coin.webp',
        roundIcon: true,
      });
    }
    if (vis.curSet.has('candies') && stadiumCandies > 0) {
      currencyRows.push({
        key: 'candies',
        label: 'Stadium Candies',
        value: stadiumCandies.toLocaleString(),
        fallbackIcon: 'candy',
      });
    }
    if (vis.curSet.has('reroll')) {
      currencyRows.push({
        key: 'reroll',
        label: 'Trait Reroll',
        value: activeTraitRerolls.toLocaleString(),
        title:
          activeTotalRerolls > 0
            ? `ใช้ Reroll ไปแล้วทั้งหมด ${activeTotalRerolls.toLocaleString()} ครั้ง`
            : undefined,
        icon: '/item-icons/Reroll_Token.png',
      });
    }
    if (vis.curSet.has('remnant')) {
      currencyRows.push({
        key: 'remnant',
        label: 'Star Remnant',
        value: activeStarRemnants.toLocaleString(),
        sub:
          activeStarRemLimited > 0 || activeStarRemRegular > 0
            ? `Lim ${activeStarRemLimited.toLocaleString()} · Reg ${activeStarRemRegular.toLocaleString()}`
            : undefined,
        icon: '/icons/star_remnant.webp',
      });
    }
  }

  const showBentoRow =
    (vis.tower && (hasArena || hasEventTower || Boolean(activeTower))) ||
    vis.battlepass ||
    vis.history;

  return (
    <div className="w-full space-y-4">
      {/* V1 OPEN EDITORIAL HERO STAGE */}
      <section className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0a0a0e]/88 backdrop-blur-xl shadow-[0_28px_80px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)]">
        {/* Top chrome specular hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-12 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />

        {/* Ambient blurred active map + warm horizon mist */}
        {vis.status && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <img
              src={mapThumb}
              alt=""
              className="w-full h-full object-cover opacity-[0.16] blur-[6px] scale-105"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 80% 90% at 50% 40%, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 78%)',
                maskImage:
                  'radial-gradient(ellipse 80% 90% at 50% 40%, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 78%)',
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-32 awge-mist-drift"
              style={{
                backgroundImage:
                  'radial-gradient(ellipse 65% 100% at 50% 100%, rgba(214,174,114,0.11), rgba(48,90,104,0.06) 45%, transparent 78%)',
              }}
            />
          </div>
        )}

        {/* Giant Faded Editorial Watermark behind floating 3D Avatar */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center overflow-hidden"
        >
          <span
            className="font-black uppercase leading-none tracking-[-0.06em] whitespace-nowrap"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(5.2rem, 17vw, 14.5rem)',
              backgroundImage:
                'linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 62%, rgba(255,255,255,0) 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            {watermarkText}
          </span>
        </div>

        {/* 3-Zone Open Stage Grid */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 px-5 sm:px-8 py-6 lg:py-4">
          {/* LEFT ZONE: Identity, Status, Bot Switcher & XP */}
          <div className="lg:col-span-4 space-y-4 min-w-0">
            {accountsLength > 2 && accounts.length > 2 && onSelectBot && (
              <div className="relative max-w-xs">
                <label htmlFor="profile-bot-select" className="sr-only">
                  เลือกบอท
                </label>
                <select
                  id="profile-bot-select"
                  value={selectedIdx}
                  onChange={(e) => onSelectBot(Number(e.target.value))}
                  className="w-full appearance-none pl-3.5 pr-9 py-2 text-xs font-medium rounded-full bg-white/[0.04] border border-white/[0.1] text-zinc-100 hover:border-white/[0.2] cursor-pointer transition-colors"
                >
                  {accounts.map((acc, idx) => (
                    <option key={acc.id} value={idx} className="bg-zinc-950 text-zinc-100">
                      {acc.bot_name}
                      {acc.roblox_username ? ` (${acc.roblox_username})` : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-zinc-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {vis.status && <StatusPill status={activeAccount.live_status} size="sm" />}
              <span className="text-[11px] font-medium text-zinc-400 tabular-nums">
                บอท {selectedIdx + 1} / {accountsLength}
              </span>
              <span className="text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {timeAgo(activeAccount.last_heartbeat)}
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium text-zinc-400 truncate">
                {activeAccount.bot_name} · {activeAccount.roblox_username || 'Roblox Player'}
              </div>
              <h1
                className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-[1.12] truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {vis.status ? activeAccount.current_mode || 'Lobby' : activeAccount.bot_name}
              </h1>
              {vis.status && (
                <p className="text-sm text-zinc-400 truncate">
                  {activeAccount.current_map || 'Main Lobby'}
                </p>
              )}
            </div>

            {/* Minimal Bot Stepper + Level Pill */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onPrevBot}
                disabled={accountsLength <= 1}
                className="w-9 h-9 rounded-full border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.1] hover:border-white/[0.22] inline-flex items-center justify-center text-zinc-200 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                aria-label="บอทก่อนหน้า"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="h-9 px-5 rounded-full bg-white text-zinc-950 text-xs font-bold inline-flex items-center tracking-wide tabular-nums shadow-[0_8px_24px_-8px_rgba(255,255,255,0.4)]">
                {vis.currencies && vis.curSet.has('level') && level > 0
                  ? `LV. ${level}`
                  : activeAccount.bot_name}
              </div>
              <button
                type="button"
                onClick={onNextBot}
                disabled={accountsLength <= 1}
                className="w-9 h-9 rounded-full border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.1] hover:border-white/[0.22] inline-flex items-center justify-center text-zinc-200 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                aria-label="บอทถัดไป"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Slim Shimmer XP Bar */}
            {vis.currencies && vis.curSet.has('level') && (
              <div className="max-w-sm space-y-1.5 pt-1">
                <div className="flex justify-between text-[11px] tabular-nums">
                  <span className="text-zinc-400">XP Progress</span>
                  <span className="text-zinc-200 font-medium">
                    {level > 0 ? `${xpPct}%` : 'Ready'}
                    {maxXp > 0 ? (
                      <span className="text-zinc-500 font-normal ml-1.5">
                        ({xp.toLocaleString()} / {maxXp.toLocaleString()})
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className="awge-bar-sheen h-full rounded-full bg-gradient-to-r from-zinc-400 via-zinc-100 to-white transition-all duration-700 ease-out"
                    style={{ width: `${level > 0 ? xpPct : 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* CENTER ZONE: Frameless Floating 3D Avatar */}
          <div className="lg:col-span-4 flex items-center justify-center">
            <AvatarStage3D
              frameless
              robloxUserId={activeAccount.roblox_user_id}
              fallbackAvatarUrl={fallbackAvatarUrl}
              alt={activeAccount.roblox_username || activeAccount.bot_name}
              shareToken={shareToken}
            />
          </div>

          {/* RIGHT ZONE: Calm Hairline Currency Ledger */}
          {currencyRows.length > 0 && (
            <div className="lg:col-span-4 divide-y divide-white/[0.06] border-t lg:border-t-0 lg:border-l border-white/[0.07] pt-4 lg:pt-0 lg:pl-7">
              {currencyRows.map((row) => (
                <div
                  key={row.key}
                  title={row.title}
                  className="py-2.5 flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {row.icon ? (
                      <img
                        src={row.icon}
                        alt={row.label}
                        width={22}
                        height={22}
                        className={`w-[22px] h-[22px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                          row.roundIcon ? 'rounded-full object-cover' : 'object-contain'
                        }`}
                      />
                    ) : row.fallbackIcon === 'candy' ? (
                      <Candy className="w-4 h-4 text-fuchsia-300 shrink-0 mx-[3px]" />
                    ) : null}
                    <span className="text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors truncate">
                      {row.label}
                    </span>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-sm sm:text-[15px] font-semibold text-white leading-tight">
                      {row.value}
                    </div>
                    {row.sub && (
                      <div className="text-[10px] text-zinc-500 leading-tight mt-0.5">
                        {row.sub}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* V1 EQUAL-HEIGHT 3-COLUMN BENTO ROW (ABOVE THE FOLD) */}
      {showBentoRow && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Bento 1: Heaven's Stadium & Daily Boost */}
          {vis.tower && hasArena && (
            <div className="awge-card rounded-[24px] p-5 flex flex-col justify-between gap-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Swords className="w-4 h-4 text-fuchsia-300 shrink-0" />
                    <span className="text-xs font-semibold text-white truncate">
                      Heaven&apos;s Stadium
                    </span>
                    {arenaClearedMax && (
                      <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-[10px] font-semibold text-emerald-300 shrink-0">
                        Cleared
                      </span>
                    )}
                  </div>
                  {activeTower?.active_arena_floor ? (
                    <span className="text-[11px] font-semibold text-fuchsia-200 animate-pulse tabular-nums shrink-0">
                      Floor {activeTower.active_arena_floor}
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-white tabular-nums shrink-0">
                      {arenaFloorDisplay}
                      <span className="text-zinc-500 font-normal">/{arenaMaxFloor}</span>
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400 tabular-nums">
                  {typeof activeTower?.arena_hp === 'number' && (
                    <span>
                      HP{' '}
                      <strong className="text-emerald-300 font-semibold">
                        {activeTower.arena_hp}
                        {typeof activeTower?.arena_max_hp === 'number'
                          ? `/${activeTower.arena_max_hp}`
                          : ''}
                      </strong>
                    </span>
                  )}
                  {arenaSrLeft !== null && (
                    <span>
                      Remnants{' '}
                      <strong
                        className={
                          arenaSrLeft > 0
                            ? 'text-cyan-300 font-semibold'
                            : 'text-zinc-200 font-semibold'
                        }
                      >
                        {arenaSrLeft}/{arenaSrCap} left
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              {arenaHasDailyBoost && (
                <div className="pt-3 border-t border-white/[0.06] space-y-2">
                  <div className="flex items-center justify-between text-[10px] tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                      <Flame className="w-3 h-3" />
                      Daily Boost
                    </span>
                    {arenaResetText && <span className="text-zinc-500">{arenaResetText}</span>}
                  </div>
                  <div className="flex items-center justify-between gap-3 text-[11px] tabular-nums">
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-100 truncate">{arenaBoostLabel}</div>
                      <div
                        className={`text-[10px] ${
                          activeTower?.arena_boost_used === false
                            ? 'text-emerald-300'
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
                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1 font-semibold text-amber-200">
                        <KeyRound className="w-3 h-3 text-amber-300" />
                        {typeof activeTower?.arena_keys === 'number'
                          ? `${activeTower.arena_keys}/${arenaKeysMax}`
                          : `--/${arenaKeysMax}`}{' '}
                        Keys
                      </div>
                      {typeof activeTower?.arena_keys_rate === 'number' && (
                        <div className="text-[10px] text-zinc-500">
                          +{activeTower.arena_keys_rate}/day
                          {activeTower.arena_keys_max_rate ? ' (Max)' : ''}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bento 2: Battle Pass */}
          {vis.battlepass && (
            <button
              type="button"
              onClick={() => activeBattlePass && onOpenBattlePass()}
              className={`awge-card rounded-[24px] p-5 text-left flex flex-col justify-between gap-4 ${
                activeBattlePass ? 'cursor-pointer' : 'cursor-default opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="min-w-0 space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                    <Crown
                      className={`w-3.5 h-3.5 ${
                        activeBattlePass?.has_premium ? 'text-amber-400' : 'text-zinc-400'
                      }`}
                    />
                    <span>Battle Pass</span>
                    {activeBattlePass?.has_premium && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-400/15 text-[9px] font-bold text-amber-200">
                        PRO
                      </span>
                    )}
                  </div>
                  <div
                    className="text-base font-bold text-white truncate"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {activeBattlePass?.season_name || 'รอซิงค์ข้อมูล'}
                  </div>
                </div>

                {activeBattlePass && (
                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-2xl font-bold text-white leading-none">
                      {activeBattlePass.level || 0}
                      <span className="text-xs font-normal text-zinc-500">
                        /{activeBattlePass.max_level || 60}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {activeBattlePass ? (
                <div className="space-y-2 w-full">
                  <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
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
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 tabular-nums">
                    <span>{(activeBattlePass.xp || 0).toLocaleString()} XP</span>
                    <span className="text-zinc-300 font-medium">
                      รับแล้ว {activeBattlePass.normal_claimed || 0}/
                      {activeBattlePass.max_level || 60} →
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-zinc-500">รอซิงค์ข้อมูล Battle Pass จากสคริปต์</p>
              )}
            </button>
          )}

          {/* Bento 3: Towers & Session Hairline Stack */}
          {(vis.tower || vis.history) && (
            <div className="awge-card rounded-[24px] px-5 py-3 flex flex-col justify-center divide-y divide-white/[0.06]">
              {vis.tower && (
                <div className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                    <span className="font-medium text-zinc-200 truncate">Infinity Mansion</span>
                    {activeTower?.season && (
                      <span className="text-[10px] text-zinc-500 shrink-0">
                        {activeTower.season}
                      </span>
                    )}
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    {activeTower?.active_room ? (
                      <span className="text-purple-200 font-semibold animate-pulse">
                        Room {activeTower.active_room}
                      </span>
                    ) : activeTower?.infinite_room ? (
                      <span className="font-semibold text-white">
                        Room {activeTower.infinite_room}
                      </span>
                    ) : (
                      <span className="text-zinc-500">-</span>
                    )}
                    {(activeTower?.rank_title || activeTower?.rank_pct) && (
                      <div className="text-[10px] text-zinc-500">
                        {activeTower.rank_title || 'Ranked'}
                        {activeTower.rank_pct ? ` (${activeTower.rank_pct})` : ''}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {vis.tower && (
                <div className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Flame className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                    <span className="font-medium text-zinc-200 truncate">
                      {activeTower?.event_name || 'Event Tower'}
                    </span>
                    {cleanEventWorld && (
                      <span className="text-[10px] text-zinc-500 shrink-0">{cleanEventWorld}</span>
                    )}
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    {activeTower?.active_event_floor ? (
                      <span className="text-teal-200 font-semibold animate-pulse">
                        Floor {activeTower.active_event_floor}
                      </span>
                    ) : hasEventTower ? (
                      <span className="font-semibold text-white">Floor {evCleared + 1}</span>
                    ) : (
                      <span className="text-zinc-500">-</span>
                    )}
                    {(cleanEventRankPct || cleanEventRank) && (
                      <div className="text-[10px] text-zinc-500">
                        {cleanEventRankPct || cleanEventRank}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {vis.history && (
                <div className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                    <span className="font-medium text-zinc-200 truncate">เวลาแมตช์รวม</span>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="font-semibold text-white">
                      {formatDuration(analytics.totalSec)}
                    </div>
                    <div className="text-[10px] text-emerald-300/90">
                      Winrate {analytics.winrate}% ({analytics.totalRuns} รอบ)
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
