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
      className="border-amber-400/35"
    >
      <div className="p-4 sm:p-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
            <Crown className="w-6 h-6 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 id="bp-modal-title" className="text-base font-bold text-white truncate">
                {battlePass.season_name || 'Battle Pass'}
              </h3>
              {battlePass.has_premium && (
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/45 text-amber-200">
                  ★ PREMIUM
                </span>
              )}
            </div>
            <div className="text-xs text-zinc-400 mt-0.5 tabular-nums">
              {botName} • {(battlePass.xp || 0).toLocaleString()} XP
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2.5 min-w-10 min-h-10 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white cursor-pointer shrink-0"
          aria-label="ปิดหน้าต่าง"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 sm:p-5 space-y-4 max-h-[70vh] overflow-y-auto kage-scroll">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)] p-3">
            <div className="text-[11px] text-zinc-400">ระดับปัจจุบัน</div>
            <div className="text-lg font-bold text-amber-300 tabular-nums">
              {currentLevel}/{maxLevel}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)] p-3">
            <div className="text-[11px] text-zinc-400">XP สะสม</div>
            <div className="text-lg font-bold text-white tabular-nums">
              {(battlePass.xp || 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)] p-3">
            <div className="text-[11px] text-zinc-400">รับสายฟรี</div>
            <div className="text-lg font-bold text-emerald-300 tabular-nums">
              {normalClaimed}/{maxLevel}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)] p-3">
            <div className="text-[11px] text-zinc-400">รับ Premium</div>
            <div className="text-lg font-bold text-amber-200 tabular-nums">
              {battlePass.has_premium
                ? `${battlePass.premium_claimed || 0}/${maxLevel}`
                : 'ยังไม่มี'}
            </div>
          </div>
        </div>

        {/* Tier / Claim Progress Bar */}
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-zinc-200">
              ความคืบหน้า Battle Pass ({progressPct}%)
            </span>
            <div className="flex flex-wrap items-center gap-3 text-zinc-400 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                รับแล้ว {normalClaimed}
              </span>
              {unlockedUnclaimed > 0 && (
                <span className="inline-flex items-center gap-1.5 text-amber-200">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  ปลดล็อกรอรับ {unlockedUnclaimed}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-white/15" />
                คงเหลือ {remainingTiers}
              </span>
            </div>
          </div>
          <SegmentedBar
            height={6}
            segments={[
              { value: normalClaimed, color: '#34d399', label: 'รับแล้ว' },
              { value: unlockedUnclaimed, color: '#fbbf24', label: 'ปลดล็อกรอรับ' },
              { value: remainingTiers, color: 'rgba(255,255,255,0.08)', label: 'ยังไม่ปลดล็อก' },
            ]}
          />
        </div>

        {Array.isArray(battlePass.tiers) && battlePass.tiers.length > 0 ? (
          <div className="overflow-x-auto kage-scroll">
            <table className="w-full min-w-[440px] text-xs text-left">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-zinc-400 border-b border-[var(--color-border-subtle)]">
                  <th className="pb-2 pr-3 font-semibold">Tier</th>
                  <th className="pb-2 pr-3 font-semibold">XP</th>
                  <th className="pb-2 pr-3 font-semibold">สายฟรี</th>
                  <th className="pb-2 font-semibold">Premium</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {battlePass.tiers.map((t) => {
                  const unlocked = (battlePass.xp || 0) >= t.xp_req;
                  const isCurrent = t.tier === activeTierNum;
                  return (
                    <tr
                      key={t.tier}
                      ref={isCurrent ? activeTierRowRef : undefined}
                      className={
                        isCurrent
                          ? 'bg-amber-500/15 ring-1 ring-inset ring-amber-400/40'
                          : unlocked
                          ? 'bg-emerald-500/[0.04]'
                          : 'opacity-65'
                      }
                    >
                      <td className="py-2 pr-3 font-bold text-white whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <span>Tier {t.tier}</span>
                          {isCurrent && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200">
                              ปัจจุบัน
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-zinc-400 tabular-nums whitespace-nowrap">
                        {t.xp_req.toLocaleString()}
                      </td>
                      <td className="py-2 pr-3">
                        <span className="text-zinc-200">{t.normal || '-'}</span>
                        {t.n_claimed && (
                          <span className="ml-1.5 text-[10px] text-emerald-400 font-bold">✓</span>
                        )}
                      </td>
                      <td className="py-2">
                        <span className="text-amber-200">{t.premium || '-'}</span>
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
            <div className="space-y-2">
              <div className="text-xs font-semibold text-zinc-300">
                ประวัติซีซั่นที่มีความคืบหน้า (เปิดหน้า Battle Pass ในเกม 1 ครั้งหากต้องการซิงค์ตารางของรางวัลราย Tier)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {battlePass.seasons.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)] p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{s.name}</div>
                      <div className="text-[11px] text-zinc-400 tabular-nums">
                        {s.xp.toLocaleString()} XP • รับแล้ว {s.normal_claimed || 0} Tier
                      </div>
                    </div>
                    {s.has_premium && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-400/20 text-amber-200">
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
