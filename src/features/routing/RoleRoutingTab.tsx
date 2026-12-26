import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, api } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Switch } from "../../components/ui/Switch";
import { useToast } from "../../components/ui/ToastProvider";
import { MessageKey, useI18n } from "../../i18n/I18nContext";
import {
  SELECTION_POLICIES,
  type ProfileItem,
  type ReviewIndependence,
  type RoleName,
  type RoleRouteItem,
} from "../../types";

export interface RoleRoutingTabProps {
  roles: RoleRouteItem[];
  profiles: ProfileItem[];
  reviewIndependence: ReviewIndependence;
  onMutated: () => void;
}

const ROLE_TITLE_KEY: Record<RoleName, MessageKey> = {
  triage: "routing.roleTriage",
  prover: "routing.roleProver",
  reviewer: "routing.roleReviewer",
  rework: "routing.roleRework",
};

interface RoleDraft {
  enabled: boolean;
  follow_role: RoleName | null;
  steps: string[];
  selection_policy: string;
  weekly_min_pct: string;
  five_hour_min_pct: string;
  timeout_hours: string;
}

function toDraft(r: RoleRouteItem): RoleDraft {
  return {
    enabled: r.enabled,
    follow_role: r.follow_role,
    steps: [...r.steps],
    selection_policy: r.selection_policy,
    weekly_min_pct: String(Math.round(r.weekly_min * 10000) / 100),
    five_hour_min_pct: String(Math.round(r.five_hour_min * 10000) / 100),
    timeout_hours: String(r.timeout_hours),
  };
}

export function RoleRoutingTab({ roles, profiles, reviewIndependence, onMutated }: RoleRoutingTabProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const [drafts, setDrafts] = useState<Record<string, RoleDraft>>({});
  const [savingRole, setSavingRole] = useState<string | null>(null);
  const [savingIndependence, setSavingIndependence] = useState(false);

  const rolesSignature = JSON.stringify(roles);
  useEffect(() => {
    const next: Record<string, RoleDraft> = {};
    for (const r of roles) {
      next[r.role] = toDraft(r);
    }
    setDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolesSignature]);

  function notifyError(err: unknown) {
    const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
    pushToast({
      title: t("toast.actionFailed"),
      description: apiErr.detail || apiErr.code,
      tone: "err",
    });
  }

  function updateDraft(role: RoleName, patch: Partial<RoleDraft>) {
    setDrafts((prev) => ({
      ...prev,
      [role]: { ...prev[role], ...patch },
    }));
  }

  function moveStep(role: RoleName, index: number, delta: -1 | 1) {
    const cur = drafts[role];
    if (!cur) return;
    const target = index + delta;
    if (target < 0 || target >= cur.steps.length) return;
    const next = [...cur.steps];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    updateDraft(role, { steps: next });
  }

  function removeStep(role: RoleName, index: number) {
    const cur = drafts[role];
    if (!cur) return;
    updateDraft(role, { steps: cur.steps.filter((_, i) => i !== index) });
  }

  function addStep(role: RoleName) {
    const cur = drafts[role];
    if (!cur || profiles.length === 0) return;
    const unused = profiles.find((p) => !cur.steps.includes(p.name)) ?? profiles[0];
    updateDraft(role, { steps: [...cur.steps, unused.name] });
  }

  async function saveRole(role: RoleName) {
    const d = drafts[role];
    if (!d || savingRole) return;
    setSavingRole(role);
    try {
      const weeklyNum = Number(d.weekly_min_pct);
      const fiveNum = Number(d.five_hour_min_pct);
      const timeoutNum = Number(d.timeout_hours);
      await api("PUT", `roles/${encodeURIComponent(role)}`, {
        enabled: d.enabled,
        follow_role: d.follow_role,
        steps: d.follow_role ? [] : d.steps,
        selection_policy: d.selection_policy,
        weekly_min: Number.isFinite(weeklyNum) ? Math.max(0, Math.min(1, weeklyNum / 100)) : 0.05,
        five_hour_min: Number.isFinite(fiveNum) ? Math.max(0, Math.min(1, fiveNum / 100)) : 0.1,
        timeout_hours: Number.isFinite(timeoutNum) && timeoutNum > 0 ? timeoutNum : 1,
      });
      pushToast({ title: t("routing.roleSaved", { role }), tone: "ok" });
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingRole(null);
    }
  }

  async function handleIndependenceChange(next: ReviewIndependence) {
    if (savingIndependence) return;
    setSavingIndependence(true);
    try {
      await api("PUT", "config", { patch: { "review.independence": next } });
      pushToast({ title: t("routing.reviewIndependenceSaved", { value: next }), tone: "ok" });
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingIndependence(false);
    }
  }

  const inputClass =
    "h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-50";

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="m-0 text-[15px] font-semibold text-[var(--fg-primary)]">{t("routing.rolesTitle")}</h2>
        <p className="m-0 mt-0.5 text-[12px] text-[var(--fg-secondary)]">{t("routing.rolesDesc")}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {roles.map((r) => {
          const d = drafts[r.role] ?? toDraft(r);
          const isSaving = savingRole === r.role;
          const isFollowing = Boolean(d.follow_role);

          return (
            <Card key={r.role}>
              <CardHeader
                title={
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-semibold text-[var(--fg-primary)]">
                      {t(ROLE_TITLE_KEY[r.role])}
                    </span>
                    <span
                      className={[
                        "rounded border px-1.5 py-0.5 text-[11px] font-mono-tabular",
                        r.available_slots > 0
                          ? "border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                          : "border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] text-[var(--status-err-fg)]",
                      ].join(" ")}
                    >
                      {t("routing.roleAvailableSlots", { count: r.available_slots })}
                    </span>
                  </div>
                }
                actions={
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[12px] text-[var(--fg-secondary)]">
                      <span>{t("routing.roleEnabled")}</span>
                      <Switch
                        aria-label={`${r.role} ${t("routing.roleEnabled")}`}
                        checked={d.enabled}
                        disabled={isSaving}
                        onCheckedChange={(checked) => updateDraft(r.role, { enabled: checked })}
                      />
                    </label>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isSaving}
                      onClick={() => saveRole(r.role)}
                      aria-label={`${t("routing.roleSave")} ${r.role}`}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {isSaving ? t("common.saving") : t("routing.roleSave")}
                    </Button>
                  </div>
                }
              />

              <CardBody className="flex flex-col gap-3.5">
                {r.role === "rework" ? (
                  <div className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 px-3 py-2">
                    <span className="text-[12px] font-medium text-[var(--fg-primary)]">
                      {t("routing.roleFollowTriage")}
                    </span>
                    <Switch
                      aria-label={t("routing.roleFollowTriage")}
                      checked={d.follow_role === "triage"}
                      disabled={isSaving}
                      onCheckedChange={(checked) =>
                        updateDraft(r.role, { follow_role: checked ? "triage" : null })
                      }
                    />
                  </div>
                ) : null}

                {isFollowing ? (
                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 px-3 py-2 text-[12px] text-[var(--fg-secondary)]">
                    {t("routing.roleFollowingHint", { role: d.follow_role ?? "triage" })}:{" "}
                    <span className="font-mono-tabular text-[var(--fg-primary)]">
                      {r.effective_steps.join(" → ") || "-"}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-[var(--fg-secondary)]">
                        {t("routing.roleProfileChain")}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isSaving || profiles.length === 0}
                        onClick={() => addStep(r.role)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {t("routing.roleAddStep")}
                      </Button>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {d.steps.map((stepName, idx) => (
                        <div key={`${r.role}-step-${idx}`} className="flex items-center gap-1.5">
                          <span className="w-20 shrink-0 text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                            {idx === 0 ? t("routing.rolePrimary") : t("routing.roleFallbackN", { n: idx })}
                          </span>
                          <select
                            aria-label={`${r.role} step ${idx + 1}`}
                            disabled={isSaving}
                            value={stepName}
                            onChange={(e) => {
                              const next = [...d.steps];
                              next[idx] = e.target.value;
                              updateDraft(r.role, { steps: next });
                            }}
                            className={inputClass}
                          >
                            {profiles.map((p) => (
                              <option key={p.name} value={p.name}>
                                {p.name} ({p.coding_agent} · {p.provider_id} / {p.model_id})
                              </option>
                            ))}
                          </select>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isSaving || idx === 0}
                            aria-label={`${t("routing.roleMoveUp")} ${r.role} ${idx + 1}`}
                            onClick={() => moveStep(r.role, idx, -1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isSaving || idx === d.steps.length - 1}
                            aria-label={`${t("routing.roleMoveDown")} ${r.role} ${idx + 1}`}
                            onClick={() => moveStep(r.role, idx, 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isSaving}
                            aria-label={`${t("routing.roleRemoveStep")} ${r.role} ${idx + 1}`}
                            onClick={() => removeStep(r.role, idx)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[var(--status-err-fg)]" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                    <span>{t("routing.roleSelectionPolicy")}</span>
                    <select
                      aria-label={`${r.role} ${t("routing.roleSelectionPolicy")}`}
                      disabled={isSaving}
                      value={d.selection_policy}
                      onChange={(e) => updateDraft(r.role, { selection_policy: e.target.value })}
                      className={inputClass}
                    >
                      {SELECTION_POLICIES.map((pol) => (
                        <option key={pol} value={pol}>
                          {pol}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                    <span>{t("routing.roleTimeoutHours")}</span>
                    <input
                      type="number"
                      min={0.01}
                      step="any"
                      aria-label={`${r.role} ${t("routing.roleTimeoutHours")}`}
                      disabled={isSaving}
                      value={d.timeout_hours}
                      onChange={(e) => updateDraft(r.role, { timeout_hours: e.target.value })}
                      className={inputClass}
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                    <span>{t("routing.roleWeeklyMinPct")}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      aria-label={`${r.role} ${t("routing.roleWeeklyMinPct")}`}
                      disabled={isSaving}
                      value={d.weekly_min_pct}
                      onChange={(e) => updateDraft(r.role, { weekly_min_pct: e.target.value })}
                      className={inputClass}
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                    <span>{t("routing.roleFiveHourMinPct")}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      aria-label={`${r.role} ${t("routing.roleFiveHourMinPct")}`}
                      disabled={isSaving}
                      value={d.five_hour_min_pct}
                      onChange={(e) => updateDraft(r.role, { five_hour_min_pct: e.target.value })}
                      className={inputClass}
                    />
                  </label>
                </div>

                {r.role === "reviewer" ? (
                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                      <span>{t("routing.reviewIndependence")}</span>
                      <select
                        aria-label={t("routing.reviewIndependence")}
                        disabled={savingIndependence}
                        value={reviewIndependence}
                        onChange={(e) => handleIndependenceChange(e.target.value as ReviewIndependence)}
                        className={inputClass}
                      >
                        <option value="distinct_provider">
                          {t("routing.reviewIndependenceDistinctProvider")}
                        </option>
                        <option value="distinct_model">
                          {t("routing.reviewIndependenceDistinctModel")}
                        </option>
                        <option value="none">{t("routing.reviewIndependenceNone")}</option>
                      </select>
                    </label>
                  </div>
                ) : null}
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
