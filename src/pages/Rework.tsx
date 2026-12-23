import { useEffect, useState } from "react";
import { ApiError, api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import type { Paged, ReworkSettingsPayload, SubmissionSummary } from "../types";
import { useApi } from "../useApi";

export function ReworkPage() {
  const rework = useApi<ReworkSettingsPayload>("rework/settings");
  const prs = useApi<Paged<SubmissionSummary>>("prs?limit=50");

  const [enabled, setEnabled] = useState(true);
  const [mode, setMode] = useState<string>("manual");
  const [detect, setDetect] = useState<"closed" | "changes_requested" | "both">("closed");
  const [strategy, setStrategy] = useState<"new_pr" | "update_or_new" | "reopen">("new_pr");
  const [maxSubs, setMaxSubs] = useState(10);
  const [pollMin, setPollMin] = useState(10);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (rework.data) {
      const s = rework.data.settings;
      setEnabled(s.enabled);
      setMode(s.mode ?? "");
      setDetect(s.detect);
      setStrategy(s.resubmit_strategy);
      setMaxSubs(s.max_submissions_per_problem);
      setPollMin(s.poll_minutes);
    }
  }, [rework.data]);

  async function saveSettings() {
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await api("PUT", "config", {
        patch: {
          "rework.enabled": enabled,
          "rework.mode": mode === "" ? null : mode,
          "rework.detect": detect,
          "rework.resubmit_strategy": strategy,
          "rework.max_submissions_per_problem": Number(maxSubs),
          "rework.poll_minutes": Number(pollMin),
        },
      });
      setMsg("Rework settings saved.");
      rework.reload();
    } catch (e) {
      setErr(e instanceof ApiError ? `${e.code}: ${e.detail}` : String(e));
    } finally {
      setSaving(false);
    }
  }

  async function unlockProblem(problemId: string) {
    setMsg(null);
    setErr(null);
    try {
      await api("POST", `problems/${problemId}/rework/unlock`, {});
      setMsg(`Unlocked problem ${problemId}`);
      rework.reload();
      prs.reload();
    } catch (e) {
      setErr(e instanceof ApiError ? `${e.code}: ${e.detail}` : String(e));
    }
  }

  const rejectedPrs = (prs.data?.items ?? []).filter((p) => p.rejection != null);

  return (
    <section className="page">
      <div className="page-header">
        <h2>PR Rework Settings</h2>
        <button type="button" className="btn-primary" disabled={saving || !rework.data} onClick={saveSettings}>
          {saving ? "Saving…" : "Save Rework Settings"}
        </button>
      </div>

      {msg && <p className="ok-banner">{msg}</p>}
      {err && (
        <p className="error-banner" role="alert">
          {err}
        </p>
      )}
      {rework.error && (
        <p className="error-banner" role="alert">
          {rework.error.detail || rework.error.code}
        </p>
      )}

      {rework.data && (
        <div className="panel">
          <h3>Service Policy (runs inside AutoResolver)</h3>
          <div className="form-grid">
            <label className="form-row">
              <span>Enabled</span>
              <input type="checkbox" aria-label="Rework enabled" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            </label>
            <label className="form-row">
              <span>Approval Mode</span>
              <select aria-label="Rework approval mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="">Follow submit.mode</option>
                <option value="manual">manual</option>
                <option value="auto">auto</option>
              </select>
            </label>
            <label className="form-row">
              <span>Rejection Detection</span>
              <select
                aria-label="Rejection detection"
                value={detect}
                onChange={(e) => setDetect(e.target.value as "closed" | "changes_requested" | "both")}
              >
                <option value="closed">closed</option>
                <option value="changes_requested">changes_requested</option>
                <option value="both">both</option>
              </select>
            </label>
            <label className="form-row">
              <span>Resubmit Strategy</span>
              <select
                aria-label="Resubmit strategy"
                value={strategy}
                onChange={(e) => setStrategy(e.target.value as "new_pr" | "update_or_new" | "reopen")}
              >
                <option value="new_pr">new_pr</option>
                <option value="update_or_new">update_or_new</option>
                <option value="reopen">reopen</option>
              </select>
            </label>
            <label className="form-row">
              <span>Max Submissions / Problem</span>
              <input
                type="number"
                min="1"
                aria-label="Max submissions per problem"
                value={maxSubs}
                onChange={(e) => setMaxSubs(Number(e.target.value))}
              />
            </label>
            <label className="form-row">
              <span>Poll Interval (min)</span>
              <input
                type="number"
                min="1"
                aria-label="Rework poll minutes"
                value={pollMin}
                onChange={(e) => setPollMin(Number(e.target.value))}
              />
            </label>
          </div>
          <div className="kv-wrap" style={{ marginTop: "1rem" }}>
            {Object.entries(rework.data.rejections).map(([k, v]) => (
              <span key={k} className="kv-pill">
                <StatusBadge value={k} /> {v}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="panel">
        <h3>Tracked Rejections ({rejectedPrs.length})</h3>
        {rejectedPrs.length === 0 ? (
          <p className="muted">No rejected PRs recorded.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Problem</th>
                <th>PR</th>
                <th>Status</th>
                <th>Category</th>
                <th>Summary</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rejectedPrs.map((pr) => (
                <tr key={pr.id}>
                  <td>
                    <a href={`#/problems/${pr.problem_id}`}>{pr.problem_id}</a>
                  </td>
                  <td>#{pr.pr_number ?? pr.id}</td>
                  <td>
                    <StatusBadge value={pr.rejection?.status} />
                  </td>
                  <td>{pr.rejection?.category || "-"}</td>
                  <td className="muted">{pr.rejection?.summary || "-"}</td>
                  <td>
                    {pr.rejection?.status === "exhausted" && pr.problem_id && (
                      <button type="button" onClick={() => unlockProblem(pr.problem_id!)}>
                        Unlock
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
