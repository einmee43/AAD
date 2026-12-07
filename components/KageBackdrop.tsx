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
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background: 'linear-gradient(160deg, #070917 0%, #05060b 55%, #020205 100%)',
      }}
    >
      {/* NOVA Soft White Ambient Radial Glows */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            'radial-gradient(760px 460px at 80% 15%, rgba(255, 255, 255, 0.07), transparent 62%)',
            'radial-gradient(620px 420px at 18% 85%, rgba(255, 255, 255, 0.05), transparent 62%)',
          ].join(', '),
        }}
      />

      {/* Subtle Vignette Grid */}
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 42%, #000 20%, transparent 100%)',
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 42%, #000 20%, transparent 100%)',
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

      {/* Soft White Pointer Glow */}
      <div
        ref={glowRef}
        className="absolute top-0 left-0 w-[480px] h-[480px] rounded-full pointer-events-none transition-opacity duration-200 will-change-transform"
        style={{
          opacity: 0,
          transform: 'translate3d(-9999px, -9999px, 0)',
          background:
            'radial-gradient(circle, rgba(255,255,255,0.075) 0%, rgba(161,161,170,0.03) 40%, transparent 70%)',
        }}
      />
    </div>
  );
}
