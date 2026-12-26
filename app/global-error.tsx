'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-[#050507] text-[#f4f4f5] flex items-center justify-center p-6 font-sans relative overflow-hidden">
        <div className="relative z-10 max-w-md w-full rounded-[28px] border border-white/[0.12] bg-[#0a0a0e]/95 p-8 text-center space-y-5 shadow-[0_32px_90px_-16px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.1)]">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
            Nexty Hub
          </div>
          <div className="space-y-2">
            <h1 className="text-lg font-bold text-white">ระบบเกิดข้อผิดพลาดร้ายแรง</h1>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              กรุณารีเฟรชหน้าเว็บเพื่อลองใหม่อีกครั้ง
            </p>
            {error.digest && (
              <p className="text-[11px] font-mono text-zinc-500">Ref: {error.digest}</p>
            )}
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center px-6 h-11 rounded-full bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold shadow-[0_8px_24px_-6px_rgba(255,255,255,0.35)] transition cursor-pointer"
          >
            รีเฟรชหน้าเว็บ
          </button>
        </div>
      </body>
    </html>
  );
}
