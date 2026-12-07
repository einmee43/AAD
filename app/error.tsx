'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import KageBackdrop from '@/components/KageBackdrop';
import NextyLogo from '@/components/NextyLogo';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Error boundary triggered
  }, [error]);

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-zinc-100 relative overflow-hidden flex items-center justify-center p-6">
      <KageBackdrop />
      <div className="relative z-10 max-w-md w-full rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface-1)]/92 backdrop-blur-xl p-7 text-center space-y-5 shadow-2xl animate-fade-slide">
        <div className="flex justify-center">
          <NextyLogo size="sm" />
        </div>
        <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center mx-auto text-rose-300">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-base font-bold text-white">เกิดข้อผิดพลาดในการโหลดหน้าเว็บ</h1>
          <p className="text-xs text-zinc-400">
            ระบบไม่สามารถแสดงผลส่วนนี้ได้ชั่วคราว กรุณาลองโหลดใหม่อีกครั้ง
          </p>
          {error.digest && (
            <p className="text-[11px] font-mono text-zinc-400">Ref: {error.digest}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="aa-btn aa-btn--primary"
          >
            <RefreshCw className="w-4 h-4" />
            <span>ลองใหม่</span>
          </button>
          <Link href="/" className="aa-btn">
            <Home className="w-4 h-4" />
            <span>กลับหน้าหลัก</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
