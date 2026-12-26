'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  Crown,
  Layers,
  Share2,
} from 'lucide-react';
import { StatusPill } from '@/components/ui/StatusPill';
import { SegmentedBar } from '@/components/ui/Sparkline';
import {
  formatCompact,
  timeAgo,
  type Account,
  type BattlePassInfo,
  type CollectionUnit,
  type DashboardVisibility,
  type Snapshot,
  type TeamUnit,
  type TowerInfo,
} from '@/lib/aaHelpers';

interface OverviewTabProps {
  accounts: Account[];
  snapshotMap: Map<string, Snapshot>;
  vis: DashboardVisibility;
  readOnly: boolean;
  onlineCount: number;
  multiBotTotals: {
    gems: number;
    gold: number;
    pearls: number;
    dawnCoins: number;
    traitRerolls: number;
    starRemnants: number;
    totalUnits: number;
  };
  shareSelectedBots: string[];
  setShareSelectedBots: React.Dispatch<React.SetStateAction<string[]>>;
  getUnitPortrait: (name: string) => string;
  onSelectBot: (idx: number) => void;
  onOpenShare: () => void;
}

type SortKey = 'status' | 'level' | 'gems' | 'reroll' | 'remnant';

const STATUS_RANK: Record<string, number> = {
  farming: 3,
  lobby: 2,
  offline: 1,
};

export default function OverviewTab({
  accounts,
  snapshotMap,
  vis,
  readOnly,
  onlineCount,
  multiBotTotals,
  shareSelectedBots,
  setShareSelectedBots,
  getUnitPortrait,
  onSelectBot,
  onOpenShare,
}: OverviewTabProps) {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      if (sortDir === 'desc') {
        setSortDir('asc');
      } else {
        setSortKey(null);
      }
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const toggleShareBot = (botName: string) => {
    setShareSelectedBots((prev) =>
      prev.includes(botName) ? prev.filter((b) => b !== botName) : [...prev, botName]
    );
  };

  const statusSplit = useMemo(() => {
    let farming = 0;
    let lobby = 0;
    let offline = 0;
    for (const acc of accounts) {
      if (acc.live_status === 'farming') farming += 1;
      else if (acc.live_status === 'lobby') lobby += 1;
      else offline += 1;
    }
    return { farming, lobby, offline };
  }, [accounts]);

  const sortedRows = useMemo(() => {
    const rows = accounts.map((acc, origIdx) => {
      const snap = snapshotMap.get(acc.id);
      const cur = snap?.currencies || {};
      const accLvl = Number(cur['_level']) || 0;
      const gems = Number(cur['Gems'] || 0);
      const rr = Number(cur['Trait Reroll'] || 0);
      const rem =
        Number(cur['Star Remnant'] || 0) ||
        Number(cur['_star_remnant_limited'] || 0) + Number(cur['_star_remnant_regular'] || 0);
      return { acc, origIdx, cur, accLvl, gems, rr, rem };
    });

    if (!sortKey) return rows;
    const mul = sortDir === 'desc' ? -1 : 1;
    return [...rows].sort((a, b) => {
      let va = 0;
      let vb = 0;
      if (sortKey === 'status') {
        va = STATUS_RANK[a.acc.live_status] || 0;
        vb = STATUS_RANK[b.acc.live_status] || 0;
      } else if (sortKey === 'level') {
        va = a.accLvl < 999 ? a.accLvl : 0;
        vb = b.accLvl < 999 ? b.accLvl : 0;
      } else if (sortKey === 'gems') {
        va = a.gems;
        vb = b.gems;
      } else if (sortKey === 'reroll') {
        va = a.rr;
        vb = b.rr;
      } else if (sortKey === 'remnant') {
        va = a.rem;
        vb = b.rem;
      }
      if (va !== vb) return (va - vb) * mul;
      return a.acc.bot_name.localeCompare(b.acc.bot_name);
    });
  }, [accounts, snapshotMap, sortKey, sortDir]);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 opacity-40" />;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 text-white" />
    ) : (
      <ArrowUp className="w-3 h-3 text-white" />
    );
  };

  const aggregateEntries: Array<{
    key: string;
    label: string;
    value: string;
    icon: string;
    sub?: string;
  }> = [];
  if (vis.currencies && vis.curSet.has('gems')) {
    aggregateEntries.push({
      key: 'gems',
      label: 'Gems รวม',
      value: formatCompact(multiBotTotals.gems),
      icon: '/icons/gems.webp',
    });
  }
  if (vis.currencies && vis.curSet.has('pearls')) {
    aggregateEntries.push({
      key: 'pearls',
      label: 'Summer Pearls',
      value: formatCompact(multiBotTotals.pearls),
      icon: '/icons/pearls.png',
    });
  }
  if (vis.currencies && vis.curSet.has('reroll')) {
    aggregateEntries.push({
      key: 'reroll',
      label: 'Trait Reroll',
      value: multiBotTotals.traitRerolls.toLocaleString(),
      icon: '/item-icons/Reroll_Token.png',
    });
  }
  if (vis.currencies && vis.curSet.has('remnant')) {
    aggregateEntries.push({
      key: 'remnant',
      label: 'Star Remnant',
      value: multiBotTotals.starRemnants.toLocaleString(),
      icon: '/icons/star_remnant.webp',
    });
  }
  if (vis.currencies && vis.curSet.has('dawn') && multiBotTotals.dawnCoins > 0) {
    aggregateEntries.push({
      key: 'dawn',
      label: 'Dawn Coins',
      value: multiBotTotals.dawnCoins.toLocaleString(),
      icon: '/icons/dawn_coin.webp',
    });
  }

  return (
    <div className="space-y-5 awge-view-enter">
      {/* V2 Open Editorial Fleet Hero */}
      <section className="awge-panel awge-specular-top px-6 py-7 sm:px-9 sm:py-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 awge-mist-drift bg-[radial-gradient(ellipse_68%_78%_at_75%_100%,rgba(214,174,114,0.09),rgba(48,90,104,0.055)_46%,transparent_76%)]"
        />
        <div
          aria-hidden="true"
          className="awge-watermark awge-watermark-rise absolute -bottom-4 sm:-bottom-8 left-4 sm:left-8"
          style={{ fontSize: 'clamp(4.4rem, 15vw, 12.5rem)' }}
        >
          FLEET
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          {/* Left: Fleet Headline & Online Ratio */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] uppercase text-zinc-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Multi-Bot Overview
                </span>
              </div>
              <h1
                className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <span>ภาพรวม </span>
                <span className="awge-gold-text tabular-nums">{accounts.length} บัญชี</span>
              </h1>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-lg">
                เทียบสถานะฟาร์ม ทรัพยากร หอคอย และทีมยูนิตทุกบอทแบบเรียลไทม์ กดแถวใดก็ได้เพื่อสลับเข้าไปดูคลังเต็ม
              </p>
            </div>

            {vis.status && (
              <div className="max-w-md space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="text-zinc-200 font-semibold">
                    ออนไลน์ {onlineCount}{' '}
                    <span className="text-zinc-500 font-normal">/ {accounts.length} บอท</span>
                  </span>
                  <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      ฟาร์ม {statusSplit.farming}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      ล็อบบี้ {statusSplit.lobby}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      ออฟ {statusSplit.offline}
                    </span>
                  </div>
                </div>
                <div className="awge-bar-sheen rounded-full overflow-hidden">
                  <SegmentedBar
                    height={6}
                    segments={[
                      { value: statusSplit.farming, color: '#34d399', label: 'กำลังฟาร์ม' },
                      { value: statusSplit.lobby, color: '#fbbf24', label: 'อยู่ล็อบบี้' },
                      { value: statusSplit.offline, color: '#f43f5e', label: 'ออฟไลน์' },
                    ]}
                  />
                </div>
              </div>
            )}

            {!readOnly && accounts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onOpenShare}
                  className="awge-sheen aa-btn aa-btn--primary !h-10 !px-5 text-xs"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>
                    {shareSelectedBots.length > 0
                      ? `แชร์ลิงก์ (${shareSelectedBots.length} บอท)`
                      : 'สร้าง Share Link'}
                  </span>
                </button>
                {shareSelectedBots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShareSelectedBots([])}
                    className="aa-btn !h-10 !px-4 text-xs text-zinc-300"
                  >
                    ล้างที่เลือก ({shareSelectedBots.length})
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: Calm Hairline Aggregate Currency Ledger */}
          {aggregateEntries.length > 0 && (
            <div className="lg:col-span-6 lg:border-l lg:border-white/[0.07] lg:pl-8">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  ยอดรวมทุกบัญชี
                </span>
                {vis.units && multiBotTotals.totalUnits > 0 && (
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    ยูนิตสะสม {multiBotTotals.totalUnits.toLocaleString()} ตัว
                  </span>
                )}
              </div>
              <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                {aggregateEntries.map((entry) => (
                  <div
                    key={entry.key}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={entry.icon}
                        alt={entry.label}
                        width={24}
                        height={24}
                        className="w-6 h-6 object-contain shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
                      />
                      <span className="text-xs sm:text-sm font-medium text-zinc-300 truncate">
                        {entry.label}
                      </span>
                    </div>
                    <span
                      className="text-lg sm:text-xl font-bold text-white tracking-tight tabular-nums shrink-0"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {entry.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* V2 Hairline Bot Comparison Ledger */}
      <section className="awge-panel awge-specular-top">
        <div className="px-5 py-4 sm:px-7 sm:py-5 border-b border-white/[0.065] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Layers className="w-4 h-4 text-zinc-300 shrink-0" />
            <h2 className="text-sm font-semibold text-white tracking-tight">
              สถานะบอททั้งหมด
            </h2>
            <span className="text-xs text-zinc-500 tabular-nums">{accounts.length}</span>
          </div>
          <p className="text-[11px] text-zinc-500">
            คลิกที่แถวเพื่อเปิดหน้าโปรไฟล์ &amp; คลังของบอทนั้น
          </p>
        </div>

        {accounts.length === 0 ? (
          <div className="px-6 py-14 text-center text-xs text-zinc-400">
            ยังไม่มีบอทเชื่อมต่อเข้ามา
          </div>
        ) : (
          <>
            {/* Mobile Editorial Stacked Cards */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {sortedRows.map(({ acc, origIdx, cur, accLvl, gems, rr, rem }) => {
                const bp = cur['_battlepass'] as BattlePassInfo | undefined;
                const isSelected = shareSelectedBots.includes(acc.bot_name);
                return (
                  <div
                    key={acc.id}
                    onClick={() => onSelectBot(origIdx)}
                    className="p-4 sm:p-5 space-y-3 hover:bg-white/[0.025] active:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {!readOnly && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleShareBot(acc.bot_name)}
                            className="mt-1 w-4 h-4 rounded accent-white cursor-pointer shrink-0"
                            aria-label={`เลือก ${acc.bot_name}`}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-sm font-bold text-white truncate"
                              style={{ fontFamily: 'var(--font-display)' }}
                            >
                              {acc.bot_name}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                            {acc.roblox_username || '-'}
                            {vis.currencies && vis.curSet.has('level') && accLvl > 0 && accLvl < 999
                              ? ` · LV.${accLvl}`
                              : ''}
                          </div>
                        </div>
                      </div>
                      {vis.status && (
                        <StatusPill
                          status={acc.live_status}
                          size="sm"
                          timestamp={timeAgo(acc.last_heartbeat)}
                        />
                      )}
                    </div>

                    {vis.status && (
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-300 pt-2 border-t border-white/[0.05]">
                        <span className="truncate font-medium">
                          {acc.current_map || 'Main Lobby'}
                        </span>
                        <span className="text-[11px] text-zinc-500 shrink-0 tabular-nums">
                          {acc.current_mode || 'Lobby'}
                          {acc.current_wave && acc.current_wave !== '-'
                            ? ` · ${acc.current_wave}`
                            : ''}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-x-5 gap-y-1.5 text-xs tabular-nums pt-1">
                      {vis.currencies && vis.curSet.has('gems') && (
                        <div className="flex items-center justify-between py-1 border-b border-white/[0.04]">
                          <span className="text-zinc-500">Gems</span>
                          <span className="font-semibold text-white">{formatCompact(gems)}</span>
                        </div>
                      )}
                      {vis.currencies && vis.curSet.has('reroll') && (
                        <div className="flex items-center justify-between py-1 border-b border-white/[0.04]">
                          <span className="text-zinc-500">Reroll</span>
                          <span className="font-semibold text-zinc-100">{rr.toLocaleString()}</span>
                        </div>
                      )}
                      {vis.currencies && vis.curSet.has('remnant') && (
                        <div className="flex items-center justify-between py-1 border-b border-white/[0.04]">
                          <span className="text-zinc-500">Remnant</span>
                          <span className="font-semibold text-zinc-100">{rem.toLocaleString()}</span>
                        </div>
                      )}
                      {vis.currencies &&
                        vis.curSet.has('candies') &&
                        Number(cur['Stadium Candies'] ?? cur['HalloweenCandies'] ?? 0) > 0 && (
                          <div className="flex items-center justify-between py-1 border-b border-white/[0.04]">
                            <span className="text-zinc-500">Candies</span>
                            <span className="font-semibold text-zinc-100">
                              {formatCompact(
                                Number(cur['Stadium Candies'] ?? cur['HalloweenCandies'] ?? 0)
                              )}
                            </span>
                          </div>
                        )}
                      {vis.battlepass && bp && (
                        <div className="flex items-center justify-between py-1 border-b border-white/[0.04]">
                          <span className="text-zinc-500">Battle Pass</span>
                          <span className="font-semibold text-amber-200 inline-flex items-center gap-1">
                            {bp.has_premium && <Crown className="w-3 h-3 text-amber-300" />}
                            {bp.level || 0}/{bp.max_level || 60}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Hairline Comparison Table */}
            <div className="hidden md:block overflow-x-auto kage-scroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead>
                  <tr className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 border-b border-white/[0.065]">
                    {!readOnly && <th className="py-3.5 pl-6 pr-2 w-10" />}
                    <th className="py-3.5 px-4 font-semibold sticky left-0 z-10 bg-[#0a0a0e]">
                      บอท / ไอดี
                    </th>
                    {vis.status && (
                      <th
                        className="py-3.5 px-4 font-semibold"
                        aria-sort={
                          sortKey === 'status'
                            ? sortDir === 'desc'
                              ? 'descending'
                              : 'ascending'
                            : 'none'
                        }
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort('status')}
                          className="inline-flex items-center gap-1.5 hover:text-white transition cursor-pointer uppercase tracking-[0.14em]"
                        >
                          <span>สถานะ</span>
                          {renderSortIcon('status')}
                        </button>
                      </th>
                    )}
                    {vis.currencies && vis.curSet.has('level') && (
                      <th
                        className="py-3.5 px-4 font-semibold text-right"
                        aria-sort={
                          sortKey === 'level'
                            ? sortDir === 'desc'
                              ? 'descending'
                              : 'ascending'
                            : 'none'
                        }
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort('level')}
                          className="inline-flex items-center gap-1.5 hover:text-white transition cursor-pointer ml-auto uppercase tracking-[0.14em]"
                        >
                          <span>Level</span>
                          {renderSortIcon('level')}
                        </button>
                      </th>
                    )}
                    {vis.status && <th className="py-3.5 px-4 font-semibold">ด่าน / เวฟ</th>}
                    {vis.currencies && vis.curSet.has('gems') && (
                      <th
                        className="py-3.5 px-4 font-semibold text-right"
                        aria-sort={
                          sortKey === 'gems'
                            ? sortDir === 'desc'
                              ? 'descending'
                              : 'ascending'
                            : 'none'
                        }
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort('gems')}
                          className="inline-flex items-center gap-1.5 hover:text-white transition cursor-pointer ml-auto uppercase tracking-[0.14em]"
                        >
                          <span>Gems</span>
                          {renderSortIcon('gems')}
                        </button>
                      </th>
                    )}
                    {vis.currencies && vis.curSet.has('pearls') && (
                      <th className="py-3.5 px-4 font-semibold text-right">Pearls</th>
                    )}
                    {vis.currencies && vis.curSet.has('gold') && (
                      <th className="py-3.5 px-4 font-semibold text-right">Gold</th>
                    )}
                    {vis.currencies && vis.curSet.has('dawn') && (
                      <th className="py-3.5 px-4 font-semibold text-right">Dawn</th>
                    )}
                    {vis.currencies && vis.curSet.has('candies') && (
                      <th className="py-3.5 px-4 font-semibold text-right">Candies</th>
                    )}
                    {vis.currencies && vis.curSet.has('reroll') && (
                      <th
                        className="py-3.5 px-4 font-semibold text-right"
                        aria-sort={
                          sortKey === 'reroll'
                            ? sortDir === 'desc'
                              ? 'descending'
                              : 'ascending'
                            : 'none'
                        }
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort('reroll')}
                          className="inline-flex items-center gap-1.5 hover:text-white transition cursor-pointer ml-auto uppercase tracking-[0.14em]"
                        >
                          <span>Reroll</span>
                          {renderSortIcon('reroll')}
                        </button>
                      </th>
                    )}
                    {vis.currencies && vis.curSet.has('remnant') && (
                      <th
                        className="py-3.5 px-4 font-semibold text-right"
                        aria-sort={
                          sortKey === 'remnant'
                            ? sortDir === 'desc'
                              ? 'descending'
                              : 'ascending'
                            : 'none'
                        }
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort('remnant')}
                          className="inline-flex items-center gap-1.5 hover:text-white transition cursor-pointer ml-auto uppercase tracking-[0.14em]"
                        >
                          <span>Remnant</span>
                          {renderSortIcon('remnant')}
                        </button>
                      </th>
                    )}
                    {vis.battlepass && <th className="py-3.5 px-4 font-semibold">Pass</th>}
                    {vis.tower && <th className="py-3.5 px-4 font-semibold">หอคอย</th>}
                    {vis.units && <th className="py-3.5 pl-4 pr-6 font-semibold">ทีม &amp; คลัง</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.055]">
                  {sortedRows.map(({ acc, origIdx, cur, accLvl, gems, rr, rem }) => {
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
                    const bp = cur['_battlepass'] as BattlePassInfo | undefined;
                    const isSelected = shareSelectedBots.includes(acc.bot_name);

                    return (
                      <tr
                        key={acc.id}
                        onClick={() => onSelectBot(origIdx)}
                        className={`hover:bg-white/[0.035] cursor-pointer transition-colors group ${
                          isSelected ? 'bg-white/[0.03]' : ''
                        }`}
                      >
                        {!readOnly && (
                          <td className="py-4 pl-6 pr-2" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleShareBot(acc.bot_name)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-3.5 h-3.5 rounded accent-white cursor-pointer"
                              aria-label={`เลือก ${acc.bot_name}`}
                            />
                          </td>
                        )}
                        <td className="py-4 px-4 sticky left-0 z-10 bg-[#0a0a0e] group-hover:bg-[#111117] transition-colors">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectBot(origIdx);
                            }}
                            className="text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="text-[13px] font-bold text-white"
                                style={{ fontFamily: 'var(--font-display)' }}
                              >
                                {acc.bot_name}
                              </span>
                              <ArrowUpRight className="w-3 h-3 text-zinc-600 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                            </div>
                            <div className="text-[11px] text-zinc-500 mt-0.5">
                              {acc.roblox_username || '-'}
                            </div>
                          </button>
                        </td>
                        {vis.status && (
                          <td className="py-4 px-4">
                            <StatusPill
                              status={acc.live_status}
                              size="sm"
                              timestamp={timeAgo(acc.last_heartbeat)}
                            />
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('level') && (
                          <td className="py-4 px-4 text-right tabular-nums">
                            {accLvl > 0 && accLvl < 999 ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-zinc-100 text-[11px] font-semibold">
                                LV.{accLvl}
                              </span>
                            ) : (
                              <span className="text-zinc-600">—</span>
                            )}
                          </td>
                        )}
                        {vis.status && (
                          <td className="py-4 px-4">
                            <div className="text-zinc-100 font-medium text-[13px]">
                              {acc.current_map || 'Main Lobby'}
                            </div>
                            <div className="text-[11px] text-zinc-500 tabular-nums mt-0.5">
                              {acc.current_mode || 'Lobby'}
                              {acc.current_wave && acc.current_wave !== '-'
                                ? ` · ${acc.current_wave}`
                                : ''}
                            </div>
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('gems') && (
                          <td className="py-4 px-4 text-right font-bold text-white text-[13px] tabular-nums">
                            {formatCompact(gems)}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('pearls') && (
                          <td className="py-4 px-4 text-right font-semibold text-zinc-200 tabular-nums">
                            {formatCompact(Number(cur['Summer Pearls'] || 0))}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('gold') && (
                          <td className="py-4 px-4 text-right font-medium text-zinc-300 tabular-nums">
                            {formatCompact(Number(cur['Gold'] || 0))}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('dawn') && (
                          <td className="py-4 px-4 text-right font-medium text-amber-200/90 tabular-nums">
                            {Number(cur['Dawn Coins'] || 0).toLocaleString()}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('candies') && (
                          <td className="py-4 px-4 text-right font-medium text-zinc-200 tabular-nums">
                            {formatCompact(
                              Number(cur['Stadium Candies'] ?? cur['HalloweenCandies'] ?? 0)
                            )}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('reroll') && (
                          <td className="py-4 px-4 text-right font-semibold text-zinc-100 tabular-nums">
                            {rr.toLocaleString()}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('remnant') && (
                          <td className="py-4 px-4 text-right font-semibold text-cyan-200 tabular-nums">
                            {rem.toLocaleString()}
                          </td>
                        )}
                        {vis.battlepass && (
                          <td className="py-4 px-4 tabular-nums">
                            {bp ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                                  bp.has_premium
                                    ? 'bg-amber-500/12 border-amber-400/35 text-amber-200'
                                    : 'bg-white/[0.04] border-white/[0.1] text-zinc-200'
                                }`}
                              >
                                {bp.has_premium && <Crown className="w-3 h-3 text-amber-300" />}
                                {bp.level || 0}/{bp.max_level || 60}
                              </span>
                            ) : (
                              <span className="text-zinc-600">—</span>
                            )}
                          </td>
                        )}
                        {vis.tower && (
                          <td className="py-4 px-4">
                            {(() => {
                              const tw = (cur['_tower'] as TowerInfo | undefined) || null;
                              if (!tw) return <span className="text-zinc-600">—</span>;
                              const evFromMap = tw.event_floors
                                ? Math.max(0, ...Object.values(tw.event_floors))
                                : 0;
                              const evCleared =
                                typeof tw.event_cleared === 'number'
                                  ? tw.event_cleared
                                  : evFromMap;
                              const hasEv =
                                Boolean(tw.event_name) ||
                                evCleared > 0 ||
                                Boolean(tw.active_event_floor);
                              const hasArena =
                                typeof tw.arena_floor === 'number' ||
                                typeof tw.arena_best === 'number' ||
                                Boolean(tw.active_arena_floor);
                              return (
                                <div className="space-y-1">
                                  {hasArena && (
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold tabular-nums ${
                                          tw.active_arena_floor
                                            ? 'border-white/30 bg-white/10 text-white animate-pulse'
                                            : 'border-white/[0.1] bg-white/[0.04] text-zinc-200'
                                        }`}
                                      >
                                        Stadium {tw.active_arena_floor ?? tw.arena_floor ?? tw.arena_best ?? 0}
                                        {!tw.active_arena_floor && tw.arena_max_floor
                                          ? `/${tw.arena_max_floor}`
                                          : ''}
                                      </span>
                                      {typeof tw.arena_sr === 'number' && (
                                        <span className="text-[10px] text-zinc-400 tabular-nums">
                                          SR {Math.max(0, (tw.arena_sr_cap ?? 25) - tw.arena_sr)}/
                                          {tw.arena_sr_cap ?? 25}
                                        </span>
                                      )}
                                      {typeof tw.arena_keys === 'number' && (
                                        <span className="text-[10px] text-amber-200/85 tabular-nums">
                                          {tw.arena_keys}/{tw.arena_keys_max ?? 56}K
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  {(tw.active_room || tw.infinite_room) && (
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold tabular-nums ${
                                          tw.active_room
                                            ? 'border-white/30 bg-white/10 text-white animate-pulse'
                                            : 'border-white/[0.1] bg-white/[0.04] text-zinc-300'
                                        }`}
                                      >
                                        Room {tw.active_room ?? tw.infinite_room}
                                      </span>
                                      {tw.rank_pct && (
                                        <span className="text-[10px] text-zinc-500">
                                          {tw.rank_pct}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  {hasEv && (
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold tabular-nums ${
                                          tw.active_event_floor
                                            ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200 animate-pulse'
                                            : 'border-white/[0.1] bg-white/[0.04] text-zinc-300'
                                        }`}
                                      >
                                        {tw.active_event_floor
                                          ? `Fl.${tw.active_event_floor}`
                                          : `${
                                              tw.event_name
                                                ? tw.event_name.replace(/\s*\([^)]*\)/, '')
                                                : 'Event'
                                            } Fl.${evCleared + 1}`}
                                      </span>
                                      {tw.event_rank && (
                                        <span className="text-[10px] text-zinc-500">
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
                          <td className="py-4 pl-4 pr-6">
                            <div className="flex items-center gap-2.5">
                              <div className="flex -space-x-2">
                                {accTeam.slice(0, 6).map((tu) => {
                                  const img = getUnitPortrait(tu.name);
                                  return img ? (
                                    <img
                                      key={tu.slot}
                                      src={img}
                                      alt={tu.name}
                                      title={tu.name}
                                      width={26}
                                      height={26}
                                      loading="lazy"
                                      className="w-6.5 h-6.5 rounded-full border border-[#0a0a0e] ring-1 ring-white/20 bg-[#121216] object-cover"
                                    />
                                  ) : null;
                                })}
                              </div>
                              <span className="text-[11px] text-zinc-400 font-medium tabular-nums">
                                {totalUnitsCnt > 0 ? `${totalUnitsCnt}` : ''}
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
          </>
        )}
      </section>
    </div>
  );
}
