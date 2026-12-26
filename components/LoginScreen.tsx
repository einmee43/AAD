'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Compass,
  Loader2,
  Map,
  Package,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type ShowcaseCard = {
  src: string;
  label: string;
  tag: string;
  align: 'left' | 'center' | 'right';
  tiltClass: string;
  floatClass: string;
  delayMs: number;
};

type ShowcaseCategory = {
  id: string;
  label: string;
  subtitle: string;
  icon: LucideIcon;
  thumb: string;
  variant: 'cards' | 'floating';
  items: ShowcaseCard[];
};

const SHOWCASE_CATEGORIES: ShowcaseCategory[] = [
  {
    id: 'modes',
    label: 'Modes',
    subtitle: 'Challenges · Infinity Mansion · Raid',
    icon: Activity,
    thumb: '/maps/Infinity_Castle.webp',
    variant: 'cards',
    items: [
      {
        src: '/maps/Challenges.webp',
        label: 'Daily Challenges',
        tag: 'CHALLENGES',
        align: 'left',
        tiltClass: 'w-32 sm:w-44 aspect-[3/4] -rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:translate-y-1 z-10',
        floatClass: 'awge-float-a',
        delayMs: 0,
      },
      {
        src: '/maps/Infinity_Castle.webp',
        label: 'Infinity Mansion',
        tag: 'TOWER',
        align: 'center',
        tiltClass: 'w-36 sm:w-52 aspect-[3/4] z-20 shadow-[0_32px_90px_rgba(0,0,0,0.9)] hover:-translate-y-2',
        floatClass: 'awge-float-b',
        delayMs: 70,
      },
      {
        src: '/maps/Raid.png',
        label: 'Raid Stages',
        tag: 'RAID',
        align: 'right',
        tiltClass: 'w-32 sm:w-44 aspect-[3/4] rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:translate-y-1 z-10',
        floatClass: 'awge-float-c',
        delayMs: 140,
      },
    ],
  },
  {
    id: 'drops',
    label: 'Drops',
    subtitle: 'Gems · Star Remnant · Secret Portal',
    icon: Sparkles,
    thumb: '/icons/star_remnant.webp',
    variant: 'floating',
    items: [
      {
        src: '/icons/gems.webp',
        label: 'Gems',
        tag: 'RATE / HR',
        align: 'center',
        tiltClass: 'w-28 sm:w-36 aspect-square -rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:scale-105 z-10',
        floatClass: 'awge-float-a',
        delayMs: 0,
      },
      {
        src: '/icons/star_remnant.webp',
        label: 'Star Remnant',
        tag: 'RARE DROP',
        align: 'center',
        tiltClass: 'w-36 sm:w-44 aspect-square z-20 hover:scale-105',
        floatClass: 'awge-float-b',
        delayMs: 70,
      },
      {
        src: '/icons/portal_secret.png',
        label: 'Secret Portal',
        tag: 'SECRET',
        align: 'center',
        tiltClass: 'w-28 sm:w-36 aspect-square rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:scale-105 z-10',
        floatClass: 'awge-float-c',
        delayMs: 140,
      },
    ],
  },
  {
    id: 'maps',
    label: 'Maps',
    subtitle: 'Hollow World · Cursed Academy · Hero City',
    icon: Map,
    thumb: '/maps/Map_-_Cursed_Academy.png',
    variant: 'cards',
    items: [
      {
        src: '/maps/Map_-_Hollow_World.png',
        label: 'Hollow World',
        tag: 'HOLLOW',
        align: 'left',
        tiltClass: 'w-32 sm:w-44 aspect-[3/4] -rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:translate-y-1 z-10',
        floatClass: 'awge-float-a',
        delayMs: 0,
      },
      {
        src: '/maps/Map_-_Cursed_Academy.png',
        label: 'Cursed Academy',
        tag: 'DUNGEON',
        align: 'center',
        tiltClass: 'w-36 sm:w-52 aspect-[3/4] z-20 shadow-[0_32px_90px_rgba(0,0,0,0.9)] hover:-translate-y-2',
        floatClass: 'awge-float-b',
        delayMs: 70,
      },
      {
        src: '/maps/Map_-_Hero_City_(Midnight).webp',
        label: 'Hero City',
        tag: 'MIDNIGHT',
        align: 'right',
        tiltClass: 'w-32 sm:w-44 aspect-[3/4] rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:translate-y-1 z-10',
        floatClass: 'awge-float-c',
        delayMs: 140,
      },
    ],
  },
  {
    id: 'items',
    label: 'Inventory',
    subtitle: 'Summer Pearls · Trait Reroll · Stat Cubes',
    icon: Package,
    thumb: '/item-icons/Reroll_Token.png',
    variant: 'floating',
    items: [
      {
        src: '/icons/pearls.png',
        label: 'Summer Pearls',
        tag: 'CURRENCY',
        align: 'center',
        tiltClass: 'w-28 sm:w-36 aspect-square -rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:scale-105 z-10',
        floatClass: 'awge-float-a',
        delayMs: 0,
      },
      {
        src: '/item-icons/Reroll_Token.png',
        label: 'Trait Reroll',
        tag: 'REROLL',
        align: 'center',
        tiltClass: 'w-36 sm:w-44 aspect-square z-20 hover:scale-105',
        floatClass: 'awge-float-b',
        delayMs: 70,
      },
      {
        src: '/icons/perfect_stat_cube.png',
        label: 'Perfect Cube',
        tag: 'MYTHIC',
        align: 'center',
        tiltClass: 'w-28 sm:w-36 aspect-square rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:scale-105 z-10',
        floatClass: 'awge-float-c',
        delayMs: 140,
      },
    ],
  },
  {
    id: 'lobby',
    label: 'Lobby',
    subtitle: 'Story Mode · Summon · Infinite Stages',
    icon: Compass,
    thumb: '/maps/StoryMode.png',
    variant: 'cards',
    items: [
      {
        src: '/maps/StoryMode.png',
        label: 'Story Mode',
        tag: 'STORY',
        align: 'left',
        tiltClass: 'w-32 sm:w-44 aspect-[3/4] -rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:translate-y-1 z-10',
        floatClass: 'awge-float-a',
        delayMs: 0,
      },
      {
        src: '/maps/default.webp',
        label: 'Unit Banners',
        tag: 'SUMMON',
        align: 'center',
        tiltClass: 'w-36 sm:w-52 aspect-[3/4] z-20 shadow-[0_32px_90px_rgba(0,0,0,0.9)] hover:-translate-y-2',
        floatClass: 'awge-float-b',
        delayMs: 70,
      },
      {
        src: '/maps/Map_-_Shinganshinu_District.png',
        label: 'Shiganshina',
        tag: 'INFINITE',
        align: 'right',
        tiltClass: 'w-32 sm:w-44 aspect-[3/4] rotate-6 translate-y-4 sm:translate-y-6 hover:rotate-0 hover:translate-y-1 z-10',
        floatClass: 'awge-float-c',
        delayMs: 140,
      },
    ],
  },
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
  const [activeCatIdx, setActiveCatIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);

  const activeCategory = SHOWCASE_CATEGORIES[activeCatIdx];

  // Gentle auto-cycle between showcase categories until user interacts
  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveCatIdx((prev) => (prev + 1) % SHOWCASE_CATEGORIES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [paused]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(() => {
      setParallax({ x: nx, y: ny });
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    setParallax({ x: 0, y: 0 });
  };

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
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="min-h-screen bg-[#050507] text-[#f4f4f5] relative overflow-x-clip flex flex-col justify-between"
    >
      {/* Subtle atmospheric top glow & calm horizon vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_75%_45%_at_50%_18%,rgba(255,255,255,0.09),transparent_68%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-[34vh] bg-[radial-gradient(ellipse_60%_65%_at_50%_100%,rgba(214,174,114,0.09),rgba(48,90,104,0.06)_45%,transparent_75%)]"
      />

      {/* Minimal Floating Logo Pill */}
      <header className="relative z-30 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5">
        <div className="awge-sheen awge-specular-top inline-flex items-center gap-2.5 rounded-full border border-white/[0.11] bg-[#0a0a0e]/84 backdrop-blur-2xl pl-1.5 pr-4 h-11 shadow-[0_14px_42px_rgba(0,0,0,0.56),inset_0_1px_0_rgba(255,255,255,0.09)] select-none animate-fade-slide">
          <img
            src="/brand/logo-k.webp"
            alt="Nexty Hub"
            width={32}
            height={32}
            className="w-8 h-8 rounded-full object-cover border border-white/[0.16] shadow-[0_0_14px_rgba(255,255,255,0.16)] shrink-0"
          />
          <span
            className="text-sm font-semibold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Nexty
          </span>
        </div>
      </header>

      {/* Main Hero */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pt-8 pb-12 sm:pt-10 sm:pb-14">
        {/* Giant Watermark + Interactive Floating Stage */}
        <div
          className="relative w-full max-w-5xl min-h-[240px] sm:min-h-[340px] flex items-center justify-center py-6 sm:py-10"
          style={{ perspective: '1200px' }}
        >
          {/* Watermark with subtle inverse parallax */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center transition-transform duration-300 ease-out"
            style={{
              transform: `translate3d(${(-parallax.x * 18).toFixed(1)}px, calc(-50% + ${(-parallax.y * 10).toFixed(1)}px), 0)`,
            }}
          >
            <span
              className="awge-watermark-rise font-black uppercase leading-none tracking-[-0.06em] whitespace-nowrap"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(5.2rem, 23vw, 19rem)',
                backgroundImage:
                  'linear-gradient(180deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.08) 58%, rgba(255,255,255,0) 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              NEXTY
            </span>
          </div>

          {/* Foreground stage with subtle 3D parallax */}
          <div
            className="relative z-10 transition-transform duration-300 ease-out"
            style={{
              transform: `translate3d(${(parallax.x * 14).toFixed(1)}px, ${(parallax.y * 8).toFixed(1)}px, 0) rotateY(${(parallax.x * 4).toFixed(2)}deg) rotateX(${(-parallax.y * 3).toFixed(2)}deg)`,
            }}
          >
            <div
              key={activeCategory.id}
              className={`flex items-center justify-center ${
                activeCategory.variant === 'floating'
                  ? 'gap-4 sm:gap-12 py-4'
                  : '-space-x-2 sm:space-x-0 sm:gap-2'
              }`}
            >
              {activeCategory.items.map((item) => (
                <div
                  key={item.label}
                  className="awge-stage-enter shrink-0"
                  style={{ animationDelay: `${item.delayMs}ms` }}
                >
                  <div className={item.floatClass}>
                    {activeCategory.variant === 'floating' ? (
                      <div
                        className={`relative flex flex-col items-center justify-center transition-all duration-500 ease-out cursor-default ${item.tiltClass}`}
                      >
                        {/* Soft spotlight halo behind floating item */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-2 rounded-full bg-white/[0.08] blur-2xl"
                        />
                        <img
                          src={item.src}
                          alt={item.label}
                          className={`relative w-full h-full object-contain drop-shadow-[0_24px_38px_rgba(0,0,0,0.85)] ${
                            item.src.includes('dawn_coin') ? 'rounded-full' : ''
                          }`}
                        />
                        <div
                          aria-hidden="true"
                          className="mt-2 w-3/5 h-3 rounded-full bg-white/10 blur-md"
                        />
                      </div>
                    ) : (
                      <div
                        className={`relative rounded-[18px] sm:rounded-[22px] overflow-hidden border border-white/15 bg-[#111115] shadow-[0_24px_64px_rgba(0,0,0,0.8)] transition-all duration-500 ease-out ${item.tiltClass}`}
                      >
                        <img
                          src={item.src}
                          alt={item.label}
                          className="w-full h-full object-cover"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"
                        />
                        <div
                          className={`absolute inset-x-3 bottom-3 flex flex-col gap-0.5 ${
                            item.align === 'right'
                              ? 'text-right'
                              : item.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                          }`}
                        >
                          <span className="text-[9px] sm:text-[10px] font-semibold tracking-[0.14em] text-zinc-300/90">
                            {item.tag}
                          </span>
                          <span className="text-[11px] sm:text-xs font-semibold text-white truncate">
                            {item.label}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Minimal Centered Copy + White Pill CTA */}
        <div
          className="relative z-20 mt-3 sm:mt-6 text-center max-w-lg mx-auto animate-fade-slide"
          style={{ animationDelay: '120ms' }}
        >
          <p
            key={activeCategory.id}
            className="text-xs font-medium text-zinc-400 tracking-wide mb-2.5 animate-fade-slide"
          >
            {activeCategory.subtitle}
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
              className="awge-sheen group inline-flex items-center justify-center gap-2.5 h-12 px-7 rounded-full bg-white text-zinc-950 text-sm font-semibold hover:bg-zinc-100 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 shadow-[0_14px_40px_-10px_rgba(255,255,255,0.34)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed w-full sm:w-auto"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-zinc-950 text-white transition-transform duration-200 group-hover:scale-105 shrink-0">
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028z" />
                  </svg>
                </span>
              )}
              <span>{loading ? 'กำลังพาไปหน้า Discord...' : 'เข้าสู่ระบบด้วย Discord'}</span>
            </button>
          </div>

          {/* Interactive Circular Category Switcher */}
          <div
            className="mt-10 flex items-center justify-center gap-3.5 sm:gap-5"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            role="tablist"
            aria-label="ตัวอย่างหน้าแสดงผล"
          >
            {SHOWCASE_CATEGORIES.map((cat, idx) => {
              const isActive = idx === activeCatIdx;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveCatIdx(idx);
                    setPaused(true);
                  }}
                  className="group flex flex-col items-center gap-1.5 cursor-pointer focus-visible:outline-white"
                >
                  <span
                    className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden border p-0.5 transition-all duration-300 ease-out ${
                      isActive
                        ? 'border-white scale-110 shadow-[0_0_24px_rgba(255,255,255,0.22)] bg-white/10'
                        : 'border-white/[0.12] bg-[#0e0e12] opacity-70 group-hover:opacity-100 group-hover:scale-105 group-hover:border-white/35'
                    }`}
                  >
                    <img
                      src={cat.thumb}
                      alt={cat.label}
                      className={`w-full h-full rounded-full ${
                        cat.variant === 'floating' ? 'object-contain p-1 bg-[#141419]' : 'object-cover'
                      }`}
                    />
                  </span>
                  <span
                    className={`text-[10px] font-medium transition-colors ${
                      isActive ? 'text-white' : 'text-zinc-500 group-hover:text-zinc-300'
                    }`}
                  >
                    {cat.label}
                  </span>
                  <span className="h-[2px] w-7 rounded-full bg-white/[0.08] overflow-hidden">
                    {isActive && !paused ? (
                      <span
                        key={activeCatIdx}
                        className="awge-cycle-bar block h-full w-full bg-white"
                      />
                    ) : isActive ? (
                      <span className="block h-full w-full bg-white/80" />
                    ) : null}
                  </span>
                </button>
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
