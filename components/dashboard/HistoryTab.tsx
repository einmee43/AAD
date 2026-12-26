'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Search,
  Sparkles,
  Trash2,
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

function buildTrendSeries(
  logs: RunLog[],
  hours: number
): { values: number[]; mode: 'gems' | 'runs' } {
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

  const hasActiveFilters = Boolean(search.trim() || botFilter !== 'ALL' || resultFilter !== 'ALL');

  return (
    <div className="space-y-5 awge-view-enter">
      {/* V2 Open Editorial History Hero & KPI Band */}
      <section className="awge-panel awge-specular-top px-6 py-7 sm:px-9 sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 awge-mist-drift bg-[radial-gradient(ellipse_66%_75%_at_25%_100%,rgba(214,174,114,0.085),rgba(48,90,104,0.055)_45%,transparent_76%)]"
        />
        <div
          aria-hidden="true"
          className="awge-watermark awge-watermark-rise absolute -bottom-4 sm:-bottom-8 right-4 sm:right-8"
          style={{ fontSize: 'clamp(4.4rem, 14vw, 12rem)' }}
        >
          DROPS
        </div>

        <div className="relative z-10 space-y-7">
          {/* Top Row: Title + Timeframe Pills + Clear Logs */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold tracking-[0.16em] uppercase text-zinc-400">
                Drop Telemetry Log
              </div>
              <h1
                className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-[1.1]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <span>ประวัติ</span>
                <span className="awge-gold-text">ดรอป</span>
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="ช่วงเวลาประวัติ"
              >
                {[1, 24, 168].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHours(h)}
                    aria-pressed={hours === h}
                    className="aa-chip !h-9 !px-4 text-xs"
                  >
                    {h === 1 ? '1 ชม.' : h === 24 ? '24 ชม.' : '7 วัน'}
                  </button>
                ))}
              </div>
              {!readOnly && (
                <div className="flex items-center gap-1.5 pl-1">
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
                      className="aa-btn aa-btn--danger !h-9 !px-3.5 text-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ล้างประวัติ</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Open Hairline KPI Strip (zero boxy cards!) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 pt-6 border-t border-white/[0.07] lg:divide-x lg:divide-white/[0.07]">
            <div className="lg:pr-7 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                {botFilter !== 'ALL' ? `สถานะ ${botFilter}` : 'บอทออนไลน์'}
              </div>
              <div
                className="text-3xl sm:text-4xl font-bold text-white tabular-nums tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {filteredKpis.onlineCount}
                <span className="text-lg font-normal text-zinc-500 ml-1">
                  / {filteredKpis.accountTotal}
                </span>
              </div>
            </div>

            <div className="lg:px-7 space-y-2">
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                รอบที่จบ · Winrate
              </div>
              <div
                className="text-3xl sm:text-4xl font-bold text-white tabular-nums tracking-tight flex items-baseline gap-2"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <span>{filteredKpis.totalRuns}</span>
                <span className="text-base font-semibold text-emerald-400">
                  {filteredKpis.winrate}%
                </span>
              </div>
              <SegmentedBar
                height={4}
                segments={[
                  { value: filteredKpis.wins, color: '#34d399', label: 'ชนะ' },
                  { value: filteredKpis.losses, color: '#f43f5e', label: 'แพ้' },
                ]}
              />
            </div>

            <div className="lg:px-7 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                เฉลี่ยต่อรอบ
              </div>
              <div
                className="text-3xl sm:text-4xl font-bold text-white tabular-nums tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {formatDuration(filteredKpis.avgSec)}
              </div>
            </div>

            <div className="lg:pl-7 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                Gems / ชั่วโมง
              </div>
              <div className="flex items-end justify-between gap-3">
                <div
                  className="text-3xl sm:text-4xl font-bold text-white tabular-nums tracking-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {filteredKpis.gemsPerHr.toLocaleString()}
                </div>
                <Sparkline
                  data={trendSeries.values}
                  width={92}
                  height={32}
                  stroke="#e4c694"
                  fill="#d2b483"
                  ariaLabel={
                    trendSeries.mode === 'gems'
                      ? 'กราฟแนวโน้ม Gems รายช่วงเวลา'
                      : 'กราฟจำนวนรอบรายช่วงเวลา'
                  }
                  className="shrink-0 mb-1"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Truncation Notice */}
      {logsTruncated && (
        <div
          role="status"
          className="rounded-full border border-amber-400/30 bg-[#120e07]/85 px-5 py-2.5 flex items-center gap-2.5 text-xs text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
          <span>
            แสดง 200 รอบล่าสุด — ยอดรวมและสถิติคำนวณจาก 200 รอบนี้ (เลือกช่วงเวลาที่แคบลงเพื่อดูรายละเอียดครบถ้วน)
          </span>
        </div>
      )}

      {/* Loot Summary Ledger */}
      {filteredLootSummary.items.length > 0 && (
        <section className="awge-panel awge-specular-top px-5 py-4 sm:px-7 sm:py-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400 tabular-nums">
              สรุปของที่ได้ ({filteredLootSummary.runCount} ตา)
            </h2>
            <span className="text-[11px] text-zinc-500">
              ยอดรวมทั้งหมด · เฉลี่ยต่อรอบ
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
                  className={`inline-flex items-center gap-2 text-xs pl-2.5 pr-3.5 py-1.5 rounded-full border font-medium tabular-nums backdrop-blur-sm ${st.badge}`}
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
                  <span>{item.name}</span>
                  <strong className="text-white font-bold">
                    +{item.amount.toLocaleString()}
                  </strong>
                  <span className="text-[11px] opacity-75">{avgStr}/ตา</span>
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* V2 Editorial Run Timeline */}
      <section className="awge-panel awge-specular-top">
        <div className="px-5 py-4 sm:px-7 sm:py-5 border-b border-white/[0.065] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-white tracking-tight">
              ไทม์ไลน์ทุกรอบ
            </h2>
            <span className="text-xs text-zinc-500 tabular-nums">{filteredLogs.length}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาด่าน / ไอเทม..."
                aria-label="ค้นหาด่านหรือไอเทมในประวัติ"
                className="awge-input w-full sm:w-56 pl-9 pr-8 h-9 text-xs rounded-full"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <select
              value={botFilter}
              onChange={(e) => setBotFilter(e.target.value)}
              aria-label="กรองตามบอท"
              className="awge-input h-9 px-3.5 text-xs rounded-full cursor-pointer"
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
              className="awge-input h-9 px-3.5 text-xs rounded-full cursor-pointer"
            >
              <option value="ALL">Win &amp; Lose</option>
              <option value="Win">Win</option>
              <option value="Lose">Lose</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-white/[0.055]">
          {filteredLogs.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-3">
              <div className="text-sm font-medium text-zinc-400">
                ไม่พบประวัติการฟาร์มในช่วงเวลานี้
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setBotFilter('ALL');
                    setResultFilter('ALL');
                  }}
                  className="aa-btn !h-9 !px-4 !text-xs"
                >
                  ล้างตัวกรองทั้งหมด
                </button>
              )}
            </div>
          ) : (
            filteredLogs.map((log) => {
              const lowMap = (log.map_name || '').toLowerCase();
              const lowMode = (log.mode || '').toLowerCase();
              const isChestLog = lowMode.includes('chest');
              const isPortal = lowMode.includes('portal') || lowMap.includes('portal');
              const isDungeon =
                !isChestLog && (lowMode.includes('dungeon') || lowMap.includes('dungeon'));
              const isChallenge = lowMap.includes('challenge');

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
                <article
                  key={log.id}
                  className="group px-5 py-4 sm:px-7 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.028] transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    {/* Crisp Cinematic Map Thumbnail */}
                    <div className="relative w-28 sm:w-36 h-[72px] rounded-2xl overflow-hidden shrink-0 border border-white/[0.1] bg-[#08080b]">
                      <img
                        src={getMapThumbnail(log.map_name, log.mode)}
                        alt={log.map_name}
                        width={144}
                        height={72}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/15 to-transparent" />
                      <span className="absolute bottom-1.5 left-2 text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-black/65 border border-white/10 text-zinc-100 backdrop-blur-md">
                        {modeLabel}
                      </span>
                    </div>

                    {/* Center Details & Loot Pills */}
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            isChestLog
                              ? 'bg-amber-500/12 border-amber-400/35 text-amber-200'
                              : log.result === 'Win'
                              ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-300'
                              : 'bg-rose-500/12 border-rose-400/35 text-rose-300'
                          }`}
                        >
                          {isChestLog ? 'เปิดกล่อง' : log.result === 'Win' ? 'ชนะ' : 'แพ้'}
                        </span>
                        <span
                          className="text-sm sm:text-[15px] font-bold text-white truncate"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {log.map_name}
                        </span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] text-zinc-300">
                          {log.bot_name}
                        </span>
                      </div>

                      <div className="text-xs text-zinc-500 tabular-nums">
                        {isChestLog
                          ? 'Dungeon Chest'
                          : `${log.mode} · ${formatDuration(log.duration_sec)}`}
                      </div>

                      {cleanRewards.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {cleanRewards.map((r, idx) => {
                            const icon = getRewardIcon(r);
                            const st = getRarityStyle(r.rarity, r.name);
                            return (
                              <span
                                key={idx}
                                className={`inline-flex items-center gap-1.5 pl-2 pr-2.5 py-1 rounded-full border text-xs font-medium tabular-nums ${st.badge}`}
                              >
                                {icon ? (
                                  <img
                                    src={icon}
                                    alt={r.name}
                                    width={15}
                                    height={15}
                                    loading="lazy"
                                    className="w-3.5 h-3.5 rounded object-contain shrink-0"
                                  />
                                ) : (
                                  <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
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
                        <div className="pt-0.5 text-[11px] text-zinc-600">
                          ไม่มีของดรอปเพิ่มในรอบนี้
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Timestamp */}
                  <div className="text-left sm:text-right shrink-0 sm:pl-4">
                    <div className="text-xs font-semibold text-zinc-200 tabular-nums">
                      {hhmm} · {ddmm}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      {timeAgo(log.created_at)}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
