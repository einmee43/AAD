'use client';

import { useEffect, useRef } from 'react';

export default function KageBackdrop({ theme = 'kage' }: { theme?: 'kage' | 'mono' }) {
  const glowRef = useRef<HTMLDivElement | null>(null);
  const isMono = theme === 'mono';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const onPointerMove = (e: PointerEvent) => {
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${e.clientX - 240}px, ${e.clientY - 240}px, 0)`;
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-300 ${
        isMono ? 'bg-[#050506]' : 'bg-[#070506]'
      }`}
    >
      {/* Lightweight Layered CSS Ambient Gradients (Zero WebGL / Zero Iframe) */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          backgroundImage: isMono
            ? [
                'radial-gradient(ellipse 65% 55% at 12% 8%, rgba(255, 255, 255, 0.08), transparent 65%)',
                'radial-gradient(ellipse 55% 50% at 88% 92%, rgba(161, 161, 170, 0.07), transparent 65%)',
                'radial-gradient(ellipse 50% 45% at 52% 45%, rgba(212, 212, 216, 0.04), transparent 70%)',
              ].join(', ')
            : [
                'radial-gradient(ellipse 65% 55% at 12% 8%, rgba(255, 74, 99, 0.16), transparent 65%)',
                'radial-gradient(ellipse 55% 50% at 88% 92%, rgba(255, 154, 31, 0.11), transparent 65%)',
                'radial-gradient(ellipse 50% 45% at 52% 45%, rgba(155, 107, 255, 0.07), transparent 70%)',
              ].join(', '),
        }}
      />

      {/* Subtle Vignette Grid */}
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage: isMono
            ? 'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)'
            : 'linear-gradient(to right, rgba(255,74,99,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,74,99,0.045) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 42%, #000 20%, transparent 100%)',
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 42%, #000 20%, transparent 100%)',
        }}
      />

      {/* Soft Pointer Glow */}
      <div
        ref={glowRef}
        className="absolute top-0 left-0 w-[480px] h-[480px] rounded-full pointer-events-none transition-transform duration-150 ease-out will-change-transform"
        style={{
          transform: 'translate3d(-9999px, -9999px, 0)',
          background: isMono
            ? 'radial-gradient(circle, rgba(255,255,255,0.08) 0%, rgba(161,161,170,0.035) 40%, transparent 70%)'
            : 'radial-gradient(circle, rgba(255,74,99,0.13) 0%, rgba(255,154,31,0.045) 40%, transparent 70%)',
        }}
      />
    </div>
  );
}
