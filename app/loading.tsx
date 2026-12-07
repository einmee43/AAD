import KageBackdrop from '@/components/KageBackdrop';
import NextyLogo from '@/components/NextyLogo';

export default function AppLoading() {
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-zinc-100 relative overflow-x-hidden flex flex-col">
      <KageBackdrop />
      <header className="sticky top-0 z-20 shrink-0 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/85 backdrop-blur-xl">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <NextyLogo size="sm" />
          <div className="hidden lg:flex items-center gap-2 animate-pulse">
            <div className="h-9 w-28 rounded-full bg-white/10" />
            <div className="h-9 w-24 rounded-full bg-white/5" />
            <div className="h-9 w-24 rounded-full bg-white/5" />
          </div>
          <div className="flex items-center gap-2 animate-pulse">
            <div className="h-9 w-9 rounded-full bg-white/10" />
            <div className="h-9 w-9 rounded-full bg-white/10" />
          </div>
        </div>
      </header>
      <main className="relative z-10 w-full max-w-[1520px] mx-auto px-4 sm:px-8 py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
          <div className="lg:col-span-4 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80 p-5 space-y-4">
            <div className="h-5 w-36 rounded bg-white/10" />
            <div className="h-72 rounded-2xl bg-white/5" />
            <div className="grid grid-cols-2 gap-2.5">
              <div className="h-14 rounded-xl bg-white/5" />
              <div className="h-14 rounded-xl bg-white/5" />
              <div className="h-14 rounded-xl bg-white/5" />
              <div className="h-14 rounded-xl bg-white/5" />
            </div>
          </div>
          <div className="lg:col-span-8 space-y-4">
            <div className="h-28 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="h-20 rounded-2xl bg-[var(--color-surface-1)]/80" />
              <div className="h-20 rounded-2xl bg-[var(--color-surface-1)]/80" />
              <div className="h-20 rounded-2xl bg-[var(--color-surface-1)]/80" />
              <div className="h-20 rounded-2xl bg-[var(--color-surface-1)]/80" />
            </div>
            <div className="h-64 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80" />
          </div>
        </div>
      </main>
    </div>
  );
}
