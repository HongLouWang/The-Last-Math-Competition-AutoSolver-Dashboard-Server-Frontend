import { useI18n } from "../../i18n/I18nContext";

export interface StatusBadgeProps {
  value: string | null | undefined;
  showRawInZh?: boolean;
  className?: string;
}

type StatusTone = "ready" | "ok" | "info" | "warn" | "err" | "muted";

const READY_VALUES = new Set(["READY_TO_SUBMIT", "ready_to_submit"]);
const OK_VALUES = new Set([
  "ok",
  "none",
  "merged",
  "SUBMITTED",
  "done",
  "available",
  "active",
  "proven",
  "ACCEPTED",
  "APPROVED",
  "easy",
]);
const INFO_VALUES = new Set([
  "PROVING",
  "CHECKING",
  "REVIEWING",
  "QUEUED",
  "in_progress",
  "open",
  "submitted",
  "RUNNING",
  "COMMENTED",
]);
const WARN_VALUES = new Set([
  "drain",
  "pending",
  "reworking",
  "PAUSED_QUOTA",
  "PAUSED_MANUAL",
  "cooldown",
  "disproven",
  "CHANGES_REQUESTED",
  "medium",
  "hard",
]);
const ERR_VALUES = new Set([
  "stop",
  "closed",
  "pr_closed",
  "resubmit_exhausted",
  "exhausted",
  "failed",
  "FAILED",
  "CHECK_FAILED",
  "REJECTED",
  "reason_unknown",
  "CRASHED",
  "FAILED_CRASH",
  "FAILED_BUDGET",
  "ABORTED",
  "needs_reauth",
  "very_hard",
]);

function resolveTone(raw: string): StatusTone {
  if (READY_VALUES.has(raw)) return "ready";
  if (OK_VALUES.has(raw)) return "ok";
  if (INFO_VALUES.has(raw)) return "info";
  if (WARN_VALUES.has(raw)) return "warn";
  if (ERR_VALUES.has(raw)) return "err";
  return "muted";
}

const TONE_CLASSES: Record<StatusTone, string> = {
  ready:
    "bg-[var(--status-ready-bg)] text-[var(--status-ready-fg)] border-[var(--status-ready-fg)]/35",
  ok: "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-fg)]/25",
  info: "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-fg)]/25",
  warn: "bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)] border-[var(--status-warn-fg)]/30",
  err: "bg-[var(--status-err-bg)] text-[var(--status-err-fg)] border-[var(--status-err-fg)]/30",
  muted:
    "bg-[var(--status-muted-bg)] text-[var(--status-muted-fg)] border-[var(--border-subtle)]",
};

export function StatusBadge({ value, showRawInZh = false, className = "" }: StatusBadgeProps) {
  const { locale, formatEnum } = useI18n();
  const formatted = formatEnum(value);
  const tone = resolveTone(formatted.raw);

  return (
    <span
      title={formatted.raw}
      className={[
        "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[12px] leading-4 font-medium font-mono-tabular whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span>{formatted.label}</span>
      {locale === "zh" && showRawInZh && formatted.isTranslated ? (
        <>
          <span className="opacity-50">·</span>
          <span className="opacity-85">{formatted.raw}</span>
        </>
      ) : null}
    </span>
  );
}
