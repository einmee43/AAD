'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Code2, Copy, Loader2, Plus, Terminal, Trash2 } from 'lucide-react';
import { timeAgo, type ApiKeyRow } from '@/lib/aaHelpers';

interface ApiKeysTabProps {
  keys: ApiKeyRow[];
  originUrl: string;
  copiedId: string | null;
  onCopyText: (id: string, text: string) => void;
  onKeysChanged: () => Promise<void>;
}

const DISCORD_WEBHOOK_RE =
  /^https:\/\/(?:(?:ptb|canary)\.)?(?:discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[\w-]+(?:\?.*)?$/i;

function isValidWebhookUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return DISCORD_WEBHOOK_RE.test(trimmed);
}

export default function ApiKeysTab({
  keys,
  originUrl,
  copiedId,
  onCopyText,
  onKeysChanged,
}: ApiKeysTabProps) {
  const [newLabel, setNewLabel] = useState('MuMu Farm');
  const [newWebhook, setNewWebhook] = useState('');
  const [creating, setCreating] = useState(false);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);
  const [webhookDrafts, setWebhookDrafts] = useState<Record<string, string>>({});
  const [webhookErrors, setWebhookErrors] = useState<Record<string, string>>({});
  const [savingWebhookId, setSavingWebhookId] = useState<string | null>(null);
  const [savedWebhookId, setSavedWebhookId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [scriptBotName, setScriptBotName] = useState('Bot 1');
  const [selectedKeyId, setSelectedKeyId] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);

  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const createTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      if (createTimerRef.current) clearTimeout(createTimerRef.current);
    };
  }, []);

  const buildLuaScript = (apiKey: string) =>
    `getgenv().AA_TRACKER_CONFIG = {\n    API_URL  = "${originUrl}/api/ingest",\n    API_KEY  = "${apiKey}",\n    BOT_NAME = "${scriptBotName}"\n}\nloadstring(game:HttpGet("${originUrl}/api/script"))()`;

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setKeyError(null);
    setCreateSuccess(null);

    if (!isValidWebhookUrl(newWebhook)) {
      setKeyError(
        'รูปแบบ Discord Webhook URL ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://discord.com/api/webhooks/...)'
      );
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: newLabel.trim() || 'MuMu Farm',
          discord_webhook_url: newWebhook.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const createdId: string | undefined = data?.key?.id || data?.id;
        setNewWebhook('');
        await onKeysChanged();
        if (createdId) {
          setSelectedKeyId(createdId);
        }
        setCreateSuccess('สร้าง API Key เรียบร้อยแล้ว พร้อมคัดลอกสคริปต์ Lua ได้ทันที');
        if (createTimerRef.current) clearTimeout(createTimerRef.current);
        createTimerRef.current = setTimeout(() => {
          setCreateSuccess(null);
          createTimerRef.current = null;
        }, 4000);
      } else {
        setKeyError(data.error || `Failed (${res.status})`);
      }
    } catch {
      setKeyError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteKey = async (id: string) => {
    setDeletingId(id);
    setKeyError(null);
    try {
      const res = await fetch(`/api/keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        setConfirmDeleteId(null);
        if (selectedKeyId === id) setSelectedKeyId(null);
        await onKeysChanged();
      } else {
        const data = await res.json().catch(() => ({}));
        setKeyError(data.error || `ลบ API Key ไม่สำเร็จ (${res.status})`);
      }
    } catch {
      setKeyError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อลบ API Key ได้');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveWebhook = async (id: string, currentVal: string) => {
    const trimmed = currentVal.trim();
    if (!isValidWebhookUrl(trimmed)) {
      setWebhookErrors((prev) => ({
        ...prev,
        [id]: 'URL ไม่ถูกต้อง (ต้องเป็น https://discord.com/api/webhooks/...)',
      }));
      return;
    }

    setWebhookErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setSavingWebhookId(id);
    setKeyError(null);
    try {
      const res = await fetch('/api/keys', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, discord_webhook_url: trimmed || null }),
      });
      if (res.ok) {
        await onKeysChanged();
        setWebhookDrafts((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setSavedWebhookId(id);
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        savedTimerRef.current = setTimeout(() => {
          setSavedWebhookId(null);
          savedTimerRef.current = null;
        }, 2200);
      } else {
        const data = await res.json().catch(() => ({}));
        setKeyError(data.error || `Failed (${res.status})`);
      }
    } catch {
      setKeyError('ไม่สามารถบันทึก Webhook ได้');
    } finally {
      setSavingWebhookId(null);
    }
  };

  const activeKey = keys.find((k) => k.id === selectedKeyId) || keys[0] || null;
  const scriptStr = buildLuaScript(activeKey?.api_key || 'YOUR_API_KEY');
  const webhookCount = keys.filter((k) => Boolean(k.discord_webhook_url)).length;

  return (
    <div className="space-y-5 awge-view-enter">
      {/* V2 Editorial API Keys Hero */}
      <section className="awge-panel awge-specular-top px-6 py-7 sm:px-9 sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 awge-mist-drift bg-[radial-gradient(ellipse_62%_72%_at_80%_100%,rgba(214,174,114,0.08),rgba(48,90,104,0.05)_46%,transparent_76%)]"
        />
        <div
          aria-hidden="true"
          className="awge-watermark awge-watermark-rise absolute -bottom-4 sm:-bottom-8 right-4 sm:right-8"
          style={{ fontSize: 'clamp(4.2rem, 13vw, 11.5rem)' }}
        >
          KEYS
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3">
            <div className="text-[11px] font-semibold tracking-[0.16em] uppercase text-zinc-400">
              MuMu Telemetry Bridge
            </div>
            <h1
              className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-[1.1]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <span>API </span>
              <span className="awge-gold-text">Keys</span>
              <span> &amp; Script</span>
            </h1>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-zinc-300">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
                <span className="text-zinc-500 font-mono">01</span> สร้าง Key
              </span>
              <span className="text-zinc-600">→</span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
                <span className="text-zinc-500 font-mono">02</span> ตั้งชื่อบอท &amp; Get Script
              </span>
              <span className="text-zinc-600">→</span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
                <span className="text-zinc-500 font-mono">03</span> วางใน MuMu Executor
              </span>
            </div>
          </div>

          <div className="flex items-center gap-8 border-t lg:border-t-0 lg:border-l border-white/[0.07] pt-4 lg:pt-0 lg:pl-8 shrink-0">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                Active Keys
              </div>
              <div
                className="text-3xl font-bold text-white tabular-nums mt-0.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {keys.length}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                Webhook ON
              </div>
              <div
                className="text-3xl font-bold text-emerald-300 tabular-nums mt-0.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {webhookCount}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Open 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Create Key + Hairline Keys Ledger */}
        <section className="lg:col-span-6 awge-panel awge-specular-top">
          <div className="p-6 sm:p-7 space-y-5 border-b border-white/[0.065]">
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">
                สร้าง API Key ใหม่
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                เชื่อมข้อมูลจากเกมเข้าแดชบอร์ดของคุณ พร้อมแจ้งเตือน Rare Drop ทาง Discord ได้ทันที
              </p>
            </div>

            <form onSubmit={handleCreateKey} className="space-y-3.5">
              <div>
                <label
                  htmlFor="new-key-label"
                  className="block text-[11px] font-medium text-zinc-400 mb-1.5"
                >
                  ชื่อ Key
                </label>
                <input
                  id="new-key-label"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="e.g. MuMu Farm"
                  className="awge-input w-full px-4 py-2.5 text-sm rounded-2xl"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="new-key-webhook"
                  className="block text-[11px] font-medium text-zinc-400 mb-1.5"
                >
                  Discord Webhook URL (ไม่ใส่ก็ได้)
                </label>
                <input
                  id="new-key-webhook"
                  type="url"
                  value={newWebhook}
                  onChange={(e) => setNewWebhook(e.target.value)}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="awge-input w-full px-4 py-2.5 text-sm rounded-2xl"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="awge-sheen aa-btn aa-btn--primary !h-10 !px-5 text-xs"
              >
                {creating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>{creating ? 'กำลังสร้าง Key...' : 'Create API Key'}</span>
              </button>
              {createSuccess && (
                <div
                  role="status"
                  className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200"
                >
                  {createSuccess}
                </div>
              )}
              {keyError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
                >
                  {keyError}
                </div>
              )}
            </form>
          </div>

          <div className="px-6 py-4 sm:px-7 border-b border-white/[0.055] flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500 tabular-nums">
              Keys ของคุณ ({keys.length})
            </h3>
          </div>

          {keys.length === 0 ? (
            <div className="p-7 text-center text-xs text-zinc-500">
              ยังไม่มี API Key — ตั้งชื่อด้านบนแล้วกด Create API Key เพื่อเริ่มต้น
            </div>
          ) : (
            <div className="divide-y divide-white/[0.055]">
              {keys.map((k) => {
                const savedVal = k.discord_webhook_url || '';
                const draft = webhookDrafts[k.id] ?? savedVal;
                const isDirty = draft.trim() !== savedVal.trim();
                const isSelected = activeKey?.id === k.id;
                const fullScript = buildLuaScript(k.api_key);
                const isConfirmingDelete = confirmDeleteId === k.id;
                const rowWebhookError = webhookErrors[k.id];
                const isJustSaved = savedWebhookId === k.id;

                return (
                  <div
                    key={k.id}
                    className={`p-5 sm:px-7 space-y-3 transition-colors ${
                      isSelected ? 'bg-white/[0.03]' : 'hover:bg-white/[0.015]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedKeyId(k.id)}
                        className="min-w-0 text-left cursor-pointer group"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              isSelected ? 'bg-emerald-400' : 'bg-zinc-600'
                            }`}
                          />
                          <span className="text-sm font-semibold text-white group-hover:underline truncate">
                            {k.label}
                          </span>
                          {isSelected && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/[0.08] border border-white/[0.15] text-zinc-200">
                              พรีวิวอยู่
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono text-zinc-300 truncate mt-1 pl-3.5">
                          {k.api_key}
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-1 pl-3.5">
                          ใช้ล่าสุด: {k.last_used_at ? timeAgo(k.last_used_at) : 'ยังไม่เคยใช้'} ·{' '}
                          <span
                            className={k.discord_webhook_url ? 'text-emerald-400/90' : 'text-zinc-500'}
                          >
                            {k.discord_webhook_url ? 'Discord Alert ON' : 'Webhook OFF'}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedKeyId(k.id);
                            onCopyText(`script-${k.id}`, fullScript);
                          }}
                          className="awge-sheen inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white hover:bg-zinc-100 text-zinc-950 text-xs font-semibold transition active:scale-95 cursor-pointer"
                          title="คัดลอกสคริปต์ Lua พร้อมคีย์นี้"
                        >
                          {copiedId === `script-${k.id}` ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Code2 className="w-3.5 h-3.5 stroke-[2.2]" />
                              <span>Script</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onCopyText(k.id, k.api_key)}
                          className="w-8 h-8 flex items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-zinc-300 transition cursor-pointer"
                          title="Copy API Key"
                          aria-label={`คัดลอก API Key ${k.label}`}
                        >
                          {copiedId === k.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === k.id}
                              onClick={() => handleDeleteKey(k.id)}
                              className="h-8 px-3 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {deletingId === k.id ? '...' : 'ลบ'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 px-2.5 rounded-full bg-white/10 text-zinc-300 text-[11px] cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(k.id)}
                            className="w-8 h-8 flex items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.03] hover:bg-rose-500/18 hover:border-rose-400/35 text-zinc-400 hover:text-rose-300 transition cursor-pointer"
                            title="Delete API Key"
                            aria-label={`ลบ API Key ${k.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Discord Webhook editor */}
                    <div className="space-y-1.5 pl-3.5">
                      <div className="flex items-center gap-2">
                        <label htmlFor={`webhook-${k.id}`} className="sr-only">
                          Discord Webhook URL สำหรับ {k.label}
                        </label>
                        <input
                          id={`webhook-${k.id}`}
                          type="url"
                          value={draft}
                          onChange={(e) => {
                            const val = e.target.value;
                            setWebhookDrafts((prev) => ({ ...prev, [k.id]: val }));
                            if (rowWebhookError) {
                              setWebhookErrors((prev) => {
                                const next = { ...prev };
                                delete next[k.id];
                                return next;
                              });
                            }
                          }}
                          placeholder="Discord Webhook URL..."
                          className="awge-input flex-1 min-w-0 px-3.5 py-1.5 text-[11px] rounded-full"
                        />
                        <button
                          type="button"
                          disabled={!isDirty || savingWebhookId === k.id}
                          onClick={() => handleSaveWebhook(k.id, draft)}
                          className={`h-8 px-3.5 rounded-full border text-[11px] font-semibold transition shrink-0 ${
                            isJustSaved
                              ? 'bg-emerald-500/18 border-emerald-400/40 text-emerald-200'
                              : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.12] text-white cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed'
                          }`}
                        >
                          {savingWebhookId === k.id
                            ? 'บันทึก...'
                            : isJustSaved
                            ? 'บันทึกแล้ว ✓'
                            : 'บันทึก'}
                        </button>
                      </div>
                      {rowWebhookError && (
                        <div role="alert" className="text-[11px] text-rose-300">
                          {rowWebhookError}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Studio Lua Terminal Card */}
        <section className="lg:col-span-6 awge-panel awge-specular-top lg:sticky lg:top-20">
          <div className="px-6 py-4 border-b border-white/[0.065] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-300 font-medium truncate">
                <Terminal className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span className="truncate">
                  {activeKey ? `${activeKey.label}.lua` : 'tracker_loader.lua'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="script-bot-name" className="sr-only">
                ชื่อบอทสำหรับสคริปต์ Lua
              </label>
              <input
                id="script-bot-name"
                value={scriptBotName}
                onChange={(e) => setScriptBotName(e.target.value)}
                placeholder="Bot 1"
                className="awge-input w-28 h-8 px-3 text-xs rounded-full"
              />
              <button
                type="button"
                disabled={!activeKey}
                onClick={() => onCopyText('main-script', scriptStr)}
                className="awge-sheen inline-flex items-center gap-1.5 h-8 px-4 rounded-full bg-white hover:bg-zinc-100 text-zinc-950 text-xs font-semibold transition active:scale-95 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                title={activeKey ? 'คัดลอกสคริปต์ Lua' : 'สร้าง API Key ก่อนคัดลอกสคริปต์'}
              >
                {copiedId === 'main-script' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Code2 className="w-3.5 h-3.5 stroke-[2.2]" />
                    <span>Get Script</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-4">
            <pre
              className={`rounded-2xl bg-[#050508] border border-white/[0.07] p-5 text-[12px] sm:text-[13px] leading-relaxed font-mono overflow-x-auto kage-scroll shadow-[inset_0_2px_12px_rgba(0,0,0,0.6)] ${
                activeKey ? 'text-emerald-300/95' : 'text-zinc-500 opacity-70'
              }`}
            >
              {scriptStr}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 pt-1">
              <span>
                {activeKey
                  ? `กำลังใช้ Key: ${activeKey.label} · โหลดสดจาก Nexty Hub`
                  : 'สร้าง API Key ด้านซ้ายก่อน เพื่อรับสคริปต์พร้อมใช้งาน'}
              </span>
              <span className="font-mono text-zinc-400">{originUrl}/api/script</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
