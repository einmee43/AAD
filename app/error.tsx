'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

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
    <div className="min-h-screen bg-[#070506] text-zinc-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border border-red-500/30 bg-[#13080b]/95 p-6 text-center space-y-4 shadow-2xl">
        <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/35 flex items-center justify-center mx-auto text-red-300">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-base font-bold text-white">เกิดข้อผิดพลาดในการโหลดหน้าเว็บ</h1>
          <p className="text-xs text-zinc-400">
            ระบบไม่สามารถแสดงผลส่วนนี้ได้ชั่วคราว กรุณาลองโหลดใหม่อีกครั้ง
          </p>
          {error.digest && (
            <p className="text-[11px] font-mono text-zinc-500">Ref: {error.digest}</p>
          )}
        </div>
        <button
          type="button"
          onClick={reset}
          className="aa-btn aa-btn--primary mx-auto"
        >
          <RefreshCw className="w-4 h-4" />
          <span>ลองใหม่</span>
        </button>
      </div>
    </div>
  );
}
