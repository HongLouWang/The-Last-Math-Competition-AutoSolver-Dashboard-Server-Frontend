import { CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import { useMemo } from "react";
import { CopyButton } from "../../components/ui/CopyButton";
import { useI18n } from "../../i18n/I18nContext";
import type { ReviewIssueItem, ReviewerVerdictPayload } from "../../types";

export interface ReviewVerdictPaneProps {
  verdict: ReviewerVerdictPayload | Record<string, unknown> | null | undefined;
  reviewerModel?: string | null;
  reviewerProvider?: string | null;
}

const SEVERITY_ORDER: Record<string, number> = {
  blocker: 0,
  major: 1,
  minor: 2,
};

function isReviewerVerdict(
  value: ReviewerVerdictPayload | Record<string, unknown> | null | undefined
): value is ReviewerVerdictPayload {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.pass === "boolean" ||
    typeof v.passed === "boolean" ||
    typeof v.compiled === "boolean" ||
    typeof v.semantic_match === "boolean" ||
    typeof v.format_ok === "boolean"
  );
}

function GatePill({ label, value }: { label: string; value: boolean | undefined }) {
  const tone =
    value === true
      ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-fg)]/30"
      : value === false
        ? "bg-[var(--status-err-bg)] text-[var(--status-err-fg)] border-[var(--status-err-fg)]/30"
        : "bg-[var(--status-muted-bg)] text-[var(--status-muted-fg)] border-[var(--border-subtle)]";

  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[12px] leading-4 font-medium font-mono-tabular",
        tone,
      ].join(" ")}
    >
      {value === true ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : value === false ? (
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}

function severityClasses(severity: string): { card: string; badge: string; label: string } {
  const norm = severity.toLowerCase();
  if (norm === "blocker") {
    return {
      card: "border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)]/30",
      badge: "bg-[var(--status-err-bg)] text-[var(--status-err-fg)] border-[var(--status-err-fg)]/35",
      label: "BLOCKER",
    };
  }
  if (norm === "major") {
    return {
      card: "border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)]/30",
      badge: "bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)] border-[var(--status-warn-fg)]/35",
      label: "MAJOR",
    };
  }
  return {
    card: "border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40",
    badge: "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-fg)]/30",
    label: norm.toUpperCase() || "MINOR",
  };
}

export function ReviewVerdictPane({ verdict, reviewerModel, reviewerProvider }: ReviewVerdictPaneProps) {
  const { t } = useI18n();

  const sortedIssues = useMemo<ReviewIssueItem[]>(() => {
    if (!isReviewerVerdict(verdict) || !Array.isArray(verdict.issues)) return [];
    return [...verdict.issues].sort((a, b) => {
      const rankA = SEVERITY_ORDER[(a.severity || "").toLowerCase()] ?? 99;
      const rankB = SEVERITY_ORDER[(b.severity || "").toLowerCase()] ?? 99;
      return rankA - rankB;
    });
  }, [verdict]);

  const modelLabel = [reviewerProvider, reviewerModel].filter(Boolean).join(" / ");

  if (!verdict) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-4">
        <div className="text-[13px] font-semibold text-[var(--fg-primary)]">{t("taskDetail.reviewTitle")}</div>
        <p className="mt-2 mb-0 text-[12px] text-[var(--fg-secondary)]">{t("taskDetail.reviewEmpty")}</p>
      </div>
    );
  }

  if (!isReviewerVerdict(verdict)) {
    const raw = JSON.stringify(verdict, null, 2);
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
          <h3 className="m-0 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
            {t("taskDetail.reviewTitle")}
          </h3>
          <CopyButton value={raw} />
        </div>
        <pre className="mt-3 mb-0 max-h-72 overflow-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[12px] leading-5 font-mono-tabular text-[var(--fg-primary)]">
          {raw}
        </pre>
      </div>
    );
  }

  const passed = typeof verdict.pass === "boolean" ? verdict.pass : verdict.passed;

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 px-3.5 py-2.5">
        <h3 className="m-0 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
          {t("taskDetail.reviewTitle")}
        </h3>
        {modelLabel ? (
          <span className="text-[11px] font-mono-tabular text-[var(--fg-secondary)]">{modelLabel}</span>
        ) : null}
      </div>

      <div className="p-3.5 flex flex-col gap-3.5">
        {/* 4 Boolean Gate Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <GatePill label={t("taskDetail.gatePass")} value={passed} />
          <GatePill label={t("taskDetail.gateCompiled")} value={verdict.compiled} />
          <GatePill label={t("taskDetail.gateSemantic")} value={verdict.semantic_match} />
          <GatePill label={t("taskDetail.gateFormat")} value={verdict.format_ok} />
        </div>

        {/* Summary */}
        {verdict.summary ? (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
              {t("taskDetail.reviewSummary")}
            </div>
            <p className="mt-1 mb-0 text-[13px] leading-5 text-[var(--fg-primary)] whitespace-pre-wrap">
              {verdict.summary}
            </p>
          </div>
        ) : null}

        {/* Graded Issues */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
            {t("taskDetail.reviewIssues", { count: sortedIssues.length })}
          </div>

          {sortedIssues.length === 0 ? (
            <p className="mt-1.5 mb-0 text-[12px] text-[var(--fg-secondary)]">{t("taskDetail.reviewNoIssues")}</p>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              {sortedIssues.map((issue, idx) => {
                const styles = severityClasses(issue.severity);
                return (
                  <div key={`${issue.location}-${idx}`} className={`rounded-md border p-2.5 ${styles.card}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] leading-4 font-semibold font-mono-tabular ${styles.badge}`}
                      >
                        {styles.label}
                      </span>
                      {issue.location ? (
                        <code className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-primary)]">
                          {issue.location}
                        </code>
                      ) : null}
                    </div>
                    <p className="mt-1.5 mb-0 text-[13px] leading-[19px] text-[var(--fg-primary)]">
                      {issue.description}
                    </p>
                    {issue.fix_hint ? (
                      <div className="mt-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] leading-[18px] text-[var(--fg-secondary)]">
                        <span className="font-semibold text-[var(--fg-primary)]">{t("taskDetail.fixHint")}: </span>
                        <span>{issue.fix_hint}</span>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
