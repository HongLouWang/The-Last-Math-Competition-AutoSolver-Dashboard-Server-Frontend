import * as Dialog from "@radix-ui/react-dialog";
import { ExternalLink, KeyRound, PlugZap, Terminal, X } from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { CopyButton } from "../../components/ui/CopyButton";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type {
  AccountLoginSessionPayload,
  AccountSummary,
  AccountTestConnectionPayload,
  AuthMethod,
  ProviderItem,
} from "../../types";

export interface AccountFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  providers: ProviderItem[];
  initialAccount?: AccountSummary | null;
  mode?: "create" | "edit" | "reauth";
  onSaved: () => void;
}

function parseOptionalInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number.parseInt(trimmed, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseOptionalFloat(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parsePercentToFraction(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round((n / 100) * 10000) / 10000;
}

function formatFractionToPercent(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "";
  return String(Math.round(val * 10000) / 100);
}

function supportsCodingPlanKey(providerId: string): boolean {
  return providerId === "zai_sub" || providerId === "minimax_sub";
}

function supportsRegion(providerId: string): boolean {
  return providerId === "zai_sub" || providerId === "minimax_sub";
}

export function AccountFormDialog({
  open,
  onOpenChange,
  providers,
  initialAccount = null,
  mode = initialAccount ? "edit" : "create",
  onSaved,
}: AccountFormDialogProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const isEdit = mode === "edit" && Boolean(initialAccount);
  const isReauth = mode === "reauth" && Boolean(initialAccount);

  const [name, setName] = useState("");
  const [providerId, setProviderId] = useState("");
  const [authMethod, setAuthMethod] = useState<AuthMethod>("cli_oauth");
  const [region, setRegion] = useState<"global" | "cn">("global");
  const [priority, setPriority] = useState("100");
  const [maxConcurrent, setMaxConcurrent] = useState("2");

  // Credentials (cleared on close)
  const [apiKey, setApiKey] = useState("");
  const [codingPlanKey, setCodingPlanKey] = useState("");
  const [monitorApiKey, setMonitorApiKey] = useState("");
  const [oauthToken, setOAuthToken] = useState("");

  // Limits
  const [weeklyFloorPct, setWeeklyFloorPct] = useState("");
  const [fiveHourFloorPct, setFiveHourFloorPct] = useState("");
  const [dailyTokenLimit, setDailyTokenLimit] = useState("");
  const [weeklyTokenLimit, setWeeklyTokenLimit] = useState("");
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState("");
  const [weeklyBudgetUsd, setWeeklyBudgetUsd] = useState("");
  const [dailyRequestLimit, setDailyRequestLimit] = useState("");

  // Connection test
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<AccountTestConnectionPayload | null>(null);

  // Headless OAuth session
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<AccountLoginSessionPayload | null>(null);
  const [inputCode, setInputCode] = useState("");
  const [sendingInput, setSendingInput] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const handledSuccessRef = useRef<string | null>(null);

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === providerId) ?? null,
    [providers, providerId]
  );
  const isMetered = selectedProvider?.kind === "metered_api" || initialAccount?.provider_kind === "metered_api";

  function clearSecrets() {
    setApiKey("");
    setCodingPlanKey("");
    setMonitorApiKey("");
    setOAuthToken("");
    setInputCode("");
  }

  useEffect(() => {
    if (!open) {
      clearSecrets();
      setTestResult(null);
      return;
    }
    handledSuccessRef.current = null;
    setSession(null);
    setSendingInput(false);
    setShowLog(false);
    setBusy(false);
    clearSecrets();
    setTestingConn(false);
    setTestResult(null);

    if (initialAccount) {
      setName(initialAccount.name);
      setProviderId(initialAccount.provider_id);
      setAuthMethod(initialAccount.auth_method);
      setRegion(initialAccount.region === "cn" ? "cn" : "global");
      setPriority(String(initialAccount.priority));
      setMaxConcurrent(String(initialAccount.max_concurrent));
      setWeeklyFloorPct(formatFractionToPercent(initialAccount.weekly_min));
      setFiveHourFloorPct(formatFractionToPercent(initialAccount.five_hour_min));
      setDailyTokenLimit(initialAccount.daily_token_limit != null ? String(initialAccount.daily_token_limit) : "");
      setWeeklyTokenLimit(initialAccount.weekly_token_limit != null ? String(initialAccount.weekly_token_limit) : "");
      setDailyBudgetUsd(initialAccount.daily_budget_usd != null ? String(initialAccount.daily_budget_usd) : "");
      setWeeklyBudgetUsd(initialAccount.weekly_budget_usd != null ? String(initialAccount.weekly_budget_usd) : "");
      setDailyRequestLimit(initialAccount.daily_request_limit != null ? String(initialAccount.daily_request_limit) : "");
    } else {
      const firstProv = providers[0]?.id ?? "zai_sub";
      const firstKind = providers[0]?.kind ?? "subscription";
      setName("");
      setProviderId(firstProv);
      setAuthMethod(firstKind === "metered_api" ? "api_key" : "cli_oauth");
      setRegion("global");
      setPriority("100");
      setMaxConcurrent("2");
      setWeeklyFloorPct("");
      setFiveHourFloorPct("");
      setDailyTokenLimit("");
      setWeeklyTokenLimit("");
      setDailyBudgetUsd("");
      setWeeklyBudgetUsd("");
      setDailyRequestLimit("");
    }
  }, [open, initialAccount, providers]);

  useEffect(() => {
    if (!open || !session || session.state !== "running") return;
    const timer = window.setInterval(async () => {
      try {
        const next = await api<AccountLoginSessionPayload>(
          "GET",
          `accounts/login/${encodeURIComponent(session.session_id)}`
        );
        setSession(next);
      } catch {
        // Keep polling on transient errors
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [open, session]);

  useEffect(() => {
    if (!session || session.state !== "succeeded") return;
    if (handledSuccessRef.current === session.session_id) return;
    handledSuccessRef.current = session.session_id;
    pushToast({
      title: t("toast.accountCreated", { name: session.account?.name ?? session.account_name }),
      tone: "ok",
    });
    clearSecrets();
    onOpenChange(false);
    onSaved();
  }, [session, onOpenChange, onSaved, pushToast, t]);

  function handleProviderChange(nextId: string) {
    setProviderId(nextId);
    setTestResult(null);
    const prov = providers.find((p) => p.id === nextId);
    if (prov?.kind === "metered_api") {
      setAuthMethod("api_key");
    } else {
      setAuthMethod("cli_oauth");
    }
  }

  function notifyError(err: unknown) {
    const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
    pushToast({
      title: t("toast.actionFailed"),
      description: apiErr.detail || apiErr.code,
      tone: "err",
    });
  }

  async function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      if (session && session.state === "running") {
        try {
          await api("POST", `accounts/login/${encodeURIComponent(session.session_id)}/cancel`, {});
        } catch {
          // ignore
        }
      }
      clearSecrets();
    }
    onOpenChange(nextOpen);
  }

  const canTestConnection =
    !isMetered ? supportsCodingPlanKey(providerId) && (authMethod === "coding_plan_key" || isEdit) : true;

  async function handleTestConnection() {
    if (testingConn) return;
    setTestingConn(true);
    setTestResult(null);
    try {
      const payload: Record<string, unknown> = {};
      if (isEdit && initialAccount) {
        payload.name = initialAccount.name;
      } else {
        payload.provider_id = providerId;
      }
      if (isMetered && apiKey.trim()) payload.api_key = apiKey.trim();
      if (!isMetered && codingPlanKey.trim()) payload.coding_plan_key = codingPlanKey.trim();
      if (supportsRegion(providerId)) payload.region = region;

      const res = await api<AccountTestConnectionPayload>("POST", "accounts/test-connection", payload);
      setTestResult(res);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      setTestResult({
        ok: false,
        status_code: apiErr.status || null,
        latency_ms: 0,
        endpoint: "",
        model: null,
        message: apiErr.detail || apiErr.code,
      });
    } finally {
      setTestingConn(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const parsedPriority = Number.parseInt(priority, 10);
    const parsedMax = Number.parseInt(maxConcurrent, 10);
    const safePriority = Number.isFinite(parsedPriority) && parsedPriority >= 0 ? parsedPriority : 100;
    const safeMax = Number.isFinite(parsedMax) && parsedMax >= 1 ? parsedMax : 2;

    setBusy(true);
    try {
      if (isEdit && initialAccount) {
        const body: Record<string, unknown> = {
          priority: safePriority,
          max_concurrent: safeMax,
          daily_request_limit: parseOptionalInt(dailyRequestLimit),
        };
        if (isMetered) {
          body.daily_budget_usd = parseOptionalFloat(dailyBudgetUsd);
          body.weekly_budget_usd = parseOptionalFloat(weeklyBudgetUsd);
          if (apiKey.trim()) body.api_key = apiKey.trim();
        } else {
          body.weekly_min = parsePercentToFraction(weeklyFloorPct);
          body.five_hour_min = parsePercentToFraction(fiveHourFloorPct);
          body.daily_token_limit = parseOptionalInt(dailyTokenLimit);
          body.weekly_token_limit = parseOptionalInt(weeklyTokenLimit);
          if (supportsRegion(providerId)) body.region = region;
          if (codingPlanKey.trim()) body.coding_plan_key = codingPlanKey.trim();
          if (monitorApiKey.trim()) body.monitor_api_key = monitorApiKey.trim();
        }
        await api("PUT", `accounts/${encodeURIComponent(initialAccount.name)}`, body);
        pushToast({ title: t("toast.accountLimitsSaved", { name: initialAccount.name }), tone: "ok" });
        clearSecrets();
        onOpenChange(false);
        onSaved();
      } else if (!isMetered && authMethod === "cli_oauth" && !oauthToken.trim()) {
        const body: Record<string, unknown> = {
          name: trimmedName,
          provider_id: providerId,
          priority: safePriority,
          max_concurrent: safeMax,
          overwrite: isReauth,
        };
        const wMin = parsePercentToFraction(weeklyFloorPct);
        const fMin = parsePercentToFraction(fiveHourFloorPct);
        const dTok = parseOptionalInt(dailyTokenLimit);
        const wTok = parseOptionalInt(weeklyTokenLimit);
        const dReq = parseOptionalInt(dailyRequestLimit);
        if (wMin !== null) body.weekly_min = wMin;
        if (fMin !== null) body.five_hour_min = fMin;
        if (dTok !== null) body.daily_token_limit = dTok;
        if (wTok !== null) body.weekly_token_limit = wTok;
        if (dReq !== null) body.daily_request_limit = dReq;
        if (supportsRegion(providerId)) body.region = region;
        if (providerId === "zai_sub" && monitorApiKey.trim()) body.monitor_api_key = monitorApiKey.trim();

        const started = await api<AccountLoginSessionPayload>("POST", "accounts/login/start", body);
        setSession(started);
      } else {
        const body: Record<string, unknown> = {
          name: trimmedName,
          provider_id: providerId,
          auth_method: isMetered ? "api_key" : authMethod,
          priority: safePriority,
          max_concurrent: safeMax,
          overwrite: isReauth,
        };
        const dReq = parseOptionalInt(dailyRequestLimit);
        if (dReq !== null) body.daily_request_limit = dReq;

        if (isMetered) {
          body.api_key = apiKey.trim();
          const dB = parseOptionalFloat(dailyBudgetUsd);
          const wB = parseOptionalFloat(weeklyBudgetUsd);
          if (dB !== null) body.daily_budget_usd = dB;
          if (wB !== null) body.weekly_budget_usd = wB;
        } else {
          if (authMethod === "coding_plan_key") {
            body.coding_plan_key = codingPlanKey.trim();
          } else if (providerId === "claude_sub" && oauthToken.trim()) {
            body.oauth_token = oauthToken.trim();
          }
          if (supportsRegion(providerId)) body.region = region;
          if (providerId === "zai_sub" && monitorApiKey.trim()) body.monitor_api_key = monitorApiKey.trim();
          const wMin = parsePercentToFraction(weeklyFloorPct);
          const fMin = parsePercentToFraction(fiveHourFloorPct);
          const dTok = parseOptionalInt(dailyTokenLimit);
          const wTok = parseOptionalInt(weeklyTokenLimit);
          if (wMin !== null) body.weekly_min = wMin;
          if (fMin !== null) body.five_hour_min = fMin;
          if (dTok !== null) body.daily_token_limit = dTok;
          if (wTok !== null) body.weekly_token_limit = wTok;
        }

        await api("POST", "accounts", body);
        pushToast({ title: t("toast.accountCreated", { name: trimmedName }), tone: "ok" });
        clearSecrets();
        onOpenChange(false);
        onSaved();
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleSendInput(e: FormEvent) {
    e.preventDefault();
    if (!session || sendingInput || !inputCode.trim()) return;
    setSendingInput(true);
    try {
      const updated = await api<AccountLoginSessionPayload>(
        "POST",
        `accounts/login/${encodeURIComponent(session.session_id)}/input`,
        { text: inputCode.trim() }
      );
      setInputCode("");
      setSession(updated);
    } catch (err) {
      notifyError(err);
    } finally {
      setSendingInput(false);
    }
  }

  async function handleCancelSession() {
    if (!session) return;
    try {
      const cancelled = await api<AccountLoginSessionPayload>(
        "POST",
        `accounts/login/${encodeURIComponent(session.session_id)}/cancel`,
        {}
      );
      setSession(cancelled);
    } catch (err) {
      notifyError(err);
    }
  }

  const inputClass =
    "h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)] disabled:opacity-60";

  const dialogTitle = isEdit
    ? t("accounts.editTitle", { name: initialAccount?.name ?? "" })
    : isReauth
      ? t("accounts.onboardTitleReauth", { name: initialAccount?.name ?? "" })
      : t("accounts.onboardTitleAdd");

  return (
    <Dialog.Root open={open} onOpenChange={handleDialogOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--bg-overlay)]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl focus:outline-none max-h-[90vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)]">
                {dialogTitle}
              </Dialog.Title>
              <Dialog.Description className="m-0 mt-1 text-[12px] leading-4 text-[var(--fg-secondary)]">
                {t("accounts.onboardDesc")}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t("common.close")}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          {!session ? (
            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("accounts.fieldName")}</span>
                  <input
                    type="text"
                    required
                    disabled={busy || isEdit || isReauth}
                    placeholder={t("accounts.fieldNamePlaceholder")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </label>

                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("accounts.fieldProvider")}</span>
                  <select
                    disabled={busy || isEdit || isReauth}
                    value={providerId}
                    onChange={(e) => handleProviderChange(e.target.value)}
                    className={inputClass}
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.display_name} ({p.id})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Subscription Auth Method Toggle */}
              {!isEdit && !isMetered && supportsCodingPlanKey(providerId) ? (
                <div className="flex flex-col gap-1.5 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("accounts.fieldAuthMethod")}</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setAuthMethod("cli_oauth")}
                      className={[
                        "flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12px] font-medium cursor-pointer transition-colors",
                        authMethod === "cli_oauth"
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--fg-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
                      ].join(" ")}
                    >
                      <Terminal className="h-3.5 w-3.5" />
                      <span>{t("accounts.authModeHeadless")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setAuthMethod("coding_plan_key")}
                      className={[
                        "flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12px] font-medium cursor-pointer transition-colors",
                        authMethod === "coding_plan_key"
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--fg-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
                      ].join(" ")}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>{t("accounts.authModeCodingPlanKey")}</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Credential & Provider-specific Section */}
              <div className="flex flex-col gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-3">
                {isMetered ? (
                  <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <span>{t("accounts.fieldApiKey")}</span>
                    <input
                      type="password"
                      autoComplete="off"
                      required={!isEdit}
                      disabled={busy}
                      placeholder={t("accounts.fieldApiKeyPlaceholder")}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                ) : (
                  <>
                    {authMethod === "coding_plan_key" ? (
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldCodingPlanKey")}</span>
                        <input
                          type="password"
                          autoComplete="off"
                          required={!isEdit}
                          disabled={busy}
                          placeholder={t("accounts.fieldApiKeyPlaceholder")}
                          value={codingPlanKey}
                          onChange={(e) => setCodingPlanKey(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                    ) : null}

                    {!isEdit && providerId === "claude_sub" ? (
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldOAuthToken")}</span>
                        <input
                          type="password"
                          autoComplete="off"
                          disabled={busy}
                          placeholder={t("accounts.fieldApiKeyPlaceholder")}
                          value={oauthToken}
                          onChange={(e) => setOAuthToken(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                    ) : null}

                    {providerId === "zai_sub" && authMethod === "cli_oauth" ? (
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldMonitorApiKey")}</span>
                        <input
                          type="password"
                          autoComplete="off"
                          disabled={busy}
                          placeholder={t("accounts.fieldApiKeyPlaceholder")}
                          value={monitorApiKey}
                          onChange={(e) => setMonitorApiKey(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                    ) : null}

                    {supportsRegion(providerId) ? (
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldRegion")}</span>
                        <select
                          disabled={busy}
                          value={region}
                          onChange={(e) => setRegion(e.target.value as "global" | "cn")}
                          className={inputClass}
                        >
                          <option value="global">global</option>
                          <option value="cn">cn</option>
                        </select>
                      </label>
                    ) : null}

                    {!isEdit && authMethod === "cli_oauth" && !supportsRegion(providerId) ? (
                      <p className="m-0 text-[12px] text-[var(--fg-secondary)]">
                        {providerId === "codex_sub" ? t("accounts.authModeDevice") : t("accounts.authModeHeadless")}
                      </p>
                    ) : null}
                  </>
                )}

                {canTestConnection ? (
                  <div className="flex flex-col gap-2">
                    <div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={
                          testingConn ||
                          (!isEdit && isMetered && !apiKey.trim()) ||
                          (!isEdit && !isMetered && !codingPlanKey.trim())
                        }
                        onClick={handleTestConnection}
                      >
                        <PlugZap className="h-3.5 w-3.5" />
                        {testingConn ? t("accounts.testingConnection") : t("accounts.testConnection")}
                      </Button>
                    </div>
                    {testResult ? (
                      <div
                        role="status"
                        className={[
                          "rounded-md border px-2.5 py-1.5 text-[12px] font-mono-tabular break-all",
                          testResult.ok
                            ? "border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                            : "border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] text-[var(--status-err-fg)]",
                        ].join(" ")}
                      >
                        {testResult.message}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {/* Concurrency & Priority */}
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("accounts.fieldPriority")}</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    required
                    disabled={busy}
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className={inputClass}
                  />
                </label>

                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("accounts.fieldMaxConcurrent")}</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    disabled={busy}
                    value={maxConcurrent}
                    onChange={(e) => setMaxConcurrent(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              {/* Limits: Metered USD Budgets vs Subscription Floors & Token Caps */}
              {isMetered ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <span>{t("accounts.fieldDailyBudgetUsd")}</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      disabled={busy}
                      placeholder={t("accounts.zeroUnlimitedHint")}
                      value={dailyBudgetUsd}
                      onChange={(e) => setDailyBudgetUsd(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <span>{t("accounts.fieldWeeklyBudgetUsd")}</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      disabled={busy}
                      placeholder={t("accounts.zeroUnlimitedHint")}
                      value={weeklyBudgetUsd}
                      onChange={(e) => setWeeklyBudgetUsd(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <span>{t("accounts.fieldDailyRequestLimit")}</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      disabled={busy}
                      placeholder={t("accounts.zeroUnlimitedHint")}
                      value={dailyRequestLimit}
                      onChange={(e) => setDailyRequestLimit(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <span>{t("accounts.fieldWeeklyFloor")}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      disabled={busy}
                      placeholder={t("accounts.percentPlaceholder")}
                      value={weeklyFloorPct}
                      onChange={(e) => setWeeklyFloorPct(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <span>{t("accounts.fieldFiveHourFloor")}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      disabled={busy}
                      placeholder={t("accounts.percentPlaceholder")}
                      value={fiveHourFloorPct}
                      onChange={(e) => setFiveHourFloorPct(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <span>{t("accounts.fieldDailyTokenLimit")}</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      disabled={busy}
                      placeholder={t("accounts.zeroUnlimitedHint")}
                      value={dailyTokenLimit}
                      onChange={(e) => setDailyTokenLimit(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                    <span>{t("accounts.fieldWeeklyTokenLimit")}</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      disabled={busy}
                      placeholder={t("accounts.zeroUnlimitedHint")}
                      value={weeklyTokenLimit}
                      onChange={(e) => setWeeklyTokenLimit(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)] sm:col-span-2">
                    <span>{t("accounts.fieldDailyRequestLimit")}</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      disabled={busy}
                      placeholder={t("accounts.zeroUnlimitedHint")}
                      value={dailyRequestLimit}
                      onChange={(e) => setDailyRequestLimit(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                </div>
              )}

              <div className="mt-2 flex items-center justify-end gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => handleDialogOpenChange(false)}>
                  {t("common.cancel")}
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={busy}>
                  {busy
                    ? t("accounts.creatingAccount")
                    : !isEdit && !isMetered && authMethod === "cli_oauth" && !oauthToken.trim()
                      ? t("accounts.startLogin")
                      : t("accounts.createAccount")}
                </Button>
              </div>
            </form>
          ) : (
            <div className="mt-4 flex flex-col gap-3.5">
              {session.auth_url ? (
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 p-3 flex flex-col gap-1.5">
                  <div className="text-[12px] font-medium text-[var(--fg-primary)]">
                    {t("accounts.loginStepUrl")}
                  </div>
                  <a
                    href={session.auth_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[12px] font-mono-tabular text-[var(--accent-info)] break-all hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    <span>{session.auth_url}</span>
                  </a>
                </div>
              ) : null}

              {session.user_code ? (
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[12px] font-medium text-[var(--fg-primary)]">
                      {t("accounts.loginStepCode")}
                    </div>
                    <div className="mt-1 font-mono-tabular text-[16px] font-semibold tracking-wider text-[var(--fg-primary)]">
                      {session.user_code}
                    </div>
                  </div>
                  <CopyButton value={session.user_code} />
                </div>
              ) : null}

              {session.awaiting_input && session.state === "running" ? (
                <form onSubmit={handleSendInput} className="flex flex-col gap-2">
                  <label className="text-[12px] font-medium text-[var(--fg-secondary)]">
                    {t("accounts.loginStepInput")}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={inputCode}
                      disabled={sendingInput}
                      placeholder={t("accounts.loginInputPlaceholder")}
                      onChange={(e) => setInputCode(e.target.value)}
                      className={inputClass}
                    />
                    <Button type="submit" variant="primary" size="sm" disabled={sendingInput || !inputCode.trim()}>
                      {sendingInput ? t("accounts.sendingInput") : t("accounts.sendInput")}
                    </Button>
                  </div>
                </form>
              ) : null}

              {session.state === "running" ? (
                <div className="text-[12px] text-[var(--fg-secondary)]">{t("accounts.loginWaiting")}</div>
              ) : null}

              {session.error ? (
                <div
                  role="alert"
                  className="rounded-md border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-3 py-2 text-[12px] text-[var(--status-err-fg)]"
                >
                  {session.error}
                </div>
              ) : null}

              {session.output ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowLog((v) => !v)}
                    className="text-[12px] text-[var(--accent-info)] hover:underline cursor-pointer bg-transparent border-0 p-0"
                  >
                    {t("accounts.loginOutputToggle")}
                  </button>
                  {showLog ? (
                    <pre className="mt-1.5 max-h-40 overflow-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-[11px] font-mono-tabular text-[var(--fg-secondary)] whitespace-pre-wrap">
                      {session.output}
                    </pre>
                  ) : null}
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2">
                {session.state === "running" ? (
                  <Button variant="danger" size="sm" onClick={handleCancelSession}>
                    {t("accounts.cancelLogin")}
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" onClick={() => setSession(null)}>
                    {t("common.close")}
                  </Button>
                )}
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
