'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink, Eye, Share2, ShieldAlert, X } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';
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
  const [generatedFingerprint, setGeneratedFingerprint] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [revokeSuccess, setRevokeSuccess] = useState<string | null>(null);

  const focusKeywords = useMemo(
    () =>
      shareFocusText
        .split(/[,|\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    [shareFocusText]
  );

  const currentFingerprint = useMemo(
    () =>
      JSON.stringify({
        bots: [...shareSelectedBots].sort(),
        label: shareOrderLabel.trim(),
        hours: shareHours,
        exp: expiresInHours,
        sec: [...shareSections].sort(),
        cur: shareSections.includes('currencies') ? [...shareCurrencies].sort() : [],
        kw: focusKeywords,
      }),
    [
      shareSelectedBots,
      shareOrderLabel,
      shareHours,
      expiresInHours,
      shareSections,
      shareCurrencies,
      focusKeywords,
    ]
  );

  const isLinkStale = Boolean(
    generatedShareUrl && generatedFingerprint && generatedFingerprint !== currentFingerprint
  );

  const expiryLabel =
    EXPIRY_OPTIONS.find((o) => o.value === expiresInHours)?.label || 'ไม่หมดอายุ';

  const handleToggleSection = (key: ShareSectionKey) => {
    setShareSections((prev) => {
      if (prev.includes(key)) {
        const next = prev.filter((k) => k !== key);
        return next.length > 0 ? next : prev;
      }
      if (key === 'currencies' && shareCurrencies.length === 0) {
        setShareCurrencies(ALL_SHARE_CURRENCIES);
      }
      return [...prev, key];
    });
  };

  // Prevent P0 currency leak: never leave currencies section enabled with 0 selected currencies
  const handleToggleCurrency = (key: ShareCurrencyKey) => {
    setShareCurrencies((prev) => {
      if (prev.includes(key)) {
        const next = prev.filter((k) => k !== key);
        if (next.length === 0) {
          // If other sections are enabled, auto-disable the currencies section; otherwise keep at least 1
          if (shareSections.length > 1) {
            setShareSections((secs) => secs.filter((s) => s !== 'currencies'));
            return prev;
          }
          return prev;
        }
        return next;
      }
      return [...prev, key];
    });
  };

  const handleGenerateShareLink = async () => {
    setShareBusy(true);
    setShareError(null);
    setRevokeSuccess(null);
    try {
      const effectiveCurrencies = shareSections.includes('currencies')
        ? shareCurrencies.length > 0
          ? shareCurrencies
          : ALL_SHARE_CURRENCIES
        : [];
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botNames: shareSelectedBots,
          label: shareOrderLabel,
          hours: shareHours,
          expiresInHours,
          sections: shareSections,
          currencies: effectiveCurrencies,
          focusKeywords,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.path) {
        setShareError(data?.error || `สร้างลิงก์ไม่สำเร็จ (${res.status})`);
      } else {
        const url = `${originUrl}${data.path}`;
        setGeneratedShareUrl(url);
        setGeneratedFingerprint(currentFingerprint);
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
        setGeneratedFingerprint(null);
        setConfirmRevoke(false);
        setRevokeSuccess(
          'ยกเลิกลิงก์แชร์เก่าทั้งหมดเรียบร้อยแล้ว ลิงก์ที่เคยส่งก่อนหน้าจะใช้งานไม่ได้ทันที'
        );
      }
    } catch {
      setShareError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อยกเลิกลิงก์ได้');
    } finally {
      setRevokeBusy(false);
    }
  };

  return (
    <ModalShell
      open={true}
      onClose={onClose}
      titleId="share-modal-title"
      className="max-h-[90vh] flex flex-col"
    >
      <div className="px-5 py-5 sm:px-7 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full border border-white/[0.12] bg-white/[0.05] flex items-center justify-center shrink-0">
            <Share2 className="w-4.5 h-4.5 text-white" />
          </div>
          <div>
            <h3
              id="share-modal-title"
              className="text-base font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              สร้างลิงก์แชร์ให้ลูกค้า
            </h3>
            <p className="text-[11px] text-zinc-400">
              Read-Only · ซ่อนส่วนที่ไม่ได้เลือกทั้งหน้าเว็บและ API อัตโนมัติ
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่าง"
          className="w-9 h-9 flex items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 hover:text-white transition cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 sm:p-7 space-y-5 text-xs overflow-y-auto kage-scroll">
        <div>
          <label htmlFor="share-order-label" className="block text-[11px] font-medium text-zinc-400 mb-1.5">
            ชื่อร้าน / ชื่อออเดอร์ (โชว์ให้ลูกค้าเห็น)
          </label>
          <input
            id="share-order-label"
            value={shareOrderLabel}
            onChange={(e) => setShareOrderLabel(e.target.value)}
            placeholder="เช่น Nexty Shop • Order คุณเอ"
            className="awge-input w-full px-4 py-2.5 rounded-2xl text-xs"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-zinc-400">
              เลือกบอทที่ต้องการให้ลูกค้าดู (
              {shareSelectedBots.length === 0
                ? `ทุกบอท (${accounts.length})`
                : `${shareSelectedBots.length} บอท`}
              )
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="เลือกบอทที่จะแชร์">
            <button
              type="button"
              aria-pressed={shareSelectedBots.length === 0}
              onClick={() => setShareSelectedBots([])}
              className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer transition ${
                shareSelectedBots.length === 0
                  ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                  : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-300 hover:border-[var(--color-border-strong)]'
              }`}
            >
              ทุกบอท (All)
            </button>
            {accounts.map((a) => {
              const active = shareSelectedBots.includes(a.bot_name);
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setShareSelectedBots((prev) =>
                      prev.includes(a.bot_name)
                        ? prev.filter((b) => b !== a.bot_name)
                        : [...prev, a.bot_name]
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer transition ${
                    active
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                      : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-300 hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  {a.bot_name} ({a.roblox_username || '?'})
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Shop Order Presets */}
        <div className="pt-2 border-t border-[var(--color-border-subtle)]">
          <span className="block text-zinc-400 mb-1.5">Preset งานรับจ้าง (เลือกด่วน)</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preset งานรับจ้าง">
            {SHARE_PRESETS.map((p) => {
              const isSame =
                p.sections.length === shareSections.length &&
                p.sections.every((s) => shareSections.includes(s)) &&
                (!p.sections.includes('currencies') ||
                  (p.currencies.length === shareCurrencies.length &&
                    p.currencies.every((c) => shareCurrencies.includes(c))));
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={isSame}
                  onClick={() => {
                    setShareSections(p.sections);
                    setShareCurrencies(
                      p.sections.includes('currencies') && p.currencies.length > 0
                        ? p.currencies
                        : ALL_SHARE_CURRENCIES
                    );
                    if (p.focusKeywords) setShareFocusText(p.focusKeywords.join(', '));
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer transition ${
                    isSame
                      ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                      : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-300 hover:border-[var(--color-border-strong)]'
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
            <span className="text-zinc-400 tabular-nums">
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
              className="text-[var(--ember-soft)] hover:text-white cursor-pointer"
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
                      : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-400 hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleSection(sec.key)}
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
              <span className="text-zinc-400 tabular-nums">
                เลือกสกุลเงิน / แต้มที่จะแสดง ({shareCurrencies.length}/
                {ALL_SHARE_CURRENCIES.length} • อย่างน้อย 1 รายการ)
              </span>
              <button
                type="button"
                onClick={() =>
                  setShareCurrencies((prev) =>
                    prev.length === ALL_SHARE_CURRENCIES.length ? ['gems'] : ALL_SHARE_CURRENCIES
                  )
                }
                className="text-[var(--ember-soft)] hover:text-white cursor-pointer"
              >
                {shareCurrencies.length === ALL_SHARE_CURRENCIES.length
                  ? 'เหลือเฉพาะ Gems'
                  : 'เปิดทุกสกุลเงิน'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="เลือกสกุลเงินที่จะแสดง">
              {SHARE_CURRENCY_META.map((cm) => {
                const active = shareCurrencies.includes(cm.key);
                return (
                  <button
                    key={cm.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleCurrency(cm.key)}
                    className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer transition ${
                      active
                        ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                        : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-400 hover:border-[var(--color-border-strong)]'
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
          <label htmlFor="share-focus-input" className="block text-zinc-400 mb-1">
            กรองเฉพาะชื่อไอเทมที่ลูกค้าจ้าง (ไม่บังคับ — เว้นว่าง = แสดงทุกไอเทม)
          </label>
          <input
            id="share-focus-input"
            value={shareFocusText}
            onChange={(e) => setShareFocusText(e.target.value)}
            placeholder="เช่น Gems, Dawn Coin, Portal, Star Fruit, Remnant (คั่นด้วยคอมม่า)"
            className="awge-input w-full px-4 py-2.5 rounded-2xl text-xs"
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
                    aria-pressed={hasTag}
                    onClick={() => {
                      const next = hasTag
                        ? parts.filter((p) => p.toLowerCase() !== tag.toLowerCase())
                        : [...parts, tag];
                      setShareFocusText(next.join(', '));
                    }}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                      hasTag
                        ? 'bg-purple-500/25 border-purple-400/60 text-purple-100'
                        : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-400 hover:text-zinc-200'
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
                className="px-2 py-1 rounded-md text-[11px] text-rose-300 hover:text-white cursor-pointer"
              >
                ล้างตัวกรอง
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <span className="block text-zinc-400 mb-1.5">ช่วงเวลาเริ่มต้นสำหรับนับของที่ได้</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="ช่วงเวลาเริ่มต้น">
              {[1, 24, 168].map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={shareHours === h}
                  onClick={() => setShareHours(h)}
                  className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                    shareHours === h
                      ? 'bg-white text-zinc-950 border-white'
                      : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-300'
                  }`}
                >
                  {h === 1 ? '1 ชม.' : h === 24 ? '24 ชม.' : '7 วัน'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-zinc-400 mb-1.5">อายุการใช้งานของลิงก์แชร์</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="อายุการใช้งานของลิงก์">
              {EXPIRY_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  aria-pressed={expiresInHours === opt.value}
                  onClick={() => setExpiresInHours(opt.value)}
                  className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                    expiresInHours === opt.value
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                      : 'bg-[var(--color-surface-inset)] border-[var(--color-border-subtle)] text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Customer Preview Summary Strip */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#07070a]/90 p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
            <Eye className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span>สรุปสิ่งที่ลูกค้าจะเห็น</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-300 tabular-nums">
            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
              บอท: {shareSelectedBots.length === 0 ? `ทั้งหมด (${accounts.length})` : shareSelectedBots.join(', ')}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
              {shareSections.length}/{ALL_SHARE_SECTIONS.length} หมวด
            </span>
            {shareSections.includes('currencies') && (
              <span className="px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-400/30 text-sky-200">
                สกุลเงิน: {shareCurrencies.length} รายการ
              </span>
            )}
            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
              ช่วงเวลา: {shareHours === 1 ? '1 ชม.' : shareHours === 24 ? '24 ชม.' : '7 วัน'}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-400/30 text-emerald-200">
              อายุลิงก์: {expiryLabel}
            </span>
            {focusKeywords.length > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-purple-500/15 border border-purple-400/35 text-purple-200">
                โฟกัส: {focusKeywords.join(', ')}
              </span>
            )}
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
          <div
            className={`rounded-xl border p-3 space-y-2 ${
              isLinkStale
                ? 'border-amber-400/45 bg-amber-950/20'
                : 'border-emerald-500/35 bg-emerald-950/25'
            }`}
          >
            {isLinkStale && (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>มีการเปลี่ยนการตั้งค่าหลังสร้างลิงก์ — กด &ldquo;สร้าง &amp; คัดลอกลิงก์&rdquo; ใหม่เพื่ออัปเดต</span>
              </div>
            )}
            <div className="font-semibold text-emerald-300 flex items-center justify-between">
              <span>{isLinkStale ? 'ลิงก์ก่อนหน้า (ยังไม่รวมการแก้ไขล่าสุด)' : 'ลิงก์แชร์พร้อมส่งให้ลูกค้าแล้ว!'}</span>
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
                aria-label="ลิงก์แชร์ที่สร้าง"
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
        <div className="rounded-2xl border border-rose-400/20 bg-rose-950/12 p-3.5 flex flex-wrap items-center justify-between gap-2">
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
                className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {revokeBusy ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิกทั้งหมด'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmRevoke(false)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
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

        <div className="flex justify-end gap-2 pt-4 border-t border-white/[0.07]">
          <button type="button" onClick={onClose} className="aa-btn !h-10 !px-5">
            ปิด
          </button>
          <button
            type="button"
            disabled={shareBusy}
            onClick={handleGenerateShareLink}
            className="awge-sheen aa-btn aa-btn--primary !h-10 !px-5 disabled:opacity-50"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{shareBusy ? 'กำลังสร้าง...' : 'สร้าง & คัดลอกลิงก์'}</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
