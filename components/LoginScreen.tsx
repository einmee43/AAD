'use client';

import { useState } from 'react';
import {
  Activity,
  Loader2,
  Package,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

const SHOWCASE_CARDS = [
  {
    src: '/maps/Map_-_Cursed_Academy.png',
    label: 'Cursed Academy',
    tag: 'DUNGEON',
    className:
      'w-32 sm:w-44 aspect-[3/4] -rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:translate-y-2 z-10',
  },
  {
    src: '/maps/Infinity_Castle.webp',
    label: 'Infinity Mansion',
    tag: 'TOWER',
    className:
      'w-36 sm:w-52 aspect-[3/4] z-20 shadow-[0_32px_90px_rgba(0,0,0,0.9)] hover:-translate-y-2',
  },
  {
    src: '/maps/Shibuya_Incident_UOThumbnail.webp',
    label: 'Shibuya Incident',
    tag: 'PORTALS',
    className:
      'w-32 sm:w-44 aspect-[3/4] rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:translate-y-2 z-10',
  },
];

const FEATURE_PILLS = [
  { icon: Activity, label: 'Live Bots', active: true },
  { icon: Sparkles, label: 'Drops' },
  { icon: Package, label: 'Inventory' },
  { icon: Users, label: 'Units' },
  { icon: Swords, label: 'Stadium' },
];

export default function LoginScreen({
  envMissing = false,
  authError = false,
}: {
  envMissing?: boolean;
  authError?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleDiscordLogin = async () => {
    setLoading(true);
    setLoginError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'discord',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setLoginError(error.message || 'ไม่สามารถเชื่อมต่อกับ Discord ได้ กรุณาลองใหม่อีกครั้ง');
        setLoading(false);
      }
    } catch {
      setLoginError('เกิดข้อผิดพลาดระหว่างเข้าสู่ระบบ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] text-[#f4f4f5] relative overflow-x-clip flex flex-col justify-between">
      {/* Subtle atmospheric top glow & calm vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_75%_45%_at_50%_18%,rgba(255,255,255,0.09),transparent_68%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-[34vh] bg-[radial-gradient(ellipse_60%_65%_at_50%_100%,rgba(214,174,114,0.09),rgba(48,90,104,0.06)_45%,transparent_75%)]"
      />

      {/* Dual Floating Pill Navbar */}
      <header className="relative z-30 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5">
        <div className="flex items-center justify-between gap-3">
          {/* Left Capsule */}
          <div className="inline-flex items-center gap-4 sm:gap-5 rounded-full border border-white/[0.09] bg-[#0c0c0f]/80 backdrop-blur-xl px-3.5 sm:px-4 h-12 shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2.5 select-none">
              <svg
                width={22}
                height={22}
                viewBox="0 0 64 64"
                role="img"
                aria-label="Nexty Hub"
                className="shrink-0"
              >
                <path
                  d="M14 50V14L50 50V14"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="32" cy="32" r="7.5" fill="#ffffff" />
              </svg>
              <span
                className="text-sm font-semibold tracking-tight text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Nexty
              </span>
            </div>

            <nav
              aria-label="ความสามารถระบบ"
              className="hidden sm:flex items-center gap-4 text-xs text-zinc-400 border-l border-white/[0.08] pl-4"
            >
              <span className="hover:text-zinc-200 transition-colors cursor-default">Overview</span>
              <span className="hover:text-zinc-200 transition-colors cursor-default">Drops</span>
              <span className="hover:text-zinc-200 transition-colors cursor-default">Stadium</span>
            </nav>
          </div>

          {/* Right Capsule */}
          <div className="inline-flex items-center gap-2.5 sm:gap-3.5 rounded-full border border-white/[0.09] bg-[#0c0c0f]/80 backdrop-blur-xl pl-3.5 pr-1.5 h-12 shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span className="hidden xs:inline">Live</span>
              <span className="hidden sm:inline text-zinc-500">·</span>
              <span className="hidden sm:inline text-zinc-400">Real-time</span>
            </span>

            <button
              type="button"
              onClick={handleDiscordLogin}
              disabled={loading || envMissing}
              className="h-9 px-4 rounded-full bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-100 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              เข้าสู่ระบบ
            </button>
          </div>
        </div>
      </header>

      {/* Main Hero */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pt-10 pb-12 sm:pt-12 sm:pb-16">
        {/* Giant Watermark + 3 Tilted Showcase Cards */}
        <div className="relative w-full max-w-5xl flex items-center justify-center py-6 sm:py-10">
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-black uppercase leading-none tracking-[-0.06em] whitespace-nowrap"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(5.2rem, 23vw, 19rem)',
              backgroundImage:
                'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.08) 58%, rgba(255,255,255,0) 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            NEXTY
          </div>

          <div className="relative z-10 flex items-center justify-center -space-x-4 sm:-space-x-3">
            {SHOWCASE_CARDS.map((card) => (
              <div
                key={card.label}
                className={`relative rounded-[18px] sm:rounded-[22px] overflow-hidden border border-white/15 bg-[#111115] shadow-[0_24px_64px_rgba(0,0,0,0.8)] transition-all duration-500 ease-out shrink-0 ${card.className}`}
              >
                <img
                  src={card.src}
                  alt={card.label}
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"
                />
                <div className="absolute inset-x-3 bottom-3 flex flex-col gap-0.5">
                  <span className="text-[9px] sm:text-[10px] font-semibold tracking-[0.14em] text-zinc-300/90">
                    {card.tag}
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold text-white truncate">
                    {card.label}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Minimal Centered Copy + White Pill CTA */}
        <div className="relative z-20 mt-4 sm:mt-8 text-center max-w-lg mx-auto">
          <p className="text-xs font-medium text-zinc-400 tracking-wide mb-2.5">
            Anime Adventures · Multi-Bot Telemetry
          </p>

          <h1
            className="text-4xl sm:text-5xl font-bold tracking-tight leading-[1.2] text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <span>ฟาร์ม เช็ก </span>
            <span
              style={{
                backgroundImage:
                  'linear-gradient(135deg, #f8ecd4 0%, #d2b483 55%, #8f7e60 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              จบ
            </span>
          </h1>

          <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
            ติดตามสถานะบอท ของดรอป กระเป๋า และหอคอยแบบเรียลไทม์ในที่เดียว
          </p>

          {envMissing && (
            <div className="mt-5 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 text-left">
              <strong>Setup Required:</strong> Add Supabase environment variables to{' '}
              <code>.env.local</code>.
            </div>
          )}

          {(authError || loginError) && (
            <div
              role="alert"
              className="mt-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 leading-relaxed text-left"
            >
              {loginError || 'เข้าสู่ระบบ Discord ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'}
            </div>
          )}

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleDiscordLogin}
              disabled={loading || envMissing}
              className="group inline-flex items-center justify-center gap-2.5 h-12 px-7 rounded-full bg-white text-zinc-950 text-sm font-semibold hover:bg-zinc-100 active:scale-[0.98] transition-all shadow-[0_14px_40px_-10px_rgba(255,255,255,0.32)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed w-full sm:w-auto"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#5865F2] text-white transition-transform group-hover:scale-105 shrink-0">
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028z" />
                  </svg>
                </span>
              )}
              <span>{loading ? 'กำลังพาไปหน้า Discord...' : 'เข้าสู่ระบบด้วย Discord'}</span>
            </button>
          </div>

          {/* Circular Module Strip (mirrors awgeshop category icons row) */}
          <div className="mt-10 flex items-center justify-center gap-4 sm:gap-6">
            {FEATURE_PILLS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex flex-col items-center gap-1.5 select-none">
                  <div
                    className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center border transition-colors ${
                      item.active
                        ? 'bg-[#17171c] border-white/60 text-white shadow-[0_0_20px_rgba(255,255,255,0.12)]'
                        : 'bg-[#0e0e12] border-white/[0.08] text-zinc-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    className={`text-[10px] font-medium ${
                      item.active ? 'text-zinc-200' : 'text-zinc-500'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* Minimal Hairline Footer */}
      <footer className="relative z-20 border-t border-white/[0.06]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span>© 2026 Nexty Hub</span>
          <span>Secured by Discord OAuth · Supabase</span>
        </div>
      </footer>
    </div>
  );
}
