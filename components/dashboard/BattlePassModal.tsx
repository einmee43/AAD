'use client';

import { useEffect, useRef } from 'react';
import { Crown, X } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';
import { SegmentedBar } from '@/components/ui/Sparkline';
import type { BattlePassInfo } from '@/lib/aaHelpers';

interface BattlePassModalProps {
  battlePass: BattlePassInfo;
  botName?: string;
  onClose: () => void;
}

export default function BattlePassModal({
  battlePass,
  botName,
  onClose,
}: BattlePassModalProps) {
  const activeTierRowRef = useRef<HTMLTableRowElement | null>(null);

  const maxLevel = Math.max(1, battlePass.max_level || 60);
  const currentLevel = Math.min(maxLevel, Math.max(0, battlePass.level || 0));
  const normalClaimed = Math.min(maxLevel, Math.max(0, battlePass.normal_claimed || 0));
  const unlockedUnclaimed = Math.max(0, currentLevel - normalClaimed);
  const remainingTiers = Math.max(0, maxLevel - currentLevel);
  const progressPct = Math.round((currentLevel / maxLevel) * 100);

  const activeTierNum =
    Array.isArray(battlePass.tiers) && battlePass.tiers.length > 0
      ? currentLevel > 0
        ? currentLevel
        : battlePass.tiers[0].tier
      : null;

  useEffect(() => {
    if (!activeTierRowRef.current) return;
    const id = requestAnimationFrame(() => {
      activeTierRowRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(id);
  }, [activeTierNum]);

  return (
    <ModalShell
      open={true}
      onClose={onClose}
      titleId="bp-modal-title"
      className="border-white/[0.14]"
    >
      {/* Editorial Modal Header */}
      <div className="relative overflow-hidden px-5 py-5 sm:px-7 sm:py-6 border-b border-white/[0.07] flex items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[radial-gradient(ellipse_60%_90%_at_15%_100%,rgba(245,182,56,0.12),transparent_72%)]"
        />
        <div className="relative z-10 flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/12 border border-amber-400/35 flex items-center justify-center shrink-0 shadow-[0_0_24px_rgba(245,182,56,0.18)]">
            <Crown className="w-6 h-6 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="bp-modal-title"
                className="text-lg font-bold text-white tracking-tight truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {battlePass.season_name || 'Battle Pass'}
              </h3>
              {battlePass.has_premium && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400/18 border border-amber-400/40 text-amber-200 tracking-wider">
                  ★ PREMIUM
                </span>
              )}
            </div>
            <div className="text-xs text-zinc-400 mt-0.5 tabular-nums">
              {botName} · {(battlePass.xp || 0).toLocaleString()} XP
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="relative z-10 w-9 h-9 flex items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 hover:text-white transition cursor-pointer shrink-0"
          aria-label="ปิดหน้าต่าง"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 sm:p-7 space-y-6 max-h-[72vh] overflow-y-auto kage-scroll">
        {/* Hairline 4-Stat Ledger */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 sm:gap-0 sm:divide-x sm:divide-white/[0.07]">
          <div className="sm:pr-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              ระดับปัจจุบัน
            </div>
            <div
              className="text-2xl font-bold text-white tabular-nums mt-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <span className="awge-gold-text">{currentLevel}</span>
              <span className="text-sm font-normal text-zinc-500">/{maxLevel}</span>
            </div>
          </div>
          <div className="sm:px-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              XP สะสม
            </div>
            <div
              className="text-2xl font-bold text-white tabular-nums mt-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {(battlePass.xp || 0).toLocaleString()}
            </div>
          </div>
          <div className="sm:px-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              รับสายฟรี
            </div>
            <div
              className="text-2xl font-bold text-emerald-300 tabular-nums mt-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {normalClaimed}
              <span className="text-sm font-normal text-zinc-500">/{maxLevel}</span>
            </div>
          </div>
          <div className="sm:pl-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              รับ Premium
            </div>
            <div
              className="text-2xl font-bold text-amber-200 tabular-nums mt-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {battlePass.has_premium
                ? `${battlePass.premium_claimed || 0}/${maxLevel}`
                : '—'}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2.5 pt-4 border-t border-white/[0.065]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-zinc-200 tabular-nums">
              ความคืบหน้า {progressPct}%
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                รับแล้ว {normalClaimed}
              </span>
              {unlockedUnclaimed > 0 && (
                <span className="inline-flex items-center gap-1.5 text-amber-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  รอรับ {unlockedUnclaimed}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-white/20" />
                เหลือ {remainingTiers}
              </span>
            </div>
          </div>
          <div className="awge-bar-sheen rounded-full overflow-hidden">
            <SegmentedBar
              height={6}
              segments={[
                { value: normalClaimed, color: '#34d399', label: 'รับแล้ว' },
                { value: unlockedUnclaimed, color: '#fbbf24', label: 'ปลดล็อกรอรับ' },
                { value: remainingTiers, color: 'rgba(255,255,255,0.08)', label: 'ยังไม่ปลดล็อก' },
              ]}
            />
          </div>
        </div>

        {Array.isArray(battlePass.tiers) && battlePass.tiers.length > 0 ? (
          <div className="overflow-x-auto kage-scroll border-t border-white/[0.065] pt-2">
            <table className="w-full min-w-[440px] text-xs text-left">
              <thead>
                <tr className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 border-b border-white/[0.065]">
                  <th className="py-3 pr-3">Tier</th>
                  <th className="py-3 pr-3">XP</th>
                  <th className="py-3 pr-3">สายฟรี</th>
                  <th className="py-3">Premium</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {battlePass.tiers.map((t) => {
                  const unlocked = (battlePass.xp || 0) >= t.xp_req;
                  const isCurrent = t.tier === activeTierNum;
                  return (
                    <tr
                      key={t.tier}
                      ref={isCurrent ? activeTierRowRef : undefined}
                      className={
                        isCurrent
                          ? 'bg-amber-500/[0.11]'
                          : unlocked
                          ? 'bg-white/[0.015]'
                          : 'opacity-50'
                      }
                    >
                      <td className="py-2.5 pr-3 pl-2 font-bold text-white whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-2">
                          <span>Tier {t.tier}</span>
                          {isCurrent && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/35 text-amber-200">
                              ปัจจุบัน
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-zinc-400 tabular-nums whitespace-nowrap">
                        {t.xp_req.toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="text-zinc-200">{t.normal || '—'}</span>
                        {t.n_claimed && (
                          <span className="ml-1.5 text-[10px] text-emerald-400 font-bold">✓</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-2">
                        <span className="text-amber-200/95">{t.premium || '—'}</span>
                        {t.p_claimed && (
                          <span className="ml-1.5 text-[10px] text-amber-300 font-bold">✓</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          Array.isArray(battlePass.seasons) &&
          battlePass.seasons.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-white/[0.065]">
              <div className="text-xs text-zinc-400">
                ประวัติซีซั่นที่มีความคืบหน้า (เปิดหน้า Battle Pass ในเกม 1 ครั้งหากต้องการซิงค์ของรางวัลราย Tier)
              </div>
              <div className="divide-y divide-white/[0.055] border-t border-b border-white/[0.055]">
                {battlePass.seasons.map((s) => (
                  <div
                    key={s.id}
                    className="py-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{s.name}</div>
                      <div className="text-[11px] text-zinc-500 tabular-nums mt-0.5">
                        {s.xp.toLocaleString()} XP · รับแล้ว {s.normal_claimed || 0} Tier
                      </div>
                    </div>
                    {s.has_premium && (
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400/18 border border-amber-400/35 text-amber-200">
                        PREMIUM
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )
        )}
      </div>
    </ModalShell>
  );
}
