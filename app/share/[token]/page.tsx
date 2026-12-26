import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ShieldAlert } from 'lucide-react';
import { verifyShareToken } from '@/lib/shareToken';
import { resolveShareVisibility } from '@/lib/shareConfig';
import DashboardClient from '@/components/DashboardClient';
import KageBackdrop from '@/components/KageBackdrop';
import NextyLogo from '@/components/NextyLogo';
import AppLoading from '@/app/loading';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const payload = verifyShareToken(token);
  const label = payload?.l?.trim() || 'Nexty Shop Live';

  return {
    title: payload ? `${label} — Live Farm View` : 'Invalid Share Link',
    description: 'Real-time Anime Adventures farm status and drop telemetry (Read-Only)',
    robots: {
      index: false,
      follow: false,
      nocache: true,
    },
  };
}

async function ShareContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const payload = verifyShareToken(token);

  if (!payload) {
    return (
      <div className="min-h-screen bg-[#050507] text-zinc-100 relative overflow-hidden flex items-center justify-center p-6">
        <KageBackdrop />
        <div
          aria-hidden="true"
          className="awge-watermark awge-watermark-rise fixed inset-x-0 top-1/2 -translate-y-1/2 text-center z-0"
          style={{ fontSize: 'clamp(4.4rem, 18vw, 15rem)' }}
        >
          EXPIRED
        </div>

        <div className="awge-panel awge-specular-top relative z-10 max-w-md w-full px-8 py-10 text-center space-y-6 awge-view-enter">
          <div className="flex justify-center">
            <NextyLogo size="sm" />
          </div>
          <div className="w-12 h-12 rounded-full bg-rose-500/12 border border-rose-400/30 flex items-center justify-center mx-auto text-rose-300">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <h1
              className="text-lg font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              ลิงก์แชร์ไม่ถูกต้องหรือหมดอายุ
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              กรุณาขอลิงก์แชร์ใหม่จากเจ้าของร้านเพื่อดูสถานะฟาร์มแบบเรียลไทม์ครับ
            </p>
          </div>
        </div>
      </div>
    );
  }

  const initialShareConfig = resolveShareVisibility(payload);

  return (
    <DashboardClient
      user={{
        id: 'share-viewer',
        name: payload.l || 'Nexty Shop Live',
      }}
      readOnly
      shareToken={token}
      shareLabel={payload.l || 'Nexty Shop Live'}
      initialHours={payload.h || 24}
      initialShareConfig={initialShareConfig}
      expiresAt={payload.exp ?? null}
    />
  );
}

export default function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<AppLoading />}>
      <ShareContent params={params} />
    </Suspense>
  );
}
