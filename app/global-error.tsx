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
      <body className="min-h-screen bg-[#070506] text-zinc-100 flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full rounded-2xl border border-red-500/30 bg-[#13080b] p-6 text-center space-y-4 shadow-2xl">
          <h1 className="text-base font-bold text-white">ระบบเกิดข้อผิดพลาดร้ายแรง</h1>
          <p className="text-xs text-zinc-400">
            กรุณารีเฟรชหน้าเว็บเพื่อลองใหม่อีกครั้ง
          </p>
          {error.digest && (
            <p className="text-[11px] font-mono text-zinc-500">Ref: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center px-4 h-10 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
          >
            รีเฟรชหน้าเว็บ
          </button>
        </div>
      </body>
    </html>
  );
}
