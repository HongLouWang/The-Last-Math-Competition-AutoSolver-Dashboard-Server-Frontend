import type { HistogramBin } from "./types";

export interface FunnelSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

function EmptyNote({ label }: { label: string }) {
  return <p className="m-0 text-[12px] text-[var(--fg-muted)]">{label}</p>;
}

/** Horizontal stacked bar (same visual language as the overview lifecycle funnel). */
export function FunnelBar({ segments, emptyLabel }: { segments: FunnelSegment[]; emptyLabel: string }) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  if (total === 0) return <EmptyNote label={emptyLabel} />;
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
        {segments.map((s) =>
          s.value > 0 ? (
            <div
              key={s.key}
              data-segment={s.key}
              title={`${s.label}: ${s.value}`}
              style={{ width: `${(s.value / total) * 100}%`, background: s.color }}
            />
          ) : null
        )}
      </div>
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-3 p-0 text-[12px] text-[var(--fg-secondary)]">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
            {s.label}: <span className="font-mono text-[var(--fg-primary)]">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function binLabel(b: HistogramBin): string {
  return `${b.lo.toFixed(1)}–${b.hi.toFixed(1)}: ${b.count}`;
}

/** Vertical bar histogram; bin labels are exposed to screen readers via a hidden list. */
export function Histogram({
  bins,
  ariaLabel,
  emptyLabel,
}: {
  bins: HistogramBin[];
  ariaLabel: string;
  emptyLabel?: string;
}) {
  if (bins.length === 0) return emptyLabel ? <EmptyNote label={emptyLabel} /> : null;
  const max = Math.max(1, ...bins.map((b) => b.count));
  const w = 24;
  const h = 80;
  return (
    <div>
      <svg role="img" aria-label={ariaLabel} viewBox={`0 0 ${bins.length * w} ${h + 14}`} className="w-full">
        {bins.map((b, i) => {
          const bh = (b.count / max) * h;
          return (
            <g key={i}>
              <rect x={i * w + 2} y={h - bh} width={w - 4} height={bh} fill="var(--accent-primary)" rx="2" />
              <text x={i * w + w / 2} y={h + 11} textAnchor="middle" fontSize="8" fill="var(--fg-muted)">
                {b.lo.toFixed(1)}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="sr-only">
        {bins.map((b, i) => (
          <li key={i}>{binLabel(b)}</li>
        ))}
      </ul>
    </div>
  );
}

/** Minimal sparkline-style trend chart with first / last labels. */
export function TrendChart({
  points,
  ariaLabel,
  emptyLabel,
  format = String,
}: {
  points: { label: string; value: number }[];
  ariaLabel: string;
  emptyLabel: string;
  format?: (v: number) => string;
}) {
  if (points.length === 0) return <EmptyNote label={emptyLabel} />;
  const w = 300;
  const h = 60;
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = points.length > 1 ? w / (points.length - 1) : 0;
  const coords = points
    .map((p, i) => `${(i * step).toFixed(1)},${(h - (p.value / max) * h).toFixed(1)}`)
    .join(" ");
  const last = points[points.length - 1];
  return (
    <figure className="m-0">
      <div className="mb-1 text-[12px] font-semibold text-[var(--fg-secondary)]">{ariaLabel}</div>
      <svg role="img" aria-label={ariaLabel} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-16 w-full">
        <polyline
          points={coords}
          fill="none"
          stroke="var(--accent-primary)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption className="mt-1 flex justify-between text-[11px] text-[var(--fg-muted)]">
        <span>{points[0].label}</span>
        <span>
          {last.label}: <span className="font-mono">{format(last.value)}</span>
        </span>
      </figcaption>
    </figure>
  );
}
