import Link from 'next/link';
import NextyLogo from '@/components/NextyLogo';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#070506] text-zinc-100 flex flex-col items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border border-red-500/30 bg-[#13080b]/95 p-8 text-center space-y-5 shadow-2xl">
        <div className="flex justify-center">
          <NextyLogo size="sm" />
        </div>
        <div className="space-y-1.5">
          <div className="text-4xl font-black tracking-tight text-red-400">404</div>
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
