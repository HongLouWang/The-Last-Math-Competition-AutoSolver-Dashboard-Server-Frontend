import { AlertTriangle, ArrowLeft, ExternalLink, RefreshCw, RotateCcw, Unlock } from "lucide-react";
import { useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { useHashRoute } from "../../app/router";
import { AgentRunTraceSheet } from "../../components/domain/AgentRunTraceSheet";
import { MarkdownMath } from "../../components/domain/MarkdownMath";
import { PrDetailSheet } from "../../components/domain/PrDetailSheet";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { CopyButton } from "../../components/ui/CopyButton";
import { Skeleton } from "../../components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type {
  ProblemDetailPayload,
  ProblemTaskSummary,
  RejectionSummary,
  SubmissionSummary,
  UnprovableReportPayload,
} from "../../types";
import { TriageDiagnosticsCard } from "./TriageDiagnosticsCard";

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").slice(0, 16) + "Z";
}

export function ProblemDetailPage({ id }: { id: string }) {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const { searchParams, setQueryParams } = useHashRoute();

  const { data, error, initialLoading, isRefreshing, reload } = useResource<ProblemDetailPayload>(`problems/${id}`);

  const shouldFetchUnprovable = Boolean(
    data && (data.local_status === "unprovable" || Boolean(data.unprovable_category))
  );
  const unprovableRes = useResource<UnprovableReportPayload>(
    shouldFetchUnprovable ? `problems/${id}/unprovable-report` : null
  );

  const [statementMode, setStatementMode] = useState<"rendered" | "raw">("rendered");
  const [inspectRunId, setInspectRunId] = useState<number | null>(null);
  const [limitInput, setLimitInput] = useState("");
  const [savingLimit, setSavingLimit] = useState(false);

  const [unlockOpen, setUnlockOpen] = useState(false);
  const [unlockLimitInput, setUnlockLimitInput] = useState("");
  const [unlocking, setUnlocking] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const rawTab = searchParams.get("tab");
  const activeTab = rawTab === "submissions" || rawTab === "rejections" ? rawTab : "tasks";
  const rawInspect = searchParams.get("inspect_pr");
  const inspectPrId = rawInspect && /^\d+$/.test(rawInspect) ? Number(rawInspect) : null;

  async function handleSaveLimit() {
    if (savingLimit) return;
    setSavingLimit(true);
    try {
      const parsed = limitInput.trim() === "" ? null : Number(limitInput);
      await api("PUT", `problems/${id}/rework/limit`, { limit: parsed });
      pushToast({ title: t("toast.reworkLimitSaved", { id }), tone: "ok" });
      setLimitInput("");
      reload();
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({ title: t("toast.actionFailed"), description: apiErr.detail || apiErr.code, tone: "err" });
    } finally {
      setSavingLimit(false);
    }
  }

  async function handleConfirmUnlock() {
    if (unlocking) return;
    setUnlocking(true);
    try {
      const payload = unlockLimitInput.trim() === "" ? {} : { limit: Number(unlockLimitInput) };
      await api("POST", `problems/${id}/rework/unlock`, payload);
      pushToast({ title: t("toast.reworkUnlocked", { id }), tone: "ok" });
      setUnlockOpen(false);
      setUnlockLimitInput("");
      reload();
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({ title: t("toast.actionFailed"), description: apiErr.detail || apiErr.code, tone: "err" });
    } finally {
      setUnlocking(false);
    }
  }

  async function handleConfirmReset() {
    if (resetting) return;
    setResetting(true);
    try {
      await api("POST", `problems/${id}/reset`, {});
      pushToast({ title: t("toast.problemReset", { id }), tone: "ok" });
      setResetOpen(false);
      reload();
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({ title: t("toast.actionFailed"), description: apiErr.detail || apiErr.code, tone: "err" });
    } finally {
      setResetting(false);
    }
  }

  const taskColumns = useMemo<TableColumn<ProblemTaskSummary>[]>(
    () => [
      {
        key: "id",
        header: t("tasks.colTask"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (task) => (
          <div className="inline-flex items-center gap-1.5">
            <a
              href={`#/tasks/${task.id}`}
              className="text-[var(--accent-info)] hover:underline no-underline font-medium"
            >
              {task.id.slice(0, 8)}
            </a>
            <CopyButton value={task.id} />
          </div>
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
        key: "model",
        header: t("problemDetail.colModel"),
        className: "font-mono-tabular text-[12px] text-[var(--fg-secondary)]",
        render: (task) => <span>{task.prover_model || "-"}</span>,
      },
      {
        key: "outcome",
        header: t("problemDetail.colOutcome"),
        render: (task) => (task.outcome ? <StatusBadge value={task.outcome} /> : <span className="text-[var(--fg-muted)]">-</span>),
      },
      {
        key: "rework",
        header: t("problemDetail.colRework"),
        className: "font-mono-tabular text-[12px]",
        render: (task) =>
          task.rework_of_submission_id != null ? (
            <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] text-[var(--fg-secondary)]">
              of #{task.rework_of_submission_id}
            </span>
          ) : (
            <span className="text-[var(--fg-muted)]">-</span>
          ),
      },
      {
        key: "pause_reason",
        header: t("overview.colPauseReason"),
        className: "text-[12px] text-[var(--fg-secondary)] max-w-[160px] truncate",
        render: (task) => <span title={task.pause_reason || undefined}>{task.pause_reason || "-"}</span>,
      },
      {
        key: "timestamps",
        header: `${t("problemDetail.colCreated")} / ${t("problemDetail.colFinished")}`,
        className: "font-mono-tabular text-[11px] text-[var(--fg-secondary)] whitespace-nowrap",
        render: (task) => (
          <div className="flex flex-col">
            <span>{formatTimestamp(task.created_at)}</span>
            {task.finished_at ? <span className="text-[var(--fg-muted)]">{formatTimestamp(task.finished_at)}</span> : null}
          </div>
        ),
      },
    ],
    [t]
  );

  const submissionColumns = useMemo<TableColumn<SubmissionSummary>[]>(
    () => [
      {
        key: "attempt",
        header: t("problemDetail.colAttempt"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (s) => <span>#{s.attempt_no}</span>,
      },
      {
        key: "pr",
        header: t("problemDetail.colPr"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (s) =>
          s.pr_url ? (
            <a
              href={s.pr_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--accent-info)] hover:underline no-underline"
            >
              <span>PR #{s.pr_number}</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </a>
          ) : (
            <span className="text-[var(--fg-muted)]">{s.pr_number != null ? `PR #${s.pr_number}` : "-"}</span>
          ),
      },
      {
        key: "state",
        header: t("tasks.colState"),
        render: (s) => <StatusBadge value={s.pr_state} />,
      },
      {
        key: "branch",
        header: t("problemDetail.colBranch"),
        render: (s) => (
          <div className="flex items-center gap-1.5 max-w-[180px]">
            <code className="truncate text-[12px] font-mono-tabular text-[var(--fg-secondary)]" title={s.branch}>
              {s.branch}
            </code>
            <CopyButton value={s.branch} />
          </div>
        ),
      },
      {
        key: "task",
        header: t("tasks.colTask"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (s) => (
          <a href={`#/tasks/${s.task_id}`} className="text-[var(--accent-info)] hover:underline no-underline">
            {s.task_id.slice(0, 8)}
          </a>
        ),
      },
      {
        key: "timestamps",
        header: t("problemDetail.colCreated"),
        className: "font-mono-tabular text-[11px] text-[var(--fg-secondary)] whitespace-nowrap",
        render: (s) => (
          <span
            title={[
              s.created_at ? `Created: ${s.created_at}` : null,
              s.merged_at ? `Merged: ${s.merged_at}` : null,
              s.closed_at ? `Closed: ${s.closed_at}` : null,
            ]
              .filter(Boolean)
              .join("\n")}
          >
            {formatTimestamp(s.merged_at || s.closed_at || s.created_at)}
          </span>
        ),
      },
      {
        key: "details",
        header: "",
        align: "right",
        render: (s) => (
          <Button variant="secondary" size="sm" onClick={() => setQueryParams({ inspect_pr: s.id })}>
            {t("common.details")}
          </Button>
        ),
      },
    ],
    [t, setQueryParams]
  );

  const rejectionColumns = useMemo<TableColumn<RejectionSummary>[]>(
    () => [
      {
        key: "status",
        header: t("tasks.colState"),
        render: (r) => <StatusBadge value={r.status} />,
      },
      {
        key: "kind",
        header: t("problemDetail.colKind"),
        className: "font-mono-tabular text-[12px]",
        render: (r) => <span>{r.kind}</span>,
      },
      {
        key: "category",
        header: t("problemDetail.colCategory"),
        className: "font-mono-tabular text-[12px] text-[var(--fg-secondary)]",
        render: (r) => <span>{r.category || "-"}</span>,
      },
      {
        key: "summary",
        header: t("problemDetail.colSummary"),
        render: (r) => (
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] text-[var(--fg-primary)]">{r.summary || "-"}</span>
            {r.action_items.length > 0 ? (
              <ul className="m-0 pl-4 text-[12px] leading-[18px] text-[var(--fg-secondary)]">
                {r.action_items.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ),
      },
      {
        key: "detected_at",
        header: t("problemDetail.colDetectedAt"),
        className: "font-mono-tabular text-[11px] text-[var(--fg-secondary)] whitespace-nowrap",
        render: (r) => <span>{formatTimestamp(r.detected_at)}</span>,
      },
    ],
    [t]
  );

  return (
    <section className="flex flex-col gap-4">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <a
            href="#/problems"
            className="inline-flex items-center gap-1 text-[12px] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] no-underline w-fit"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t("problemDetail.back")}</span>
          </a>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="m-0 text-[20px] leading-7 font-semibold font-mono-tabular text-[var(--fg-primary)]">
              {t("problemDetail.heading", { id })}
            </h1>
            <CopyButton value={id} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={reload} disabled={isRefreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            {t("telemetry.refresh")}
          </Button>
        </div>
      </div>

      {error && !data ? (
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

      {initialLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] gap-4">
          <div className="flex flex-col gap-4">
            <Card className="p-4 flex flex-col gap-3">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-32 w-full" />
            </Card>
            <Card className="p-4 flex flex-col gap-3">
              <Skeleton className="h-8 w-72" />
              <Skeleton className="h-24 w-full" />
            </Card>
          </div>
          <div className="flex flex-col gap-4">
            <Card className="p-4">
              <Skeleton className="h-28 w-full" />
            </Card>
            <Card className="p-4">
              <Skeleton className="h-36 w-full" />
            </Card>
          </div>
        </div>
      ) : data ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] gap-4 items-start">
          {/* Left Main Column (65%) */}
          <div className="flex flex-col gap-4 min-w-0">
            {/* Conjecture Statement Reader */}
            <Card>
              <CardHeader
                title={
                  <span className="inline-flex items-center gap-2">
                    <span>{t("problemDetail.statementTitle")}</span>
                    {data.statement_truncated ? (
                      <span className="rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular font-medium text-[var(--status-warn-fg)]">
                        {t("problemDetail.truncated")}
                      </span>
                    ) : null}
                  </span>
                }
                actions={
                  <div className="flex items-center gap-2">
                    <div
                      role="group"
                      className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5"
                    >
                      <button
                        type="button"
                        aria-pressed={statementMode === "rendered"}
                        onClick={() => setStatementMode("rendered")}
                        className={[
                          "rounded px-2 py-0.5 text-[12px] font-medium transition-colors cursor-pointer",
                          statementMode === "rendered"
                            ? "bg-[var(--bg-surface)] text-[var(--fg-primary)]"
                            : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
                        ].join(" ")}
                      >
                        {t("problemDetail.rendered")}
                      </button>
                      <button
                        type="button"
                        aria-pressed={statementMode === "raw"}
                        onClick={() => setStatementMode("raw")}
                        className={[
                          "rounded px-2 py-0.5 text-[12px] font-medium transition-colors cursor-pointer",
                          statementMode === "raw"
                            ? "bg-[var(--bg-surface)] text-[var(--fg-primary)]"
                            : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
                        ].join(" ")}
                      >
                        {t("problemDetail.rawMarkdown")}
                      </button>
                    </div>
                    <CopyButton value={data.statement_md} />
                  </div>
                }
              />
              <CardBody>
                {statementMode === "rendered" ? (
                  <MarkdownMath content={data.statement_md} />
                ) : (
                  <pre className="m-0 overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[12px] leading-5 font-mono-tabular text-[var(--fg-primary)] whitespace-pre-wrap break-words">
                    {data.statement_md}
                  </pre>
                )}
              </CardBody>
            </Card>

            {/* Unprovable Report Card (UNPROVABLE.md) */}
            {unprovableRes.data ? (
              <Card>
                <CardHeader
                  title={
                    <span className="inline-flex items-center gap-2">
                      <span>{t("problemDetail.unprovableTitle")}</span>
                      {unprovableRes.data.truncated ? (
                        <span className="rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular font-medium text-[var(--status-warn-fg)]">
                          {t("problemDetail.unprovableTruncated")}
                        </span>
                      ) : null}
                    </span>
                  }
                  subtitle={<code className="font-mono-tabular text-[11px]">{unprovableRes.data.path}</code>}
                  actions={<CopyButton value={unprovableRes.data.content} />}
                />
                <CardBody>
                  <MarkdownMath content={unprovableRes.data.content} />
                </CardBody>
              </Card>
            ) : null}

            {/* Tabbed Relational Records */}
            <Card className="overflow-hidden">
              <Tabs
                value={activeTab}
                onValueChange={(next) => setQueryParams({ tab: next === "tasks" ? null : next }, true)}
              >
                <TabsList className="px-3 bg-[var(--bg-sidebar)]/40 overflow-x-auto">
                  <TabsTrigger value="tasks">{t("problemDetail.tabTasks", { count: data.tasks.length })}</TabsTrigger>
                  <TabsTrigger value="submissions">
                    {t("problemDetail.tabSubmissions", { count: data.submissions.length })}
                  </TabsTrigger>
                  <TabsTrigger value="rejections">
                    {t("problemDetail.tabRejections", { count: data.rejections.length })}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="tasks">
                  <ResponsiveTable
                    rows={data.tasks}
                    rowKey={(task) => task.id}
                    columns={taskColumns}
                    emptyMessage={t("problemDetail.noTasks")}
                    renderMobileCard={(task) => (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <a
                              href={`#/tasks/${task.id}`}
                              className="font-mono-tabular text-[13px] font-semibold text-[var(--accent-info)] no-underline"
                            >
                              {task.id.slice(0, 8)}
                            </a>
                            <CopyButton value={task.id} />
                          </div>
                          <StatusBadge value={task.state} />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono-tabular text-[var(--fg-secondary)]">
                          <span>#{task.round}</span>
                          {task.prover_model ? <span>{task.prover_model}</span> : null}
                          {task.outcome ? <StatusBadge value={task.outcome} /> : null}
                          {task.rework_of_submission_id != null ? <span>of #{task.rework_of_submission_id}</span> : null}
                        </div>
                        {task.pause_reason ? (
                          <div className="text-[12px] text-[var(--status-warn-fg)]">{task.pause_reason}</div>
                        ) : null}
                      </div>
                    )}
                  />
                </TabsContent>

                <TabsContent value="submissions">
                  <ResponsiveTable
                    rows={data.submissions}
                    rowKey={(s) => s.id}
                    columns={submissionColumns}
                    emptyMessage={t("problemDetail.noSubmissions")}
                    renderMobileCard={(s) => (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-mono-tabular text-[13px]">
                            <span className="font-semibold">#{s.attempt_no}</span>
                            {s.pr_url ? (
                              <a
                                href={s.pr_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--accent-info)] no-underline"
                              >
                                PR #{s.pr_number}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : null}
                          </div>
                          <StatusBadge value={s.pr_state} />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <code className="truncate text-[11px] font-mono-tabular text-[var(--fg-secondary)]">
                            {s.branch}
                          </code>
                          <Button variant="secondary" size="sm" onClick={() => setQueryParams({ inspect_pr: s.id })}>
                            {t("common.details")}
                          </Button>
                        </div>
                      </div>
                    )}
                  />
                </TabsContent>

                <TabsContent value="rejections">
                  <ResponsiveTable
                    rows={data.rejections}
                    rowKey={(r) => r.id}
                    columns={rejectionColumns}
                    emptyMessage={t("problemDetail.noRejections")}
                    renderMobileCard={(r) => (
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge value={r.status} />
                            <span className="font-mono-tabular text-[12px] text-[var(--fg-secondary)]">{r.kind}</span>
                            {r.category ? (
                              <span className="font-mono-tabular text-[12px] text-[var(--fg-primary)]">
                                {r.category}
                              </span>
                            ) : null}
                          </div>
                          <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)]">
                            {formatTimestamp(r.detected_at)}
                          </span>
                        </div>
                        {r.summary ? <p className="m-0 text-[12px] text-[var(--fg-primary)]">{r.summary}</p> : null}
                        {r.action_items.length > 0 ? (
                          <ul className="m-0 pl-4 text-[12px] text-[var(--fg-secondary)]">
                            {r.action_items.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    )}
                  />
                </TabsContent>
              </Tabs>
            </Card>
          </div>

          {/* Right Sticky Operational Column (35%) */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-16 min-w-0">
            {/* Status & Attribution */}
            <Card>
              <CardHeader title={t("problemDetail.statusCardTitle")} />
              <CardBody>
                <dl className="m-0 flex flex-col gap-2.5 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[var(--fg-secondary)]">{t("problemDetail.localStatus")}</dt>
                    <dd className="m-0">
                      <StatusBadge value={data.local_status} showRawInZh />
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[var(--fg-secondary)]">{t("problemDetail.upstreamStatus")}</dt>
                    <dd className="m-0">
                      <StatusBadge value={data.upstream_status} showRawInZh />
                    </dd>
                  </div>
                  {data.first_solver ? (
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[var(--fg-secondary)]">{t("problemDetail.firstSolver")}</dt>
                      <dd className="m-0 font-mono-tabular text-[12px] text-[var(--fg-primary)]">
                        @{data.first_solver}
                      </dd>
                    </div>
                  ) : null}
                  {data.unprovable_category ? (
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[var(--fg-secondary)]">{t("problemDetail.unprovableCategory")}</dt>
                      <dd className="m-0 font-mono-tabular text-[12px] text-[var(--fg-primary)]">
                        {data.unprovable_category}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[var(--fg-secondary)]">{t("problemDetail.lastSynced")}</dt>
                    <dd className="m-0 font-mono-tabular text-[12px] text-[var(--fg-secondary)]">
                      {formatTimestamp(data.last_synced_at)}
                    </dd>
                  </div>
                </dl>
              </CardBody>
            </Card>

            {/* Structured Triage Diagnostics */}
            <TriageDiagnosticsCard
              score={data.triage_score}
              notes={data.triage_notes}
              onInspectRun={(runId) => setInspectRunId(runId)}
            />

            {/* Foreign Open PRs Alert Card */}
            {data.foreign_open_prs.length > 0 ? (
              <Card className="border-[var(--status-warn-fg)]/45 bg-[var(--status-warn-bg)]/35">
                <CardHeader
                  title={
                    <span className="inline-flex items-center gap-2 text-[var(--status-warn-fg)]">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{t("problemDetail.foreignPrsTitle", { count: data.foreign_open_prs.length })}</span>
                    </span>
                  }
                />
                <CardBody className="flex flex-col gap-2.5">
                  <p className="m-0 text-[12px] leading-[18px] text-[var(--fg-secondary)]">
                    {t("problemDetail.foreignPrsDesc")}
                  </p>
                  <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
                    {data.foreign_open_prs.map((pr, idx) => (
                      <li
                        key={pr.number ?? idx}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--status-warn-fg)]/30 bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {pr.url ? (
                            <a
                              href={pr.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-mono-tabular font-medium text-[var(--accent-info)] hover:underline no-underline"
                            >
                              <span>{pr.number != null ? `PR #${pr.number}` : "External PR"}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="font-mono-tabular font-medium text-[var(--fg-primary)]">
                              {pr.number != null ? `PR #${pr.number}` : "External PR"}
                            </span>
                          )}
                          {pr.title ? (
                            <span className="truncate text-[var(--fg-secondary)]">{pr.title}</span>
                          ) : null}
                        </div>
                        {pr.author ? (
                          <span className="font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
                            @{pr.author}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            ) : null}

            {/* Operator Controls & Rework Policy */}
            <Card>
              <CardHeader title={t("problemDetail.opsCardTitle")} />
              <CardBody className="flex flex-col gap-3.5">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="text-[var(--fg-secondary)]">{t("problemDetail.effectiveLimit")}</span>
                  <span className="font-mono-tabular font-semibold text-[var(--fg-primary)]">
                    {data.effective_rework_limit}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="rework-limit-override"
                    className="text-[12px] font-medium text-[var(--fg-secondary)]"
                  >
                    {t("problemDetail.overrideLabel")}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="rework-limit-override"
                      type="number"
                      min="1"
                      placeholder={
                        data.rework_max_submissions != null
                          ? String(data.rework_max_submissions)
                          : t("problemDetail.overridePlaceholder")
                      }
                      value={limitInput}
                      onChange={(e) => setLimitInput(e.target.value)}
                      className="h-8 flex-1 min-w-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 font-mono-tabular text-[13px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                    />
                    <Button variant="secondary" size="md" disabled={savingLimit} onClick={handleSaveLimit}>
                      {savingLimit ? t("common.saving") : t("problemDetail.saveLimit")}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <Button variant="primary" size="sm" className="flex-1" onClick={() => setUnlockOpen(true)}>
                    <Unlock className="h-3.5 w-3.5" />
                    {t("problemDetail.unlockRework")}
                  </Button>
                  <Button variant="danger" size="sm" className="flex-1" onClick={() => setResetOpen(true)}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("problemDetail.resetProblem")}
                  </Button>
                </div>
              </CardBody>
            </Card>
          </aside>
        </div>
      ) : null}

      {/* Unlock Rework Guarded Dialog */}
      <ConfirmDialog
        open={unlockOpen}
        onOpenChange={(open) => {
          setUnlockOpen(open);
          if (!open) setUnlockLimitInput("");
        }}
        title={t("problemDetail.unlockConfirmTitle", { id })}
        description={t("problemDetail.unlockConfirmDesc")}
        confirmLabel={t("problemDetail.unlockConfirmAction")}
        busy={unlocking}
        onConfirm={handleConfirmUnlock}
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="unlock-custom-limit" className="text-[12px] font-medium text-[var(--fg-secondary)]">
            {t("problemDetail.unlockLimitInput")}
          </label>
          <input
            id="unlock-custom-limit"
            type="number"
            min="1"
            placeholder={data ? String(data.effective_rework_limit + 1) : "+1"}
            value={unlockLimitInput}
            onChange={(e) => setUnlockLimitInput(e.target.value)}
            className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 font-mono-tabular text-[13px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
          />
        </div>
      </ConfirmDialog>

      {/* Reset Problem Destructive Dialog */}
      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title={t("problemDetail.resetConfirmTitle", { id })}
        description={t("problemDetail.resetConfirmDesc")}
        confirmLabel={t("problemDetail.resetConfirmAction")}
        destructive
        busy={resetting}
        onConfirm={handleConfirmReset}
      />

      {/* Shared PR Detail Slide-Over */}
      <PrDetailSheet
        submissionId={inspectPrId}
        onSelectSubmission={(nextId) => setQueryParams({ inspect_pr: nextId })}
        onClose={() => setQueryParams({ inspect_pr: null })}
        onMutated={reload}
      />

      {/* Triage Agent Run Trace Slide-Over */}
      <AgentRunTraceSheet runId={inspectRunId} onClose={() => setInspectRunId(null)} />
    </section>
  );
}
