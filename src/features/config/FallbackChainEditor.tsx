import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/I18nContext";
import { AGENT_CLI_IDS, type RoleFallbackEntry, type RoleFallbackSpec } from "../../types";

export interface FallbackChainEditorProps {
  label: string;
  value: RoleFallbackEntry[];
  profileNames?: string[];
  disabled?: boolean;
  onChange: (next: RoleFallbackEntry[]) => void;
}

const CLI_OPTIONS: Array<RoleFallbackSpec["cli"]> = [...AGENT_CLI_IDS];

function normalizeOptional(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

export function FallbackChainEditor({
  label,
  value,
  profileNames = [],
  disabled = false,
  onChange,
}: FallbackChainEditorProps) {
  const { t } = useI18n();

  function updateItem(idx: number, patch: Partial<RoleFallbackSpec>) {
    const next = value.map((item, i) => (i === idx && typeof item !== "string" ? { ...item, ...patch } : item));
    onChange(next);
  }

  function updateProfileItem(idx: number, profileName: string) {
    const next = value.map((item, i) => (i === idx ? profileName : item));
    onChange(next);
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

  function addItem() {
    onChange([...value, { cli: "zcode", model: "", reasoning_level: null, effort: null }]);
  }

  function addProfileItem() {
    if (profileNames.length === 0) return;
    onChange([...value, profileNames[0]]);
  }

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      {value.length === 0 ? (
        <div className="rounded-md border border-dashed border-[var(--border-subtle)] px-3 py-2 text-[12px] text-[var(--fg-muted)]">
          {t("config.emptyList")}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {value.map((item, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 p-2"
            >
              <span className="font-mono-tabular text-[11px] font-semibold text-[var(--fg-muted)] w-5">
                #{idx + 1}
              </span>
              {typeof item === "string" ? (
                <select
                  aria-label={t("config.fallbackProfile")}
                  value={item}
                  disabled={disabled}
                  onChange={(e) => updateProfileItem(idx, e.target.value)}
                  className="h-7 min-w-[180px] flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                >
                  {!profileNames.includes(item) ? <option value={item}>{item}</option> : null}
                  {profileNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <select
                    aria-label={t("config.fallbackCli")}
                    value={item.cli}
                    disabled={disabled}
                    onChange={(e) => updateItem(idx, { cli: e.target.value as RoleFallbackSpec["cli"] })}
                    className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                  >
                    {CLI_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    aria-label={t("config.fallbackModel")}
                    placeholder={t("config.fallbackModel")}
                    value={item.model}
                    disabled={disabled}
                    onChange={(e) => updateItem(idx, { model: e.target.value })}
                    className="h-7 min-w-[140px] flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                  />
                  <input
                    type="text"
                    aria-label={t("config.fallbackReasoning")}
                    placeholder={t("config.fallbackReasoning")}
                    value={item.reasoning_level ?? ""}
                    disabled={disabled}
                    onChange={(e) => updateItem(idx, { reasoning_level: normalizeOptional(e.target.value) })}
                    className="h-7 w-24 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                  />
                  <input
                    type="text"
                    aria-label={t("config.fallbackEffort")}
                    placeholder={t("config.fallbackEffort")}
                    value={item.effort ?? ""}
                    disabled={disabled}
                    onChange={(e) => updateItem(idx, { effort: normalizeOptional(e.target.value) })}
                    className="h-7 w-24 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                  />
                </>
              )}
              <div className="flex items-center gap-1">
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
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {profileNames.length > 0 ? (
          <Button type="button" variant="secondary" size="sm" disabled={disabled} onClick={addProfileItem}>
            <Plus className="h-3.5 w-3.5" />
            {t("config.addProfileFallback")}
          </Button>
        ) : null}
        <Button type="button" variant="secondary" size="sm" disabled={disabled} onClick={addItem}>
          <Plus className="h-3.5 w-3.5" />
          {t("config.addFallback")}
        </Button>
      </div>
    </div>
  );
}
