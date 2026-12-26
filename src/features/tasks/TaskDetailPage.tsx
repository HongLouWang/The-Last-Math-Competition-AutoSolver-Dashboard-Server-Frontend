import { ArrowLeft, CheckCircle2, ChevronDown, ExternalLink, GitPullRequest, Loader2, Pin, Play, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { useTelemetry } from "../../app/TelemetryContext";
import { useHashRoute } from "../../app/router";
import { PrDetailSheet } from "../../components/domain/PrDetailSheet";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { CopyButton } from "../../components/ui/CopyButton";
import { Skeleton } from "../../components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type { SubmissionSummary, TaskDetailPayload, TaskSubmissionBadge } from "../../types";
import { buildGithubProofLinks } from "../../utils/githubLinks";
import { AgentTracePane } from "./AgentTracePane";
import { ArtifactExplorerPane } from "./ArtifactExplorerPane";
import { PinTaskDialog } from "./PinTaskDialog";
import { RoundPipelineInspector } from "./RoundPipelineInspector";

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").slice(0, 19) + "Z";
}

function formatPayloadValue(val: unknown): string {
  if (val === null) return "null";
  if (val === undefined) return "undefined";
  if (typeof val === "string") return val.length > 60 ? `${val.slice(0, 57)}…` : val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  const s = JSON.stringify(val);
  return s.length > 60 ? `${s.slice(0, 57)}…` : s;
}

export function TaskDetailPage({ id }: { id: string }) {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const { status: telemetryStatus } = useTelemetry();
  const { searchParams, setQueryParams } = useHashRoute();

  const { data, error, initialLoading, isRefreshing, reload } = useResource<TaskDetailPayload>(`tasks/${id}`, {
    pollMs: 15_000,
  });
  const configRes = useResource<Record<string, unknown>>(data?.submission ? "config" : null);

  const proofLinks = useMemo(() => {
    if (!data?.submission) return null;
    const cfg = configRes.data;
    const forkRepo = typeof cfg?.fork_repo === "string" ? cfg.fork_repo : null;
    const upstreamRepo = typeof cfg?.upstream_repo === "string" ? cfg.upstream_repo : null;
    const sub = data.submission as TaskSubmissionBadge &
      Partial<Pick<SubmissionSummary, "pr_url" | "branch">> & {
        commit_sha?: string | null;
        submission_dir?: string | null;
      };
    return buildGithubProofLinks({
      forkRepo,
      upstreamRepo,
      prUrl: sub.pr_url,
      branch: sub.branch,
      commitSha: sub.commit_sha ?? null,
      submissionDir: sub.submission_dir ?? null,
      problemId: data.problem_id,
    });
  }, [data, configRes.data]);

  const [approveOpen, setApproveOpen] = useState(false);
  const [approving, setApproving] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [inspectSubmissionId, setInspectSubmissionId] = useState<number | null>(null);

  const rawTab = searchParams.get("tab");
  const activeTab =
    rawTab === "artifacts" || rawTab === "trace" || rawTab === "events" ? rawTab : "pipeline";

  const rawRunId = searchParams.get("run_id") ?? searchParams.get("run");
  const urlRunId = rawRunId && /^\d+$/.test(rawRunId) ? Number(rawRunId) : null;
  const rawStepIdx = searchParams.get("step_idx") ?? searchParams.get("step");
  const urlStepIdx = rawStepIdx && /^\d+$/.test(rawStepIdx) ? Number(rawStepIdx) : null;

  // User-selected round state: preserved across 15s silent background polls!
  const urlRoundParam = searchParams.get("round");
  const parsedUrlRound = urlRoundParam && /^\d+$/.test(urlRoundParam) ? Number(urlRoundParam) : null;
  const [selectedRoundN, setSelectedRoundN] = useState<number | null>(parsedUrlRound);

  // Reset selected round only when navigating to a different task id
  useEffect(() => {
    setSelectedRoundN(parsedUrlRound);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Listen for global topbar Refresh trigger
  useEffect(() => {
    const onGlobalRefresh = () => reload();
    window.addEventListener("tlmc:refresh", onGlobalRefresh);
    return () => window.removeEventListener("tlmc:refresh", onGlobalRefresh);
  }, [reload]);

  const effectiveRoundN = useMemo(() => {
    if (!data || data.rounds.length === 0) return null;
    if (selectedRoundN !== null && data.rounds.some((r) => r.n === selectedRoundN)) {
      return selectedRoundN;
    }
    return Math.max(...data.rounds.map((r) => r.n));
  }, [data, selectedRoundN]);

  function handleSelectRound(roundN: number) {
    setSelectedRoundN(roundN);
    setQueryParams({ round: roundN }, true);
  }

  async function handleConfirmApprove() {
    if (approving) return;
    setApproving(true);
    try {
      await api<{ result: string }>("POST", `submissions/${id}/approve`, {});
      pushToast({
        title: t("toast.submissionApproved", { id: id.slice(0, 8) }),
        tone: "ok",
      });
      setApproveOpen(false);
      reload();
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({
        title: t("toast.actionFailed"),
        description: apiErr.detail || apiErr.code,
        tone: "err",
      });
    } finally {
      setApproving(false);
    }
  }

  async function handleConfirmResume() {
    if (resuming) return;
    setResuming(true);
    try {
      await api("POST", `tasks/${id}/resume`, {});
      pushToast({
        title: t("toast.taskResumed", { id: id.slice(0, 8) }),
        tone: "ok",
      });
      setResumeOpen(false);
      reload();
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({
        title: t("toast.actionFailed"),
        description: apiErr.detail || apiErr.code,
        tone: "err",
      });
    } finally {
      setResuming(false);
    }
  }

  const canResume = Boolean(
    data && !data.alive && ["PAUSED_QUOTA", "PAUSED_MANUAL", "CRASHED"].includes(data.state)
  );
  const canPin = Boolean(data && !data.alive && !data.finished_at);

  const dryRunFlag = telemetryStatus.data?.dry_run;
  const dryRunModeLabel =
    dryRunFlag === false ? t("telemetry.liveSubmit") : t("telemetry.dryRun");

  const proverLabel = data
    ? [
        data.last_prover_provider_id ?? data.prover_provider,
        data.last_prover_model ?? data.prover_model,
      ]
        .filter(Boolean)
        .join(" / ") || "-"
    : "-";

  return (
    <section className="flex flex-col gap-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <a
            href="#/tasks"
            className="inline-flex items-center gap-1 text-[12px] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] no-underline w-fit"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t("taskDetail.back")}</span>
          </a>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="m-0 text-[20px] leading-7 font-semibold font-mono-tabular text-[var(--fg-primary)]">
              {t("taskDetail.heading", { id: id.slice(0, 8) })}
            </h1>
            <CopyButton value={id} />
            {data ? <StatusBadge value={data.state} showRawInZh /> : null}
            {data ? (
              data.pinned_profile_name ? (
                <span className="inline-flex items-center gap-1 rounded border border-[var(--status-warn-fg)]/40 bg-[var(--status-warn-bg)] px-2 py-0.5 text-[11px] font-mono-tabular font-medium text-[var(--status-warn-fg)]">
                  <Pin className="h-3 w-3" />
                  {t("taskPin.badgePinned", { profile: data.pinned_profile_name })}
                </span>
              ) : (
                <span className="inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]">
                  {t("taskPin.badgeSoftAffinity")}
                </span>
              )
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canResume ? (
            <Button variant="primary" size="sm" onClick={() => setResumeOpen(true)}>
              <Play className="h-3.5 w-3.5" />
              {t("taskDetail.resumeTask")}
            </Button>
          ) : null}
          {canPin ? (
            <Button variant="secondary" size="sm" onClick={() => setPinOpen(true)}>
              <Pin className="h-3.5 w-3.5" />
              {t("taskPin.button")}
            </Button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={reload} disabled={isRefreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            {t("telemetry.refresh")}
          </Button>
        </div>
      </div>

      {/* Prominent Emerald READY_TO_SUBMIT Approval Banner */}
      {data?.state === "READY_TO_SUBMIT" ? (
        <div className="rounded-lg border border-[var(--status-ready-fg)]/45 bg-[var(--status-ready-bg)]/50 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--status-ready-fg)] mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[14px] leading-5 font-semibold text-[var(--fg-primary)]">
                {t("taskDetail.approvalBannerTitle")}
              </div>
              <p className="m-0 mt-0.5 text-[12px] leading-4 text-[var(--fg-secondary)]">
                {t("taskDetail.approvalBannerDesc")}
              </p>
            </div>
          </div>
          <Button variant="primary" disabled={approving} aria-busy={approving || undefined} onClick={() => setApproveOpen(true)}>
            {approving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            {approving ? t("common.saving") : t("taskDetail.approveSubmission")}
          </Button>
        </div>
      ) : null}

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
        <div className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : data ? (
        <>
          {/* Header Metadata Strip */}
          <Card className="p-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("taskDetail.metaProblem")}
                </div>
                <div className="mt-1 font-mono-tabular text-[13px] font-medium">
                  <a
                    href={`#/problems/${data.problem_id}`}
                    className="text-[var(--accent-info)] hover:underline no-underline"
                  >
                    {data.problem_id}
                  </a>
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("taskDetail.metaRound")}
                </div>
                <div className="mt-1 font-mono-tabular text-[13px] font-medium text-[var(--fg-primary)]">
                  #{data.round}
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("taskDetail.metaOutcome")}
                </div>
                <div className="mt-1 font-mono-tabular text-[13px] text-[var(--fg-primary)]">
                  {data.outcome || "-"}
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("taskDetail.metaProver")}
                </div>
                <div className="mt-1 font-mono-tabular text-[12px] text-[var(--fg-primary)] truncate" title={proverLabel}>
                  {proverLabel}
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("taskDetail.metaAlive")}
                </div>
                <div className="mt-1 inline-flex items-center gap-1.5 font-mono-tabular text-[12px]">
                  <span
                    aria-hidden="true"
                    className={[
                      "h-2 w-2 rounded-full",
                      data.alive ? "bg-[var(--status-ok-fg)] animate-pulse" : "bg-[var(--fg-muted)]/60",
                    ].join(" ")}
                  />
                  <span className={data.alive ? "text-[var(--status-ok-fg)]" : "text-[var(--fg-secondary)]"}>
                    {data.alive ? t("common.yes") : t("common.no")}
                  </span>
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("taskDetail.metaCrashes")}
                </div>
                <div className="mt-1 font-mono-tabular text-[13px]">
                  {data.crash_count > 0 ? (
                    <span className="inline-flex items-center rounded border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--status-err-fg)]">
                      {data.crash_count}
                    </span>
                  ) : (
                    <span className="text-[var(--fg-muted)]">0</span>
                  )}
                </div>
              </div>
            </div>

            {/* Conditional Secondary Metadata Row: pause_reason, resume_stage/after, linked submission */}
            {data.pause_reason || data.resume_stage || data.resume_after || data.submission ? (
              <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-3 text-[12px]">
                {data.pause_reason ? (
                  <div className="inline-flex items-center gap-1.5 rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)]/40 px-2 py-1 text-[var(--status-warn-fg)]">
                    <span className="font-semibold">{t("taskDetail.metaPauseReason")}:</span>
                    <span className="font-mono-tabular">{data.pause_reason}</span>
                  </div>
                ) : null}

                {data.resume_stage || data.resume_after ? (
                  <div className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2 py-1 font-mono-tabular text-[var(--fg-secondary)]">
                    <span className="font-sans font-medium text-[var(--fg-muted)]">{t("taskDetail.metaResume")}:</span>
                    <span>{[data.resume_stage, data.resume_after ? formatTimestamp(data.resume_after) : null].filter(Boolean).join(" · ")}</span>
                  </div>
                ) : null}

                {data.submission ? (
                  <div className="inline-flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInspectSubmissionId(data.submission!.id)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12px] font-mono-tabular text-[var(--accent-info)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
                    >
                      <GitPullRequest className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {data.submission.pr_number != null
                          ? `PR #${data.submission.pr_number}`
                          : `Submission #${data.submission.id}`}
                      </span>
                      <StatusBadge value={data.submission.pr_state} />
                    </button>
                    {data.submission.pr_url ? (
                      <a
                        href={data.submission.pr_url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={t("common.openExternal")}
                        className="inline-flex items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                    {proofLinks ? (
                      <>
                        <a
                          href={proofLinks.mainLeanUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono-tabular text-[var(--accent-info)] hover:bg-[var(--bg-elevated)] no-underline"
                        >
                          <span>{t("prSheet.viewMainLean")}</span>
                          <ExternalLink className="h-3 w-3 opacity-75" />
                        </a>
                        <a
                          href={proofLinks.reportTexUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono-tabular text-[var(--accent-info)] hover:bg-[var(--bg-elevated)] no-underline"
                        >
                          <span>{t("prSheet.viewReportTex")}</span>
                          <ExternalLink className="h-3 w-3 opacity-75" />
                        </a>
                        <a
                          href={proofLinks.reportPdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono-tabular text-[var(--accent-info)] hover:bg-[var(--bg-elevated)] no-underline"
                        >
                          <span>{t("prSheet.viewReportPdf")}</span>
                          <ExternalLink className="h-3 w-3 opacity-75" />
                        </a>
                        {proofLinks.commitUrl ? (
                          <a
                            href={proofLinks.commitUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono-tabular text-[var(--accent-info)] hover:bg-[var(--bg-elevated)] no-underline"
                          >
                            <span>{t("prSheet.viewCommit")}</span>
                            <ExternalLink className="h-3 w-3 opacity-75" />
                          </a>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Collapsible Rework Context */}
            {data.rework_context ? (
              <details className="mt-3 pt-3 border-t border-[var(--border-subtle)] group">
                <summary className="flex items-center gap-1.5 cursor-pointer list-none select-none text-[12px] font-semibold text-[var(--fg-primary)]">
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--fg-muted)] transition-transform group-open:rotate-180" />
                  <span>{t("taskDetail.reworkContext")}</span>
                </summary>
                <pre className="mt-2 mb-0 max-h-64 overflow-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[12px] leading-5 font-mono-tabular text-[var(--fg-primary)] whitespace-pre-wrap">
                  {data.rework_context}
                </pre>
              </details>
            ) : null}
          </Card>

          {/* 4-Tab Workspace & Pipeline Inspector */}
          <Tabs
            value={activeTab}
            onValueChange={(next) => setQueryParams({ tab: next === "pipeline" ? null : next }, true)}
            className="flex flex-col gap-4"
          >
            <TabsList className="overflow-x-auto">
              <TabsTrigger value="pipeline">{t("taskDetail.tabPipeline")}</TabsTrigger>
              <TabsTrigger value="artifacts">{t("taskDetail.tabArtifacts")}</TabsTrigger>
              <TabsTrigger value="trace">{t("taskDetail.tabTrace")}</TabsTrigger>
              <TabsTrigger value="events">
                {t("taskDetail.tabEvents")} ({data.events.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="pipeline">
              <RoundPipelineInspector
                rounds={data.rounds}
                selectedRoundN={effectiveRoundN}
                onSelectRound={handleSelectRound}
              />
            </TabsContent>

            <TabsContent value="artifacts">
              <ArtifactExplorerPane taskId={id} />
            </TabsContent>

            <TabsContent value="trace">
              <AgentTracePane taskId={id} initialRunId={urlRunId} highlightStepIdx={urlStepIdx} />
            </TabsContent>

            <TabsContent value="events">
              {/* Structured Recent Task Events Timeline */}
              <Card className="overflow-hidden">
                <CardHeader
                  title={t("taskDetail.eventsTitle")}
                  subtitle={<span className="font-mono-tabular">{data.events.length}</span>}
                />
                {data.events.length === 0 ? (
                  <div className="p-4 text-[13px] text-[var(--fg-secondary)]">{t("taskDetail.eventsEmpty")}</div>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {data.events.map((ev) => {
                      const entries = ev.payload ? Object.entries(ev.payload) : [];
                      const hasComplex =
                        entries.length > 4 || entries.some(([, v]) => typeof v === "object" && v !== null);
                      return (
                        <div key={ev.id} className="px-4 py-2.5 flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)] whitespace-nowrap">
                              {formatTimestamp(ev.ts)}
                            </span>
                            <span className="inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] leading-4 font-semibold font-mono-tabular text-[var(--fg-primary)]">
                              {ev.type}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {entries.slice(0, 4).map(([k, v]) => (
                                <span
                                  key={k}
                                  className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]"
                                >
                                  <span className="text-[var(--fg-muted)]">{k}=</span>
                                  <span className="text-[var(--fg-primary)]">{formatPayloadValue(v)}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                          {hasComplex ? (
                            <details className="text-[11px]">
                              <summary className="cursor-pointer text-[var(--accent-info)] hover:underline select-none w-fit">
                                {t("common.rawJson")}
                              </summary>
                              <pre className="mt-1.5 mb-0 max-h-48 overflow-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 font-mono-tabular text-[11px] text-[var(--fg-primary)]">
                                {JSON.stringify(ev.payload, null, 2)}
                              </pre>
                            </details>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </TabsContent>
          </Tabs>

          {/* Approval Confirmation Dialog */}
          <ConfirmDialog
            open={approveOpen}
            onOpenChange={setApproveOpen}
            title={t("taskDetail.approveConfirmTitle")}
            description={t("taskDetail.approveConfirmDesc", {
              problemId: data.problem_id,
              taskShort: data.id.slice(0, 8),
              round: data.round,
              mode: dryRunModeLabel,
            })}
            confirmLabel={t("taskDetail.approveConfirmAction")}
            busy={approving}
            onConfirm={handleConfirmApprove}
          />

          {/* Resume Task Confirmation Dialog */}
          <ConfirmDialog
            open={resumeOpen}
            onOpenChange={setResumeOpen}
            title={t("taskDetail.resumeConfirmTitle", { id: data.id.slice(0, 8) })}
            description={t("taskDetail.resumeConfirmDesc")}
            confirmLabel={t("common.confirm")}
            busy={resuming}
            onConfirm={handleConfirmResume}
          />

          {/* Debug Pin / Unpin Task Dialog */}
          <PinTaskDialog
            taskId={id}
            currentPinnedProfile={data.pinned_profile_name ?? null}
            open={pinOpen}
            onOpenChange={setPinOpen}
            onMutated={reload}
          />

          {/* Shared PR Detail Slide-Over Sheet */}
          <PrDetailSheet
            submissionId={inspectSubmissionId}
            onSelectSubmission={(nextId) => setInspectSubmissionId(nextId)}
            onClose={() => setInspectSubmissionId(null)}
            onMutated={reload}
          />
        </>
      ) : null}
    </section>
  );
}
