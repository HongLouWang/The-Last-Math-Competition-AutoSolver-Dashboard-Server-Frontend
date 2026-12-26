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
  prover_agent_profile?: string | null;
  prover_coding_agent?: string | null;
  prover_provider: string | null;
  prover_model: string | null;
  prover_thinking_effort?: string | null;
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
  reviewer_agent_profile?: string | null;
  reviewer_coding_agent?: string | null;
  reviewer_provider: string | null;
  reviewer_model: string | null;
  reviewer_thinking_effort?: string | null;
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

export const AGENT_CLI_IDS = ["zcode", "opencode", "mcode", "agy", "claudecode", "codex"] as const;
export type AgentCliId = (typeof AGENT_CLI_IDS)[number];
export type CodingAgentId = AgentCliId;

export const PROPRIETARY_ACCOUNT_PROVIDERS = ["agy", "claude_sub", "codex_sub"] as const;
export const OPEN_ACCOUNT_PROVIDERS = [
  "zai",
  "minimax",
  "openai_compat",
  "anthropic_compat",
  "gemini_api",
] as const;

export const ACCOUNT_PROVIDERS = [
  ...PROPRIETARY_ACCOUNT_PROVIDERS,
  ...OPEN_ACCOUNT_PROVIDERS,
  "github",
] as const;
export type AccountProviderId = (typeof ACCOUNT_PROVIDERS)[number];
export type AgentAccountProviderId = Exclude<AccountProviderId, "github">;

export const PROPRIETARY_AGENT_PROVIDERS: Partial<Record<CodingAgentId, AgentAccountProviderId>> = {
  agy: "agy",
  claudecode: "claude_sub",
  codex: "codex_sub",
};

export const NATIVE_THINKING_EFFORTS: Record<CodingAgentId, readonly string[]> = {
  agy: ["none", "low", "medium", "high", "xhigh", "max"],
  claudecode: ["low", "medium", "high", "xhigh", "max"],
  codex: ["none", "minimal", "low", "medium", "high", "xhigh"],
  zcode: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra_high"],
  mcode: ["off", "minimal", "low", "medium", "high", "xhigh", "max"],
  opencode: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
};

const AGY_TIER_SUFFIX_RE = /-(?:none|low|medium|high|xhigh|max)$/i;

export function agyModelHasTierSuffix(model: string): boolean {
  return AGY_TIER_SUFFIX_RE.test(model.trim());
}

export interface AgentProfileSpec {
  coding_agent: CodingAgentId;
  account_provider: AgentAccountProviderId;
  model: string;
  thinking_effort: string | null;
  disable_thinking_effort: boolean;
  accounts: string[];
}

export interface RoleFallbackSpec {
  cli: AgentCliId;
  model: string;
  reasoning_level?: string | null;
  effort?: string | null;
}

export type RoleFallbackEntry = string | RoleFallbackSpec;

export interface AccountReading {
  provider?: string;
  window: string;
  remaining: number | null;
  reset_at: string | null;
}

export interface AccountPricing {
  input_per_1m_usd?: number;
  output_per_1m_usd?: number;
  cache_hit_per_1m_usd?: number;
  cache_miss_per_1m_usd?: number;
}

export interface AccountTestConnectionPayload {
  ok: boolean;
  status_code: number | null;
  latency_ms: number;
  endpoint: string;
  model: string | null;
  message: string;
}

export interface AccountSummary {
  id: string;
  name: string;
  provider: string;
  is_api_key?: boolean;
  compatible_agents?: string[];
  subject: string | null;
  roles: string[];
  priority: number;
  status: string;
  status_reason: string | null;
  cooldown_until: string | null;
  consecutive_rate_limits: number;
  max_concurrent: number;
  active_leases: number;
  weekly_min?: number | null;
  five_hour_min?: number | null;
  daily_token_limit?: number | null;
  weekly_token_limit?: number | null;
  daily_request_limit?: number | null;
  pricing?: AccountPricing;
  daily_budget_usd?: number | null;
  weekly_budget_usd?: number | null;
  day_cost_usd?: number;
  week_cost_usd?: number;
  day_tokens?: number;
  week_tokens?: number;
  day_requests?: number;
  token_expires_at: string | null;
  last_refreshed_at?: string | null;
  last_quota_at?: string | null;
  last_used_at?: string | null;
  created_at: string | null;
  metadata?: Record<string, unknown> | null;
  readings?: AccountReading[];
}

export interface QuotaSnapshotItem {
  id: number;
  provider: string;
  window: string;
  remaining_fraction: number;
  reset_at: string | null;
  taken_at: string | null;
}

export interface AccountDetailPayload {
  account: AccountSummary;
  snapshots: QuotaSnapshotItem[];
  pinned_tasks: number;
  recent_events: EventItem[];
}

export interface AccountsListPayload {
  mode: "single_account" | "managed";
  accounts: AccountSummary[];
}

export interface AccountsImportAmbientPayload {
  mode: "single_account" | "managed";
  imported: AccountSummary[];
  count: number;
}

export interface AccountsRefreshAllPayload {
  accounts: AccountSummary[];
  refreshed_count: number;
  errors: Array<{ name: string; error: string }>;
}

export interface AccountLoginSessionPayload {
  session_id: string;
  provider: AccountProviderId;
  account_name: string;
  state: "running" | "succeeded" | "failed" | "cancelled" | "timed_out";
  auth_url: string | null;
  user_code: string | null;
  awaiting_input: boolean;
  output: string;
  error: string | null;
  account: AccountSummary | null;
}

export type ArtifactKind = "pdf" | "lean" | "latex" | "markdown" | "json" | "text";

export interface ArtifactEntry {
  path: string;
  size_bytes: number;
  kind: ArtifactKind;
}

export interface ArtifactListPayload {
  task_id: string;
  source: string;
  available_sources: string[];
  items: ArtifactEntry[];
}

export interface ArtifactTextPayload {
  task_id: string;
  source: string;
  path: string;
  size_bytes: number;
  truncated: boolean;
  content: string;
}

export interface UnprovableReportPayload {
  problem_id: string;
  path: string;
  content: string;
  truncated: boolean;
}

export interface AgentRunSummary {
  id: number;
  task_id: string | null;
  problem_id: string | null;
  round_n: number | null;
  account_id: string | null;
  account_name: string | null;
  agent: string;
  role: string;
  session_id: string | null;
  exit_code: number | null;
  timed_out: boolean;
  failure_kind: string | null;
  failure_code: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cache_hit_tokens?: number | null;
  cache_miss_tokens?: number | null;
  started_at: string | null;
  ended_at: string | null;
  archived: boolean;
  running?: boolean;
  live?: boolean;
  step_count: number;
}

export interface AgentRunsPayload {
  items: AgentRunSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface AgentStepItem {
  id: number;
  step_idx: number;
  kind: "thinking" | "text" | "tool_call" | "tool_result" | string;
  content: string;
  truncated: boolean;
  ts: string | null;
  duration_ms?: number | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_hit_tokens?: number | null;
  cache_miss_tokens?: number | null;
}

export interface AgentStepsPayload {
  run: AgentRunSummary;
  items: AgentStepItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface CtxSearchHit {
  run_id: number;
  step_idx: number;
  kind: string;
  agent: string;
  role: string;
  problem_id: string | null;
  task_id: string | null;
  round_n: number | null;
  snippet: string;
}

export interface CtxSearchPayload {
  items: CtxSearchHit[];
}

export interface DaemonStatus {
  name: string;
  alive: boolean;
  heartbeat_ts: number | string | null;
  age_seconds: number | null;
  pid: number | null;
  host: string | null;
  lock_held: boolean | null;
  supervisor_state: string | null;
}

export interface RedisWatermarks {
  lake_slots_used: number;
  lake_slots_total: number;
  archive_queue_len: number;
  pr_rate_last_hour: number;
  pr_rate_limit: number;
  effective_concurrency: number;
  max_parallel: number;
  pause: string;
}

export interface SystemHealthPayload {
  supervisor_available: boolean;
  daemons: DaemonStatus[];
  redis: RedisWatermarks;
}

export interface SyncRunItem {
  id: number;
  started_at: string | null;
  finished_at: string | null;
  upstream_sha: string | null;
  new_problems: number;
  newly_solved: number;
  statement_changed: number;
  foreign_pr_problems: number;
  error: string | null;
}

export interface SyncRunsPayload {
  items: SyncRunItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface AuthSessionItem {
  id: number;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  ip: string;
  revoked: boolean;
  is_current: boolean;
}

export interface AuthSessionsPayload {
  items: AuthSessionItem[];
}

export interface AuditLogItem {
  id: number;
  ts: string;
  session_id: number | null;
  method: string;
  path: string;
  status: number;
  detail: string | Record<string, unknown>;
}

export interface AuditLogsPayload {
  items: AuditLogItem[];
  total: number;
  limit: number;
  offset: number;
}
