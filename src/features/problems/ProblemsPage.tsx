import { AlertTriangle, RefreshCw, Search, X } from "lucide-react";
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
import type { Paged, ProblemListItem } from "../../types";

const LIMIT = 50;

const QUICK_STATUSES = [
  "",
  "available",
  "in_progress",
  "ready_to_submit",
  "submitted",
  "merged",
  "resubmit_exhausted",
  "unprovable",
] as const;

const ALL_LOCAL_STATUSES = [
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

function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 48) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function ProblemsPage() {
  const { t } = useI18n();
  const { searchParams, setQueryParams } = useHashRoute();

  const localStatus = searchParams.get("local_status") || "";
  const upstreamStatus = searchParams.get("upstream_status") || "";
  const rawTriaged = searchParams.get("triaged") || "";
  const triaged = rawTriaged === "true" || rawTriaged === "false" ? rawTriaged : "";
  const minTriage = searchParams.get("min_triage") || "";
  const maxTriage = searchParams.get("max_triage") || "";
  const urlQ = searchParams.get("q") || "";
  const rawOffset = Number(searchParams.get("offset") || "0");
  const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : 0;

  const [searchInput, setSearchInput] = useState(urlQ);
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  // Sync external URL query changes (e.g. browser back/forward or filter reset) into input
  useEffect(() => {
    setSearchInput(urlQ);
  }, [urlQ]);

  // Push debounced search input to hash query params
  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed !== urlQ) {
      setQueryParams({ q: trimmed || null, offset: null }, true);
    }
  }, [debouncedSearch, urlQ, setQueryParams]);

  const path = useMemo(() => {
    const params = new URLSearchParams();
    params.set("limit", String(LIMIT));
    params.set("offset", String(offset));
    if (localStatus) params.set("local_status", localStatus);
    if (upstreamStatus) params.set("upstream_status", upstreamStatus);
    if (triaged) params.set("triaged", triaged);
    if (minTriage) params.set("min_triage", minTriage);
    if (maxTriage) params.set("max_triage", maxTriage);
    if (urlQ) params.set("q", urlQ);
    return `problems?${params.toString()}`;
  }, [localStatus, upstreamStatus, triaged, minTriage, maxTriage, urlQ, offset]);

  const { data, error, initialLoading, isRefreshing, reload } = useResource<Paged<ProblemListItem>>(path);
  const [lastData, setLastData] = useState<Paged<ProblemListItem> | null>(null);

  useEffect(() => {
    if (data) setLastData(data);
  }, [data]);

  const displayData = data ?? lastData;
  const showSkeleton = initialLoading && !displayData;
  const isPageTransition = initialLoading && Boolean(displayData);
  const busyRefreshing = isRefreshing || isPageTransition;
  const displayedOffset = data ? offset : (displayData?.offset ?? offset);
  const hasActiveFilters = Boolean(
    localStatus || upstreamStatus || triaged || minTriage || maxTriage || urlQ || searchInput.trim()
  );

  function resetFilters() {
    setSearchInput("");
    setQueryParams({
      local_status: null,
      upstream_status: null,
      triaged: null,
      min_triage: null,
      max_triage: null,
      q: null,
      offset: null,
    });
  }

  const columns = useMemo<TableColumn<ProblemListItem>[]>(
    () => [
      {
        key: "id",
        header: t("problems.colId"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (p) => (
          <div className="group inline-flex items-center gap-1.5">
            <a
              href={`#/problems/${p.id}`}
              className="font-mono-tabular font-medium text-[var(--accent-info)] hover:underline no-underline"
            >
              {p.id}
            </a>
            <CopyButton
              value={p.id}
              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
            />
          </div>
        ),
      },
      {
        key: "local",
        header: t("problems.colLocal"),
        render: (p) => <StatusBadge value={p.local_status} />,
      },
      {
        key: "upstream",
        header: t("problems.colUpstream"),
        render: (p) => (
          <span
            title={p.first_solver ? t("problems.solvedBy", { solver: p.first_solver }) : undefined}
            className="inline-flex items-center gap-1.5"
          >
            <StatusBadge value={p.upstream_status} />
            {p.first_solver ? (
              <span className="max-w-[110px] truncate text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                @{p.first_solver}
              </span>
            ) : null}
          </span>
        ),
      },
      {
        key: "triage",
        header: t("problems.colTriage"),
        className: "whitespace-nowrap",
        render: (p) => {
          const score = p.triage_score;
          const pct = score !== null ? Math.max(0, Math.min(100, Math.round(score * 100))) : 0;
          const likelyFalse = p.triage_notes?.likely_false === true;
          return (
            <div className="inline-flex items-center gap-2">
              <span className="w-9 font-mono-tabular text-[12px] text-[var(--fg-primary)]">
                {score !== null ? score.toFixed(2) : "-"}
              </span>
              {score !== null ? (
                <span className="inline-block h-1.5 w-12 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <span
                    className={[
                      "block h-full rounded-full",
                      likelyFalse ? "bg-[var(--status-warn-fg)]" : "bg-[var(--accent-primary)]",
                    ].join(" ")}
                    style={{ width: `${pct}%` }}
                  />
                </span>
              ) : null}
              {likelyFalse ? (
                <span
                  title={t("problems.likelyFalseWarning")}
                  aria-label={t("problems.likelyFalseWarning")}
                  className="inline-flex text-[var(--status-warn-fg)]"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        key: "difficulty",
        header: t("problems.colDifficulty"),
        render: (p) => {
          const diff = typeof p.triage_notes?.est_difficulty === "string" ? p.triage_notes.est_difficulty : null;
          return diff ? <StatusBadge value={diff} /> : <span className="text-[var(--fg-muted)]">-</span>;
        },
      },
      {
        key: "external_prs",
        header: t("problems.colExternalPrs"),
        className: "whitespace-nowrap",
        render: (p) =>
          p.foreign_open_prs.length > 0 ? (
            <span className="inline-flex items-center gap-1 rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular font-medium text-[var(--status-warn-fg)]">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              {t("problems.extPrBadge", { count: p.foreign_open_prs.length })}
            </span>
          ) : (
            <span className="text-[var(--fg-muted)]">-</span>
          ),
      },
      {
        key: "submissions",
        header: t("problems.colSubmissions"),
        align: "right",
        className: "font-mono-tabular whitespace-nowrap text-[12px]",
        render: (p) => (
          <span>
            <span className="text-[var(--fg-primary)]">{p.submissions}</span>
            <span className="text-[var(--fg-muted)]">
              {" "}
              / {p.rework_max_submissions ?? t("common.default")}
            </span>
          </span>
        ),
      },
      {
        key: "triaged_at",
        header: t("problems.colTriagedAt"),
        align: "right",
        className: "font-mono-tabular whitespace-nowrap text-[12px] text-[var(--fg-secondary)]",
        render: (p) => (
          <span title={p.triaged_at || undefined}>{formatRelativeTime(p.triaged_at)}</span>
        ),
      },
      {
        key: "first_proved_at",
        header: t("problems.colFirstProvedAt"),
        align: "right",
        className: "font-mono-tabular whitespace-nowrap text-[12px] text-[var(--fg-secondary)]",
        render: (p) => (
          <span title={p.first_proved_at || undefined}>{formatRelativeTime(p.first_proved_at)}</span>
        ),
      },
      {
        key: "last_activity_at",
        header: t("problems.colLastActivityAt"),
        align: "right",
        className: "font-mono-tabular whitespace-nowrap text-[12px] text-[var(--fg-secondary)]",
        render: (p) => (
          <span title={p.last_activity_at || undefined}>{formatRelativeTime(p.last_activity_at)}</span>
        ),
      },
    ],
    [t]
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">{t("problems.title")}</h1>
        <div className="flex items-center gap-2">
          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              {t("common.resetFilters")}
            </Button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={reload} disabled={busyRefreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${busyRefreshing ? "animate-spin" : ""}`} />
            {t("telemetry.refresh")}
          </Button>
        </div>
      </div>

      {/* Quick status pills */}
      <div className="flex flex-wrap items-center gap-1.5" role="group">
        {QUICK_STATUSES.map((st) => {
          const active = localStatus === st;
          return (
            <button
              key={st || "all"}
              type="button"
              aria-pressed={active}
              onClick={() => setQueryParams({ local_status: st || null, offset: null })}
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
        <span aria-hidden="true" className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />
        <button
          type="button"
          aria-pressed={triaged === "true"}
          onClick={() => setQueryParams({ triaged: triaged === "true" ? null : "true", offset: null })}
          className={[
            "h-7 rounded-md border px-2.5 text-[12px] leading-4 font-medium transition-colors cursor-pointer",
            triaged === "true"
              ? "border-[var(--accent-info)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]",
          ].join(" ")}
        >
          {t("problems.triageTriaged")}
        </button>
      </div>

      {/* Filter controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label={t("problems.filterLocalStatus")}
          value={localStatus}
          onChange={(e) => setQueryParams({ local_status: e.target.value || null, offset: null })}
          className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] leading-[18px] text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        >
          <option value="">{t("common.all")}</option>
          {ALL_LOCAL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          aria-label={t("problems.filterUpstreamStatus")}
          value={upstreamStatus}
          onChange={(e) => setQueryParams({ upstream_status: e.target.value || null, offset: null })}
          className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] leading-[18px] text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        >
          <option value="">{t("common.all")}</option>
          <option value="open">open</option>
          <option value="proven">proven</option>
          <option value="disproven">disproven</option>
        </select>

        <select
          aria-label={t("problems.filterTriaged")}
          value={triaged}
          onChange={(e) => setQueryParams({ triaged: e.target.value || null, offset: null })}
          className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] leading-[18px] text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        >
          <option value="">{t("problems.triageAll")}</option>
          <option value="true">{t("problems.triageTriaged")}</option>
          <option value="false">{t("problems.triageUntriaged")}</option>
        </select>

        <input
          type="number"
          step="0.05"
          min="0"
          max="1"
          aria-label={t("problems.filterMinTriage")}
          placeholder={t("problems.filterMinTriage")}
          value={minTriage}
          onChange={(e) => setQueryParams({ min_triage: e.target.value || null, offset: null })}
          className="h-8 w-32 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-[13px] leading-[18px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        />

        <input
          type="number"
          step="0.05"
          min="0"
          max="1"
          aria-label={t("problems.filterMaxTriage")}
          placeholder={t("problems.filterMaxTriage")}
          value={maxTriage}
          onChange={(e) => setQueryParams({ max_triage: e.target.value || null, offset: null })}
          className="h-8 w-32 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-[13px] leading-[18px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        />

        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-muted)]" />
          <input
            type="search"
            aria-label={t("problems.filterSearch")}
            placeholder={t("problems.searchPlaceholder")}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-7 text-[13px] leading-[18px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
          />
          {searchInput ? (
            <button
              type="button"
              aria-label={t("common.clear")}
              onClick={() => {
                setSearchInput("");
                setQueryParams({ q: null, offset: null }, true);
              }}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--fg-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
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
            rowKey={(p) => p.id}
            columns={columns}
            emptyMessage={t("problems.empty")}
            renderMobileCard={(p) => {
              const diff = typeof p.triage_notes?.est_difficulty === "string" ? p.triage_notes.est_difficulty : null;
              const likelyFalse = p.triage_notes?.likely_false === true;
              return (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`#/problems/${p.id}`}
                        className="font-mono-tabular text-[13px] font-semibold text-[var(--accent-info)] no-underline"
                      >
                        {`#${p.id}`}
                      </a>
                      <CopyButton value={p.id} />
                    </div>
                    <StatusBadge value={p.local_status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge value={p.upstream_status} />
                    {diff ? <StatusBadge value={diff} /> : null}
                    {p.foreign_open_prs.length > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular font-medium text-[var(--status-warn-fg)]">
                        <AlertTriangle className="h-3 w-3" />
                        {t("problems.extPrBadge", { count: p.foreign_open_prs.length })}
                      </span>
                    ) : null}
                    {likelyFalse ? (
                      <span
                        title={t("problems.likelyFalseWarning")}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--status-warn-fg)]"
                      >
                        <AlertTriangle className="h-3 w-3" />
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[12px] font-mono-tabular text-[var(--fg-secondary)]">
                    <span>
                      {t("problems.colTriage")}:{" "}
                      <strong className="text-[var(--fg-primary)]">
                        {p.triage_score !== null ? p.triage_score.toFixed(2) : "-"}
                      </strong>
                    </span>
                    <span>
                      {p.submissions} / {p.rework_max_submissions ?? t("common.default")}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-tabular text-[var(--fg-secondary)]">
                    <span title={p.triaged_at || undefined}>
                      {t("problems.colTriagedAt")}: {formatRelativeTime(p.triaged_at)}
                    </span>
                    <span title={p.first_proved_at || undefined}>
                      {t("problems.colFirstProvedAt")}: {formatRelativeTime(p.first_proved_at)}
                    </span>
                    <span title={p.last_activity_at || undefined}>
                      {t("problems.colLastActivityAt")}: {formatRelativeTime(p.last_activity_at)}
                    </span>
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
    </section>
  );
}
