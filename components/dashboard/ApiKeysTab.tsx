'use client';

import { useState } from 'react';
import { Check, Code2, Copy, Plus, Trash2 } from 'lucide-react';
import { timeAgo, type ApiKeyRow } from '@/lib/aaHelpers';

interface ApiKeysTabProps {
  keys: ApiKeyRow[];
  originUrl: string;
  copiedId: string | null;
  onCopyText: (id: string, text: string) => void;
  onKeysChanged: () => Promise<void>;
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
  const [webhookDrafts, setWebhookDrafts] = useState<Record<string, string>>({});
  const [savingWebhookId, setSavingWebhookId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [scriptBotName, setScriptBotName] = useState('Bot 1');
  const [selectedKeyId, setSelectedKeyId] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);

  const buildLuaScript = (apiKey: string) =>
    `getgenv().AA_TRACKER_CONFIG = {\n    API_URL  = "${originUrl}/api/ingest",\n    API_KEY  = "${apiKey}",\n    BOT_NAME = "${scriptBotName}"\n}\nloadstring(game:HttpGet("${originUrl}/api/script"))()`;

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setKeyError(null);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: newLabel, discord_webhook_url: newWebhook || null }),
      });
      if (res.ok) {
        setNewWebhook('');
        await onKeysChanged();
      } else {
        const data = await res.json().catch(() => ({}));
        setKeyError(data.error || `Failed (${res.status})`);
      }
    } catch {
      setKeyError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    }
  };

  const handleDeleteKey = async (id: string) => {
    setDeletingId(id);
    setKeyError(null);
    try {
      const res = await fetch(`/api/keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        setConfirmDeleteId(null);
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
    setSavingWebhookId(id);
    setKeyError(null);
    try {
      const res = await fetch('/api/keys', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, discord_webhook_url: currentVal.trim() || null }),
      });
      if (res.ok) {
        await onKeysChanged();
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
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-slide">
      <section className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-5 space-y-5">
        <div>
          <h2 className="text-base font-semibold">Generate New API Key</h2>
          <p className="text-xs text-zinc-400 mt-1">
            นำ Key ไปใส่ในโค้ด Lua เพื่อส่งข้อมูลเข้าหน้าโปรไฟล์ของพี่โดยตรง
          </p>
        </div>

        <form onSubmit={handleCreateKey} className="space-y-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">ชื่อ Key</label>
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g. MuMu Farm"
              className="w-full px-3 py-2 text-sm rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Discord Webhook URL (ไม่ใส่ก็ได้ — เอาไว้แจ้งเตือน Rare Drop)
            </label>
            <input
              value={newWebhook}
              onChange={(e) => setNewWebhook(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              className="w-full px-3 py-2 text-sm rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400"
            />
          </div>
          <button type="submit" className="aa-btn aa-btn--primary">
            <Plus className="w-4 h-4" />
            Create API Key
          </button>
          {keyError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {keyError}
            </div>
          )}
        </form>

        <div className="space-y-2.5 pt-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-red-300/70">
            Keys ของคุณ ({keys.length})
          </h3>
          {keys.map((k) => {
            const draft = webhookDrafts[k.id] ?? (k.discord_webhook_url || '');
            const fullScript = buildLuaScript(k.api_key);
            const isConfirmingDelete = confirmDeleteId === k.id;
            return (
              <div
                key={k.id}
                className="rounded-xl border border-red-500/20 bg-[#090506]/80 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">{k.label}</div>
                    <div className="text-xs font-mono text-red-300 truncate">{k.api_key}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      ใช้งานล่าสุด: {k.last_used_at ? timeAgo(k.last_used_at) : 'ยังไม่เคยใช้'}
                      {k.discord_webhook_url ? ' • Discord Alert ON' : ' • ยังไม่ใส่ Webhook'}
                    </div>
                  </div>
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
                      className="p-2 rounded-lg bg-[#1a0b0f] hover:bg-red-500/20 text-zinc-300 cursor-pointer"
                      title="Copy API Key"
                      aria-label="คัดลอก API Key"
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
                          className="px-2 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === k.id ? '...' : 'ลบ'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-lg bg-white/10 text-zinc-300 text-[11px] cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(k.id)}
                        className="p-2 rounded-lg bg-[#1a0b0f] hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 cursor-pointer"
                        title="Delete API Key"
                        aria-label={`ลบ API Key ${k.label}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Discord Webhook editor */}
                <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                  <input
                    value={draft}
                    onChange={(e) =>
                      setWebhookDrafts((prev) => ({ ...prev, [k.id]: e.target.value }))
                    }
                    placeholder="Discord Webhook URL (วางลิงก์แล้วกดบันทึก)"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] rounded-lg bg-black/40 border border-white/10 focus:outline-none focus:border-red-400 text-zinc-200"
                  />
                  <button
                    type="button"
                    disabled={savingWebhookId === k.id}
                    onClick={() => handleSaveWebhook(k.id, draft)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/35 text-[11px] font-semibold text-red-100 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {savingWebhookId === k.id ? 'กำลังบันทึก...' : 'บันทึก Webhook'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-red-500/25 bg-[#13080b]/85 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Lua Script สำหรับรันใน MuMu</h2>
            <p className="text-xs text-zinc-400 mt-1">
              โหลดสคริปต์จากเซิร์ฟเวอร์ Nexty Hub โดยตรง (Self-hosted) ไม่ต้องพึ่ง GitHub Raw
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={scriptBotName}
              onChange={(e) => setScriptBotName(e.target.value)}
              placeholder="ชื่อบอท เช่น Bot 1"
              className="w-28 px-2.5 py-1.5 text-xs rounded-xl bg-[#090506] border border-red-500/25 focus:outline-none focus:border-red-400"
            />
            <button
              type="button"
              onClick={() => onCopyText('main-script', scriptStr)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold shadow-sm transition active:scale-95 cursor-pointer"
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
        <pre className="rounded-xl bg-[#090506] border border-red-500/25 p-4 text-xs font-mono text-emerald-300 overflow-x-auto">
          {scriptStr}
        </pre>
      </section>
    </div>
  );
}
