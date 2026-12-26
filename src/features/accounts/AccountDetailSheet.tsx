import { KeyRound, Pencil, PlugZap, RefreshCw, SlidersHorizontal, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Sheet } from "../../components/ui/Sheet";
import { Skeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type { AccountDetailPayload, AccountTestConnectionPayload } from "../../types";
import { formatLocalTimestamp } from "../../utils/time";
import { AccountLimitsDialog, isApiKeyAccountSummary } from "./AccountLimitsDialog";
import { AccountOnboardDialog } from "./AccountOnboardDialog";
import { AccountReadingsList } from "./AccountReadingsList";
import { QuotaSnapshotsChart } from "./QuotaSnapshotsChart";

export interface AccountDetailSheetProps {
  accountName: string | null;
  onClose: () => void;
  onMutated?: () => void;
}

function formatTimestamp(iso: string | null | undefined): string {
  return formatLocalTimestamp(iso);
}

function formatEventVal(val: unknown): string {
  if (val === null) return "null";
  if (val === undefined) return "undefined";
  if (typeof val === "string") return val.length > 60 ? `${val.slice(0, 57)}…` : val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  const s = JSON.stringify(val);
  return s.length > 60 ? `${s.slice(0, 57)}…` : s;
}

export function AccountDetailSheet({ accountName, onClose, onMutated }: AccountDetailSheetProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const path = accountName ? `accounts/${encodeURIComponent(accountName)}` : null;
  const { data, error, initialLoading, reload } = useResource<AccountDetailPayload>(path);

  const [actionBusy, setActionBusy] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [disableReason, setDisableReason] = useState("");
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [editDialogMode, setEditDialogMode] = useState<"edit" | "limits">("limits");
  const [reauthOpen, setReauthOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [forceRemoveOpen, setForceRemoveOpen] = useState(false);
  const [purgeSandbox, setPurgeSandbox] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<AccountTestConnectionPayload | null>(null);

  useEffect(() => {
    setDisableOpen(false);
    setDisableReason("");
    setLimitsOpen(false);
    setReauthOpen(false);
    setRemoveOpen(false);
    setForceRemoveOpen(false);
    setPurgeSandbox(false);
    setActionBusy(false);
    setTestingConn(false);
    setTestResult(null);
  }, [accountName]);

  const acct = data?.account ?? null;

  function notifyError(err: unknown) {
    const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
    pushToast({
      title: t("toast.actionFailed"),
      description: apiErr.detail || apiErr.code,
      tone: "err",
    });
  }

  async function handleEnable() {
    if (!acct || actionBusy) return;
    setActionBusy(true);
    try {
      await api("POST", `accounts/${encodeURIComponent(acct.name)}/enable`, {});
      pushToast({ title: t("toast.accountEnabled", { name: acct.name }), tone: "ok" });
      reload();
      onMutated?.();
    } catch (err) {
      notifyError(err);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmDisable() {
    if (!acct || actionBusy) return;
    setActionBusy(true);
    try {
      const trimmed = disableReason.trim();
      await api("POST", `accounts/${encodeURIComponent(acct.name)}/disable`, trimmed ? { reason: trimmed } : {});
      pushToast({ title: t("toast.accountDisabled", { name: acct.name }), tone: "ok" });
      setDisableOpen(false);
      setDisableReason("");
      reload();
      onMutated?.();
    } catch (err) {
      notifyError(err);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRefresh() {
    if (!acct || actionBusy) return;
    setActionBusy(true);
    try {
      await api("POST", `accounts/${encodeURIComponent(acct.name)}/refresh`, {});
      pushToast({ title: t("toast.accountRefreshed", { name: acct.name }), tone: "ok" });
      reload();
      onMutated?.();
    } catch (err) {
      notifyError(err);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleTestConnection() {
    if (!acct || testingConn || !isApiKeyAccountSummary(acct)) return;
    setTestingConn(true);
    setTestResult(null);
    try {
      const res = await api<AccountTestConnectionPayload>("POST", "accounts/test-connection", {
        name: acct.name,
      });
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

  async function handleRemove(force: boolean) {
    if (!acct || actionBusy) return;
    setActionBusy(true);
    try {
      await api("DELETE", `accounts/${encodeURIComponent(acct.name)}`, {
        force,
        purge_sandbox: purgeSandbox,
      });
      pushToast({ title: t("toast.accountRemoved", { name: acct.name }), tone: "ok" });
      setRemoveOpen(false);
      setForceRemoveOpen(false);
      onClose();
      onMutated?.();
    } catch (err) {
      if (!force && err instanceof ApiError && err.status === 409 && err.code === "pinned_tasks") {
        setRemoveOpen(false);
        setForceRemoveOpen(true);
      } else {
        notifyError(err);
      }
    } finally {
      setActionBusy(false);
    }
  }

  const sheetTitle = t("accounts.detailTitle", { name: acct?.name ?? accountName ?? "" });
  const sheetSubtitle = acct ? (
    <span className="inline-flex flex-wrap items-center gap-2 font-mono-tabular">
      <StatusBadge value={acct.status} showRawInZh />
      <span>{acct.provider}</span>
      {acct.subject ? <span className="text-[var(--fg-muted)]">· {acct.subject}</span> : null}
    </span>
  ) : undefined;

  const metadataEntries = Object.entries(acct?.metadata ?? {});

  return (
    <>
      <Sheet
        open={accountName !== null}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title={sheetTitle}
        subtitle={sheetSubtitle}
      >
        {initialLoading ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : error && !data ? (
          <div
            role="alert"
            className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] p-4 text-[13px] text-[var(--status-err-fg)]"
          >
            <div className="font-semibold">{t("common.errorTitle")}</div>
            <p className="mt-1 mb-3 text-[12px] opacity-90">{error.detail || error.code}</p>
            <Button variant="secondary" size="sm" onClick={reload}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t("common.retry")}
            </Button>
          </div>
        ) : data && acct ? (
          <div className="flex flex-col gap-5">
            {/* Action bar */}
            <div className="flex flex-wrap items-center gap-2">
              {acct.status !== "active" ? (
                <Button variant="primary" size="sm" disabled={actionBusy} onClick={handleEnable}>
                  {t("accounts.enable")}
                </Button>
              ) : null}
              {acct.status !== "disabled" ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={actionBusy}
                  onClick={() => setDisableOpen(true)}
                >
                  {t("accounts.disable")}
                </Button>
              ) : null}
              <Button variant="secondary" size="sm" disabled={actionBusy} onClick={handleRefresh}>
                <RefreshCw className="h-3.5 w-3.5" />
                {t("accounts.forceRefresh")}
              </Button>
              {isApiKeyAccountSummary(acct) ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={actionBusy || testingConn}
                  onClick={handleTestConnection}
                >
                  <PlugZap className="h-3.5 w-3.5" />
                  {testingConn ? t("accounts.testingConnection") : t("accounts.testConnection")}
                </Button>
              ) : null}
              <Button
                variant={acct.status === "needs_reauth" ? "primary" : "secondary"}
                size="sm"
                disabled={actionBusy}
                onClick={() => setReauthOpen(true)}
              >
                <KeyRound className="h-3.5 w-3.5" />
                {t("accounts.reauth")}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={actionBusy}
                onClick={() => {
                  setEditDialogMode("edit");
                  setLimitsOpen(true);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t("accounts.edit")}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={actionBusy}
                onClick={() => {
                  setEditDialogMode("limits");
                  setLimitsOpen(true);
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {t("accounts.editLimits")}
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={actionBusy}
                onClick={() => setRemoveOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("accounts.remove")}
              </Button>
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

            {/* Account summary fields */}
            <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 p-3.5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[12px]">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("accounts.colStatus")}
                  </div>
                  <div className="mt-1">
                    <StatusBadge value={acct.status} showRawInZh />
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("accounts.colProvider")}
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-primary)]">{acct.provider}</div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("accounts.colSubject")}
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-primary)] truncate" title={acct.subject ?? "-"}>
                    {acct.subject || "-"}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("accounts.colPriority")}
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-primary)]">{acct.priority}</div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("accounts.colLeases")}
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-primary)]">
                    {acct.active_leases} / {acct.max_concurrent}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("accounts.pinnedTasks")}
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-primary)]">{data.pinned_tasks}</div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    consecutive_rate_limits
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-primary)]">
                    {acct.consecutive_rate_limits}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("accounts.colCooldown")}
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-primary)]">
                    {formatTimestamp(acct.cooldown_until)}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("accounts.colTokenExpiry")}
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-primary)]">
                    {formatTimestamp(acct.token_expires_at)}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    last_refreshed_at
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-secondary)]">
                    {formatTimestamp(acct.last_refreshed_at)}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    last_quota_at
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-secondary)]">
                    {formatTimestamp(acct.last_quota_at)}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    last_used_at
                  </div>
                  <div className="mt-1 font-mono-tabular text-[var(--fg-secondary)]">
                    {formatTimestamp(acct.last_used_at)}
                  </div>
                </div>
              </div>

              {acct.roles.length > 0 ? (
                <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)] mr-1">
                    {t("accounts.fieldRoles")}:
                  </span>
                  {acct.roles.map((r) => (
                    <span
                      key={r}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-primary)]"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              ) : null}

              {acct.status_reason ? (
                <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] text-[12px]">
                  <span className="font-semibold text-[var(--status-warn-fg)]">status_reason: </span>
                  <span className="font-mono-tabular text-[var(--fg-primary)]">{acct.status_reason}</span>
                </div>
              ) : null}

              {metadataEntries.length > 0 ? (
                <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("accounts.metadata")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {metadataEntries.map(([k, v]) => (
                      <span
                        key={k}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]"
                      >
                        <span className="text-[var(--fg-muted)]">{k}=</span>
                        <span className="text-[var(--fg-primary)]">{formatEventVal(v)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </section>

            {/* Current Quota & Local Usage */}
            <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 p-3.5 flex flex-col gap-3">
              <h3 className="m-0 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
                {t("accounts.currentQuotaTitle")}
              </h3>
              {isApiKeyAccountSummary(acct) ? (
                <div className="grid grid-cols-3 gap-3 text-[12px] font-mono-tabular">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                      {t("accounts.daySpendUsd")}
                    </div>
                    <div className="mt-0.5 text-[var(--fg-primary)]">
                      ${(acct.day_cost_usd ?? 0).toFixed(4)}
                      {acct.daily_budget_usd != null ? ` / $${acct.daily_budget_usd.toFixed(2)}` : " / ∞"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                      {t("accounts.weekSpendUsd")}
                    </div>
                    <div className="mt-0.5 text-[var(--fg-primary)]">
                      ${(acct.week_cost_usd ?? 0).toFixed(4)}
                      {acct.weekly_budget_usd != null ? ` / $${acct.weekly_budget_usd.toFixed(2)}` : " / ∞"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                      {t("accounts.dayRequests")}
                    </div>
                    <div className="mt-0.5 text-[var(--fg-primary)]">
                      {(acct.day_requests ?? 0).toLocaleString()}
                      {acct.daily_request_limit != null ? ` / ${acct.daily_request_limit.toLocaleString()}` : ""}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <AccountReadingsList readings={acct.readings} />
                  <div className="grid grid-cols-3 gap-3 text-[12px] font-mono-tabular pt-1 border-t border-[var(--border-subtle)]">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                        {t("accounts.dayTokens")}
                      </div>
                      <div className="mt-0.5 text-[var(--fg-primary)]">
                        {(acct.day_tokens ?? 0).toLocaleString()}
                        {acct.daily_token_limit != null ? ` / ${acct.daily_token_limit.toLocaleString()}` : ""}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                        {t("accounts.weekTokens")}
                      </div>
                      <div className="mt-0.5 text-[var(--fg-primary)]">
                        {(acct.week_tokens ?? 0).toLocaleString()}
                        {acct.weekly_token_limit != null ? ` / ${acct.weekly_token_limit.toLocaleString()}` : ""}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                        {t("accounts.dayRequests")}
                      </div>
                      <div className="mt-0.5 text-[var(--fg-primary)]">
                        {(acct.day_requests ?? 0).toLocaleString()}
                        {acct.daily_request_limit != null ? ` / ${acct.daily_request_limit.toLocaleString()}` : ""}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* Quota Snapshots Chart */}
            <section>
              <h3 className="m-0 mb-2 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
                {t("accounts.snapshotsChart")}
              </h3>
              <QuotaSnapshotsChart snapshots={data.snapshots} />
            </section>

            {/* Recent Events */}
            <section>
              <h3 className="m-0 mb-2 text-[13px] leading-5 font-semibold text-[var(--fg-primary)]">
                {t("accounts.recentEvents")}
              </h3>
              {data.recent_events.length === 0 ? (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 px-3.5 py-4 text-[12px] text-[var(--fg-secondary)]">
                  {t("accounts.recentEventsEmpty")}
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {data.recent_events.map((ev) => {
                    const payloadEntries = Object.entries(ev.payload ?? {});
                    return (
                      <div key={ev.id} className="px-3 py-2 flex flex-col gap-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)]">#{ev.id}</span>
                            <span className="font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
                              {formatTimestamp(ev.ts)}
                            </span>
                            <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-mono-tabular font-semibold text-[var(--fg-primary)]">
                              {ev.type}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono-tabular text-[11px]">
                            {ev.problem_id ? (
                              <a
                                href={`#/problems/${ev.problem_id}`}
                                onClick={onClose}
                                className="text-[var(--accent-info)] hover:underline no-underline"
                              >
                                {ev.problem_id}
                              </a>
                            ) : null}
                            {ev.task_id ? (
                              <a
                                href={`#/tasks/${ev.task_id}`}
                                onClick={onClose}
                                className="text-[var(--accent-info)] hover:underline no-underline"
                              >
                                {ev.task_id.slice(0, 8)}
                              </a>
                            ) : null}
                          </div>
                        </div>
                        {payloadEntries.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {payloadEntries.map(([k, v]) => (
                              <span
                                key={k}
                                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]"
                              >
                                <span className="text-[var(--fg-muted)]">{k}=</span>
                                <span className="text-[var(--fg-primary)]">{formatEventVal(v)}</span>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : null}
      </Sheet>

      {/* Disable confirmation with optional reason */}
      <ConfirmDialog
        open={disableOpen}
        onOpenChange={setDisableOpen}
        title={t("accounts.disableConfirmTitle", { name: acct?.name ?? "" })}
        busy={actionBusy}
        onConfirm={handleConfirmDisable}
      >
        <label className="flex flex-col gap-1.5 text-[12px] text-[var(--fg-secondary)]">
          <span>{t("accounts.disableReasonLabel")}</span>
          <input
            type="text"
            aria-label={t("accounts.disableReasonLabel")}
            placeholder={t("accounts.disableReasonPlaceholder")}
            value={disableReason}
            disabled={actionBusy}
            onChange={(e) => setDisableReason(e.target.value)}
            className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
          />
        </label>
      </ConfirmDialog>

      {/* Edit account / limits dialog */}
      <AccountLimitsDialog
        account={acct}
        open={limitsOpen}
        mode={editDialogMode}
        onOpenChange={setLimitsOpen}
        onSaved={() => {
          reload();
          onMutated?.();
        }}
      />

      {/* Re-authenticate dialog */}
      <AccountOnboardDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        initialAccount={acct}
        onSaved={() => {
          reload();
          onMutated?.();
        }}
      />

      {/* Initial remove confirmation */}
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title={t("accounts.removeConfirmTitle", { name: acct?.name ?? "" })}
        description={t("accounts.removeConfirmDesc")}
        destructive
        busy={actionBusy}
        onConfirm={() => handleRemove(false)}
      >
        <label className="inline-flex items-center gap-2 text-[12px] text-[var(--fg-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={purgeSandbox}
            disabled={actionBusy}
            onChange={(e) => setPurgeSandbox(e.target.checked)}
            className="accent-[var(--status-err-fg)]"
          />
          <span>{t("accounts.purgeSandbox")}</span>
        </label>
      </ConfirmDialog>

      {/* 409 pinned_tasks force remove confirmation */}
      <ConfirmDialog
        open={forceRemoveOpen}
        onOpenChange={setForceRemoveOpen}
        title={t("accounts.forceRemoveTitle")}
        description={t("accounts.forceRemoveDesc", { count: data?.pinned_tasks ?? 0 })}
        confirmLabel={t("accounts.forceRemove")}
        destructive
        busy={actionBusy}
        onConfirm={() => handleRemove(true)}
      >
        <label className="inline-flex items-center gap-2 text-[12px] text-[var(--fg-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={purgeSandbox}
            disabled={actionBusy}
            onChange={(e) => setPurgeSandbox(e.target.checked)}
            className="accent-[var(--status-err-fg)]"
          />
          <span>{t("accounts.purgeSandbox")}</span>
        </label>
      </ConfirmDialog>
    </>
  );
}
