import { Download, Plus, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type {
  AccountSummary,
  AccountsImportAmbientPayload,
  AccountsRefreshAllPayload,
  ProviderItem,
} from "../../types";
import { AccountDetailSheet } from "../accounts/AccountDetailSheet";
import { AccountReadingsList } from "../accounts/AccountReadingsList";
import { AccountFormDialog } from "./AccountFormDialog";

export interface AccountsTabProps {
  accounts: AccountSummary[];
  providers: ProviderItem[];
  onMutated: () => void;
}

const STATUSES = ["", "active", "cooldown", "needs_reauth", "disabled"] as const;

export function AccountsTab({ accounts, providers, onMutated }: AccountsTabProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const [filterProvider, setFilterProvider] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [selectedAccountName, setSelectedAccountName] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [refreshingAll, setRefreshingAll] = useState(false);

  const filtered = useMemo(() => {
    return accounts.filter((a) => {
      if (filterProvider && a.provider_id !== filterProvider) return false;
      if (filterStatus && a.status !== filterStatus) return false;
      return true;
    });
  }, [accounts, filterProvider, filterStatus]);

  function notifyError(err: unknown) {
    const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
    pushToast({
      title: t("toast.actionFailed"),
      description: apiErr.detail || apiErr.code,
      tone: "err",
    });
  }

  async function handleConfirmImport() {
    if (importing) return;
    setImporting(true);
    try {
      const res = await api<AccountsImportAmbientPayload>("POST", "accounts/import-ambient", {
        overwrite: true,
      });
      if (res.count === 0) {
        pushToast({ title: t("toast.accountsImportedNone"), tone: "info" });
      } else {
        pushToast({ title: t("toast.accountsImported", { count: res.count }), tone: "ok" });
      }
      setImportOpen(false);
      onMutated();
    } catch (err) {
      notifyError(err);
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
            count: res.refreshed_count,
            errors: res.errors.length,
          }),
          tone: "warn",
        });
      } else {
        pushToast({ title: t("toast.accountsRefreshedAll", { count: res.refreshed_count }), tone: "ok" });
      }
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setRefreshingAll(false);
    }
  }

  const columns: TableColumn<AccountSummary>[] = [
    {
      key: "name",
      header: t("accounts.colName"),
      render: (acct) => (
        <button
          type="button"
          onClick={() => setSelectedAccountName(acct.name)}
          className="font-mono-tabular font-medium text-[var(--accent-info)] hover:underline cursor-pointer bg-transparent border-0 p-0 text-left"
        >
          {acct.name}
        </button>
      ),
    },
    {
      key: "provider",
      header: t("accounts.colProvider"),
      render: (acct) => (
        <div className="flex flex-col gap-0.5 font-mono-tabular text-[12px]">
          <span className="text-[var(--fg-primary)]">{acct.provider_id}</span>
          <span className="text-[10px] text-[var(--fg-muted)]">{acct.auth_method}</span>
        </div>
      ),
    },
    {
      key: "compatible_agents",
      header: t("accounts.colCompatibleAgents"),
      render: (acct) => (
        <div className="flex flex-wrap gap-1">
          {(acct.compatible_agents ?? []).map((cli) => (
            <span
              key={cli}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]"
            >
              {cli}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: "status",
      header: t("accounts.colStatus"),
      render: (acct) => <StatusBadge value={acct.status} showRawInZh />,
    },
    {
      key: "leases",
      header: t("accounts.colLeases"),
      render: (acct) => (
        <span className="font-mono-tabular text-[12px]">
          {acct.active_leases} / {acct.max_concurrent}
        </span>
      ),
    },
    {
      key: "billing",
      header: t("accounts.colBilling"),
      render: (acct) =>
        acct.provider_kind === "metered_api" ? (
          <div className="font-mono-tabular text-[12px] text-[var(--fg-primary)]">
            ${(acct.day_cost_usd ?? 0).toFixed(4)}
            {acct.daily_budget_usd != null ? ` / $${acct.daily_budget_usd.toFixed(2)}` : " / ∞"}
          </div>
        ) : (
          <AccountReadingsList readings={acct.readings} compact />
        ),
    },
    {
      key: "actions",
      header: t("accounts.colActions"),
      align: "right",
      render: (acct) => (
        <Button variant="secondary" size="sm" onClick={() => setSelectedAccountName(acct.name)}>
          {t("common.details")}
        </Button>
      ),
    },
  ];

  const selectClass =
    "h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[12px] text-[var(--fg-primary)]";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t("accounts.filterProvider")}
            value={filterProvider}
            onChange={(e) => setFilterProvider(e.target.value)}
            className={selectClass}
          >
            <option value="">{t("accounts.filterProvider")}: {t("common.all")}</option>
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.display_name} ({p.id})
              </option>
            ))}
          </select>

          <select
            aria-label={t("accounts.filterStatus")}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className={selectClass}
          >
            <option value="">{t("accounts.filterStatus")}: {t("common.all")}</option>
            {STATUSES.filter(Boolean).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
            <Download className="h-3.5 w-3.5" />
            {t("accounts.importAmbient")}
          </Button>
          <Button variant="secondary" size="sm" disabled={refreshingAll} onClick={handleRefreshAll}>
            <RefreshCw className={`h-3.5 w-3.5 ${refreshingAll ? "animate-spin" : ""}`} />
            {refreshingAll ? t("accounts.refreshingAll") : t("accounts.refreshAll")}
          </Button>
          <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            {t("accounts.addAccount")}
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <ResponsiveTable
          rows={filtered}
          rowKey={(a) => a.name}
          columns={columns}
          emptyMessage={t("accounts.empty")}
          renderMobileCard={(acct) => (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedAccountName(acct.name)}
                  className="font-mono-tabular font-semibold text-[var(--accent-info)] bg-transparent border-0 p-0"
                >
                  {acct.name}
                </button>
                <StatusBadge value={acct.status} showRawInZh />
              </div>
              <div className="text-[12px] font-mono-tabular text-[var(--fg-secondary)]">
                {acct.provider_id} · {acct.auth_method} · {acct.active_leases}/{acct.max_concurrent}
              </div>
              {acct.provider_kind === "metered_api" ? (
                <div className="font-mono-tabular text-[12px]">
                  ${(acct.day_cost_usd ?? 0).toFixed(4)}
                  {acct.daily_budget_usd != null ? ` / $${acct.daily_budget_usd.toFixed(2)}` : " / ∞"}
                </div>
              ) : (
                <AccountReadingsList readings={acct.readings} compact />
              )}
            </div>
          )}
        />
      </Card>

      <AccountFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        providers={providers}
        mode="create"
        onSaved={onMutated}
      />

      <AccountDetailSheet
        accountName={selectedAccountName}
        providers={providers}
        onClose={() => setSelectedAccountName(null)}
        onMutated={onMutated}
      />

      <ConfirmDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title={t("accounts.importConfirmTitle")}
        description={t("accounts.importConfirmDesc")}
        confirmLabel={importing ? t("accounts.importing") : t("accounts.importAmbient")}
        busy={importing}
        onConfirm={handleConfirmImport}
      />
    </div>
  );
}
