import { ApiError } from "../../api/client";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/I18nContext";
import type { QuotaAccountItem, QuotaPayload, QuotaReading } from "../../types";

export interface QuotaPanelProps {
  quota: QuotaPayload | null;
  initialLoading: boolean;
  error: ApiError | null;
  onRetry?: () => void;
}

const ROLE_ORDER = ["triage", "prover", "reviewer", "rework"] as const;
const SLOT_ORDER = ["triage", "prover", "reviewer", "rework"] as const;

function toRemainingPercent(value: number): number {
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

function formatCompactTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

function barColorForRemaining(pct: number): string {
  if (pct <= 15) return "var(--status-err-fg)";
  if (pct <= 40) return "var(--status-warn-fg)";
  return "var(--accent-primary)";
}

function barColorForUsage(pct: number): string {
  if (pct >= 90) return "var(--status-err-fg)";
  if (pct >= 70) return "var(--status-warn-fg)";
  return "var(--accent-info)";
}

function ReadingMeters({ readings }: { readings: QuotaReading[] }) {
  const { t } = useI18n();
  if (!readings.length) {
    return <span className="text-[12px] text-[var(--fg-muted)]">-</span>;
  }
  return (
    <div className="flex flex-col gap-2">
      {readings.map((r, idx) => {
        const pct = toRemainingPercent(r.remaining);
        const countdown = formatResetCountdown(r.reset_at);
        return (
          <div key={`${r.window}-${idx}`} className="flex flex-col gap-1 min-w-[130px]">
            <div className="flex items-center justify-between gap-2 text-[11px] leading-4">
              <span className="font-mono-tabular text-[var(--fg-secondary)]">{r.window}</span>
              <span className="font-mono-tabular font-semibold text-[var(--fg-primary)]">{pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${pct}%`, backgroundColor: barColorForRemaining(pct) }}
              />
            </div>
            {countdown ? (
              <span
                title={r.reset_at ?? undefined}
                className="font-mono-tabular text-[11px] leading-3 text-[var(--fg-muted)]"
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

function UsageBar({ used, limit }: { used?: number; limit?: number | null }) {
  if (used === undefined && (limit === undefined || limit === null)) {
    return <span className="font-mono-tabular text-[12px] text-[var(--fg-muted)]">-</span>;
  }
  const safeUsed = used ?? 0;
  if (!limit || limit <= 0) {
    return (
      <span title={safeUsed.toLocaleString()} className="font-mono-tabular text-[12px] text-[var(--fg-secondary)]">
        {formatCompactTokens(safeUsed)}
      </span>
    );
  }
  const pct = Math.max(0, Math.min(100, Math.round((safeUsed / limit) * 100)));
  return (
    <div
      className="flex flex-col gap-1 min-w-[100px]"
      title={`${safeUsed.toLocaleString()} / ${limit.toLocaleString()}`}
    >
      <span className="font-mono-tabular text-[12px] text-[var(--fg-primary)]">
        {formatCompactTokens(safeUsed)} / {formatCompactTokens(limit)}
      </span>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
        <div
          className="h-full rounded-full"
          style={{ width: `${pct}%`, backgroundColor: barColorForUsage(pct) }}
        />
      </div>
    </div>
  );
}

export function QuotaPanel({ quota, initialLoading, error, onRetry }: QuotaPanelProps) {
  const { t } = useI18n();

  if (initialLoading) {
    return (
      <Card>
        <CardHeader title={t("overview.quotaTitle")} />
        <CardBody className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </CardBody>
      </Card>
    );
  }

  if (error && !quota) {
    return (
      <Card>
        <CardHeader
          title={t("overview.quotaTitle")}
          actions={
            onRetry ? (
              <Button size="sm" onClick={onRetry}>
                {t("common.retry")}
              </Button>
            ) : null
          }
        />
        <CardBody>
          <p role="alert" className="m-0 text-[13px] text-[var(--status-err-fg)]">
            {t("common.errorTitle")}: {error.detail || error.code}
          </p>
        </CardBody>
      </Card>
    );
  }

  if (!quota) {
    return (
      <Card>
        <CardHeader title={t("overview.quotaTitle")} />
        <CardBody>
          <p className="m-0 text-[13px] text-[var(--fg-secondary)]">{t("overview.quotaEmpty")}</p>
        </CardBody>
      </Card>
    );
  }

  const modeSubtitle =
    quota.mode === "managed" ? t("overview.quotaManagedMode") : t("overview.quotaSingleMode");

  if (quota.mode === "single_account") {
    const rolesMap = quota.roles ?? {};
    const orderedRoles: string[] = [];
    for (const r of ROLE_ORDER) {
      if (r in rolesMap) orderedRoles.push(r);
    }
    for (const r of Object.keys(rolesMap)) {
      if (!orderedRoles.includes(r)) orderedRoles.push(r);
    }

    return (
      <Card>
        <CardHeader title={t("overview.quotaTitle")} subtitle={modeSubtitle} />
        <CardBody>
          {orderedRoles.length === 0 ? (
            <p className="m-0 text-[13px] text-[var(--fg-secondary)]">{t("overview.quotaEmpty")}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {orderedRoles.map((role) => {
                const info = rolesMap[role];
                return (
                  <div
                    key={role}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 p-3 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[13px] font-semibold text-[var(--fg-primary)]">{role}</span>
                        <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
                          {info.provider}
                        </span>
                      </div>
                      <StatusBadge value={info.ok ? "ok" : "failed"} />
                    </div>

                    {info.reason || info.error ? (
                      <p className="m-0 text-[12px] text-[var(--status-warn-fg)]">
                        {info.reason || info.error}
                      </p>
                    ) : null}

                    {info.weekly_min !== undefined || info.five_hour_min !== undefined ? (
                      <div className="flex flex-wrap gap-3 text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                        {info.weekly_min !== undefined ? (
                          <span>
                            {t("overview.quotaWeeklyMin")}: {toRemainingPercent(info.weekly_min)}%
                          </span>
                        ) : null}
                        {info.five_hour_min !== undefined ? (
                          <span>
                            {t("overview.quotaFiveHourMin")}: {toRemainingPercent(info.five_hour_min)}%
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    <ReadingMeters readings={info.readings ?? []} />
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>
    );
  }

  // mode === "managed"
  const slotsMap = quota.slots ?? {};
  const orderedSlots: string[] = [];
  for (const s of SLOT_ORDER) {
    if (s in slotsMap) orderedSlots.push(s);
  }
  for (const s of Object.keys(slotsMap)) {
    if (!orderedSlots.includes(s)) orderedSlots.push(s);
  }

  const accounts = quota.accounts ?? [];

  const accountColumns: TableColumn<QuotaAccountItem>[] = [
    {
      key: "name",
      header: t("overview.quotaColAccount"),
      render: (acct) => <span className="font-mono-tabular font-medium">{acct.name}</span>,
    },
    {
      key: "provider",
      header: t("overview.quotaColProvider"),
      render: (acct) => (
        <span className="font-mono-tabular text-[12px] text-[var(--fg-secondary)]">{acct.provider_id}</span>
      ),
    },
    {
      key: "status",
      header: t("overview.quotaColStatus"),
      render: (acct) => <StatusBadge value={acct.status} />,
    },
    {
      key: "leases",
      header: t("overview.quotaColLeases"),
      render: (acct) => {
        const leasePct =
          acct.max_concurrent > 0
            ? Math.max(0, Math.min(100, Math.round((acct.active_leases / acct.max_concurrent) * 100)))
            : 0;
        return (
          <div className="flex flex-col gap-1 min-w-[84px]">
            <span className="font-mono-tabular text-[12px]">
              {acct.active_leases} / {acct.max_concurrent}
            </span>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <div
                className="h-full rounded-full"
                style={{ width: `${leasePct}%`, backgroundColor: barColorForUsage(leasePct) }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "day_tokens",
      header: t("overview.quotaColDayTokens"),
      render: (acct) =>
        acct.provider_kind === "metered_api" ? (
          <span className="font-mono-tabular text-[12px] text-[var(--fg-primary)]">
            ${(acct.day_cost_usd ?? 0).toFixed(4)}
            {acct.daily_budget_usd != null ? ` / $${acct.daily_budget_usd.toFixed(2)}` : " / ∞"}
          </span>
        ) : (
          <UsageBar used={acct.day_tokens} limit={acct.daily_token_limit} />
        ),
    },
    {
      key: "week_tokens",
      header: t("overview.quotaColWeekTokens"),
      render: (acct) =>
        acct.provider_kind === "metered_api" ? (
          <span className="font-mono-tabular text-[12px] text-[var(--fg-primary)]">
            ${(acct.week_cost_usd ?? 0).toFixed(4)}
            {acct.weekly_budget_usd != null ? ` / $${acct.weekly_budget_usd.toFixed(2)}` : " / ∞"}
          </span>
        ) : (
          <UsageBar used={acct.week_tokens} limit={acct.weekly_token_limit} />
        ),
    },
    {
      key: "windows",
      header: t("overview.quotaColWindows"),
      render: (acct) =>
        acct.provider_kind === "metered_api" ? (
          <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)]">
            {t("accounts.apiBillingMetered")}
          </span>
        ) : (
          <ReadingMeters readings={acct.readings ?? []} />
        ),
    },
  ];

  return (
    <Card>
      <CardHeader title={t("overview.quotaTitle")} subtitle={modeSubtitle} />
      <CardBody className="flex flex-col gap-4">
        {orderedSlots.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)] mr-1">
              {t("overview.quotaHealthySlots")}
            </span>
            {orderedSlots.map((slot) => {
              const count = slotsMap[slot] ?? 0;
              const healthy = count > 0;
              return (
                <span
                  key={slot}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[12px] font-mono-tabular",
                    healthy
                      ? "border-[var(--status-ok-fg)]/30 bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                      : "border-[var(--status-err-fg)]/30 bg-[var(--status-err-bg)] text-[var(--status-err-fg)]",
                  ].join(" ")}
                >
                  <span>{slot}</span>
                  <span className="font-semibold">{count}</span>
                </span>
              );
            })}
          </div>
        ) : null}

        <ResponsiveTable
          rows={accounts}
          rowKey={(acct) => `${acct.provider_id}:${acct.name}`}
          columns={accountColumns}
          emptyMessage={t("overview.quotaEmpty")}
          renderMobileCard={(acct) => (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-tabular text-[13px] font-semibold text-[var(--fg-primary)]">
                    {acct.name}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
                    {acct.provider_id}
                  </span>
                </div>
                <StatusBadge value={acct.status} />
              </div>

              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div>
                  <div className="text-[11px] text-[var(--fg-muted)]">{t("overview.quotaColLeases")}</div>
                  <div className="font-mono-tabular">
                    {acct.active_leases} / {acct.max_concurrent}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--fg-muted)]">{t("overview.quotaColDayTokens")}</div>
                  {acct.provider_kind === "metered_api" ? (
                    <span className="font-mono-tabular">
                      ${(acct.day_cost_usd ?? 0).toFixed(4)}
                      {acct.daily_budget_usd != null ? ` / $${acct.daily_budget_usd.toFixed(2)}` : " / ∞"}
                    </span>
                  ) : (
                    <UsageBar used={acct.day_tokens} limit={acct.daily_token_limit} />
                  )}
                </div>
              </div>

              {acct.provider_kind === "metered_api" ? null : <ReadingMeters readings={acct.readings ?? []} />}
            </div>
          )}
        />
      </CardBody>
    </Card>
  );
}
