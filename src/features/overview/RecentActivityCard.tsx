import { useEffect, useMemo } from "react";
import { useResource } from "../../api/useResource";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/I18nContext";
import type { EventsListPayload } from "../../types";
import { classifyEventCategory, eventCategoryTone, formatEventTs } from "../activity/ActivityPage";

export function RecentActivityCard() {
  const { t } = useI18n();
  const eventsRes = useResource<EventsListPayload>("events?after_id=0&limit=50", { pollMs: 15_000 });

  useEffect(() => {
    const onRefresh = () => eventsRes.reload();
    window.addEventListener("tlmc:refresh", onRefresh);
    return () => window.removeEventListener("tlmc:refresh", onRefresh);
  }, [eventsRes]);

  const latest = useMemo(() => {
    const raw = Array.isArray(eventsRes.data?.items) ? eventsRes.data.items : [];
    return [...raw].sort((a, b) => b.id - a.id).slice(0, 8);
  }, [eventsRes.data]);

  return (
    <Card>
      <CardHeader
        title={t("overview.recentActivityTitle")}
        actions={
          <a
            href="#/activity"
            className="text-[12px] font-medium text-[var(--accent-info)] hover:underline no-underline"
          >
            {t("overview.recentActivityViewAll")}
          </a>
        }
      />
      {eventsRes.initialLoading ? (
        <CardBody className="flex flex-col gap-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </CardBody>
      ) : eventsRes.error && latest.length === 0 ? (
        <CardBody className="flex flex-wrap items-center justify-between gap-2">
          <span role="alert" className="text-[13px] text-[var(--status-err-fg)]">
            {t("common.errorTitle")}: {eventsRes.error.detail || eventsRes.error.code}
          </span>
          <Button size="sm" onClick={eventsRes.reload}>
            {t("common.retry")}
          </Button>
        </CardBody>
      ) : latest.length === 0 ? (
        <CardBody>
          <p className="m-0 text-[13px] text-[var(--fg-secondary)]">{t("overview.recentActivityEmpty")}</p>
        </CardBody>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)]">
          {latest.map((ev) => {
            const cat = classifyEventCategory(ev.type);
            return (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[12px] hover:bg-[var(--bg-elevated)]/40"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)]">#{ev.id}</span>
                  <span className="font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
                    {formatEventTs(ev.ts)}
                  </span>
                  <span
                    className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] leading-4 font-mono-tabular font-semibold ${eventCategoryTone(cat)}`}
                  >
                    {ev.type}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono-tabular text-[12px] shrink-0">
                  {ev.problem_id ? (
                    <a
                      href={`#/problems/${ev.problem_id}`}
                      className="text-[var(--accent-info)] hover:underline no-underline"
                    >
                      {ev.problem_id}
                    </a>
                  ) : null}
                  {ev.task_id ? (
                    <a
                      href={`#/tasks/${ev.task_id}`}
                      className="text-[var(--accent-info)] hover:underline no-underline"
                    >
                      {ev.task_id.slice(0, 8)}
                    </a>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
