import { useEffect } from "react";
import { useResource } from "../../api/useResource";
import { useTelemetry } from "../../app/TelemetryContext";
import { Button } from "../../components/ui/Button";
import { Card, CardBody } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/I18nContext";
import type { QuotaPayload } from "../../types";
import { ActiveTasksTable } from "./ActiveTasksTable";
import { LifecycleFunnelBar } from "./LifecycleFunnelBar";
import { QuotaPanel } from "./QuotaPanel";
import { RecentActivityCard } from "./RecentActivityCard";

export function OverviewPage() {
  const { t } = useI18n();
  const { status } = useTelemetry();
  const quota = useResource<QuotaPayload>("quota", { pollMs: 30_000 });

  useEffect(() => {
    const onRefresh = () => quota.reload();
    window.addEventListener("tlmc:refresh", onRefresh);
    return () => window.removeEventListener("tlmc:refresh", onRefresh);
  }, [quota]);

  const data = status.data;
  const totalSynced = data ? Object.values(data.problems).reduce((acc, n) => acc + n, 0) : 0;
  const activeCount = data ? data.running.length : 0;
  const readyCount = data ? (data.tasks.READY_TO_SUBMIT ?? 0) : 0;
  const mergedCount = data ? (data.problems.merged ?? 0) : 0;
  const submittedCount = data ? (data.problems.submitted ?? 0) : 0;

  return (
    <div className="flex flex-col gap-4">
      {status.error && !data ? (
        <Card>
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <p role="alert" className="m-0 text-[13px] text-[var(--status-err-fg)]">
              {t("common.errorTitle")}: {status.error.detail || status.error.code}
            </p>
            <Button size="sm" onClick={status.reload}>
              {t("common.retry")}
            </Button>
          </CardBody>
        </Card>
      ) : null}

      {/* Tier 1: KPI Strip & Interactive Lifecycle Funnel */}
      {status.initialLoading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card>
              <CardBody className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("overview.kpiSynced")}
                </span>
                <span className="font-mono-tabular text-[24px] leading-[30px] font-semibold text-[var(--fg-primary)]">
                  {totalSynced.toLocaleString()}
                </span>
              </CardBody>
            </Card>

            <Card>
              <CardBody className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("overview.kpiActiveTasks")}
                </span>
                <span className="font-mono-tabular text-[24px] leading-[30px] font-semibold text-[var(--fg-primary)]">
                  {activeCount}
                </span>
              </CardBody>
            </Card>

            <Card
              className={
                readyCount > 0
                  ? "border-[var(--status-ready-fg)]/45 bg-[var(--status-ready-bg)]/30"
                  : ""
              }
            >
              <CardBody className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("overview.kpiReadyApprove")}
                </span>
                <span
                  className={[
                    "font-mono-tabular text-[24px] leading-[30px] font-semibold",
                    readyCount > 0 ? "text-[var(--status-ready-fg)]" : "text-[var(--fg-primary)]",
                  ].join(" ")}
                >
                  {readyCount}
                </span>
              </CardBody>
            </Card>

            <Card>
              <CardBody className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("overview.kpiMergedSubmitted")}
                </span>
                <div className="flex items-baseline gap-1.5 font-mono-tabular">
                  <span className="text-[24px] leading-[30px] font-semibold text-[var(--status-ok-fg)]">
                    {mergedCount}
                  </span>
                  <span className="text-[14px] text-[var(--fg-muted)]">/</span>
                  <span className="text-[16px] font-medium text-[var(--fg-secondary)]">
                    {submittedCount}
                  </span>
                </div>
              </CardBody>
            </Card>
          </div>

          <LifecycleFunnelBar problems={data.problems} />

          {/* Tier 2: Active & Unfinished Tasks */}
          <ActiveTasksTable running={data.running} />
        </>
      ) : null}

      {/* Tier 3: Adaptive Quota & Account Pool */}
      <QuotaPanel
        quota={quota.data}
        initialLoading={quota.initialLoading}
        error={quota.error}
        onRetry={quota.reload}
      />

      {/* Tier 4: Recent Activity */}
      <RecentActivityCard />
    </div>
  );
}
