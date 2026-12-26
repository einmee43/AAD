'use client';

import dynamic from 'next/dynamic';

const ObsidianShaderCanvas = dynamic(() => import('@/components/ObsidianShaderCanvas'), {
  ssr: false,
});

const NOISE_SVG_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

export default function KageBackdrop(_props: { theme?: string }) {
  void _props;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050507]"
    >
      {/* Instant CSS Fallback Layer (shown before WebGL mounts & under reduced motion) */}
      <div
        className="absolute inset-0 awge-mist-drift"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 72% 40% at 50% 0%, rgba(255, 255, 255, 0.068), transparent 68%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[40vh] awge-mist-drift"
        style={{
          animationDelay: '-6s',
          backgroundImage:
            'radial-gradient(ellipse 68% 72% at 50% 100%, rgba(214, 174, 114, 0.085), rgba(48, 90, 104, 0.055) 44%, transparent 76%)',
        }}
      />

      {/* V3 Three.js Liquid Obsidian Mist + 3D Stardust Field */}
      <ObsidianShaderCanvas />

      {/* Whisper-Fine Film Grain Overlay */}
      <div
        className="absolute inset-0 opacity-[0.014] mix-blend-overlay"
        style={{
          backgroundImage: NOISE_SVG_DATA_URI,
          backgroundRepeat: 'repeat',
          backgroundSize: '200px 200px',
        }}
      />
    </div>
  );
}
