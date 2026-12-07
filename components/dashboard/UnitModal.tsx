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
      <div className="p-4 sm:p-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className={`w-16 h-16 rounded-xl shrink-0 ${cardTheme.frame}`}>
            <div
              className="w-full h-full rounded-[9px] overflow-hidden flex items-end justify-center"
              style={{ background: cardTheme.innerBg }}
            >
              {portraitUrl ? (
                <img
                  src={portraitUrl}
                  alt={unit.name}
                  width={64}
                  height={64}
                  className="w-full h-full object-contain object-bottom pt-1"
                />
              ) : (
                <Shield className="w-7 h-7 mb-3 text-purple-300/80" />
              )}
            </div>
          </div>
          <div className="min-w-0">
            <h3 id="unit-modal-title" className="text-base font-bold text-white truncate">
              {unit.name}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white/10 text-zinc-200">
                {unit.rarity}
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 tabular-nums">
                รวมทั้งหมด {allBotsTotal || unit.totalAmount} ตัว
              </span>
              {(allBotsShiny || unit.shinyAmount) > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/40 text-amber-200 tabular-nums">
                  ✦ Shiny {allBotsShiny || unit.shinyAmount}
                </span>
              )}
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

      <div className="p-4 sm:p-5 max-h-[60vh] overflow-y-auto kage-scroll">
        <div className="overflow-x-auto kage-scroll">
          <table className="w-full min-w-[480px] text-xs text-left">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-zinc-400 border-b border-[var(--color-border-subtle)]">
                <th className="pb-2 pr-3 font-semibold">บอท</th>
                <th className="pb-2 pr-3 font-semibold">ระดับ / Lv</th>
                <th className="pb-2 pr-3 font-semibold">Shiny</th>
                <th className="pb-2 pr-3 font-semibold">Trait</th>
                <th className="pb-2 pr-3 font-semibold">สถานะ</th>
                <th className="pb-2 font-semibold text-right">จำนวน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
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
                        ? 'bg-[var(--color-surface-2)]/70 hover:bg-[var(--color-surface-2)]'
                        : 'hover:bg-white/5'
                    }
                  >
                    <td className="py-2.5 pr-3 font-semibold text-white whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{botName}</span>
                        {isActiveBot && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 text-emerald-300">
                            บอทนี้
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-zinc-200 tabular-nums whitespace-nowrap">
                      {v.level
                        ? `Lv.${v.level}`
                        : v.max_xp
                        ? `${v.max_xp.toLocaleString()} XP`
                        : 'Lv.1'}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {v.shiny ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 font-bold text-[10px]">
                          ✦ SHINY
                        </span>
                      ) : (
                        <span className="text-zinc-400">ปกติ</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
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
                        <span className="text-zinc-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {v.equipped ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                          ใส่ทีม
                        </span>
                      ) : (
                        <span className="text-zinc-400">ในคลัง</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-bold text-white tabular-nums whitespace-nowrap">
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
