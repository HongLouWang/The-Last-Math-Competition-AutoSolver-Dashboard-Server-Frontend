import { ExternalLink, RefreshCw, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useResource } from "../../api/useResource";
import { useDebouncedValue, useHashRoute } from "../../app/router";
import { Pager } from "../../components/Pager";
import { PrDetailSheet } from "../../components/domain/PrDetailSheet";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { CopyButton } from "../../components/ui/CopyButton";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/I18nContext";
import type { Paged, SubmissionSummary } from "../../types";

const LIMIT = 50;
const PR_STATES = ["", "open", "merged", "closed", "superseded"] as const;

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").slice(0, 16) + "Z";
}

function summarizeTimestamps(pr: SubmissionSummary): { label: string; value: string } {
  if (pr.merged_at) return { label: "M", value: formatTimestamp(pr.merged_at) };
  if (pr.closed_at) return { label: "C", value: formatTimestamp(pr.closed_at) };
  return { label: "Cr", value: formatTimestamp(pr.created_at) };
}

export function PullRequestsPage() {
  const { t } = useI18n();
  const { searchParams, setQueryParams } = useHashRoute();

  const stateFilter = searchParams.get("state") || "";
  const urlProblemId = searchParams.get("problem_id") || "";
  const rawOffset = Number(searchParams.get("offset") || "0");
  const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : 0;
  const rawInspect = searchParams.get("inspect");
  const inspectId = rawInspect && /^\d+$/.test(rawInspect) ? Number(rawInspect) : null;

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
    return `prs?${p.toString()}`;
  }, [stateFilter, urlProblemId, offset]);

  const { data, error, initialLoading, isRefreshing, reload } = useResource<Paged<SubmissionSummary>>(path);
  const [lastData, setLastData] = useState<Paged<SubmissionSummary> | null>(null);

  useEffect(() => {
    if (data) setLastData(data);
  }, [data]);

  const displayData = data ?? lastData;
  const showSkeleton = initialLoading && !displayData;
  const isPageTransition = initialLoading && Boolean(displayData);
  const busyRefreshing = isRefreshing || isPageTransition;
  const displayedOffset = data ? offset : (displayData?.offset ?? offset);

  function setStateFilter(nextState: string) {
    setQueryParams({ state: nextState || null, offset: null });
  }

  function openInspect(id: number) {
    setQueryParams({ inspect: id });
  }

  function closeInspect() {
    setQueryParams({ inspect: null });
  }

  const columns = useMemo<TableColumn<SubmissionSummary>[]>(
    () => [
      {
        key: "pr",
        header: t("prs.colPr"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (pr) =>
          pr.pr_url ? (
            <a
              href={pr.pr_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--accent-info)] hover:underline no-underline"
            >
              <span>#{pr.pr_number}</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </a>
          ) : (
            <span className="text-[var(--fg-secondary)]">
              {pr.pr_number != null ? `#${pr.pr_number}` : `sub-${pr.id}`}
            </span>
          ),
      },
      {
        key: "problem",
        header: t("prs.colProblem"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (pr) =>
          pr.problem_id ? (
            <a href={`#/problems/${pr.problem_id}`} className="text-[var(--accent-info)] hover:underline no-underline">
              {pr.problem_id}
            </a>
          ) : (
            <span className="text-[var(--fg-muted)]">-</span>
          ),
      },
      {
        key: "attempt",
        header: t("prs.colAttempt"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (pr) => <span>#{pr.attempt_no}</span>,
      },
      {
        key: "state",
        header: t("prs.colState"),
        render: (pr) => <StatusBadge value={pr.pr_state} />,
      },
      {
        key: "branch",
        header: t("prs.colBranch"),
        render: (pr) => (
          <div className="flex items-center gap-1.5 max-w-[220px]">
            <code className="truncate text-[12px] font-mono-tabular text-[var(--fg-secondary)]" title={pr.branch}>
              {pr.branch}
            </code>
            <CopyButton value={pr.branch} />
          </div>
        ),
      },
      {
        key: "comments",
        header: t("prs.colComments"),
        align: "right",
        className: "font-mono-tabular whitespace-nowrap",
        render: (pr) => <span>{pr.comments_count ?? 0}</span>,
      },
      {
        key: "rejection",
        header: t("prs.colRejection"),
        render: (pr) =>
          pr.rejection ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge value={pr.rejection.status} />
              {pr.rejection.category ? (
                <span className="text-[12px] font-mono-tabular text-[var(--fg-secondary)]">
                  {pr.rejection.category}
                </span>
              ) : null}
            </div>
          ) : (
            <span className="text-[var(--fg-muted)]">-</span>
          ),
      },
      {
        key: "timestamps",
        header: t("prs.colTimestamps"),
        className: "font-mono-tabular whitespace-nowrap text-[12px] text-[var(--fg-secondary)]",
        render: (pr) => {
          const ts = summarizeTimestamps(pr);
          return (
            <span
              title={[
                pr.created_at ? `Created: ${pr.created_at}` : null,
                pr.merged_at ? `Merged: ${pr.merged_at}` : null,
                pr.closed_at ? `Closed: ${pr.closed_at}` : null,
              ]
                .filter(Boolean)
                .join("\n")}
            >
              {ts.value}
            </span>
          );
        },
      },
      {
        key: "actions",
        header: "",
        align: "right",
        render: (pr) => (
          <Button variant="secondary" size="sm" onClick={() => openInspect(pr.id)}>
            {t("common.details")}
          </Button>
        ),
      },
    ],
    [t]
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">{t("prs.title")}</h1>
        <Button variant="secondary" size="sm" onClick={reload} disabled={busyRefreshing}>
          <RefreshCw className={`h-3.5 w-3.5 ${busyRefreshing ? "animate-spin" : ""}`} />
          {t("telemetry.refresh")}
        </Button>
      </div>

      {/* Quick status filter pills + select */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group">
          {PR_STATES.map((st) => {
            const active = stateFilter === st;
            return (
              <button
                key={st || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setStateFilter(st)}
                className={[
                  "h-7 rounded-md border px-2.5 text-[12px] leading-4 font-medium transition-colors cursor-pointer",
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
              aria-label={t("prs.filterProblemId")}
              placeholder={t("prs.filterProblemId")}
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
            aria-label={t("prs.filterState")}
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] leading-[18px] text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
          >
            <option value="">{t("common.all")}</option>
            <option value="open">open</option>
            <option value="merged">merged</option>
            <option value="closed">closed</option>
            <option value="superseded">superseded</option>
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
            rowKey={(pr) => pr.id}
            columns={columns}
            emptyMessage={t("prs.empty")}
            renderMobileCard={(pr) => {
              const ts = summarizeTimestamps(pr);
              return (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono-tabular">
                      {pr.pr_url ? (
                        <a
                          href={pr.pr_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--accent-info)] no-underline"
                        >
                          #{pr.pr_number}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-[13px] font-semibold text-[var(--fg-primary)]">
                          {pr.pr_number != null ? `#${pr.pr_number}` : `sub-${pr.id}`}
                        </span>
                      )}
                      <span className="text-[12px] text-[var(--fg-secondary)]">#{pr.attempt_no}</span>
                    </div>
                    <StatusBadge value={pr.pr_state} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    {pr.problem_id ? (
                      <a
                        href={`#/problems/${pr.problem_id}`}
                        className="font-mono-tabular text-[var(--accent-info)] no-underline"
                      >
                        {pr.problem_id}
                      </a>
                    ) : (
                      <span className="text-[var(--fg-muted)]">-</span>
                    )}
                    <span className="font-mono-tabular text-[var(--fg-muted)]">{ts.value}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 px-2 py-1">
                    <code className="truncate text-[11px] font-mono-tabular text-[var(--fg-secondary)]">
                      {pr.branch}
                    </code>
                    <CopyButton value={pr.branch} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                      <span className="font-mono-tabular text-[var(--fg-secondary)]">
                        {t("prs.colComments")}: {pr.comments_count ?? 0}
                      </span>
                      {pr.rejection ? (
                        <>
                          <StatusBadge value={pr.rejection.status} />
                          {pr.rejection.category ? (
                            <span className="font-mono-tabular text-[var(--fg-secondary)]">
                              {pr.rejection.category}
                            </span>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => openInspect(pr.id)}>
                      {t("common.details")}
                    </Button>
                  </div>
                </div>
              );
            }}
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

      <PrDetailSheet
        submissionId={inspectId}
        onSelectSubmission={(id) => openInspect(id)}
        onClose={closeInspect}
        onMutated={reload}
      />
    </section>
  );
}
