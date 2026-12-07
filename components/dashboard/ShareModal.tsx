'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Share2, ShieldAlert, X } from 'lucide-react';
import {
  ALL_SHARE_CURRENCIES,
  ALL_SHARE_SECTIONS,
  SHARE_CURRENCY_META,
  SHARE_PRESETS,
  SHARE_SECTION_META,
  type ShareCurrencyKey,
  type ShareSectionKey,
} from '@/lib/shareConfig';
import type { Account } from '@/lib/aaHelpers';

const EXPIRY_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: 24, label: '24 ชม.' },
  { value: 168, label: '7 วัน' },
  { value: 720, label: '30 วัน' },
  { value: null, label: 'ไม่หมดอายุ' },
];

interface ShareModalProps {
  accounts: Account[];
  shareSelectedBots: string[];
  setShareSelectedBots: React.Dispatch<React.SetStateAction<string[]>>;
  originUrl: string;
  copiedId: string | null;
  onCopyText: (id: string, text: string) => void;
  onClose: () => void;
}

export default function ShareModal({
  accounts,
  shareSelectedBots,
  setShareSelectedBots,
  originUrl,
  copiedId,
  onCopyText,
  onClose,
}: ShareModalProps) {
  const [shareOrderLabel, setShareOrderLabel] = useState('Nexty Shop • Live Farm');
  const [shareHours, setShareHours] = useState(24);
  const [expiresInHours, setExpiresInHours] = useState<number | null>(168);
  const [shareSections, setShareSections] = useState<ShareSectionKey[]>(ALL_SHARE_SECTIONS);
  const [shareCurrencies, setShareCurrencies] =
    useState<ShareCurrencyKey[]>(ALL_SHARE_CURRENCIES);
  const [shareFocusText, setShareFocusText] = useState('');
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [revokeSuccess, setRevokeSuccess] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleGenerateShareLink = async () => {
    setShareBusy(true);
    setShareError(null);
    setRevokeSuccess(null);
    try {
      const focusKeywords = shareFocusText
        .split(/[,|\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botNames: shareSelectedBots,
          label: shareOrderLabel,
          hours: shareHours,
          expiresInHours,
          sections: shareSections,
          currencies: shareSections.includes('currencies') ? shareCurrencies : [],
          focusKeywords,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.path) {
        setShareError(data?.error || `สร้างลิงก์ไม่สำเร็จ (${res.status})`);
      } else {
        const url = `${originUrl}${data.path}`;
        setGeneratedShareUrl(url);
        onCopyText('share-link-url', url);
      }
    } catch {
      setShareError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อสร้างลิงก์ได้');
    } finally {
      setShareBusy(false);
    }
  };

  const handleRevokeAllLinks = async () => {
    setRevokeBusy(true);
    setShareError(null);
    setRevokeSuccess(null);
    try {
      const res = await fetch('/api/share/revoke', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setShareError(data?.error || `ยกเลิกลิงก์เก่าไม่สำเร็จ (${res.status})`);
      } else {
        setGeneratedShareUrl(null);
        setConfirmRevoke(false);
        setRevokeSuccess('ยกเลิกลิงก์แชร์เก่าทั้งหมดเรียบร้อยแล้ว ลิงก์ที่เคยส่งก่อนหน้าจะใช้งานไม่ได้ทันที');
      }
    } catch {
      setShareError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อยกเลิกลิงก์ได้');
    } finally {
      setRevokeBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="สร้างลิงก์แชร์ให้ลูกค้า"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-red-500/35 bg-[#12080c]/95 shadow-2xl overflow-hidden animate-fade-slide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-5 h-5 text-emerald-300" />
            <div>
              <h3 className="text-sm font-bold text-white">สร้างลิงก์แชร์ให้ลูกค้า (Read-Only)</h3>
              <p className="text-[11px] text-zinc-400">
                เลือกว่าจะให้ลูกค้าเห็นส่วนไหนบ้าง (ซ่อนส่วนอื่นทั้งหน้าเว็บและ API อัตโนมัติ)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto kage-scroll">
          <div>
            <label className="block text-zinc-400 mb-1.5">
              ชื่อร้าน / ชื่อออเดอร์ (โชว์ให้ลูกค้าเห็น)
            </label>
            <input
              value={shareOrderLabel}
              onChange={(e) => setShareOrderLabel(e.target.value)}
              placeholder="เช่น Nexty Shop • Order คุณเอ"
              className="w-full px-3 py-2 rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400 text-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-zinc-400">
                เลือกบอทที่ต้องการให้ลูกค้าดู (
                {shareSelectedBots.length === 0 ? 'ทุกบอท' : `${shareSelectedBots.length} บอท`})
              </span>
              {shareSelectedBots.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShareSelectedBots([])}
                  className="text-red-300 hover:text-white cursor-pointer"
                >
                  เลือกทั้งหมด
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {accounts.map((a) => {
                const active = shareSelectedBots.includes(a.bot_name);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() =>
                      setShareSelectedBots((prev) =>
                        prev.includes(a.bot_name)
                          ? prev.filter((b) => b !== a.bot_name)
                          : [...prev, a.bot_name]
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                      active
                        ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                        : 'bg-black/40 border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {a.bot_name} ({a.roblox_username || '?'})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Shop Order Presets */}
          <div className="pt-2 border-t border-white/10">
            <label className="block text-zinc-400 mb-1.5">Preset งานรับจ้าง (เลือกด่วน)</label>
            <div className="flex flex-wrap gap-1.5">
              {SHARE_PRESETS.map((p) => {
                const isSame =
                  p.sections.length === shareSections.length &&
                  p.sections.every((s) => shareSections.includes(s)) &&
                  p.currencies.length === shareCurrencies.length &&
                  p.currencies.every((c) => shareCurrencies.includes(c));
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setShareSections(p.sections);
                      setShareCurrencies(p.currencies);
                      if (p.focusKeywords) setShareFocusText(p.focusKeywords.join(', '));
                    }}
                    className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                      isSame
                        ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                        : 'bg-black/40 border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Granular Section Checkboxes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-zinc-400">
                เลือกรายละเอียดที่จะให้ลูกค้าเห็น ({shareSections.length}/{ALL_SHARE_SECTIONS.length}{' '}
                หมวด)
              </span>
              <button
                type="button"
                onClick={() =>
                  setShareSections((prev) =>
                    prev.length === ALL_SHARE_SECTIONS.length ? ['status'] : ALL_SHARE_SECTIONS
                  )
                }
                className="text-red-300 hover:text-white cursor-pointer"
              >
                {shareSections.length === ALL_SHARE_SECTIONS.length
                  ? 'เลือกเฉพาะสถานะ'
                  : 'เปิดทั้งหมด'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {SHARE_SECTION_META.map((sec) => {
                const checked = shareSections.includes(sec.key);
                return (
                  <label
                    key={sec.key}
                    className={`flex items-start gap-2 p-2 rounded-xl border cursor-pointer transition ${
                      checked
                        ? 'bg-emerald-500/15 border-emerald-400/45 text-white'
                        : 'bg-black/35 border-white/10 text-zinc-400 hover:border-white/25'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setShareSections((prev) => {
                          if (prev.includes(sec.key)) {
                            const next = prev.filter((k) => k !== sec.key);
                            return next.length > 0 ? next : prev;
                          }
                          return [...prev, sec.key];
                        })
                      }
                      className="mt-0.5 w-3.5 h-3.5 rounded accent-emerald-500 cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-[11px] leading-tight truncate">
                        {sec.label}
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate mt-0.5">{sec.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Currency Sub-Filter */}
          {shareSections.includes('currencies') && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-zinc-400">
                  เลือกสกุลเงิน / แต้มที่จะแสดง ({shareCurrencies.length}/
                  {ALL_SHARE_CURRENCIES.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setShareCurrencies((prev) =>
                      prev.length === ALL_SHARE_CURRENCIES.length
                        ? ['gems']
                        : ALL_SHARE_CURRENCIES
                    )
                  }
                  className="text-red-300 hover:text-white cursor-pointer"
                >
                  {shareCurrencies.length === ALL_SHARE_CURRENCIES.length
                    ? 'เหลือเฉพาะ Gems'
                    : 'เปิดทุกสกุลเงิน'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SHARE_CURRENCY_META.map((cm) => {
                  const active = shareCurrencies.includes(cm.key);
                  return (
                    <button
                      key={cm.key}
                      type="button"
                      onClick={() =>
                        setShareCurrencies((prev) =>
                          prev.includes(cm.key)
                            ? prev.filter((k) => k !== cm.key)
                            : [...prev, cm.key]
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                        active
                          ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                          : 'bg-black/40 border-white/10 text-zinc-400 hover:border-white/25'
                      }`}
                    >
                      {cm.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Keyword Filter */}
          <div>
            <label className="block text-zinc-400 mb-1">
              กรองเฉพาะชื่อไอเทมที่ลูกค้าจ้าง (ไม่บังคับ — เว้นว่าง = แสดงทุกไอเทม)
            </label>
            <input
              value={shareFocusText}
              onChange={(e) => setShareFocusText(e.target.value)}
              placeholder="เช่น Gems, Dawn Coin, Portal, Star Fruit, Remnant (คั่นด้วยคอมม่า)"
              className="w-full px-3 py-2 rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400 text-white"
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {['Gems', 'Dawn Coin', 'Star Remnant', 'Trait Reroll', 'Portal', 'Star Fruit'].map(
                (tag) => {
                  const parts = shareFocusText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const hasTag = parts.some((p) => p.toLowerCase() === tag.toLowerCase());
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        const next = hasTag
                          ? parts.filter((p) => p.toLowerCase() !== tag.toLowerCase())
                          : [...parts, tag];
                        setShareFocusText(next.join(', '));
                      }}
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer ${
                        hasTag
                          ? 'bg-purple-500/25 border-purple-400/60 text-purple-100'
                          : 'bg-black/40 border-white/10 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      + {tag}
                    </button>
                  );
                }
              )}
              {shareFocusText.trim() && (
                <button
                  type="button"
                  onClick={() => setShareFocusText('')}
                  className="px-2 py-0.5 rounded-md text-[10px] text-rose-300 hover:text-white cursor-pointer"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 mb-1.5">ช่วงเวลาเริ่มต้นสำหรับนับของที่ได้</label>
              <div className="flex flex-wrap gap-1.5">
                {[1, 24, 168].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setShareHours(h)}
                    className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      shareHours === h
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-black/40 border-white/10 text-zinc-300'
                    }`}
                  >
                    {h === 1 ? '1 ชม.' : h === 24 ? '24 ชม.' : '7 วัน'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1.5">อายุการใช้งานของลิงก์แชร์</label>
              <div className="flex flex-wrap gap-1.5">
                {EXPIRY_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setExpiresInHours(opt.value)}
                    className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      expiresInHours === opt.value
                        ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                        : 'bg-black/40 border-white/10 text-zinc-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {shareError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-rose-300"
            >
              {shareError}
            </div>
          )}

          {revokeSuccess && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-950/30 p-2.5 text-amber-200">
              {revokeSuccess}
            </div>
          )}

          {generatedShareUrl && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-3 space-y-2">
              <div className="font-semibold text-emerald-300 flex items-center justify-between">
                <span>ลิงก์แชร์พร้อมส่งให้ลูกค้าแล้ว!</span>
                <a
                  href={generatedShareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-white hover:underline"
                >
                  เปิดดูตัวอย่าง <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={generatedShareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 font-mono text-[11px] text-zinc-200"
                />
                <button
                  type="button"
                  onClick={() => onCopyText('share-link-url', generatedShareUrl)}
                  className="px-3 py-1.5 rounded-lg bg-white text-zinc-950 font-bold cursor-pointer shrink-0"
                >
                  {copiedId === 'share-link-url' ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {/* Revoke All Previous Links */}
          <div className="rounded-xl border border-rose-500/25 bg-rose-950/15 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-rose-200/90">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="text-[11px]">
                ต้องการปิดการเข้าถึงลิงก์ที่เคยส่งให้ลูกค้าเก่าทั้งหมด?
              </span>
            </div>
            {confirmRevoke ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={revokeBusy}
                  onClick={handleRevokeAllLinks}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  {revokeBusy ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิกทั้งหมด'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRevoke(false)}
                  className="px-2 py-1 rounded-lg bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRevoke(true)}
                className="aa-btn aa-btn--danger !h-8 !px-3 !text-[11px]"
              >
                ยกเลิกลิงก์เก่าทั้งหมด
              </button>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
            <button type="button" onClick={onClose} className="aa-btn !h-9 !px-4">
              ปิด
            </button>
            <button
              type="button"
              disabled={shareBusy}
              onClick={handleGenerateShareLink}
              className="aa-btn aa-btn--primary !h-9 !px-4 disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{shareBusy ? 'กำลังสร้าง...' : 'สร้าง & คัดลอกลิงก์'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
