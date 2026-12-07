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
      <body className="min-h-screen bg-[#05060b] text-[#f4f4f5] flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full rounded-2xl border border-white/18 bg-[#141419] p-6 text-center space-y-4 shadow-[0_24px_70px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)]">
          <h1 className="text-base font-bold text-white">ระบบเกิดข้อผิดพลาดร้ายแรง</h1>
          <p className="text-xs text-[#a1a1aa]">
            กรุณารีเฟรชหน้าเว็บเพื่อลองใหม่อีกครั้ง
          </p>
          {error.digest && (
            <p className="text-[11px] font-mono text-[#a1a1aa]">Ref: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center px-5 h-10 rounded-full bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold shadow-[0_6px_20px_-6px_rgba(255,255,255,0.35)] transition cursor-pointer"
          >
            รีเฟรชหน้าเว็บ
          </button>
        </div>
      </body>
    </html>
  );
}
