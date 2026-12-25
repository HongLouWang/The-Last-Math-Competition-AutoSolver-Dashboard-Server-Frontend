import { ChevronDown, ChevronUp, Loader2, RotateCcw, Save } from "lucide-react";
import { useState } from "react";
import { useI18n } from "../../i18n/I18nContext";
import { Button } from "../../components/ui/Button";

export interface UnsavedChangeItem {
  path: string;
  label: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface UnsavedChangesBarProps {
  changes: UnsavedChangeItem[];
  saving: boolean;
  onDiscard: () => void;
  onSave: () => void;
}

function formatDiffVal(val: unknown): string {
  if (val === undefined) return "undefined";
  if (val === null) return "null";
  if (typeof val === "boolean" || typeof val === "number") return String(val);
  if (typeof val === "string") return val === "" ? '""' : val;
  if (Array.isArray(val)) {
    if (val.length === 0) return "[]";
    return `[${val.length}] ${JSON.stringify(val)}`;
  }
  return JSON.stringify(val);
}

export function UnsavedChangesBar({ changes, saving, onDiscard, onSave }: UnsavedChangesBarProps) {
  const { t } = useI18n();
  const [previewOpen, setPreviewOpen] = useState(false);

  if (changes.length === 0) return null;

  return (
    <div
      role="region"
      aria-label={t("config.unsavedRegion")}
      className="sticky bottom-3 z-30 rounded-lg border border-[var(--status-warn-fg)]/45 bg-[var(--bg-surface)] shadow-xl"
    >
      {previewOpen ? (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/70 px-4 py-2.5">
          <div className="flex flex-col gap-1.5">
            {changes.map((c) => (
              <div
                key={c.path}
                className="flex flex-wrap items-center gap-1.5 text-[12px] font-mono-tabular"
              >
                <span className="text-[var(--fg-secondary)]">{c.path}:</span>
                <span className="rounded bg-[var(--status-err-bg)] px-1.5 py-0.5 text-[var(--status-err-fg)] line-through max-w-md truncate" title={formatDiffVal(c.oldValue)}>
                  {formatDiffVal(c.oldValue)}
                </span>
                <span className="text-[var(--fg-muted)]">→</span>
                <span className="rounded bg-[var(--status-ok-bg)] px-1.5 py-0.5 text-[var(--status-ok-fg)] max-w-md truncate" title={formatDiffVal(c.newValue)}>
                  {formatDiffVal(c.newValue)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--status-warn-fg)]" />
          <span className="text-[13px] font-medium font-mono-tabular text-[var(--fg-primary)]">
            {t("config.unsavedCount", { count: changes.length })}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPreviewOpen((v) => !v)}
            aria-expanded={previewOpen}
          >
            {previewOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            {t("config.previewDiff")}
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" disabled={saving} onClick={onDiscard}>
            <RotateCcw className="h-3.5 w-3.5" />
            {t("common.discard")}
          </Button>
          <Button variant="primary" size="sm" disabled={saving} onClick={onSave}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Save className="h-3.5 w-3.5" />}
            {saving ? t("common.saving") : t("config.saveChanges")}
          </Button>
        </div>
      </div>
    </div>
  );
}
