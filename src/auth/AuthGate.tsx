import { Eye, EyeOff, Monitor, Moon, Sun } from "lucide-react";
import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { ApiError, checkSession, fetchHealthz, login } from "../api/client";
import { useTheme } from "../app/ThemeContext";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { useI18n } from "../i18n/I18nContext";
import type { HealthPayload, ThemeMode } from "../types";
import { getToken } from "./token";

interface AuthGateProps {
  children: ReactNode;
}

type GateState = "checking" | "locked" | "unlocked";
type HealthProbeState = "idle" | "ok" | "degraded" | "unreachable";

const THEME_CYCLE: ThemeMode[] = ["dark", "light", "system"];

export function AuthGate({ children }: AuthGateProps) {
  const { locale, setLocale, t } = useI18n();
  const { mode, setTheme } = useTheme();
  const [state, setState] = useState<GateState>(() => (getToken() ? "checking" : "locked"));
  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [healthState, setHealthState] = useState<HealthProbeState>("idle");
  const probeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    if (getToken()) {
      checkSession()
        .then((ok) => {
          if (active) setState(ok ? "unlocked" : "locked");
        })
        .catch(() => {
          if (active) setState("locked");
        });
    } else {
      setState("locked");
    }

    const onUnauthorized = () => {
      setState("locked");
      setError(t("auth.errSessionExpired"));
    };
    window.addEventListener("tlmc:unauthorized", onUnauthorized);
    return () => {
      active = false;
      window.removeEventListener("tlmc:unauthorized", onUnauthorized);
    };
  }, [t]);

  // Discreetly probe unauthenticated /healthz once when locked.
  // Deferred briefly so synchronous unit tests mocking sequential login fetches are unaffected.
  useEffect(() => {
    if (state !== "locked") return;
    let active = true;
    const timer = window.setTimeout(() => {
      probeTimerRef.current = null;
      fetchHealthz()
        .then(async (resp) => {
          if (!active || !resp || typeof resp.ok !== "boolean") return;
          if (!resp.ok) {
            setHealthState("degraded");
            return;
          }
          try {
            const payload = (await resp.json()) as Partial<HealthPayload>;
            if (!active) return;
            const redisOk = payload.redis ? payload.redis.ok : true;
            const pgOk = payload.postgres ? payload.postgres.ok : true;
            setHealthState(payload.status === "ok" && redisOk && pgOk ? "ok" : "degraded");
          } catch {
            // Ignore non-JSON responses in unit tests or proxies
          }
        })
        .catch(() => {
          if (active) setHealthState("unreachable");
        });
    }, 120);
    probeTimerRef.current = timer;
    return () => {
      active = false;
      window.clearTimeout(timer);
      if (probeTimerRef.current === timer) {
        probeTimerRef.current = null;
      }
    };
  }, [state]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!keyInput.trim() || submitting) return;
    if (probeTimerRef.current !== null) {
      window.clearTimeout(probeTimerRef.current);
      probeTimerRef.current = null;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(keyInput);
      setKeyInput("");
      setShowKey(false);
      setState("unlocked");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) setError(t("auth.errInvalidKey"));
        else if (err.status === 429) setError(t("auth.errRateLimit"));
        else if (err.status === 503) setError(t("auth.errNotConfigured"));
        else setError(err.detail || err.code);
      } else {
        setError(t("auth.errNetwork"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  function cycleTheme() {
    const idx = THEME_CYCLE.indexOf(mode);
    setTheme(THEME_CYCLE[(idx + 1) % THEME_CYCLE.length]);
  }

  const ThemeIcon = mode === "dark" ? Moon : mode === "light" ? Sun : Monitor;
  const themeLabel =
    mode === "dark" ? t("theme.dark") : mode === "light" ? t("theme.light") : t("theme.system");

  const topControls = (
    <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
      <div
        role="group"
        aria-label={t("lang.label")}
        className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[12px]"
      >
        <button
          type="button"
          onClick={() => setLocale("en")}
          aria-pressed={locale === "en"}
          className={[
            "rounded px-2 py-0.5 font-medium transition-colors cursor-pointer",
            locale === "en"
              ? "bg-[var(--bg-elevated)] text-[var(--fg-primary)]"
              : "text-[var(--fg-muted)] hover:text-[var(--fg-primary)]",
          ].join(" ")}
        >
          {t("lang.en")}
        </button>
        <button
          type="button"
          onClick={() => setLocale("zh")}
          aria-pressed={locale === "zh"}
          className={[
            "rounded px-2 py-0.5 font-medium transition-colors cursor-pointer",
            locale === "zh"
              ? "bg-[var(--bg-elevated)] text-[var(--fg-primary)]"
              : "text-[var(--fg-muted)] hover:text-[var(--fg-primary)]",
          ].join(" ")}
        >
          {t("lang.zh")}
        </button>
      </div>
      <Button
        variant="secondary"
        size="sm"
        onClick={cycleTheme}
        aria-label={`${t("theme.label")}: ${themeLabel}`}
        title={`${t("theme.label")}: ${themeLabel}`}
      >
        <ThemeIcon className="h-3.5 w-3.5" />
        <span>{themeLabel}</span>
      </Button>
    </div>
  );

  if (state === "checking") {
    return (
      <main className="bg-console-grid relative flex min-h-screen items-center justify-center p-4">
        {topControls}
        <div className="w-full max-w-[420px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-mono text-[14px] font-semibold text-[var(--fg-primary)]">
              Σ
            </span>
            <h1 className="m-0 text-[16px] leading-6 font-semibold text-[var(--fg-primary)]">
              {t("auth.title")}
            </h1>
          </div>
          <p className="mt-3 mb-4 text-[13px] text-[var(--fg-secondary)]">{t("auth.checking")}</p>
          <div className="space-y-2.5">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </div>
      </main>
    );
  }

  if (state === "locked") {
    const healthDotClass =
      healthState === "ok"
        ? "bg-[var(--status-ok-fg)]"
        : healthState === "degraded"
          ? "bg-[var(--status-warn-fg)]"
          : healthState === "unreachable"
            ? "bg-[var(--status-err-fg)]"
            : "bg-[var(--fg-muted)]";
    const healthText =
      healthState === "ok"
        ? t("auth.healthOk")
        : healthState === "degraded"
          ? t("auth.healthDegraded")
          : healthState === "unreachable"
            ? t("auth.healthUnreachable")
            : null;

    return (
      <main className="bg-console-grid relative flex min-h-screen items-center justify-center p-4">
        {topControls}
        <div className="w-full max-w-[420px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm">
          <div className="p-6">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-mono text-[14px] font-semibold text-[var(--fg-primary)]">
                Σ
              </span>
              <h1 className="m-0 text-[16px] leading-6 font-semibold text-[var(--fg-primary)]">
                {t("auth.title")}
              </h1>
            </div>
            <p className="mt-2 mb-5 text-[13px] leading-5 text-[var(--fg-secondary)]">
              {t("auth.subtitle")}
            </p>

            <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="access-key-input"
                  className="text-[12px] font-medium text-[var(--fg-secondary)]"
                >
                  {t("auth.accessKey")}
                </label>
                <div className="relative flex items-center">
                  <input
                    id="access-key-input"
                    type={showKey ? "text" : "password"}
                    aria-label={t("auth.accessKey")}
                    autoComplete="current-password"
                    autoFocus
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder={t("auth.accessKeyPlaceholder")}
                    disabled={submitting}
                    className="h-9 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-3 pr-16 font-mono text-[13px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus:border-[var(--border-strong)] focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    disabled={submitting}
                    className="absolute right-1.5 inline-flex h-6 items-center gap-1 rounded px-2 text-[12px] font-medium text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer disabled:opacity-50"
                  >
                    {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showKey ? t("auth.hide") : t("auth.show")}</span>
                  </button>
                </div>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="m-0 rounded-md border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-3 py-2 text-[12px] leading-4 text-[var(--status-err-fg)]"
                >
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                variant="primary"
                disabled={submitting || !keyInput.trim()}
                className="h-9 w-full"
              >
                {submitting ? t("auth.unlocking") : t("auth.unlock")}
              </Button>
            </form>
          </div>

          {healthText ? (
            <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] px-6 py-2.5 text-[11px] text-[var(--fg-muted)]">
              <span className={`inline-block h-2 w-2 rounded-full ${healthDotClass}`} />
              <span>{healthText}</span>
            </div>
          ) : null}
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
