import * as Dialog from "@radix-ui/react-dialog";
import { ExternalLink, KeyRound, Terminal, X } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { CopyButton } from "../../components/ui/CopyButton";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import {
  ACCOUNT_PROVIDERS,
  type AccountLoginSessionPayload,
  type AccountPricing,
  type AccountProviderId,
  type AccountSummary,
  type AccountTestConnectionPayload,
} from "../../types";

const ACCOUNT_ROLES = ["triage", "prover", "reviewer", "sync", "submit"] as const;

type AuthMode = "headless" | "direct";

export interface AccountOnboardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  initialAccount?: AccountSummary | null;
}

function defaultRolesFor(provider: AccountProviderId, hasFork: boolean): string[] {
  if (provider === "zai") return ["triage", "prover"];
  if (provider === "agy") return ["reviewer"];
  if (provider === "github") return hasFork ? ["sync", "submit"] : ["sync"];
  return ["triage", "prover", "reviewer"];
}

function defaultConcurrencyFor(provider: AccountProviderId): number {
  return provider === "github" ? 8 : 2;
}

function supportsHeadless(provider: AccountProviderId): boolean {
  return provider === "agy" || provider === "claude_sub" || provider === "codex_sub" || provider === "zai" || provider === "minimax";
}

function supportsDirect(provider: AccountProviderId): boolean {
  return (
    provider === "claude_sub" ||
    provider === "zai" ||
    provider === "minimax" ||
    provider === "openai_compat" ||
    provider === "anthropic_compat" ||
    provider === "gemini_api" ||
    provider === "github"
  );
}

function defaultAuthModeFor(provider: AccountProviderId): AuthMode {
  if (!supportsHeadless(provider)) return "direct";
  return "headless";
}

function isOpenApiProvider(provider: AccountProviderId): boolean {
  return (
    provider === "zai" ||
    provider === "minimax" ||
    provider === "openai_compat" ||
    provider === "anthropic_compat" ||
    provider === "gemini_api"
  );
}

function parseModelsCsv(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

export function AccountOnboardDialog({
  open,
  onOpenChange,
  onSaved,
  initialAccount = null,
}: AccountOnboardDialogProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const isReauth = Boolean(initialAccount);

  const [name, setName] = useState("");
  const [provider, setProvider] = useState<AccountProviderId>("codex_sub");
  const [authMode, setAuthMode] = useState<AuthMode>("headless");
  const [roles, setRoles] = useState<string[]>(["triage", "prover", "reviewer"]);
  const [priority, setPriority] = useState("100");
  const [maxConcurrent, setMaxConcurrent] = useState("2");

  // Direct / optional provider fields
  const [apiKey, setApiKey] = useState("");
  const [oauthToken, setOAuthToken] = useState("");
  const [zaiApiKey, setZaiApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [wireApi, setWireApi] = useState<"chat_completions" | "responses">("chat_completions");
  const [modelsCsv, setModelsCsv] = useState("");
  const [githubId, setGithubId] = useState("");
  const [forkRepo, setForkRepo] = useState("");
  const [region, setRegion] = useState<"global" | "cn">("global");
  const [priceInput, setPriceInput] = useState("");
  const [priceOutput, setPriceOutput] = useState("");
  const [priceCacheHit, setPriceCacheHit] = useState("");
  const [priceCacheMiss, setPriceCacheMiss] = useState("");
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState("");
  const [weeklyBudgetUsd, setWeeklyBudgetUsd] = useState("");

  // Connection test state
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<AccountTestConnectionPayload | null>(null);

  // Interactive headless session state
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<AccountLoginSessionPayload | null>(null);
  const [inputCode, setInputCode] = useState("");
  const [sendingInput, setSendingInput] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const handledSuccessRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    handledSuccessRef.current = null;
    setSession(null);
    setInputCode("");
    setSendingInput(false);
    setShowLog(false);
    setBusy(false);
    setApiKey("");
    setOAuthToken("");
    setZaiApiKey("");
    setWireApi("chat_completions");
    setRegion("global");
    setTestingConn(false);
    setTestResult(null);

    if (initialAccount) {
      const prov = (ACCOUNT_PROVIDERS.includes(initialAccount.provider as AccountProviderId)
        ? initialAccount.provider
        : "codex_sub") as AccountProviderId;
      setName(initialAccount.name);
      setProvider(prov);
      setAuthMode(defaultAuthModeFor(prov));
      setRoles([...initialAccount.roles]);
      setPriority(String(initialAccount.priority));
      setMaxConcurrent(String(initialAccount.max_concurrent));
      const meta = initialAccount.metadata ?? {};
      setGithubId(typeof meta.github_id === "string" ? meta.github_id : initialAccount.subject ?? "");
      setForkRepo(typeof meta.fork_repo === "string" ? meta.fork_repo : "");
      setBaseUrl(typeof meta.base_url === "string" ? meta.base_url : "");
      setModelsCsv(Array.isArray(meta.models) ? meta.models.join(", ") : "");
      const pr = (initialAccount.pricing ?? (meta.pricing as AccountPricing | undefined)) || {};
      setPriceInput(pr.input_per_1m_usd != null ? String(pr.input_per_1m_usd) : "");
      setPriceOutput(pr.output_per_1m_usd != null ? String(pr.output_per_1m_usd) : "");
      setPriceCacheHit(pr.cache_hit_per_1m_usd != null ? String(pr.cache_hit_per_1m_usd) : "");
      setPriceCacheMiss(pr.cache_miss_per_1m_usd != null ? String(pr.cache_miss_per_1m_usd) : "");
      const dB = initialAccount.daily_budget_usd ?? (meta.daily_budget_usd as number | null | undefined);
      const wB = initialAccount.weekly_budget_usd ?? (meta.weekly_budget_usd as number | null | undefined);
      setDailyBudgetUsd(dB != null && dB > 0 ? String(dB) : "");
      setWeeklyBudgetUsd(wB != null && wB > 0 ? String(wB) : "");
    } else {
      const defaultProv: AccountProviderId = "codex_sub";
      setName("");
      setProvider(defaultProv);
      setAuthMode(defaultAuthModeFor(defaultProv));
      setRoles(defaultRolesFor(defaultProv, false));
      setPriority("100");
      setMaxConcurrent(String(defaultConcurrencyFor(defaultProv)));
      setGithubId("");
      setForkRepo("");
      setBaseUrl("");
      setModelsCsv("");
      setPriceInput("");
      setPriceOutput("");
      setPriceCacheHit("");
      setPriceCacheMiss("");
      setDailyBudgetUsd("");
      setWeeklyBudgetUsd("");
    }
  }, [open, initialAccount]);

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
    onOpenChange(false);
    onSaved();
  }, [session, onOpenChange, onSaved, pushToast, t]);

  function handleProviderChange(nextProv: AccountProviderId) {
    setProvider(nextProv);
    setAuthMode(defaultAuthModeFor(nextProv));
    if (!isReauth) {
      setRoles(defaultRolesFor(nextProv, Boolean(forkRepo.trim())));
      setMaxConcurrent(String(defaultConcurrencyFor(nextProv)));
    }
  }

  function toggleRole(role: string) {
    setRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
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
    if (!nextOpen && session && session.state === "running") {
      try {
        await api("POST", `accounts/login/${encodeURIComponent(session.session_id)}/cancel`, {});
      } catch {
        // Ignore best-effort cancel errors on close
      }
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmitForm(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const parsedPriority = Number.parseInt(priority, 10);
    const parsedMax = Number.parseInt(maxConcurrent, 10);

    setBusy(true);
    try {
      if (authMode === "direct") {
        const body: Record<string, unknown> = {
          name: trimmedName,
          provider,
          roles,
          priority: Number.isFinite(parsedPriority) && parsedPriority >= 0 ? parsedPriority : 100,
          max_concurrent: Number.isFinite(parsedMax) && parsedMax >= 1 ? parsedMax : defaultConcurrencyFor(provider),
          overwrite: isReauth,
        };
        if (provider === "claude_sub") {
          if (oauthToken.trim()) body.oauth_token = oauthToken.trim();
        } else {
          if (apiKey.trim()) body.api_key = apiKey.trim();
        }
        if (provider === "zai" || provider === "minimax") {
          body.region = region;
        }
        if (isOpenApiProvider(provider)) {
          if (baseUrl.trim()) body.base_url = baseUrl.trim();
          const parsedModels = parseModelsCsv(modelsCsv);
          if (parsedModels.length > 0) body.models = parsedModels;
          const pricing: Record<string, number> = {};
          const parseNonNeg = (s: string) => {
            const tr = s.trim();
            if (!tr) return null;
            const n = Number(tr);
            return Number.isFinite(n) && n >= 0 ? n : null;
          };
          const pIn = parseNonNeg(priceInput);
          const pOut = parseNonNeg(priceOutput);
          const pHit = parseNonNeg(priceCacheHit);
          const pMiss = parseNonNeg(priceCacheMiss);
          if (pIn !== null) pricing.input_per_1m_usd = pIn;
          if (pOut !== null) pricing.output_per_1m_usd = pOut;
          if (pHit !== null) pricing.cache_hit_per_1m_usd = pHit;
          if (pMiss !== null) pricing.cache_miss_per_1m_usd = pMiss;
          if (Object.values(pricing).some((v) => v > 0)) body.pricing = pricing;
          const dB = parseNonNeg(dailyBudgetUsd);
          const wB = parseNonNeg(weeklyBudgetUsd);
          if (dB !== null && dB > 0) body.daily_budget_usd = dB;
          if (wB !== null && wB > 0) body.weekly_budget_usd = wB;
        }
        if (provider === "openai_compat") {
          body.wire_api = wireApi;
        }
        if (provider === "github") {
          if (githubId.trim()) body.github_id = githubId.trim();
          if (forkRepo.trim()) body.fork_repo = forkRepo.trim();
        }
        await api("POST", "accounts", body);
        pushToast({ title: t("toast.accountCreated", { name: trimmedName }), tone: "ok" });
        onOpenChange(false);
        onSaved();
      } else {
        const body: Record<string, unknown> = {
          name: trimmedName,
          provider,
          roles,
          priority: Number.isFinite(parsedPriority) && parsedPriority >= 0 ? parsedPriority : 100,
          max_concurrent: Number.isFinite(parsedMax) && parsedMax >= 1 ? parsedMax : defaultConcurrencyFor(provider),
          overwrite: true,
        };
        if (provider === "zai") {
          if (zaiApiKey.trim()) body.zai_api_key = zaiApiKey.trim();
          body.region = region;
        }
        if (provider === "minimax") body.region = region;

        const started = await api<AccountLoginSessionPayload>("POST", "accounts/login/start", body);
        setSession(started);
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

  const isApiKeyDirectMode = authMode === "direct" && isOpenApiProvider(provider);

  async function handleTestConnection() {
    if (!isApiKeyDirectMode || testingConn || !apiKey.trim()) return;
    setTestingConn(true);
    setTestResult(null);
    try {
      const payload: Record<string, unknown> = {
        provider,
        api_key: apiKey.trim(),
      };
      if (baseUrl.trim()) payload.base_url = baseUrl.trim();
      if (provider === "openai_compat") payload.wire_api = wireApi;
      if (provider === "zai" || provider === "minimax") payload.region = region;
      const parsedModels = parseModelsCsv(modelsCsv);
      if (parsedModels.length > 0) payload.models = parsedModels;
      const res = await api<AccountTestConnectionPayload>("POST", "accounts/test-connection", payload);
      setTestResult(res);
    } catch (err) {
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

  const inputClass =
    "h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)] disabled:opacity-60";

  const bothModesSupported = supportsHeadless(provider) && supportsDirect(provider);

  return (
    <Dialog.Root open={open} onOpenChange={handleDialogOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--bg-overlay)]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl focus:outline-none max-h-[90vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)]">
                {isReauth
                  ? t("accounts.onboardTitleReauth", { name: initialAccount?.name ?? "" })
                  : t("accounts.onboardTitleAdd")}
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
            <form onSubmit={handleSubmitForm} className="mt-4 flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("accounts.fieldName")}</span>
                  <input
                    type="text"
                    required
                    disabled={busy || isReauth}
                    placeholder={t("accounts.fieldNamePlaceholder")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </label>

                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("accounts.fieldProvider")}</span>
                  <select
                    disabled={busy || isReauth}
                    value={provider}
                    onChange={(e) => handleProviderChange(e.target.value as AccountProviderId)}
                    className={inputClass}
                  >
                    {ACCOUNT_PROVIDERS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {bothModesSupported ? (
                <div className="flex flex-col gap-1.5 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("accounts.fieldAuthMethod")}</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setAuthMode("headless")}
                      className={[
                        "flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12px] font-medium cursor-pointer transition-colors",
                        authMode === "headless"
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
                      onClick={() => setAuthMode("direct")}
                      className={[
                        "flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12px] font-medium cursor-pointer transition-colors",
                        authMode === "direct"
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--fg-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
                      ].join(" ")}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>
                        {provider === "claude_sub"
                          ? t("accounts.authModeClaudeSubToken")
                          : t("accounts.authModeApiKey")}
                      </span>
                    </button>
                  </div>
                </div>
              ) : null}

              {authMode === "direct" ? (
                <div className="flex flex-col gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-3">
                  {provider === "claude_sub" ? (
                    <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                      <span>{t("accounts.fieldClaudeSubToken")}</span>
                      <input
                        type="password"
                        autoComplete="off"
                        required
                        disabled={busy}
                        placeholder={t("accounts.fieldApiKeyPlaceholder")}
                        value={oauthToken}
                        onChange={(e) => setOAuthToken(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                  ) : (
                    <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                      <span>
                        {provider === "github" ? t("accounts.authModePat") : t("accounts.fieldApiKey")}
                      </span>
                      <input
                        type="password"
                        autoComplete="off"
                        required
                        disabled={busy}
                        placeholder={t("accounts.fieldApiKeyPlaceholder")}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                  )}

                  {provider === "zai" || provider === "minimax" ? (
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

                  {isOpenApiProvider(provider) ? (
                    <>
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldBaseUrl")}</span>
                        <input
                          type="text"
                          disabled={busy}
                          placeholder={
                            provider === "openai_compat"
                              ? "https://api.deepseek.com/v1"
                              : provider === "anthropic_compat"
                                ? "https://api.anthropic.com"
                                : "https://..."
                          }
                          value={baseUrl}
                          onChange={(e) => setBaseUrl(e.target.value)}
                          className={inputClass}
                        />
                      </label>

                      {provider === "openai_compat" ? (
                        <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                          <span>{t("accounts.fieldWireApi")}</span>
                          <select
                            disabled={busy}
                            value={wireApi}
                            onChange={(e) => setWireApi(e.target.value as "chat_completions" | "responses")}
                            className={inputClass}
                          >
                            <option value="chat_completions">chat_completions</option>
                            <option value="responses">responses</option>
                          </select>
                        </label>
                      ) : null}

                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldModels")}</span>
                        <input
                          type="text"
                          disabled={busy}
                          placeholder="deepseek-reasoner, deepseek-chat"
                          value={modelsCsv}
                          onChange={(e) => setModelsCsv(e.target.value)}
                          className={inputClass}
                        />
                      </label>

                      <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col gap-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="text-[11px] font-medium text-[var(--fg-secondary)]">
                            {t("accounts.pricingSection")}
                          </div>
                          <div className="text-[10px] text-[var(--fg-muted)]">
                            {t("accounts.pricingZeroHint")}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                            <span>{t("accounts.fieldPriceInput")}</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              disabled={busy}
                              placeholder="0.00"
                              value={priceInput}
                              onChange={(e) => setPriceInput(e.target.value)}
                              className={inputClass}
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                            <span>{t("accounts.fieldPriceOutput")}</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              disabled={busy}
                              placeholder="0.00"
                              value={priceOutput}
                              onChange={(e) => setPriceOutput(e.target.value)}
                              className={inputClass}
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                            <span>{t("accounts.fieldPriceCacheHit")}</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              disabled={busy}
                              placeholder="0.00"
                              value={priceCacheHit}
                              onChange={(e) => setPriceCacheHit(e.target.value)}
                              className={inputClass}
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                            <span>{t("accounts.fieldPriceCacheMiss")}</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              disabled={busy}
                              placeholder="0.00"
                              value={priceCacheMiss}
                              onChange={(e) => setPriceCacheMiss(e.target.value)}
                              className={inputClass}
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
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
                          <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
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
                        </div>
                      </div>
                    </>
                  ) : null}

                  {provider === "github" ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldGithubId")}</span>
                        <input
                          type="text"
                          required
                          disabled={busy}
                          value={githubId}
                          onChange={(e) => setGithubId(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                        <span>{t("accounts.fieldForkRepo")}</span>
                        <input
                          type="text"
                          disabled={busy}
                          placeholder="owner/repo"
                          value={forkRepo}
                          onChange={(e) => setForkRepo(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-3">
                  {provider === "zai" ? (
                    <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                      <span>{t("accounts.fieldZaiApiKey")}</span>
                      <input
                        type="password"
                        autoComplete="off"
                        disabled={busy}
                        placeholder={t("accounts.fieldApiKeyPlaceholder")}
                        value={zaiApiKey}
                        onChange={(e) => setZaiApiKey(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                  ) : null}
                  {provider === "zai" || provider === "minimax" ? (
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
                  {provider !== "zai" && provider !== "minimax" ? (
                    <p className="m-0 text-[12px] text-[var(--fg-secondary)]">
                      {provider === "codex_sub" ? t("accounts.authModeDevice") : t("accounts.authModeHeadless")}
                    </p>
                  ) : null}
                </div>
              )}

              <fieldset className="m-0 border-0 p-0">
                <legend className="mb-1.5 text-[12px] font-medium text-[var(--fg-secondary)]">
                  {t("accounts.fieldRoles")}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {ACCOUNT_ROLES.map((role) => (
                    <label
                      key={role}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-2.5 py-1 text-[12px] font-mono-tabular text-[var(--fg-primary)] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={roles.includes(role)}
                        disabled={busy}
                        onChange={() => toggleRole(role)}
                        className="accent-[var(--accent-primary)]"
                      />
                      <span>{role}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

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
                  {isApiKeyDirectMode ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy || testingConn || !apiKey.trim()}
                      onClick={handleTestConnection}
                    >
                      {testingConn ? t("accounts.testingConnection") : t("accounts.testConnection")}
                    </Button>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Dialog.Close asChild>
                    <Button type="button" variant="secondary" disabled={busy}>
                      {t("common.cancel")}
                    </Button>
                  </Dialog.Close>
                  <Button type="submit" variant="primary" disabled={busy || !name.trim()}>
                    {authMode === "direct"
                      ? busy
                        ? t("accounts.creatingAccount")
                        : t("accounts.createAccount")
                      : busy
                        ? t("accounts.startingLogin")
                        : t("accounts.startLogin")}
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <div className="mt-4 flex flex-col gap-3.5">
              {session.auth_url ? (
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 p-3 flex flex-col gap-2">
                  <div className="text-[12px] font-medium text-[var(--fg-secondary)]">
                    {t("accounts.loginStepUrl")}
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={session.auth_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 truncate font-mono-tabular text-[12px] text-[var(--accent-info)] hover:underline"
                    >
                      {session.auth_url}
                    </a>
                    <a
                      href={session.auth_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t("accounts.loginStepUrl")}
                      className="inline-flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] text-[var(--fg-primary)] hover:bg-[var(--bg-elevated)] no-underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <CopyButton value={session.auth_url} />
                  </div>
                </div>
              ) : null}

              {session.user_code ? (
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[12px] text-[var(--fg-secondary)]">{t("accounts.loginStepCode")}</div>
                    <div className="mt-0.5 font-mono-tabular text-[16px] font-bold tracking-wider text-[var(--fg-primary)]">
                      {session.user_code}
                    </div>
                  </div>
                  <CopyButton value={session.user_code} />
                </div>
              ) : null}

              {session.state === "running" && session.awaiting_input ? (
                <form onSubmit={handleSendInput} className="flex flex-col gap-1.5">
                  <label className="text-[12px] font-medium text-[var(--fg-secondary)]">
                    {t("accounts.loginStepInput")}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      autoComplete="off"
                      disabled={sendingInput}
                      placeholder={t("accounts.loginInputPlaceholder")}
                      value={inputCode}
                      onChange={(e) => setInputCode(e.target.value)}
                      className={inputClass}
                    />
                    <Button type="submit" variant="primary" size="sm" disabled={sendingInput || !inputCode.trim()}>
                      {sendingInput ? t("accounts.sendingInput") : t("accounts.sendInput")}
                    </Button>
                  </div>
                </form>
              ) : session.state === "running" ? (
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 px-3 py-2.5 text-[12px] text-[var(--fg-secondary)]">
                  {t("accounts.loginWaiting")}
                </div>
              ) : null}

              {session.error && session.state !== "succeeded" ? (
                <div
                  role="alert"
                  className="rounded-md border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-3 py-2 text-[12px] text-[var(--status-err-fg)]"
                >
                  {session.error}
                </div>
              ) : null}

              {session.output ? (
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowLog((v) => !v)}
                    className="self-start text-[11px] font-medium text-[var(--fg-muted)] hover:text-[var(--fg-primary)] cursor-pointer bg-transparent border-0 p-0"
                  >
                    {t("accounts.loginOutputToggle")} {showLog ? "▾" : "▸"}
                  </button>
                  {showLog ? (
                    <pre className="m-0 max-h-40 overflow-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px] leading-4 text-[var(--fg-secondary)] whitespace-pre-wrap break-words">
                      {session.output}
                    </pre>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-1 flex items-center justify-end gap-2">
                {session.state === "running" ? (
                  <Button type="button" variant="danger" size="sm" onClick={handleCancelSession}>
                    {t("accounts.cancelLogin")}
                  </Button>
                ) : (
                  <Button type="button" variant="secondary" size="sm" onClick={() => setSession(null)}>
                    {t("common.retry")}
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
