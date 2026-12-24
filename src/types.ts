export type ThemeMode = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

export function resolveInitialTheme(stored: string | null, systemPrefersLight: boolean): ResolvedTheme {
  if (stored === "light") return "light";
  if (stored === "dark") return "dark";
  if (stored === "system") return systemPrefersLight ? "light" : "dark";
  return "dark";
}

export interface ProbeStatus {
  configured: boolean;
  ok: boolean;
  schema_present?: boolean;
  error_type?: string | null;
}

export interface HealthPayload {
  status: string;
  service: string;
  timestamp_utc: string;
  postgres?: ProbeStatus;
  redis?: ProbeStatus;
}

export interface RunningTaskSummary {
  id: string;
  problem_id: string;
  state: string;
  round: number;
  pause_reason: string | null;
  alive: boolean;
}

export interface StatusPayload {
  effective_pause: "none" | "drain" | "stop";
  config_pause: string;
  redis_pause: string;
  dry_run: boolean;
  problems: Record<string, number>;
  tasks: Record<string, number>;
  running: RunningTaskSummary[];
}

export interface QuotaReading {
  window: string;
  remaining: number;
  reset_at: string | null;
}

export interface QuotaRoleInfo {
  provider: string;
  ok: boolean;
  reason?: string | null;
  error?: string;
  weekly_min?: number;
  five_hour_min?: number;
  readings?: QuotaReading[];
}

export interface QuotaAccountItem {
  name: string;
  provider: string;
  status: string;
  roles: string[];
  active_leases: number;
  max_concurrent: number;
  day_tokens?: number;
  daily_token_limit?: number | null;
  week_tokens?: number;
  weekly_token_limit?: number | null;
  readings: QuotaReading[];
}

export interface QuotaPayload {
  mode: "single_account" | "managed";
  roles?: Record<string, QuotaRoleInfo>;
  accounts?: QuotaAccountItem[];
  slots?: Record<string, number>;
}

export type TriageNotes = {
  id?: string;
  well_defined?: boolean;
  likely_false?: boolean;
  small_counterexample_hint?: string;
  est_difficulty?: "easy" | "medium" | "hard" | "very_hard" | string;
  score?: number;
  agent_run_id?: number;
  missing?: boolean;
} & Record<string, unknown>;

export type ForeignOpenPr = {
  number?: number;
  url?: string;
  author?: string;
  title?: string;
} & Record<string, unknown>;

export interface ProblemListItem {
  id: string;
  local_status: string;
  upstream_status: string;
  first_solver: string | null;
  triage_score: number | null;
  triage_notes: TriageNotes | null;
  unprovable_category: string | null;
  rework_max_submissions: number | null;
  submissions: number;
  foreign_open_prs: ForeignOpenPr[];
  last_synced_at: string | null;
}

export interface RejectionSummary {
  id: number;
  submission_id?: number;
  kind: string;
  category: string | null;
  summary: string | null;
  action_items: string[];
  status: string;
  detected_at: string | null;
}

export interface SubmissionSummary {
  id: number;
  task_id: string;
  problem_id?: string;
  branch: string;
  pr_number: number | null;
  pr_url: string | null;
  pr_state: string;
  attempt_no: number;
  rework_of_submission_id: number | null;
  comments_count?: number;
  rejection?: RejectionSummary | null;
  last_polled_at?: string | null;
  merged_at?: string | null;
  closed_at?: string | null;
  created_at: string | null;
}

export interface ProblemTaskSummary {
  id: string;
  state: string;
  outcome: string | null;
  round: number;
  prover_model: string | null;
  submit_approved: boolean;
  rework_of_submission_id: number | null;
  pause_reason: string | null;
  created_at: string | null;
  finished_at: string | null;
}

export interface ProblemDetailPayload extends Omit<ProblemListItem, "submissions"> {
  statement_md: string;
  statement_truncated: boolean;
  effective_rework_limit: number;
  created_at?: string | null;
  updated_at?: string | null;
  tasks: ProblemTaskSummary[];
  submissions: SubmissionSummary[];
  rejections: RejectionSummary[];
}

export interface TaskListItem {
  id: string;
  problem_id: string;
  state: string;
  outcome: string | null;
  round: number;
  prover_provider: string | null;
  prover_model: string | null;
  submit_approved: boolean;
  rework_of_submission_id: number | null;
  pause_reason: string | null;
  crash_count: number;
  alive: boolean;
  created_at: string | null;
  updated_at?: string | null;
  finished_at: string | null;
}

export interface DeterministicCheckItem {
  name: string;
  ok: boolean;
  detail: string;
}

export interface DeterministicCheckResult {
  ok: boolean;
  items: DeterministicCheckItem[];
}

export interface ReviewIssueItem {
  severity: "blocker" | "major" | "minor";
  location: string;
  description: string;
  fix_hint?: string;
}

export interface ReviewerVerdictPayload {
  pass?: boolean;
  passed?: boolean;
  compiled: boolean;
  semantic_match: boolean;
  format_ok: boolean;
  summary?: string;
  issues?: ReviewIssueItem[];
}

export interface TaskRoundItem {
  id: number;
  n: number;
  status: string;
  check_result: DeterministicCheckResult | Record<string, unknown> | null;
  reviewer_provider: string | null;
  reviewer_model: string | null;
  review_verdict: ReviewerVerdictPayload | Record<string, unknown> | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface TaskSubmissionBadge {
  id: number;
  pr_number: number | null;
  pr_url: string | null;
  pr_state: string;
  attempt_no: number;
  branch: string;
}

export interface TaskDetailPayload extends TaskListItem {
  resume_stage: string | null;
  resume_after: string | null;
  rework_context: string | null;
  rounds: TaskRoundItem[];
  submission: TaskSubmissionBadge | SubmissionSummary | null;
  events: Array<{ id: number; type: string; payload: Record<string, unknown>; ts: string | null }>;
}

export interface PrCommentItem {
  type?: string;
  author?: string;
  state?: string;
  body?: string;
  created_at?: string;
}

export interface PrHistoryItem {
  id: number;
  task_id: string;
  pr_number: number | null;
  pr_url: string | null;
  pr_state: string;
  attempt_no: number;
  created_at: string | null;
}

export interface PrDetailPayload extends SubmissionSummary {
  submission_dir: string;
  commit_sha: string | null;
  pr_comments: PrCommentItem[];
  history: PrHistoryItem[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface ConfigSchemaPayload {
  editable: string[];
  protected: string[];
  settings_schema: Record<string, unknown>;
}

export interface ConfigRevisionItem {
  id: number;
  ts: string | null;
  actor: string;
  diff: Record<string, [unknown, unknown]>;
}

export interface ReworkSettingsPayload {
  settings: {
    enabled: boolean;
    mode: "auto" | "manual" | null;
    detect: "closed" | "changes_requested" | "both";
    resubmit_strategy: "new_pr" | "update_or_new" | "reopen";
    max_submissions_per_problem: number;
    poll_minutes: number;
  };
  rejections: Record<string, number>;
}

export interface EventItem {
  id: number;
  task_id: string | null;
  problem_id: string | null;
  type: string;
  payload: Record<string, unknown>;
  ts: string | null;
}

export interface EventsListPayload {
  items: EventItem[];
  next_after_id: number;
}

export interface RoleFallbackSpec {
  cli: "zcode" | "agy" | "codex";
  model: string;
  reasoning_level?: string | null;
  effort?: string | null;
}
