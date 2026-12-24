import { Lock, RefreshCw, RotateCcw, Save, ShieldAlert, Unlock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { Switch } from "../../components/ui/Switch";
import { useToast } from "../../components/ui/ToastProvider";
import { MessageKey, useI18n } from "../../i18n/I18nContext";
import type { ConfigRevisionItem, ConfigSchemaPayload } from "../../types";
import { RevisionDiffTable } from "./RevisionDiffTable";
import { UnsavedChangeItem, UnsavedChangesBar } from "./UnsavedChangesBar";

interface FieldDef {
  path: string;
  labelKey: MessageKey;
  type: "number" | "boolean" | "string" | "enum";
  options?: string[];
  protected?: boolean;
}

interface DomainGroupDef {
  id: string;
  titleKey: MessageKey;
  fields: FieldDef[];
}

const DOMAIN_GROUPS: DomainGroupDef[] = [
  {
    id: "concurrency",
    titleKey: "config.groupConcurrency",
    fields: [
      { path: "max_parallel", labelKey: "config.fieldMaxParallel", type: "number" },
      { path: "adaptive_concurrency", labelKey: "config.fieldAdaptiveConcurrency", type: "boolean" },
      { path: "pause", labelKey: "config.fieldPause", type: "enum", options: ["none", "drain", "stop"] },
    ],
  },
  {
    id: "triage",
    titleKey: "config.groupTriage",
    fields: [
      { path: "triage.enabled", labelKey: "config.fieldTriageEnabled", type: "boolean" },
      { path: "triage.batch_size", labelKey: "config.fieldTriageBatchSize", type: "number" },
    ],
  },
  {
    id: "models_review",
    titleKey: "config.groupModelsReview",
    fields: [
      { path: "prover.model", labelKey: "config.fieldProverModel", type: "string" },
      { path: "reviewer.model", labelKey: "config.fieldReviewerModel", type: "string" },
      {
        path: "review.mode",
        labelKey: "config.fieldReviewMode",
        type: "enum",
        options: ["layered_with_prior", "layered_fresh", "gemini_only"],
      },
      { path: "review.max_rounds", labelKey: "config.fieldReviewMaxRounds", type: "number" },
    ],
  },
  {
    id: "quota",
    titleKey: "config.groupQuota",
    fields: [
      { path: "quota.weekly_min", labelKey: "config.fieldQuotaWeeklyMin", type: "number" },
      { path: "quota.five_hour_min", labelKey: "config.fieldQuotaFiveHourMin", type: "number" },
    ],
  },
  {
    id: "submit_polling",
    titleKey: "config.groupSubmitPolling",
    fields: [
      { path: "submit.mode", labelKey: "config.fieldSubmitMode", type: "enum", options: ["manual", "auto"] },
      { path: "submit.max_prs_per_hour", labelKey: "config.fieldMaxPrsPerHour", type: "number" },
      { path: "pr_tracker.poll_minutes", labelKey: "config.fieldPrTrackerPoll", type: "number" },
      { path: "resumer.interval_seconds", labelKey: "config.fieldResumerInterval", type: "number" },
    ],
  },
];

const EDITABLE_FIELDS: FieldDef[] = DOMAIN_GROUPS.flatMap((g) => g.fields);

const PROTECTED_FIELDS: FieldDef[] = [
  { path: "dry_run", labelKey: "config.fieldDryRun", type: "boolean", protected: true },
  { path: "isolation.enabled", labelKey: "config.fieldIsolationEnabled", type: "boolean", protected: true },
];

function getNested(obj: Record<string, unknown>, dotted: string): unknown {
  return dotted.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object") return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

function formatOrig(val: unknown): string {
  if (val === undefined) return "undefined";
  if (val === null) return "null";
  return String(val);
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
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showRawSchema, setShowRawSchema] = useState(false);

  useEffect(() => {
    if (cfg.data) {
      const next: Record<string, unknown> = {};
      for (const f of [...EDITABLE_FIELDS, ...PROTECTED_FIELDS]) {
        next[f.path] = getNested(cfg.data, f.path);
      }
      setDraft(next);
    }
  }, [cfg.data]);

  const editablePatch = useMemo(() => {
    if (!cfg.data) return {} as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    for (const f of EDITABLE_FIELDS) {
      const orig = getNested(cfg.data, f.path);
      const cur = draft[f.path];
      if (cur !== orig) patch[f.path] = cur;
    }
    return patch;
  }, [cfg.data, draft]);

  const protectedPatch = useMemo(() => {
    if (!cfg.data) return {} as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    for (const f of PROTECTED_FIELDS) {
      const orig = getNested(cfg.data, f.path);
      const cur = draft[f.path];
      if (cur !== orig) patch[f.path] = cur;
    }
    return patch;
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
      setMsg("No changes to save.");
      return;
    }
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await api<{ revision: number | null }>("PUT", "config", { patch: editablePatch });
      const text = `Saved (revision ${res.revision ?? "ok"})`;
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

  async function saveProtected() {
    if (Object.keys(protectedPatch).length === 0) {
      setMsg("No protected changes to save.");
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
      const text = `Protected settings saved (revision ${res.revision ?? "ok"})`;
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
    if (f.type === "enum") {
      return (
        <select
          aria-label={label}
          value={String(val ?? "")}
          disabled={disabled}
          onChange={(e) => setDraft((d) => ({ ...d, [f.path]: e.target.value }))}
          className="h-8 min-w-[160px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        >
          {(f.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }
    if (f.type === "number") {
      return (
        <input
          type="number"
          step="any"
          aria-label={label}
          value={val === undefined || val === null ? "" : String(val)}
          disabled={disabled}
          onChange={(e) => setDraft((d) => ({ ...d, [f.path]: Number(e.target.value) }))}
          className="h-8 w-36 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        />
      );
    }
    return (
      <input
        type="text"
        aria-label={label}
        value={String(val ?? "")}
        disabled={disabled}
        onChange={(e) => setDraft((d) => ({ ...d, [f.path]: e.target.value }))}
        className="h-8 w-56 max-w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
      />
    );
  }

  const hasEditableChanges = unsavedItems.length > 0;
  const hasProtectedChanges = Object.keys(protectedPatch).length > 0;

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
          {!hasEditableChanges ? (
            <Button variant="primary" size="sm" disabled={saving || !cfg.data} onClick={saveEditable}>
              <Save className="h-3.5 w-3.5" />
              {saving ? t("common.saving") : t("config.saveChanges")}
            </Button>
          ) : null}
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

      {/* 5 Semantic Editable Domain Cards */}
      {cfg.data ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {DOMAIN_GROUPS.map((group) => (
              <Card key={group.id}>
                <CardHeader title={t(group.titleKey)} />
                <CardBody className="p-0 divide-y divide-[var(--border-subtle)]">
                  {group.fields.map((f) => {
                    const orig = getNested(cfg.data!, f.path);
                    const dirty = f.path in editablePatch;
                    return (
                      <div
                        key={f.path}
                        className={[
                          "flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors",
                          dirty ? "border-l-2 border-l-[var(--status-warn-fg)] bg-[var(--status-warn-bg)]/25" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13px] font-medium text-[var(--fg-primary)]">{t(f.labelKey)}</span>
                            <code className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">{f.path}</code>
                          </div>
                          {dirty ? (
                            <div className="mt-1 flex items-center gap-1.5">
                              <span className="inline-flex items-center rounded bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--status-warn-fg)]">
                                {t("config.wasValue", { value: formatOrig(orig) })}
                              </span>
                              <button
                                type="button"
                                aria-label={t("config.revertField")}
                                title={t("config.revertField")}
                                onClick={() => revertField(f.path)}
                                className="inline-flex h-5 w-5 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" />
                              </button>
                            </div>
                          ) : null}
                        </div>
                        <div className="shrink-0">{renderInput(f, saving)}</div>
                      </div>
                    );
                  })}
                </CardBody>
              </Card>
            ))}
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
                    {protectedOpen ? "unlocked" : "locked"}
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
              {PROTECTED_FIELDS.map((f) => {
                const orig = getNested(cfg.data!, f.path);
                const dirty = f.path in protectedPatch;
                return (
                  <div
                    key={f.path}
                    className={[
                      "flex flex-wrap items-center justify-between gap-3 px-4 py-3",
                      dirty ? "border-l-2 border-l-[var(--status-warn-fg)] bg-[var(--status-warn-bg)]/25" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-medium text-[var(--fg-primary)]">{t(f.labelKey)}</span>
                        <code className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">{f.path}</code>
                      </div>
                      {dirty ? (
                        <div className="mt-1">
                          <span className="inline-flex items-center rounded bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--status-warn-fg)]">
                            {t("config.wasValue", { value: formatOrig(orig) })}
                          </span>
                        </div>
                      ) : null}
                    </div>
                    <div className="shrink-0">{renderInput(f, !protectedOpen || saving)}</div>
                  </div>
                );
              })}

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
          <summary className="cursor-pointer select-none px-4 py-3 text-[13px] font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-elevated)]/40 rounded-lg">
            Editable / Protected Prefix Rules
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
          <CardHeader
            title={`${t("config.revisionsTitle")} (${revisions.data.items.length})`}
          />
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
    </section>
  );
}
