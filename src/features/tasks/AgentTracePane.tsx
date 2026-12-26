import { AlertTriangle, Clock, Coins, Cpu, RefreshCw, Terminal } from "lucide-react";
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

function formatDuration(ms: number | null | undefined): string | null {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return null;
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const sec = Math.floor(totalSec);
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) return `${mins}m ${remSec}s`;
  const hours = Math.floor(mins / 60);
  const remMin = mins % 60;
  return `${hours}h ${remMin}m`;
}

function computeRunDurationMs(run: AgentRunSummary, nowMs: number): number | null {
  if (!run.started_at) return null;
  const start = Date.parse(run.started_at);
  if (Number.isNaN(start)) return null;
  const end = run.ended_at ? Date.parse(run.ended_at) : run.running ? nowMs : Number.NaN;
  if (Number.isNaN(end) || end < start) return null;
  return end - start;
}

interface TokenMetrics {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_hit_tokens?: number | null;
  cache_miss_tokens?: number | null;
  cache_write_30m_tokens?: number | null;
  cache_write_12h_tokens?: number | null;
  cost_usd?: number | null;
}

export function formatCostUsd(cost: number | null | undefined): string | null {
  if (cost === null || cost === undefined || !Number.isFinite(cost) || cost <= 0) return null;
  return cost < 1 ? `$${cost.toFixed(4)}` : `$${cost.toFixed(2)}`;
}

function formatTokenTitle(metrics: TokenMetrics, t: (key: any) => string): string | undefined {
  if (metrics.input_tokens == null && metrics.output_tokens == null) return undefined;
  const lines = [
    `${t("taskDetail.traceTokenInput")}: ${formatCount(metrics.input_tokens)}`,
    `${t("taskDetail.traceTokenOutput")}: ${formatCount(metrics.output_tokens)}`,
    `${t("taskDetail.traceTokenCacheHit")}: ${formatCount(metrics.cache_hit_tokens)}`,
    `${t("taskDetail.traceTokenCacheMiss")}: ${formatCount(metrics.cache_miss_tokens)}`,
    `${t("taskDetail.traceTokenCacheWrite30m")}: ${formatCount(metrics.cache_write_30m_tokens)}`,
    `${t("taskDetail.traceTokenCacheWrite12h")}: ${formatCount(metrics.cache_write_12h_tokens)}`,
  ];
  const costStr = formatCostUsd(metrics.cost_usd);
  if (costStr) lines.push(`${t("taskDetail.traceCostUsd")}: ${costStr}`);
  return lines.join("\n");
}

function formatTotalTokensLabel(metrics: TokenMetrics, unit: string, emptyLabel: string): string {
  if (metrics.input_tokens == null && metrics.output_tokens == null) return emptyLabel;
  const total = (metrics.input_tokens ?? 0) + (metrics.output_tokens ?? 0);
  return `${total.toLocaleString()} ${unit}`;
}

function formatCount(val: number | null | undefined): string {
  return val != null ? val.toLocaleString() : "-";
}

function TokenUsageBadge({
  metrics,
  emptyLabel,
  align = "right",
}: {
  metrics: TokenMetrics;
  emptyLabel?: string;
  align?: "left" | "right";
}) {
  const { t } = useI18n();
  const hasUsage = metrics.input_tokens != null || metrics.output_tokens != null;
  if (!hasUsage) {
    return emptyLabel ? <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)]">{emptyLabel}</span> : null;
  }
  const total = (metrics.input_tokens ?? 0) + (metrics.output_tokens ?? 0);
  const costLabel = formatCostUsd(metrics.cost_usd);
  const alignClass = align === "left" ? "left-0" : "right-0";
  return (
    <span className="relative inline-flex items-center gap-1.5 group" tabIndex={0}>
      <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--fg-secondary)] cursor-help hover:border-[var(--accent-info)]/60 hover:text-[var(--fg-primary)] transition-colors">
        <Coins className="h-3 w-3 text-[var(--fg-muted)] shrink-0" aria-hidden="true" />
        <span>
          {total.toLocaleString()} {t("taskDetail.traceTokensUnit")}
        </span>
      </span>
      {costLabel ? (
        <span className="inline-flex items-center rounded border border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] px-1.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--status-ok-fg)]">
          {costLabel}
        </span>
      ) : null}
      <span
        role="tooltip"
        className={`pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity duration-150 absolute top-full ${alignClass} z-30 mt-1.5 w-64 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 shadow-lg text-[11px] font-mono-tabular text-[var(--fg-primary)]`}
      >
        <span className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
          <span className="text-[var(--fg-secondary)]">{t("taskDetail.traceTokenInput")}</span>
          <span className="text-right font-semibold">{formatCount(metrics.input_tokens)}</span>
          <span className="text-[var(--fg-secondary)]">{t("taskDetail.traceTokenOutput")}</span>
          <span className="text-right font-semibold">{formatCount(metrics.output_tokens)}</span>
          <span className="text-[var(--fg-secondary)]">{t("taskDetail.traceTokenCacheHit")}</span>
          <span className="text-right font-semibold">{formatCount(metrics.cache_hit_tokens)}</span>
          <span className="text-[var(--fg-secondary)]">{t("taskDetail.traceTokenCacheMiss")}</span>
          <span className="text-right font-semibold">{formatCount(metrics.cache_miss_tokens)}</span>
          <span className="text-[var(--fg-secondary)]">{t("taskDetail.traceTokenCacheWrite30m")}</span>
          <span className="text-right font-semibold">{formatCount(metrics.cache_write_30m_tokens)}</span>
          <span className="text-[var(--fg-secondary)]">{t("taskDetail.traceTokenCacheWrite12h")}</span>
          <span className="text-right font-semibold">{formatCount(metrics.cache_write_12h_tokens)}</span>
          {costLabel ? (
            <>
              <span className="text-[var(--fg-secondary)]">{t("taskDetail.traceCostUsd")}</span>
              <span className="text-right font-semibold text-[var(--status-ok-fg)]">{costLabel}</span>
            </>
          ) : null}
        </span>
      </span>
    </span>
  );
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

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!hasRunningRun && !isSelectedRunning) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasRunningRun, isSelectedRunning]);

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
          <div className="flex flex-wrap items-center gap-2">
            {(() => {
              const runDur = formatDuration(computeRunDurationMs(activeRun, nowMs));
              return runDur ? (
                <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
                  <Clock className="h-3 w-3 text-[var(--fg-muted)]" aria-hidden="true" />
                  <span>{runDur}</span>
                </span>
              ) : null;
            })()}
            <TokenUsageBadge metrics={activeRun} emptyLabel={t("taskDetail.traceNoTokens")} />
          </div>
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
                    {(() => {
                      const stepDur = formatDuration(step.duration_ms);
                      return stepDur ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--fg-secondary)]">
                          <Clock className="h-2.5 w-2.5 text-[var(--fg-muted)]" aria-hidden="true" />
                          <span>{stepDur}</span>
                        </span>
                      ) : null;
                    })()}
                    <TokenUsageBadge metrics={step} align="left" />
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
                    <span title={formatTokenTitle(run, t)} className="inline-flex items-center gap-1.5">
                      <span>{formatTotalTokensLabel(run, t("taskDetail.traceTokensUnit"), t("taskDetail.traceNoTokens"))}</span>
                      {formatCostUsd(run.cost_usd) ? (
                        <span className="font-semibold text-[var(--status-ok-fg)]">
                          {formatCostUsd(run.cost_usd)}
                        </span>
                      ) : null}
                    </span>
                    <span className="inline-flex items-center gap-2 shrink-0">
                      {(() => {
                        const dur = formatDuration(computeRunDurationMs(run, nowMs));
                        return dur ? (
                          <span className="inline-flex items-center gap-0.5 text-[var(--fg-secondary)]">
                            <Clock className="h-2.5 w-2.5 text-[var(--fg-muted)]" aria-hidden="true" />
                            <span>{dur}</span>
                          </span>
                        ) : null;
                      })()}
                      <span>{run.step_count} steps</span>
                    </span>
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
