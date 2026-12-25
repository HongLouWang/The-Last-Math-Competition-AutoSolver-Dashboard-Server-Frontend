import { useI18n } from "../../i18n/I18nContext";
import type { AccountReading } from "../../types";

export interface AccountReadingsListProps {
  readings?: AccountReading[];
  compact?: boolean;
}

function toRemainingPercent(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const pct = value <= 1 ? value * 100 : value;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

function formatResetCountdown(resetAt: string | null): string | null {
  if (!resetAt) return null;
  const ts = Date.parse(resetAt);
  if (Number.isNaN(ts)) return null;
  const diffSec = Math.round((ts - Date.now()) / 1000);
  if (diffSec <= 0) return "now";
  if (diffSec < 60) return "in <1m";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `in ${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins > 0 ? `in ${hours}h ${remMins}m` : `in ${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `in ${days}d ${remHours}h` : `in ${days}d`;
}

function barColor(pct: number): string {
  if (pct <= 15) return "var(--status-err-fg)";
  if (pct <= 40) return "var(--status-warn-fg)";
  return "var(--accent-primary)";
}

export function AccountReadingsList({ readings, compact = false }: AccountReadingsListProps) {
  const { t } = useI18n();
  if (!readings || readings.length === 0) {
    return <span className="font-mono-tabular text-[12px] text-[var(--fg-muted)]">-</span>;
  }

  return (
    <div className={compact ? "flex flex-col gap-1.5 min-w-[120px]" : "grid grid-cols-1 sm:grid-cols-2 gap-2.5"}>
      {readings.map((r, idx) => {
        const pct = toRemainingPercent(r.remaining);
        const countdown = formatResetCountdown(r.reset_at);
        return (
          <div
            key={`${r.window}-${idx}`}
            className={
              compact
                ? "flex flex-col gap-0.5"
                : "rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 flex flex-col gap-1.5"
            }
          >
            <div className="flex items-center justify-between gap-2 text-[11px] leading-4 font-mono-tabular">
              <span className="text-[var(--fg-secondary)]">{r.window}</span>
              <span className="font-semibold text-[var(--fg-primary)]">{pct !== null ? `${pct}%` : "-"}</span>
            </div>
            {pct !== null ? (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${pct}%`, backgroundColor: barColor(pct) }}
                />
              </div>
            ) : null}
            {countdown ? (
              <span
                title={r.reset_at ?? undefined}
                className="font-mono-tabular text-[10px] leading-3 text-[var(--fg-muted)]"
              >
                {t("overview.quotaResetsIn", { when: countdown })}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
