import { useMemo } from "react";
import { useI18n } from "../../i18n/I18nContext";
import type { QuotaSnapshotItem } from "../../types";

export interface QuotaSnapshotsChartProps {
  snapshots: QuotaSnapshotItem[];
}

const VIEW_W = 480;
const VIEW_H = 140;
const PAD_LEFT = 38;
const PAD_RIGHT = 12;
const PAD_TOP = 12;
const PAD_BOTTOM = 22;
const PLOT_W = VIEW_W - PAD_LEFT - PAD_RIGHT;
const PLOT_H = VIEW_H - PAD_TOP - PAD_BOTTOM;

const CANONICAL_WINDOW_ORDER = ["5h", "weekly", "1h_core", "1h_graphql"];

const SERIES_COLORS = [
  "var(--accent-primary)",
  "var(--accent-info)",
  "var(--status-warn-fg)",
  "var(--status-err-fg)",
  "#a855f7",
  "#14b8a6",
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function parseTs(iso: string | null): number | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatShortTime(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(5, 16).replace("T", " ") + "Z";
}

interface SeriesPoint {
  id: number;
  ts: number | null;
  fraction: number;
  takenAt: string | null;
}

interface SeriesGroup {
  window: string;
  color: string;
  points: SeriesPoint[];
}

export function QuotaSnapshotsChart({ snapshots }: QuotaSnapshotsChartProps) {
  const { t } = useI18n();

  const { series, minTs, maxTs, hasValidTs } = useMemo(() => {
    const grouped = new Map<string, SeriesPoint[]>();
    let minVal = Infinity;
    let maxVal = -Infinity;

    for (const snap of snapshots) {
      const ts = parseTs(snap.taken_at);
      if (ts !== null) {
        if (ts < minVal) minVal = ts;
        if (ts > maxVal) maxVal = ts;
      }
      const list = grouped.get(snap.window) ?? [];
      list.push({
        id: snap.id,
        ts,
        fraction: clamp01(snap.remaining_fraction),
        takenAt: snap.taken_at,
      });
      grouped.set(snap.window, list);
    }

    const windowNames = Array.from(grouped.keys()).sort((a, b) => {
      const ia = CANONICAL_WINDOW_ORDER.indexOf(a);
      const ib = CANONICAL_WINDOW_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    const builtSeries: SeriesGroup[] = windowNames.map((win, idx) => {
      const pts = (grouped.get(win) ?? []).slice().sort((a, b) => {
        if (a.ts !== null && b.ts !== null && a.ts !== b.ts) {
          return a.ts - b.ts;
        }
        if (a.ts !== null && b.ts === null) return -1;
        if (a.ts === null && b.ts !== null) return 1;
        return a.id - b.id;
      });
      return {
        window: win,
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
        points: pts,
      };
    });

    const validTs = Number.isFinite(minVal) && Number.isFinite(maxVal);
    return {
      series: builtSeries,
      minTs: validTs ? minVal : 0,
      maxTs: validTs ? maxVal : 1,
      hasValidTs: validTs,
    };
  }, [snapshots]);

  if (snapshots.length === 0) {
    return (
      <p className="m-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 px-3 py-4 text-center text-[12px] text-[var(--fg-secondary)]">
        {t("accounts.snapshotsEmpty")}
      </p>
    );
  }

  function mapX(pt: SeriesPoint, index: number, total: number): number {
    if (hasValidTs && pt.ts !== null) {
      if (maxTs === minTs) return PAD_LEFT + PLOT_W / 2;
      return PAD_LEFT + ((pt.ts - minTs) / (maxTs - minTs)) * PLOT_W;
    }
    if (total <= 1) return PAD_LEFT + PLOT_W / 2;
    return PAD_LEFT + (index / (total - 1)) * PLOT_W;
  }

  function mapY(fraction: number): number {
    return PAD_TOP + (1 - clamp01(fraction)) * PLOT_H;
  }

  const gridLevels = [
    { fraction: 1, label: "100%" },
    { fraction: 0.5, label: "50%" },
    { fraction: 0, label: "0%" },
  ];

  return (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-2">
        <svg
          role="img"
          aria-label={t("accounts.snapshotsChart")}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full h-auto overflow-visible"
        >
          {gridLevels.map(({ fraction, label }) => {
            const y = mapY(fraction);
            return (
              <g key={label}>
                <line
                  x1={PAD_LEFT}
                  y1={y}
                  x2={VIEW_W - PAD_RIGHT}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeDasharray={fraction === 0.5 ? "3 3" : undefined}
                  strokeWidth={1}
                />
                <text
                  x={PAD_LEFT - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="var(--fg-muted)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {hasValidTs ? (
            <>
              <text
                x={PAD_LEFT}
                y={VIEW_H - 4}
                textAnchor="start"
                fill="var(--fg-muted)"
                fontSize="9"
                fontFamily="var(--font-mono)"
              >
                {formatShortTime(minTs)}
              </text>
              {maxTs > minTs ? (
                <text
                  x={VIEW_W - PAD_RIGHT}
                  y={VIEW_H - 4}
                  textAnchor="end"
                  fill="var(--fg-muted)"
                  fontSize="9"
                  fontFamily="var(--font-mono)"
                >
                  {formatShortTime(maxTs)}
                </text>
              ) : null}
            </>
          ) : null}

          {series.map((s) => {
            const coords = s.points.map((pt, idx) => ({
              x: mapX(pt, idx, s.points.length),
              y: mapY(pt.fraction),
              pt,
            }));
            const polyPoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
            return (
              <g key={s.window}>
                {coords.length >= 2 ? (
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polyPoints}
                  />
                ) : null}
                {coords.map((c) => {
                  const pct = Math.round(c.pt.fraction * 100);
                  return (
                    <circle
                      key={c.pt.id}
                      cx={c.x}
                      cy={c.y}
                      r={coords.length === 1 ? 4 : 2.5}
                      fill={s.color}
                    >
                      <title>{`${s.window}: ${pct}%${c.pt.takenAt ? ` (${c.pt.takenAt})` : ""}`}</title>
                    </circle>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {series.map((s) => {
          const latest = s.points[s.points.length - 1];
          const latestPct = latest ? Math.round(latest.fraction * 100) : 0;
          return (
            <span
              key={s.window}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-primary)]"
            >
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span className="text-[var(--fg-secondary)]">{s.window}</span>
              <span className="font-semibold">{latestPct}%</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
