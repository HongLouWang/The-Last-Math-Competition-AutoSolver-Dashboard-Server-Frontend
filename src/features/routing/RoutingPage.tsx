import * as Dialog from "@radix-ui/react-dialog";
import { Download, RefreshCw, Upload, X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { useHashRoute } from "../../app/router";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type {
  AccountsListPayload,
  ProfilesListPayload,
  ProvidersListPayload,
  ReviewIndependence,
  RolesListPayload,
  RoutingCapabilitiesPayload,
} from "../../types";
import { copyTextToClipboard } from "../../utils/clipboard";
import { AccountsTab } from "./AccountsTab";
import { ProfilesTab } from "./ProfilesTab";
import { ProvidersModelsTab } from "./ProvidersModelsTab";
import { RoleRoutingTab } from "./RoleRoutingTab";

export type RoutingTabId = "providers" | "accounts" | "profiles" | "roles";

function parseTab(raw: string | null, fallback: RoutingTabId): RoutingTabId {
  if (raw === "providers" || raw === "accounts" || raw === "profiles" || raw === "roles") {
    return raw;
  }
  return fallback;
}

export function RoutingPage({ defaultTab = "providers" }: { defaultTab?: RoutingTabId }) {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const { searchParams, setQueryParams } = useHashRoute();

  const activeTab = parseTab(searchParams.get("tab"), defaultTab);

  const capsRes = useResource<RoutingCapabilitiesPayload>("routing/capabilities");
  const provsRes = useResource<ProvidersListPayload>("providers");
  const acctsRes = useResource<AccountsListPayload>("accounts");
  const profsRes = useResource<ProfilesListPayload>("profiles");
  const rolesRes = useResource<RolesListPayload>("roles");
  const cfgRes = useResource<Record<string, unknown>>("config");

  const [exporting, setExporting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importOverwrite, setImportOverwrite] = useState(false);
  const [importing, setImporting] = useState(false);

  function reloadAll() {
    capsRes.reload();
    provsRes.reload();
    acctsRes.reload();
    profsRes.reload();
    rolesRes.reload();
    cfgRes.reload();
  }

  useEffect(() => {
    const onGlobalRefresh = () => reloadAll();
    window.addEventListener("tlmc:refresh", onGlobalRefresh);
    return () => window.removeEventListener("tlmc:refresh", onGlobalRefresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function notifyError(err: unknown) {
    const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
    pushToast({
      title: t("toast.actionFailed"),
      description: apiErr.detail || apiErr.code,
      tone: "err",
    });
  }

  async function handleExportTopology() {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await api<{ bundle: Record<string, unknown> }>("POST", "routing/export", {});
      const pretty = JSON.stringify(res.bundle, null, 2);
      await copyTextToClipboard(pretty).catch(() => {});
      if (typeof URL.createObjectURL === "function") {
        const blob = new Blob([pretty], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "tlmc-routing-topology.json";
        a.click();
        URL.revokeObjectURL(url);
      }
      pushToast({ title: t("routing.exportSuccess"), tone: "ok" });
    } catch (err) {
      notifyError(err);
    } finally {
      setExporting(false);
    }
  }

  async function handleImportTopology(e: FormEvent) {
    e.preventDefault();
    if (importing || !importText.trim()) return;
    let parsed: Record<string, unknown>;
    try {
      const raw = JSON.parse(importText);
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("Bundle must be a JSON object");
      }
      parsed = raw as Record<string, unknown>;
    } catch (err) {
      notifyError(err);
      return;
    }

    setImporting(true);
    try {
      await api("POST", "routing/import", { bundle: parsed, overwrite: importOverwrite });
      pushToast({ title: t("routing.importSuccess"), tone: "ok" });
      setImportOpen(false);
      setImportText("");
      reloadAll();
    } catch (err) {
      notifyError(err);
    } finally {
      setImporting(false);
    }
  }

  const reviewCfg = (cfgRes.data?.review as Record<string, unknown> | undefined) ?? {};
  const reviewIndependence: ReviewIndependence =
    reviewCfg.independence === "distinct_model" || reviewCfg.independence === "none"
      ? reviewCfg.independence
      : "distinct_provider";

  const isLoading = provsRes.initialLoading && !provsRes.data;
  const anyRefreshing =
    provsRes.isRefreshing || acctsRes.isRefreshing || profsRes.isRefreshing || rolesRes.isRefreshing;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">
            {t("routing.title")}
          </h1>
          <p className="m-0 mt-1 text-[13px] text-[var(--fg-secondary)]">{t("routing.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" disabled={exporting} onClick={handleExportTopology}>
            <Download className="h-3.5 w-3.5" />
            {t("routing.exportTopology")}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
            <Upload className="h-3.5 w-3.5" />
            {t("routing.importTopology")}
          </Button>
          <Button variant="secondary" size="sm" disabled={anyRefreshing} onClick={reloadAll}>
            <RefreshCw className={`h-3.5 w-3.5 ${anyRefreshing ? "animate-spin" : ""}`} />
            {t("telemetry.refresh")}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-10 w-96" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(next) => setQueryParams({ tab: next === "providers" ? null : next }, true)}
          className="flex flex-col gap-4"
        >
          <TabsList className="overflow-x-auto">
            <TabsTrigger value="providers">
              {t("routing.tabProviders")} ({provsRes.data?.items?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="accounts">
              {t("routing.tabAccounts")} ({acctsRes.data?.accounts?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="profiles">
              {t("routing.tabProfiles")} ({profsRes.data?.items?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="roles">
              {t("routing.tabRoles")} ({rolesRes.data?.items?.length ?? 0})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="providers">
            <ProvidersModelsTab
              providers={provsRes.data?.items ?? []}
              capabilities={capsRes.data}
              onMutated={reloadAll}
            />
          </TabsContent>

          <TabsContent value="accounts">
            <AccountsTab
              accounts={acctsRes.data?.accounts ?? []}
              providers={provsRes.data?.items ?? []}
              onMutated={reloadAll}
            />
          </TabsContent>

          <TabsContent value="profiles">
            <ProfilesTab
              profiles={profsRes.data?.items ?? []}
              providers={provsRes.data?.items ?? []}
              accounts={acctsRes.data?.accounts ?? []}
              capabilities={capsRes.data}
              onMutated={reloadAll}
            />
          </TabsContent>

          <TabsContent value="roles">
            <RoleRoutingTab
              roles={rolesRes.data?.items ?? []}
              profiles={profsRes.data?.items ?? []}
              reviewIndependence={reviewIndependence}
              onMutated={reloadAll}
            />
          </TabsContent>
        </Tabs>
      )}

      {/* Import Redacted Topology Dialog */}
      <Dialog.Root open={importOpen} onOpenChange={setImportOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--bg-overlay)]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl focus:outline-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)]">
                  {t("routing.importTitle")}
                </Dialog.Title>
                <Dialog.Description className="m-0 mt-1 text-[12px] text-[var(--fg-secondary)]">
                  {t("routing.importDesc")}
                </Dialog.Description>
              </div>
              <Dialog.Close
                aria-label={t("common.close")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>

            <form onSubmit={handleImportTopology} className="mt-4 flex flex-col gap-3">
              <textarea
                rows={8}
                required
                disabled={importing}
                placeholder={t("routing.importPlaceholder")}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-[12px] font-mono-tabular text-[var(--fg-primary)]"
              />
              <label className="inline-flex items-center gap-2 text-[12px] text-[var(--fg-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={importOverwrite}
                  disabled={importing}
                  onChange={(e) => setImportOverwrite(e.target.checked)}
                />
                <span>{t("routing.importOverwrite")}</span>
              </label>
              <div className="flex items-center justify-end gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => setImportOpen(false)}>
                  {t("common.cancel")}
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={importing || !importText.trim()}>
                  {importing ? t("common.saving") : t("routing.importAction")}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
