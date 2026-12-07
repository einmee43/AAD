'use client';

import { useId } from 'react';

export interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  stroke?: string;
  fill?: string;
  ariaLabel?: string;
  className?: string;
}

export function Sparkline({
  data,
  width = 120,
  height = 32,
  stroke = 'var(--ember-1)',
  fill,
  ariaLabel,
  className = '',
}: SparklineProps) {
  const gradId = useId();
  const safeData = Array.isArray(data) ? data.filter((v) => Number.isFinite(v)) : [];
  const padX = 2;
  const padY = 3;
  const innerW = Math.max(1, width - padX * 2);
  const innerH = Math.max(1, height - padY * 2);

  if (safeData.length === 0) {
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role={ariaLabel ? 'img' : undefined}
        aria-label={ariaLabel}
        aria-hidden={ariaLabel ? undefined : true}
        className={`block overflow-visible ${className}`}
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke={stroke}
          strokeOpacity={0.25}
          strokeWidth={1.25}
          strokeDasharray="3 3"
        />
      </svg>
    );
  }

  const min = Math.min(...safeData);
  const max = Math.max(...safeData);
  const span = max - min;

  const points = safeData.map((val, idx) => {
    const x =
      safeData.length === 1
        ? width / 2
        : padX + (idx / (safeData.length - 1)) * innerW;
    const norm = span === 0 ? 0.5 : (val - min) / span;
    const y = padY + (1 - norm) * innerH;
    return { x, y };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(height - padY).toFixed(2)} L ${points[0].x.toFixed(2)} ${(height - padY).toFixed(2)} Z`
      : '';

  const last = points[points.length - 1];
  const fillStopColor = fill || stroke;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={`block overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillStopColor} stopOpacity={0.32} />
          <stop offset="100%" stopColor={fillStopColor} stopOpacity={0} />
        </linearGradient>
      </defs>
      {areaPath ? <path d={areaPath} fill={`url(#${gradId})`} /> : null}
      {points.length > 1 ? (
        <path
          d={linePath}
          fill="none"
          stroke={stroke}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      <circle cx={last.x} cy={last.y} r={2.2} fill={stroke} />
    </svg>
  );
}

export interface SegmentedBarSegment {
  value: number;
  color: string;
  label?: string;
}

export interface SegmentedBarProps {
  segments: SegmentedBarSegment[];
  height?: number;
  className?: string;
}

export function SegmentedBar({
  segments,
  height = 4,
  className = '',
}: SegmentedBarProps) {
  const valid = segments.filter((s) => Number.isFinite(s.value) && s.value > 0);
  const total = valid.reduce((sum, s) => sum + s.value, 0);

  return (
    <div
      className={`w-full rounded-full overflow-hidden flex bg-white/10 ${className}`}
      style={{ height }}
      role="img"
      aria-label={
        valid.length > 0
          ? valid.map((s) => `${s.label || 'segment'}: ${s.value}`).join(', ')
          : 'empty ratio bar'
      }
    >
      {total > 0
        ? valid.map((seg, idx) => {
            const pct = (seg.value / total) * 100;
            return (
              <div
                key={`${seg.label || 'seg'}-${idx}`}
                title={seg.label ? `${seg.label}: ${seg.value}` : String(seg.value)}
                style={{
                  width: `${pct}%`,
                  backgroundColor: seg.color,
                }}
                className="h-full transition-all duration-300"
              />
            );
          })
        : null}
    </div>
  );
}

export default Sparkline;
