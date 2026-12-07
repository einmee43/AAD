import Link from 'next/link';
import KageBackdrop from '@/components/KageBackdrop';
import NextyLogo from '@/components/NextyLogo';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-zinc-100 relative overflow-hidden flex flex-col items-center justify-center p-6">
      <KageBackdrop />
      <div className="relative z-10 max-w-md w-full rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface-1)]/92 backdrop-blur-xl p-8 text-center space-y-5 shadow-2xl animate-fade-slide">
        <div className="flex justify-center">
          <NextyLogo size="sm" />
        </div>
        <div className="space-y-1.5">
          <div className="text-4xl font-black tracking-tight text-[var(--ember-1)] tabular-nums">
            404
          </div>
          <h1 className="text-base font-bold text-white">ไม่พบหน้าที่คุณต้องการ</h1>
          <p className="text-xs text-zinc-400">
            ลิงก์นี้อาจถูกลบ หมดอายุ หรือพิมพ์ที่อยู่ไม่ถูกต้อง
          </p>
        </div>
        <div>
          <Link href="/" className="aa-btn aa-btn--primary">
            กลับหน้าหลัก
          </Link>
        </div>
      </div>
    </div>
  );
}
