'use client';

import { Bot, Clock, Search, Sparkles, Trash2, TrendingUp, Trophy } from 'lucide-react';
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
  onClearLogs: () => void;
  getRewardIcon: (item: RewardItem) => string | null;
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
}: HistoryTabProps) {
  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Timeframe + Clear */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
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
          <button type="button" onClick={onClearLogs} className="aa-btn aa-btn--danger">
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
            <span className="text-sm font-normal text-emerald-400">({analytics.winrate}%)</span>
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
                      width={16}
                      height={16}
                      loading="lazy"
                      className="w-4 h-4 rounded object-contain shrink-0"
                    />
                  )}
                  <span>
                    {item.name}:{' '}
                    <strong className="ml-0.5 text-white">+{item.amount.toLocaleString()}</strong>
                    <span className="ml-1.5 text-[11px] opacity-80">(เฉลี่ย {avgStr}/ตา)</span>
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
              aria-label="กรองตามบอท"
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
              aria-label="กรองตามผลลัพธ์"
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
                                    width={16}
                                    height={16}
                                    loading="lazy"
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
                    <div className="text-[11px] text-zinc-500 mt-0.5">{timeAgo(log.created_at)}</div>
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
