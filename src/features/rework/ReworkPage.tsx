import { RefreshCw, Save, Unlock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { useHashRoute } from "../../app/router";
import { PrDetailSheet } from "../../components/domain/PrDetailSheet";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { Switch } from "../../components/ui/Switch";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type { Paged, ReworkSettingsPayload, SubmissionSummary } from "../../types";

export function ReworkPage() {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const { searchParams, setQueryParams } = useHashRoute();

  const rework = useResource<ReworkSettingsPayload>("rework/settings");
  const prs = useResource<Paged<SubmissionSummary>>("prs?limit=50");

  const rawInspect = searchParams.get("inspect_pr");
  const inspectPrId = rawInspect && /^\d+$/.test(rawInspect) ? Number(rawInspect) : null;

  const [enabled, setEnabled] = useState(true);
  const [mode, setMode] = useState<string>("manual");
  const [detect, setDetect] = useState<"closed" | "changes_requested" | "both">("closed");
  const [strategy, setStrategy] = useState<"new_pr" | "update_or_new" | "reopen">("new_pr");
  const [maxSubs, setMaxSubs] = useState(10);
  const [pollMin, setPollMin] = useState(10);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);

  useEffect(() => {
    if (rework.data) {
      const s = rework.data.settings;
      setEnabled(s.enabled);
      setMode(s.mode ?? "");
      setDetect(s.detect);
      setStrategy(s.resubmit_strategy);
      setMaxSubs(s.max_submissions_per_problem);
      setPollMin(s.poll_minutes);
    }
  }, [rework.data]);

  async function saveSettings() {
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await api("PUT", "config", {
        patch: {
          "rework.enabled": enabled,
          "rework.mode": mode === "" ? null : mode,
          "rework.detect": detect,
          "rework.resubmit_strategy": strategy,
          "rework.max_submissions_per_problem": Number(maxSubs),
          "rework.poll_minutes": Number(pollMin),
        },
      });
      setMsg("Rework settings saved.");
      pushToast({ title: t("toast.reworkSaved"), tone: "ok" });
      rework.reload();
    } catch (e) {
      const detail = e instanceof ApiError ? `${e.code}: ${e.detail}` : String(e);
      setErr(detail);
      pushToast({ title: t("toast.actionFailed"), description: detail, tone: "err" });
    } finally {
      setSaving(false);
    }
  }

  async function unlockProblem(problemId: string) {
    setUnlockingId(problemId);
    setMsg(null);
    setErr(null);
    try {
      await api("POST", `problems/${problemId}/rework/unlock`, {});
      setMsg(`Unlocked problem ${problemId}`);
      pushToast({ title: t("toast.reworkUnlocked", { id: problemId }), tone: "ok" });
      rework.reload();
      prs.reload();
    } catch (e) {
      const detail = e instanceof ApiError ? `${e.code}: ${e.detail}` : String(e);
      setErr(detail);
      pushToast({ title: t("toast.actionFailed"), description: detail, tone: "err" });
    } finally {
      setUnlockingId(null);
    }
  }

  function openInspect(id: number) {
    setQueryParams({ inspect_pr: id });
  }

  function closeInspect() {
    setQueryParams({ inspect_pr: null });
  }

  const rejectedPrs = useMemo(
    () => (prs.data?.items ?? []).filter((p) => p.rejection != null),
    [prs.data]
  );

  const rejectionEntries = useMemo(
    () => Object.entries(rework.data?.rejections ?? {}),
    [rework.data]
  );

  const columns = useMemo<TableColumn<SubmissionSummary>[]>(
    () => [
      {
        key: "problem",
        header: t("rework.colProblem"),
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
        key: "pr",
        header: t("rework.colPr"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (pr) => <span>#{pr.pr_number ?? pr.id}</span>,
      },
      {
        key: "status",
        header: t("rework.colStatus"),
        render: (pr) => <StatusBadge value={pr.rejection?.status} />,
      },
      {
        key: "category",
        header: t("rework.colCategory"),
        render: (pr) =>
          pr.rejection?.category ? (
            <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[12px] font-mono-tabular text-[var(--fg-secondary)]">
              {pr.rejection.category}
            </span>
          ) : (
            <span className="text-[var(--fg-muted)]">-</span>
          ),
      },
      {
        key: "summary",
        header: t("rework.colSummary"),
        className: "max-w-[360px]",
        render: (pr) => (
          <span className="text-[12px] text-[var(--fg-secondary)] line-clamp-2">
            {pr.rejection?.summary || "-"}
          </span>
        ),
      },
      {
        key: "actions",
        header: t("rework.colActions"),
        align: "right",
        className: "whitespace-nowrap",
        render: (pr) => (
          <div className="inline-flex items-center justify-end gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => openInspect(pr.id)}>
              {t("common.details")}
            </Button>
            {pr.rejection?.status === "exhausted" && pr.problem_id ? (
              <Button
                variant="primary"
                size="sm"
                disabled={unlockingId === pr.problem_id}
                onClick={() => unlockProblem(pr.problem_id!)}
              >
                <Unlock className="h-3 w-3" />
                {t("rework.unlock")}
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [t, unlockingId]
  );

  return (
    <section className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">{t("rework.title")}</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              rework.reload();
              prs.reload();
            }}
            disabled={rework.isRefreshing || prs.isRefreshing}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${rework.isRefreshing || prs.isRefreshing ? "animate-spin" : ""}`}
            />
            {t("telemetry.refresh")}
          </Button>
          <Button variant="primary" size="sm" disabled={saving || !rework.data} onClick={saveSettings}>
            <Save className="h-3.5 w-3.5" />
            {saving ? t("common.saving") : t("rework.saveSettings")}
          </Button>
        </div>
      </div>

      {/* Feedback banners */}
      {msg ? (
        <div className="rounded-lg border border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] px-4 py-2.5 text-[13px] text-[var(--status-ok-fg)]">
          {msg}
        </div>
      ) : null}
      {err ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-2.5 text-[13px] text-[var(--status-err-fg)]"
        >
          {err}
        </div>
      ) : null}
      {rework.error && !rework.data ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
        >
          <span>{rework.error.detail || rework.error.code}</span>
          <Button variant="secondary" size="sm" onClick={rework.reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : null}

      {/* Top Rejection Status KPI Summary Strip */}
      {rework.initialLoading && !rework.data ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : rework.data ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label={t("rework.rejectionsSummaryTitle")}>
          {rejectionEntries.length === 0 ? (
            <Card className="col-span-full px-4 py-3 text-[13px] text-[var(--fg-secondary)]">
              {t("rework.trackedEmpty")}
            </Card>
          ) : (
            rejectionEntries.map(([statusKey, count]) => (
              <Card key={statusKey} className="px-4 py-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge value={statusKey} />
                </div>
                <div className="text-[24px] leading-[30px] font-semibold font-mono-tabular text-[var(--fg-primary)]">
                  {count}
                </div>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {/* Grouped 6-Field Policy Form */}
      {rework.data ? (
        <Card>
          <CardHeader title={t("rework.policyTitle")} />
          <CardBody className="p-0 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 border-t-0">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)] md:border-r">
              <div>
                <div className="text-[13px] font-medium text-[var(--fg-primary)]">{t("rework.fieldEnabled")}</div>
                <code className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">rework.enabled</code>
              </div>
              <Switch
                aria-label="Rework enabled"
                checked={enabled}
                disabled={saving}
                onCheckedChange={setEnabled}
              />
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
              <div>
                <div className="text-[13px] font-medium text-[var(--fg-primary)]">
                  {t("rework.fieldApprovalMode")}
                </div>
                <code className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">rework.mode</code>
              </div>
              <select
                aria-label="Rework approval mode"
                value={mode}
                disabled={saving}
                onChange={(e) => setMode(e.target.value)}
                className="h-8 min-w-[160px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
              >
                <option value="">Follow submit.mode</option>
                <option value="manual">manual</option>
                <option value="auto">auto</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)] md:border-r">
              <div>
                <div className="text-[13px] font-medium text-[var(--fg-primary)]">{t("rework.fieldDetect")}</div>
                <code className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">rework.detect</code>
              </div>
              <select
                aria-label={t("rework.fieldDetect")}
                value={detect}
                disabled={saving}
                onChange={(e) => setDetect(e.target.value as "closed" | "changes_requested" | "both")}
                className="h-8 min-w-[160px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
              >
                <option value="closed">closed</option>
                <option value="changes_requested">changes_requested</option>
                <option value="both">both</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
              <div>
                <div className="text-[13px] font-medium text-[var(--fg-primary)]">{t("rework.fieldStrategy")}</div>
                <code className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                  rework.resubmit_strategy
                </code>
              </div>
              <select
                aria-label={t("rework.fieldStrategy")}
                value={strategy}
                disabled={saving}
                onChange={(e) => setStrategy(e.target.value as "new_pr" | "update_or_new" | "reopen")}
                className="h-8 min-w-[160px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
              >
                <option value="new_pr">new_pr</option>
                <option value="update_or_new">update_or_new</option>
                <option value="reopen">reopen</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b md:border-b-0 border-[var(--border-subtle)] md:border-r">
              <div>
                <div className="text-[13px] font-medium text-[var(--fg-primary)]">
                  {t("rework.fieldMaxSubmissions")}
                </div>
                <code className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                  rework.max_submissions_per_problem
                </code>
              </div>
              <input
                type="number"
                min="1"
                aria-label={t("rework.fieldMaxSubmissions")}
                value={maxSubs}
                disabled={saving}
                onChange={(e) => setMaxSubs(Number(e.target.value))}
                className="h-8 w-28 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
              />
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <div className="text-[13px] font-medium text-[var(--fg-primary)]">
                  {t("rework.fieldPollMinutes")}
                </div>
                <code className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">rework.poll_minutes</code>
              </div>
              <input
                type="number"
                min="1"
                aria-label={t("rework.fieldPollMinutes")}
                value={pollMin}
                disabled={saving}
                onChange={(e) => setPollMin(Number(e.target.value))}
                className="h-8 w-28 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
              />
            </div>
          </CardBody>
        </Card>
      ) : null}

      {/* Tracked Rejections Table */}
      <Card className="overflow-hidden">
        <CardHeader title={`${t("rework.trackedTitle")} (${rejectedPrs.length})`} />
        {prs.initialLoading && !prs.data ? (
          <CardBody className="flex flex-col gap-2.5">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardBody>
        ) : (
          <ResponsiveTable
            rows={rejectedPrs}
            rowKey={(pr) => pr.id}
            columns={columns}
            emptyMessage={t("rework.trackedEmpty")}
            renderMobileCard={(pr) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono-tabular text-[13px]">
                    {pr.problem_id ? (
                      <a href={`#/problems/${pr.problem_id}`} className="text-[var(--accent-info)] no-underline">
                        {`#${pr.problem_id}`}
                      </a>
                    ) : (
                      <span>-</span>
                    )}
                    <span className="text-[var(--fg-secondary)]">PR #{pr.pr_number ?? pr.id}</span>
                  </div>
                  <StatusBadge value={pr.rejection?.status} />
                </div>
                {pr.rejection?.category ? (
                  <span className="self-start rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]">
                    {pr.rejection.category}
                  </span>
                ) : null}
                {pr.rejection?.summary ? (
                  <p className="m-0 text-[12px] text-[var(--fg-secondary)]">{pr.rejection.summary}</p>
                ) : null}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`PR #${pr.pr_number ?? pr.id} ${t("common.details")}`}
                    onClick={() => openInspect(pr.id)}
                  >
                    {t("common.details")}
                  </Button>
                  {pr.rejection?.status === "exhausted" && pr.problem_id ? (
                    <Button
                      variant="primary"
                      size="sm"
                      aria-label={`${t("rework.unlock")} ${pr.problem_id}`}
                      disabled={unlockingId === pr.problem_id}
                      onClick={() => unlockProblem(pr.problem_id!)}
                    >
                      <Unlock className="h-3 w-3" />
                      {t("rework.unlock")}
                    </Button>
                  ) : null}
                </div>
              </div>
            )}
          />
        )}
      </Card>

      <PrDetailSheet
        submissionId={inspectPrId}
        onSelectSubmission={(id) => openInspect(id)}
        onClose={closeInspect}
        onMutated={() => {
          rework.reload();
          prs.reload();
        }}
      />
    </section>
  );
}
