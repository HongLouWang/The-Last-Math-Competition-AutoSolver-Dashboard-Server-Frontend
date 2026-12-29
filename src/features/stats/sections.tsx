import { useState } from "react";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { MessageKey, useI18n } from "../../i18n/I18nContext";
import { FunnelBar, Histogram, TrendChart } from "./charts";
import { formatCompact, formatPercent, formatUsd } from "./statsQuery";
import { USAGE_DIMENSIONS, type StatsPayload, type SuccessRow, type UsageRow } from "./types";

const OUTCOME_KEYS = ["proved", "disproved", "unprovable", "no_conclusion", "in_progress"] as const;

const TH = "px-2 py-1 font-medium";
const TH_NUM = `${TH} text-right`;
const TD = "px-2 py-1";
const TD_NUM = `${TD} text-right`;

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

export function OutcomesCard({ data }: { data: StatsPayload["outcomes"] }) {
  const { t } = useI18n();
  const [level, setLevel] = useState<"problem" | "task">("problem");
  const counts = level === "problem" ? data.by_problem : data.by_task;
  const categories = Object.entries(counts.unprovable_by_category);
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
                className={`cursor-pointer rounded px-2 py-1 text-[12px] ${
                  level === lv
                    ? "bg-[var(--bg-elevated)] text-[var(--fg-primary)]"
                    : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                }`}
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

function SuccessTable({ rows }: { rows: SuccessRow[] }) {
  const { t } = useI18n();
  if (rows.length === 0) return <EmptyNote />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[12px]">
        <thead>
          <tr className="text-left text-[var(--fg-secondary)]">
            <th className={TH}>{t("stats.col.key")}</th>
            <th className={TH_NUM}>{t("stats.col.tasks")}</th>
            <th className={TH_NUM}>{t("stats.outcome.proved")}</th>
            <th className={TH_NUM}>{t("stats.outcome.disproved")}</th>
            <th className={TH_NUM}>{t("stats.outcome.unprovable")}</th>
            <th className={TH_NUM}>{t("stats.outcome.no_conclusion")}</th>
            <th className={TH_NUM}>{t("stats.col.success")}</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-[var(--border-subtle)]">
              <td className={TD}>{r.key}</td>
              <td className={TD_NUM}>{r.tasks}</td>
              <td className={TD_NUM}>{r.proved}</td>
              <td className={TD_NUM}>{r.disproved}</td>
              <td className={TD_NUM}>{r.unprovable}</td>
              <td className={TD_NUM}>{r.no_conclusion}</td>
              <td className={TD_NUM}>{formatPercent(r.success_rate)}</td>
            </tr>
          ))}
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
  const series = (pick: (d: (typeof daily)[number]) => number) => daily.map((d) => ({ label: d.day, value: pick(d) }));
  return (
    <Card>
      <CardHeader title={t("stats.trend.title")} />
      <CardBody className="grid gap-4 md:grid-cols-3">
        <TrendChart
          points={series((d) => d.total_tokens)}
          ariaLabel={t("stats.trend.tokens")}
          emptyLabel={t("stats.trend.empty")}
          format={formatCompact}
        />
        <TrendChart
          points={series((d) => d.cost_usd)}
          ariaLabel={t("stats.trend.cost")}
          emptyLabel={t("stats.trend.empty")}
          format={(v) => formatUsd(v)}
        />
        <TrendChart points={series((d) => d.runs)} ariaLabel={t("stats.trend.runs")} emptyLabel={t("stats.trend.empty")} />
      </CardBody>
    </Card>
  );
}

function BreakdownTable({ rows }: { rows: UsageRow[] }) {
  const { t } = useI18n();
  if (rows.length === 0) return <EmptyNote />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[12px]">
        <thead>
          <tr className="text-left text-[var(--fg-secondary)]">
            <th className={TH}>{t("stats.col.key")}</th>
            <th className={TH_NUM}>{t("stats.usage.runs")}</th>
            <th className={TH_NUM}>{t("stats.usage.totalTokens")}</th>
            <th className={TH_NUM}>{t("stats.usage.input")}</th>
            <th className={TH_NUM}>{t("stats.usage.output")}</th>
            <th className={TH_NUM}>{t("stats.usage.cacheHit")}</th>
            <th className={TH_NUM}>{t("stats.usage.cacheMiss")}</th>
            <th className={TH_NUM}>{t("stats.usage.cacheWrite30m")}</th>
            <th className={TH_NUM}>{t("stats.usage.cacheWrite12h")}</th>
            <th className={TH_NUM}>{t("stats.usage.cost")}</th>
            <th className={TH_NUM}>{t("stats.usage.llmCalls")}</th>
            <th className={TH_NUM}>{t("stats.usage.toolCalls")}</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-[var(--border-subtle)]">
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
          ))}
        </tbody>
      </table>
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
              <BreakdownTable rows={breakdowns[d] ?? []} />
            </TabsContent>
          ))}
        </Tabs>
      </CardBody>
    </Card>
  );
}
