'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import KageBackdrop from '@/components/KageBackdrop';
import NextyLogo from '@/components/NextyLogo';

export default function ShareError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 relative overflow-hidden flex items-center justify-center p-6">
      <KageBackdrop />
      <div
        aria-hidden="true"
        className="awge-watermark awge-watermark-rise fixed inset-x-0 top-1/2 -translate-y-1/2 text-center z-0"
        style={{ fontSize: 'clamp(5rem, 22vw, 18rem)' }}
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
            ไม่สามารถโหลดหน้าดูสถานะฟาร์มได้
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            กรุณาลองรีเฟรชอีกครั้ง หรือติดต่อเจ้าของร้านหากลิงก์หมดอายุ
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="awge-sheen aa-btn aa-btn--primary !h-10 !px-6 mx-auto"
        >
          <RefreshCw className="w-4 h-4" />
          <span>โหลดใหม่</span>
        </button>
      </div>
    </div>
  );
}
