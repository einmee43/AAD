import KageBackdrop from '@/components/KageBackdrop';
import NextyLogo from '@/components/NextyLogo';

export default function AppLoading() {
  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 relative overflow-x-hidden flex flex-col">
      <KageBackdrop />
      {/* Floating Dual Pill Capsule Header Skeleton */}
      <header className="sticky top-0 z-20 shrink-0 pt-3 pb-2">
        <div className="max-w-[1520px] mx-auto px-3 sm:px-8 flex items-center justify-between gap-2.5">
          <div className="awge-specular-top inline-flex items-center gap-3 rounded-full border border-white/[0.09] bg-[#0a0a0e]/82 backdrop-blur-xl px-3 sm:px-4 h-12">
            <NextyLogo size="sm" />
            <div className="hidden lg:flex items-center gap-2 pl-3 border-l border-white/[0.08] animate-pulse">
              <div className="h-8 w-28 rounded-full bg-white/12" />
              <div className="h-8 w-24 rounded-full bg-white/[0.05]" />
              <div className="h-8 w-24 rounded-full bg-white/[0.05]" />
            </div>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-[#0a0a0e]/82 backdrop-blur-xl px-2.5 h-12 animate-pulse">
            <div className="h-8 w-20 rounded-full bg-white/10 hidden sm:block" />
            <div className="h-8 w-8 rounded-full bg-white/[0.07]" />
            <div className="h-8 w-8 rounded-full bg-white/[0.07]" />
          </div>
        </div>
      </header>

      {/* V2 Full-Width Open Editorial Hero + 3-Col Bento + Hairline List Skeleton */}
      <main className="relative z-10 w-full max-w-[1520px] mx-auto px-4 sm:px-8 py-5 space-y-5 animate-pulse">
        <div className="awge-panel h-[340px] flex items-center justify-between p-8 gap-6">
          <div className="space-y-4 w-full max-w-xs">
            <div className="h-5 w-24 rounded-full bg-white/10" />
            <div className="h-9 w-44 rounded-xl bg-white/[0.08]" />
            <div className="h-10 w-36 rounded-full bg-white/[0.06]" />
            <div className="h-2 w-full rounded-full bg-white/[0.05]" />
          </div>
          <div className="hidden md:block w-52 h-64 rounded-full bg-white/[0.04] blur-xl" />
          <div className="hidden lg:block w-full max-w-xs space-y-3">
            <div className="h-6 rounded-lg bg-white/[0.06]" />
            <div className="h-6 rounded-lg bg-white/[0.05]" />
            <div className="h-6 rounded-lg bg-white/[0.05]" />
            <div className="h-6 rounded-lg bg-white/[0.04]" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-36 rounded-[24px] border border-white/[0.07] bg-[#0a0a0e]/85" />
          <div className="h-36 rounded-[24px] border border-white/[0.07] bg-[#0a0a0e]/85" />
          <div className="h-36 rounded-[24px] border border-white/[0.07] bg-[#0a0a0e]/85" />
        </div>
        <div className="awge-panel h-64" />
      </main>
    </div>
  );
}
