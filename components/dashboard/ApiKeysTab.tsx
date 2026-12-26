'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Code2, Copy, Loader2, Plus, Trash2 } from 'lucide-react';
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 awge-view-enter">
      <section className="rounded-3xl border border-white/[0.08] bg-[#0c0c10]/88 backdrop-blur-xl p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div>
          <h2 className="text-base font-semibold text-white">Generate New API Key</h2>
          <p className="text-xs text-zinc-400 mt-1">
            นำ Key ไปใส่ในโค้ด Lua เพื่อส่งข้อมูลเข้าหน้าโปรไฟล์ของพี่โดยตรง
          </p>
        </div>

        <form onSubmit={handleCreateKey} className="space-y-3">
          <div>
            <label htmlFor="new-key-label" className="block text-xs text-zinc-400 mb-1">
              ชื่อ Key
            </label>
            <input
              id="new-key-label"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g. MuMu Farm"
              className="w-full px-3 py-2 text-sm rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] focus:border-[var(--ember-1)] text-white"
              required
            />
          </div>
          <div>
            <label htmlFor="new-key-webhook" className="block text-xs text-zinc-400 mb-1">
              Discord Webhook URL (ไม่ใส่ก็ได้ — เอาไว้แจ้งเตือน Rare Drop)
            </label>
            <input
              id="new-key-webhook"
              type="url"
              value={newWebhook}
              onChange={(e) => setNewWebhook(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              className="w-full px-3 py-2 text-sm rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] focus:border-[var(--ember-1)] text-white"
            />
          </div>
          <button type="submit" disabled={creating} className="aa-btn aa-btn--primary">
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
              className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
            >
              {createSuccess}
            </div>
          )}
          {keyError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {keyError}
            </div>
          )}
        </form>

        <div className="space-y-2.5 pt-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 tabular-nums">
            Keys ของคุณ ({keys.length})
          </h3>

          {keys.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-inset)] p-4 space-y-2.5">
              <div className="text-xs font-semibold text-white">
                เริ่มต้นเชื่อมต่อบอทแรกใน 3 ขั้นตอน
              </div>
              <ol className="space-y-1.5 text-xs text-zinc-300 list-decimal list-inside">
                <li>
                  ตั้งชื่อ Key ด้านบนแล้วกด <strong className="text-white">Create API Key</strong>
                </li>
                <li>
                  ตั้งชื่อบอททางขวา (เช่น <code className="text-emerald-300">Bot 1</code>) แล้วกด{' '}
                  <strong className="text-white">Get Script</strong>
                </li>
                <li>
                  วางสคริปต์ Lua ใน MuMu Executor — โปรไฟล์และคลังของบอทจะเด้งขึ้นอัตโนมัติ
                </li>
              </ol>
            </div>
          ) : (
            keys.map((k) => {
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
                  className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                    isSelected
                      ? 'border-[var(--ember-1)]/60 bg-[var(--color-surface-2)]/85'
                      : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedKeyId(k.id)}
                      className="min-w-0 text-left cursor-pointer group"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white group-hover:underline">
                          {k.label}
                        </span>
                        {isSelected && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 text-emerald-300">
                            กำลังพรีวิว
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-[var(--ember-soft)] truncate">
                        {k.api_key}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        ใช้งานล่าสุด: {k.last_used_at ? timeAgo(k.last_used_at) : 'ยังไม่เคยใช้'}
                        {k.discord_webhook_url ? ' • Discord Alert ON' : ' • ยังไม่ใส่ Webhook'}
                      </div>
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedKeyId(k.id);
                          onCopyText(`script-${k.id}`, fullScript);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold shadow-sm transition active:scale-95 cursor-pointer"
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
                            <span>Get Script</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopyText(k.id, k.api_key)}
                        className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 cursor-pointer"
                        title="Copy API Key"
                        aria-label={`คัดลอก API Key ${k.label}`}
                      >
                        {copiedId === k.id ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === k.id}
                            onClick={() => handleDeleteKey(k.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === k.id ? '...' : 'ลบ'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-white/10 text-zinc-300 text-[11px] cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(k.id)}
                          className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-lg bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 cursor-pointer"
                          title="Delete API Key"
                          aria-label={`ลบ API Key ${k.label}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Discord Webhook editor */}
                  <div className="space-y-1.5 pt-2 border-t border-white/5">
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
                        placeholder="Discord Webhook URL (วางลิงก์แล้วกดบันทึก)"
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] rounded-lg bg-black/40 border border-[var(--color-border-subtle)] focus:border-[var(--ember-1)] text-zinc-200"
                      />
                      <button
                        type="button"
                        disabled={!isDirty || savingWebhookId === k.id}
                        onClick={() => handleSaveWebhook(k.id, draft)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition shrink-0 ${
                          isJustSaved
                            ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                            : 'bg-white/10 hover:bg-white/15 border-[var(--color-border-strong)] text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
                        }`}
                      >
                        {savingWebhookId === k.id
                          ? 'กำลังบันทึก...'
                          : isJustSaved
                          ? 'บันทึกแล้ว ✓'
                          : 'บันทึก Webhook'}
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
            })
          )}
        </div>
      </section>

      <section className="rounded-3xl border border-white/[0.08] bg-[#0c0c10]/88 backdrop-blur-xl p-6 space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Lua Script สำหรับรันใน MuMu</h2>
            <p className="text-xs text-zinc-400 mt-1">
              {activeKey
                ? `กำลังใช้ Key: ${activeKey.label} • โหลดสคริปต์จากเซิร์ฟเวอร์ Nexty Hub โดยตรง`
                : 'สร้าง API Key ด้านซ้ายก่อน เพื่อรับสคริปต์ Lua ที่พร้อมใช้งาน'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="script-bot-name" className="sr-only">
              ชื่อบอทสำหรับสคริปต์ Lua
            </label>
            <input
              id="script-bot-name"
              value={scriptBotName}
              onChange={(e) => setScriptBotName(e.target.value)}
              placeholder="ชื่อบอท เช่น Bot 1"
              className="w-28 px-2.5 py-1.5 text-xs rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] focus:border-[var(--ember-1)] text-white"
            />
            <button
              type="button"
              disabled={!activeKey}
              onClick={() => onCopyText('main-script', scriptStr)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
        <pre
          className={`rounded-xl bg-[var(--color-surface-inset)] border border-[var(--color-border-subtle)] p-4 text-xs font-mono overflow-x-auto ${
            activeKey ? 'text-emerald-300' : 'text-zinc-400 opacity-60'
          }`}
        >
          {scriptStr}
        </pre>
      </section>
    </div>
  );
}
