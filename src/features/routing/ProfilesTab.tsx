import * as Dialog from "@radix-ui/react-dialog";
import { AlertCircle, Lock, Pencil, Plus, Trash2, X } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import {
  AGENT_CLI_IDS,
  NATIVE_THINKING_EFFORTS,
  agyModelHasTierSuffix,
  type AccountSummary,
  type CodingAgentId,
  type ProfileItem,
  type ProviderItem,
  type RoutingCapabilitiesPayload,
} from "../../types";

export interface ProfilesTabProps {
  profiles: ProfileItem[];
  providers: ProviderItem[];
  accounts: AccountSummary[];
  capabilities: RoutingCapabilitiesPayload | null;
  onMutated: () => void;
}

const DEFAULT_PROPRIETARY_LOCKS: Partial<Record<CodingAgentId, string>> = {
  agy: "agy",
  claudecode: "claude_sub",
  codex: "codex_sub",
};

const OPEN_SUB_IDS = new Set(["zai_sub", "minimax_sub"]);

export function ProfilesTab({ profiles, providers, accounts, capabilities, onMutated }: ProfilesTabProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const codingAgents = capabilities?.coding_agents ?? [...AGENT_CLI_IDS];
  const proprietaryLocks = capabilities?.builtin_proprietary_locks ?? DEFAULT_PROPRIETARY_LOCKS;
  const effortMap = capabilities?.native_thinking_efforts ?? NATIVE_THINKING_EFFORTS;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ProfileItem | null>(null);
  const [name, setName] = useState("");
  const [codingAgent, setCodingAgent] = useState<CodingAgentId>("zcode");
  const [providerId, setProviderId] = useState("zai_sub");
  const [modelId, setModelId] = useState("");
  const [thinkingEffort, setThinkingEffort] = useState<string>("");
  const [description, setDescription] = useState("");
  const [allowedAccounts, setAllowedAccounts] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [deletingProfile, setDeletingProfile] = useState<ProfileItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const lockedProvider = proprietaryLocks[codingAgent] ?? null;

  const compatibleProviders = useMemo(() => {
    if (lockedProvider) {
      return providers.filter((p) => p.id === lockedProvider);
    }
    return providers.filter((p) => p.kind === "metered_api" || OPEN_SUB_IDS.has(p.id));
  }, [providers, lockedProvider]);

  const currentProvider = useMemo(
    () => providers.find((p) => p.id === providerId) ?? null,
    [providers, providerId]
  );

  const providerModels = currentProvider?.models ?? [];
  const isUnlistedModel =
    modelId.trim().length > 0 && !providerModels.some((m) => m.model_id === modelId.trim());

  const agyEffortLocked = codingAgent === "agy" && agyModelHasTierSuffix(modelId);
  const allowedEfforts = effortMap[codingAgent] ?? [];

  const providerAccounts = useMemo(
    () => accounts.filter((a) => a.provider_id === providerId),
    [accounts, providerId]
  );

  function notifyError(err: unknown) {
    const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
    pushToast({
      title: t("toast.actionFailed"),
      description: apiErr.detail || apiErr.code,
      tone: "err",
    });
  }

  function openCreate() {
    setEditingProfile(null);
    setName("");
    const defaultAgent: CodingAgentId = "zcode";
    setCodingAgent(defaultAgent);
    const firstProv =
      providers.find((p) => p.kind === "metered_api" || OPEN_SUB_IDS.has(p.id))?.id ?? "zai_sub";
    setProviderId(firstProv);
    setModelId("");
    setThinkingEffort("");
    setDescription("");
    setAllowedAccounts([]);
    setDialogOpen(true);
  }

  function openEdit(prof: ProfileItem) {
    setEditingProfile(prof);
    setName(prof.name);
    setCodingAgent(prof.coding_agent);
    setProviderId(prof.provider_id);
    setModelId(prof.model_id);
    setThinkingEffort(prof.thinking_effort ?? "");
    setDescription(prof.description ?? "");
    setAllowedAccounts([...prof.allowed_accounts]);
    setDialogOpen(true);
  }

  function handleAgentChange(nextAgent: CodingAgentId) {
    setCodingAgent(nextAgent);
    const lock = proprietaryLocks[nextAgent];
    if (lock) {
      setProviderId(lock);
      setAllowedAccounts([]);
    } else if (!providers.some((p) => p.id === providerId && (p.kind === "metered_api" || OPEN_SUB_IDS.has(p.id)))) {
      const firstOpen = providers.find((p) => p.kind === "metered_api" || OPEN_SUB_IDS.has(p.id))?.id ?? "zai_sub";
      setProviderId(firstOpen);
      setAllowedAccounts([]);
    }
    const nextEfforts = effortMap[nextAgent] ?? [];
    if (thinkingEffort && !nextEfforts.includes(thinkingEffort)) {
      setThinkingEffort("");
    }
    if (nextAgent === "agy" && agyModelHasTierSuffix(modelId)) {
      setThinkingEffort("");
    }
  }

  function handleModelChange(nextModel: string) {
    setModelId(nextModel);
    if (codingAgent === "agy" && agyModelHasTierSuffix(nextModel)) {
      setThinkingEffort("");
    }
  }

  function toggleAllowedAccount(acctName: string) {
    setAllowedAccounts((prev) =>
      prev.includes(acctName) ? prev.filter((a) => a !== acctName) : [...prev, acctName]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const cleanName = name.trim();
    const cleanModel = modelId.trim();
    if (!cleanName || !cleanModel) return;

    const effectiveEffort = agyEffortLocked ? null : thinkingEffort.trim() || null;

    setSaving(true);
    try {
      if (editingProfile) {
        const body: Record<string, unknown> = {
          coding_agent: codingAgent,
          provider_id: providerId,
          model_id: cleanModel,
          thinking_effort: effectiveEffort,
          description: description.trim() || null,
          allowed_accounts: allowedAccounts,
        };
        if (cleanName !== editingProfile.name) {
          body.new_name = cleanName;
        }
        await api("PUT", `profiles/${encodeURIComponent(editingProfile.name)}`, body);
      } else {
        await api("POST", "profiles", {
          name: cleanName,
          coding_agent: codingAgent,
          provider_id: providerId,
          model_id: cleanModel,
          thinking_effort: effectiveEffort,
          description: description.trim() || null,
          allowed_accounts: allowedAccounts,
        });
      }
      pushToast({ title: t("routing.profileSaved", { name: cleanName }), tone: "ok" });
      setDialogOpen(false);
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingProfile || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await api("DELETE", `profiles/${encodeURIComponent(deletingProfile.name)}`);
      pushToast({ title: t("routing.profileDeleted", { name: deletingProfile.name }), tone: "ok" });
      setDeletingProfile(null);
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleteBusy(false);
    }
  }

  const inputClass =
    "h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] disabled:opacity-50";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="m-0 text-[15px] font-semibold text-[var(--fg-primary)]">{t("routing.profilesTitle")}</h2>
          <p className="m-0 mt-0.5 text-[12px] text-[var(--fg-secondary)]">{t("routing.profilesDesc")}</p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" />
          {t("routing.addProfile")}
        </Button>
      </div>

      {profiles.length === 0 ? (
        <Card className="p-6 text-[13px] text-[var(--fg-secondary)]">{t("routing.noProfiles")}</Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {profiles.map((prof) => {
            const inUse = prof.referenced_by_roles.length > 0;
            return (
              <Card key={prof.name}>
                <CardHeader
                  title={
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular text-[14px] font-semibold text-[var(--fg-primary)]">
                        {prof.name}
                      </span>
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]">
                        {prof.coding_agent}
                      </span>
                    </div>
                  }
                  subtitle={prof.description || undefined}
                  actions={
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${t("routing.editProfile")} ${prof.name}`}
                        onClick={() => openEdit(prof)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={inUse}
                        title={inUse ? t("routing.profileInUseHint") : t("routing.deleteProfile")}
                        aria-label={`${t("routing.deleteProfile")} ${prof.name}`}
                        onClick={() => setDeletingProfile(prof)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--status-err-fg)]" />
                      </Button>
                    </div>
                  }
                />
                <CardBody className="flex flex-col gap-2 text-[12px]">
                  <div className="grid grid-cols-2 gap-2 font-mono-tabular">
                    <div>
                      <span className="text-[11px] text-[var(--fg-muted)]">{t("routing.profileProvider")}: </span>
                      <span className="text-[var(--fg-primary)]">{prof.provider_id}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--fg-muted)]">{t("routing.profileModel")}: </span>
                      <span className="text-[var(--fg-primary)]">{prof.model_id}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--fg-muted)]">{t("routing.profileThinkingEffort")}: </span>
                      <span className="text-[var(--fg-primary)]">
                        {prof.thinking_effort ?? t("routing.profileEffortDefault")}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--fg-muted)]">{t("routing.profileRestrictAccounts")}: </span>
                      <span className="text-[var(--fg-primary)]">
                        {prof.allowed_accounts.length > 0
                          ? prof.allowed_accounts.join(", ")
                          : t("routing.profileAllAccounts")}
                      </span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[var(--fg-muted)]">{t("routing.profileUsedBy")}:</span>
                    {inUse ? (
                      prof.referenced_by_roles.map((r) => (
                        <span
                          key={r}
                          className="rounded border border-[var(--accent-info)]/35 bg-[var(--status-info-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--status-info-fg)]"
                        >
                          {r}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-[var(--fg-muted)]">{t("routing.profileUnused")}</span>
                    )}
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Profile Dialog */}
      <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--bg-overlay)]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl focus:outline-none max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)]">
                {editingProfile ? t("routing.editProfile") : t("routing.addProfile")}
              </Dialog.Title>
              <Dialog.Close
                aria-label={t("common.close")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
              <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <span>{t("routing.profileName")}</span>
                <input
                  type="text"
                  required
                  disabled={saving}
                  placeholder={t("routing.profileNamePlaceholder")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("routing.profileCodingAgent")}</span>
                  <select
                    aria-label={t("routing.profileCodingAgent")}
                    disabled={saving}
                    value={codingAgent}
                    onChange={(e) => handleAgentChange(e.target.value as CodingAgentId)}
                    className={inputClass}
                  >
                    {codingAgents.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    {t("routing.profileProvider")}
                    {lockedProvider ? <Lock className="h-3 w-3 text-[var(--fg-muted)]" /> : null}
                  </span>
                  <select
                    aria-label={t("routing.profileProvider")}
                    disabled={saving || Boolean(lockedProvider)}
                    value={providerId}
                    onChange={(e) => {
                      setProviderId(e.target.value);
                      setAllowedAccounts([]);
                    }}
                    className={inputClass}
                  >
                    {compatibleProviders.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.display_name} ({p.id})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <span>{t("routing.profileModel")}</span>
                <input
                  type="text"
                  aria-label={t("routing.profileModel")}
                  required
                  list={`profile-models-${providerId}`}
                  disabled={saving}
                  placeholder={t("routing.modelIdPlaceholder")}
                  value={modelId}
                  onChange={(e) => handleModelChange(e.target.value)}
                  className={inputClass}
                />
                <datalist id={`profile-models-${providerId}`}>
                  {providerModels.map((m) => (
                    <option key={m.model_id} value={m.model_id} />
                  ))}
                </datalist>
                {isUnlistedModel ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--status-info-fg)]">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    {t("routing.profileModelAutoRegister")}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <span>{t("routing.profileThinkingEffort")}</span>
                <select
                  aria-label={t("routing.profileThinkingEffort")}
                  disabled={saving || agyEffortLocked}
                  value={agyEffortLocked ? "" : thinkingEffort}
                  onChange={(e) => setThinkingEffort(e.target.value)}
                  className={inputClass}
                >
                  <option value="">{t("routing.profileEffortDefault")}</option>
                  {allowedEfforts.map((eff) => (
                    <option key={eff} value={eff}>
                      {eff}
                    </option>
                  ))}
                </select>
                {agyEffortLocked ? (
                  <span className="text-[11px] text-[var(--status-warn-fg)]">
                    {t("routing.profileAgySuffixLocked")}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <span>{t("routing.profileDescription")}</span>
                <input
                  type="text"
                  disabled={saving}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={inputClass}
                />
              </label>

              <details className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-2.5">
                <summary className="cursor-pointer text-[12px] font-medium text-[var(--fg-secondary)]">
                  {t("routing.profileRestrictAccounts")} ({allowedAccounts.length || t("common.all")})
                </summary>
                <div className="mt-2 flex flex-wrap gap-2">
                  {providerAccounts.length === 0 ? (
                    <span className="text-[11px] text-[var(--fg-muted)]">{t("accounts.empty")}</span>
                  ) : (
                    providerAccounts.map((acct) => (
                      <label
                        key={acct.name}
                        className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[12px] font-mono-tabular cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={allowedAccounts.includes(acct.name)}
                          disabled={saving}
                          onChange={() => toggleAllowedAccount(acct.name)}
                        />
                        <span>{acct.name}</span>
                      </label>
                    ))
                  )}
                </div>
              </details>

              <div className="mt-2 flex items-center justify-end gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => setDialogOpen(false)}>
                  {t("common.cancel")}
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={saving}>
                  {saving ? t("common.saving") : t("common.save")}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDialog
        open={deletingProfile !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingProfile(null);
        }}
        title={t("routing.deleteProfileConfirmTitle", { name: deletingProfile?.name ?? "" })}
        description={t("routing.deleteProfileConfirmDesc")}
        destructive
        busy={deleteBusy}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
