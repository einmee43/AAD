export default function NextyLogo({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const imgSize = size === 'lg' ? 44 : 34;
  const textSize = size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`rounded-full overflow-hidden border border-white/[0.14] bg-black flex items-center justify-center shrink-0 ${
          size === 'lg' ? 'w-12 h-12' : 'w-9 h-9'
        }`}
      >
        <img
          src="/brand/logo-k.webp"
          alt="Nexty Hub"
          width={imgSize}
          height={imgSize}
          className="w-full h-full object-cover"
        />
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
