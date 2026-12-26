import type { MessageKey } from "../../i18n/I18nContext";

export type ConfigFieldType =
  | "number"
  | "nullable_number"
  | "boolean"
  | "string"
  | "enum"
  | "nullable_enum"
  | "profile_select"
  | "fallbacks"
  | "string_list";

export interface FieldDef {
  path: string;
  labelKey: MessageKey;
  type: ConfigFieldType;
  options?: string[];
  nullable?: boolean;
  protected?: boolean;
  advanced?: boolean;
  overriddenByProfile?: "triage.profile" | "prover.profile" | "reviewer.profile";
}

export interface DomainGroupDef {
  id: string;
  titleKey: MessageKey;
  fields: FieldDef[];
}

import { AGENT_CLI_IDS } from "../../types";

const CLI_OPTIONS = [...AGENT_CLI_IDS];
const SELECTION_POLICY_OPTIONS = ["earliest_reset_balanced", "most_headroom", "priority_drain"];

export const DOMAIN_GROUPS: DomainGroupDef[] = [
  {
    id: "concurrency",
    titleKey: "config.groupConcurrency",
    fields: [
      { path: "max_parallel", labelKey: "config.fieldMaxParallel", type: "number" },
      { path: "adaptive_concurrency", labelKey: "config.fieldAdaptiveConcurrency", type: "boolean" },
      { path: "pause", labelKey: "config.fieldPause", type: "enum", options: ["none", "drain", "stop"] },
    ],
  },
  {
    id: "triage",
    titleKey: "config.groupTriage",
    fields: [
      { path: "triage.enabled", labelKey: "config.fieldTriageEnabled", type: "boolean" },
      { path: "triage.batch_size", labelKey: "config.fieldTriageBatchSize", type: "number" },
      { path: "triage.profile", labelKey: "config.fieldTriageProfile", type: "profile_select", nullable: true },
      {
        path: "triage.cli",
        labelKey: "config.fieldTriageCli",
        type: "enum",
        options: CLI_OPTIONS,
        advanced: true,
        overriddenByProfile: "triage.profile",
      },
      {
        path: "triage.model",
        labelKey: "config.fieldTriageModel",
        type: "string",
        advanced: true,
        overriddenByProfile: "triage.profile",
      },
      {
        path: "triage.reasoning_level",
        labelKey: "config.fieldTriageReasoningLevel",
        type: "string",
        advanced: true,
        overriddenByProfile: "triage.profile",
      },
      {
        path: "triage.effort",
        labelKey: "config.fieldTriageEffort",
        type: "string",
        nullable: true,
        advanced: true,
        overriddenByProfile: "triage.profile",
      },
      {
        path: "triage.selection_policy",
        labelKey: "config.fieldTriageSelectionPolicy",
        type: "nullable_enum",
        options: SELECTION_POLICY_OPTIONS,
        nullable: true,
        advanced: true,
      },
      { path: "triage.fallbacks", labelKey: "config.fieldTriageFallbacks", type: "fallbacks", advanced: true },
    ],
  },
  {
    id: "models_review",
    titleKey: "config.groupModelsReview",
    fields: [
      { path: "prover.profile", labelKey: "config.fieldProverProfile", type: "profile_select", nullable: true },
      { path: "reviewer.profile", labelKey: "config.fieldReviewerProfile", type: "profile_select", nullable: true },
      {
        path: "prover.model",
        labelKey: "config.fieldProverModel",
        type: "string",
        overriddenByProfile: "prover.profile",
      },
      {
        path: "reviewer.model",
        labelKey: "config.fieldReviewerModel",
        type: "string",
        overriddenByProfile: "reviewer.profile",
      },
      {
        path: "review.mode",
        labelKey: "config.fieldReviewMode",
        type: "enum",
        options: ["layered_with_prior", "layered_fresh", "gemini_only"],
      },
      { path: "review.max_rounds", labelKey: "config.fieldReviewMaxRounds", type: "number" },
      {
        path: "prover.cli",
        labelKey: "config.fieldProverCli",
        type: "enum",
        options: CLI_OPTIONS,
        advanced: true,
        overriddenByProfile: "prover.profile",
      },
      {
        path: "prover.reasoning_level",
        labelKey: "config.fieldProverReasoningLevel",
        type: "string",
        advanced: true,
        overriddenByProfile: "prover.profile",
      },
      {
        path: "prover.effort",
        labelKey: "config.fieldProverEffort",
        type: "string",
        nullable: true,
        advanced: true,
        overriddenByProfile: "prover.profile",
      },
      { path: "prover.timeout_hours", labelKey: "config.fieldProverTimeoutHours", type: "number", advanced: true },
      {
        path: "prover.session_db_per_task",
        labelKey: "config.fieldProverSessionDbPerTask",
        type: "boolean",
        advanced: true,
      },
      {
        path: "prover.selection_policy",
        labelKey: "config.fieldProverSelectionPolicy",
        type: "nullable_enum",
        options: SELECTION_POLICY_OPTIONS,
        nullable: true,
        advanced: true,
      },
      { path: "prover.fallbacks", labelKey: "config.fieldProverFallbacks", type: "fallbacks", advanced: true },
      {
        path: "reviewer.cli",
        labelKey: "config.fieldReviewerCli",
        type: "enum",
        options: CLI_OPTIONS,
        advanced: true,
        overriddenByProfile: "reviewer.profile",
      },
      {
        path: "reviewer.reasoning_level",
        labelKey: "config.fieldReviewerReasoningLevel",
        type: "string",
        nullable: true,
        advanced: true,
        overriddenByProfile: "reviewer.profile",
      },
      {
        path: "reviewer.effort",
        labelKey: "config.fieldReviewerEffort",
        type: "string",
        nullable: true,
        advanced: true,
        overriddenByProfile: "reviewer.profile",
      },
      { path: "reviewer.timeout_hours", labelKey: "config.fieldReviewerTimeoutHours", type: "number", advanced: true },
      {
        path: "reviewer.isolated_project",
        labelKey: "config.fieldReviewerIsolatedProject",
        type: "boolean",
        advanced: true,
      },
      {
        path: "reviewer.selection_policy",
        labelKey: "config.fieldReviewerSelectionPolicy",
        type: "nullable_enum",
        options: SELECTION_POLICY_OPTIONS,
        nullable: true,
        advanced: true,
      },
      { path: "reviewer.fallbacks", labelKey: "config.fieldReviewerFallbacks", type: "fallbacks", advanced: true },
      {
        path: "review.require_distinct_provider",
        labelKey: "config.fieldReviewRequireDistinctProvider",
        type: "boolean",
        advanced: true,
      },
    ],
  },
  {
    id: "quota",
    titleKey: "config.groupQuota",
    fields: [
      { path: "quota.weekly_min", labelKey: "config.fieldQuotaWeeklyMin", type: "number" },
      { path: "quota.five_hour_min", labelKey: "config.fieldQuotaFiveHourMin", type: "number" },
      { path: "quota.cache_seconds", labelKey: "config.fieldQuotaCacheSeconds", type: "number", advanced: true },
      {
        path: "quota.triage.weekly_min",
        labelKey: "config.fieldQuotaTriageWeeklyMin",
        type: "nullable_number",
        nullable: true,
        advanced: true,
      },
      {
        path: "quota.triage.five_hour_min",
        labelKey: "config.fieldQuotaTriageFiveHourMin",
        type: "nullable_number",
        nullable: true,
        advanced: true,
      },
      {
        path: "quota.prover.weekly_min",
        labelKey: "config.fieldQuotaProverWeeklyMin",
        type: "nullable_number",
        nullable: true,
        advanced: true,
      },
      {
        path: "quota.prover.five_hour_min",
        labelKey: "config.fieldQuotaProverFiveHourMin",
        type: "nullable_number",
        nullable: true,
        advanced: true,
      },
      {
        path: "quota.reviewer.weekly_min",
        labelKey: "config.fieldQuotaReviewerWeeklyMin",
        type: "nullable_number",
        nullable: true,
        advanced: true,
      },
      {
        path: "quota.reviewer.five_hour_min",
        labelKey: "config.fieldQuotaReviewerFiveHourMin",
        type: "nullable_number",
        nullable: true,
        advanced: true,
      },
    ],
  },
  {
    id: "submit_polling",
    titleKey: "config.groupSubmitPolling",
    fields: [
      { path: "dry_run", labelKey: "config.fieldDryRun", type: "boolean" },
      { path: "submit.mode", labelKey: "config.fieldSubmitMode", type: "enum", options: ["manual", "auto"] },
      { path: "submit.max_prs_per_hour", labelKey: "config.fieldMaxPrsPerHour", type: "number" },
      { path: "pr_tracker.poll_minutes", labelKey: "config.fieldPrTrackerPoll", type: "number" },
      { path: "resumer.interval_seconds", labelKey: "config.fieldResumerInterval", type: "number" },
      {
        path: "submit.recheck_upstream",
        labelKey: "config.fieldSubmitRecheckUpstream",
        type: "boolean",
        advanced: true,
      },
      {
        path: "resumer.max_crash_retries",
        labelKey: "config.fieldResumerMaxCrashRetries",
        type: "number",
        advanced: true,
      },
      {
        path: "resumer.unknown_reset_probe_minutes",
        labelKey: "config.fieldResumerUnknownResetProbeMinutes",
        type: "number",
        advanced: true,
      },
      { path: "rework.enabled", labelKey: "rework.fieldEnabled", type: "boolean", advanced: true },
      {
        path: "rework.mode",
        labelKey: "rework.fieldApprovalMode",
        type: "nullable_enum",
        options: ["auto", "manual"],
        nullable: true,
        advanced: true,
      },
      {
        path: "rework.detect",
        labelKey: "rework.fieldDetect",
        type: "enum",
        options: ["closed", "changes_requested", "both"],
        advanced: true,
      },
      {
        path: "rework.resubmit_strategy",
        labelKey: "rework.fieldStrategy",
        type: "enum",
        options: ["new_pr", "update_or_new", "reopen"],
        advanced: true,
      },
      {
        path: "rework.max_submissions_per_problem",
        labelKey: "rework.fieldMaxSubmissions",
        type: "number",
        advanced: true,
      },
      { path: "rework.poll_minutes", labelKey: "rework.fieldPollMinutes", type: "number", advanced: true },
    ],
  },
];

export const EDITABLE_FIELDS: FieldDef[] = DOMAIN_GROUPS.flatMap((g) => g.fields);

export const PROTECTED_FIELDS: FieldDef[] = [
  { path: "isolation.enabled", labelKey: "config.fieldIsolationEnabled", type: "boolean", protected: true },
  { path: "isolation.triage", labelKey: "config.fieldIsolationTriage", type: "boolean", protected: true, advanced: true },
  { path: "isolation.resolve", labelKey: "config.fieldIsolationResolve", type: "boolean", protected: true, advanced: true },
  { path: "isolation.filesystem", labelKey: "config.fieldIsolationFilesystem", type: "boolean", protected: true, advanced: true },
  { path: "isolation.network", labelKey: "config.fieldIsolationNetwork", type: "boolean", protected: true, advanced: true },
  {
    path: "isolation.block_configured_repos",
    labelKey: "config.fieldIsolationBlockConfiguredRepos",
    type: "boolean",
    protected: true,
    advanced: true,
  },
  {
    path: "isolation.blocked_urls",
    labelKey: "config.fieldIsolationBlockedUrls",
    type: "string_list",
    protected: true,
    advanced: true,
  },
  {
    path: "isolation.extra_blocked_paths",
    labelKey: "config.fieldIsolationExtraBlockedPaths",
    type: "string_list",
    protected: true,
    advanced: true,
  },
  { path: "github_id", labelKey: "config.fieldGithubId", type: "string", protected: true, advanced: true },
  { path: "fork_repo", labelKey: "config.fieldForkRepo", type: "string", protected: true, advanced: true },
  { path: "upstream_repo", labelKey: "config.fieldUpstreamRepo", type: "string", protected: true, advanced: true },
  { path: "lean.toolchain", labelKey: "config.fieldLeanToolchain", type: "string", protected: true, advanced: true },
  { path: "lean.mathlib_tag", labelKey: "config.fieldLeanMathlibTag", type: "string", protected: true, advanced: true },
  { path: "lean.build_semaphore", labelKey: "config.fieldLeanBuildSemaphore", type: "number", protected: true, advanced: true },
  {
    path: "quota.glm_token_source",
    labelKey: "config.fieldQuotaGlmTokenSource",
    type: "enum",
    options: ["sk_json"],
    protected: true,
    advanced: true,
  },
  {
    path: "quota.glm_auth_header",
    labelKey: "config.fieldQuotaGlmAuthHeader",
    type: "enum",
    options: ["raw", "bearer"],
    protected: true,
    advanced: true,
  },
  { path: "quota.glm_base_url", labelKey: "config.fieldQuotaGlmBaseUrl", type: "string", protected: true, advanced: true },
  {
    path: "accounts.selection_policy",
    labelKey: "config.fieldAccountsSelectionPolicy",
    type: "enum",
    options: SELECTION_POLICY_OPTIONS,
    protected: true,
    advanced: true,
  },
  {
    path: "accounts.refresh_interval_seconds",
    labelKey: "config.fieldAccountsRefreshIntervalSeconds",
    type: "number",
    protected: true,
    advanced: true,
  },
  {
    path: "accounts.refresh_lead_seconds",
    labelKey: "config.fieldAccountsRefreshLeadSeconds",
    type: "number",
    protected: true,
    advanced: true,
  },
  {
    path: "accounts.rate_limit_cooldown_seconds",
    labelKey: "config.fieldAccountsRateLimitCooldownSeconds",
    type: "number",
    protected: true,
    advanced: true,
  },
  {
    path: "accounts.rate_limit_max_cooldown_seconds",
    labelKey: "config.fieldAccountsRateLimitMaxCooldownSeconds",
    type: "number",
    protected: true,
    advanced: true,
  },
  {
    path: "accounts.github_min_remaining",
    labelKey: "config.fieldAccountsGithubMinRemaining",
    type: "number",
    protected: true,
    advanced: true,
  },
  {
    path: "control.read_workers",
    labelKey: "config.fieldControlReadWorkers",
    type: "number",
    protected: true,
    advanced: true,
  },
  {
    path: "control.max_reply_bytes",
    labelKey: "config.fieldControlMaxReplyBytes",
    type: "number",
    protected: true,
    advanced: true,
  },
  {
    path: "control.stream_maxlen",
    labelKey: "config.fieldControlStreamMaxlen",
    type: "number",
    protected: true,
    advanced: true,
  },
  {
    path: "control.clock_skew_seconds",
    labelKey: "config.fieldControlClockSkewSeconds",
    type: "number",
    protected: true,
    advanced: true,
  },
];
