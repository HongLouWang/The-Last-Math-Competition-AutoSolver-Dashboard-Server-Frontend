import * as Dialog from "@radix-ui/react-dialog";
import { Pencil, Plus, RefreshCw, Save, Sparkles, Trash2, X } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Switch } from "../../components/ui/Switch";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import {
  METERED_WIRE_PROTOCOLS,
  type MeteredProviderPreset,
  type ProviderDiscoverModelsPayload,
  type ProviderItem,
  type ProviderModelItem,
  type RoutingCapabilitiesPayload,
  type WireProtocol,
} from "../../types";

export function parseNullableRateInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export function formatNullableRateInput(val: number | null | undefined): string {
  if (val === null || val === undefined) return "";
  return String(val);
}

interface ModelRowDraft {
  model_id: string;
  display_name: string;
  input: string;
  output: string;
  cache_hit: string;
  cache_miss: string;
  cache_write_30m: string;
  cache_write_12h: string;
  isNew?: boolean;
}

function modelToDraft(m: ProviderModelItem): ModelRowDraft {
  return {
    model_id: m.model_id,
    display_name: m.display_name ?? "",
    input: formatNullableRateInput(m.input_per_1m_usd),
    output: formatNullableRateInput(m.output_per_1m_usd),
    cache_hit: formatNullableRateInput(m.cache_hit_per_1m_usd),
    cache_miss: formatNullableRateInput(m.cache_miss_per_1m_usd),
    cache_write_30m: formatNullableRateInput(m.cache_write_30m_per_1m_usd),
    cache_write_12h: formatNullableRateInput(m.cache_write_12h_per_1m_usd),
  };
}

function emptyModelDraft(): ModelRowDraft {
  return {
    model_id: "",
    display_name: "",
    input: "",
    output: "",
    cache_hit: "",
    cache_miss: "",
    cache_write_30m: "",
    cache_write_12h: "",
    isNew: true,
  };
}

export interface ProvidersModelsTabProps {
  providers: ProviderItem[];
  capabilities: RoutingCapabilitiesPayload | null;
  onMutated: () => void;
}

export function ProvidersModelsTab({ providers, capabilities, onMutated }: ProvidersModelsTabProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const presets: MeteredProviderPreset[] = capabilities?.metered_presets ?? [];
  const builtinProviders = useMemo(() => providers.filter((p) => p.is_builtin), [providers]);
  const customProviders = useMemo(() => providers.filter((p) => !p.is_builtin), [providers]);

  // Provider create/edit modal state
  const [providerDialogOpen, setProviderDialogOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<ProviderItem | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [provId, setProvId] = useState("");
  const [provName, setProvName] = useState("");
  const [provProtocol, setProvProtocol] = useState<WireProtocol>("openai_chat");
  const [provBaseUrl, setProvBaseUrl] = useState("");
  const [provHeadersJson, setProvHeadersJson] = useState("{}");
  const [provEnabled, setProvEnabled] = useState(true);
  const [presetModels, setPresetModels] = useState<MeteredProviderPreset["models"]>([]);
  const [savingProvider, setSavingProvider] = useState(false);

  // Delete provider confirm
  const [deletingProvider, setDeletingProvider] = useState<ProviderItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Discover models busy per provider
  const [discoveringId, setDiscoveringId] = useState<string | null>(null);

  // Inline model editing: key = `${providerId}::${modelId}` or `${providerId}::__new__`
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [rowDraft, setRowDraft] = useState<ModelRowDraft | null>(null);
  const [savingModelKey, setSavingModelKey] = useState<string | null>(null);

  function notifyError(err: unknown) {
    const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
    pushToast({
      title: t("toast.actionFailed"),
      description: apiErr.detail || apiErr.code,
      tone: "err",
    });
  }

  function openCreateProvider() {
    setEditingProvider(null);
    setSelectedPresetId("");
    setProvId("");
    setProvName("");
    setProvProtocol("openai_chat");
    setProvBaseUrl("");
    setProvHeadersJson("{}");
    setProvEnabled(true);
    setPresetModels([]);
    setProviderDialogOpen(true);
  }

  function openEditProvider(p: ProviderItem) {
    setEditingProvider(p);
    setSelectedPresetId("");
    setProvId(p.id);
    setProvName(p.display_name);
    setProvProtocol((p.protocol as WireProtocol) || "openai_chat");
    setProvBaseUrl(p.base_url ?? "");
    setProvHeadersJson(JSON.stringify(p.custom_headers ?? {}, null, 2));
    setProvEnabled(p.enabled);
    setPresetModels([]);
    setProviderDialogOpen(true);
  }

  function applyPreset(presetId: string) {
    setSelectedPresetId(presetId);
    const preset = presets.find((p) => p.preset_id === presetId || p.id === presetId);
    if (!preset) {
      setPresetModels([]);
      return;
    }
    setProvId(preset.id);
    setProvName(preset.display_name);
    setProvProtocol(preset.protocol);
    setProvBaseUrl(preset.base_url);
    setProvHeadersJson(JSON.stringify(preset.custom_headers ?? {}, null, 2));
    setPresetModels(preset.models ?? []);
  }

  async function handleSaveProvider(e: FormEvent) {
    e.preventDefault();
    if (savingProvider) return;
    let parsedHeaders: Record<string, string> = {};
    try {
      const raw = provHeadersJson.trim() ? JSON.parse(provHeadersJson) : {};
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        parsedHeaders = Object.fromEntries(
          Object.entries(raw as Record<string, unknown>).map(([k, v]) => [k, String(v)])
        );
      }
    } catch (err) {
      notifyError(err);
      return;
    }

    setSavingProvider(true);
    try {
      if (editingProvider) {
        await api("PUT", `providers/${encodeURIComponent(editingProvider.id)}`, {
          display_name: provName.trim(),
          protocol: provProtocol,
          base_url: provBaseUrl.trim(),
          custom_headers: parsedHeaders,
          enabled: provEnabled,
        });
        pushToast({ title: t("routing.providerSaved", { id: editingProvider.id }), tone: "ok" });
      } else {
        const cleanId = provId.trim();
        await api("POST", "providers", {
          id: cleanId,
          display_name: provName.trim(),
          protocol: provProtocol,
          base_url: provBaseUrl.trim(),
          custom_headers: parsedHeaders,
          enabled: provEnabled,
          models: presetModels.map((m) => ({
            model_id: m.model_id,
            display_name: m.display_name ?? null,
            input_per_1m_usd: m.input_per_1m_usd ?? null,
            output_per_1m_usd: m.output_per_1m_usd ?? null,
            cache_hit_per_1m_usd: m.cache_hit_per_1m_usd ?? null,
            cache_miss_per_1m_usd: m.cache_miss_per_1m_usd ?? null,
            cache_write_30m_per_1m_usd: m.cache_write_30m_per_1m_usd ?? null,
            cache_write_12h_per_1m_usd: m.cache_write_12h_per_1m_usd ?? null,
            source: "preset",
          })),
        });
        pushToast({ title: t("routing.providerSaved", { id: cleanId }), tone: "ok" });
      }
      setProviderDialogOpen(false);
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingProvider(false);
    }
  }

  async function handleConfirmDeleteProvider() {
    if (!deletingProvider || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await api("DELETE", `providers/${encodeURIComponent(deletingProvider.id)}`);
      pushToast({ title: t("routing.providerDeleted", { id: deletingProvider.id }), tone: "ok" });
      setDeletingProvider(null);
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleDiscoverModels(provider: ProviderItem) {
    if (discoveringId) return;
    setDiscoveringId(provider.id);
    try {
      const res = await api<ProviderDiscoverModelsPayload>(
        "POST",
        `providers/${encodeURIComponent(provider.id)}/discover-models`,
        { save: true }
      );
      pushToast({
        title: t("routing.discoverSuccess", { total: res.discovered.length, added: res.added_count }),
        tone: "ok",
      });
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setDiscoveringId(null);
    }
  }

  function startEditModel(providerId: string, model: ProviderModelItem) {
    setEditingRowKey(`${providerId}::${model.model_id}`);
    setRowDraft(modelToDraft(model));
  }

  function startAddModel(providerId: string) {
    setEditingRowKey(`${providerId}::__new__`);
    setRowDraft(emptyModelDraft());
  }

  function cancelEditModel() {
    setEditingRowKey(null);
    setRowDraft(null);
  }

  async function handleSaveModel(providerId: string) {
    if (!rowDraft || savingModelKey) return;
    const modelId = rowDraft.model_id.trim();
    if (!modelId) return;
    const key = `${providerId}::${rowDraft.isNew ? "__new__" : modelId}`;
    setSavingModelKey(key);
    try {
      const payload: Record<string, unknown> = {
        provider_id: providerId,
        model_id: modelId,
        input_per_1m_usd: parseNullableRateInput(rowDraft.input),
        output_per_1m_usd: parseNullableRateInput(rowDraft.output),
        cache_hit_per_1m_usd: parseNullableRateInput(rowDraft.cache_hit),
        cache_miss_per_1m_usd: parseNullableRateInput(rowDraft.cache_miss),
        cache_write_30m_per_1m_usd: parseNullableRateInput(rowDraft.cache_write_30m),
        cache_write_12h_per_1m_usd: parseNullableRateInput(rowDraft.cache_write_12h),
      };
      if (rowDraft.display_name.trim()) {
        payload.display_name = rowDraft.display_name.trim();
      }
      await api("PUT", `providers/${encodeURIComponent(providerId)}/models`, payload);
      pushToast({ title: t("routing.modelSaved", { model: modelId }), tone: "ok" });
      setEditingRowKey(null);
      setRowDraft(null);
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingModelKey(null);
    }
  }

  async function handleDeleteModel(providerId: string, modelId: string) {
    const key = `${providerId}::${modelId}`;
    setSavingModelKey(key);
    try {
      await api(
        "DELETE",
        `providers/${encodeURIComponent(providerId)}/models?model_id=${encodeURIComponent(modelId)}`
      );
      pushToast({ title: t("routing.modelDeleted", { model: modelId }), tone: "ok" });
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingModelKey(null);
    }
  }

  function renderRateDisplay(val: number | null | undefined) {
    if (val === null || val === undefined) {
      return (
        <span className="inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-muted)]">
          {t("routing.priceFallbackBadge")}
        </span>
      );
    }
    if (val === 0) {
      return (
        <span className="inline-flex items-center rounded border border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--status-ok-fg)]">
          {t("routing.priceFreeBadge")}
        </span>
      );
    }
    return <span className="font-mono-tabular text-[12px] text-[var(--fg-primary)]">${val.toFixed(4).replace(/0+$/, "").replace(/\.$/, ".00")}</span>;
  }

  const inputClass =
    "h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]";

  function renderModelRowEditor(providerId: string, draft: ModelRowDraft) {
    const isBusy = savingModelKey !== null;
    const isMetered = providers.find((p) => p.id === providerId)?.kind === "metered_api";
    const rowKey = `${providerId}::${draft.isNew ? "__new__" : draft.model_id}`;
    return (
      <tr key={rowKey} className="bg-[var(--bg-elevated)]/40">
        <td className="px-3 py-2 align-top">
          <div className="flex flex-col gap-1.5 min-w-[160px]">
            <input
              type="text"
              aria-label={t("routing.modelId")}
              placeholder={t("routing.modelIdPlaceholder")}
              disabled={!draft.isNew || isBusy}
              value={draft.model_id}
              onChange={(e) => setRowDraft({ ...draft, model_id: e.target.value })}
              className={inputClass}
            />
            <input
              type="text"
              aria-label={t("routing.modelDisplayName")}
              placeholder={t("routing.modelDisplayName")}
              disabled={isBusy}
              value={draft.display_name}
              onChange={(e) => setRowDraft({ ...draft, display_name: e.target.value })}
              className={inputClass}
            />
          </div>
        </td>
        {isMetered ? (
          <>
            {(
              [
                ["input", "routing.priceInput"],
                ["output", "routing.priceOutput"],
                ["cache_hit", "routing.priceCacheHit"],
                ["cache_miss", "routing.priceCacheMiss"],
                ["cache_write_30m", "routing.priceCacheWrite30m"],
                ["cache_write_12h", "routing.priceCacheWrite12h"],
              ] as const
            ).map(([field, labelKey]) => (
              <td key={field} className="px-2 py-2 align-top">
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label={t(labelKey)}
                  placeholder={t("routing.priceFallbackBadge")}
                  disabled={isBusy}
                  value={draft[field]}
                  onChange={(e) => setRowDraft({ ...draft, [field]: e.target.value })}
                  className="h-8 w-24 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)]"
                />
              </td>
            ))}
          </>
        ) : null}
        <td className="px-3 py-2 align-top text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1.5">
            <Button
              variant="primary"
              size="sm"
              disabled={isBusy || !draft.model_id.trim()}
              onClick={() => handleSaveModel(providerId)}
            >
              <Save className="h-3.5 w-3.5" />
              {t("common.save")}
            </Button>
            <Button variant="ghost" size="sm" disabled={isBusy} onClick={cancelEditModel}>
              {t("common.cancel")}
            </Button>
          </div>
        </td>
      </tr>
    );
  }

  function renderProviderCard(p: ProviderItem) {
    const isMetered = p.kind === "metered_api";
    const addingHere = editingRowKey === `${p.id}::__new__`;
    return (
      <Card key={p.id} className="overflow-hidden">
        <CardHeader
          title={
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-semibold text-[var(--fg-primary)]">{p.display_name}</span>
              <code className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]">
                {p.id}
              </code>
              <span
                className={[
                  "rounded border px-1.5 py-0.5 text-[10px] font-medium",
                  p.is_builtin
                    ? "border-[var(--accent-info)]/35 bg-[var(--status-info-bg)] text-[var(--status-info-fg)]"
                    : "border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]",
                ].join(" ")}
              >
                {p.is_builtin ? t("routing.providerBuiltinBadge") : t("routing.providerMeteredBadge")}
              </span>
            </div>
          }
          subtitle={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-[var(--fg-muted)]">
              <span>{p.protocol}</span>
              {p.base_url ? <span className="truncate max-w-md">{p.base_url}</span> : null}
              <span>{t("routing.providerAccountsCount", { count: p.accounts_count })}</span>
              <span>{t("routing.providerProfilesCount", { count: p.profiles_count })}</span>
            </span>
          }
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              {isMetered ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={discoveringId !== null}
                  onClick={() => handleDiscoverModels(p)}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${discoveringId === p.id ? "animate-spin" : ""}`} />
                  {discoveringId === p.id ? t("routing.discoveringModels") : t("routing.discoverModels")}
                </Button>
              ) : null}
              <Button variant="secondary" size="sm" onClick={() => startAddModel(p.id)}>
                <Plus className="h-3.5 w-3.5" />
                {t("routing.addModel")}
              </Button>
              {!p.is_builtin ? (
                <>
                  <Button variant="ghost" size="sm" onClick={() => openEditProvider(p)} aria-label={t("routing.editProvider")}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeletingProvider(p)}
                    aria-label={t("routing.deleteProvider")}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--status-err-fg)]" />
                  </Button>
                </>
              ) : null}
            </div>
          }
        />
        <CardBody className="p-0">
          {isMetered ? (
            <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 px-4 py-1.5 text-[11px] text-[var(--fg-muted)]">
              {t("routing.pricingUnitHint")}
            </div>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                  <th className="px-3 py-2 font-semibold">{t("routing.modelId")}</th>
                  {isMetered ? (
                    <>
                      <th className="px-2 py-2 font-semibold">{t("routing.priceInput")}</th>
                      <th className="px-2 py-2 font-semibold">{t("routing.priceOutput")}</th>
                      <th className="px-2 py-2 font-semibold">{t("routing.priceCacheHit")}</th>
                      <th className="px-2 py-2 font-semibold">{t("routing.priceCacheMiss")}</th>
                      <th className="px-2 py-2 font-semibold">{t("routing.priceCacheWrite30m")}</th>
                      <th className="px-2 py-2 font-semibold">{t("routing.priceCacheWrite12h")}</th>
                    </>
                  ) : null}
                  <th className="px-3 py-2 text-right font-semibold">{t("accounts.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {p.models.length === 0 && !addingHere ? (
                  <tr>
                    <td colSpan={isMetered ? 8 : 2} className="px-4 py-3 text-[12px] text-[var(--fg-muted)]">
                      {t("routing.noModels")}
                    </td>
                  </tr>
                ) : null}
                {p.models.map((m) => {
                  const rowKey = `${p.id}::${m.model_id}`;
                  if (editingRowKey === rowKey && rowDraft) {
                    return renderModelRowEditor(p.id, rowDraft);
                  }
                  return (
                    <tr key={m.model_id} className="hover:bg-[var(--bg-elevated)]/30">
                      <td className="px-3 py-2">
                        <div className="font-mono-tabular font-medium text-[var(--fg-primary)]">{m.model_id}</div>
                        {m.display_name && m.display_name !== m.model_id ? (
                          <div className="text-[11px] text-[var(--fg-muted)]">{m.display_name}</div>
                        ) : null}
                      </td>
                      {isMetered ? (
                        <>
                          <td className="px-2 py-2">{renderRateDisplay(m.input_per_1m_usd)}</td>
                          <td className="px-2 py-2">{renderRateDisplay(m.output_per_1m_usd)}</td>
                          <td className="px-2 py-2">{renderRateDisplay(m.cache_hit_per_1m_usd)}</td>
                          <td className="px-2 py-2">{renderRateDisplay(m.cache_miss_per_1m_usd)}</td>
                          <td className="px-2 py-2">{renderRateDisplay(m.cache_write_30m_per_1m_usd)}</td>
                          <td className="px-2 py-2">{renderRateDisplay(m.cache_write_12h_per_1m_usd)}</td>
                        </>
                      ) : null}
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`${t("accounts.edit")} ${m.model_id}`}
                            onClick={() => startEditModel(p.id, m)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={savingModelKey === rowKey}
                            aria-label={`${t("accounts.remove")} ${m.model_id}`}
                            onClick={() => handleDeleteModel(p.id, m.model_id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[var(--status-err-fg)]" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {addingHere && rowDraft ? renderModelRowEditor(p.id, rowDraft) : null}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Custom Metered API Providers */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-[15px] font-semibold text-[var(--fg-primary)]">
            {t("routing.customProvidersTitle")}
          </h2>
          <Button variant="primary" size="sm" onClick={openCreateProvider}>
            <Plus className="h-3.5 w-3.5" />
            {t("routing.addApiProvider")}
          </Button>
        </div>

        {customProviders.length === 0 ? (
          <Card className="p-5 text-[13px] text-[var(--fg-secondary)]">
            {t("routing.noCustomProviders")}
          </Card>
        ) : (
          <div className="flex flex-col gap-3">{customProviders.map(renderProviderCard)}</div>
        )}
      </section>

      {/* Built-in Subscription Providers */}
      <section className="flex flex-col gap-3">
        <h2 className="m-0 text-[15px] font-semibold text-[var(--fg-primary)]">
          {t("routing.builtinProvidersTitle")}
        </h2>
        <div className="flex flex-col gap-3">{builtinProviders.map(renderProviderCard)}</div>
      </section>

      {/* Create / Edit Provider Dialog */}
      <Dialog.Root open={providerDialogOpen} onOpenChange={setProviderDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--bg-overlay)]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl focus:outline-none max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)]">
                {editingProvider ? t("routing.editProvider") : t("routing.addApiProvider")}
              </Dialog.Title>
              <Dialog.Close
                aria-label={t("common.close")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>

            <form onSubmit={handleSaveProvider} className="mt-4 flex flex-col gap-3.5">
              {!editingProvider && presets.length > 0 ? (
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent-info)]" />
                    {t("routing.providerPreset")}
                  </span>
                  <select
                    aria-label={t("routing.providerPreset")}
                    value={selectedPresetId}
                    onChange={(e) => applyPreset(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">{t("routing.providerPresetCustom")}</option>
                    {presets.map((pr) => (
                      <option key={pr.preset_id} value={pr.preset_id}>
                        {pr.display_name} ({pr.protocol})
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("routing.providerId")}</span>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingProvider) || savingProvider}
                    placeholder={t("routing.providerIdPlaceholder")}
                    value={provId}
                    onChange={(e) => setProvId(e.target.value)}
                    className={inputClass}
                  />
                </label>

                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("routing.providerDisplayName")}</span>
                  <input
                    type="text"
                    required
                    disabled={savingProvider}
                    value={provName}
                    onChange={(e) => setProvName(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("routing.providerProtocol")}</span>
                  <select
                    disabled={savingProvider}
                    value={provProtocol}
                    onChange={(e) => setProvProtocol(e.target.value as WireProtocol)}
                    className={inputClass}
                  >
                    {METERED_WIRE_PROTOCOLS.map((proto) => (
                      <option key={proto} value={proto}>
                        {proto}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("routing.providerBaseUrl")}</span>
                  <input
                    type="text"
                    required
                    disabled={savingProvider}
                    placeholder="https://api.deepseek.com/v1"
                    value={provBaseUrl}
                    onChange={(e) => setProvBaseUrl(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <span>{t("routing.providerHeaders")}</span>
                <textarea
                  rows={2}
                  disabled={savingProvider}
                  value={provHeadersJson}
                  onChange={(e) => setProvHeadersJson(e.target.value)}
                  className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-[12px] font-mono-tabular text-[var(--fg-primary)]"
                />
              </label>

              <div className="flex items-center justify-between">
                <span className="text-[12px] text-[var(--fg-secondary)]">{t("routing.providerEnabled")}</span>
                <Switch checked={provEnabled} disabled={savingProvider} onCheckedChange={setProvEnabled} />
              </div>

              <div className="mt-2 flex items-center justify-end gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => setProviderDialogOpen(false)}>
                  {t("common.cancel")}
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={savingProvider}>
                  {savingProvider ? t("common.saving") : t("common.save")}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Delete Provider Confirm */}
      <ConfirmDialog
        open={deletingProvider !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingProvider(null);
        }}
        title={t("routing.deleteProviderConfirmTitle", { id: deletingProvider?.id ?? "" })}
        description={t("routing.deleteProviderConfirmDesc")}
        destructive
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteProvider}
      />
    </div>
  );
}
