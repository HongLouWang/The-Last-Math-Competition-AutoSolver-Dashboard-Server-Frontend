import { useId, useState } from "react";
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

function pct(value: number, total: number): string {
  if (total <= 0) return "0.0%";
  return `${((value / total) * 100).toFixed(1)}%`;
}

/** Interactive horizontal stacked bar with hover highlight, click-to-pin, and percentage legend. */
export function FunnelBar({
  segments,
  emptyLabel,
  format = String,
}: {
  segments: FunnelSegment[];
  emptyLabel: string;
  format?: (v: number) => string;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);

  const total = segments.reduce((acc, s) => acc + s.value, 0);
  if (total === 0) return <EmptyNote label={emptyLabel} />;

  const activeKey = hoveredKey ?? pinnedKey;
  const activeSegment = activeKey ? segments.find((s) => s.key === activeKey) ?? null : null;

  const togglePin = (key: string) => setPinnedKey((prev) => (prev === key ? null : key));

  return (
    <div onMouseLeave={() => setHoveredKey(null)}>
      <div className="mb-1.5 flex min-h-5 items-center justify-between gap-2 text-[11px]">
        {activeSegment ? (
          <div className="flex items-center gap-1.5 text-[var(--fg-primary)]" data-testid="funnel-active-readout">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: activeSegment.color }} />
            <span className="font-medium">{activeSegment.label}</span>
            <span className="font-mono text-[var(--fg-primary)]">{format(activeSegment.value)}</span>
            <span className="font-mono text-[var(--fg-muted)]">({pct(activeSegment.value, total)})</span>
          </div>
        ) : (
          <span className="text-[var(--fg-muted)]">Total: {format(total)}</span>
        )}
        {pinnedKey ? (
          <button
            type="button"
            onClick={() => setPinnedKey(null)}
            className="cursor-pointer rounded px-1.5 py-0.5 text-[10px] text-[var(--fg-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]"
          >
            ✕
          </button>
        ) : null}
      </div>

      <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
        {segments.map((s) =>
          s.value > 0 ? (
            <button
              key={s.key}
              type="button"
              data-segment={s.key}
              aria-label={`${s.label}: ${format(s.value)} (${pct(s.value, total)})`}
              aria-pressed={pinnedKey === s.key}
              title={`${s.label}: ${format(s.value)} (${pct(s.value, total)})`}
              onMouseEnter={() => setHoveredKey(s.key)}
              onFocus={() => setHoveredKey(s.key)}
              onBlur={() => setHoveredKey(null)}
              onClick={() => togglePin(s.key)}
              className="h-full cursor-pointer border-0 p-0 transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--fg-primary)]"
              style={{
                width: `${(s.value / total) * 100}%`,
                background: s.color,
                opacity: activeKey && activeKey !== s.key ? 0.3 : 1,
              }}
            />
          ) : null
        )}
      </div>

      <ul className="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0 text-[12px] text-[var(--fg-secondary)]">
        {segments.map((s) => {
          const isActive = activeKey === s.key;
          const isDimmed = Boolean(activeKey && !isActive);
          return (
            <li key={s.key}>
              <button
                type="button"
                onMouseEnter={() => setHoveredKey(s.key)}
                onFocus={() => setHoveredKey(s.key)}
                onBlur={() => setHoveredKey(null)}
                onClick={() => togglePin(s.key)}
                aria-pressed={pinnedKey === s.key}
                className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-0.5 text-[12px] transition-all duration-150 ${
                  isActive
                    ? "border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--fg-primary)]"
                    : "border-transparent bg-transparent text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)]"
                }`}
                style={{ opacity: isDimmed ? 0.45 : 1 }}
              >
                <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
                <span>{s.label}:</span>
                <span className="font-mono text-[var(--fg-primary)]">{format(s.value)}</span>
                <span className="font-mono text-[11px] text-[var(--fg-muted)]">{pct(s.value, total)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function binLabel(b: HistogramBin): string {
  return `${b.lo.toFixed(1)}–${b.hi.toFixed(1)}: ${b.count}`;
}

/** Interactive vertical bar histogram with gridlines, hover tooltip, and click-to-pin bin inspection. */
export function Histogram({
  bins,
  ariaLabel,
  emptyLabel,
}: {
  bins: HistogramBin[];
  ariaLabel: string;
  emptyLabel?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);

  if (bins.length === 0) return emptyLabel ? <EmptyNote label={emptyLabel} /> : null;

  const total = bins.reduce((acc, b) => acc + b.count, 0);
  const max = Math.max(1, ...bins.map((b) => b.count));
  const activeIdx = hoveredIdx ?? pinnedIdx;
  const activeBin = activeIdx !== null ? bins[activeIdx] ?? null : null;

  const padLeft = 28;
  const padRight = 8;
  const padTop = 18;
  const padBottom = 18;
  const colW = 28;
  const plotW = bins.length * colW;
  const plotH = 92;
  const svgW = padLeft + plotW + padRight;
  const svgH = padTop + plotH + padBottom;
  const yTicks = [0, Math.round(max / 2), max].filter((v, i, arr) => arr.indexOf(v) === i);

  return (
    <div onMouseLeave={() => setHoveredIdx(null)}>
      <div className="mb-1.5 flex min-h-5 flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-[var(--fg-secondary)]">{ariaLabel}</span>
        {activeBin ? (
          <div
            className="flex items-center gap-2 rounded bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[var(--fg-primary)]"
            data-testid="histogram-active-readout"
          >
            <span>
              {activeBin.lo.toFixed(1)}–{activeBin.hi.toFixed(1)}
            </span>
            <span className="text-[var(--accent-primary)]">{activeBin.count}</span>
            <span className="text-[var(--fg-muted)]">({pct(activeBin.count, total)})</span>
          </div>
        ) : (
          <span className="font-mono text-[var(--fg-muted)]">n = {total}</span>
        )}
      </div>

      <svg role="img" aria-label={ariaLabel} viewBox={`0 0 ${svgW} ${svgH}`} className="w-full select-none">
        {/* Horizontal gridlines & Y ticks */}
        {yTicks.map((tick) => {
          const y = padTop + plotH - (tick / max) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={padLeft + plotW}
                y2={y}
                stroke="var(--border-subtle)"
                strokeWidth="1"
                strokeDasharray={tick === 0 ? undefined : "3 3"}
              />
              <text x={padLeft - 5} y={y + 3} textAnchor="end" fontSize="8.5" fill="var(--fg-muted)" className="font-mono">
                {tick}
              </text>
            </g>
          );
        })}

        {/* Bars & interactive column hit targets */}
        {bins.map((b, i) => {
          const bh = (b.count / max) * plotH;
          const x = padLeft + i * colW;
          const y = padTop + plotH - bh;
          const isActive = activeIdx === i;
          const isDimmed = activeIdx !== null && !isActive;

          return (
            <g
              key={i}
              data-bin={i}
              tabIndex={0}
              role="button"
              aria-label={binLabel(b)}
              aria-pressed={pinnedIdx === i}
              className="cursor-pointer outline-none"
              onMouseEnter={() => setHoveredIdx(i)}
              onFocus={() => setHoveredIdx(i)}
              onBlur={() => setHoveredIdx(null)}
              onClick={() => setPinnedIdx((prev) => (prev === i ? null : i))}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setPinnedIdx((prev) => (prev === i ? null : i));
                } else if (e.key === "Escape") {
                  setPinnedIdx(null);
                  setHoveredIdx(null);
                }
              }}
            >
              {/* Full-height hover background */}
              <rect
                x={x + 1}
                y={padTop}
                width={colW - 2}
                height={plotH}
                rx="3"
                fill={isActive ? "var(--bg-elevated)" : "transparent"}
              />
              {/* Value bar */}
              <rect
                x={x + 4}
                y={b.count > 0 ? Math.min(y, padTop + plotH - 2) : padTop + plotH}
                width={colW - 8}
                height={b.count > 0 ? Math.max(bh, 2) : 0}
                fill={isActive ? "var(--accent-info)" : "var(--accent-primary)"}
                opacity={isDimmed ? 0.4 : 0.92}
                rx="2.5"
                className="transition-opacity duration-150"
              />
              {/* Count label above bar when active or non-zero peak */}
              {(isActive || (activeIdx === null && b.count > 0 && b.count === max)) ? (
                <text
                  x={x + colW / 2}
                  y={Math.max(10, y - 4)}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight={isActive ? "600" : "400"}
                  fill={isActive ? "var(--fg-primary)" : "var(--fg-secondary)"}
                  className="font-mono"
                >
                  {b.count}
                </text>
              ) : null}
              {/* X-axis bin label */}
              <text
                x={x + colW / 2}
                y={padTop + plotH + 12}
                textAnchor="middle"
                fontSize="8"
                fill={isActive ? "var(--fg-primary)" : "var(--fg-muted)"}
                fontWeight={isActive ? "600" : "400"}
                className="font-mono"
              >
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

export interface TrendPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

export type TrendChartType = "area" | "bar";

/** Interactive daily trend chart with area/bar modes, crosshair hover, click-to-pin, and optional sync across charts. */
export function TrendChart({
  points,
  ariaLabel,
  emptyLabel,
  format = String,
  chartType = "area",
  color = "var(--accent-primary)",
  secondaryLabel,
  secondaryColor = "var(--accent-info)",
  activeIndex: controlledActive,
  onActiveIndexChange,
  pinnedIndex: controlledPinned,
  onPinnedIndexChange,
  labels,
}: {
  points: TrendPoint[];
  ariaLabel: string;
  emptyLabel: string;
  format?: (v: number) => string;
  chartType?: TrendChartType;
  color?: string;
  secondaryLabel?: string;
  secondaryColor?: string;
  activeIndex?: number | null;
  onActiveIndexChange?: (idx: number | null) => void;
  pinnedIndex?: number | null;
  onPinnedIndexChange?: (idx: number | null) => void;
  labels?: { total?: string; peak?: string; avg?: string };
}) {
  const gradId = useId();
  const [localActive, setLocalActive] = useState<number | null>(null);
  const [localPinned, setLocalPinned] = useState<number | null>(null);

  const hoveredIdx = controlledActive !== undefined ? controlledActive : localActive;
  const setHoveredIdx = onActiveIndexChange ?? setLocalActive;
  const pinnedIdx = controlledPinned !== undefined ? controlledPinned : localPinned;
  const setPinnedIdx = onPinnedIndexChange ?? setLocalPinned;

  if (points.length === 0) return <EmptyNote label={emptyLabel} />;

  const activeIdx = hoveredIdx ?? pinnedIdx;
  const safeActiveIdx = activeIdx !== null && activeIdx >= 0 && activeIdx < points.length ? activeIdx : null;
  const activePoint = safeActiveIdx !== null ? points[safeActiveIdx] : null;
  const prevPoint = safeActiveIdx !== null && safeActiveIdx > 0 ? points[safeActiveIdx - 1] : null;

  const hasSecondary = Boolean(secondaryLabel && points.some((p) => (p.secondaryValue ?? 0) > 0));
  const values = points.map((p) => p.value);
  const total = values.reduce((a, b) => a + b, 0);
  const avg = total / points.length;
  const maxVal = Math.max(
    1e-9,
    ...values,
    ...(hasSecondary ? points.map((p) => p.secondaryValue ?? 0) : [])
  );

  const w = 320;
  const h = 112;
  const padLeft = 40;
  const padRight = 10;
  const padTop = 10;
  const padBottom = 18;
  const plotW = w - padLeft - padRight;
  const plotH = h - padTop - padBottom;

  const xOf = (i: number) =>
    points.length === 1 ? padLeft + plotW / 2 : padLeft + (i / (points.length - 1)) * plotW;
  const yOf = (v: number) => padTop + plotH - (Math.max(0, v) / maxVal) * plotH;

  const linePoints = points.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.value).toFixed(1)}`).join(" ");
  const areaPath =
    points.length > 1
      ? `M ${xOf(0).toFixed(1)},${(padTop + plotH).toFixed(1)} ` +
        points.map((p, i) => `L ${xOf(i).toFixed(1)},${yOf(p.value).toFixed(1)}`).join(" ") +
        ` L ${xOf(points.length - 1).toFixed(1)},${(padTop + plotH).toFixed(1)} Z`
      : "";

  const secondaryLinePoints = hasSecondary
    ? points.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.secondaryValue ?? 0).toFixed(1)}`).join(" ")
    : "";

  const yTicks = [0, maxVal / 2, maxVal];
  const barSlot = plotW / Math.max(1, points.length);
  const barW = Math.min(24, Math.max(4, barSlot * 0.65));

  const deltaPct =
    activePoint && prevPoint && prevPoint.value > 0
      ? ((activePoint.value - prevPoint.value) / prevPoint.value) * 100
      : null;

  const last = points[points.length - 1];
  const midIdx = points.length >= 5 ? Math.floor(points.length / 2) : -1;

  const togglePin = (idx: number) => setPinnedIdx(pinnedIdx === idx ? null : idx);

  return (
    <figure
      className="m-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--fg-primary)]">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} />
          <span>{ariaLabel}</span>
          {hasSecondary && secondaryLabel ? (
            <span className="ml-1 inline-flex items-center gap-1 text-[11px] font-normal text-[var(--fg-muted)]">
              <span className="inline-block h-1.5 w-3 rounded-full" style={{ background: secondaryColor }} />
              {secondaryLabel}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--fg-muted)]">
          <span>
            {labels?.total ?? "Σ"} <span className="text-[var(--fg-secondary)]">{format(total)}</span>
          </span>
          <span>
            {labels?.avg ?? "μ"} <span className="text-[var(--fg-secondary)]">{format(avg)}</span>
          </span>
        </div>
      </div>

      {/* Interactive readout bar (shows active hovered/pinned day or latest day) */}
      <div
        className="mb-2 flex min-h-6 flex-wrap items-center justify-between gap-2 rounded-md bg-[var(--bg-elevated)] px-2 py-1 text-[11px]"
        data-testid={`trend-readout-${ariaLabel}`}
      >
        {activePoint ? (
          <>
            <span className="font-mono text-[var(--fg-secondary)]">{activePoint.label}</span>
            <div className="flex items-center gap-2 font-mono">
              <span className="font-semibold text-[var(--fg-primary)]">{format(activePoint.value)}</span>
              {hasSecondary && activePoint.secondaryValue !== undefined ? (
                <span style={{ color: secondaryColor }}>
                  ({secondaryLabel}: {format(activePoint.secondaryValue)})
                </span>
              ) : null}
              {deltaPct !== null ? (
                <span
                  className={
                    deltaPct >= 0 ? "text-[var(--status-ok-fg)]" : "text-[var(--status-err-fg)]"
                  }
                >
                  {deltaPct >= 0 ? "+" : ""}
                  {deltaPct.toFixed(1)}%
                </span>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <span className="font-mono text-[var(--fg-muted)]">{last.label}</span>
            <span className="font-mono text-[var(--fg-secondary)]">
              {format(last.value)} · {labels?.peak ?? "max"} {format(Math.max(...values))}
            </span>
          </>
        )}
      </div>

      <svg role="img" aria-label={ariaLabel} viewBox={`0 0 ${w} ${h}`} className="w-full select-none overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines and Y-axis labels */}
        {yTicks.map((tick, idx) => {
          const y = yOf(tick);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={w - padRight}
                y2={y}
                stroke="var(--border-subtle)"
                strokeWidth="1"
                strokeDasharray={idx === 0 ? undefined : "3 3"}
              />
              <text
                x={padLeft - 5}
                y={y + 3}
                textAnchor="end"
                fontSize="8.5"
                fill="var(--fg-muted)"
                className="font-mono"
              >
                {tick === 0 ? "0" : format(tick)}
              </text>
            </g>
          );
        })}

        {chartType === "area" ? (
          <>
            {areaPath ? <path d={areaPath} fill={`url(#${gradId})`} /> : null}
            <polyline
              points={linePoints}
              fill="none"
              stroke={color}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {hasSecondary && secondaryLinePoints ? (
              <polyline
                points={secondaryLinePoints}
                fill="none"
                stroke={secondaryColor}
                strokeWidth="1.5"
                strokeDasharray="4 2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
            {/* Show dots when sparse or single point */}
            {points.length <= 14
              ? points.map((p, i) => (
                  <circle
                    key={i}
                    cx={xOf(i)}
                    cy={yOf(p.value)}
                    r={safeActiveIdx === i ? 4 : 2.2}
                    fill={color}
                    stroke="var(--bg-surface)"
                    strokeWidth="1.5"
                  />
                ))
              : null}
          </>
        ) : (
          <>
            {points.map((p, i) => {
              const cx = points.length === 1 ? padLeft + plotW / 2 : padLeft + (i + 0.5) * barSlot;
              const y = yOf(p.value);
              const bh = Math.max(p.value > 0 ? 2 : 0, padTop + plotH - y);
              const isAct = safeActiveIdx === i;
              const isDim = safeActiveIdx !== null && !isAct;
              return (
                <g key={i}>
                  <rect
                    x={cx - barW / 2}
                    y={padTop + plotH - bh}
                    width={barW}
                    height={bh}
                    rx="2"
                    fill={color}
                    opacity={isDim ? 0.35 : 0.9}
                    className="transition-opacity duration-150"
                  />
                  {hasSecondary && (p.secondaryValue ?? 0) > 0 ? (
                    <rect
                      x={cx - barW / 2}
                      y={yOf(p.secondaryValue ?? 0)}
                      width={barW}
                      height={Math.max(2, padTop + plotH - yOf(p.secondaryValue ?? 0))}
                      rx="1.5"
                      fill={secondaryColor}
                      opacity={isDim ? 0.25 : 0.65}
                    />
                  ) : null}
                </g>
              );
            })}
          </>
        )}

        {/* Active crosshair & focus ring */}
        {safeActiveIdx !== null && activePoint ? (
          (() => {
            const cx =
              chartType === "bar" && points.length > 1
                ? padLeft + (safeActiveIdx + 0.5) * barSlot
                : xOf(safeActiveIdx);
            const cy = yOf(activePoint.value);
            return (
              <g pointerEvents="none">
                <line
                  x1={cx}
                  y1={padTop}
                  x2={cx}
                  y2={padTop + plotH}
                  stroke="var(--border-strong)"
                  strokeWidth="1"
                  strokeDasharray="3 2"
                />
                <circle cx={cx} cy={cy} r="6.5" fill={color} opacity="0.22" />
                <circle cx={cx} cy={cy} r="3.5" fill={color} stroke="var(--bg-surface)" strokeWidth="1.5" />
                {hasSecondary && activePoint.secondaryValue !== undefined ? (
                  <circle
                    cx={cx}
                    cy={yOf(activePoint.secondaryValue)}
                    r="3"
                    fill={secondaryColor}
                    stroke="var(--bg-surface)"
                    strokeWidth="1.5"
                  />
                ) : null}
              </g>
            );
          })()
        ) : null}

        {/* Invisible interactive hit slices for each point */}
        {points.map((p, i) => {
          const sliceW = points.length === 1 ? plotW : plotW / points.length;
          const sx = points.length === 1 ? padLeft : padLeft + i * sliceW;
          return (
            <rect
              key={i}
              data-point-index={i}
              x={sx}
              y={padTop}
              width={sliceW}
              height={plotH}
              fill="transparent"
              tabIndex={0}
              role="button"
              aria-label={`${p.label}: ${format(p.value)}`}
              aria-pressed={pinnedIdx === i}
              className="cursor-pointer outline-none"
              onMouseEnter={() => setHoveredIdx(i)}
              onFocus={() => setHoveredIdx(i)}
              onBlur={() => setHoveredIdx(null)}
              onClick={() => togglePin(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  togglePin(i);
                } else if (e.key === "Escape") {
                  setPinnedIdx(null);
                  setHoveredIdx(null);
                }
              }}
            />
          );
        })}

        {/* X-axis labels (first, middle, last) */}
        <text x={padLeft} y={h - 3} textAnchor="start" fontSize="8.5" fill="var(--fg-muted)" className="font-mono">
          {points[0].label}
        </text>
        {midIdx > 0 ? (
          <text
            x={padLeft + plotW / 2}
            y={h - 3}
            textAnchor="middle"
            fontSize="8.5"
            fill="var(--fg-muted)"
            className="font-mono"
          >
            {points[midIdx].label}
          </text>
        ) : null}
        {points.length > 1 ? (
          <text x={w - padRight} y={h - 3} textAnchor="end" fontSize="8.5" fill="var(--fg-muted)" className="font-mono">
            {last.label}
          </text>
        ) : null}
      </svg>
    </figure>
  );
}

export interface HorizontalBarItem {
  key: string;
  label: string;
  value: number;
  sublabel?: string;
}

/** Interactive horizontal ranked bar chart for breakdowns and comparisons. */
export function HorizontalBarChart({
  items,
  emptyLabel,
  format = String,
  color = "var(--accent-primary)",
  activeKey,
  onActiveKeyChange,
  selectedKey,
  onSelectKey,
  maxItems = 8,
}: {
  items: HorizontalBarItem[];
  emptyLabel: string;
  format?: (v: number) => string;
  color?: string;
  activeKey?: string | null;
  onActiveKeyChange?: (key: string | null) => void;
  selectedKey?: string | null;
  onSelectKey?: (key: string) => void;
  maxItems?: number;
}) {
  const [localActive, setLocalActive] = useState<string | null>(null);
  const currentActive = activeKey !== undefined ? activeKey : localActive;
  const setCurrentActive = onActiveKeyChange ?? setLocalActive;

  if (items.length === 0) return <EmptyNote label={emptyLabel} />;

  const visible = items.slice(0, maxItems);
  const total = items.reduce((acc, it) => acc + it.value, 0);
  const max = Math.max(1e-9, ...visible.map((it) => it.value));

  return (
    <div className="flex flex-col gap-1.5" onMouseLeave={() => setCurrentActive(null)}>
      {visible.map((it) => {
        const widthPct = Math.max(it.value > 0 ? 1.5 : 0, (it.value / max) * 100);
        const isHighlighted = currentActive === it.key || selectedKey === it.key;
        const isDimmed = Boolean((currentActive || selectedKey) && !isHighlighted);
        return (
          <button
            key={it.key}
            type="button"
            data-bar-key={it.key}
            onMouseEnter={() => setCurrentActive(it.key)}
            onFocus={() => setCurrentActive(it.key)}
            onBlur={() => setCurrentActive(null)}
            onClick={() => onSelectKey?.(it.key)}
            aria-pressed={selectedKey === it.key}
            className={`group flex w-full cursor-pointer flex-col gap-1 rounded-md border px-2.5 py-1.5 text-left transition-all duration-150 ${
              isHighlighted
                ? "border-[var(--border-strong)] bg-[var(--bg-elevated)]"
                : "border-transparent bg-transparent hover:bg-[var(--bg-elevated)]"
            }`}
            style={{ opacity: isDimmed ? 0.5 : 1 }}
          >
            <div className="flex items-baseline justify-between gap-2 text-[12px]">
              <span className="truncate font-mono text-[var(--fg-primary)]" title={it.label}>
                {it.label}
              </span>
              <span className="shrink-0 font-mono text-[11px] text-[var(--fg-secondary)]">
                <span className="text-[var(--fg-primary)]">{format(it.value)}</span>
                {total > 0 ? <span className="ml-1.5 text-[var(--fg-muted)]">{pct(it.value, total)}</span> : null}
                {it.sublabel ? <span className="ml-1.5 text-[var(--fg-muted)]">· {it.sublabel}</span> : null}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${widthPct}%`, background: color }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}
