import { Loader2, Lock, RefreshCw, RotateCcw, Save, ShieldAlert, Unlock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Skeleton } from "../../components/ui/Skeleton";
import { Switch } from "../../components/ui/Switch";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type { AgentProfileSpec, ConfigRevisionItem, ConfigSchemaPayload, RoleFallbackEntry } from "../../types";
import { AgentProfilesEditor } from "./AgentProfilesEditor";
import { DOMAIN_GROUPS, EDITABLE_FIELDS, FieldDef, PROTECTED_FIELDS } from "./configFields";
import { FallbackChainEditor } from "./FallbackChainEditor";
import { RevisionDiffTable } from "./RevisionDiffTable";
import { StringListEditor } from "./StringListEditor";
import { UnsavedChangeItem, UnsavedChangesBar } from "./UnsavedChangesBar";

function getNested(obj: Record<string, unknown>, dotted: string): unknown {
  return dotted.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object") return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

function isDeepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function formatOrig(val: unknown): string {
  if (val === undefined) return "undefined";
  if (val === null) return "null";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

function computePatch(
  fields: FieldDef[],
  original: Record<string, unknown>,
  draft: Record<string, unknown>
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const f of fields) {
    const orig = getNested(original, f.path);
    const cur = draft[f.path];
    if (orig === undefined && cur === undefined) continue;
    if (!isDeepEqual(orig, cur)) {
      patch[f.path] = cur;
    }
  }
  return patch;
}

export function ConfigPage() {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const cfg = useResource<Record<string, unknown>>("config");
  const schema = useResource<ConfigSchemaPayload>("config/schema");
  const revisions = useResource<{ items: ConfigRevisionItem[] }>("config/revisions");

  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [protectedOpen, setProtectedOpen] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [syncingTasks, setSyncingTasks] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showRawSchema, setShowRawSchema] = useState(false);

  useEffect(() => {
    if (cfg.data) {
      const next: Record<string, unknown> = {};
      for (const f of [...EDITABLE_FIELDS, ...PROTECTED_FIELDS]) {
        next[f.path] = getNested(cfg.data, f.path);
      }
      next["agent_profiles"] = (cfg.data.agent_profiles as Record<string, AgentProfileSpec> | undefined) ?? {};
      setDraft(next);
    }
  }, [cfg.data]);

  const editablePatch = useMemo(() => {
    if (!cfg.data) return {} as Record<string, unknown>;
    const patch = computePatch(EDITABLE_FIELDS, cfg.data, draft);
    const origProfiles = (cfg.data.agent_profiles as Record<string, AgentProfileSpec> | undefined) ?? {};
    const curProfiles = (draft["agent_profiles"] as Record<string, AgentProfileSpec> | undefined) ?? {};
    if (!isDeepEqual(origProfiles, curProfiles)) {
      patch["agent_profiles"] = curProfiles;
    }
    return patch;
  }, [cfg.data, draft]);

  const protectedPatch = useMemo(() => {
    if (!cfg.data) return {} as Record<string, unknown>;
    return computePatch(PROTECTED_FIELDS, cfg.data, draft);
  }, [cfg.data, draft]);

  const unsavedItems = useMemo<UnsavedChangeItem[]>(() => {
    if (!cfg.data) return [];
    const items: UnsavedChangeItem[] = [];
    for (const f of EDITABLE_FIELDS) {
      if (f.path in editablePatch) {
        items.push({
          path: f.path,
          label: t(f.labelKey),
          oldValue: getNested(cfg.data, f.path),
          newValue: editablePatch[f.path],
        });
      }
    }
    return items;
  }, [cfg.data, editablePatch, t]);

  function revertField(path: string) {
    if (!cfg.data) return;
    setDraft((prev) => ({ ...prev, [path]: getNested(cfg.data!, path) }));
  }

  function discardEditable() {
    if (!cfg.data) return;
    setDraft((prev) => {
      const next = { ...prev };
      for (const f of EDITABLE_FIELDS) {
        next[f.path] = getNested(cfg.data!, f.path);
      }
      return next;
    });
    setMsg(null);
    setErr(null);
  }

  async function saveEditable() {
    if (Object.keys(editablePatch).length === 0) {
      setMsg(t("config.noChangesToSave"));
      return;
    }
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await api<{ revision: number | null }>("PUT", "config", { patch: editablePatch });
      const text = t("config.savedWithRev", { rev: res.revision ?? "ok" });
      setMsg(text);
      pushToast({ title: t("toast.configSaved"), description: text, tone: "ok" });
      cfg.reload();
      revisions.reload();
    } catch (e) {
      const detail = e instanceof ApiError ? `${e.code}: ${e.detail}` : String(e);
      setErr(detail);
      pushToast({ title: t("toast.actionFailed"), description: detail, tone: "err" });
    } finally {
      setSaving(false);
    }
  }

  async function syncAllTasks() {
    setSyncingTasks(true);
    setMsg(null);
    setErr(null);
    try {
      if (Object.keys(editablePatch).length > 0) {
        await api<{ revision: number | null }>("PUT", "config", { patch: editablePatch });
        cfg.reload();
        revisions.reload();
      }
      const res = await api<{
        synced: number;
        already_auto: number;
        skipped_running: number;
        task_ids: string[];
      }>("POST", "tasks/sync-policy", {});
      const text = t("config.syncAllTasksSuccess", {
        synced: res.synced,
        alreadyAuto: res.already_auto,
        skippedRunning: res.skipped_running,
      });
      setMsg(text);
      pushToast({ title: t("toast.tasksPolicySynced"), description: text, tone: "ok" });
      setSyncDialogOpen(false);
    } catch (e) {
      const detail = e instanceof ApiError ? `${e.code}: ${e.detail}` : String(e);
      setErr(detail);
      pushToast({ title: t("toast.actionFailed"), description: detail, tone: "err" });
    } finally {
      setSyncingTasks(false);
    }
  }

  async function saveProtected() {
    if (Object.keys(protectedPatch).length === 0) {
      setMsg(t("config.noProtectedChanges"));
      return;
    }
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await api<{ revision: number | null }>("PUT", "config", {
        patch: protectedPatch,
        confirm: confirmChecked,
        reason: reason.trim(),
      });
      const text = t("config.savedProtectedWithRev", { rev: res.revision ?? "ok" });
      setMsg(text);
      pushToast({ title: t("toast.protectedConfigSaved"), description: text, tone: "ok" });
      setConfirmChecked(false);
      setReason("");
      cfg.reload();
      revisions.reload();
    } catch (e) {
      const detail = e instanceof ApiError ? `${e.code}: ${e.detail}` : String(e);
      setErr(detail);
      pushToast({ title: t("toast.actionFailed"), description: detail, tone: "err" });
    } finally {
      setSaving(false);
    }
  }

  function renderInput(f: FieldDef, disabled: boolean) {
    const label = t(f.labelKey);
    const val = draft[f.path];
    if (f.type === "fallbacks") {
      const list = Array.isArray(val) ? (val as RoleFallbackEntry[]) : [];
      const profileNames = Object.keys((draft["agent_profiles"] as Record<string, AgentProfileSpec> | undefined) ?? {});
      return (
        <FallbackChainEditor
          label={label}
          value={list}
          profileNames={profileNames}
          disabled={disabled}
          onChange={(next) => setDraft((d) => ({ ...d, [f.path]: next }))}
        />
      );
    }
    if (f.type === "string_list") {
      const list = Array.isArray(val) ? (val as string[]) : [];
      return (
        <StringListEditor
          label={label}
          value={list}
          disabled={disabled}
          onChange={(next) => setDraft((d) => ({ ...d, [f.path]: next }))}
        />
      );
    }
    if (f.type === "boolean") {
      return (
        <Switch
          aria-label={label}
          checked={Boolean(val)}
          disabled={disabled}
          onCheckedChange={(checked) => setDraft((d) => ({ ...d, [f.path]: checked }))}
        />
      );
    }
    if (f.type === "profile_select") {
      const profileNames = Object.keys((draft["agent_profiles"] as Record<string, AgentProfileSpec> | undefined) ?? {});
      return (
        <select
          aria-label={label}
          value={val === null || val === undefined ? "" : String(val)}
          disabled={disabled}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft((d) => ({ ...d, [f.path]: raw === "" ? null : raw }));
          }}
          className="h-8 min-w-[180px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        >
          <option value="">{t("common.default")}</option>
          {profileNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      );
    }
    if (f.type === "enum" || f.type === "nullable_enum") {
      return (
        <select
          aria-label={label}
          value={val === null || val === undefined ? "" : String(val)}
          disabled={disabled}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft((d) => ({ ...d, [f.path]: f.type === "nullable_enum" && raw === "" ? null : raw }));
          }}
          className="h-8 min-w-[160px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        >
          {f.type === "nullable_enum" ? <option value="">{t("common.default")}</option> : null}
          {(f.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }
    if (f.type === "number" || f.type === "nullable_number") {
      return (
        <input
          type="number"
          step="any"
          aria-label={label}
          placeholder={f.type === "nullable_number" ? t("common.default") : undefined}
          value={val === undefined || val === null ? "" : String(val)}
          disabled={disabled}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft((d) => ({
              ...d,
              [f.path]: f.type === "nullable_number" && raw === "" ? null : Number(raw),
            }));
          }}
          className="h-8 w-36 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        />
      );
    }
    return (
      <input
        type="text"
        aria-label={label}
        placeholder={f.nullable ? t("common.none") : undefined}
        value={String(val ?? "")}
        disabled={disabled}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft((d) => ({ ...d, [f.path]: f.nullable && raw === "" ? null : raw }));
        }}
        className="h-8 w-56 max-w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
      />
    );
  }

  function renderFieldRow(f: FieldDef, patch: Record<string, unknown>, disabled: boolean, allowRevert: boolean) {
    const orig = getNested(cfg.data!, f.path);
    const dirty = f.path in patch;
    const isArrayEditor = f.type === "fallbacks" || f.type === "string_list";
    const activeProfileRaw = f.overriddenByProfile ? draft[f.overriddenByProfile] : null;
    const managingProfile =
      typeof activeProfileRaw === "string" && activeProfileRaw.trim() !== "" ? activeProfileRaw.trim() : null;
    const effectiveDisabled = disabled || managingProfile !== null;

    return (
      <div
        key={f.path}
        className={[
          "flex px-4 py-3 transition-colors",
          isArrayEditor ? "flex-col items-stretch gap-2" : "flex-wrap items-center justify-between gap-3",
          dirty ? "border-l-2 border-l-[var(--status-warn-fg)] bg-[var(--status-warn-bg)]/25" : "",
          managingProfile ? "opacity-65" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-[var(--fg-primary)]">{t(f.labelKey)}</span>
            <code className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">{f.path}</code>
            {managingProfile ? (
              <span className="inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]">
                {t("config.managedByProfile", { profile: managingProfile })}
              </span>
            ) : null}
          </div>
          {dirty ? (
            <div className="mt-1 flex items-center gap-1.5">
              <span className="inline-flex items-center rounded bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--status-warn-fg)] max-w-full truncate" title={formatOrig(orig)}>
                {t("config.wasValue", { value: formatOrig(orig) })}
              </span>
              {allowRevert ? (
                <button
                  type="button"
                  aria-label={t("config.revertField")}
                  title={t("config.revertField")}
                  onClick={() => revertField(f.path)}
                  className="inline-flex h-5 w-5 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className={isArrayEditor ? "w-full" : "shrink-0"}>{renderInput(f, effectiveDisabled)}</div>
      </div>
    );
  }

  const hasProtectedChanges = Object.keys(protectedPatch).length > 0;
  const protectedCommonFields = PROTECTED_FIELDS.filter((f) => !f.advanced);
  const protectedAdvancedFields = PROTECTED_FIELDS.filter((f) => f.advanced);

  return (
    <section className="flex flex-col gap-5 pb-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">{t("config.title")}</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              cfg.reload();
              schema.reload();
              revisions.reload();
            }}
            disabled={cfg.isRefreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${cfg.isRefreshing ? "animate-spin" : ""}`} />
            {t("telemetry.refresh")}
          </Button>
          <Button variant="primary" size="sm" disabled={saving || !cfg.data} onClick={saveEditable}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Save className="h-3.5 w-3.5" />}
            {saving ? t("common.saving") : t("config.saveChanges")}
          </Button>
        </div>
      </div>

      {/* Feedback banners */}
      {msg ? (
        <div className="rounded-lg border border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] px-4 py-2.5 text-[13px] text-[var(--status-ok-fg)]">
          {msg}
        </div>
      ) : null}
      {err ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-2.5 text-[13px] text-[var(--status-err-fg)]"
        >
          {err}
        </div>
      ) : null}
      {cfg.error && !cfg.data ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
        >
          <span>{cfg.error.detail || cfg.error.code}</span>
          <Button variant="secondary" size="sm" onClick={cfg.reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : null}

      {/* Loading skeleton */}
      {cfg.initialLoading && !cfg.data ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : null}

      {/* Agent Profiles Card + 5 Semantic Editable Domain Cards */}
      {cfg.data ? (
        <>
          <Card>
            <CardHeader
              title={t("config.agentProfilesTitle")}
              subtitle={t("config.agentProfilesDesc")}
            />
            <CardBody>
              <AgentProfilesEditor
                profiles={(draft["agent_profiles"] as Record<string, AgentProfileSpec> | undefined) ?? {}}
                disabled={saving}
                onChange={(nextProfiles) => setDraft((d) => ({ ...d, agent_profiles: nextProfiles }))}
              />
            </CardBody>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {DOMAIN_GROUPS.map((group) => {
              const commonFields = group.fields.filter((f) => !f.advanced);
              const advancedFields = group.fields.filter((f) => f.advanced);
              const advancedDirtyCount = advancedFields.filter((f) => f.path in editablePatch).length;

              return (
                <Card key={group.id}>
                  <CardHeader
                    title={t(group.titleKey)}
                    actions={
                      group.id === "models_review" ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={saving || syncingTasks}
                          onClick={() => setSyncDialogOpen(true)}
                        >
                          {syncingTasks ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {t("config.syncAllTasks")}
                        </Button>
                      ) : undefined
                    }
                  />
                  <CardBody className="p-0 divide-y divide-[var(--border-subtle)]">
                    {commonFields.map((f) => renderFieldRow(f, editablePatch, saving, true))}
                    {advancedFields.length > 0 ? (
                      <details className="group">
                        <summary className="cursor-pointer select-none px-4 py-2.5 text-[12px] font-medium text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)]/40 hover:text-[var(--fg-primary)] flex items-center justify-between">
                          <span>{t("config.advancedSettings")}</span>
                          {advancedDirtyCount > 0 ? (
                            <span className="rounded bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--status-warn-fg)]">
                              {advancedDirtyCount}
                            </span>
                          ) : null}
                        </summary>
                        <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                          {advancedFields.map((f) => renderFieldRow(f, editablePatch, saving, true))}
                        </div>
                      </details>
                    ) : null}
                  </CardBody>
                </Card>
              );
            })}
          </div>

          {/* Protected Safety Settings Card */}
          <Card className="border-[var(--status-warn-fg)]/45">
            <CardHeader
              title={
                <span className="inline-flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[var(--status-warn-fg)]" />
                  <span>{t("config.protectedTitle")}</span>
                  <span className="inline-flex items-center gap-1 rounded border border-[var(--status-warn-fg)]/40 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--status-warn-fg)]">
                    {protectedOpen ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                    {protectedOpen ? t("config.unlockedBadge") : t("config.lockedBadge")}
                  </span>
                </span>
              }
              subtitle={t("config.protectedDesc")}
              actions={
                <Button variant="secondary" size="sm" onClick={() => setProtectedOpen((v) => !v)}>
                  {protectedOpen ? t("config.lockProtected") : t("config.editProtected")}
                </Button>
              }
            />
            <CardBody className="p-0 divide-y divide-[var(--border-subtle)]">
              {protectedCommonFields.map((f) => renderFieldRow(f, protectedPatch, !protectedOpen || saving, protectedOpen))}

              {protectedAdvancedFields.length > 0 ? (
                <details className="group">
                  <summary className="cursor-pointer select-none px-4 py-2.5 text-[12px] font-medium text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)]/40 hover:text-[var(--fg-primary)]">
                    {t("config.advancedSettings")}
                  </summary>
                  <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                    {protectedAdvancedFields.map((f) =>
                      renderFieldRow(f, protectedPatch, !protectedOpen || saving, protectedOpen)
                    )}
                  </div>
                </details>
              ) : null}

              {protectedOpen ? (
                <div className="flex flex-col gap-3 bg-[var(--bg-sidebar)]/50 px-4 py-3.5">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="protected-change-reason"
                      className="text-[12px] font-medium text-[var(--fg-secondary)]"
                    >
                      {t("config.protectedReason")}
                    </label>
                    <input
                      id="protected-change-reason"
                      type="text"
                      aria-label={t("config.protectedReason")}
                      placeholder={t("config.protectedReasonPlaceholder")}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="h-8 w-full max-w-xl rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-[13px] text-[var(--fg-primary)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={confirmChecked}
                      onChange={(e) => setConfirmChecked(e.target.checked)}
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span>{t("config.protectedConfirmCheck")}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={saving || !confirmChecked || !reason.trim() || !hasProtectedChanges}
                      onClick={saveProtected}
                    >
                      {saving ? t("common.saving") : t("config.saveProtected")}
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardBody>
          </Card>
        </>
      ) : null}

      {/* Collapsible Editable / Protected Prefix Rules */}
      {schema.data ? (
        <details className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <summary className="cursor-pointer select-none px-4 py-3 text-[13px] font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-elevated)]/40 rounded-lg flex flex-wrap items-center justify-between gap-2">
            <span>{t("config.schemaTitle")}</span>
            <span className="text-[12px] font-normal font-mono-tabular text-[var(--fg-muted)]">
              {t("config.schemaRulesSummary", {
                editable: schema.data.editable.length,
                protected: schema.data.protected.length,
              })}
            </span>
          </summary>
          <div className="border-t border-[var(--border-subtle)] p-4 flex flex-col gap-3">
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setShowRawSchema((v) => !v)}>
                {showRawSchema ? t("common.structured") : t("common.rawJson")}
              </Button>
            </div>
            {showRawSchema ? (
              <pre className="m-0 overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[12px] font-mono-tabular text-[var(--fg-primary)]">
                {JSON.stringify({ editable: schema.data.editable, protected: schema.data.protected }, null, 2)}
              </pre>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("config.editablePrefixes")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {schema.data.editable.map((prefix) => (
                      <code
                        key={prefix}
                        className="rounded border border-[var(--status-ok-fg)]/30 bg-[var(--status-ok-bg)] px-2 py-0.5 text-[12px] font-mono-tabular text-[var(--status-ok-fg)]"
                      >
                        {prefix}
                      </code>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                    {t("config.protectedPrefixes")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {schema.data.protected.map((prefix) => (
                      <code
                        key={prefix}
                        className="rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-2 py-0.5 text-[12px] font-mono-tabular text-[var(--status-warn-fg)]"
                      >
                        {prefix}
                      </code>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </details>
      ) : null}

      {/* Visual Revision History Table */}
      {revisions.data ? (
        <Card className="overflow-hidden">
          <CardHeader title={`${t("config.revisionsTitle")} (${revisions.data.items.length})`} />
          <RevisionDiffTable items={revisions.data.items} />
        </Card>
      ) : null}

      {/* Sticky Bottom Unsaved Changes Bar */}
      <UnsavedChangesBar
        changes={unsavedItems}
        saving={saving}
        onDiscard={discardEditable}
        onSave={saveEditable}
      />

      {/* Sync All Tasks Confirmation Dialog */}
      <ConfirmDialog
        open={syncDialogOpen}
        onOpenChange={setSyncDialogOpen}
        title={t("config.syncAllTasksTitle")}
        description={t("config.syncAllTasksDesc")}
        confirmLabel={t("config.syncAllTasksConfirm")}
        busy={syncingTasks}
        onConfirm={syncAllTasks}
      >
        {Object.keys(editablePatch).length > 0 ? (
          <div className="rounded-md border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-3 py-2 text-[12px] text-[var(--status-warn-fg)]">
            {t("config.syncAllTasksUnsavedHint")}
          </div>
        ) : null}
      </ConfirmDialog>
    </section>
  );
}
