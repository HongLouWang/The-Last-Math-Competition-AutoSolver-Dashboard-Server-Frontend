import { Download, Info, Plus, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { useHashRoute } from "../../app/router";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Skeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import {
  ACCOUNT_PROVIDERS,
  type AccountSummary,
  type AccountsImportAmbientPayload,
  type AccountsListPayload,
  type AccountsRefreshAllPayload,
} from "../../types";
import { formatLocalTimestamp } from "../../utils/time";
import { AccountDetailSheet } from "./AccountDetailSheet";
import { isApiKeyAccountSummary } from "./AccountLimitsDialog";
import { AccountOnboardDialog } from "./AccountOnboardDialog";
import { AccountReadingsList } from "./AccountReadingsList";

const PROVIDERS = ACCOUNT_PROVIDERS;
const ROLES = ["triage", "prover", "reviewer", "sync", "submit"] as const;
const STATUSES = ["active", "cooldown", "exhausted", "disabled", "needs_reauth"] as const;

function formatTimestamp(iso: string | null | undefined): string {
  return formatLocalTimestamp(iso);
}

function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

function formatUsd(val: number): string {
  if (val >= 1) return `$${val.toFixed(2)}`;
  if (val > 0) return `$${val.toFixed(4)}`;
  return "$0.00";
}

function formatUsageLimit(acct: AccountSummary): string {
  if (isApiKeyAccountSummary(acct)) {
    const daySpent = acct.day_cost_usd ?? 0;
    const weekSpent = acct.week_cost_usd ?? 0;
    const dCap = acct.daily_budget_usd;
    const wCap = acct.weekly_budget_usd;
    if (dCap != null && dCap > 0) {
      return `${formatUsd(daySpent)} / $${dCap.toFixed(2)} (d)`;
    }
    if (wCap != null && wCap > 0) {
      return `${formatUsd(weekSpent)} / $${wCap.toFixed(2)} (w)`;
    }
    if (daySpent > 0 || weekSpent > 0) {
      return `${formatUsd(daySpent)} (d) · ${formatUsd(weekSpent)} (w)`;
    }
    return "$0.00 / ∞";
  }
  const parts: string[] = [];
  if (acct.daily_token_limit != null || (acct.day_tokens ?? 0) > 0) {
    const used = formatCompact(acct.day_tokens ?? 0);
    const lim = acct.daily_token_limit != null ? formatCompact(acct.daily_token_limit) : "∞";
    parts.push(`${used} / ${lim}`);
  } else if (acct.weekly_token_limit != null || (acct.week_tokens ?? 0) > 0) {
    const used = formatCompact(acct.week_tokens ?? 0);
    const lim = acct.weekly_token_limit != null ? formatCompact(acct.weekly_token_limit) : "∞";
    parts.push(`${used} / ${lim}`);
  } else if (acct.daily_request_limit != null || (acct.day_requests ?? 0) > 0) {
    const used = String(acct.day_requests ?? 0);
    const lim = acct.daily_request_limit != null ? String(acct.daily_request_limit) : "∞";
    parts.push(`${used} / ${lim}`);
  }
  return parts.length > 0 ? parts.join(" · ") : "-";
}

export function AccountsPage() {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const { searchParams, setQueryParams } = useHashRoute();

  const providerFilter = searchParams.get("provider") || "";
  const roleFilter = searchParams.get("role") || "";
  const statusFilter = searchParams.get("status") || "";
  const inspectName = searchParams.get("inspect") || null;

  const path = useMemo(() => {
    const p = new URLSearchParams();
    if (providerFilter) p.set("provider", providerFilter);
    if (roleFilter) p.set("role", roleFilter);
    if (statusFilter) p.set("status", statusFilter);
    const qs = p.toString();
    return qs ? `accounts?${qs}` : "accounts";
  }, [providerFilter, roleFilter, statusFilter]);

  const { data, error, initialLoading, isRefreshing, reload } = useResource<AccountsListPayload>(path);
  const [lastData, setLastData] = useState<AccountsListPayload | null>(null);
  const [importConfirmOpen, setImportConfirmOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    if (data) setLastData(data);
  }, [data]);

  useEffect(() => {
    const onGlobalRefresh = () => reload();
    window.addEventListener("tlmc:refresh", onGlobalRefresh);
    return () => window.removeEventListener("tlmc:refresh", onGlobalRefresh);
  }, [reload]);

  const displayData = data ?? lastData;
  const showSkeleton = initialLoading && !displayData;
  const busyRefreshing = isRefreshing || (initialLoading && Boolean(displayData));

  const hasFilters = Boolean(providerFilter || roleFilter || statusFilter);

  async function handleImportAmbient() {
    if (importing) return;
    setImporting(true);
    try {
      const res = await api<AccountsImportAmbientPayload>("POST", "accounts/import-ambient", {
        prefix: "ambient",
        overwrite: true,
      });
      setImportConfirmOpen(false);
      if (res.count > 0) {
        pushToast({ title: t("toast.accountsImported", { count: res.count }), tone: "ok" });
      } else {
        pushToast({ title: t("toast.accountsImportedNone"), tone: "info" });
      }
      reload();
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({
        title: t("toast.actionFailed"),
        description: apiErr.detail || apiErr.code,
        tone: "err",
      });
    } finally {
      setImporting(false);
    }
  }

  async function handleRefreshAll() {
    if (refreshingAll) return;
    setRefreshingAll(true);
    try {
      const res = await api<AccountsRefreshAllPayload>("POST", "accounts/refresh-all", {});
      if (res.errors.length > 0) {
        pushToast({
          title: t("toast.accountsRefreshedAllPartial", {
            count: res.accounts.length - res.errors.length,
            errors: res.errors.length,
          }),
          description: res.errors.map((e) => `${e.name}: ${e.error}`).join("; "),
          tone: "warn",
        });
      } else {
        pushToast({
          title: t("toast.accountsRefreshedAll", { count: res.accounts.length }),
          tone: "ok",
        });
      }
      reload();
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({
        title: t("toast.actionFailed"),
        description: apiErr.detail || apiErr.code,
        tone: "err",
      });
    } finally {
      setRefreshingAll(false);
    }
  }

  const columns = useMemo<TableColumn<AccountSummary>[]>(
    () => [
      {
        key: "name",
        header: t("accounts.colName"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (acct) => (
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold text-[var(--fg-primary)]">{acct.name}</span>
            {acct.roles.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {acct.roles.map((r) => (
                  <span
                    key={r}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1 py-0 text-[10px] leading-4 text-[var(--fg-secondary)]"
                  >
                    {r}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        key: "provider",
        header: t("accounts.colProvider"),
        className: "font-mono-tabular text-[12px] text-[var(--fg-secondary)] whitespace-nowrap",
        render: (acct) => (
          <div className="flex flex-col gap-0.5">
            <span>{acct.provider}</span>
            {acct.compatible_agents && acct.compatible_agents.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {acct.compatible_agents.map((cli) => (
                  <span
                    key={cli}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1 py-0 text-[10px] leading-4 text-[var(--fg-muted)]"
                  >
                    {cli}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        key: "subject",
        header: t("accounts.colSubject"),
        className: "font-mono-tabular text-[12px] text-[var(--fg-secondary)] max-w-[180px] truncate",
        render: (acct) => <span title={acct.subject ?? undefined}>{acct.subject || "-"}</span>,
      },
      {
        key: "status",
        header: t("accounts.colStatus"),
        render: (acct) => <StatusBadge value={acct.status} />,
      },
      {
        key: "priority",
        header: t("accounts.colPriority"),
        align: "right",
        className: "font-mono-tabular whitespace-nowrap",
        render: (acct) => <span>{acct.priority}</span>,
      },
      {
        key: "leases",
        header: t("accounts.colLeases"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (acct) => (
          <span>
            {acct.active_leases} / {acct.max_concurrent}
          </span>
        ),
      },
      {
        key: "usageLimit",
        header: t("accounts.colUsageLimit"),
        className: "font-mono-tabular text-[12px] whitespace-nowrap",
        render: (acct) => <span>{formatUsageLimit(acct)}</span>,
      },
      {
        key: "quotaWindows",
        header: t("accounts.colQuotaWindows"),
        render: (acct) =>
          isApiKeyAccountSummary(acct) ? (
            <span className="font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
              {t("accounts.apiBillingMetered")}
            </span>
          ) : (
            <AccountReadingsList readings={acct.readings} compact />
          ),
      },
      {
        key: "tokenExpiry",
        header: t("accounts.colTokenExpiry"),
        className: "font-mono-tabular text-[12px] text-[var(--fg-secondary)] whitespace-nowrap",
        render: (acct) => <span>{formatTimestamp(acct.token_expires_at)}</span>,
      },
      {
        key: "cooldown",
        header: t("accounts.colCooldown"),
        className: "font-mono-tabular text-[12px] text-[var(--fg-secondary)] whitespace-nowrap",
        render: (acct) => <span>{formatTimestamp(acct.cooldown_until)}</span>,
      },
      {
        key: "actions",
        header: t("accounts.colActions"),
        align: "right",
        render: (acct) => (
          <Button variant="secondary" size="sm" onClick={() => setQueryParams({ inspect: acct.name })}>
            {t("common.details")}
          </Button>
        ),
      },
    ],
    [t, setQueryParams]
  );

  const selectClass =
    "h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] leading-[18px] font-mono-tabular text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]";

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">{t("accounts.title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            {t("accounts.addAccount")}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setImportConfirmOpen(true)} disabled={importing}>
            <Download className="h-3.5 w-3.5" />
            {importing ? t("accounts.importing") : t("accounts.importAmbient")}
          </Button>
          {displayData?.mode === "managed" && displayData.accounts.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={handleRefreshAll} disabled={refreshingAll}>
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingAll ? "animate-spin" : ""}`} />
              {refreshingAll ? t("accounts.refreshingAll") : t("accounts.refreshAll")}
            </Button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={reload} disabled={busyRefreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${busyRefreshing ? "animate-spin" : ""}`} />
            {t("telemetry.refresh")}
          </Button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t("accounts.filterProvider")}
          value={providerFilter}
          onChange={(e) => setQueryParams({ provider: e.target.value || null })}
          className={selectClass}
        >
          <option value="">
            {t("accounts.filterProvider")}: {t("common.all")}
          </option>
          {PROVIDERS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          aria-label={t("accounts.filterRole")}
          value={roleFilter}
          onChange={(e) => setQueryParams({ role: e.target.value || null })}
          className={selectClass}
        >
          <option value="">
            {t("accounts.filterRole")}: {t("common.all")}
          </option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select
          aria-label={t("accounts.filterStatus")}
          value={statusFilter}
          onChange={(e) => setQueryParams({ status: e.target.value || null })}
          className={selectClass}
        >
          <option value="">
            {t("accounts.filterStatus")}: {t("common.all")}
          </option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setQueryParams({ provider: null, role: null, status: null })}
          >
            {t("common.resetFilters")}
          </Button>
        ) : null}
      </div>

      {error && !displayData ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
        >
          <span>{error.detail || error.code}</span>
          <Button variant="secondary" size="sm" onClick={reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : null}

      {showSkeleton ? (
        <Card className="p-4 flex flex-col gap-2.5">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      ) : displayData?.mode === "single_account" ? (
        <Card>
          <CardHeader
            title={
              <span className="inline-flex items-center gap-2">
                <Info className="h-4 w-4 text-[var(--accent-info)]" />
                <span>{t("accounts.singleModeTitle")}</span>
              </span>
            }
          />
          <CardBody className="flex flex-col gap-3">
            <p className="m-0 text-[13px] text-[var(--fg-secondary)]">{t("accounts.singleModeNotice")}</p>
            <p className="m-0 text-[12px] text-[var(--fg-muted)]">{t("accounts.singleModeHint")}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="primary" size="sm" onClick={() => setImportConfirmOpen(true)} disabled={importing}>
                <Download className="h-3.5 w-3.5" />
                {importing ? t("accounts.importing") : t("accounts.importAmbient")}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                {t("accounts.addAccount")}
              </Button>
            </div>
          </CardBody>
        </Card>
      ) : displayData ? (
        <Card className="overflow-hidden">
          <ResponsiveTable
            rows={displayData.accounts}
            rowKey={(acct) => acct.id || acct.name}
            columns={columns}
            emptyMessage={t("accounts.empty")}
            renderMobileCard={(acct) => (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tabular text-[13px] font-semibold text-[var(--fg-primary)] truncate">
                      {acct.name}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
                      {acct.provider}
                    </span>
                  </div>
                  <StatusBadge value={acct.status} />
                </div>

                {acct.subject ? (
                  <div className="font-mono-tabular text-[12px] text-[var(--fg-secondary)] truncate">
                    {acct.subject}
                  </div>
                ) : null}

                {acct.roles.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {acct.roles.map((r) => (
                      <span
                        key={r}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--fg-secondary)]"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="grid grid-cols-2 gap-2 text-[12px] font-mono-tabular">
                  <div>
                    <div className="text-[11px] text-[var(--fg-muted)]">{t("accounts.colPriority")}</div>
                    <div>{acct.priority}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--fg-muted)]">{t("accounts.colLeases")}</div>
                    <div>
                      {acct.active_leases} / {acct.max_concurrent}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--fg-muted)]">{t("accounts.colUsageLimit")}</div>
                    <div>{formatUsageLimit(acct)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--fg-muted)]">{t("accounts.colTokenExpiry")}</div>
                    <div>{formatTimestamp(acct.token_expires_at)}</div>
                  </div>
                </div>

                {acct.readings && acct.readings.length > 0 ? (
                  <AccountReadingsList readings={acct.readings} compact />
                ) : null}

                {acct.cooldown_until ? (
                  <div className="text-[12px] font-mono-tabular text-[var(--status-warn-fg)]">
                    {t("accounts.colCooldown")}: {formatTimestamp(acct.cooldown_until)}
                  </div>
                ) : null}

                <div className="flex justify-end pt-1">
                  <Button variant="secondary" size="sm" onClick={() => setQueryParams({ inspect: acct.name })}>
                    {t("common.details")}
                  </Button>
                </div>
              </div>
            )}
          />
        </Card>
      ) : null}

      <AccountDetailSheet
        accountName={inspectName}
        onClose={() => setQueryParams({ inspect: null })}
        onMutated={reload}
      />

      <ConfirmDialog
        open={importConfirmOpen}
        onOpenChange={setImportConfirmOpen}
        title={t("accounts.importConfirmTitle")}
        description={t("accounts.importConfirmDesc")}
        busy={importing}
        onConfirm={handleImportAmbient}
      />

      <AccountOnboardDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSaved={reload}
      />
    </section>
  );
}
