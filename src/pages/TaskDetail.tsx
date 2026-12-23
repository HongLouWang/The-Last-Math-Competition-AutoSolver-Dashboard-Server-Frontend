import { useState } from "react";
import { ApiError, api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import type { TaskDetailPayload } from "../types";
import { useApi } from "../useApi";

export function TaskDetailPage({ id }: { id: string }) {
  const { data, error, loading, reload } = useApi<TaskDetailPayload>(`tasks/${id}`, 15_000);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function approve() {
    setMsg(null);
    setErr(null);
    try {
      const res = await api<{ result: string }>("POST", `submissions/${id}/approve`, {});
      setMsg(`Submission approved (${res.result})`);
      reload();
    } catch (e) {
      setErr(e instanceof ApiError ? e.detail || e.code : String(e));
    }
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <a href="#/tasks" className="muted">
            ← Tasks
          </a>
          <h2>Task {id.slice(0, 8)}</h2>
        </div>
        {data?.state === "READY_TO_SUBMIT" && (
          <button type="button" className="btn-primary" onClick={approve}>
            Approve Submission
          </button>
        )}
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
      {loading && !data && <p className="muted">Loading task…</p>}

      {data && (
        <>
          <div className="panel">
            <p>
              Problem: <a href={`#/problems/${data.problem_id}`}>{data.problem_id}</a> · State:{" "}
              <StatusBadge value={data.state} /> · Round: {data.round} · Outcome: {data.outcome || "-"} · Alive:{" "}
              {data.alive ? "yes" : "no"}
            </p>
            {data.pause_reason && <p className="muted">Pause reason: {data.pause_reason}</p>}
            {data.rework_context && (
              <>
                <h4>Rework Context</h4>
                <pre className="code-block">{data.rework_context}</pre>
              </>
            )}
          </div>

          <div className="panel">
            <h3>Rounds ({data.rounds.length})</h3>
            {data.rounds.map((r) => (
              <details key={r.id} className="round-item">
                <summary>
                  Round {r.n} — <StatusBadge value={r.status} /> ({r.reviewer_model || "no reviewer"})
                </summary>
                {r.check_result && (
                  <>
                    <h4>Deterministic Checks</h4>
                    <pre className="code-block">{JSON.stringify(r.check_result, null, 2)}</pre>
                  </>
                )}
                {r.review_verdict && (
                  <>
                    <h4>Reviewer Verdict</h4>
                    <pre className="code-block">{JSON.stringify(r.review_verdict, null, 2)}</pre>
                  </>
                )}
              </details>
            ))}
          </div>

          <div className="panel">
            <h3>Recent Events ({data.events.length})</h3>
            <ul className="event-list">
              {data.events.map((e) => (
                <li key={e.id}>
                  <span className="muted">{e.ts}</span> <strong>{e.type}</strong>{" "}
                  <code>{JSON.stringify(e.payload)}</code>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
