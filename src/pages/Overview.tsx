import { useEffect, useState } from "react";
import { ApiError, api, fetchHealthz } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import type { HealthPayload, QuotaPayload, StatusPayload } from "../types";
import { useApi } from "../useApi";

export function OverviewPage() {
  const status = useApi<StatusPayload>("status", 10_000);
  const quota = useApi<QuotaPayload>("quota", 30_000);
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [pauseBusy, setPauseBusy] = useState(false);
  const [actionErr, setActionErr] = useState<string | null>(null);

  useEffect(() => {
    fetchHealthz()
      .then((r) => (r.ok ? (r.json() as Promise<HealthPayload>) : null))
      .then((h) => setHealth(h))
      .catch(() => setHealth(null));
  }, []);

  async function setPause(level: "none" | "drain" | "stop") {
    setPauseBusy(true);
    setActionErr(null);
    try {
      await api("POST", "pause", { level });
      status.reload();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.detail || err.code : String(err));
    } finally {
      setPauseBusy(false);
    }
  }

  return (
    <section className="page">
      <div className="page-header">
        <h2>Overview</h2>
        <div className="action-row">
          <button type="button" onClick={status.reload}>
            Refresh
          </button>
          {(["none", "drain", "stop"] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={status.data?.effective_pause === lvl ? "btn-primary" : ""}
              disabled={pauseBusy}
              onClick={() => setPause(lvl)}
            >
              Pause: {lvl}
            </button>
          ))}
        </div>
      </div>

      {actionErr && (
        <p className="error-banner" role="alert">
          {actionErr}
        </p>
      )}
      {status.error && (
        <p className="error-banner" role="alert">
          Failed to load status: {status.error.detail || status.error.code}
        </p>
      )}

      {status.data && (
        <>
          <div className="cards-grid">
            <div className="card">
              <h3>Control State</h3>
              <p>
                Effective pause: <StatusBadge value={status.data.effective_pause} />
              </p>
              <p className="muted">
                dry_run: <strong>{String(status.data.dry_run)}</strong> · config: {status.data.config_pause} · redis:{" "}
                {status.data.redis_pause}
              </p>
            </div>
            <div className="card">
              <h3>Problems</h3>
              <div className="kv-wrap">
                {Object.entries(status.data.problems).map(([k, v]) => (
                  <span key={k} className="kv-pill">
                    <StatusBadge value={k} /> {v}
                  </span>
                ))}
                {Object.keys(status.data.problems).length === 0 && <span className="muted">No problems synced</span>}
              </div>
            </div>
            <div className="card">
              <h3>Tasks</h3>
              <div className="kv-wrap">
                {Object.entries(status.data.tasks).map(([k, v]) => (
                  <span key={k} className="kv-pill">
                    <StatusBadge value={k} /> {v}
                  </span>
                ))}
                {Object.keys(status.data.tasks).length === 0 && <span className="muted">No tasks yet</span>}
              </div>
            </div>
            <div className="card">
              <h3>Dashboard Backend</h3>
              {health ? (
                <p className="muted">
                  Service: <strong>{health.status}</strong> · Redis:{" "}
                  {health.redis?.ok ? "connected" : "disconnected"}
                </p>
              ) : (
                <p className="muted">Health probe unavailable</p>
              )}
            </div>
          </div>

          <div className="panel">
            <h3>Active / Unfinished Tasks ({status.data.running.length})</h3>
            {status.data.running.length === 0 ? (
              <p className="muted">No active tasks.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Problem</th>
                    <th>State</th>
                    <th>Round</th>
                    <th>Alive</th>
                    <th>Pause Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {status.data.running.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <a href={`#/tasks/${t.id}`}>{t.id.slice(0, 8)}</a>
                      </td>
                      <td>
                        <a href={`#/problems/${t.problem_id}`}>{t.problem_id}</a>
                      </td>
                      <td>
                        <StatusBadge value={t.state} />
                      </td>
                      <td>{t.round}</td>
                      <td>{t.alive ? "yes" : "no"}</td>
                      <td className="muted">{t.pause_reason || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {quota.data && (
        <div className="panel">
          <h3>Quota ({quota.data.mode})</h3>
          {quota.data.roles && (
            <div className="cards-grid">
              {Object.entries(quota.data.roles).map(([role, info]) => (
                <div key={role} className="card">
                  <h4>
                    {role} ({info.provider})
                  </h4>
                  <p>
                    <StatusBadge value={info.ok ? "ok" : "failed"} /> {info.reason || info.error || ""}
                  </p>
                </div>
              ))}
            </div>
          )}
          {quota.data.slots && (
            <p className="muted">
              Healthy slots:{" "}
              {Object.entries(quota.data.slots)
                .map(([k, v]) => `${k}=${v}`)
                .join(" · ")}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
