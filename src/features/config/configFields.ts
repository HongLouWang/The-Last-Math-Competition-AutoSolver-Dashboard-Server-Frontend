import type { MessageKey } from "../../i18n/I18nContext";

export type ConfigFieldType =
  | "number"
  | "nullable_number"
  | "boolean"
  | "string"
  | "enum"
  | "nullable_enum"
  | "string_list";

export interface FieldDef {
  path: string;
  labelKey: MessageKey;
  type: ConfigFieldType;
  options?: string[];
  nullable?: boolean;
  protected?: boolean;
  advanced?: boolean;
}

export interface DomainGroupDef {
  id: string;
  titleKey: MessageKey;
  fields: FieldDef[];
}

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
    id: "review",
    titleKey: "config.groupReview",
    fields: [
      {
        path: "review.mode",
        labelKey: "config.fieldReviewMode",
        type: "enum",
        options: ["layered_with_prior", "layered_fresh", "gemini_only"],
      },
      { path: "review.max_rounds", labelKey: "config.fieldReviewMaxRounds", type: "number" },
      {
        path: "review.independence",
        labelKey: "config.fieldReviewIndependence",
        type: "enum",
        options: ["distinct_provider", "distinct_model", "none"],
      },
    ],
  },
  {
    id: "triage",
    titleKey: "config.groupTriage",
    fields: [
      { path: "triage.batch_size", labelKey: "config.fieldTriageBatchSize", type: "number" },
      {
        path: "accounts.quota_cache_seconds",
        labelKey: "config.fieldAccountsQuotaCacheSeconds",
        type: "number",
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
  { path: "upstream_repo", labelKey: "config.fieldUpstreamRepo", type: "string", protected: true, advanced: true },
  { path: "lean.toolchain", labelKey: "config.fieldLeanToolchain", type: "string", protected: true, advanced: true },
  { path: "lean.mathlib_tag", labelKey: "config.fieldLeanMathlibTag", type: "string", protected: true, advanced: true },
  { path: "lean.build_semaphore", labelKey: "config.fieldLeanBuildSemaphore", type: "number", protected: true, advanced: true },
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
