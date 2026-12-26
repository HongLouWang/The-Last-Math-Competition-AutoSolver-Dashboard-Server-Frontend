import { AlertTriangle, Cpu, RefreshCw, Terminal } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useResource } from "../../api/useResource";
import { Pager } from "../../components/Pager";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { CopyButton } from "../../components/ui/CopyButton";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/I18nContext";
import type { AgentRunSummary, AgentRunsPayload, AgentStepsPayload } from "../../types";

export interface AgentTracePaneProps {
  taskId?: string;
  initialRunId?: number | null;
  highlightStepIdx?: number | null;
  singleRunOnly?: boolean;
}

const STEP_KINDS = ["all", "thinking", "text", "tool_call", "tool_result"] as const;
type StepKindFilter = (typeof STEP_KINDS)[number];

const KIND_BADGE_CLASSES: Record<string, string> = {
  thinking: "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-fg)]/30",
  text: "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-fg)]/30",
  tool_call: "bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)] border-[var(--status-warn-fg)]/30",
  tool_result: "bg-[var(--status-muted-bg)] text-[var(--fg-primary)] border-[var(--border-subtle)]",
};

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").slice(0, 19) + "Z";
}

function formatTokens(run: AgentRunSummary, emptyLabel: string): string {
  if (run.input_tokens == null && run.output_tokens == null) {
    return emptyLabel;
  }
  const inTok = run.input_tokens != null ? run.input_tokens.toLocaleString() : "-";
  const outTok = run.output_tokens != null ? run.output_tokens.toLocaleString() : "-";
  return `${inTok} in / ${outTok} out`;
}

export function AgentTracePane({
  taskId,
  initialRunId = null,
  highlightStepIdx = null,
  singleRunOnly = false,
}: AgentTracePaneProps) {
  const { t } = useI18n();
  const [userSelectedRunId, setUserSelectedRunId] = useState<number | null>(initialRunId);
  const [kindFilter, setKindFilter] = useState<StepKindFilter>("all");
  const [offset, setOffset] = useState(0);
  const limit = 100;

  useEffect(() => {
    setUserSelectedRunId(initialRunId);
    setOffset(0);
  }, [initialRunId, taskId]);

  const runsPath = !singleRunOnly && taskId ? `ctx/runs?task_id=${encodeURIComponent(taskId)}&limit=50` : null;
  const [hasRunningRun, setHasRunningRun] = useState(false);
  const [isSelectedRunning, setIsSelectedRunning] = useState(false);

  const runsRes = useResource<AgentRunsPayload>(runsPath, {
    pollMs: hasRunningRun ? 4000 : undefined,
  });

  const selectedRunId = useMemo(() => {
    if (singleRunOnly) return initialRunId;
    const runs = runsRes.data?.items ?? [];
    if (runs.length === 0) return userSelectedRunId;
    if (userSelectedRunId !== null && runs.some((r) => r.id === userSelectedRunId)) {
      return userSelectedRunId;
    }
    return runs[0].id;
  }, [singleRunOnly, initialRunId, runsRes.data, userSelectedRunId]);

  const stepsPath = useMemo(() => {
    if (selectedRunId === null) return null;
    const qs = new URLSearchParams();
    if (kindFilter !== "all") {
      qs.set("kind", kindFilter);
    }
    qs.set("limit", String(limit));
    qs.set("offset", String(offset));
    return `ctx/runs/${selectedRunId}/steps?${qs.toString()}`;
  }, [selectedRunId, kindFilter, offset]);

  const stepsRes = useResource<AgentStepsPayload>(stepsPath, {
    pollMs: isSelectedRunning ? 3000 : undefined,
  });

  const activeRun: AgentRunSummary | null = useMemo(() => {
    if (stepsRes.data?.run) return stepsRes.data.run;
    const runs = runsRes.data?.items ?? [];
    return runs.find((r) => r.id === selectedRunId) ?? null;
  }, [stepsRes.data, runsRes.data, selectedRunId]);

  useEffect(() => {
    const anyRunning = (runsRes.data?.items ?? []).some((r) => Boolean(r.running));
    setHasRunningRun(anyRunning);
  }, [runsRes.data]);

  useEffect(() => {
    setIsSelectedRunning(Boolean(activeRun?.running));
  }, [activeRun?.running]);

  const highlightRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (highlightStepIdx != null && highlightRef.current && typeof highlightRef.current.scrollIntoView === "function") {
      highlightRef.current.scrollIntoView({ block: "center" });
    }
  }, [highlightStepIdx, stepsRes.data]);

  function handleSelectRun(runId: number) {
    setUserSelectedRunId(runId);
    setOffset(0);
  }

  function handleSelectKind(nextKind: StepKindFilter) {
    setKindFilter(nextKind);
    setOffset(0);
  }

  const runs = runsRes.data?.items ?? [];
  const steps = stepsRes.data?.items ?? [];

  if (!singleRunOnly && runsRes.initialLoading) {
    return (
      <Card className="p-4">
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-4">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </Card>
    );
  }

  if (!singleRunOnly && runsRes.error && !runsRes.data) {
    return (
      <Card className="p-4">
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
        >
          <span>{runsRes.error.detail || runsRes.error.code}</span>
          <Button variant="secondary" size="sm" onClick={runsRes.reload}>
            {t("common.retry")}
          </Button>
        </div>
      </Card>
    );
  }

  if (!singleRunOnly && runs.length === 0) {
    return (
      <Card className="p-6 text-center text-[13px] text-[var(--fg-secondary)]">
        {t("taskDetail.traceEmptyRuns")}
      </Card>
    );
  }

  const stepsSection = (
    <div className="flex flex-col gap-3 min-w-0">
      {/* Selected Run Summary & Unarchived Notice */}
      {activeRun ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-3 py-2 text-[12px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tabular font-semibold text-[var(--fg-primary)]">#{activeRun.id}</span>
            {activeRun.round_n != null ? (
              <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
                R{activeRun.round_n}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[var(--fg-primary)]">
              <Cpu className="h-3.5 w-3.5 text-[var(--fg-muted)]" aria-hidden="true" />
              {activeRun.agent} / {activeRun.role}
            </span>
            {activeRun.account_name ? (
              <span className="font-mono-tabular text-[var(--fg-secondary)]">{activeRun.account_name}</span>
            ) : null}
            {activeRun.exit_code != null ? (
              <span
                className={[
                  "rounded border px-1.5 py-0.5 font-mono-tabular text-[11px]",
                  activeRun.exit_code === 0
                    ? "border-[var(--status-ok-fg)]/30 bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                    : "border-[var(--status-err-fg)]/30 bg-[var(--status-err-bg)] text-[var(--status-err-fg)]",
                ].join(" ")}
              >
                exit {activeRun.exit_code}
              </span>
            ) : null}
            {activeRun.running ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-ok-fg)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-ok-fg)] animate-pulse" aria-hidden="true" />
                <span>{t("taskDetail.traceRunning")}</span>
              </span>
            ) : !activeRun.archived ? (
              <span className="inline-flex items-center gap-1 rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-warn-fg)]">
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{t("taskDetail.traceUnarchived")}</span>
              </span>
            ) : null}
            {activeRun.live && !activeRun.running ? (
              <span className="inline-flex items-center gap-1 rounded border border-[var(--status-info-fg)]/35 bg-[var(--status-info-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-info-fg)]">
                <span>{t("taskDetail.traceLive")}</span>
              </span>
            ) : null}
          </div>
          <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)]">
            {formatTokens(activeRun, t("taskDetail.traceNoTokens"))}
          </span>
        </div>
      ) : null}

      {/* Kind Filter Chips */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("taskDetail.traceSteps")}>
          {STEP_KINDS.map((kind) => {
            const active = kindFilter === kind;
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectKind(kind)}
                className={[
                  "rounded-md border px-2.5 py-1 text-[12px] font-mono-tabular transition-colors cursor-pointer",
                  active
                    ? "border-[var(--accent-info)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)] font-semibold"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]",
                ].join(" ")}
              >
                {kind === "all" ? t("taskDetail.traceAllKinds") : kind}
              </button>
            );
          })}
        </div>
        {activeRun?.running || activeRun?.live ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              runsRes.reload();
              stepsRes.reload();
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${stepsRes.isRefreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{t("telemetry.refresh")}</span>
          </Button>
        ) : null}
      </div>

      {/* Steps List */}
      {stepsRes.initialLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : stepsRes.error && !stepsRes.data ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
        >
          <span>{stepsRes.error.detail || stepsRes.error.code}</span>
          <Button variant="secondary" size="sm" onClick={stepsRes.reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : steps.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-6 text-center text-[13px] text-[var(--fg-secondary)]">
          {activeRun?.running ? t("taskDetail.traceEmptyStepsRunning") : t("taskDetail.traceEmptySteps")}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {steps.map((step) => {
            const isHighlighted = highlightStepIdx != null && step.step_idx === highlightStepIdx;
            const kindClass =
              KIND_BADGE_CLASSES[step.kind] ??
              "bg-[var(--status-muted-bg)] text-[var(--fg-secondary)] border-[var(--border-subtle)]";

            return (
              <div
                key={step.id}
                ref={isHighlighted ? highlightRef : undefined}
                data-highlighted={isHighlighted ? "true" : undefined}
                className={[
                  "rounded-lg border p-3 transition-colors",
                  isHighlighted
                    ? "border-[var(--accent-info)] bg-[var(--status-info-bg)]/25 ring-2 ring-[var(--accent-info)]/50"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]",
                ].join(" ")}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]/70">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular text-[11px] font-semibold text-[var(--fg-muted)]">
                      #{step.step_idx}
                    </span>
                    <span
                      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-mono-tabular font-medium ${kindClass}`}
                    >
                      {step.kind}
                    </span>
                    {step.truncated ? (
                      <span className="rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-warn-fg)]">
                        {t("problemDetail.truncated")}
                      </span>
                    ) : null}
                    <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)]">
                      {formatTimestamp(step.ts)}
                    </span>
                  </div>
                  <CopyButton value={step.content} />
                </div>
                <pre className="mt-2 mb-0 max-h-96 overflow-auto whitespace-pre-wrap break-words font-mono-tabular text-[12px] leading-5 text-[var(--fg-primary)]">
                  {step.content}
                </pre>
              </div>
            );
          })}
        </div>
      )}

      {stepsRes.data ? (
        <Pager offset={offset} limit={limit} total={stepsRes.data.total} onChange={setOffset} />
      ) : null}
    </div>
  );

  if (singleRunOnly) {
    return stepsSection;
  }

  return (
    <Card className="p-4">
      <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-4 items-start">
        {/* Run selector list */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--fg-secondary)]">
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("taskDetail.traceRuns")}</span>
          </div>
          <div className="flex flex-col gap-1.5 max-h-[640px] overflow-y-auto">
            {runs.map((run) => {
              const active = selectedRunId === run.id;
              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => handleSelectRun(run.id)}
                  aria-current={active ? "true" : undefined}
                  className={[
                    "flex flex-col gap-1.5 rounded-lg border p-2.5 text-left transition-colors cursor-pointer",
                    active
                      ? "border-[var(--accent-info)]/70 bg-[var(--bg-elevated)] text-[var(--fg-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--fg-primary)]",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono-tabular text-[12px] font-semibold text-[var(--fg-primary)]">
                      <span>#{run.id}</span>
                      {run.round_n != null ? (
                        <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 py-0.5 text-[10px] font-medium text-[var(--fg-secondary)]">
                          R{run.round_n}
                        </span>
                      ) : null}
                    </div>
                    {run.running ? (
                      <span className="inline-flex items-center gap-1 rounded border border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-ok-fg)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-ok-fg)] animate-pulse" aria-hidden="true" />
                        <span>{t("taskDetail.traceRunning")}</span>
                      </span>
                    ) : !run.archived ? (
                      <span className="rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-warn-fg)]">
                        {t("taskDetail.traceUnarchived")}
                      </span>
                    ) : run.exit_code != null ? (
                      <span
                        className={[
                          "rounded border px-1.5 py-0.5 font-mono-tabular text-[10px]",
                          run.exit_code === 0
                            ? "border-[var(--status-ok-fg)]/30 bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                            : "border-[var(--status-err-fg)]/30 bg-[var(--status-err-bg)] text-[var(--status-err-fg)]",
                        ].join(" ")}
                      >
                        exit {run.exit_code}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular">
                    <span className="text-[var(--fg-primary)]">
                      {run.agent} · {run.role}
                    </span>
                    {run.account_name ? <span className="text-[var(--fg-muted)]">{run.account_name}</span> : null}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                    <span>{formatTokens(run, t("taskDetail.traceNoTokens"))}</span>
                    <span>{run.step_count} steps</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Steps pane */}
        {stepsSection}
      </div>
    </Card>
  );
}
