import { useEffect, useState } from "react";
import { ApiError, api } from "../api/client";
import type { ConfigRevisionItem, ConfigSchemaPayload } from "../types";
import { useApi } from "../useApi";

interface FieldDef {
  path: string;
  label: string;
  type: "number" | "boolean" | "string" | "enum";
  options?: string[];
  protected?: boolean;
}

const EDITABLE_FIELDS: FieldDef[] = [
  { path: "max_parallel", label: "Max Parallel Workers", type: "number" },
  { path: "adaptive_concurrency", label: "Adaptive Concurrency", type: "boolean" },
  { path: "pause", label: "Config Pause Level", type: "enum", options: ["none", "drain", "stop"] },
  { path: "triage.enabled", label: "Triage Enabled", type: "boolean" },
  { path: "triage.batch_size", label: "Triage Batch Size", type: "number" },
  { path: "prover.model", label: "Prover Model", type: "string" },
  { path: "reviewer.model", label: "Reviewer Model", type: "string" },
  { path: "review.mode", label: "Review Mode", type: "enum", options: ["layered_with_prior", "layered_fresh", "gemini_only"] },
  { path: "review.max_rounds", label: "Review Max Rounds", type: "number" },
  { path: "quota.weekly_min", label: "Quota Weekly Min", type: "number" },
  { path: "quota.five_hour_min", label: "Quota 5h Min", type: "number" },
  { path: "submit.mode", label: "Submit Mode", type: "enum", options: ["manual", "auto"] },
  { path: "submit.max_prs_per_hour", label: "Max PRs / Hour", type: "number" },
  { path: "pr_tracker.poll_minutes", label: "PR Tracker Poll (min)", type: "number" },
  { path: "resumer.interval_seconds", label: "Resumer Interval (s)", type: "number" },
];

const PROTECTED_FIELDS: FieldDef[] = [
  { path: "dry_run", label: "Dry Run (Protected)", type: "boolean", protected: true },
  { path: "isolation.enabled", label: "Isolation Enabled (Protected)", type: "boolean", protected: true },
];

function getNested(obj: Record<string, unknown>, dotted: string): unknown {
  return dotted.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object") return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

export function ConfigPage() {
  const cfg = useApi<Record<string, unknown>>("config");
  const schema = useApi<ConfigSchemaPayload>("config/schema");
  const revisions = useApi<{ items: ConfigRevisionItem[] }>("config/revisions");

  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [protectedOpen, setProtectedOpen] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (cfg.data) {
      const next: Record<string, unknown> = {};
      for (const f of [...EDITABLE_FIELDS, ...PROTECTED_FIELDS]) {
        next[f.path] = getNested(cfg.data, f.path);
      }
      setDraft(next);
    }
  }, [cfg.data]);

  function computePatch(fields: FieldDef[]): Record<string, unknown> {
    if (!cfg.data) return {};
    const patch: Record<string, unknown> = {};
    for (const f of fields) {
      const orig = getNested(cfg.data, f.path);
      const cur = draft[f.path];
      if (cur !== orig) patch[f.path] = cur;
    }
    return patch;
  }

  async function saveEditable() {
    const patch = computePatch(EDITABLE_FIELDS);
    if (Object.keys(patch).length === 0) {
      setMsg("No changes to save.");
      return;
    }
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await api<{ revision: number | null }>("PUT", "config", { patch });
      setMsg(`Saved (revision ${res.revision ?? "ok"})`);
      cfg.reload();
      revisions.reload();
    } catch (e) {
      setErr(e instanceof ApiError ? `${e.code}: ${e.detail}` : String(e));
    } finally {
      setSaving(false);
    }
  }

  async function saveProtected() {
    const patch = computePatch(PROTECTED_FIELDS);
    if (Object.keys(patch).length === 0) {
      setMsg("No protected changes to save.");
      return;
    }
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await api<{ revision: number | null }>("PUT", "config", {
        patch,
        confirm: confirmChecked,
        reason: reason.trim(),
      });
      setMsg(`Protected settings saved (revision ${res.revision ?? "ok"})`);
      setConfirmChecked(false);
      setReason("");
      cfg.reload();
      revisions.reload();
    } catch (e) {
      setErr(e instanceof ApiError ? `${e.code}: ${e.detail}` : String(e));
    } finally {
      setSaving(false);
    }
  }

  function renderInput(f: FieldDef, disabled: boolean) {
    const val = draft[f.path];
    if (f.type === "boolean") {
      return (
        <input
          type="checkbox"
          aria-label={f.label}
          checked={Boolean(val)}
          disabled={disabled}
          onChange={(e) => setDraft((d) => ({ ...d, [f.path]: e.target.checked }))}
        />
      );
    }
    if (f.type === "enum") {
      return (
        <select
          aria-label={f.label}
          value={String(val ?? "")}
          disabled={disabled}
          onChange={(e) => setDraft((d) => ({ ...d, [f.path]: e.target.value }))}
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
          aria-label={f.label}
          value={val === undefined || val === null ? "" : String(val)}
          disabled={disabled}
          onChange={(e) => setDraft((d) => ({ ...d, [f.path]: Number(e.target.value) }))}
        />
      );
    }
    return (
      <input
        type="text"
        aria-label={f.label}
        value={String(val ?? "")}
        disabled={disabled}
        onChange={(e) => setDraft((d) => ({ ...d, [f.path]: e.target.value }))}
      />
    );
  }

  return (
    <section className="page">
      <div className="page-header">
        <h2>Resolver Configuration</h2>
        <button type="button" className="btn-primary" disabled={saving || !cfg.data} onClick={saveEditable}>
          {saving ? "Saving…" : "Save Changes"}
        </button>
      </div>

      {msg && <p className="ok-banner">{msg}</p>}
      {err && (
        <p className="error-banner" role="alert">
          {err}
        </p>
      )}
      {cfg.error && (
        <p className="error-banner" role="alert">
          {cfg.error.detail || cfg.error.code}
        </p>
      )}

      {cfg.data && (
        <>
          <div className="panel">
            <h3>Editable Settings</h3>
            <div className="form-grid">
              {EDITABLE_FIELDS.map((f) => (
                <label key={f.path} className="form-row">
                  <span>
                    {f.label} <code className="muted">{f.path}</code>
                  </span>
                  {renderInput(f, saving)}
                </label>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="page-header">
              <h3>Protected Settings</h3>
              <button type="button" onClick={() => setProtectedOpen((v) => !v)}>
                {protectedOpen ? "Hide" : "Edit Protected…"}
              </button>
            </div>
            <div className="form-grid">
              {PROTECTED_FIELDS.map((f) => (
                <label key={f.path} className="form-row">
                  <span>
                    {f.label} <code className="muted">{f.path}</code>
                  </span>
                  {renderInput(f, !protectedOpen || saving)}
                </label>
              ))}
            </div>
            {protectedOpen && (
              <div className="protected-confirm">
                <input
                  type="text"
                  aria-label="Reason for protected change"
                  placeholder="Required reason for changing protected settings"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                  />
                  I confirm this protected configuration change
                </label>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={saving || !confirmChecked || !reason.trim()}
                  onClick={saveProtected}
                >
                  Save Protected Changes
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {schema.data && (
        <details className="panel">
          <summary>Editable / Protected Prefix Rules</summary>
          <pre className="code-block">
            {JSON.stringify({ editable: schema.data.editable, protected: schema.data.protected }, null, 2)}
          </pre>
        </details>
      )}

      {revisions.data && (
        <div className="panel">
          <h3>Recent Revisions ({revisions.data.items.length})</h3>
          {revisions.data.items.length === 0 ? (
            <p className="muted">No config edits recorded yet.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Diff</th>
                </tr>
              </thead>
              <tbody>
                {revisions.data.items.map((r) => (
                  <tr key={r.id}>
                    <td>#{r.id}</td>
                    <td className="muted">{r.ts}</td>
                    <td>{r.actor}</td>
                    <td>
                      <code>{JSON.stringify(r.diff)}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
