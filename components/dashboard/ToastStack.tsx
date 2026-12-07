'use client';

import { X } from 'lucide-react';
import type { WebAlert } from '@/lib/aaHelpers';

interface ToastStackProps {
  toasts: WebAlert[];
  onDismiss: (id: string) => void;
}

export default function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl animate-fade-slide ${
            t.isRare
              ? 'border-amber-400/60 bg-[#1a0d08]/95'
              : 'border-red-500/40 bg-[#14080b]/95'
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
              className="text-zinc-400 hover:text-white cursor-pointer shrink-0"
              aria-label="ปิดแจ้งเตือน"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
