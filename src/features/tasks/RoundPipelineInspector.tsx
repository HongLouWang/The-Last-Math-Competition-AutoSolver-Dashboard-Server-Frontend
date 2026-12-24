import { useMemo, useState } from "react";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Card, CardHeader } from "../../components/ui/Card";
import { CopyButton } from "../../components/ui/CopyButton";
import { useI18n } from "../../i18n/I18nContext";
import type { TaskRoundItem } from "../../types";
import { ChecksMatrix } from "./ChecksMatrix";
import { ReviewVerdictPane } from "./ReviewVerdictPane";

export interface RoundPipelineInspectorProps {
  rounds: TaskRoundItem[];
  selectedRoundN: number | null;
  onSelectRound: (roundN: number) => void;
}

function formatDuration(startedAt: string | null, finishedAt: string | null): string | null {
  if (!startedAt) return null;
  const start = new Date(startedAt).getTime();
  if (Number.isNaN(start)) return null;
  const end = finishedAt ? new Date(finishedAt).getTime() : Date.now();
  if (Number.isNaN(end) || end < start) return null;
  const totalSec = Math.floor((end - start) / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

export function RoundPipelineInspector({ rounds, selectedRoundN, onSelectRound }: RoundPipelineInspectorProps) {
  const { t } = useI18n();
  const [viewMode, setViewMode] = useState<"structured" | "raw">("structured");

  const sortedDesc = useMemo(() => [...rounds].sort((a, b) => b.n - a.n), [rounds]);

  const activeRound = useMemo(() => {
    if (sortedDesc.length === 0) return null;
    if (selectedRoundN !== null) {
      const match = sortedDesc.find((r) => r.n === selectedRoundN);
      if (match) return match;
    }
    return sortedDesc[0];
  }, [sortedDesc, selectedRoundN]);

  if (sortedDesc.length === 0 || !activeRound) {
    return (
      <Card>
        <CardHeader title={t("taskDetail.roundsTitle")} />
        <div className="p-4 text-[13px] text-[var(--fg-secondary)]">{t("taskDetail.noRounds")}</div>
      </Card>
    );
  }

  const rawPayload = JSON.stringify(
    {
      round: activeRound.n,
      status: activeRound.status,
      reviewer_provider: activeRound.reviewer_provider,
      reviewer_model: activeRound.reviewer_model,
      check_result: activeRound.check_result,
      review_verdict: activeRound.review_verdict,
    },
    null,
    2
  );

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={t("taskDetail.roundsTitle")}
        subtitle={
          <span className="inline-flex items-center gap-2 font-mono-tabular">
            <span>{t("taskDetail.roundLabel", { n: activeRound.n })}</span>
            <StatusBadge value={activeRound.status} />
          </span>
        }
        actions={
          <div
            role="group"
            aria-label="Inspector view mode"
            className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === "structured"}
              onClick={() => setViewMode("structured")}
              className={[
                "rounded px-2.5 py-1 text-[12px] leading-4 font-medium transition-colors cursor-pointer",
                viewMode === "structured"
                  ? "bg-[var(--bg-surface)] text-[var(--fg-primary)] shadow-xs"
                  : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
              ].join(" ")}
            >
              {t("common.structured")}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "raw"}
              onClick={() => setViewMode("raw")}
              className={[
                "rounded px-2.5 py-1 text-[12px] leading-4 font-medium transition-colors cursor-pointer",
                viewMode === "raw"
                  ? "bg-[var(--bg-surface)] text-[var(--fg-primary)] shadow-xs"
                  : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
              ].join(" ")}
            >
              {t("common.rawJson")}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)]">
        {/* Responsive Round Selector: horizontal pill strip on <768px, 220px vertical timeline rail on >=768px */}
        <div className="border-b md:border-b-0 md:border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-2.5">
          <div className="flex flex-row md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-1 md:pb-0">
            {sortedDesc.map((round) => {
              const isSelected = round.n === activeRound.n;
              const duration = formatDuration(round.started_at, round.finished_at);
              return (
                <button
                  key={round.id}
                  type="button"
                  onClick={() => onSelectRound(round.n)}
                  aria-current={isSelected ? "step" : undefined}
                  className={[
                    "shrink-0 md:shrink md:w-full rounded-md border px-2.5 py-2 text-left transition-colors cursor-pointer",
                    isSelected
                      ? "border-[var(--accent-info)] bg-[var(--status-info-bg)]/45"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[12px] font-semibold text-[var(--fg-primary)] whitespace-nowrap">
                      {t("taskDetail.roundLabel", { n: round.n })}
                    </span>
                    <StatusBadge value={round.status} />
                  </div>
                  <div className="mt-1 hidden md:flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                    <span className="truncate">{round.reviewer_model || "-"}</span>
                    {duration ? <span className="shrink-0">{duration}</span> : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Round Inspector Pane */}
        <div className="p-4 min-w-0">
          {viewMode === "raw" ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[#09090b] text-[#fafafa] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#27272a] bg-[#121215] px-3 py-1.5">
                <span className="text-[11px] font-mono-tabular text-[#a1a1aa]">
                  {t("taskDetail.roundLabel", { n: activeRound.n })} · JSON
                </span>
                <CopyButton value={rawPayload} />
              </div>
              <pre className="m-0 max-h-[520px] overflow-auto p-3 text-[12px] leading-5 font-mono-tabular">
                {rawPayload}
              </pre>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <ChecksMatrix checkResult={activeRound.check_result} />
              <ReviewVerdictPane
                verdict={activeRound.review_verdict}
                reviewerModel={activeRound.reviewer_model}
                reviewerProvider={activeRound.reviewer_provider}
              />
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
