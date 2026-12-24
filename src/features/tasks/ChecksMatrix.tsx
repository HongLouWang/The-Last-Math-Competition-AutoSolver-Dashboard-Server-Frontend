import { CheckCircle2, ChevronDown, XCircle } from "lucide-react";
import { useMemo } from "react";
import { CopyButton } from "../../components/ui/CopyButton";
import { useI18n } from "../../i18n/I18nContext";
import type { DeterministicCheckItem, DeterministicCheckResult } from "../../types";

export interface ChecksMatrixProps {
  checkResult: DeterministicCheckResult | Record<string, unknown> | null | undefined;
}

const CANONICAL_ORDER = ["forbidden_tokens", "lake_build", "axioms", "latex", "layout", "scripts"];

function isDeterministicCheckResult(
  value: DeterministicCheckResult | Record<string, unknown> | null | undefined
): value is DeterministicCheckResult {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if (typeof record.ok !== "boolean" || !Array.isArray(record.items)) return false;
  return record.items.every(
    (item) =>
      item !== null &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).name === "string" &&
      typeof (item as Record<string, unknown>).ok === "boolean"
  );
}

function sortCheckItems(items: DeterministicCheckItem[]): DeterministicCheckItem[] {
  return [...items].sort((a, b) => {
    const idxA = CANONICAL_ORDER.indexOf(a.name);
    const idxB = CANONICAL_ORDER.indexOf(b.name);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return 0;
  });
}

export function ChecksMatrix({ checkResult }: ChecksMatrixProps) {
  const { t } = useI18n();

  const parsed = useMemo(() => {
    if (!isDeterministicCheckResult(checkResult)) return null;
    const items = sortCheckItems(checkResult.items);
    const passed = items.filter((item) => item.ok).length;
    return {
      ok: checkResult.ok,
      items,
      passed,
      total: items.length,
    };
  }, [checkResult]);

  if (!checkResult) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-4">
        <div className="text-[13px] font-semibold text-[var(--fg-primary)]">{t("taskDetail.checksTitle")}</div>
        <p className="mt-2 mb-0 text-[12px] text-[var(--fg-secondary)]">{t("taskDetail.checksEmpty")}</p>
      </div>
    );
  }

  if (!parsed) {
    const raw = JSON.stringify(checkResult, null, 2);
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
          <h3 className="m-0 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
            {t("taskDetail.checksTitle")}
          </h3>
          <CopyButton value={raw} label={t("taskDetail.copyLog")} />
        </div>
        <pre className="mt-3 mb-0 max-h-72 overflow-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[12px] leading-5 font-mono-tabular text-[var(--fg-primary)]">
          {raw}
        </pre>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 px-3.5 py-2.5">
        <h3 className="m-0 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
          {t("taskDetail.checksTitle")}
        </h3>
        <span
          className={[
            "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[12px] leading-4 font-medium font-mono-tabular",
            parsed.ok
              ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-fg)]/30"
              : "bg-[var(--status-err-bg)] text-[var(--status-err-fg)] border-[var(--status-err-fg)]/30",
          ].join(" ")}
        >
          {parsed.ok
            ? t("taskDetail.checksPassedCount", { passed: parsed.passed, total: parsed.total })
            : `${t("taskDetail.checksFailed")} (${parsed.passed}/${parsed.total})`}
        </span>
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {parsed.items.map((item) => {
          const detail = typeof item.detail === "string" ? item.detail.trim() : "";
          const isShortInline = item.ok && detail.length > 0 && detail.length <= 80 && !detail.includes("\n");
          const showDisclosure = detail.length > 0 && !isShortInline;

          return (
            <div key={item.name} className="px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-ok-fg)]" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-[var(--status-err-fg)]" aria-hidden="true" />
                  )}
                  <span className="font-mono-tabular text-[12px] font-medium text-[var(--fg-primary)]">
                    {item.name}
                  </span>
                </div>

                {isShortInline ? (
                  <code className="text-[11px] font-mono-tabular text-[var(--fg-secondary)] break-all">
                    {detail}
                  </code>
                ) : null}
              </div>

              {showDisclosure ? (
                <details open={!item.ok} className="mt-2 group">
                  <summary className="flex items-center justify-between gap-2 cursor-pointer list-none select-none text-[11px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]">
                    <span className="inline-flex items-center gap-1">
                      <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                      <span>{item.ok ? "Output" : "Error log"}</span>
                    </span>
                  </summary>
                  <div className="mt-1.5 rounded-md border border-[var(--border-subtle)] bg-[#09090b] text-[#fafafa] overflow-hidden">
                    <div className="flex items-center justify-end border-b border-[#27272a] bg-[#121215] px-2 py-1">
                      <CopyButton value={detail} label={t("taskDetail.copyLog")} />
                    </div>
                    <pre className="m-0 max-h-64 overflow-auto p-2.5 text-[12px] leading-5 font-mono-tabular whitespace-pre-wrap break-words">
                      {detail}
                    </pre>
                  </div>
                </details>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
