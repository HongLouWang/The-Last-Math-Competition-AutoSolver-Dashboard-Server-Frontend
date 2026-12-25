import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Code2, XCircle } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { useI18n } from "../../i18n/I18nContext";
import type { TriageNotes } from "../../types";

export interface TriageDiagnosticsCardProps {
  score: number | null;
  notes: TriageNotes | null;
  onInspectRun?: (runId: number) => void;
}

export function TriageDiagnosticsCard({ score, notes, onInspectRun }: TriageDiagnosticsCardProps) {
  const { t } = useI18n();
  const [showRaw, setShowRaw] = useState(false);

  const effectiveScore =
    typeof score === "number"
      ? score
      : typeof notes?.score === "number"
        ? notes.score
        : null;
  const clampedPct =
    effectiveScore !== null ? Math.max(0, Math.min(100, Math.round(effectiveScore * 100))) : 0;

  const hasNotes = notes !== null && Object.keys(notes).length > 0;
  const difficulty = typeof notes?.est_difficulty === "string" && notes.est_difficulty ? notes.est_difficulty : null;
  const wellDefined = typeof notes?.well_defined === "boolean" ? notes.well_defined : null;
  const likelyFalse = typeof notes?.likely_false === "boolean" ? notes.likely_false : null;
  const counterexampleHint =
    typeof notes?.small_counterexample_hint === "string" && notes.small_counterexample_hint.trim()
      ? notes.small_counterexample_hint.trim()
      : null;
  const agentRunId = typeof notes?.agent_run_id === "number" ? notes.agent_run_id : null;

  return (
    <Card>
      <CardHeader
        title={t("problemDetail.triageCardTitle")}
        actions={
          hasNotes ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowRaw((v) => !v)}
              aria-expanded={showRaw}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{t("common.rawJson")}</span>
              {showRaw ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </Button>
          ) : undefined
        }
      />
      <CardBody className="flex flex-col gap-3">
        {/* Triage Score Bar */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-[var(--fg-secondary)]">{t("problemDetail.triageScore")}</span>
            <span className="font-mono-tabular font-semibold text-[var(--fg-primary)]">
              {effectiveScore !== null ? effectiveScore.toFixed(2) : "-"}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className={[
                "h-full rounded-full transition-all",
                likelyFalse
                  ? "bg-[var(--status-warn-fg)]"
                  : effectiveScore !== null && effectiveScore >= 0.7
                    ? "bg-[var(--accent-primary)]"
                    : "bg-[var(--accent-info)]",
              ].join(" ")}
              style={{ width: `${effectiveScore !== null ? clampedPct : 0}%` }}
            />
          </div>
        </div>

        {!hasNotes ? (
          <p className="m-0 text-[12px] text-[var(--fg-muted)]">{t("problemDetail.noTriageNotes")}</p>
        ) : (
          <dl className="m-0 flex flex-col gap-2 text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--fg-secondary)]">{t("problemDetail.difficulty")}</dt>
              <dd className="m-0">
                {difficulty ? <StatusBadge value={difficulty} /> : <span className="text-[var(--fg-muted)]">-</span>}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--fg-secondary)]">{t("problemDetail.wellDefined")}</dt>
              <dd className="m-0">
                {wellDefined === true ? (
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--status-ok-fg)]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t("common.yes")}
                  </span>
                ) : wellDefined === false ? (
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--status-err-fg)]">
                    <XCircle className="h-3.5 w-3.5" />
                    {t("common.no")}
                  </span>
                ) : (
                  <span className="text-[var(--fg-muted)]">-</span>
                )}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--fg-secondary)]">{t("problemDetail.likelyFalse")}</dt>
              <dd className="m-0">
                {likelyFalse === true ? (
                  <span className="inline-flex items-center gap-1 rounded border border-[var(--status-warn-fg)]/40 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[12px] font-medium text-[var(--status-warn-fg)]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {t("common.yes")}
                  </span>
                ) : likelyFalse === false ? (
                  <span className="text-[12px] text-[var(--fg-secondary)]">{t("common.no")}</span>
                ) : (
                  <span className="text-[var(--fg-muted)]">-</span>
                )}
              </dd>
            </div>

            {counterexampleHint ? (
              <div className="flex flex-col gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 p-2.5">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  {t("problemDetail.counterexampleHint")}
                </dt>
                <dd className="m-0 text-[12px] leading-[18px] text-[var(--fg-primary)] break-words">
                  {counterexampleHint}
                </dd>
              </div>
            ) : null}

            {agentRunId !== null ? (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--fg-secondary)]">{t("problemDetail.triageRun")}</dt>
                <dd className="m-0 font-mono-tabular text-[12px] text-[var(--fg-primary)]">
                  {onInspectRun ? (
                    <button
                      type="button"
                      title={t("problemDetail.inspectTriageRun")}
                      onClick={() => onInspectRun(agentRunId)}
                      className="font-mono-tabular text-[12px] text-[var(--accent-info)] hover:underline cursor-pointer bg-transparent border-0 p-0"
                    >
                      #{agentRunId}
                    </button>
                  ) : (
                    `#${agentRunId}`
                  )}
                </dd>
              </div>
            ) : null}
          </dl>
        )}

        {showRaw && hasNotes ? (
          <pre className="m-0 max-h-60 overflow-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px] leading-4 font-mono-tabular text-[var(--fg-secondary)]">
            {JSON.stringify(notes, null, 2)}
          </pre>
        ) : null}
      </CardBody>
    </Card>
  );
}
