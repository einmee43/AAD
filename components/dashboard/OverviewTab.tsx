'use client';

import { Bot, Crown, Layers, Share2 } from 'lucide-react';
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
  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Multi-Bot Aggregate Shop KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {vis.status && (
          <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>บอทออนไลน์รวม</span>
              <Bot className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-white">
              {onlineCount}{' '}
              <span className="text-sm font-normal text-zinc-500">/ {accounts.length}</span>
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('gems') && (
          <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>รวม Gems ทุกบอท</span>
              <img src="/icons/gems.webp" alt="Gems" width={16} height={16} className="w-4 h-4 object-contain" />
            </div>
            <div className="text-2xl font-bold text-white">
              {formatCompact(multiBotTotals.gems)}
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('pearls') && (
          <div className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>รวม Pearls ทุกบอท</span>
              <img src="/icons/pearls.png" alt="Pearls" width={16} height={16} className="w-4 h-4 object-contain" />
            </div>
            <div className="text-2xl font-bold text-pink-200">
              {formatCompact(multiBotTotals.pearls)}
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('reroll') && (
          <div className="rounded-2xl border border-purple-500/30 bg-[#130816]/85 p-4">
            <div className="flex items-center justify-between text-xs text-purple-300/80 mb-1">
              <span>รวม Trait Reroll</span>
              <img
                src="/item-icons/Reroll_Token.png"
                alt="Trait Reroll"
                width={16}
                height={16}
                className="w-4 h-4 object-contain"
              />
            </div>
            <div className="text-2xl font-bold text-purple-200">
              {multiBotTotals.traitRerolls.toLocaleString()}
            </div>
          </div>
        )}

        {vis.currencies && vis.curSet.has('remnant') && (
          <div className="rounded-2xl border border-cyan-500/30 bg-[#08131a]/85 p-4">
            <div className="flex items-center justify-between text-xs text-cyan-300/80 mb-1">
              <span>รวม Star Remnant</span>
              <img
                src="/icons/star_remnant.webp"
                alt="Star Remnant"
                width={16}
                height={16}
                className="w-4 h-4 object-contain"
              />
            </div>
            <div className="text-2xl font-bold text-cyan-200">
              {multiBotTotals.starRemnants.toLocaleString()}
            </div>
          </div>
        )}
      </div>

      {/* Multi-Bot Comparison Table */}
      <section className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 overflow-hidden">
        <div className="p-4 border-b border-red-500/20 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-red-400" />
              ตารางสถานะบอททั้งหมด ({accounts.length} บัญชี)
            </h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              กดที่แถวเพื่อสลับไปดูหน้าของที่ได้ &amp; กระเป๋าของบอทนั้นทันที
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
          <div className="p-8 text-center text-xs text-zinc-500">ยังไม่มีบอทเชื่อมต่อเข้ามา</div>
        ) : (
          <div className="overflow-x-auto kage-scroll">
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-zinc-400 border-b border-white/10 bg-black/25">
                  {!readOnly && <th className="py-3 px-3 w-8" />}
                  {vis.status && <th className="py-3 px-3 font-semibold">สถานะ</th>}
                  <th className="py-3 px-3 font-semibold">บอท / ไอดี</th>
                  {vis.currencies && vis.curSet.has('level') && (
                    <th className="py-3 px-3 font-semibold">Level</th>
                  )}
                  {vis.status && <th className="py-3 px-3 font-semibold">ด่าน / เวฟ</th>}
                  {vis.currencies && vis.curSet.has('gems') && (
                    <th className="py-3 px-3 font-semibold">Gems</th>
                  )}
                  {vis.currencies && vis.curSet.has('pearls') && (
                    <th className="py-3 px-3 font-semibold">Pearls</th>
                  )}
                  {vis.currencies && vis.curSet.has('gold') && (
                    <th className="py-3 px-3 font-semibold">Gold</th>
                  )}
                  {vis.currencies && vis.curSet.has('dawn') && (
                    <th className="py-3 px-3 font-semibold">Dawn</th>
                  )}
                  {vis.currencies && vis.curSet.has('reroll') && (
                    <th className="py-3 px-3 font-semibold">Reroll</th>
                  )}
                  {vis.currencies && vis.curSet.has('remnant') && (
                    <th className="py-3 px-3 font-semibold">Remnant</th>
                  )}
                  {vis.battlepass && <th className="py-3 px-3 font-semibold">Battle Pass</th>}
                  {vis.tower && <th className="py-3 px-3 font-semibold">หอคอย</th>}
                  {vis.units && <th className="py-3 px-3 font-semibold">ทีม &amp; คลัง</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {accounts.map((acc, idx) => {
                  const snap = snapshotMap.get(acc.id);
                  const cur = snap?.currencies || {};
                  const accLvl = Number(cur['_level']) || 0;
                  const accTeam = Array.isArray(cur['_team']) ? (cur['_team'] as TeamUnit[]) : [];
                  const accUnits = Array.isArray(cur['_units'])
                    ? (cur['_units'] as CollectionUnit[])
                    : [];
                  const totalUnitsCnt = accUnits.reduce(
                    (sum, u) => sum + (Number(u.amount) || 1),
                    0
                  );
                  const rr = Number(cur['Trait Reroll'] || 0);
                  const rem =
                    Number(cur['Star Remnant'] || 0) ||
                    Number(cur['_star_remnant_limited'] || 0) +
                      Number(cur['_star_remnant_regular'] || 0);
                  const bp = cur['_battlepass'] as BattlePassInfo | undefined;
                  const isSelected = shareSelectedBots.includes(acc.bot_name);

                  return (
                    <tr
                      key={acc.id}
                      onClick={() => onSelectBot(idx)}
                      className="hover:bg-white/[0.04] cursor-pointer transition-colors"
                    >
                      {!readOnly && (
                        <td
                          className="py-3 px-3"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShareSelectedBots((prev) =>
                              prev.includes(acc.bot_name)
                                ? prev.filter((b) => b !== acc.bot_name)
                                : [...prev, acc.bot_name]
                            );
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="w-3.5 h-3.5 rounded accent-red-500 cursor-pointer"
                            aria-label={`เลือก ${acc.bot_name}`}
                          />
                        </td>
                      )}
                      {vis.status && (
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                              acc.live_status === 'farming'
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                : acc.live_status === 'lobby'
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                acc.live_status === 'farming'
                                  ? 'bg-emerald-400 animate-pulse'
                                  : acc.live_status === 'lobby'
                                  ? 'bg-amber-400'
                                  : 'bg-rose-500'
                              }`}
                            />
                            {acc.live_status === 'farming'
                              ? 'ฟาร์ม'
                              : acc.live_status === 'lobby'
                              ? 'Lobby'
                              : 'ออฟไลน์'}
                            <span className="opacity-70">• {timeAgo(acc.last_heartbeat)}</span>
                          </span>
                        </td>
                      )}
                      <td className="py-3 px-3">
                        <div className="font-bold text-white">{acc.bot_name}</div>
                        <div className="text-[11px] text-zinc-400">
                          {acc.roblox_username || '-'}
                        </div>
                      </td>
                      {vis.currencies && vis.curSet.has('level') && (
                        <td className="py-3 px-3">
                          {accLvl > 0 && accLvl < 999 ? (
                            <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-200 font-bold">
                              Lv.{accLvl}
                            </span>
                          ) : (
                            <span className="text-zinc-500">-</span>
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
                        <td className="py-3 px-3 font-bold text-white">
                          {formatCompact(Number(cur['Gems'] || 0))}
                        </td>
                      )}
                      {vis.currencies && vis.curSet.has('pearls') && (
                        <td className="py-3 px-3 font-bold text-pink-200">
                          {formatCompact(Number(cur['Summer Pearls'] || 0))}
                        </td>
                      )}
                      {vis.currencies && vis.curSet.has('gold') && (
                        <td className="py-3 px-3 font-semibold text-amber-200">
                          {formatCompact(Number(cur['Gold'] || 0))}
                        </td>
                      )}
                      {vis.currencies && vis.curSet.has('dawn') && (
                        <td className="py-3 px-3 font-semibold text-amber-300">
                          {Number(cur['Dawn Coins'] || 0).toLocaleString()}
                        </td>
                      )}
                      {vis.currencies && vis.curSet.has('reroll') && (
                        <td className="py-3 px-3 font-bold text-purple-200">
                          {rr.toLocaleString()}
                        </td>
                      )}
                      {vis.currencies && vis.curSet.has('remnant') && (
                        <td className="py-3 px-3 font-bold text-cyan-200">
                          {rem.toLocaleString()}
                        </td>
                      )}
                      {vis.battlepass && (
                        <td className="py-3 px-3">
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
                            <span className="text-zinc-500">-</span>
                          )}
                        </td>
                      )}
                      {vis.tower && (
                        <td className="py-3 px-3">
                          {(() => {
                            const tw = (cur['_tower'] as TowerInfo | undefined) || null;
                            if (!tw) return <span className="text-zinc-500">-</span>;
                            const evFromMap = tw.event_floors
                              ? Math.max(0, ...Object.values(tw.event_floors))
                              : 0;
                            const evCleared =
                              typeof tw.event_cleared === 'number' ? tw.event_cleared : evFromMap;
                            const hasEv =
                              Boolean(tw.event_name) ||
                              evCleared > 0 ||
                              Boolean(tw.active_event_floor);
                            return (
                              <div className="space-y-1">
                                {(tw.active_room || tw.infinite_room) && (
                                  <div className="flex items-center gap-1.5">
                                    {tw.active_room ? (
                                      <span className="px-2 py-0.5 rounded-lg border border-purple-400/45 bg-purple-500/20 text-[11px] font-bold text-purple-200 animate-pulse">
                                        ⚔️ Room {tw.active_room}
                                      </span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded-lg border border-purple-400/30 bg-purple-500/10 text-[11px] font-bold text-purple-200">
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
                                      <span className="px-2 py-0.5 rounded-lg border border-teal-400/45 bg-teal-500/20 text-[10px] font-bold text-teal-200 animate-pulse">
                                        ⚔️ Fl.{tw.active_event_floor}
                                      </span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded-lg border border-teal-400/30 bg-teal-500/10 text-[10px] font-bold text-teal-200">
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
                                    className="w-6 h-6 rounded-full border border-white/25 bg-[#12070a] object-cover"
                                  />
                                ) : null;
                              })}
                            </div>
                            <span className="text-[11px] text-zinc-300 font-semibold">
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
        )}
      </section>
    </div>
  );
}
