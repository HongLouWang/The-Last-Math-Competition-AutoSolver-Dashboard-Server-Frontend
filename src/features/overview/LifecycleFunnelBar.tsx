import { buildHashUrl } from "../../app/router";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { useI18n } from "../../i18n/I18nContext";

export interface LifecycleFunnelBarProps {
  problems: Record<string, number>;
  onSelectStatus?: (status: string) => void;
}

const CANONICAL_ORDER = [
  "available",
  "in_progress",
  "ready_to_submit",
  "submitted",
  "merged",
  "pr_closed",
  "resubmit_exhausted",
  "unprovable",
  "solved_upstream",
] as const;

const SEGMENT_COLORS: Record<string, string> = {
  available: "var(--border-strong)",
  in_progress: "var(--status-info-fg)",
  ready_to_submit: "var(--status-ready-fg)",
  submitted: "var(--accent-info)",
  merged: "var(--accent-primary)",
  pr_closed: "var(--status-warn-fg)",
  resubmit_exhausted: "var(--status-err-fg)",
  unprovable: "var(--fg-muted)",
  solved_upstream: "var(--fg-secondary)",
};

function segmentColor(status: string): string {
  return SEGMENT_COLORS[status] ?? "var(--fg-muted)";
}

export function LifecycleFunnelBar({ problems, onSelectStatus }: LifecycleFunnelBarProps) {
  const { t, formatEnum } = useI18n();

  const orderedKeys: string[] = [];
  const seen = new Set<string>();
  for (const key of CANONICAL_ORDER) {
    if ((problems[key] ?? 0) > 0) {
      orderedKeys.push(key);
      seen.add(key);
    }
  }
  for (const [key, count] of Object.entries(problems)) {
    if (!seen.has(key) && count > 0) {
      orderedKeys.push(key);
    }
  }

  const segments = orderedKeys.map((status) => ({
    status,
    count: problems[status] ?? 0,
  }));
  const total = segments.reduce((acc, s) => acc + s.count, 0);

  function handleSelect(status: string) {
    if (onSelectStatus) {
      onSelectStatus(status);
      return;
    }
    window.location.hash = buildHashUrl("/problems", { local_status: status });
  }

  return (
    <Card>
      <CardHeader
        title={t("overview.funnelTitle")}
        actions={
          total > 0 ? (
            <span className="font-mono-tabular text-[12px] text-[var(--fg-secondary)]">
              {total.toLocaleString()}
            </span>
          ) : null
        }
      />
      <CardBody>
        {total === 0 ? (
          <p className="m-0 text-[13px] text-[var(--fg-secondary)]">{t("overview.funnelEmpty")}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <div
              className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              role="group"
              aria-label={t("overview.funnelTitle")}
            >
              {segments.map((seg) => {
                const pct = total > 0 ? (seg.count / total) * 100 : 0;
                const formatted = formatEnum(seg.status);
                const pctLabel = pct < 1 ? "<1%" : `${Math.round(pct)}%`;
                return (
                  <button
                    key={seg.status}
                    type="button"
                    aria-label={`${seg.status} (${seg.count})`}
                    title={`${formatted.label} (${seg.status}): ${seg.count} (${pctLabel})`}
                    onClick={() => handleSelect(seg.status)}
                    style={{
                      width: `${Math.max(pct, 1.5)}%`,
                      backgroundColor: segmentColor(seg.status),
                    }}
                    className="h-full border-r border-[var(--bg-surface)]/70 last:border-r-0 transition-opacity hover:opacity-80 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              {segments.map((seg) => {
                const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
                const formatted = formatEnum(seg.status);
                const href = buildHashUrl("/problems", { local_status: seg.status });
                return (
                  <a
                    key={seg.status}
                    href={href}
                    onClick={(e) => {
                      if (onSelectStatus) {
                        e.preventDefault();
                        onSelectStatus(seg.status);
                      }
                    }}
                    title={`${seg.status} (${seg.count})`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2 py-1 text-[12px] leading-4 text-[var(--fg-primary)] no-underline transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: segmentColor(seg.status) }}
                    />
                    <span>{formatted.label}</span>
                    <span className="font-mono-tabular font-semibold">{seg.count}</span>
                    <span className="font-mono-tabular text-[var(--fg-muted)]">{pct}%</span>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
