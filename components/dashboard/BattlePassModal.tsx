'use client';

import { useEffect } from 'react';
import { Crown, X } from 'lucide-react';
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
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={battlePass.season_name || 'Battle Pass'}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-amber-400/35 bg-[#12090c]/95 shadow-2xl overflow-hidden animate-fade-slide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-white truncate">
                  {battlePass.season_name || 'Battle Pass'}
                </h3>
                {battlePass.has_premium && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/45 text-amber-200">
                    ★ PREMIUM
                  </span>
                )}
              </div>
              <div className="text-xs text-zinc-400 mt-0.5">
                {botName} • {(battlePass.xp || 0).toLocaleString()} XP
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[70vh] overflow-y-auto kage-scroll">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-white/10 bg-black/30 p-3">
              <div className="text-[11px] text-zinc-400">ระดับปัจจุบัน</div>
              <div className="text-lg font-bold text-amber-300">
                {battlePass.level || 0}/{battlePass.max_level || 60}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-3">
              <div className="text-[11px] text-zinc-400">XP สะสม</div>
              <div className="text-lg font-bold text-white">
                {(battlePass.xp || 0).toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-3">
              <div className="text-[11px] text-zinc-400">รับสายฟรี</div>
              <div className="text-lg font-bold text-emerald-300">
                {battlePass.normal_claimed || 0}/{battlePass.max_level || 60}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-3">
              <div className="text-[11px] text-zinc-400">รับ Premium</div>
              <div className="text-lg font-bold text-amber-200">
                {battlePass.has_premium
                  ? `${battlePass.premium_claimed || 0}/${battlePass.max_level || 60}`
                  : 'ยังไม่มี'}
              </div>
            </div>
          </div>

          {Array.isArray(battlePass.tiers) && battlePass.tiers.length > 0 ? (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-zinc-400 border-b border-white/10">
                  <th className="pb-2 font-semibold">Tier</th>
                  <th className="pb-2 font-semibold">XP</th>
                  <th className="pb-2 font-semibold">สายฟรี</th>
                  <th className="pb-2 font-semibold">Premium</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {battlePass.tiers.map((t) => {
                  const unlocked = (battlePass.xp || 0) >= t.xp_req;
                  return (
                    <tr key={t.tier} className={unlocked ? 'bg-emerald-500/[0.03]' : 'opacity-65'}>
                      <td className="py-2 font-bold text-white">Tier {t.tier}</td>
                      <td className="py-2 text-zinc-400">{t.xp_req.toLocaleString()}</td>
                      <td className="py-2">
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
                      className="rounded-xl border border-white/10 bg-black/30 p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">{s.name}</div>
                        <div className="text-[11px] text-zinc-400">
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
      </div>
    </div>
  );
}
