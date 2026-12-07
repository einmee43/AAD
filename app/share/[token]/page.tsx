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
      <div className="min-h-screen bg-[var(--color-canvas)] text-zinc-100 relative overflow-hidden flex items-center justify-center p-6">
        <KageBackdrop />
        <div className="relative z-10 max-w-md w-full rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface-1)]/92 backdrop-blur-xl p-7 text-center space-y-4 shadow-2xl animate-fade-slide">
          <div className="flex justify-center">
            <NextyLogo size="sm" />
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center mx-auto text-rose-300">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-base font-bold text-white">ลิงก์แชร์ไม่ถูกต้องหรือหมดอายุ</h1>
            <p className="text-xs text-zinc-400">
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
