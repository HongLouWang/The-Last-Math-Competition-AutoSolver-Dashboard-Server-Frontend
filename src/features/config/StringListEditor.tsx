import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/I18nContext";

export interface StringListEditorProps {
  label: string;
  value: string[];
  disabled?: boolean;
  onChange: (next: string[]) => void;
}

export function StringListEditor({ label, value, disabled = false, onChange }: StringListEditorProps) {
  const { t } = useI18n();
  const [draftEntry, setDraftEntry] = useState("");

  function updateItem(idx: number, nextVal: string) {
    onChange(value.map((item, i) => (i === idx ? nextVal : item)));
  }

  function moveItem(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChange(next);
  }

  function removeItem(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
  }

  function addEntry() {
    const trimmed = draftEntry.trim();
    if (!trimmed) return;
    onChange([...value, trimmed]);
    setDraftEntry("");
  }

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      {value.length === 0 ? (
        <div className="rounded-md border border-dashed border-[var(--border-subtle)] px-3 py-2 text-[12px] text-[var(--fg-muted)]">
          {t("config.emptyList")}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {value.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="font-mono-tabular text-[11px] font-semibold text-[var(--fg-muted)] w-5">
                #{idx + 1}
              </span>
              <input
                type="text"
                aria-label={`${label} #${idx + 1}`}
                value={item}
                disabled={disabled}
                onChange={(e) => updateItem(idx, e.target.value)}
                className="h-7 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
              />
              <button
                type="button"
                aria-label={t("config.moveUp")}
                title={t("config.moveUp")}
                disabled={disabled || idx === 0}
                onClick={() => moveItem(idx, -1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label={t("config.moveDown")}
                title={t("config.moveDown")}
                disabled={disabled || idx === value.length - 1}
                onClick={() => moveItem(idx, 1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label={t("config.removeItem")}
                title={t("config.removeItem")}
                disabled={disabled}
                onClick={() => removeItem(idx)}
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--status-err-fg)] hover:bg-[var(--status-err-bg)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder={t("config.stringListPlaceholder")}
          value={draftEntry}
          disabled={disabled}
          onChange={(e) => setDraftEntry(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addEntry();
            }
          }}
          className="h-7 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        />
        <Button type="button" variant="secondary" size="sm" disabled={disabled || !draftEntry.trim()} onClick={addEntry}>
          <Plus className="h-3.5 w-3.5" />
          {t("config.addUrl")}
        </Button>
      </div>
    </div>
  );
}
