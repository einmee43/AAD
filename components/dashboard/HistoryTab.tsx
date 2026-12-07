'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Clock,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { SegmentedBar, Sparkline } from '@/components/ui/Sparkline';
import {
  formatDuration,
  getMapThumbnail,
  getRarityStyle,
  isJunkReward,
  timeAgo,
  type Account,
  type RewardItem,
  type RunLog,
} from '@/lib/aaHelpers';

interface HistoryTabProps {
  accounts: Account[];
  filteredLogs: RunLog[];
  filteredLootSummary: {
    runCount: number;
    items: Array<{
      name: string;
      amount: number;
      runsWithDrop: number;
      category?: string;
      rarity?: string;
    }>;
  };
  analytics: {
    onlineCount: number;
    totalRuns: number;
    winrate: number;
    avgSec: number;
    gemsPerHr: number;
  };
  hours: number;
  setHours: (h: number) => void;
  search: string;
  setSearch: (s: string) => void;
  botFilter: string;
  setBotFilter: (b: string) => void;
  resultFilter: string;
  setResultFilter: (r: string) => void;
  readOnly: boolean;
  onClearLogs: () => void | Promise<void>;
  getRewardIcon: (item: RewardItem) => string | null;
  logsTruncated?: boolean;
  clearingLogs?: boolean;
}

function buildTrendSeries(logs: RunLog[], hours: number): { values: number[]; mode: 'gems' | 'runs' } {
  if (logs.length === 0) return { values: [], mode: 'gems' };
  const bucketCount = hours <= 1 ? 6 : hours <= 24 ? 12 : 14;
  let maxTs = 0;
  let totalGems = 0;
  for (const l of logs) {
    const t = new Date(l.created_at).getTime();
    if (Number.isFinite(t) && t > maxTs) maxTs = t;
    for (const r of l.rewards || []) {
      if (r.name === 'Gems') totalGems += Number(r.amount) || 0;
    }
  }
  if (maxTs === 0) return { values: [], mode: 'gems' };

  const mode: 'gems' | 'runs' = totalGems > 0 ? 'gems' : 'runs';
  const spanMs = Math.max(60_000, hours * 3600 * 1000);
  const startTs = maxTs - spanMs;
  const buckets = new Array<number>(bucketCount).fill(0);

  for (const l of logs) {
    const t = new Date(l.created_at).getTime();
    if (!Number.isFinite(t)) continue;
    const ratio = (t - startTs) / spanMs;
    const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor(ratio * bucketCount)));
    if (mode === 'gems') {
      for (const r of l.rewards || []) {
        if (r.name === 'Gems') buckets[idx] += Number(r.amount) || 0;
      }
    } else {
      buckets[idx] += 1;
    }
  }
  return { values: buckets, mode };
}

export default function HistoryTab({
  accounts,
  filteredLogs,
  filteredLootSummary,
  analytics,
  hours,
  setHours,
  search,
  setSearch,
  botFilter,
  setBotFilter,
  resultFilter,
  setResultFilter,
  readOnly,
  onClearLogs,
  getRewardIcon,
  logsTruncated = false,
  clearingLogs = false,
}: HistoryTabProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredKpis = useMemo(() => {
    const matchLogs = filteredLogs.filter((l) => !(l.mode || '').toLowerCase().includes('chest'));
    const totalRuns = matchLogs.length;
    const wins = matchLogs.filter((l) => l.result === 'Win').length;
    const losses = Math.max(0, totalRuns - wins);
    const winrate = totalRuns > 0 ? Math.round((wins / totalRuns) * 100) : 0;
    const totalSec = matchLogs.reduce((sum, l) => sum + (l.duration_sec || 0), 0);
    const avgSec = totalRuns > 0 ? Math.round(totalSec / totalRuns) : 0;

    let gemsTotal = 0;
    for (const log of filteredLogs) {
      for (const r of log.rewards || []) {
        if (!isJunkReward(r) && r.name === 'Gems') {
          gemsTotal += Number(r.amount) || 0;
        }
      }
    }
    const activeHours = totalSec > 0 ? Math.max(1 / 60, totalSec / 3600) : Math.max(1 / 60, hours);
    const gemsPerHr = Math.round(gemsTotal / activeHours);

    const scopedAccounts =
      botFilter !== 'ALL' ? accounts.filter((a) => a.bot_name === botFilter) : accounts;
    const onlineCount =
      botFilter !== 'ALL'
        ? scopedAccounts.filter((a) => a.live_status !== 'offline').length
        : analytics.onlineCount;

    return {
      onlineCount,
      accountTotal: scopedAccounts.length,
      totalRuns,
      wins,
      losses,
      winrate,
      avgSec,
      gemsPerHr,
    };
  }, [filteredLogs, accounts, botFilter, hours, analytics]);

  const trendSeries = useMemo(() => buildTrendSeries(filteredLogs, hours), [filteredLogs, hours]);

  const handleConfirmClear = async () => {
    await onClearLogs();
    setConfirmClear(false);
  };

  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Timeframe + Inline Two-Step Clear */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="ช่วงเวลาประวัติ">
          {[1, 24, 168].map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHours(h)}
              aria-pressed={hours === h}
              className="aa-chip"
            >
              {h === 1 ? '1 ชม. ล่าสุด' : h === 24 ? '24 ชม. ล่าสุด' : '7 วันล่าสุด'}
            </button>
          ))}
        </div>
        {!readOnly && (
          <div className="flex items-center gap-1.5">
            {confirmClear ? (
              <>
                <button
                  type="button"
                  disabled={clearingLogs}
                  onClick={handleConfirmClear}
                  className="aa-btn !h-9 !px-3.5 !text-xs bg-rose-600 hover:bg-rose-500 border-rose-400/60 text-white"
                >
                  {clearingLogs ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>{clearingLogs ? 'กำลังลบ...' : 'ยืนยันลบทั้งหมด'}</span>
                </button>
                <button
                  type="button"
                  disabled={clearingLogs}
                  onClick={() => setConfirmClear(false)}
                  className="aa-btn !h-9 !px-3 !text-xs"
                >
                  ยกเลิก
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={clearingLogs}
                onClick={() => setConfirmClear(true)}
                className="aa-btn aa-btn--danger"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ล้างประวัติ</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Truncation Notice Banner */}
      {logsTruncated && (
        <div
          role="status"
          className="rounded-xl border border-amber-400/35 bg-amber-950/25 px-3.5 py-2.5 flex items-center gap-2 text-xs text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            แสดง 200 รอบล่าสุด — ยอดรวมและสถิติคำนวณจาก 200 รอบนี้ (เลือกช่วงเวลาที่แคบลงเพื่อดูรายละเอียดครบถ้วน)
          </span>
        </div>
      )}

      {/* KPI Cards (computed from filteredLogs) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span>{botFilter !== 'ALL' ? `สถานะ ${botFilter}` : 'บอทออนไลน์'}</span>
            <Bot className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white tabular-nums">
            {filteredKpis.onlineCount}{' '}
            <span className="text-sm font-normal text-zinc-400">/ {filteredKpis.accountTotal}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>จำนวนรอบ &amp; Winrate</span>
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white tabular-nums">
            {filteredKpis.totalRuns}{' '}
            <span className="text-sm font-normal text-emerald-400">({filteredKpis.winrate}%)</span>
          </div>
          <SegmentedBar
            height={4}
            segments={[
              { value: filteredKpis.wins, color: '#34d399', label: 'ชนะ' },
              { value: filteredKpis.losses, color: '#f43f5e', label: 'แพ้' },
            ]}
          />
        </div>

        <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span>เวลาเฉลี่ยต่อรอบ</span>
            <Clock className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold text-white tabular-nums">
            {formatDuration(filteredKpis.avgSec)}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span>Gems / ชั่วโมง</span>
            <TrendingUp className="w-4 h-4 text-[var(--ember-1)]" />
          </div>
          <div className="flex items-end justify-between gap-2">
            <div className="text-2xl font-bold text-white tabular-nums">
              {filteredKpis.gemsPerHr.toLocaleString()}
            </div>
            <Sparkline
              data={trendSeries.values}
              width={76}
              height={26}
              stroke="var(--ember-1)"
              ariaLabel={
                trendSeries.mode === 'gems' ? 'กราฟแนวโน้ม Gems รายช่วงเวลา' : 'กราฟจำนวนรอบรายช่วงเวลา'
              }
              className="shrink-0"
            />
          </div>
        </div>
      </div>

      {/* Total & Per-Run Loot Summary */}
      {filteredLootSummary.items.length > 0 && (
        <section className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-200 tabular-nums">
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
                  className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl border font-medium tabular-nums ${st.badge}`}
                >
                  {icon && (
                    <img
                      src={icon}
                      alt={item.name}
                      width={16}
                      height={16}
                      loading="lazy"
                      className="w-4 h-4 rounded object-contain shrink-0"
                    />
                  )}
                  <span>
                    {item.name}:{' '}
                    <strong className="ml-0.5 text-white">+{item.amount.toLocaleString()}</strong>
                    <span className="ml-1.5 text-[11px] opacity-85">(เฉลี่ย {avgStr}/ตา)</span>
                  </span>
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* Run History Table */}
      <section className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/90 overflow-hidden">
        <div className="p-4 border-b border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">ตารางประวัติดรอปทุกรอบ</h2>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาด่าน / ไอเทม..."
                aria-label="ค้นหาด่านหรือไอเทมในประวัติ"
                className="w-full sm:w-52 pl-8 pr-7 py-1.5 text-xs rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] focus:border-[var(--ember-1)] text-white"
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
            <select
              value={botFilter}
              onChange={(e) => setBotFilter(e.target.value)}
              aria-label="กรองตามบอท"
              className="px-2.5 py-1.5 text-xs rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] text-zinc-100"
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
              aria-label="กรองตามผลลัพธ์"
              className="px-2.5 py-1.5 text-xs rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] text-zinc-100"
            >
              <option value="ALL">Win &amp; Lose</option>
              <option value="Win">Win</option>
              <option value="Lose">Lose</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-white/5">
          {filteredLogs.length === 0 ? (
            <div className="px-4 py-10 text-center space-y-2">
              <div className="text-xs text-zinc-400">ไม่พบประวัติการฟาร์ม</div>
              {(search.trim() || botFilter !== 'ALL' || resultFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setBotFilter('ALL');
                    setResultFilter('ALL');
                  }}
                  className="aa-btn !h-8 !px-3 !text-xs"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          ) : (
            filteredLogs.map((log) => {
              const lowMap = (log.map_name || '').toLowerCase();
              const lowMode = (log.mode || '').toLowerCase();
              const isChestLog = lowMode.includes('chest');
              const isPortal = lowMode.includes('portal') || lowMap.includes('portal');
              const isSky = lowMap.includes('sky');
              const isDungeon =
                !isChestLog && (lowMode.includes('dungeon') || lowMap.includes('dungeon'));
              const isChallenge = lowMap.includes('challenge');

              const thumbGradient = isChestLog
                ? 'from-amber-500/70 via-yellow-800/75 to-[#1a1004]'
                : isSky
                ? 'from-sky-500/70 via-indigo-700/75 to-[#0b1024]'
                : isPortal
                ? 'from-fuchsia-600/70 via-purple-800/75 to-[#12071d]'
                : isDungeon
                ? 'from-zinc-400/35 via-zinc-800/75 to-[#09090d]'
                : isChallenge
                ? 'from-amber-500/70 via-orange-800/75 to-[#190d05]'
                : 'from-zinc-400/30 via-zinc-800/70 to-[#09090d]';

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
                  className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {/* Real Map Thumbnail */}
                    <div className="relative w-28 sm:w-32 h-[68px] rounded-xl overflow-hidden shrink-0 border border-white/15 bg-[var(--color-surface-inset)]">
                      <img
                        src={getMapThumbnail(log.map_name, log.mode)}
                        alt={log.map_name}
                        width={128}
                        height={68}
                        loading="lazy"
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

                    {/* Center Info & Reward Chips (preserving rarity styling) */}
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
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 border border-[var(--color-border-subtle)] text-zinc-200">
                          {log.bot_name}
                        </span>
                      </div>

                      <div className="text-xs text-zinc-400 tabular-nums">
                        {isChestLog
                          ? 'Dungeon Chest'
                          : `${log.mode} • ${formatDuration(log.duration_sec)}`}
                      </div>

                      {cleanRewards.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {cleanRewards.map((r, idx) => {
                            const icon = getRewardIcon(r);
                            const st = getRarityStyle(r.rarity, r.name);
                            return (
                              <span
                                key={idx}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold tabular-nums ${st.badge}`}
                              >
                                {icon ? (
                                  <img
                                    src={icon}
                                    alt={r.name}
                                    width={16}
                                    height={16}
                                    loading="lazy"
                                    className="w-4 h-4 rounded object-contain shrink-0"
                                  />
                                ) : (
                                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                )}
                                <span>{r.name}</span>
                                <span className="text-white font-bold">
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
                    <div className="text-xs font-medium text-zinc-300 tabular-nums">
                      {hhmm} • {ddmm}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">{timeAgo(log.created_at)}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
