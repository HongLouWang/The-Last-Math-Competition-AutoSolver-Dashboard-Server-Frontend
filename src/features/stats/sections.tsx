import { ArrowDown, ArrowUp } from "lucide-react";
import { useMemo, useState } from "react";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { MessageKey, useI18n } from "../../i18n/I18nContext";
import { FunnelBar, Histogram, HorizontalBarChart, TrendChart, type TrendChartType } from "./charts";
import { formatCompact, formatPercent, formatUsd } from "./statsQuery";
import { USAGE_DIMENSIONS, type StatsPayload, type SuccessRow, type UsageRow } from "./types";

const OUTCOME_KEYS = ["proved", "disproved", "unprovable", "no_conclusion", "in_progress"] as const;

const OUTCOME_COLORS: Record<(typeof OUTCOME_KEYS)[number], string> = {
  proved: "var(--accent-primary)",
  disproved: "var(--accent-info)",
  unprovable: "var(--status-warn-fg)",
  no_conclusion: "var(--status-muted-fg)",
  in_progress: "var(--status-ready-fg)",
};

const TH = "px-2 py-1 font-medium";
const TH_NUM = `${TH} text-right`;
const TD = "px-2 py-1";
const TD_NUM = `${TD} text-right`;

const TOGGLE_BTN_BASE =
  "cursor-pointer rounded px-2 py-1 text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]";

function toggleBtnClass(active: boolean): string {
  return `${TOGGLE_BTN_BASE} ${
    active
      ? "bg-[var(--bg-elevated)] font-medium text-[var(--fg-primary)]"
      : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
  }`;
}

function Stat({ label, value, testId }: { label: string; value: string | number; testId?: string }) {
  return (
    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2" data-testid={testId}>
      <div className="text-[11px] text-[var(--fg-secondary)]">{label}</div>
      <div className="font-mono text-[18px] text-[var(--fg-primary)]">{value}</div>
    </div>
  );
}

function EmptyNote() {
  const { t } = useI18n();
  return <p className="m-0 text-[12px] text-[var(--fg-muted)]">{t("stats.empty")}</p>;
}

function avg(v: number | null): string | number {
  return v === null ? "–" : Number(v.toFixed(2));
}

function SortHeader({
  label,
  active,
  dir,
  align = "right",
  onClick,
}: {
  label: string;
  active: boolean;
  dir: "asc" | "desc";
  align?: "left" | "right";
  onClick: () => void;
}) {
  return (
    <th className={align === "left" ? TH : TH_NUM}>
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-medium ${
          align === "right" ? "flex-row-reverse" : ""
        } ${active ? "text-[var(--fg-primary)]" : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"}`}
      >
        <span>{label}</span>
        {active ? (
          dir === "asc" ? (
            <ArrowUp className="h-3 w-3 shrink-0" />
          ) : (
            <ArrowDown className="h-3 w-3 shrink-0" />
          )
        ) : null}
      </button>
    </th>
  );
}

export function OutcomesCard({ data }: { data: StatsPayload["outcomes"] }) {
  const { t } = useI18n();
  const [level, setLevel] = useState<"problem" | "task">("problem");
  const counts = level === "problem" ? data.by_problem : data.by_task;
  const categories = Object.entries(counts.unprovable_by_category);

  const segments = OUTCOME_KEYS.map((k) => ({
    key: k,
    label: t(`stats.outcome.${k}` as MessageKey),
    value: counts[k],
    color: OUTCOME_COLORS[k],
  }));

  return (
    <Card>
      <CardHeader
        title={t("stats.outcomes.title")}
        subtitle={t("stats.outcomes.snapshotNote")}
        actions={
          <div className="flex gap-1">
            {(["problem", "task"] as const).map((lv) => (
              <button
                key={lv}
                type="button"
                aria-pressed={level === lv}
                onClick={() => setLevel(lv)}
                className={toggleBtnClass(level === lv)}
              >
                {t(lv === "problem" ? "stats.outcomes.byProblem" : "stats.outcomes.byTask")}
              </button>
            ))}
          </div>
        }
      />
      <CardBody>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          {OUTCOME_KEYS.map((k) => (
            <Stat key={k} label={t(`stats.outcome.${k}` as MessageKey)} value={counts[k]} testId={`stats-outcome-${k}`} />
          ))}
        </div>
        <div className="mt-3">
          <FunnelBar segments={segments} emptyLabel={t("stats.empty")} />
        </div>
        <p className="m-0 mt-3 text-[12px] text-[var(--fg-secondary)]">
          {t("stats.outcomes.totals", {
            attempted: data.problems_attempted,
            total: data.problems_total,
            never: data.problems_never_attempted,
          })}
        </p>
        <details className="mt-2 text-[12px]">
          <summary className="cursor-pointer text-[var(--fg-secondary)]">{t("stats.unprovableBreakdown")}</summary>
          {categories.length === 0 ? (
            <EmptyNote />
          ) : (
            <ul className="m-0 mt-1 list-none p-0">
              {categories.map(([cat, n]) => (
                <li key={cat} className="flex max-w-xs justify-between font-mono">
                  <span>{cat}</span>
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          )}
        </details>
      </CardBody>
    </Card>
  );
}

export function TriageCard({ data }: { data: StatsPayload["outcomes"]["triage"] }) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader title={t("stats.triage.title")} />
      <CardBody>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          <Stat label={t("stats.triage.scored")} value={data.scored} />
          <Stat label={t("stats.triage.missing")} value={data.missing} />
          <Stat label={t("stats.triage.untriaged")} value={data.untriaged} />
          <Stat label={t("stats.triage.batches")} value={data.batches} />
          <Stat label={t("stats.triage.failedBatches")} value={data.failed_batches} />
        </div>
        <div className="mt-3">
          <Histogram bins={data.histogram} ariaLabel={t("stats.triage.histogram")} emptyLabel={t("stats.empty")} />
        </div>
      </CardBody>
    </Card>
  );
}

export function ReviewPrCard({
  review,
  prs,
}: {
  review: StatsPayload["outcomes"]["review"];
  prs: StatsPayload["outcomes"]["prs"];
}) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader title={t("stats.review.title")} />
      <CardBody>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Stat label={t("stats.review.roundPass")} value={formatPercent(review.round_pass_rate)} />
          <Stat label={t("stats.review.taskPass")} value={formatPercent(review.task_pass_rate)} />
          <Stat label={t("stats.review.avgToAccept")} value={avg(review.avg_rounds_to_accept)} />
          <Stat label={t("stats.review.avgAll")} value={avg(review.avg_rounds_all)} />
        </div>
        <div className="mt-3">
          <FunnelBar
            emptyLabel={t("stats.empty")}
            segments={[
              { key: "open", label: t("stats.pr.open"), value: prs.open, color: "var(--status-info-fg)" },
              { key: "merged", label: t("stats.pr.merged"), value: prs.merged, color: "var(--accent-primary)" },
              { key: "closed", label: t("stats.pr.closed"), value: prs.closed, color: "var(--status-warn-fg)" },
            ]}
          />
        </div>
        <p className="m-0 mt-2 text-[12px] text-[var(--fg-secondary)]">
          {t("stats.pr.submitted")}: {prs.submitted} · {t("stats.pr.rework")}: {prs.rework_submissions} ·{" "}
          {t("stats.pr.rejections")}: {prs.rejections}
        </p>
      </CardBody>
    </Card>
  );
}

type SuccessSortKey = "key" | "tasks" | "proved" | "disproved" | "unprovable" | "no_conclusion" | "success_rate";

function SuccessTable({ rows }: { rows: SuccessRow[] }) {
  const { t } = useI18n();
  const [sortKey, setSortKey] = useState<SuccessSortKey>("tasks");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "key") {
        cmp = a.key.localeCompare(b.key);
      } else {
        const av = a[sortKey] ?? -1;
        const bv = b[sortKey] ?? -1;
        cmp = av - bv;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortKey, sortDir]);

  if (rows.length === 0) return <EmptyNote />;

  const toggleSort = (k: SuccessSortKey) => {
    if (sortKey === k) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(k);
      setSortDir(k === "key" ? "asc" : "desc");
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[12px]">
        <thead>
          <tr className="text-left text-[var(--fg-secondary)]">
            <SortHeader label={t("stats.col.key")} active={sortKey === "key"} dir={sortDir} align="left" onClick={() => toggleSort("key")} />
            <SortHeader label={t("stats.col.tasks")} active={sortKey === "tasks"} dir={sortDir} onClick={() => toggleSort("tasks")} />
            <SortHeader label={t("stats.outcome.proved")} active={sortKey === "proved"} dir={sortDir} onClick={() => toggleSort("proved")} />
            <SortHeader label={t("stats.outcome.disproved")} active={sortKey === "disproved"} dir={sortDir} onClick={() => toggleSort("disproved")} />
            <SortHeader label={t("stats.outcome.unprovable")} active={sortKey === "unprovable"} dir={sortDir} onClick={() => toggleSort("unprovable")} />
            <SortHeader label={t("stats.outcome.no_conclusion")} active={sortKey === "no_conclusion"} dir={sortDir} onClick={() => toggleSort("no_conclusion")} />
            <SortHeader label={t("stats.col.success")} active={sortKey === "success_rate"} dir={sortDir} onClick={() => toggleSort("success_rate")} />
          </tr>
        </thead>
        <tbody className="font-mono">
          {sorted.map((r) => {
            const totalOutcomes = r.proved + r.disproved + r.unprovable + r.no_conclusion;
            const ratePct = r.success_rate === null ? 0 : Math.max(0, Math.min(100, r.success_rate * 100));
            return (
              <tr key={r.key} className="border-t border-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-elevated)]">
                <td className={TD}>
                  <div className="flex flex-col gap-1">
                    <span>{r.key}</span>
                    {totalOutcomes > 0 ? (
                      <div
                        className="flex h-1.5 w-24 overflow-hidden rounded-full bg-[var(--bg-elevated)]"
                        title={`${t("stats.outcome.proved")}: ${r.proved} · ${t("stats.outcome.disproved")}: ${r.disproved} · ${t("stats.outcome.unprovable")}: ${r.unprovable} · ${t("stats.outcome.no_conclusion")}: ${r.no_conclusion}`}
                      >
                        {r.proved > 0 ? (
                          <span style={{ width: `${(r.proved / totalOutcomes) * 100}%`, background: OUTCOME_COLORS.proved }} />
                        ) : null}
                        {r.disproved > 0 ? (
                          <span style={{ width: `${(r.disproved / totalOutcomes) * 100}%`, background: OUTCOME_COLORS.disproved }} />
                        ) : null}
                        {r.unprovable > 0 ? (
                          <span style={{ width: `${(r.unprovable / totalOutcomes) * 100}%`, background: OUTCOME_COLORS.unprovable }} />
                        ) : null}
                        {r.no_conclusion > 0 ? (
                          <span style={{ width: `${(r.no_conclusion / totalOutcomes) * 100}%`, background: OUTCOME_COLORS.no_conclusion }} />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </td>
                <td className={TD_NUM}>{r.tasks}</td>
                <td className={TD_NUM}>{r.proved}</td>
                <td className={TD_NUM}>{r.disproved}</td>
                <td className={TD_NUM}>{r.unprovable}</td>
                <td className={TD_NUM}>{r.no_conclusion}</td>
                <td className={TD_NUM}>
                  <div className="inline-flex items-center justify-end gap-2">
                    <div className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-[var(--bg-elevated)] sm:block">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${ratePct}%`, background: "var(--accent-primary)" }}
                      />
                    </div>
                    <span>{formatPercent(r.success_rate)}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SuccessCard({ data }: { data: StatsPayload["outcomes"]["success"] }) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader title={t("stats.success.title")} />
      <CardBody className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <h3 className="m-0 mb-2 text-[12px] font-semibold">{t("stats.success.byModel")}</h3>
          <SuccessTable rows={data.by_model} />
        </div>
        <div className="min-w-0">
          <h3 className="m-0 mb-2 text-[12px] font-semibold">{t("stats.success.byAgent")}</h3>
          <SuccessTable rows={data.by_agent} />
        </div>
      </CardBody>
    </Card>
  );
}

export function UsageCard({ usage }: { usage: StatsPayload["usage"] }) {
  const { t } = useI18n();
  const tot = usage.totals;
  const pt = usage.per_task;

  const tokenComposition = [
    { key: "input", label: t("stats.usage.input"), value: tot.input_tokens, color: "var(--accent-info)" },
    { key: "output", label: t("stats.usage.output"), value: tot.output_tokens, color: "var(--accent-primary)" },
    { key: "cache_hit", label: t("stats.usage.cacheHit"), value: tot.cache_hit_tokens, color: "var(--status-ready-fg)" },
    { key: "cache_miss", label: t("stats.usage.cacheMiss"), value: tot.cache_miss_tokens, color: "var(--status-warn-fg)" },
    { key: "cache_w30", label: t("stats.usage.cacheWrite30m"), value: tot.cache_write_30m_tokens, color: "var(--status-muted-fg)" },
    { key: "cache_w12", label: t("stats.usage.cacheWrite12h"), value: tot.cache_write_12h_tokens, color: "var(--status-err-fg)" },
  ].filter((s) => s.value > 0);

  return (
    <Card>
      <CardHeader title={t("stats.usage.title")} subtitle={t("stats.usage.subscriptionNote")} />
      <CardBody>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Stat label={t("stats.usage.totalTokens")} value={formatCompact(tot.total_tokens)} testId="stats-total-tokens" />
          <Stat label={t("stats.usage.input")} value={formatCompact(tot.input_tokens)} />
          <Stat label={t("stats.usage.output")} value={formatCompact(tot.output_tokens)} />
          <Stat label={t("stats.usage.cost")} value={formatUsd(tot.cost_usd)} />
          <Stat label={t("stats.usage.cacheHit")} value={formatCompact(tot.cache_hit_tokens)} />
          <Stat label={t("stats.usage.cacheMiss")} value={formatCompact(tot.cache_miss_tokens)} />
          <Stat label={t("stats.usage.cacheWrite30m")} value={formatCompact(tot.cache_write_30m_tokens)} />
          <Stat label={t("stats.usage.cacheWrite12h")} value={formatCompact(tot.cache_write_12h_tokens)} />
          <Stat label={t("stats.usage.runs")} value={tot.runs} />
          <Stat label={t("stats.usage.llmCalls")} value={formatCompact(tot.llm_calls)} />
          <Stat label={t("stats.usage.toolCalls")} value={formatCompact(tot.tool_calls)} />
        </div>

        {tokenComposition.length > 0 ? (
          <div className="mt-4">
            <h3 className="m-0 mb-1.5 text-[12px] font-semibold text-[var(--fg-secondary)]">
              {t("stats.usage.composition")}
            </h3>
            <FunnelBar segments={tokenComposition} emptyLabel={t("stats.empty")} format={formatCompact} />
          </div>
        ) : null}

        <h3 className="m-0 mt-4 mb-2 text-[12px] font-semibold">{t("stats.usage.perTask", { n: pt.tasks })}</h3>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          <Stat
            label={t("stats.usage.avgTokens")}
            value={pt.avg_total_tokens === null ? "–" : formatCompact(pt.avg_total_tokens)}
          />
          <Stat label={t("stats.usage.avgCost")} value={formatUsd(pt.avg_cost_usd)} />
          <Stat label={t("stats.usage.avgDuration")} value={avg(pt.avg_duration_s)} />
          <Stat label={t("stats.usage.llmCalls")} value={avg(pt.avg_llm_calls)} />
          <Stat label={t("stats.usage.toolCalls")} value={avg(pt.avg_tool_calls)} />
        </div>
        {tot.runs_without_call_counts > 0 || tot.runs_without_tokens > 0 ? (
          <ul className="m-0 mt-3 list-none p-0 text-[11px] text-[var(--fg-muted)]">
            {tot.runs_without_call_counts > 0 ? (
              <li>{t("stats.usage.noCallCounts", { n: tot.runs_without_call_counts })}</li>
            ) : null}
            {tot.runs_without_tokens > 0 ? <li>{t("stats.usage.noTokens", { n: tot.runs_without_tokens })}</li> : null}
          </ul>
        ) : null}
      </CardBody>
    </Card>
  );
}

export function TrendCard({ daily }: { daily: StatsPayload["usage"]["daily"] }) {
  const { t } = useI18n();
  const [chartType, setChartType] = useState<TrendChartType>("area");
  const [showCacheHit, setShowCacheHit] = useState(true);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null);

  const hasCacheData = daily.some((d) => d.cache_hit_tokens > 0);
  const pinnedDay = pinnedIndex !== null && daily[pinnedIndex] ? daily[pinnedIndex].day : null;
  const chartLabels = {
    total: t("stats.trend.total"),
    avg: t("stats.trend.avg"),
    peak: t("stats.trend.peak"),
  };

  return (
    <Card>
      <CardHeader
        title={t("stats.trend.title")}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {pinnedDay ? (
              <button
                type="button"
                onClick={() => setPinnedIndex(null)}
                className="cursor-pointer rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--fg-primary)] hover:border-[var(--accent-info)]"
              >
                {t("stats.trend.pinned", { day: pinnedDay })} · {t("stats.trend.unpin")}
              </button>
            ) : null}
            {hasCacheData ? (
              <button
                type="button"
                aria-pressed={showCacheHit}
                onClick={() => setShowCacheHit((v) => !v)}
                className={toggleBtnClass(showCacheHit)}
              >
                {t("stats.trend.cacheHitOverlay")}
              </button>
            ) : null}
            <div className="flex gap-0.5 rounded-md border border-[var(--border-subtle)] p-0.5">
              {(["area", "bar"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={chartType === mode}
                  onClick={() => setChartType(mode)}
                  className={toggleBtnClass(chartType === mode)}
                >
                  {t(`stats.trend.${mode}` as MessageKey)}
                </button>
              ))}
            </div>
          </div>
        }
      />
      <CardBody className="grid gap-4 lg:grid-cols-3">
        <TrendChart
          points={daily.map((d) => ({
            label: d.day,
            value: d.total_tokens,
            secondaryValue: showCacheHit ? d.cache_hit_tokens : undefined,
          }))}
          ariaLabel={t("stats.trend.tokens")}
          emptyLabel={t("stats.trend.empty")}
          format={formatCompact}
          chartType={chartType}
          color="var(--accent-primary)"
          secondaryLabel={showCacheHit ? t("stats.trend.cacheHitOverlay") : undefined}
          secondaryColor="var(--accent-info)"
          activeIndex={activeIndex}
          onActiveIndexChange={setActiveIndex}
          pinnedIndex={pinnedIndex}
          onPinnedIndexChange={setPinnedIndex}
          labels={chartLabels}
        />
        <TrendChart
          points={daily.map((d) => ({ label: d.day, value: d.cost_usd }))}
          ariaLabel={t("stats.trend.cost")}
          emptyLabel={t("stats.trend.empty")}
          format={(v) => formatUsd(v)}
          chartType={chartType}
          color="var(--status-warn-fg)"
          activeIndex={activeIndex}
          onActiveIndexChange={setActiveIndex}
          pinnedIndex={pinnedIndex}
          onPinnedIndexChange={setPinnedIndex}
          labels={chartLabels}
        />
        <TrendChart
          points={daily.map((d) => ({ label: d.day, value: d.runs }))}
          ariaLabel={t("stats.trend.runs")}
          emptyLabel={t("stats.trend.empty")}
          format={formatCompact}
          chartType={chartType}
          color="var(--accent-info)"
          activeIndex={activeIndex}
          onActiveIndexChange={setActiveIndex}
          pinnedIndex={pinnedIndex}
          onPinnedIndexChange={setPinnedIndex}
          labels={chartLabels}
        />
      </CardBody>
    </Card>
  );
}

type BreakdownMetric = "total_tokens" | "cost_usd" | "runs" | "llm_calls" | "tool_calls";
type BreakdownSortKey =
  | "key"
  | "runs"
  | "total_tokens"
  | "input_tokens"
  | "output_tokens"
  | "cache_hit_tokens"
  | "cache_miss_tokens"
  | "cache_write_30m_tokens"
  | "cache_write_12h_tokens"
  | "cost_usd"
  | "llm_calls"
  | "tool_calls";

const BREAKDOWN_METRICS: Array<{
  key: BreakdownMetric;
  labelKey: MessageKey;
  color: string;
  format: (v: number) => string;
}> = [
  { key: "total_tokens", labelKey: "stats.usage.totalTokens", color: "var(--accent-primary)", format: formatCompact },
  { key: "cost_usd", labelKey: "stats.usage.cost", color: "var(--status-warn-fg)", format: (v) => formatUsd(v) },
  { key: "runs", labelKey: "stats.usage.runs", color: "var(--accent-info)", format: formatCompact },
  { key: "llm_calls", labelKey: "stats.usage.llmCalls", color: "var(--status-ready-fg)", format: formatCompact },
  { key: "tool_calls", labelKey: "stats.usage.toolCalls", color: "var(--status-muted-fg)", format: formatCompact },
];

function BreakdownPanel({ rows }: { rows: UsageRow[] }) {
  const { t } = useI18n();
  const [metric, setMetric] = useState<BreakdownMetric>("total_tokens");
  const [sortKey, setSortKey] = useState<BreakdownSortKey>("total_tokens");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const metricDef = BREAKDOWN_METRICS.find((m) => m.key === metric) ?? BREAKDOWN_METRICS[0];

  const barItems = useMemo(
    () =>
      [...rows]
        .sort((a, b) => b[metric] - a[metric])
        .map((r) => ({
          key: r.key,
          label: r.key,
          value: r[metric],
          sublabel: metric === "total_tokens" ? `${r.runs} ${t("stats.usage.runs")}` : undefined,
        })),
    [rows, metric, t]
  );

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const cmp = sortKey === "key" ? a.key.localeCompare(b.key) : a[sortKey] - b[sortKey];
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortKey, sortDir]);

  if (rows.length === 0) return <EmptyNote />;

  const toggleSort = (k: BreakdownSortKey) => {
    if (sortKey === k) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(k);
      setSortDir(k === "key" ? "asc" : "desc");
    }
  };

  const toggleSelect = (k: string) => setSelectedKey((prev) => (prev === k ? null : k));

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {BREAKDOWN_METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                aria-pressed={metric === m.key}
                onClick={() => setMetric(m.key)}
                className={toggleBtnClass(metric === m.key)}
              >
                {t(m.labelKey)}
              </button>
            ))}
          </div>
          {selectedKey ? (
            <button
              type="button"
              onClick={() => setSelectedKey(null)}
              className="cursor-pointer rounded px-2 py-0.5 text-[11px] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]"
            >
              {t("stats.breakdown.clearSelection")}
            </button>
          ) : null}
        </div>
        <HorizontalBarChart
          items={barItems}
          emptyLabel={t("stats.empty")}
          format={metricDef.format}
          color={metricDef.color}
          activeKey={hoveredKey}
          onActiveKeyChange={setHoveredKey}
          selectedKey={selectedKey}
          onSelectKey={toggleSelect}
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="text-left text-[var(--fg-secondary)]">
              <SortHeader label={t("stats.col.key")} active={sortKey === "key"} dir={sortDir} align="left" onClick={() => toggleSort("key")} />
              <SortHeader label={t("stats.usage.runs")} active={sortKey === "runs"} dir={sortDir} onClick={() => toggleSort("runs")} />
              <SortHeader label={t("stats.usage.totalTokens")} active={sortKey === "total_tokens"} dir={sortDir} onClick={() => toggleSort("total_tokens")} />
              <SortHeader label={t("stats.usage.input")} active={sortKey === "input_tokens"} dir={sortDir} onClick={() => toggleSort("input_tokens")} />
              <SortHeader label={t("stats.usage.output")} active={sortKey === "output_tokens"} dir={sortDir} onClick={() => toggleSort("output_tokens")} />
              <SortHeader label={t("stats.usage.cacheHit")} active={sortKey === "cache_hit_tokens"} dir={sortDir} onClick={() => toggleSort("cache_hit_tokens")} />
              <SortHeader label={t("stats.usage.cacheMiss")} active={sortKey === "cache_miss_tokens"} dir={sortDir} onClick={() => toggleSort("cache_miss_tokens")} />
              <SortHeader label={t("stats.usage.cacheWrite30m")} active={sortKey === "cache_write_30m_tokens"} dir={sortDir} onClick={() => toggleSort("cache_write_30m_tokens")} />
              <SortHeader label={t("stats.usage.cacheWrite12h")} active={sortKey === "cache_write_12h_tokens"} dir={sortDir} onClick={() => toggleSort("cache_write_12h_tokens")} />
              <SortHeader label={t("stats.usage.cost")} active={sortKey === "cost_usd"} dir={sortDir} onClick={() => toggleSort("cost_usd")} />
              <SortHeader label={t("stats.usage.llmCalls")} active={sortKey === "llm_calls"} dir={sortDir} onClick={() => toggleSort("llm_calls")} />
              <SortHeader label={t("stats.usage.toolCalls")} active={sortKey === "tool_calls"} dir={sortDir} onClick={() => toggleSort("tool_calls")} />
            </tr>
          </thead>
          <tbody className="font-mono">
            {sortedRows.map((r) => {
              const isHighlighted = hoveredKey === r.key || selectedKey === r.key;
              const isDimmed = Boolean((hoveredKey || selectedKey) && !isHighlighted);
              return (
                <tr
                  key={r.key}
                  onMouseEnter={() => setHoveredKey(r.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onClick={() => toggleSelect(r.key)}
                  className={`cursor-pointer border-t border-[var(--border-subtle)] transition-colors ${
                    isHighlighted ? "bg-[var(--bg-elevated)]" : "hover:bg-[var(--bg-elevated)]"
                  }`}
                  style={{ opacity: isDimmed ? 0.55 : 1 }}
                >
                  <td className={TD}>{r.key}</td>
                  <td className={TD_NUM}>{r.runs}</td>
                  <td className={TD_NUM}>{formatCompact(r.total_tokens)}</td>
                  <td className={TD_NUM}>{formatCompact(r.input_tokens)}</td>
                  <td className={TD_NUM}>{formatCompact(r.output_tokens)}</td>
                  <td className={TD_NUM}>{formatCompact(r.cache_hit_tokens)}</td>
                  <td className={TD_NUM}>{formatCompact(r.cache_miss_tokens)}</td>
                  <td className={TD_NUM}>{formatCompact(r.cache_write_30m_tokens)}</td>
                  <td className={TD_NUM}>{formatCompact(r.cache_write_12h_tokens)}</td>
                  <td className={TD_NUM}>{formatUsd(r.cost_usd)}</td>
                  <td className={TD_NUM}>{formatCompact(r.llm_calls)}</td>
                  <td className={TD_NUM}>{formatCompact(r.tool_calls)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function BreakdownCard({ breakdowns }: { breakdowns: StatsPayload["usage"]["breakdowns"] }) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader title={t("stats.breakdown.title")} />
      <CardBody>
        <Tabs defaultValue="model">
          <TabsList className="overflow-x-auto">
            {USAGE_DIMENSIONS.map((d) => (
              <TabsTrigger key={d} value={d}>
                {t(`stats.dim.${d}` as MessageKey)}
              </TabsTrigger>
            ))}
          </TabsList>
          {USAGE_DIMENSIONS.map((d) => (
            <TabsContent key={d} value={d} className="pt-3">
              <BreakdownPanel rows={breakdowns[d] ?? []} />
            </TabsContent>
          ))}
        </Tabs>
      </CardBody>
    </Card>
  );
}
