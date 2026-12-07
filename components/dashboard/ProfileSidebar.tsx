'use client';

import dynamic from 'next/dynamic';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  Layers,
} from 'lucide-react';
import {
  formatCompact,
  formatDuration,
  timeAgo,
  type Account,
  type BattlePassInfo,
  type DashboardVisibility,
  type TowerInfo,
} from '@/lib/aaHelpers';

const AvatarStage3D = dynamic(() => import('@/components/AvatarStage3D'), {
  ssr: false,
  loading: () => (
    <div className="h-72 my-2 rounded-2xl border border-red-500/20 bg-[#110609]/80 flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-red-500/30 border-t-red-500 animate-spin" />
    </div>
  ),
});

interface ProfileSidebarProps {
  activeAccount: Account;
  accountsLength: number;
  selectedIdx: number;
  onPrevBot: () => void;
  onNextBot: () => void;
  vis: DashboardVisibility;
  hasRightColumn: boolean;
  theme: 'kage' | 'mono';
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
  onOpenBattlePass: () => void;
}

export default function ProfileSidebar({
  activeAccount,
  accountsLength,
  selectedIdx,
  onPrevBot,
  onNextBot,
  vis,
  hasRightColumn,
  theme,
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

  return (
    <section
      className={`${
        !hasRightColumn
          ? 'lg:col-span-12 max-w-2xl w-full mx-auto'
          : 'lg:col-span-4'
      } rounded-2xl border p-5 relative overflow-y-auto kage-scroll transition-all duration-300 border-red-500/35 bg-gradient-to-b from-[#1a0b0f]/92 via-[#11080a]/92 to-[#0b0607]/95 shadow-[0_0_40px_rgba(220,38,38,0.16)]`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-wider uppercase text-white flex items-center gap-2 truncate">
            <Flame className="w-4 h-4 text-red-400 shrink-0" />
            <span className="truncate">{activeAccount.bot_name}</span>
          </div>
          <div className="text-[11px] text-red-300/60 truncate">
            {activeAccount.roblox_username || 'Roblox Player'}
          </div>
        </div>

        {vis.status && (
          <span
            className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-medium shrink-0 ${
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
        fallbackAvatarUrl={fallbackAvatarUrl}
        alt={activeAccount.roblox_username || activeAccount.bot_name}
        theme={theme}
        shareToken={shareToken}
      />

      {/* Bot Switcher + Level Badge */}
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

        <div className="aa-btn aa-btn--level">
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
            <span className="font-semibold text-red-300">
              {level > 0
                ? `${xpPct}%`
                : vis.status
                ? activeAccount.current_wave || 'Ready'
                : 'Ready'}
            </span>
          </div>
          <div className="h-2 rounded-full border overflow-hidden bg-[#0c0608] border-red-500/25">
            <div
              className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${
                theme === 'mono'
                  ? 'from-zinc-400 via-zinc-100 to-white'
                  : 'from-red-600 via-rose-500 to-amber-400'
              }`}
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
              <span className="shrink-0">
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
            <img
              src="/icons/gems.webp"
              alt="Gems"
              width={32}
              height={32}
              className="w-8 h-8 object-contain shrink-0"
            />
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
              width={32}
              height={32}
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
            <img
              src="/icons/gold.png"
              alt="Gold"
              width={32}
              height={32}
              className="w-8 h-8 object-contain shrink-0"
            />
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
              src="/icons/dawn_coin.webp"
              alt="Dawn Coins"
              width={32}
              height={32}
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
              width={32}
              height={32}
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
              src="/icons/star_remnant.webp"
              alt="Star Remnant"
              width={32}
              height={32}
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

        {/* Battle Pass Compact Card */}
        {vis.battlepass && (
          <button
            type="button"
            onClick={() => activeBattlePass && onOpenBattlePass()}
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

        {/* Event Tower Card */}
        {vis.tower && (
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
                  <span className="font-bold text-teal-200">Cleared {evCleared} ชั้น</span>
                  {activeTower?.event_rank_pct && (
                    <span className="text-zinc-400">
                      •{' '}
                      <span className="text-rose-300 font-semibold">
                        {activeTower.event_rank_pct}
                      </span>
                    </span>
                  )}
                  {activeTower?.event_rank && (
                    <span className="text-sky-300 font-semibold">({activeTower.event_rank})</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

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
          บอท {selectedIdx + 1} / {accountsLength}
        </span>
      </div>
    </section>
  );
}
