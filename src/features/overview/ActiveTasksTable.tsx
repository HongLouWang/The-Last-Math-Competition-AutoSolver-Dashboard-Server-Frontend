import { useMemo } from "react";
import { buildHashUrl } from "../../app/router";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Card, CardHeader } from "../../components/ui/Card";
import { CopyButton } from "../../components/ui/CopyButton";
import { useI18n } from "../../i18n/I18nContext";
import type { RunningTaskSummary } from "../../types";

export interface ActiveTasksTableProps {
  running: RunningTaskSummary[];
}

function taskPriority(task: RunningTaskSummary): number {
  if (task.state === "READY_TO_SUBMIT") return 0;
  if (!task.alive || Boolean(task.pause_reason)) return 1;
  return 2;
}

export function ActiveTasksTable({ running }: ActiveTasksTableProps) {
  const { t } = useI18n();

  const sorted = useMemo(() => {
    return running
      .map((item, idx) => ({ item, idx }))
      .sort((a, b) => {
        const diff = taskPriority(a.item) - taskPriority(b.item);
        return diff !== 0 ? diff : a.idx - b.idx;
      })
      .map((entry) => entry.item);
  }, [running]);

  const columns: TableColumn<RunningTaskSummary>[] = [
    {
      key: "task",
      header: t("overview.colTask"),
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <a
            href={buildHashUrl(`/tasks/${row.id}`)}
            className="font-mono-tabular font-medium text-[var(--accent-info)] hover:underline"
          >
            {row.id.slice(0, 8)}
          </a>
          <CopyButton value={row.id} />
        </div>
      ),
    },
    {
      key: "problem",
      header: t("overview.colProblem"),
      render: (row) => (
        <a
          href={buildHashUrl(`/problems/${row.problem_id}`)}
          className="font-mono-tabular text-[var(--fg-primary)] hover:text-[var(--accent-info)] hover:underline"
        >
          {row.problem_id}
        </a>
      ),
    },
    {
      key: "state",
      header: t("overview.colState"),
      render: (row) => <StatusBadge value={row.state} />,
    },
    {
      key: "round",
      header: t("overview.colRound"),
      align: "right",
      render: (row) => <span className="font-mono-tabular text-[var(--fg-secondary)]">#{row.round}</span>,
    },
    {
      key: "alive",
      header: t("overview.colAlive"),
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[12px]">
          <span
            className={
              row.alive
                ? "h-2 w-2 rounded-full bg-[var(--accent-primary)] animate-pulse"
                : "h-2 w-2 rounded-full bg-[var(--status-err-fg)]"
            }
          />
          <span className={row.alive ? "text-[var(--status-ok-fg)]" : "text-[var(--status-err-fg)]"}>
            {row.alive ? t("common.yes") : t("common.no")}
          </span>
        </span>
      ),
    },
    {
      key: "pause_reason",
      header: t("overview.colPauseReason"),
      render: (row) => (
        <span className="font-mono-tabular text-[12px] text-[var(--fg-secondary)]">
          {row.pause_reason || "-"}
        </span>
      ),
    },
    {
      key: "action",
      header: t("overview.colAction"),
      align: "right",
      render: (row) =>
        row.state === "READY_TO_SUBMIT" ? (
          <a
            href={buildHashUrl(`/tasks/${row.id}`)}
            className="inline-flex items-center rounded-md border border-[var(--status-ready-fg)]/40 bg-[var(--status-ready-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--status-ready-fg)] no-underline transition-opacity hover:opacity-90 whitespace-nowrap"
          >
            {t("overview.reviewAndApprove")}
          </a>
        ) : (
          <a
            href={buildHashUrl(`/tasks/${row.id}`)}
            className="text-[12px] font-medium text-[var(--accent-info)] hover:underline whitespace-nowrap"
          >
            {t("common.details")}
          </a>
        ),
    },
  ];

  function getRowClassName(row: RunningTaskSummary): string {
    if (row.state === "READY_TO_SUBMIT") {
      return "bg-[var(--status-ready-bg)]/35 border-l-2 border-l-[var(--accent-primary)]";
    }
    if (!row.alive || Boolean(row.pause_reason)) {
      return "bg-[var(--status-warn-bg)]/20";
    }
    return "";
  }

  return (
    <Card>
      <CardHeader
        title={t("overview.activeTasksTitle")}
        actions={
          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono-tabular text-[12px] text-[var(--fg-secondary)]">
            {running.length}
          </span>
        }
      />
      <div className="p-0 md:p-0">
        <ResponsiveTable
          rows={sorted}
          rowKey={(row) => row.id}
          columns={columns}
          emptyMessage={t("overview.activeTasksEmpty")}
          rowClassName={getRowClassName}
          renderMobileCard={(row) => (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <a
                    href={buildHashUrl(`/tasks/${row.id}`)}
                    className="font-mono-tabular text-[13px] font-semibold text-[var(--accent-info)] hover:underline"
                  >
                    {row.id.slice(0, 8)}
                  </a>
                  <CopyButton value={row.id} />
                </div>
                <StatusBadge value={row.state} />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--fg-secondary)]">
                <span>
                  {t("overview.colProblem")}:{" "}
                  <a
                    href={buildHashUrl(`/problems/${row.problem_id}`)}
                    className="font-mono-tabular text-[var(--fg-primary)] hover:underline"
                  >
                    {row.problem_id}
                  </a>
                </span>
                <span className="font-mono-tabular">
                  {t("overview.colRound")}: #{row.round}
                </span>
                <span className="inline-flex items-center gap-1 font-mono-tabular">
                  <span
                    className={
                      row.alive
                        ? "h-2 w-2 rounded-full bg-[var(--accent-primary)] animate-pulse"
                        : "h-2 w-2 rounded-full bg-[var(--status-err-fg)]"
                    }
                  />
                  {row.alive ? t("common.yes") : t("common.no")}
                </span>
              </div>

              {row.pause_reason ? (
                <div className="font-mono-tabular text-[12px] text-[var(--status-warn-fg)]">
                  {t("overview.colPauseReason")}: {row.pause_reason}
                </div>
              ) : null}

              <div className="flex justify-end pt-1">
                {row.state === "READY_TO_SUBMIT" ? (
                  <a
                    href={buildHashUrl(`/tasks/${row.id}`)}
                    className="inline-flex items-center rounded-md border border-[var(--status-ready-fg)]/40 bg-[var(--status-ready-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--status-ready-fg)] no-underline"
                  >
                    {t("overview.reviewAndApprove")}
                  </a>
                ) : (
                  <a
                    href={buildHashUrl(`/tasks/${row.id}`)}
                    className="text-[12px] font-medium text-[var(--accent-info)] hover:underline"
                  >
                    {t("common.details")}
                  </a>
                )}
              </div>
            </div>
          )}
        />
      </div>
    </Card>
  );
}
