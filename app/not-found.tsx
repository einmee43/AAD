import Link from 'next/link';
import KageBackdrop from '@/components/KageBackdrop';
import NextyLogo from '@/components/NextyLogo';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 relative overflow-hidden flex flex-col items-center justify-center p-6">
      <KageBackdrop />
      <div
        aria-hidden="true"
        className="awge-watermark awge-watermark-rise fixed inset-x-0 top-1/2 -translate-y-1/2 text-center z-0"
        style={{ fontSize: 'clamp(7rem, 32vw, 24rem)' }}
      >
        404
      </div>

      <div className="awge-panel awge-specular-top relative z-10 max-w-md w-full px-8 py-10 text-center space-y-6 awge-view-enter">
        <div className="flex justify-center">
          <NextyLogo size="sm" />
        </div>
        <div className="space-y-2">
          <div
            className="text-5xl font-black tracking-tight awge-gold-text tabular-nums"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            404
          </div>
          <h1
            className="text-lg font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ไม่พบหน้าที่คุณต้องการ
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            ลิงก์นี้อาจถูกลบ หมดอายุ หรือพิมพ์ที่อยู่ไม่ถูกต้อง
          </p>
        </div>
        <div>
          <Link href="/" className="awge-sheen aa-btn aa-btn--primary !h-11 !px-7">
            กลับหน้าหลัก
          </Link>
        </div>
      </div>
    </div>
  );
}
