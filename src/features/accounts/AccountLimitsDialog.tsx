import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type { AccountPricing, AccountSummary, AccountTestConnectionPayload } from "../../types";

const ACCOUNT_ROLES = ["triage", "prover", "reviewer", "sync", "submit"] as const;

export interface AccountLimitsDialogProps {
  account: AccountSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  mode?: "edit" | "limits";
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

function usdToString(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val < 0) return "";
  return String(val);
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

function parseOptionalFloat(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseOptionalCap(raw: string): number | null {
  const parsed = parseOptionalInt(raw);
  if (parsed === null || parsed <= 0) return null;
  return parsed;
}

function parseOptionalUsdBudget(raw: string): number | null {
  const parsed = parseOptionalFloat(raw);
  if (parsed === null || parsed <= 0) return null;
  return parsed;
}

export function isApiKeyAccountSummary(account: AccountSummary | null | undefined): boolean {
  if (!account) return false;
  if (account.is_api_key) return true;
  if (account.metadata?.auth_mode === "api_key") return true;
  return ["openai_compat", "anthropic_compat", "gemini_api"].includes(account.provider);
}

export function AccountLimitsDialog({
  account,
  open,
  onOpenChange,
  onSaved,
  mode = "limits",
}: AccountLimitsDialogProps) {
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
  const [priceInput, setPriceInput] = useState("");
  const [priceOutput, setPriceOutput] = useState("");
  const [priceCacheHit, setPriceCacheHit] = useState("");
  const [priceCacheMiss, setPriceCacheMiss] = useState("");
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState("");
  const [weeklyBudgetUsd, setWeeklyBudgetUsd] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [wireApi, setWireApi] = useState<"chat_completions" | "responses">("chat_completions");
  const [region, setRegion] = useState<"global" | "cn">("global");
  const [modelsCsv, setModelsCsv] = useState("");
  const [saving, setSaving] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<AccountTestConnectionPayload | null>(null);

  const isApiKey = isApiKeyAccountSummary(account);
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

    const pr: AccountPricing =
      account.pricing ?? ((account.metadata?.pricing as AccountPricing | undefined) || {});
    setPriceInput(usdToString(pr.input_per_1m_usd));
    setPriceOutput(usdToString(pr.output_per_1m_usd));
    setPriceCacheHit(usdToString(pr.cache_hit_per_1m_usd));
    setPriceCacheMiss(usdToString(pr.cache_miss_per_1m_usd));
    const dBudget = account.daily_budget_usd ?? (account.metadata?.daily_budget_usd as number | null | undefined);
    const wBudget = account.weekly_budget_usd ?? (account.metadata?.weekly_budget_usd as number | null | undefined);
    setDailyBudgetUsd(dBudget != null && dBudget > 0 ? String(dBudget) : "");
    setWeeklyBudgetUsd(wBudget != null && wBudget > 0 ? String(wBudget) : "");

    const metaModels = account.metadata?.models;
    setModelsCsv(Array.isArray(metaModels) ? metaModels.join(", ") : "");
    setBaseUrl(typeof account.metadata?.base_url === "string" ? account.metadata.base_url : "");
    setWireApi(account.metadata?.wire_api === "responses" ? "responses" : "chat_completions");
    setRegion(account.metadata?.region === "cn" ? "cn" : "global");
    setTestingConn(false);
    setTestResult(null);
  }, [open, account]);

  function toggleRole(role: string) {
    setRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
  }

  async function handleTestConnection() {
    if (!account || !isApiKey || testingConn) return;
    setTestingConn(true);
    setTestResult(null);
    try {
      const payload: Record<string, unknown> = {
        name: account.name,
        provider: account.provider,
        base_url: baseUrl.trim() || null,
        models: modelsCsv
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (account.provider === "openai_compat") {
        payload.wire_api = wireApi;
      }
      if (account.provider === "zai" || account.provider === "minimax") {
        payload.region = region;
      }
      const res = await api<AccountTestConnectionPayload>("POST", "accounts/test-connection", payload);
      setTestResult(res);
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      setTestResult({
        ok: false,
        status_code: apiErr.status || null,
        latency_ms: 0,
        endpoint: baseUrl.trim(),
        model: null,
        message: apiErr.detail || apiErr.code,
      });
    } finally {
      setTestingConn(false);
    }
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
      daily_request_limit: parseOptionalCap(dailyRequestLimit),
    };

    if (isApiKey) {
      const pricing: Record<string, number> = {};
      const pIn = parseOptionalFloat(priceInput);
      const pOut = parseOptionalFloat(priceOutput);
      const pHit = parseOptionalFloat(priceCacheHit);
      const pMiss = parseOptionalFloat(priceCacheMiss);
      if (pIn !== null) pricing.input_per_1m_usd = pIn;
      if (pOut !== null) pricing.output_per_1m_usd = pOut;
      if (pHit !== null) pricing.cache_hit_per_1m_usd = pHit;
      if (pMiss !== null) pricing.cache_miss_per_1m_usd = pMiss;
      payload.pricing = Object.values(pricing).some((v) => v > 0) ? pricing : {};
      payload.daily_budget_usd = parseOptionalUsdBudget(dailyBudgetUsd);
      payload.weekly_budget_usd = parseOptionalUsdBudget(weeklyBudgetUsd);
    } else {
      payload.weekly_min = parseOptionalPercentToFraction(weeklyMinPct);
      payload.five_hour_min = parseOptionalPercentToFraction(fiveHourMinPct);
      payload.daily_token_limit = parseOptionalCap(dailyTokenLimit);
      payload.weekly_token_limit = parseOptionalCap(weeklyTokenLimit);
    }

    if (isOpenProvider) {
      payload.models = modelsCsv
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      payload.base_url = baseUrl.trim() || null;
      if (account.provider === "openai_compat") {
        payload.wire_api = wireApi;
      }
      if (account.provider === "zai" || account.provider === "minimax") {
        payload.region = region;
      }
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
                {mode === "edit"
                  ? t("accounts.editTitle", { name: account?.name ?? "" })
                  : t("accounts.limitsTitle", { name: account?.name ?? "" })}
              </Dialog.Title>
              <Dialog.Description className="m-0 mt-1 text-[12px] leading-4 text-[var(--fg-secondary)]">
                {isApiKey ? t("accounts.limitsApiKeyHint") : t("accounts.limitsBlankHint")}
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

              {isApiKey ? (
                <>
                  <div className="sm:col-span-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-3 flex flex-col gap-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="text-[12px] font-medium text-[var(--fg-primary)]">
                        {t("accounts.pricingSection")}
                      </div>
                      <div className="text-[11px] text-[var(--fg-muted)]">
                        {t("accounts.pricingZeroHint")}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldPriceInput")}</span>
                        <input
                          id="acct-limit-price-input"
                          type="number"
                          min={0}
                          step="any"
                          disabled={saving}
                          placeholder="0.00"
                          value={priceInput}
                          onChange={(e) => setPriceInput(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldPriceOutput")}</span>
                        <input
                          id="acct-limit-price-output"
                          type="number"
                          min={0}
                          step="any"
                          disabled={saving}
                          placeholder="0.00"
                          value={priceOutput}
                          onChange={(e) => setPriceOutput(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldPriceCacheHit")}</span>
                        <input
                          id="acct-limit-price-cache-hit"
                          type="number"
                          min={0}
                          step="any"
                          disabled={saving}
                          placeholder="0.00"
                          value={priceCacheHit}
                          onChange={(e) => setPriceCacheHit(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldPriceCacheMiss")}</span>
                        <input
                          id="acct-limit-price-cache-miss"
                          type="number"
                          min={0}
                          step="any"
                          disabled={saving}
                          placeholder="0.00"
                          value={priceCacheMiss}
                          onChange={(e) => setPriceCacheMiss(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <label htmlFor="acct-limit-daily-budget">{t("accounts.fieldDailyBudgetUsd")}</label>
                    <div className="relative flex items-center">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-2.5 text-[12px] font-mono-tabular text-[var(--fg-muted)]"
                      >
                        $
                      </span>
                      <input
                        id="acct-limit-daily-budget"
                        type="number"
                        min={0}
                        step="any"
                        disabled={saving}
                        placeholder="0"
                        value={dailyBudgetUsd}
                        onChange={(e) => setDailyBudgetUsd(e.target.value)}
                        className={`${inputClass} pl-6`}
                      />
                    </div>
                    <span className="text-[11px] text-[var(--fg-muted)]">
                      {t("accounts.zeroUnlimitedHint")}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <label htmlFor="acct-limit-weekly-budget">{t("accounts.fieldWeeklyBudgetUsd")}</label>
                    <div className="relative flex items-center">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-2.5 text-[12px] font-mono-tabular text-[var(--fg-muted)]"
                      >
                        $
                      </span>
                      <input
                        id="acct-limit-weekly-budget"
                        type="number"
                        min={0}
                        step="any"
                        disabled={saving}
                        placeholder="0"
                        value={weeklyBudgetUsd}
                        onChange={(e) => setWeeklyBudgetUsd(e.target.value)}
                        className={`${inputClass} pl-6`}
                      />
                    </div>
                    <span className="text-[11px] text-[var(--fg-muted)]">
                      {t("accounts.zeroUnlimitedHint")}
                    </span>
                  </div>
                </>
              ) : (
                <>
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
                </>
              )}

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
                <>
                  <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)] sm:col-span-2">
                    <label htmlFor="acct-limit-base-url">{t("accounts.fieldBaseUrl")}</label>
                    <input
                      id="acct-limit-base-url"
                      type="text"
                      disabled={saving}
                      placeholder={
                        account?.provider === "openai_compat"
                          ? "https://api.deepseek.com/v1"
                          : account?.provider === "anthropic_compat"
                            ? "https://api.anthropic.com"
                            : "https://..."
                      }
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  {account?.provider === "openai_compat" ? (
                    <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)] sm:col-span-2">
                      <label htmlFor="acct-limit-wire-api">{t("accounts.fieldWireApi")}</label>
                      <select
                        id="acct-limit-wire-api"
                        disabled={saving}
                        value={wireApi}
                        onChange={(e) => setWireApi(e.target.value as "chat_completions" | "responses")}
                        className={inputClass}
                      >
                        <option value="chat_completions">chat_completions</option>
                        <option value="responses">responses</option>
                      </select>
                    </div>
                  ) : null}

                  {account?.provider === "zai" || account?.provider === "minimax" ? (
                    <div className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)] sm:col-span-2">
                      <label htmlFor="acct-limit-region">{t("accounts.fieldRegion")}</label>
                      <select
                        id="acct-limit-region"
                        disabled={saving}
                        value={region}
                        onChange={(e) => setRegion(e.target.value as "global" | "cn")}
                        className={inputClass}
                      >
                        <option value="global">global</option>
                        <option value="cn">cn</option>
                      </select>
                    </div>
                  ) : null}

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
                </>
              ) : null}
            </div>

            {testResult ? (
              <div
                role="status"
                className={[
                  "rounded-md border px-3 py-2 text-[12px] font-mono-tabular break-all",
                  testResult.ok
                    ? "border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                    : "border-[var(--status-err-border)] bg-[var(--status-err-bg)] text-[var(--status-err-fg)]",
                ].join(" ")}
              >
                {testResult.message}
              </div>
            ) : null}

            <div className="mt-2 flex items-center justify-between gap-2">
              <div>
                {isApiKey ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving || testingConn}
                    onClick={handleTestConnection}
                  >
                    {testingConn ? t("accounts.testingConnection") : t("accounts.testConnection")}
                  </Button>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Dialog.Close asChild>
                  <Button type="button" variant="secondary" disabled={saving}>
                    {t("common.cancel")}
                  </Button>
                </Dialog.Close>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? t("common.saving") : t("common.save")}
                </Button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
