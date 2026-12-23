import { useMemo, useState } from "react";
import { Pager } from "../components/Pager";
import { StatusBadge } from "../components/StatusBadge";
import type { Paged, TaskListItem } from "../types";
import { useApi } from "../useApi";

const LIMIT = 50;

export function TasksPage() {
  const [stateFilter, setStateFilter] = useState("");
  const [offset, setOffset] = useState(0);

  const path = useMemo(() => {
    const p = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
    if (stateFilter) p.set("state", stateFilter);
    return `tasks?${p.toString()}`;
  }, [stateFilter, offset]);

  const { data, error, loading, reload } = useApi<Paged<TaskListItem>>(path, 15_000);

  return (
    <section className="page">
      <div className="page-header">
        <h2>Tasks</h2>
        <button type="button" onClick={reload}>
          Refresh
        </button>
      </div>

      <div className="filters-row">
        <select
          aria-label="Task state"
          value={stateFilter}
          onChange={(e) => {
            setStateFilter(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All states</option>
          {[
            "QUEUED",
            "PROVING",
            "CHECKING",
            "REVIEWING",
            "READY_TO_SUBMIT",
            "SUBMITTED",
            "PAUSED_QUOTA",
            "PAUSED_MANUAL",
            "CRASHED",
            "UNPROVABLE",
            "FAILED_BUDGET",
            "FAILED_CRASH",
            "ABORTED",
          ].map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="error-banner" role="alert">
          {error.detail || error.code}
        </p>
      )}
      {loading && !data && <p className="muted">Loading tasks…</p>}

      {data && (
        <div className="panel">
          {data.items.length === 0 ? (
            <p className="muted">No tasks found.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Problem</th>
                  <th>State</th>
                  <th>Round</th>
                  <th>Model</th>
                  <th>Rework</th>
                  <th>Alive</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((t) => (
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
                    <td className="muted">{t.prover_model || "-"}</td>
                    <td>{t.rework_of_submission_id ? `of #${t.rework_of_submission_id}` : "-"}</td>
                    <td>{t.alive ? "yes" : "no"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager offset={offset} limit={LIMIT} total={data.total} onChange={setOffset} />
        </div>
      )}
    </section>
  );
}
