import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Cpu,
  GitBranch,
  GitPullRequest,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Settings,
  Sun,
  Timer,
  TimerOff,
  X,
} from "lucide-react";
import { ComponentType, ReactNode, useEffect, useState } from "react";
import { logout } from "../api/client";
import { Button } from "../components/ui/Button";
import { MessageKey, useI18n } from "../i18n/I18nContext";
import type { ThemeMode } from "../types";
import { useTelemetry } from "./TelemetryContext";
import { useTheme } from "./ThemeContext";

const SIDEBAR_STORAGE_KEY = "tlmc.sidebar";

interface NavItemDef {
  hash: string;
  pathname: string;
  labelKey: MessageKey;
  icon: ComponentType<{ className?: string }>;
  badgeKey?: "readyToSubmit";
}

const MONITOR_NAV: NavItemDef[] = [
  { hash: "#/", pathname: "/", labelKey: "nav.overview", icon: LayoutDashboard },
  { hash: "#/problems", pathname: "/problems", labelKey: "nav.problems", icon: BookOpen },
  { hash: "#/tasks", pathname: "/tasks", labelKey: "nav.tasks", icon: Cpu, badgeKey: "readyToSubmit" },
  { hash: "#/prs", pathname: "/prs", labelKey: "nav.prs", icon: GitPullRequest },
  { hash: "#/context", pathname: "/context", labelKey: "nav.context", icon: Search },
  { hash: "#/activity", pathname: "/activity", labelKey: "nav.activity", icon: Activity },
];

const CONTROL_NAV: NavItemDef[] = [
  { hash: "#/routing", pathname: "/routing", labelKey: "nav.routing", icon: Network },
  { hash: "#/github", pathname: "/github", labelKey: "nav.github", icon: GitBranch },
  { hash: "#/rework", pathname: "/rework", labelKey: "nav.rework", icon: RotateCcw },
  { hash: "#/system", pathname: "/system", labelKey: "nav.system", icon: Server },
  { hash: "#/config", pathname: "/config", labelKey: "nav.config", icon: Settings },
];

function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "collapsed";
  } catch {
    return false;
  }
}

function formatAgeSeconds(ts: number | null, now: number): string {
  if (!ts) return "—";
  const sec = Math.max(0, Math.floor((now - ts) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  return `${Math.floor(min / 60)}h`;
}

function getBreadcrumb(pathname: string, t: (k: MessageKey) => string): { section: string; entity?: string } {
  const probMatch = /^\/problems\/(\d{11})$/.exec(pathname);
  if (probMatch) return { section: t("nav.problems"), entity: probMatch[1] };

  const taskMatch = /^\/tasks\/([0-9a-fA-F-]{36})$/.exec(pathname);
  if (taskMatch) return { section: t("nav.tasks"), entity: taskMatch[1].slice(0, 8) };

  if (pathname === "/problems") return { section: t("nav.problems") };
  if (pathname === "/tasks") return { section: t("nav.tasks") };
  if (pathname === "/prs") return { section: t("nav.prs") };
  if (pathname === "/context") return { section: t("nav.context") };
  if (pathname === "/activity") return { section: t("nav.activity") };
  if (pathname === "/routing" || pathname === "/accounts") return { section: t("nav.routing") };
  if (pathname === "/github") return { section: t("nav.github") };
  if (pathname === "/rework") return { section: t("nav.rework") };
  if (pathname === "/system") return { section: t("nav.system") };
  if (pathname === "/config") return { section: t("nav.config") };
  return { section: t("nav.overview") };
}

function isNavActive(pathname: string, item: NavItemDef): boolean {
  if (item.pathname === "/") return pathname === "/";
  if (item.pathname === "/routing" && pathname === "/accounts") return true;
  return pathname === item.pathname || pathname.startsWith(`${item.pathname}/`);
}

interface AppShellProps {
  pathname: string;
  children: ReactNode;
}

export function AppShell({ pathname, children }: AppShellProps) {
  const { locale, setLocale, t } = useI18n();
  const { mode, setTheme } = useTheme();
  const { status, health, autoPoll, setAutoPoll, pauseBusy, requestPauseChange, refreshAll } = useTelemetry();

  const [collapsed, setCollapsed] = useState<boolean>(readSidebarCollapsed);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "collapsed" : "expanded");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const readyToSubmitCount = status.data?.tasks?.READY_TO_SUBMIT ?? 0;
  const effectivePause = status.data?.effective_pause ?? null;
  const configPause = status.data?.config_pause ?? "-";
  const redisPause = status.data?.redis_pause ?? "-";
  const pauseDiverged = Boolean(status.data && configPause !== redisPause);
  const isPaused = effectivePause === "stop" || effectivePause === "drain";
  const isConfigLocked = Boolean(status.data && configPause !== "none" && redisPause === "none");
  const pauseTooltip = status.data
    ? t("telemetry.pauseTooltip", {
        effective: status.data.effective_pause,
        config: configPause,
        redis: redisPause,
      })
    : t("telemetry.pause");

  const healthOk =
    health.data != null &&
    health.data.status === "ok" &&
    (health.data.redis ? health.data.redis.ok : true) &&
    (health.data.postgres ? health.data.postgres.ok : true);

  const isDegraded = status.isStaleError || health.isStaleError;
  const degradedErr = status.isStaleError ? status.error : health.error;
  const degradedDetail = degradedErr
    ? `${degradedErr.status ? `${degradedErr.status} ` : ""}${degradedErr.detail || degradedErr.code}`.trim()
    : "unreachable";
  const lastUpdatedTs = status.lastUpdatedAt ?? health.lastUpdatedAt;
  const ageLabel = formatAgeSeconds(lastUpdatedTs, now);

  const breadcrumb = getBreadcrumb(pathname, t);

  const renderNavGroups = (isIconOnly: boolean, isMobile = false) => {
    const groups: Array<{ titleKey: MessageKey; items: NavItemDef[] }> = [
      { titleKey: "nav.groupMonitor", items: MONITOR_NAV },
      { titleKey: "nav.groupControl", items: CONTROL_NAV },
    ];

    return (
      <nav aria-label={t("nav.primary")} className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
        {groups.map((group) => (
          <div key={group.titleKey}>
            {!isIconOnly ? (
              <div className="px-2.5 pb-1.5 text-[11px] leading-4 font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                {t(group.titleKey)}
              </div>
            ) : null}
            <ul className="m-0 list-none space-y-0.5 p-0">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(pathname, item);
                const label = t(item.labelKey);
                const showBadge = item.badgeKey === "readyToSubmit" && readyToSubmitCount > 0;

                const linkEl = (
                  <a
                    href={item.hash}
                    onClick={isMobile ? () => setMobileMenuOpen(false) : undefined}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "group relative flex items-center rounded-md text-[13px] leading-[18px] font-medium no-underline transition-colors",
                      isIconOnly ? "justify-center h-9 w-full px-0" : "gap-2.5 px-2.5 py-2",
                      active
                        ? "bg-[var(--bg-elevated)] text-[var(--fg-primary)]"
                        : "text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)]/70 hover:text-[var(--fg-primary)]",
                    ].join(" ")}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {isIconOnly ? (
                      <span className="sr-only">{label}</span>
                    ) : (
                      <span className="flex-1 truncate">{label}</span>
                    )}
                    {showBadge ? (
                      <span
                        aria-hidden="true"
                        className={[
                          "font-mono-tabular inline-flex items-center justify-center rounded-full bg-[var(--status-ready-bg)] text-[var(--status-ready-fg)] font-semibold",
                          isIconOnly
                            ? "absolute top-1 right-1 h-2 w-2 p-0"
                            : "px-1.5 py-0.5 text-[11px] leading-none",
                        ].join(" ")}
                      >
                        {isIconOnly ? "" : readyToSubmitCount}
                      </span>
                    ) : null}
                  </a>
                );

                return (
                  <li key={item.hash}>
                    {isIconOnly ? (
                      <Tooltip.Root>
                        <Tooltip.Trigger asChild>{linkEl}</Tooltip.Trigger>
                        <Tooltip.Portal>
                          <Tooltip.Content
                            side="right"
                            sideOffset={8}
                            className="z-50 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12px] text-[var(--fg-primary)] shadow-md"
                          >
                            {label}
                            {showBadge ? ` (${readyToSubmitCount})` : ""}
                          </Tooltip.Content>
                        </Tooltip.Portal>
                      </Tooltip.Root>
                    ) : (
                      linkEl
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    );
  };

  const renderSidebarFooter = (isIconOnly: boolean) => {
    const themeOptions: Array<{ value: ThemeMode; label: string; icon: ComponentType<{ className?: string }> }> = [
      { value: "dark", label: t("theme.dark"), icon: Moon },
      { value: "light", label: t("theme.light"), icon: Sun },
      { value: "system", label: t("theme.system"), icon: Monitor },
    ];

    if (isIconOnly) {
      const nextTheme: ThemeMode = mode === "dark" ? "light" : mode === "light" ? "system" : "dark";
      const CurrentThemeIcon = mode === "dark" ? Moon : mode === "light" ? Sun : Monitor;
      return (
        <div className="flex flex-col items-center gap-1.5 border-t border-[var(--border-subtle)] p-2">
          <button
            type="button"
            onClick={() => setLocale(locale === "en" ? "zh" : "en")}
            title={t("lang.label")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[11px] font-semibold text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
          >
            {locale === "en" ? "EN" : "中"}
          </button>
          <button
            type="button"
            onClick={() => setTheme(nextTheme)}
            title={t("theme.label")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
          >
            <CurrentThemeIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => logout()}
            aria-label={t("nav.logout")}
            title={t("nav.logout")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--status-err-fg)] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-2 border-t border-[var(--border-subtle)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label={t("lang.label")}
            className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[11px]"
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

          <div
            role="group"
            aria-label={t("theme.label")}
            className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
          >
            {themeOptions.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setTheme(value)}
                aria-label={label}
                aria-pressed={mode === value}
                title={label}
                className={[
                  "inline-flex h-6 w-6 items-center justify-center rounded transition-colors cursor-pointer",
                  mode === value
                    ? "bg-[var(--bg-elevated)] text-[var(--fg-primary)]"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg-primary)]",
                ].join(" ")}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => logout()}
          className="w-full justify-start text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{t("nav.logout")}</span>
        </Button>
      </div>
    );
  };

  return (
    <Tooltip.Provider delayDuration={200}>
      <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--fg-primary)]">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={[
            "hidden md:flex md:flex-col md:sticky md:top-0 md:h-screen shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-[width] duration-150",
            collapsed ? "w-[60px]" : "w-[224px]",
          ].join(" ")}
        >
          <div
            className={[
              "flex h-[52px] items-center border-b border-[var(--border-subtle)] shrink-0",
              collapsed ? "justify-center px-2" : "justify-between px-3",
            ].join(" ")}
          >
            <a
              href="#/"
              className="flex items-center gap-2 text-[var(--fg-primary)] no-underline min-w-0"
              title="TLMC AutoSolver"
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-mono text-[14px] font-semibold">
                Σ
              </span>
              {!collapsed ? (
                <span className="truncate text-[13px] font-semibold tracking-tight">TLMC AutoSolver</span>
              ) : null}
            </a>
            {!collapsed ? (
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={t("nav.collapseSidebar")}
                title={t("nav.collapseSidebar")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--fg-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          {collapsed ? (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={t("nav.expandSidebar")}
                title={t("nav.expandSidebar")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--fg-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          {renderNavGroups(collapsed, false)}
          {renderSidebarFooter(collapsed)}
        </aside>

        {/* Mobile Slide-Out Navigation Drawer */}
        <Dialog.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-[var(--bg-overlay)] md:hidden" />
            <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[260px] max-w-[82vw] flex-col border-r border-[var(--border-strong)] bg-[var(--bg-sidebar)] shadow-2xl focus:outline-none md:hidden">
              <div className="flex h-[52px] items-center justify-between border-b border-[var(--border-subtle)] px-3">
                <Dialog.Title className="m-0 flex items-center gap-2 text-[13px] font-semibold text-[var(--fg-primary)]">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-mono text-[14px] font-semibold">
                    Σ
                  </span>
                  <span>TLMC AutoSolver</span>
                </Dialog.Title>
                <Dialog.Close
                  aria-label={t("common.close")}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>
              {renderNavGroups(false, true)}
              {renderSidebarFooter(false)}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        {/* Main Viewport Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sticky 52px Global Telemetry Bar */}
          <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 md:px-5">
            {/* Left: Mobile Menu Trigger + Breadcrumb */}
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t("nav.openMenu")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] md:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-[var(--fg-primary)]">
                <span className="truncate">{breadcrumb.section}</span>
                {breadcrumb.entity ? (
                  <>
                    <span className="text-[var(--fg-muted)]">/</span>
                    <span className="font-mono-tabular truncate text-[var(--fg-secondary)]">
                      {breadcrumb.entity}
                    </span>
                  </>
                ) : null}
              </div>
            </div>

            {/* Right: Telemetry Pills & Controls */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Safety Mode Pill: DRY RUN / LIVE SUBMIT */}
              {status.data ? (
                status.data.dry_run ? (
                  <span
                    title={t("telemetry.dryRunHint")}
                    className="font-mono-tabular inline-flex items-center rounded border border-[var(--status-warn-fg)]/45 bg-[var(--status-warn-bg)] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[var(--status-warn-fg)]"
                  >
                    {t("telemetry.dryRun")}
                  </span>
                ) : (
                  <span
                    title={t("telemetry.liveSubmitHint")}
                    className="font-mono-tabular inline-flex items-center rounded border border-[var(--status-ok-fg)]/45 bg-[var(--status-ok-bg)] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[var(--status-ok-fg)]"
                  >
                    {t("telemetry.liveSubmit")}
                  </span>
                )
              ) : null}

              {/* Global AutoSolver Pause / Resume Control + Drain Option */}
              <div
                role="group"
                aria-label={t("telemetry.pause")}
                title={pauseTooltip}
                className="inline-flex items-center overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
              >
                {isPaused ? (
                  <button
                    type="button"
                    disabled={pauseBusy || isConfigLocked}
                    onClick={() => requestPauseChange("none")}
                    title={
                      isConfigLocked
                        ? t("telemetry.pauseConfigLockedHint", { config: configPause })
                        : pauseTooltip
                    }
                    className="inline-flex h-7 items-center gap-1.5 bg-[var(--status-ok-bg)] px-2.5 text-[12px] font-medium text-[var(--status-ok-fg)] transition-colors hover:opacity-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{t("telemetry.resumeAutoSolver")}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pauseBusy}
                    onClick={() => requestPauseChange("stop")}
                    title={pauseTooltip}
                    className="inline-flex h-7 items-center gap-1.5 bg-[var(--status-err-bg)] px-2.5 text-[12px] font-medium text-[var(--status-err-fg)] transition-colors hover:opacity-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    <span>{t("telemetry.pauseAutoSolver")}</span>
                  </button>
                )}

                <span aria-hidden="true" className="h-4 w-px bg-[var(--border-subtle)]" />

                <button
                  type="button"
                  disabled={pauseBusy}
                  aria-pressed={effectivePause === "drain"}
                  title={t("telemetry.drainHint")}
                  onClick={() => requestPauseChange(effectivePause === "drain" ? "none" : "drain")}
                  className={[
                    "inline-flex h-7 items-center gap-1 px-2 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
                    effectivePause === "drain"
                      ? "bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)]"
                      : "text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]",
                  ].join(" ")}
                >
                  <span>{t("telemetry.drainMode")}</span>
                  {pauseDiverged ? (
                    <span
                      aria-hidden="true"
                      className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--status-warn-fg)]"
                    />
                  ) : null}
                </button>
              </div>

              {/* PG · Redis Health Indicator */}
              <div
                className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--fg-secondary)]"
                title={
                  health.data
                    ? `status=${health.data.status} · pg=${String(health.data.postgres?.ok ?? "n/a")} · redis=${String(health.data.redis?.ok ?? "n/a")}`
                    : t("telemetry.healthChecking")
                }
              >
                <span
                  className={[
                    "inline-block h-2 w-2 rounded-full",
                    health.initialLoading
                      ? "bg-[var(--fg-muted)]"
                      : healthOk
                        ? "bg-[var(--status-ok-fg)]"
                        : "bg-[var(--status-err-fg)]",
                  ].join(" ")}
                />
                <span className="font-mono-tabular">
                  {health.initialLoading
                    ? t("telemetry.healthChecking")
                    : healthOk
                      ? t("telemetry.healthOk")
                      : t("telemetry.healthDegraded")}
                </span>
              </div>

              {/* Freshness Counter + Auto-Poll Toggle + Manual Refresh */}
              <div className="hidden xl:inline-flex items-center text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                {t("telemetry.updatedAgo", { ago: ageLabel })}
              </div>

              <button
                type="button"
                onClick={() => setAutoPoll(!autoPoll)}
                aria-label={autoPoll ? t("telemetry.autoPollOn") : t("telemetry.autoPollOff")}
                title={autoPoll ? t("telemetry.autoPollOn") : t("telemetry.autoPollOff")}
                className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
              >
                {autoPoll ? <Timer className="h-3.5 w-3.5" /> : <TimerOff className="h-3.5 w-3.5" />}
              </button>

              <Button
                variant="secondary"
                size="sm"
                onClick={refreshAll}
                aria-label={t("telemetry.refresh")}
                title={t("telemetry.refresh")}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${status.isRefreshing || health.isRefreshing ? "animate-spin" : ""}`}
                />
                <span className="hidden md:inline">{t("telemetry.refresh")}</span>
              </Button>
            </div>
          </header>

          {/* Global AutoSolver Paused / Draining Banner */}
          {effectivePause === "stop" || effectivePause === "drain" ? (
            <div
              role={effectivePause === "stop" ? "alert" : "status"}
              className={[
                "flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-[12px]",
                effectivePause === "stop"
                  ? "border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] text-[var(--status-err-fg)]"
                  : "border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)]",
              ].join(" ")}
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <Pause className="h-4 w-4 shrink-0" />
                <span className="font-medium">
                  {effectivePause === "stop"
                    ? t("telemetry.pauseStopBanner")
                    : t("telemetry.pauseDrainBanner")}
                </span>
                {configPause !== "none" && status.data ? (
                  <span className="text-[11px] opacity-90">
                    {t("telemetry.pauseConfigLockedHint", { config: configPause })}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {configPause !== "none" && status.data ? (
                  <a
                    href="#/config"
                    className="inline-flex h-7 items-center rounded-md border border-current/35 px-2.5 text-[12px] font-medium hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    {t("telemetry.openConfig")}
                  </a>
                ) : null}
                {effectivePause === "drain" ? (
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={pauseBusy}
                    onClick={() => requestPauseChange("stop")}
                  >
                    <Pause className="h-3.5 w-3.5" />
                    <span>{t("telemetry.stopNow")}</span>
                  </Button>
                ) : null}
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pauseBusy || isConfigLocked}
                  onClick={() => requestPauseChange("none")}
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{t("telemetry.resumeAutoSolver")}</span>
                </Button>
              </div>
            </div>
          ) : null}

          {/* Conditional Amber Degraded Channel Strip */}
          {isDegraded ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-4 py-2 text-[12px] text-[var(--status-warn-fg)]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {t("telemetry.degradedBanner", { detail: degradedDetail, ago: ageLabel })}
                </span>
              </div>
              <Button variant="secondary" size="sm" onClick={refreshAll}>
                {t("common.retry")}
              </Button>
            </div>
          ) : null}

          {/* Routed View Canvas */}
          <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6">{children}</main>
        </div>
      </div>
    </Tooltip.Provider>
  );
}
