'use client';

import { Shield, X } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';
import {
  getTraitIcon,
  getUnitCardTheme,
  TRAIT_DISPLAY_NAME,
  type Account,
  type CollectionUnit,
  type GroupedCollectionUnit,
  type Snapshot,
} from '@/lib/aaHelpers';

interface UnitModalProps {
  unit: GroupedCollectionUnit;
  accounts: Account[];
  activeAccount: Account | null;
  snapshotMap: Map<string, Snapshot>;
  getUnitPortrait: (name: string) => string;
  onClose: () => void;
}

export default function UnitModal({
  unit,
  accounts,
  activeAccount,
  snapshotMap,
  getUnitPortrait,
  onClose,
}: UnitModalProps) {
  const portraitUrl = getUnitPortrait(unit.name);
  const cardTheme = getUnitCardTheme(
    unit.name,
    unit.primaryTrait,
    unit.rarity,
    unit.shinyAmount > 0
  );

  const crossBotRows: Array<{ botName: string; unit: CollectionUnit }> = [];
  for (const acc of accounts) {
    const snap = snapshotMap.get(acc.id);
    const list = Array.isArray(snap?.currencies?.['_units'])
      ? (snap!.currencies['_units'] as CollectionUnit[])
      : [];
    for (const u of list) {
      if (u.name.toLowerCase() === unit.name.toLowerCase()) {
        crossBotRows.push({ botName: acc.bot_name, unit: u });
      }
    }
  }
  const allBotsTotal = crossBotRows.reduce((sum, r) => sum + (Number(r.unit.amount) || 1), 0);
  const allBotsShiny = crossBotRows.reduce(
    (sum, r) => sum + (r.unit.shiny ? Number(r.unit.amount) || 1 : 0),
    0
  );

  const displayRows =
    crossBotRows.length > 0
      ? crossBotRows
      : unit.variants.map((u) => ({
          botName: activeAccount?.bot_name || 'Bot 1',
          unit: u,
        }));

  return (
    <ModalShell open={true} onClose={onClose} titleId="unit-modal-title">
      {/* Hero Header with Soft Aura */}
      <div className="relative overflow-hidden px-5 py-5 sm:px-7 sm:py-6 border-b border-white/[0.07] flex items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-[radial-gradient(ellipse_55%_90%_at_12%_100%,rgba(255,255,255,0.08),transparent_72%)]"
        />
        <div className="relative z-10 flex items-center gap-4 min-w-0">
          <div className={`w-18 h-18 rounded-2xl shrink-0 shadow-[0_14px_34px_rgba(0,0,0,0.65)] ${cardTheme.frame}`}>
            <div
              className="w-full h-full rounded-[13px] overflow-hidden flex items-end justify-center"
              style={{ background: cardTheme.innerBg }}
            >
              {portraitUrl ? (
                <img
                  src={portraitUrl}
                  alt={unit.name}
                  width={72}
                  height={72}
                  className="w-full h-full object-contain object-bottom pt-1"
                />
              ) : (
                <Shield className="w-7 h-7 mb-4 text-zinc-300/70" />
              )}
            </div>
          </div>
          <div className="min-w-0 space-y-1.5">
            <h3
              id="unit-modal-title"
              className="text-lg sm:text-xl font-bold text-white tracking-tight truncate"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {unit.name}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/[0.07] border border-white/[0.12] text-zinc-200">
                {unit.rarity}
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-400/35 text-emerald-300 tabular-nums">
                รวม {allBotsTotal || unit.totalAmount} ตัว
              </span>
              {(allBotsShiny || unit.shinyAmount) > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400/18 border border-amber-400/40 text-amber-200 tabular-nums">
                  ✦ Shiny {allBotsShiny || unit.shinyAmount}
                </span>
              )}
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

      {/* Hairline Cross-Bot Sheet */}
      <div className="px-5 py-4 sm:px-7 sm:py-5 max-h-[60vh] overflow-y-auto kage-scroll">
        <div className="overflow-x-auto kage-scroll">
          <table className="w-full min-w-[480px] text-xs text-left">
            <thead>
              <tr className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 border-b border-white/[0.065]">
                <th className="pb-3 pr-3">บอท</th>
                <th className="pb-3 pr-3">ระดับ / Lv</th>
                <th className="pb-3 pr-3">Shiny</th>
                <th className="pb-3 pr-3">Trait</th>
                <th className="pb-3 pr-3">สถานะ</th>
                <th className="pb-3 text-right">จำนวน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.055]">
              {displayRows.map(({ botName, unit: v }, i) => {
                const tImg = getTraitIcon(v.trait);
                const tName =
                  v.trait_name || (v.trait ? TRAIT_DISPLAY_NAME[v.trait] || v.trait : null);
                const isActiveBot = Boolean(
                  activeAccount?.bot_name && botName === activeAccount.bot_name
                );
                return (
                  <tr
                    key={`${botName}-${v.id || i}`}
                    className={
                      isActiveBot
                        ? 'bg-white/[0.03] hover:bg-white/[0.045] transition-colors'
                        : 'hover:bg-white/[0.025] transition-colors'
                    }
                  >
                    <td className="py-3 pr-3 font-semibold text-white whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span>{botName}</span>
                        {isActiveBot && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-400/35 text-emerald-300">
                            บอทนี้
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-zinc-200 tabular-nums whitespace-nowrap">
                      {v.level
                        ? `Lv.${v.level}`
                        : v.max_xp
                        ? `${v.max_xp.toLocaleString()} XP`
                        : 'Lv.1'}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      {v.shiny ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400/18 border border-amber-400/35 text-amber-200 font-bold text-[10px]">
                          ✦ SHINY
                        </span>
                      ) : (
                        <span className="text-zinc-500">ปกติ</span>
                      )}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      {tName ? (
                        <span className="inline-flex items-center gap-1.5 text-zinc-100 font-medium">
                          {tImg && (
                            <img
                              src={tImg}
                              alt={tName}
                              width={16}
                              height={16}
                              className="w-4 h-4 object-contain"
                            />
                          )}
                          {tName}
                          {v.trait_tier ? ` ${v.trait_tier}` : ''}
                        </span>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      {v.equipped ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-400/30 text-emerald-300 text-[10px] font-semibold">
                          ใส่ทีม
                        </span>
                      ) : (
                        <span className="text-zinc-500">ในคลัง</span>
                      )}
                    </td>
                    <td className="py-3 text-right font-bold text-white tabular-nums whitespace-nowrap">
                      x{v.amount}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </ModalShell>
  );
}
