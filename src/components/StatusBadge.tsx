interface StatusBadgeProps {
  value: string | null | undefined;
}

const OK_VALUES = new Set(["ok", "none", "merged", "SUBMITTED", "done", "open", "available", "active"]);
const WARN_VALUES = new Set([
  "drain",
  "PROVING",
  "CHECKING",
  "REVIEWING",
  "READY_TO_SUBMIT",
  "QUEUED",
  "in_progress",
  "ready_to_submit",
  "submitted",
  "pending",
  "reworking",
  "PAUSED_QUOTA",
  "PAUSED_MANUAL",
]);
const ERR_VALUES = new Set([
  "stop",
  "closed",
  "pr_closed",
  "resubmit_exhausted",
  "exhausted",
  "failed",
  "reason_unknown",
  "CRASHED",
  "FAILED_CRASH",
  "FAILED_BUDGET",
  "ABORTED",
  "UNPROVABLE",
  "unprovable",
]);

export function StatusBadge({ value }: StatusBadgeProps) {
  const label = value || "-";
  let tone = "badge-neutral";
  if (OK_VALUES.has(label)) tone = "badge-ok";
  else if (ERR_VALUES.has(label)) tone = "badge-err";
  else if (WARN_VALUES.has(label)) tone = "badge-warn";
  return <span className={`badge ${tone}`}>{label}</span>;
}
