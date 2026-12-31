import { RefreshCw, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useResource } from "../../api/useResource";
import { useDebouncedValue, useHashRoute } from "../../app/router";
import { Pager } from "../../components/Pager";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { CopyButton } from "../../components/ui/CopyButton";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/I18nContext";
import type { Paged, TaskListItem } from "../../types";

const LIMIT = 50;

const QUICK_STATES = ["", "READY_TO_SUBMIT", "PROVING", "REVIEWING", "PAUSED_QUOTA", "CRASHED"] as const;

const ALL_STATES = [
  "QUEUED",
  "PROVING",
  "CHECKING",
  "REVIEWING",
  "READY_TO_SUBMIT",
  "SUBMITTED",
  "PAUSED_QUOTA",
  "PAUSED_MANUAL",
  "CRASHED",
  "UNPROVABLE",
  "FAILED_BUDGET",
  "FAILED_CRASH",
  "ABORTED",
] as const;

function formatShortTimestamp(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").slice(0, 16) + "Z";
}

function formatElapsed(createdAt: string | null, finishedAt: string | null): string {
  if (!createdAt) return "-";
  const start = new Date(createdAt).getTime();
  if (Number.isNaN(start)) return "-";
  const end = finishedAt ? new Date(finishedAt).getTime() : Date.now();
  if (Number.isNaN(end) || end < start) return "-";
  const sec = Math.floor((end - start) / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  const remMin = min % 60;
  if (hr < 24) return remMin > 0 ? `${hr}h ${remMin}m` : `${hr}h`;
  const days = Math.floor(hr / 24);
  return `${days}d ${hr % 24}h`;
}

function formatProver(provider: string | null, model: string | null): string {
  if (provider && model) return `${provider} / ${model}`;
  return model || provider || "-";
}

export function TasksPage() {
  const { t } = useI18n();
  const { searchParams, setQueryParams } = useHashRoute();

  const stateFilter = searchParams.get("state") || "";
  const urlProblemId = searchParams.get("problem_id") || "";
  const rawOffset = Number(searchParams.get("offset") || "0");
  const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : 0;

  const [problemIdInput, setProblemIdInput] = useState(urlProblemId);
  const debouncedProblemId = useDebouncedValue(problemIdInput, 300);

  useEffect(() => {
    setProblemIdInput(urlProblemId);
  }, [urlProblemId]);

  useEffect(() => {
    const trimmed = debouncedProblemId.trim();
    if (trimmed !== urlProblemId) {
      setQueryParams({ problem_id: trimmed || null, offset: null }, true);
    }
  }, [debouncedProblemId, urlProblemId, setQueryParams]);

  const path = useMemo(() => {
    const p = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
    if (stateFilter) p.set("state", stateFilter);
    if (urlProblemId) p.set("problem_id", urlProblemId);
    return `tasks?${p.toString()}`;
  }, [stateFilter, urlProblemId, offset]);

  const { data, error, initialLoading, isRefreshing, reload } = useResource<Paged<TaskListItem>>(path, {
    pollMs: 15_000,
  });
  const [lastData, setLastData] = useState<Paged<TaskListItem> | null>(null);

  useEffect(() => {
    if (data) setLastData(data);
  }, [data]);

  useEffect(() => {
    const onGlobalRefresh = () => reload();
    window.addEventListener("tlmc:refresh", onGlobalRefresh);
    return () => window.removeEventListener("tlmc:refresh", onGlobalRefresh);
  }, [reload]);

  const displayData = data ?? lastData;
  const showSkeleton = initialLoading && !displayData;
  const isPageTransition = initialLoading && Boolean(displayData);
  const busyRefreshing = isRefreshing || isPageTransition;
  const displayedOffset = data ? offset : (displayData?.offset ?? offset);

  function setStateFilter(nextState: string) {
    setQueryParams({ state: nextState || null, offset: null });
  }

  const columns = useMemo<TableColumn<TaskListItem>[]>(
    () => [
      {
        key: "task",
        header: t("tasks.colTask"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (task) => (
          <div className="flex items-center gap-1.5">
            <a href={`#/tasks/${task.id}`} className="text-[var(--accent-info)] hover:underline no-underline">
              {task.id.slice(0, 8)}
            </a>
            <CopyButton value={task.id} />
          </div>
        ),
      },
      {
        key: "problem",
        header: t("tasks.colProblem"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (task) => (
          <a href={`#/problems/${task.problem_id}`} className="text-[var(--accent-info)] hover:underline no-underline">
            {task.problem_id}
          </a>
        ),
      },
      {
        key: "state",
        header: t("tasks.colState"),
        render: (task) => <StatusBadge value={task.state} />,
      },
      {
        key: "round",
        header: t("tasks.colRound"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (task) => <span>#{task.round}</span>,
      },
      {
        key: "prover",
        header: t("tasks.colProver"),
        className: "font-mono-tabular text-[12px] text-[var(--fg-secondary)] max-w-[220px] truncate",
        render: (task) => {
          const text = formatProver(
            task.last_prover_provider_id ?? task.prover_provider ?? null,
            task.last_prover_model ?? task.prover_model ?? null
          );
          return <span title={text}>{text}</span>;
        },
      },
      {
        key: "rework",
        header: t("tasks.colRework"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (task) =>
          task.rework_of_submission_id != null ? (
            <span className="inline-flex items-center rounded border border-[var(--status-warn-fg)]/30 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] leading-4 text-[var(--status-warn-fg)]">
              of #{task.rework_of_submission_id}
            </span>
          ) : (
            <span className="text-[var(--fg-muted)]">-</span>
          ),
      },
      {
        key: "crashes",
        header: t("tasks.colCrashes"),
        align: "right",
        className: "font-mono-tabular whitespace-nowrap",
        render: (task) =>
          task.crash_count > 0 ? (
            <span className="inline-flex items-center rounded border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-1.5 py-0.5 text-[11px] leading-4 font-semibold text-[var(--status-err-fg)]">
              {task.crash_count}
            </span>
          ) : (
            <span className="text-[var(--fg-muted)]">0</span>
          ),
      },
      {
        key: "alive",
        header: t("tasks.colAlive"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (task) => (
          <span className="inline-flex items-center gap-1.5 text-[12px]">
            <span
              aria-hidden="true"
              className={[
                "h-2 w-2 rounded-full",
                task.alive ? "bg-[var(--status-ok-fg)] animate-pulse" : "bg-[var(--fg-muted)]/60",
              ].join(" ")}
            />
            <span className={task.alive ? "text-[var(--status-ok-fg)]" : "text-[var(--fg-muted)]"}>
              {task.alive ? t("common.yes").toLowerCase() : t("common.no").toLowerCase()}
            </span>
          </span>
        ),
      },
      {
        key: "createdDuration",
        header: t("tasks.colCreatedDuration"),
        className: "font-mono-tabular whitespace-nowrap text-[12px] text-[var(--fg-secondary)]",
        render: (task) => (
          <span
            title={[
              task.created_at ? `Created: ${task.created_at}` : null,
              task.finished_at ? `Finished: ${task.finished_at}` : null,
            ]
              .filter(Boolean)
              .join("\n")}
          >
            {formatShortTimestamp(task.created_at)}{" "}
            <span className="text-[var(--fg-muted)]">({formatElapsed(task.created_at, task.finished_at)})</span>
          </span>
        ),
      },
    ],
    [t]
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">{t("tasks.title")}</h1>
        <Button variant="secondary" size="sm" onClick={reload} disabled={busyRefreshing}>
          <RefreshCw className={`h-3.5 w-3.5 ${busyRefreshing ? "animate-spin" : ""}`} />
          {t("telemetry.refresh")}
        </Button>
      </div>

      {/* Quick filter pills + 13-state select */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group">
          {QUICK_STATES.map((st) => {
            const active = stateFilter === st;
            return (
              <button
                key={st || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setStateFilter(st)}
                className={[
                  "h-7 rounded-md border px-2.5 text-[12px] leading-4 font-medium font-mono-tabular transition-colors cursor-pointer",
                  active
                    ? "border-[var(--accent-info)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]",
                ].join(" ")}
              >
                {st === "" ? t("common.all") : st}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-44">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-muted)]" />
            <input
              type="search"
              aria-label={t("tasks.filterProblemId")}
              placeholder={t("tasks.filterProblemId")}
              value={problemIdInput}
              onChange={(e) => setProblemIdInput(e.target.value)}
              className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-7 font-mono-tabular text-[13px] leading-[18px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
            />
            {problemIdInput ? (
              <button
                type="button"
                aria-label={t("common.clear")}
                onClick={() => {
                  setProblemIdInput("");
                  setQueryParams({ problem_id: null, offset: null }, true);
                }}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--fg-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <select
            aria-label={t("tasks.filterState")}
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] leading-[18px] font-mono-tabular text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
          >
            <option value="">{t("common.all")}</option>
            {ALL_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
        >
          <span>{error.detail || error.code}</span>
          <Button variant="secondary" size="sm" onClick={reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : null}

      {showSkeleton ? (
        <Card className="p-4 flex flex-col gap-2.5">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      ) : displayData ? (
        <Card className="overflow-hidden">
          <div className={isPageTransition ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <ResponsiveTable
            rows={displayData.items}
            rowKey={(task) => task.id}
            columns={columns}
            emptyMessage={t("tasks.empty")}
            rowClassName={(task) =>
              task.state === "READY_TO_SUBMIT" ? "bg-[var(--status-ready-bg)]/20" : ""
            }
            renderMobileCard={(task) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono-tabular">
                    <a
                      href={`#/tasks/${task.id}`}
                      className="text-[13px] font-semibold text-[var(--accent-info)] no-underline"
                    >
                      {task.id.slice(0, 8)}
                    </a>
                    <CopyButton value={task.id} />
                  </div>
                  <StatusBadge value={task.state} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono-tabular">
                  <a
                    href={`#/problems/${task.problem_id}`}
                    className="text-[var(--accent-info)] no-underline"
                  >
                    {task.problem_id}
                  </a>
                  <span className="text-[var(--fg-secondary)]">
                    {t("tasks.colRound")} #{task.round}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono-tabular text-[var(--fg-secondary)]">
                  <span className="truncate">
                    {formatProver(
                      task.last_prover_provider_id ?? task.prover_provider ?? null,
                      task.last_prover_model ?? task.prover_model ?? null
                    )}
                  </span>
                  <span>{formatElapsed(task.created_at, task.finished_at)}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px] font-mono-tabular">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {task.rework_of_submission_id != null ? (
                      <span className="rounded border border-[var(--status-warn-fg)]/30 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] text-[var(--status-warn-fg)]">
                        of #{task.rework_of_submission_id}
                      </span>
                    ) : null}
                    {task.crash_count > 0 ? (
                      <span className="rounded border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--status-err-fg)]">
                        {t("tasks.colCrashes")}: {task.crash_count}
                      </span>
                    ) : null}
                  </div>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={[
                        "h-2 w-2 rounded-full",
                        task.alive ? "bg-[var(--status-ok-fg)] animate-pulse" : "bg-[var(--fg-muted)]/60",
                      ].join(" ")}
                    />
                    <span className={task.alive ? "text-[var(--status-ok-fg)]" : "text-[var(--fg-muted)]"}>
                      {t("tasks.colAlive")}: {task.alive ? t("common.yes").toLowerCase() : t("common.no").toLowerCase()}
                    </span>
                  </span>
                </div>
              </div>
            )}
          />
          </div>
          <div className="border-t border-[var(--border-subtle)] px-4 pb-3">
            <Pager
              offset={displayedOffset}
              limit={LIMIT}
              total={displayData.total}
              disabled={isPageTransition}
              onChange={(nextOffset) => {
                setQueryParams({ offset: nextOffset });
                if (typeof window !== "undefined" && typeof window.scrollTo === "function" && !navigator.userAgent.includes("jsdom")) {
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
            />
          </div>
        </Card>
      ) : null}
    </section>
  );
}
