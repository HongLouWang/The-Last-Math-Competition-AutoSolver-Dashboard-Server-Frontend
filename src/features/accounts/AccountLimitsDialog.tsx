import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type { AccountSummary } from "../../types";

const ACCOUNT_ROLES = ["triage", "prover", "reviewer", "sync", "submit"] as const;

export interface AccountLimitsDialogProps {
  account: AccountSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

function fractionToPercentString(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "";
  const pct = Math.round(val * 10_000) / 100;
  return String(pct);
}

function limitToString(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) return "0";
  return String(Math.trunc(val));
}

function parseOptionalPercentToFraction(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  const clamped = Math.max(0, Math.min(100, n));
  return Math.round(clamped * 100) / 10_000;
}

function parseOptionalInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function parseOptionalCap(raw: string): number | null {
  const parsed = parseOptionalInt(raw);
  if (parsed === null || parsed <= 0) return null;
  return parsed;
}

export function AccountLimitsDialog({ account, open, onOpenChange, onSaved }: AccountLimitsDialogProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const [roles, setRoles] = useState<string[]>([]);
  const [priority, setPriority] = useState("0");
  const [maxConcurrent, setMaxConcurrent] = useState("1");
  const [weeklyMinPct, setWeeklyMinPct] = useState("");
  const [fiveHourMinPct, setFiveHourMinPct] = useState("");
  const [dailyTokenLimit, setDailyTokenLimit] = useState("0");
  const [weeklyTokenLimit, setWeeklyTokenLimit] = useState("0");
  const [dailyRequestLimit, setDailyRequestLimit] = useState("0");
  const [modelsCsv, setModelsCsv] = useState("");
  const [saving, setSaving] = useState(false);

  const isOpenProvider = Boolean(
    account &&
      ["zai", "minimax", "openai_compat", "anthropic_compat", "gemini_api"].includes(account.provider)
  );

  useEffect(() => {
    if (!open || !account) return;
    setRoles([...account.roles]);
    setPriority(String(account.priority));
    setMaxConcurrent(String(account.max_concurrent));
    setWeeklyMinPct(fractionToPercentString(account.weekly_min));
    setFiveHourMinPct(fractionToPercentString(account.five_hour_min));
    setDailyTokenLimit(limitToString(account.daily_token_limit));
    setWeeklyTokenLimit(limitToString(account.weekly_token_limit));
    setDailyRequestLimit(limitToString(account.daily_request_limit));
    const metaModels = account.metadata?.models;
    setModelsCsv(Array.isArray(metaModels) ? metaModels.join(", ") : "");
  }, [open, account]);

  function toggleRole(role: string) {
    setRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!account || saving) return;

    const parsedPriority = parseOptionalInt(priority);
    const parsedMaxConcurrent = parseOptionalInt(maxConcurrent);

    const payload: Record<string, unknown> = {
      roles,
      priority: parsedPriority !== null && parsedPriority >= 0 ? parsedPriority : account.priority,
      max_concurrent:
        parsedMaxConcurrent !== null && parsedMaxConcurrent >= 0 ? parsedMaxConcurrent : account.max_concurrent,
      weekly_min: parseOptionalPercentToFraction(weeklyMinPct),
      five_hour_min: parseOptionalPercentToFraction(fiveHourMinPct),
      daily_token_limit: parseOptionalCap(dailyTokenLimit),
      weekly_token_limit: parseOptionalCap(weeklyTokenLimit),
      daily_request_limit: parseOptionalCap(dailyRequestLimit),
    };
    if (isOpenProvider) {
      payload.models = modelsCsv
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }

    setSaving(true);
    try {
      await api("PUT", `accounts/${encodeURIComponent(account.name)}/limits`, payload);
      pushToast({
        title: t("toast.accountLimitsSaved", { name: account.name }),
        tone: "ok",
      });
      onOpenChange(false);
      onSaved();
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({
        title: t("toast.actionFailed"),
        description: apiErr.detail || apiErr.code,
        tone: "err",
      });
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--bg-overlay)]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl focus:outline-none max-h-[90vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)]">
                {t("accounts.limitsTitle", { name: account?.name ?? "" })}
              </Dialog.Title>
              <Dialog.Description className="m-0 mt-1 text-[12px] leading-4 text-[var(--fg-secondary)]">
                {t("accounts.limitsBlankHint")}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t("common.close")}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-1.5 text-[12px] font-medium text-[var(--fg-secondary)]">
                {t("accounts.fieldRoles")}
              </legend>
              <div className="flex flex-wrap gap-2">
                {ACCOUNT_ROLES.map((role) => {
                  const checked = roles.includes(role);
                  return (
                    <label
                      key={role}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-2.5 py-1 text-[12px] font-mono-tabular text-[var(--fg-primary)] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={saving}
                        onChange={() => toggleRole(role)}
                        className="accent-[var(--accent-primary)]"
                      />
                      <span>{role}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <span>{t("accounts.fieldPriority")}</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  required
                  disabled={saving}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <span>{t("accounts.fieldMaxConcurrent")}</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  required
                  disabled={saving}
                  value={maxConcurrent}
                  onChange={(e) => setMaxConcurrent(e.target.value)}
                  className={inputClass}
                />
              </label>

              <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <label htmlFor="acct-limit-weekly-floor">{t("accounts.fieldWeeklyFloor")}</label>
                <div className="relative flex items-center">
                  <input
                    id="acct-limit-weekly-floor"
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    disabled={saving}
                    placeholder={t("accounts.percentPlaceholder")}
                    value={weeklyMinPct}
                    onChange={(e) => setWeeklyMinPct(e.target.value)}
                    className={`${inputClass} pr-7`}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2.5 text-[12px] font-mono-tabular text-[var(--fg-muted)]"
                  >
                    %
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <label htmlFor="acct-limit-five-hour-floor">{t("accounts.fieldFiveHourFloor")}</label>
                <div className="relative flex items-center">
                  <input
                    id="acct-limit-five-hour-floor"
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    disabled={saving}
                    placeholder={t("accounts.percentPlaceholder")}
                    value={fiveHourMinPct}
                    onChange={(e) => setFiveHourMinPct(e.target.value)}
                    className={`${inputClass} pr-7`}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2.5 text-[12px] font-mono-tabular text-[var(--fg-muted)]"
                  >
                    %
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <label htmlFor="acct-limit-daily-tokens">{t("accounts.fieldDailyTokenLimit")}</label>
                <input
                  id="acct-limit-daily-tokens"
                  type="number"
                  min={0}
                  step={1}
                  disabled={saving}
                  value={dailyTokenLimit}
                  onChange={(e) => setDailyTokenLimit(e.target.value)}
                  className={inputClass}
                />
                <span className="text-[11px] text-[var(--fg-muted)]">
                  {t("accounts.zeroUnlimitedHint")}
                </span>
              </div>

              <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <label htmlFor="acct-limit-weekly-tokens">{t("accounts.fieldWeeklyTokenLimit")}</label>
                <input
                  id="acct-limit-weekly-tokens"
                  type="number"
                  min={0}
                  step={1}
                  disabled={saving}
                  value={weeklyTokenLimit}
                  onChange={(e) => setWeeklyTokenLimit(e.target.value)}
                  className={inputClass}
                />
                <span className="text-[11px] text-[var(--fg-muted)]">
                  {t("accounts.zeroUnlimitedHint")}
                </span>
              </div>

              <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)] sm:col-span-2">
                <label htmlFor="acct-limit-daily-requests">{t("accounts.fieldDailyRequestLimit")}</label>
                <input
                  id="acct-limit-daily-requests"
                  type="number"
                  min={0}
                  step={1}
                  disabled={saving}
                  value={dailyRequestLimit}
                  onChange={(e) => setDailyRequestLimit(e.target.value)}
                  className={inputClass}
                />
                <span className="text-[11px] text-[var(--fg-muted)]">
                  {t("accounts.zeroUnlimitedHint")}
                </span>
              </div>

              {isOpenProvider ? (
                <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)] sm:col-span-2">
                  <label htmlFor="acct-limit-models">{t("accounts.fieldModels")}</label>
                  <input
                    id="acct-limit-models"
                    type="text"
                    disabled={saving}
                    placeholder="deepseek-reasoner, GLM-5.4"
                    value={modelsCsv}
                    onChange={(e) => setModelsCsv(e.target.value)}
                    className={inputClass}
                  />
                </div>
              ) : null}
            </div>

            <div className="mt-2 flex items-center justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="secondary" disabled={saving}>
                  {t("common.cancel")}
                </Button>
              </Dialog.Close>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? t("common.saving") : t("common.save")}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
