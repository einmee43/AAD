'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import type { WebAlert } from '@/lib/aaHelpers';

interface ToastStackProps {
  toasts: WebAlert[];
  onDismiss: (id: string) => void;
  onPauseToast?: (id: string) => void;
  onResumeToast?: (id: string) => void;
}

export default function ToastStack({
  toasts,
  onDismiss,
  onPauseToast,
  onResumeToast,
}: ToastStackProps) {
  const [pausedIds, setPausedIds] = useState<Record<string, boolean>>({});

  if (toasts.length === 0) return null;

  const handlePause = (id: string) => {
    setPausedIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    onPauseToast?.(id);
  };

  const handleResume = (id: string) => {
    setPausedIds((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    onResumeToast?.(id);
  };

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]"
    >
      <style>{`@keyframes aa-toast-countdown{from{transform:scaleX(1)}to{transform:scaleX(0)}}`}</style>
      {toasts.map((t) => {
        const isPaused = Boolean(pausedIds[t.id]);
        return (
          <div
            key={t.id}
            role="status"
            onMouseEnter={() => handlePause(t.id)}
            onMouseLeave={() => handleResume(t.id)}
            onFocus={() => handlePause(t.id)}
            onBlur={() => handleResume(t.id)}
            className={`awge-specular-top relative overflow-hidden rounded-[22px] border p-3.5 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl awge-view-enter bg-[#0b0b10]/94 ${
              t.isRare
                ? 'border-amber-400/50'
                : 'border-white/[0.11]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{t.title}</div>
                <div className="text-[11px] text-zinc-400 truncate">{t.subtitle}</div>
                <div className="text-[11px] font-medium text-emerald-300 mt-1 break-words whitespace-normal line-clamp-2">
                  {t.rewards}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                className="p-2 -m-1.5 min-w-9 min-h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                aria-label="ปิดแจ้งเตือน"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10"
            >
              <div
                className={`h-full w-full origin-left ${
                  t.isRare ? 'bg-amber-300/90' : 'bg-white/75'
                }`}
                style={{
                  animation: 'aa-toast-countdown 7s linear forwards',
                  animationPlayState: isPaused ? 'paused' : 'running',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
