export default function NextyLogo({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const iconSize = size === 'lg' ? 44 : 34;
  const textSize = size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`rounded-xl border border-[var(--color-border-strong)] bg-[var(--panel)] flex items-center justify-center transition-colors duration-300 ${
          size === 'lg' ? 'p-2' : 'p-1.5'
        }`}
        style={{ boxShadow: '0 0 18px var(--logo-glow)' }}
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
            stroke="var(--ember-1)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g fill="var(--panel)" stroke="var(--ember-1)" strokeWidth="4">
            <circle cx="14" cy="50" r="6" />
            <circle cx="14" cy="14" r="6" />
            <circle cx="50" cy="50" r="6" />
            <circle cx="50" cy="14" r="6" />
          </g>
          <circle cx="32" cy="32" r="10.5" fill="var(--logo-core)" fillOpacity="0.28" />
          <circle cx="32" cy="32" r="7" fill="var(--logo-core)" />
        </svg>
      </div>

      <div>
        <div
          className={`font-bold tracking-tight leading-none ${textSize}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <span className="text-[var(--text)]">Nexty</span>
          <span className="font-normal text-[var(--ember-soft)] ml-1.5">Hub</span>
        </div>
        <p className="text-[11px] text-[var(--color-muted)] mt-0.5 hidden sm:block leading-[1.35]">
          Anime Adventures Command Center
        </p>
      </div>
    </div>
  );
}
