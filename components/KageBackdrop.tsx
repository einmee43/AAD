'use client';

import { useEffect, useRef } from 'react';

const NOISE_SVG_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

export default function KageBackdrop(_props: { theme?: string }) {
  void _props;
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let rafId = 0;
    let latestX = -9999;
    let latestY = -9999;
    let visible = false;

    const flush = () => {
      rafId = 0;
      const el = glowRef.current;
      if (!el) return;
      if (!visible) {
        el.style.opacity = '0';
        return;
      }
      el.style.opacity = '1';
      el.style.transform = `translate3d(${latestX - 240}px, ${latestY - 240}px, 0)`;
    };

    const scheduleFlush = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      latestX = e.clientX;
      latestY = e.clientY;
      visible = true;
      scheduleFlush();
    };

    const onHide = () => {
      visible = false;
      scheduleFlush();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onHide);
    window.addEventListener('blur', onHide);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onHide);
      window.removeEventListener('blur', onHide);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050507]"
    >
      {/* Subtle Top Atmospheric Haze */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 75% 42% at 50% 0%, rgba(255, 255, 255, 0.06), transparent 68%)',
        }}
      />

      {/* Signature Warm-Amber to Slate-Teal Bottom Horizon Mist */}
      <div
        className="absolute inset-x-0 bottom-0 h-[36vh]"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 70% at 50% 100%, rgba(214, 174, 114, 0.065), rgba(48, 90, 104, 0.045) 45%, transparent 76%)',
        }}
      />

      {/* Subtle 1.5% Film Grain Overlay (eliminates 8-bit dark radial banding) */}
      <div
        className="absolute inset-0 opacity-[0.015] mix-blend-overlay"
        style={{
          backgroundImage: NOISE_SVG_DATA_URI,
          backgroundRepeat: 'repeat',
          backgroundSize: '200px 200px',
        }}
      />

      {/* Soft Pointer Glow */}
      <div
        ref={glowRef}
        className="absolute top-0 left-0 w-[480px] h-[480px] rounded-full pointer-events-none transition-opacity duration-200 will-change-transform"
        style={{
          opacity: 0,
          transform: 'translate3d(-9999px, -9999px, 0)',
          background:
            'radial-gradient(circle, rgba(255,255,255,0.05) 0%, rgba(161,161,170,0.02) 40%, transparent 70%)',
        }}
      />
    </div>
  );
}
