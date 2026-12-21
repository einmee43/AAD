'use client';

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Bot, Crown, Layers, Share2 } from 'lucide-react';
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
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 opacity-50" />;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 text-[var(--ember-1)]" />
    ) : (
      <ArrowUp className="w-3 h-3 text-[var(--ember-1)]" />
    );
  };

  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Multi-Bot Aggregate Shop KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {vis.status && (
          <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>บอทออนไลน์รวม</span>
              <Bot className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-white tabular-nums">
              {onlineCount}{' '}
              <span className="text-sm font-normal text-zinc-400">/ {accounts.length}</span>
            </div>
            <SegmentedBar
              height={4}
              segments={[
                { value: statusSplit.farming, color: '#34d399', label: 'กำลังฟาร์ม' },
                { value: statusSplit.lobby, color: '#fbbf24', label: 'อยู่ล็อบบี้' },
                { value: statusSplit.offline, color: '#f43f5e', label: 'ออฟไลน์' },
              ]}
            />
          </div>
        )}

        {vis.currencies && vis.curSet.has('gems') && (
          <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>รวม Gems ทุกบอท</span>
              <img
                src="/icons/gems.webp"
                alt="Gems"
                width={16}
                height={16}
                className="w-4 h-4 object-contain"
              />
            </div>
            <div className="text-2xl font-bold text-white tabular-nums">
              {formatCompact(multiBotTotals.gems)}
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('pearls') && (
          <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>รวม Pearls ทุกบอท</span>
              <img
                src="/icons/pearls.png"
                alt="Pearls"
                width={16}
                height={16}
                className="w-4 h-4 object-contain"
              />
            </div>
            <div className="text-2xl font-bold text-pink-200 tabular-nums">
              {formatCompact(multiBotTotals.pearls)}
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('reroll') && (
          <div className="rounded-2xl border border-purple-500/30 bg-[var(--color-surface-1)]/90 p-4">
            <div className="flex items-center justify-between text-xs text-purple-300/90 mb-1">
              <span>รวม Trait Reroll</span>
              <img
                src="/item-icons/Reroll_Token.png"
                alt="Trait Reroll"
                width={16}
                height={16}
                className="w-4 h-4 object-contain"
              />
            </div>
            <div className="text-2xl font-bold text-purple-200 tabular-nums">
              {multiBotTotals.traitRerolls.toLocaleString()}
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('remnant') && (
          <div className="rounded-2xl border border-cyan-500/30 bg-[var(--color-surface-1)]/90 p-4">
            <div className="flex items-center justify-between text-xs text-cyan-300/90 mb-1">
              <span>รวม Star Remnant</span>
              <img
                src="/icons/star_remnant.webp"
                alt="Star Remnant"
                width={16}
                height={16}
                className="w-4 h-4 object-contain"
              />
            </div>
            <div className="text-2xl font-bold text-cyan-200 tabular-nums">
              {multiBotTotals.starRemnants.toLocaleString()}
            </div>
          </div>
        )}
      </div>

      {/* Multi-Bot Comparison Table / Mobile Cards */}
      <section className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 overflow-hidden">
        <div className="p-4 border-b border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--ember-1)]" />
              ตารางสถานะบอททั้งหมด ({accounts.length} บัญชี)
            </h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              กดที่ชื่อบอทหรือแถวเพื่อสลับไปดูหน้าของที่ได้ &amp; กระเป๋าของบอทนั้นทันที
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
                onClick={onOpenShare}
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
          <div className="p-8 text-center text-xs text-zinc-400">ยังไม่มีบอทเชื่อมต่อเข้ามา</div>
        ) : (
          <>
            {/* Mobile Stacked Bot Cards */}
            <div className="md:hidden divide-y divide-white/5">
              {sortedRows.map(({ acc, origIdx, cur, accLvl, gems, rr, rem }) => {
                const bp = cur['_battlepass'] as BattlePassInfo | undefined;
                const isSelected = shareSelectedBots.includes(acc.bot_name);
                return (
                  <div
                    key={acc.id}
                    className="p-3.5 space-y-2.5 bg-[var(--color-surface-1)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {!readOnly && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleShareBot(acc.bot_name)}
                            className="mt-1 w-4 h-4 rounded accent-white cursor-pointer shrink-0"
                            aria-label={`เลือก ${acc.bot_name}`}
                          />
                        )}
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectBot(origIdx)}
                            className="text-sm font-bold text-white hover:underline text-left truncate block cursor-pointer"
                          >
                            {acc.bot_name}
                          </button>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {acc.roblox_username || '-'}
                            {vis.currencies && vis.curSet.has('level') && accLvl > 0 && accLvl < 999
                              ? ` • Lv.${accLvl}`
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
                      <div className="text-xs text-zinc-300 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--color-surface-inset)]">
                        <span className="truncate font-medium">
                          {acc.current_map || 'Main Lobby'}
                        </span>
                        <span className="text-[11px] text-zinc-400 shrink-0">
                          {acc.current_mode || 'Lobby'}
                          {acc.current_wave && acc.current_wave !== '-'
                            ? ` • ${acc.current_wave}`
                            : ''}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                      {vis.currencies && vis.curSet.has('gems') && (
                        <div className="rounded-lg bg-[var(--color-surface-inset)] px-2.5 py-1.5 flex items-center justify-between">
                          <span className="text-zinc-400">Gems</span>
                          <span className="font-bold text-white">{formatCompact(gems)}</span>
                        </div>
                      )}
                      {vis.currencies && vis.curSet.has('reroll') && (
                        <div className="rounded-lg bg-[var(--color-surface-inset)] px-2.5 py-1.5 flex items-center justify-between">
                          <span className="text-zinc-400">Reroll</span>
                          <span className="font-bold text-purple-200">{rr.toLocaleString()}</span>
                        </div>
                      )}
                      {vis.currencies && vis.curSet.has('remnant') && (
                        <div className="rounded-lg bg-[var(--color-surface-inset)] px-2.5 py-1.5 flex items-center justify-between">
                          <span className="text-zinc-400">Remnant</span>
                          <span className="font-bold text-cyan-200">{rem.toLocaleString()}</span>
                        </div>
                      )}
                      {vis.currencies &&
                        vis.curSet.has('candies') &&
                        Number(cur['Stadium Candies'] ?? cur['HalloweenCandies'] ?? 0) > 0 && (
                          <div className="rounded-lg bg-[var(--color-surface-inset)] px-2.5 py-1.5 flex items-center justify-between">
                            <span className="text-zinc-400">Candies</span>
                            <span className="font-bold text-fuchsia-200">
                              {formatCompact(
                                Number(cur['Stadium Candies'] ?? cur['HalloweenCandies'] ?? 0)
                              )}
                            </span>
                          </div>
                        )}
                      {vis.battlepass && bp && (
                        <div className="rounded-lg bg-[var(--color-surface-inset)] px-2.5 py-1.5 flex items-center justify-between">
                          <span className="text-zinc-400">BP</span>
                          <span className="font-bold text-amber-200 inline-flex items-center gap-1">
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

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto kage-scroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wider text-zinc-400 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)]">
                    {!readOnly && <th className="py-3 px-3 w-8" />}
                    <th className="py-3 px-3 font-semibold sticky left-0 z-10 bg-[var(--color-surface-1)]">
                      บอท / ไอดี
                    </th>
                    {vis.status && (
                      <th
                        className="py-3 px-3 font-semibold"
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
                          className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                        >
                          <span>สถานะ</span>
                          {renderSortIcon('status')}
                        </button>
                      </th>
                    )}
                    {vis.currencies && vis.curSet.has('level') && (
                      <th
                        className="py-3 px-3 font-semibold text-right"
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
                          className="inline-flex items-center gap-1 hover:text-white cursor-pointer ml-auto"
                        >
                          <span>Level</span>
                          {renderSortIcon('level')}
                        </button>
                      </th>
                    )}
                    {vis.status && <th className="py-3 px-3 font-semibold">ด่าน / เวฟ</th>}
                    {vis.currencies && vis.curSet.has('gems') && (
                      <th
                        className="py-3 px-3 font-semibold text-right"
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
                          className="inline-flex items-center gap-1 hover:text-white cursor-pointer ml-auto"
                        >
                          <span>Gems</span>
                          {renderSortIcon('gems')}
                        </button>
                      </th>
                    )}
                    {vis.currencies && vis.curSet.has('pearls') && (
                      <th className="py-3 px-3 font-semibold text-right">Pearls</th>
                    )}
                    {vis.currencies && vis.curSet.has('gold') && (
                      <th className="py-3 px-3 font-semibold text-right">Gold</th>
                    )}
                    {vis.currencies && vis.curSet.has('dawn') && (
                      <th className="py-3 px-3 font-semibold text-right">Dawn</th>
                    )}
                    {vis.currencies && vis.curSet.has('candies') && (
                      <th className="py-3 px-3 font-semibold text-right">Candies</th>
                    )}
                    {vis.currencies && vis.curSet.has('reroll') && (
                      <th
                        className="py-3 px-3 font-semibold text-right"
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
                          className="inline-flex items-center gap-1 hover:text-white cursor-pointer ml-auto"
                        >
                          <span>Reroll</span>
                          {renderSortIcon('reroll')}
                        </button>
                      </th>
                    )}
                    {vis.currencies && vis.curSet.has('remnant') && (
                      <th
                        className="py-3 px-3 font-semibold text-right"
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
                          className="inline-flex items-center gap-1 hover:text-white cursor-pointer ml-auto"
                        >
                          <span>Remnant</span>
                          {renderSortIcon('remnant')}
                        </button>
                      </th>
                    )}
                    {vis.battlepass && <th className="py-3 px-3 font-semibold">Battle Pass</th>}
                    {vis.tower && <th className="py-3 px-3 font-semibold">หอคอย</th>}
                    {vis.units && <th className="py-3 px-3 font-semibold">ทีม &amp; คลัง</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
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
                        className="hover:bg-white/[0.04] cursor-pointer transition-colors group"
                      >
                        {!readOnly && (
                          <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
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
                        <td className="py-3 px-3 sticky left-0 z-10 bg-[var(--color-surface-1)] group-hover:bg-[var(--color-surface-2)] transition-colors">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectBot(origIdx);
                            }}
                            className="text-left cursor-pointer"
                          >
                            <div className="font-bold text-white group-hover:underline">
                              {acc.bot_name}
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              {acc.roblox_username || '-'}
                            </div>
                          </button>
                        </td>
                        {vis.status && (
                          <td className="py-3 px-3">
                            <StatusPill
                              status={acc.live_status}
                              size="sm"
                              timestamp={timeAgo(acc.last_heartbeat)}
                            />
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('level') && (
                          <td className="py-3 px-3 text-right tabular-nums">
                            {accLvl > 0 && accLvl < 999 ? (
                              <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-200 font-bold">
                                Lv.{accLvl}
                              </span>
                            ) : (
                              <span className="text-zinc-400">-</span>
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
                          <td className="py-3 px-3 text-right font-bold text-white tabular-nums">
                            {formatCompact(gems)}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('pearls') && (
                          <td className="py-3 px-3 text-right font-bold text-pink-200 tabular-nums">
                            {formatCompact(Number(cur['Summer Pearls'] || 0))}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('gold') && (
                          <td className="py-3 px-3 text-right font-semibold text-amber-200 tabular-nums">
                            {formatCompact(Number(cur['Gold'] || 0))}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('dawn') && (
                          <td className="py-3 px-3 text-right font-semibold text-amber-300 tabular-nums">
                            {Number(cur['Dawn Coins'] || 0).toLocaleString()}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('candies') && (
                          <td className="py-3 px-3 text-right font-semibold text-fuchsia-200 tabular-nums">
                            {formatCompact(
                              Number(cur['Stadium Candies'] ?? cur['HalloweenCandies'] ?? 0)
                            )}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('reroll') && (
                          <td className="py-3 px-3 text-right font-bold text-purple-200 tabular-nums">
                            {rr.toLocaleString()}
                          </td>
                        )}
                        {vis.currencies && vis.curSet.has('remnant') && (
                          <td className="py-3 px-3 text-right font-bold text-cyan-200 tabular-nums">
                            {rem.toLocaleString()}
                          </td>
                        )}
                        {vis.battlepass && (
                          <td className="py-3 px-3 tabular-nums">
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
                              <span className="text-zinc-400">-</span>
                            )}
                          </td>
                        )}
                        {vis.tower && (
                          <td className="py-3 px-3">
                            {(() => {
                              const tw = (cur['_tower'] as TowerInfo | undefined) || null;
                              if (!tw) return <span className="text-zinc-400">-</span>;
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
                                    <div className="flex items-center gap-1.5">
                                      {tw.active_arena_floor ? (
                                        <span className="px-2 py-0.5 rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/20 text-[10px] font-bold text-fuchsia-200 animate-pulse tabular-nums">
                                          ⚔️ Stadium {tw.active_arena_floor}
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/10 text-[10px] font-bold text-fuchsia-200 tabular-nums">
                                          Stadium {tw.arena_floor ?? tw.arena_best ?? 0}
                                          {tw.arena_max_floor ? `/${tw.arena_max_floor}` : ''}
                                        </span>
                                      )}
                                      {typeof tw.arena_sr === 'number' && (
                                        <span className="text-[10px] text-cyan-300/90 font-semibold tabular-nums">
                                          SR {Math.max(0, (tw.arena_sr_cap ?? 25) - tw.arena_sr)}/
                                          {tw.arena_sr_cap ?? 25} left
                                        </span>
                                      )}
                                      {typeof tw.arena_keys === 'number' && (
                                        <span className="text-[10px] text-amber-300/90 font-semibold tabular-nums">
                                          • {tw.arena_keys}/{tw.arena_keys_max ?? 56} Keys
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  {(tw.active_room || tw.infinite_room) && (
                                    <div className="flex items-center gap-1.5">
                                      {tw.active_room ? (
                                        <span className="px-2 py-0.5 rounded-lg border border-purple-400/45 bg-purple-500/20 text-[11px] font-bold text-purple-200 animate-pulse tabular-nums">
                                          ⚔️ Room {tw.active_room}
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-lg border border-purple-400/30 bg-purple-500/10 text-[11px] font-bold text-purple-200 tabular-nums">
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
                                        <span className="px-2 py-0.5 rounded-lg border border-teal-400/45 bg-teal-500/20 text-[10px] font-bold text-teal-200 animate-pulse tabular-nums">
                                          ⚔️ Fl.{tw.active_event_floor}
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-lg border border-teal-400/30 bg-teal-500/10 text-[10px] font-bold text-teal-200 tabular-nums">
                                          {tw.event_name
                                            ? tw.event_name.replace(/\s*\([^)]*\)/, '')
                                            : 'Event'}{' '}
                                          Fl.{evCleared + 1}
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
                                      width={24}
                                      height={24}
                                      loading="lazy"
                                      className="w-6 h-6 rounded-full border border-white/25 bg-[var(--color-surface-inset)] object-cover"
                                    />
                                  ) : null;
                                })}
                              </div>
                              <span className="text-[11px] text-zinc-300 font-semibold tabular-nums">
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
          </>
        )}
      </section>
    </div>
  );
}
