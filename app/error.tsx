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
    <div className="min-h-screen bg-[#050507] text-zinc-100 relative overflow-hidden flex items-center justify-center p-6">
      <KageBackdrop />
      <div
        aria-hidden="true"
        className="awge-watermark awge-watermark-rise fixed inset-x-0 top-1/2 -translate-y-1/2 text-center z-0"
        style={{ fontSize: 'clamp(5.5rem, 25vw, 20rem)' }}
      >
        ERROR
      </div>

      <div className="awge-panel awge-specular-top relative z-10 max-w-md w-full px-8 py-10 text-center space-y-6 awge-view-enter">
        <div className="flex justify-center">
          <NextyLogo size="sm" />
        </div>
        <div className="w-12 h-12 rounded-full bg-rose-500/12 border border-rose-400/30 flex items-center justify-center mx-auto text-rose-300">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <h1
            className="text-lg font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            เกิดข้อผิดพลาดในการโหลดหน้าเว็บ
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            ระบบไม่สามารถแสดงผลส่วนนี้ได้ชั่วคราว กรุณาลองโหลดใหม่อีกครั้ง
          </p>
          {error.digest && (
            <p className="text-[11px] font-mono text-zinc-500">Ref: {error.digest}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="awge-sheen aa-btn aa-btn--primary !h-10 !px-6"
          >
            <RefreshCw className="w-4 h-4" />
            <span>ลองใหม่</span>
          </button>
          <Link href="/" className="aa-btn !h-10 !px-5">
            <Home className="w-4 h-4" />
            <span>กลับหน้าหลัก</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
