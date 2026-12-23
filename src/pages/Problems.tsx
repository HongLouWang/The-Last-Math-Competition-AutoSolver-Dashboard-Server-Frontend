import { useMemo, useState } from "react";
import { Pager } from "../components/Pager";
import { StatusBadge } from "../components/StatusBadge";
import type { Paged, ProblemListItem } from "../types";
import { useApi } from "../useApi";

const LIMIT = 50;

export function ProblemsPage() {
  const [localStatus, setLocalStatus] = useState("");
  const [upstreamStatus, setUpstreamStatus] = useState("");
  const [minTriage, setMinTriage] = useState("");
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);

  const path = useMemo(() => {
    const params = new URLSearchParams();
    params.set("limit", String(LIMIT));
    params.set("offset", String(offset));
    if (localStatus) params.set("local_status", localStatus);
    if (upstreamStatus) params.set("upstream_status", upstreamStatus);
    if (minTriage) params.set("min_triage", minTriage);
    if (q.trim()) params.set("q", q.trim());
    return `problems?${params.toString()}`;
  }, [localStatus, upstreamStatus, minTriage, q, offset]);

  const { data, error, loading, reload } = useApi<Paged<ProblemListItem>>(path);

  return (
    <section className="page">
      <div className="page-header">
        <h2>Problems & Triage</h2>
        <button type="button" onClick={reload}>
          Refresh
        </button>
      </div>

      <div className="filters-row">
        <select
          aria-label="Local status"
          value={localStatus}
          onChange={(e) => {
            setLocalStatus(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All local statuses</option>
          <option value="available">available</option>
          <option value="in_progress">in_progress</option>
          <option value="ready_to_submit">ready_to_submit</option>
          <option value="submitted">submitted</option>
          <option value="merged">merged</option>
          <option value="pr_closed">pr_closed</option>
          <option value="resubmit_exhausted">resubmit_exhausted</option>
          <option value="unprovable">unprovable</option>
          <option value="solved_upstream">solved_upstream</option>
        </select>

        <select
          aria-label="Upstream status"
          value={upstreamStatus}
          onChange={(e) => {
            setUpstreamStatus(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All upstream statuses</option>
          <option value="open">open</option>
          <option value="proven">proven</option>
          <option value="disproven">disproven</option>
        </select>

        <input
          type="number"
          step="0.05"
          min="0"
          max="1"
          aria-label="Min triage"
          placeholder="Min triage (0-1)"
          value={minTriage}
          onChange={(e) => {
            setMinTriage(e.target.value);
            setOffset(0);
          }}
        />

        <input
          type="search"
          aria-label="Search problems"
          placeholder="Search id or statement…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOffset(0);
          }}
        />
      </div>

      {error && (
        <p className="error-banner" role="alert">
          {error.detail || error.code}
        </p>
      )}
      {loading && !data && <p className="muted">Loading problems…</p>}

      {data && (
        <div className="panel">
          {data.items.length === 0 ? (
            <p className="muted">No problems match the current filter.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Local</th>
                  <th>Upstream</th>
                  <th>Triage Score</th>
                  <th>Difficulty</th>
                  <th>Submissions</th>
                  <th>Limit</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <a href={`#/problems/${p.id}`}>{p.id}</a>
                    </td>
                    <td>
                      <StatusBadge value={p.local_status} />
                    </td>
                    <td>
                      <StatusBadge value={p.upstream_status} />
                    </td>
                    <td>{p.triage_score !== null ? p.triage_score.toFixed(2) : "-"}</td>
                    <td className="muted">{String(p.triage_notes?.est_difficulty ?? "-")}</td>
                    <td>{p.submissions}</td>
                    <td className="muted">{p.rework_max_submissions ?? "default"}</td>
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
