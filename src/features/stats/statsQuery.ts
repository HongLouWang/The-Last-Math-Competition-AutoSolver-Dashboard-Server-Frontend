import type { StatsRange } from "./types";

export const STATS_RANGES: StatsRange[] = ["all", "24h", "7d", "30d", "custom"];

export interface StatsQuery {
  range: StatsRange;
  since?: string | null;
  until?: string | null;
  tz: string;
  fresh?: boolean;
}

export function parseRange(raw: string | null): StatsRange {
  return raw && (STATS_RANGES as string[]).includes(raw) ? (raw as StatsRange) : "all";
}

/** Build the API path (relative to `/api/v1/`) for a statistics request. */
export function buildStatsPath(q: StatsQuery): string {
  const sp = new URLSearchParams();
  sp.set("range", q.range);
  if (q.range === "custom") {
    if (q.since) sp.set("since", q.since);
    if (q.until) sp.set("until", q.until);
  }
  sp.set("tz", q.tz);
  if (q.fresh) sp.set("fresh", "true");
  return `stats?${sp.toString()}`;
}

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function trim(n: number): string {
  return Number(n.toPrecision(3)).toString();
}

const UNITS: Array<[number, string]> = [
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "K"],
];

/** Format a number with at most 3 significant digits and a K/M/B suffix. */
export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  for (const [base, suffix] of UNITS) {
    // Values that would round up to 1000 of the smaller unit (e.g. 999_950 -> "1M") use this unit.
    const roundsUp = Math.abs(Number((n / (base / 1000)).toPrecision(3))) >= 1000;
    if (abs >= base || roundsUp) return `${trim(n / base)}${suffix}`;
  }
  return Number.isInteger(n) ? String(n) : trim(n);
}

export function formatPercent(v: number | null): string {
  return v === null ? "–" : `${(v * 100).toFixed(1)}%`;
}

export function formatUsd(v: number | null): string {
  return v === null ? "–" : `$${v.toFixed(v < 1 ? 4 : 2)}`;
}
