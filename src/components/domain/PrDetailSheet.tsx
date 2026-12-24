import { AlertTriangle, CheckCircle2, ExternalLink, GitBranch, GitCommit, FolderOpen, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { useI18n } from "../../i18n/I18nContext";
import type { PrDetailPayload } from "../../types";
import { buildGithubProofLinks } from "../../utils/githubLinks";
import { Button } from "../ui/Button";
import { CopyButton } from "../ui/CopyButton";
import { Sheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/ToastProvider";
import { MarkdownMath } from "./MarkdownMath";
import { StatusBadge } from "./StatusBadge";

export interface PrDetailSheetProps {
  submissionId: number | null;
  onSelectSubmission?: (id: number) => void;
  onClose: () => void;
  onMutated?: () => void;
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").slice(0, 16) + "Z";
}

export function PrDetailSheet({ submissionId, onSelectSubmission, onClose, onMutated }: PrDetailSheetProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const [unlocking, setUnlocking] = useState(false);
  const [unlockLimit, setUnlockLimit] = useState("");

  const path = submissionId !== null ? `prs/${submissionId}` : null;
  const { data, error, initialLoading, reload } = useResource<PrDetailPayload>(path);
  const configRes = useResource<Record<string, unknown>>(submissionId !== null ? "config" : null);

  useEffect(() => {
    setUnlockLimit("");
  }, [submissionId]);

  const proofLinks = useMemo(() => {
    if (!data) return null;
    const cfg = configRes.data;
    const forkRepo = typeof cfg?.fork_repo === "string" ? cfg.fork_repo : null;
    const upstreamRepo = typeof cfg?.upstream_repo === "string" ? cfg.upstream_repo : null;
    return buildGithubProofLinks({
      forkRepo,
      upstreamRepo,
      prUrl: data.pr_url,
      branch: data.branch,
      commitSha: data.commit_sha,
      submissionDir: data.submission_dir,
      problemId: data.problem_id,
    });
  }, [data, configRes.data]);

  const sortedHistory = useMemo(() => {
    if (!data?.history) return [];
    return [...data.history].sort((a, b) => a.attempt_no - b.attempt_no);
  }, [data?.history]);

  async function handleUnlockRework() {
    if (!data?.problem_id || unlocking) return;
    setUnlocking(true);
    try {
      const trimmed = unlockLimit.trim();
      const parsedLimit = trimmed !== "" ? Number(trimmed) : null;
      const payload =
        parsedLimit !== null && Number.isFinite(parsedLimit) && parsedLimit >= 1
          ? { limit: Math.floor(parsedLimit) }
          : {};
      await api("POST", `problems/${data.problem_id}/rework/unlock`, payload);
      pushToast({
        title: t("toast.reworkUnlocked", { id: data.problem_id }),
        tone: "ok",
      });
      setUnlockLimit("");
      reload();
      onMutated?.();
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({
        title: t("toast.actionFailed"),
        description: apiErr.detail || apiErr.code,
        tone: "err",
      });
    } finally {
      setUnlocking(false);
    }
  }

  const sheetTitle = data
    ? data.pr_number != null
      ? t("prSheet.prTitle", { number: data.pr_number })
      : t("prSheet.submissionTitle", { id: data.id })
    : submissionId !== null
      ? t("prSheet.submissionTitle", { id: submissionId })
      : "";

  const sheetSubtitle = data ? (
    <span className="inline-flex flex-wrap items-center gap-2 font-mono-tabular">
      <StatusBadge value={data.pr_state} showRawInZh />
      <span>{t("prSheet.attempt", { n: data.attempt_no })}</span>
      {data.problem_id ? (
        <a
          href={`#/problems/${data.problem_id}`}
          onClick={onClose}
          className="text-[var(--accent-info)] hover:underline"
        >
          {data.problem_id}
        </a>
      ) : null}
    </span>
  ) : undefined;

  const headerActions = data?.pr_url ? (
    <a
      href={data.pr_url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12px] leading-4 font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] no-underline"
    >
      <span>{t("common.openExternal")}</span>
      <ExternalLink className="h-3 w-3" />
    </a>
  ) : undefined;

  return (
    <Sheet
      open={submissionId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={sheetTitle}
      subtitle={sheetSubtitle}
      headerActions={headerActions}
    >
      {initialLoading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : error && !data ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] p-4 text-[13px] text-[var(--status-err-fg)]"
        >
          <div className="font-semibold">{t("common.errorTitle")}</div>
          <p className="mt-1 mb-3 text-[12px] opacity-90">{error.detail || error.code}</p>
          <Button variant="secondary" size="sm" onClick={reload}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t("common.retry")}
          </Button>
        </div>
      ) : data ? (
        <div className="flex flex-col gap-5">
          {/* Section 1: Header & Git Metadata */}
          <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                {data.problem_id ? (
                  <a
                    href={`#/problems/${data.problem_id}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono-tabular text-[var(--accent-info)] hover:border-[var(--border-strong)] no-underline"
                  >
                    {t("prs.colProblem")}: {data.problem_id}
                  </a>
                ) : null}
                <a
                  href={`#/tasks/${data.task_id}`}
                  onClick={onClose}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono-tabular text-[var(--accent-info)] hover:border-[var(--border-strong)] no-underline"
                >
                  {t("tasks.colTask")}: {data.task_id.slice(0, 8)}
                </a>
              </div>
              <span className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                {formatTimestamp(data.created_at)}
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-[var(--fg-muted)]" />
                  <span className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)] shrink-0">
                    {t("prSheet.branch")}
                  </span>
                  <code className="truncate text-[12px] font-mono-tabular text-[var(--fg-primary)]">
                    {data.branch}
                  </code>
                </div>
                <CopyButton value={data.branch} />
              </div>

              {data.commit_sha ? (
                <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <GitCommit className="h-3.5 w-3.5 shrink-0 text-[var(--fg-muted)]" />
                    <span className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)] shrink-0">
                      {t("prSheet.commitSha")}
                    </span>
                    <code className="truncate text-[12px] font-mono-tabular text-[var(--fg-primary)]">
                      {data.commit_sha}
                    </code>
                  </div>
                  <CopyButton value={data.commit_sha} />
                </div>
              ) : null}

              {data.submission_dir ? (
                <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[var(--fg-muted)]" />
                    <span className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)] shrink-0">
                      {t("prSheet.submissionDir")}
                    </span>
                    <code className="truncate text-[12px] font-mono-tabular text-[var(--fg-primary)]">
                      {data.submission_dir}
                    </code>
                  </div>
                  <CopyButton value={data.submission_dir} />
                </div>
              ) : null}
            </div>

            {proofLinks ? (
              <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("prSheet.proofFilesTitle")}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={proofLinks.mainLeanUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[12px] font-mono-tabular text-[var(--accent-info)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] no-underline"
                  >
                    <span>{t("prSheet.viewMainLean")}</span>
                    <ExternalLink className="h-3 w-3 opacity-75" />
                  </a>
                  <a
                    href={proofLinks.reportTexUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[12px] font-mono-tabular text-[var(--accent-info)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] no-underline"
                  >
                    <span>{t("prSheet.viewReportTex")}</span>
                    <ExternalLink className="h-3 w-3 opacity-75" />
                  </a>
                  <a
                    href={proofLinks.reportPdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[12px] font-mono-tabular text-[var(--accent-info)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] no-underline"
                  >
                    <span>{t("prSheet.viewReportPdf")}</span>
                    <ExternalLink className="h-3 w-3 opacity-75" />
                  </a>
                  {proofLinks.commitUrl ? (
                    <a
                      href={proofLinks.commitUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[12px] font-mono-tabular text-[var(--accent-info)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] no-underline"
                    >
                      <span>{t("prSheet.viewCommit")}</span>
                      <ExternalLink className="h-3 w-3 opacity-75" />
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>

          {/* Section 2: AI Rejection Diagnosis */}
          {data.rejection ? (
            <section className="rounded-lg border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)]/30 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[var(--status-warn-fg)] shrink-0" />
                  <h3 className="m-0 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
                    {t("prSheet.rejectionTitle")}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge value={data.rejection.status} showRawInZh />
                  {data.rejection.kind ? (
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]">
                      {data.rejection.kind}
                    </span>
                  ) : null}
                  {data.rejection.category ? (
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-primary)]">
                      {data.rejection.category}
                    </span>
                  ) : null}
                </div>
              </div>

              {data.rejection.summary ? (
                <p className="mt-2.5 mb-0 text-[13px] leading-5 text-[var(--fg-primary)]">
                  {data.rejection.summary}
                </p>
              ) : null}

              {data.rejection.action_items.length > 0 ? (
                <div className="mt-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("prSheet.actionItems")}
                  </div>
                  <ul className="mt-1.5 mb-0 pl-0 list-none flex flex-col gap-1.5">
                    {data.rejection.action_items.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] leading-[18px] text-[var(--fg-primary)]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[var(--status-warn-fg)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {data.rejection.status === "exhausted" && data.problem_id ? (
                <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-2">
                  <input
                    type="number"
                    min="1"
                    aria-label={t("prSheet.unlockLimitPlaceholder")}
                    placeholder={t("prSheet.unlockLimitPlaceholder")}
                    value={unlockLimit}
                    disabled={unlocking}
                    onChange={(e) => setUnlockLimit(e.target.value)}
                    className="h-8 w-44 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                  />
                  <Button variant="primary" size="sm" disabled={unlocking} onClick={handleUnlockRework}>
                    {unlocking ? t("common.saving") : t("problemDetail.unlockRework")}
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* Section 3: Same-Problem Attempt History Chain */}
          <section>
            <h3 className="m-0 mb-2 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
              {t("prSheet.historyTitle", { count: sortedHistory.length })}
            </h3>
            {sortedHistory.length === 0 ? (
              <p className="m-0 text-[12px] text-[var(--fg-secondary)]">{t("prSheet.noHistory")}</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {sortedHistory.map((h) => {
                  const isCurrent = h.id === submissionId;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        if (!isCurrent) onSelectSubmission?.(h.id);
                      }}
                      aria-current={isCurrent ? "true" : undefined}
                      className={[
                        "w-full flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors cursor-pointer",
                        isCurrent
                          ? "border-[var(--accent-info)] bg-[var(--status-info-bg)]/40"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]",
                      ].join(" ")}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-tabular text-[12px] font-medium text-[var(--fg-primary)] truncate">
                          {`#${h.attempt_no} · PR #${h.pr_number ?? h.id}`}
                        </span>
                        <StatusBadge value={h.pr_state} />
                      </div>
                      <span className="text-[11px] font-mono-tabular text-[var(--fg-muted)] shrink-0">
                        {formatTimestamp(h.created_at)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section 4: GitHub Reviews & Comments */}
          <section>
            <h3 className="m-0 mb-2 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
              {t("prSheet.commentsTitle", { count: data.pr_comments.length })}
            </h3>
            {data.pr_comments.length === 0 ? (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 px-3.5 py-4 text-[12px] text-[var(--fg-secondary)]">
                {t("prSheet.noComments")}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {data.pr_comments.map((comment, idx) => (
                  <article
                    key={idx}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-semibold font-mono-tabular text-[var(--fg-primary)]">
                          @{comment.author || "unknown"}
                        </span>
                        <StatusBadge value={comment.state || comment.type || "comment"} />
                      </div>
                      <span className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                        {formatTimestamp(comment.created_at)}
                      </span>
                    </div>
                    <div className="p-3">
                      <MarkdownMath content={comment.body || ""} />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </Sheet>
  );
}
