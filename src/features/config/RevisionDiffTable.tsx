import { useI18n } from "../../i18n/I18nContext";
import type { ConfigRevisionItem } from "../../types";

export interface RevisionDiffTableProps {
  items: ConfigRevisionItem[];
}

function formatVal(val: unknown): { text: string; full?: string } {
  if (val === undefined) return { text: "undefined" };
  if (val === null) return { text: "null" };
  if (typeof val === "boolean" || typeof val === "number") return { text: String(val) };
  if (typeof val === "string") return { text: val === "" ? '""' : val };
  const raw = JSON.stringify(val);
  if (raw.length > 80) {
    const label = Array.isArray(val) ? `[${val.length}] ${raw.slice(0, 64)}…` : `${raw.slice(0, 72)}…`;
    return { text: label, full: raw };
  }
  return { text: raw };
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").slice(0, 16) + "Z";
}

export function RevisionDiffTable({ items }: RevisionDiffTableProps) {
  const { t } = useI18n();

  if (items.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-[13px] text-[var(--fg-secondary)]">
        {t("config.revisionsEmpty")}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60">
            <th className="px-3 py-2 text-[11px] leading-4 font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)] whitespace-nowrap">
              {t("config.revColId")}
            </th>
            <th className="px-3 py-2 text-[11px] leading-4 font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)] whitespace-nowrap">
              {t("config.revColTime")}
            </th>
            <th className="px-3 py-2 text-[11px] leading-4 font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)] whitespace-nowrap">
              {t("config.revColActor")}
            </th>
            <th className="px-3 py-2 text-[11px] leading-4 font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)] whitespace-nowrap">
              {t("config.revColChanges")}
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((r) => {
            const entries = Object.entries(r.diff ?? {});
            return (
              <tr
                key={r.id}
                className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-elevated)]/50 transition-colors"
              >
                <td className="px-3 py-2.5 text-[13px] font-mono-tabular font-medium text-[var(--fg-primary)] whitespace-nowrap align-top">
                  #{r.id}
                </td>
                <td
                  className="px-3 py-2.5 text-[12px] font-mono-tabular text-[var(--fg-secondary)] whitespace-nowrap align-top"
                  title={r.ts ?? undefined}
                >
                  {formatTimestamp(r.ts)}
                </td>
                <td className="px-3 py-2.5 text-[12px] font-mono-tabular text-[var(--fg-primary)] whitespace-nowrap align-top">
                  {r.actor || "-"}
                </td>
                <td className="px-3 py-2.5 align-top">
                  {entries.length === 0 ? (
                    <span className="text-[12px] text-[var(--fg-muted)]">-</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {entries.map(([key, pair]) => {
                        const [oldVal, newVal] = Array.isArray(pair) ? pair : [undefined, pair];
                        const oldFmt = formatVal(oldVal);
                        const newFmt = formatVal(newVal);
                        return (
                          <span
                            key={key}
                            className="inline-flex flex-wrap items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-2 py-0.5 text-[12px] font-mono-tabular"
                          >
                            <span className="text-[var(--fg-secondary)]">{key}:</span>
                            <span
                              className="rounded bg-[var(--status-err-bg)] px-1.5 py-0.25 text-[var(--status-err-fg)] line-through"
                              title={oldFmt.full}
                            >
                              {oldFmt.text}
                            </span>
                            <span className="text-[var(--fg-muted)]">→</span>
                            <span
                              className="rounded bg-[var(--status-ok-bg)] px-1.5 py-0.25 text-[var(--status-ok-fg)]"
                              title={newFmt.full}
                            >
                              {newFmt.text}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
