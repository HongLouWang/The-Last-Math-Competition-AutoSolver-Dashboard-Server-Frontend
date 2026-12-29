import { BarChart3, RefreshCw } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { useHashRoute } from "../../app/router";
import { Button } from "../../components/ui/Button";
import { Card, CardBody } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { MessageKey, useI18n } from "../../i18n/I18nContext";
import { formatLocalTimestamp } from "../../utils/time";
import { BreakdownCard, OutcomesCard, ReviewPrCard, SuccessCard, TrendCard, TriageCard, UsageCard } from "./sections";
import { STATS_RANGES, browserTimeZone, buildStatsPath, parseRange } from "./statsQuery";
import type { StatsPayload, StatsRange } from "./types";

const INPUT_CLASS =
  "h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]";

/** Convert a `datetime-local` value (browser local time) to an ISO-8601 UTC string. */
function toIso(local: string): string | null {
  if (!local) return null;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Convert an ISO-8601 string to a `datetime-local` value in browser local time. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function StatsPage() {
  const { t } = useI18n();
  const { searchParams, setQueryParams } = useHashRoute();
  const range = parseRange(searchParams.get("range"));
  const since = searchParams.get("since");
  const until = searchParams.get("until");
  const [tz] = useState(browserTimeZone);
  const [draftSince, setDraftSince] = useState(() => toLocalInput(since));
  const [draftUntil, setDraftUntil] = useState(() => toLocalInput(until));
  // Set by the Refresh button; consumed by the next fetch so only that request bypasses the cache.
  const freshRef = useRef(false);

  const ready = range !== "custom" || Boolean(since);
  const query = { range, since, until, tz };
  const res = useResource<StatsPayload>(ready ? buildStatsPath(query) : null, {
    fetcher: () => {
      const fresh = freshRef.current;
      freshRef.current = false;
      return api<StatsPayload>("GET", buildStatsPath({ ...query, fresh }));
    },
  });

  const selectRange = (r: StatsRange) =>
    setQueryParams(r === "custom" ? { range: r } : { range: r, since: null, until: null });
  const applyCustom = () => setQueryParams({ range: "custom", since: toIso(draftSince), until: toIso(draftUntil) });
  const refresh = () => {
    freshRef.current = true;
    res.reload();
  };

  const data = res.data;
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[var(--accent-info)]" />
          <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">{t("stats.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {STATS_RANGES.map((r) => (
            <Button
              key={r}
              size="sm"
              variant={r === range ? "primary" : "secondary"}
              aria-pressed={r === range}
              onClick={() => selectRange(r)}
            >
              {t(`stats.range.${r}` as MessageKey)}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={refresh} disabled={!ready || res.isRefreshing}>
            <RefreshCw className={`h-4 w-4 ${res.isRefreshing ? "animate-spin" : ""}`.trim()} />
            {t("stats.refresh")}
          </Button>
        </div>
      </div>

      {range === "custom" ? (
        <div className="flex flex-wrap items-end gap-2 text-[12px] text-[var(--fg-secondary)]">
          <label className="flex flex-col gap-1">
            {t("stats.since")}
            <input
              type="datetime-local"
              className={INPUT_CLASS}
              value={draftSince}
              onChange={(e) => setDraftSince(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1">
            {t("stats.until")}
            <input
              type="datetime-local"
              className={INPUT_CLASS}
              value={draftUntil}
              onChange={(e) => setDraftUntil(e.target.value)}
            />
          </label>
          <Button size="sm" variant="primary" onClick={applyCustom} disabled={!draftSince}>
            {t("stats.apply")}
          </Button>
        </div>
      ) : null}

      {data ? (
        <p className="m-0 text-[12px] text-[var(--fg-muted)]">
          {t("stats.generatedAt", { at: formatLocalTimestamp(data.generated_at) })}
          {data.cached ? ` ${t("stats.cached")}` : null}
        </p>
      ) : null}

      {res.error ? (
        <Card>
          <CardBody>
            <p className="m-0 text-[13px] text-[var(--status-err-fg)]" role="alert">
              {t("common.errorTitle")}: {res.error.detail || res.error.message}
            </p>
          </CardBody>
        </Card>
      ) : null}

      {res.initialLoading ? <Skeleton className="h-64" /> : null}

      {data ? (
        <>
          <OutcomesCard data={data.outcomes} />
          <div className="grid gap-4 lg:grid-cols-2">
            <TriageCard data={data.outcomes.triage} />
            <ReviewPrCard review={data.outcomes.review} prs={data.outcomes.prs} />
          </div>
          <SuccessCard data={data.outcomes.success} />
          <UsageCard usage={data.usage} />
          <TrendCard daily={data.usage.daily} />
          <BreakdownCard breakdowns={data.usage.breakdowns} />
        </>
      ) : null}
    </section>
  );
}
