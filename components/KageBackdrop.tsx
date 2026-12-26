'use client';

import { useEffect, useRef } from 'react';

const NOISE_SVG_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const AMBIENT_STARS = [
  { top: '12%', left: '14%', size: 2, delay: '0s', dur: '5.2s' },
  { top: '22%', left: '78%', size: 2.5, delay: '1.1s', dur: '4.6s' },
  { top: '38%', left: '6%', size: 1.5, delay: '2.3s', dur: '6.0s' },
  { top: '54%', left: '91%', size: 2, delay: '0.6s', dur: '5.5s' },
  { top: '68%', left: '24%', size: 1.5, delay: '3.0s', dur: '4.8s' },
  { top: '81%', left: '68%', size: 2, delay: '1.8s', dur: '5.9s' },
  { top: '18%', left: '46%', size: 1.5, delay: '2.7s', dur: '6.4s' },
  { top: '74%', left: '42%', size: 1.5, delay: '0.4s', dur: '5.1s' },
];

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
      {/* Subtle Top Chrome Atmospheric Haze */}
      <div
        className="absolute inset-0 awge-mist-drift"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 72% 40% at 50% 0%, rgba(255, 255, 255, 0.068), transparent 68%)',
        }}
      />

      {/* Signature Drifting Warm-Amber to Slate-Teal Bottom Horizon Mist */}
      <div
        className="absolute inset-x-0 bottom-0 h-[40vh] awge-mist-drift"
        style={{
          animationDelay: '-6s',
          backgroundImage:
            'radial-gradient(ellipse 68% 72% at 50% 100%, rgba(214, 174, 114, 0.08), rgba(48, 90, 104, 0.055) 44%, transparent 76%)',
        }}
      />

      {/* Whisper-Soft Chrome Dust Stars (echoes K emblem) */}
      <div className="absolute inset-0 overflow-hidden">
        {AMBIENT_STARS.map((s, idx) => (
          <span
            key={idx}
            className="awge-star absolute rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)]"
            style={{
              top: s.top,
              left: s.left,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
              animationDuration: s.dur,
            }}
          />
        ))}
      </div>

      {/* Subtle 1.5% Film Grain Overlay (eliminates 8-bit dark radial banding) */}
      <div
        className="absolute inset-0 opacity-[0.016] mix-blend-overlay"
        style={{
          backgroundImage: NOISE_SVG_DATA_URI,
          backgroundRepeat: 'repeat',
          backgroundSize: '200px 200px',
        }}
      />

      {/* Soft Pointer Glow */}
      <div
        ref={glowRef}
        className="absolute top-0 left-0 w-[520px] h-[520px] rounded-full pointer-events-none transition-opacity duration-300 will-change-transform"
        style={{
          opacity: 0,
          transform: 'translate3d(-9999px, -9999px, 0)',
          background:
            'radial-gradient(circle, rgba(255,255,255,0.06) 0%, rgba(180,190,210,0.025) 40%, transparent 70%)',
        }}
      />
    </div>
  );
}
