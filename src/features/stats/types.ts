export type StatsRange = "all" | "24h" | "7d" | "30d" | "custom";
export type UsageDimension = "model" | "coding_agent" | "role" | "provider" | "account" | "agent_profile";
export const USAGE_DIMENSIONS: UsageDimension[] = ["model", "coding_agent", "role", "provider", "account", "agent_profile"];

export interface OutcomeClasses {
  proved: number;
  disproved: number;
  unprovable: number;
  no_conclusion: number;
  in_progress: number;
  unprovable_by_category: Record<string, number>;
}

export interface HistogramBin {
  lo: number;
  hi: number;
  count: number;
}

export interface SuccessRow {
  key: string;
  tasks: number;
  proved: number;
  disproved: number;
  unprovable: number;
  no_conclusion: number;
  success_rate: number | null;
}

export interface UsageMetrics {
  runs: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cache_hit_tokens: number;
  cache_miss_tokens: number;
  cache_write_30m_tokens: number;
  cache_write_12h_tokens: number;
  cost_usd: number;
  llm_calls: number;
  tool_calls: number;
  duration_s: number;
  runs_without_call_counts: number;
  runs_without_tokens: number;
}

export interface UsageRow extends UsageMetrics {
  key: string;
}

export interface DailyPoint {
  day: string;
  runs: number;
  total_tokens: number;
  cache_hit_tokens: number;
  cost_usd: number;
}

export interface StatsPayload {
  generated_at: string;
  cached: boolean;
  window: { range: StatsRange; since: string | null; until: string | null; tz: string };
  outcomes: {
    problems_total: number;
    problems_attempted: number;
    problems_never_attempted: number;
    by_problem: OutcomeClasses;
    by_task: OutcomeClasses;
    triage: {
      scored: number;
      missing: number;
      untriaged: number;
      batches: number;
      failed_batches: number;
      histogram: HistogramBin[];
    };
    review: {
      reviewed_rounds: number;
      accepted_rounds: number;
      round_pass_rate: number | null;
      reviewed_tasks: number;
      accepted_tasks: number;
      task_pass_rate: number | null;
      avg_rounds_to_accept: number | null;
      avg_rounds_all: number | null;
    };
    prs: {
      submitted: number;
      open: number;
      merged: number;
      closed: number;
      rework_submissions: number;
      rejections: number;
      problems_merged: number;
    };
    success: { by_model: SuccessRow[]; by_agent: SuccessRow[] };
  };
  usage: {
    totals: UsageMetrics;
    per_task: {
      tasks: number;
      avg_total_tokens: number | null;
      avg_cost_usd: number | null;
      avg_duration_s: number | null;
      avg_llm_calls: number | null;
      avg_tool_calls: number | null;
    };
    breakdowns: Record<UsageDimension, UsageRow[]>;
    daily: DailyPoint[];
  };
}
