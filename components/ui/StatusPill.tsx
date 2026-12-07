'use client';

export interface StatusPillProps {
  status: 'farming' | 'lobby' | 'offline' | string;
  size?: 'sm' | 'md';
  timestamp?: string | null;
  className?: string;
}

export function StatusPill({
  status,
  size = 'md',
  timestamp,
  className = '',
}: StatusPillProps) {
  const normalized = (status || '').toLowerCase();
  const isFarming = normalized === 'farming';
  const isLobby = normalized === 'lobby';

  const toneClass = isFarming
    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
    : isLobby
    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
    : 'bg-rose-500/15 border-rose-500/40 text-rose-300';

  const dotClass = isFarming
    ? 'bg-emerald-400 animate-pulse'
    : isLobby
    ? 'bg-amber-400'
    : 'bg-rose-500';

  const label = isFarming ? 'กำลังฟาร์ม' : isLobby ? 'อยู่ล็อบบี้' : 'ออฟไลน์';

  const sizeClass =
    size === 'sm'
      ? 'gap-1.5 px-2 py-0.5 text-[11px] leading-[1.35]'
      : 'gap-1.5 px-2.5 py-1 text-xs leading-[1.35]';

  const dotSizeClass = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold shrink-0 whitespace-nowrap ${sizeClass} ${toneClass} ${className}`}
    >
      <span className={`rounded-full shrink-0 ${dotSizeClass} ${dotClass}`} aria-hidden="true" />
      <span>{label}</span>
      {timestamp ? (
        <span className="opacity-90 font-medium tabular-nums">• {timestamp}</span>
      ) : null}
    </span>
  );
}

export default StatusPill;
