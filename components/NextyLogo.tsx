export default function NextyLogo({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const iconSize = size === 'lg' ? 44 : 34;
  const textSize = size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`rounded-xl border border-white/20 bg-[#040406] flex items-center justify-center shadow-[0_0_18px_rgba(255,255,255,0.14),inset_0_1px_0_rgba(255,255,255,0.12)] ${
          size === 'lg' ? 'p-2' : 'p-1.5'
        }`}
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 64 64"
          role="img"
          aria-label="Nexty Hub"
        >
          <path
            d="M14 50V14L50 50V14"
            fill="none"
            stroke="#ffffff"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g fill="#141419" stroke="#ffffff" strokeWidth="4">
            <circle cx="14" cy="50" r="6" />
            <circle cx="14" cy="14" r="6" />
            <circle cx="50" cy="50" r="6" />
            <circle cx="50" cy="14" r="6" />
          </g>
          <circle cx="32" cy="32" r="10.5" fill="#ffffff" fillOpacity="0.24" />
          <circle cx="32" cy="32" r="7" fill="#ffffff" />
        </svg>
      </div>

      <div>
        <div
          className={`font-bold tracking-tight leading-none ${textSize}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <span className="text-[#f4f4f5]">Nexty</span>
          <span className="font-normal text-[#a1a1aa] ml-1.5">Hub</span>
        </div>
        <p className="text-[11px] text-[#a1a1aa] mt-0.5 hidden sm:block leading-[1.35]">
          Anime Adventures Command Center
        </p>
      </div>
    </div>
  );
}
