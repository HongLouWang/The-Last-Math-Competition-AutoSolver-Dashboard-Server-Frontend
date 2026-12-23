import { useState } from "react";
import { ApiError, api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import type { ProblemDetailPayload } from "../types";
import { useApi } from "../useApi";

export function ProblemDetailPage({ id }: { id: string }) {
  const { data, error, loading, reload } = useApi<ProblemDetailPayload>(`problems/${id}`);
  const [limitInput, setLimitInput] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function runAction(label: string, fn: () => Promise<unknown>) {
    setMsg(null);
    setErr(null);
    try {
      await fn();
      setMsg(`${label} succeeded`);
      reload();
    } catch (e) {
      setErr(e instanceof ApiError ? e.detail || e.code : String(e));
    }
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <a href="#/problems" className="muted">
            ← Problems
          </a>
          <h2>Problem {id}</h2>
        </div>
        <div className="action-row">
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Reset problem ${id} to available?`)) {
                runAction("Reset", () => api("POST", `problems/${id}/reset`, {}));
              }
            }}
          >
            Reset Problem
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => runAction("Unlock rework", () => api("POST", `problems/${id}/rework/unlock`, {}))}
          >
            Unlock Rework
          </button>
        </div>
      </div>

      {msg && <p className="ok-banner">{msg}</p>}
      {err && (
        <p className="error-banner" role="alert">
          {err}
        </p>
      )}
      {error && (
        <p className="error-banner" role="alert">
          {error.detail || error.code}
        </p>
      )}
      {loading && !data && <p className="muted">Loading problem…</p>}

      {data && (
        <>
          <div className="cards-grid">
            <div className="card">
              <h3>Status</h3>
              <p>
                Local: <StatusBadge value={data.local_status} /> · Upstream: <StatusBadge value={data.upstream_status} />
              </p>
              <p className="muted">
                Triage score: <strong>{data.triage_score ?? "-"}</strong> · Effective rework limit:{" "}
                <strong>{data.effective_rework_limit}</strong>
              </p>
            </div>
            <div className="card">
              <h3>Per-Problem Submission Limit</h3>
              <div className="action-row">
                <input
                  type="number"
                  min="1"
                  placeholder={String(data.rework_max_submissions ?? data.effective_rework_limit)}
                  value={limitInput}
                  onChange={(e) => setLimitInput(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = limitInput.trim() === "" ? null : Number(limitInput);
                    runAction("Set limit", () => api("PUT", `problems/${id}/rework/limit`, { limit: parsed }));
                  }}
                >
                  Save Limit
                </button>
              </div>
            </div>
          </div>

          <div className="panel">
            <h3>Statement {data.statement_truncated ? "(truncated)" : ""}</h3>
            <pre className="code-block">{data.statement_md}</pre>
          </div>

          {data.triage_notes && (
            <div className="panel">
              <h3>Triage Notes</h3>
              <pre className="code-block">{JSON.stringify(data.triage_notes, null, 2)}</pre>
            </div>
          )}

          <div className="panel">
            <h3>Submissions ({data.submissions.length})</h3>
            {data.submissions.length === 0 ? (
              <p className="muted">No submissions yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Attempt</th>
                    <th>PR</th>
                    <th>State</th>
                    <th>Branch</th>
                    <th>Task</th>
                  </tr>
                </thead>
                <tbody>
                  {data.submissions.map((s) => (
                    <tr key={s.id}>
                      <td>#{s.attempt_no}</td>
                      <td>
                        {s.pr_url ? (
                          <a href={s.pr_url} target="_blank" rel="noreferrer">
                            PR #{s.pr_number}
                          </a>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>
                        <StatusBadge value={s.pr_state} />
                      </td>
                      <td className="muted">{s.branch}</td>
                      <td>
                        <a href={`#/tasks/${s.task_id}`}>{s.task_id.slice(0, 8)}</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="panel">
            <h3>Rejections ({data.rejections.length})</h3>
            {data.rejections.length === 0 ? (
              <p className="muted">No rejections recorded.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Kind</th>
                    <th>Category</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rejections.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <StatusBadge value={r.status} />
                      </td>
                      <td>{r.kind}</td>
                      <td>{r.category || "-"}</td>
                      <td>{r.summary || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </section>
  );
}
