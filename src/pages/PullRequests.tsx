import { useMemo, useState } from "react";
import { api } from "../api/client";
import { Pager } from "../components/Pager";
import { StatusBadge } from "../components/StatusBadge";
import type { Paged, PrDetailPayload, SubmissionSummary } from "../types";
import { useApi } from "../useApi";

const LIMIT = 50;

export function PullRequestsPage() {
  const [stateFilter, setStateFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<PrDetailPayload | null>(null);

  const path = useMemo(() => {
    const p = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
    if (stateFilter) p.set("state", stateFilter);
    return `prs?${p.toString()}`;
  }, [stateFilter, offset]);

  const { data, error, loading, reload } = useApi<Paged<SubmissionSummary>>(path);

  async function inspect(id: number) {
    const detail = await api<PrDetailPayload>("GET", `prs/${id}`);
    setSelected(detail);
  }

  return (
    <section className="page">
      <div className="page-header">
        <h2>Pull Requests</h2>
        <button type="button" onClick={reload}>
          Refresh
        </button>
      </div>

      <div className="filters-row">
        <select
          aria-label="PR state"
          value={stateFilter}
          onChange={(e) => {
            setStateFilter(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All PR states</option>
          <option value="open">open</option>
          <option value="merged">merged</option>
          <option value="closed">closed</option>
          <option value="superseded">superseded</option>
        </select>
      </div>

      {error && (
        <p className="error-banner" role="alert">
          {error.detail || error.code}
        </p>
      )}
      {loading && !data && <p className="muted">Loading pull requests…</p>}

      {data && (
        <div className="panel">
          {data.items.length === 0 ? (
            <p className="muted">No pull requests recorded.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>PR</th>
                  <th>Problem</th>
                  <th>Attempt</th>
                  <th>PR State</th>
                  <th>Comments</th>
                  <th>Rejection</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((pr) => (
                  <tr key={pr.id}>
                    <td>
                      {pr.pr_url ? (
                        <a href={pr.pr_url} target="_blank" rel="noreferrer">
                          #{pr.pr_number}
                        </a>
                      ) : (
                        `sub-${pr.id}`
                      )}
                    </td>
                    <td>
                      <a href={`#/problems/${pr.problem_id}`}>{pr.problem_id}</a>
                    </td>
                    <td>#{pr.attempt_no}</td>
                    <td>
                      <StatusBadge value={pr.pr_state} />
                    </td>
                    <td>{pr.comments_count ?? 0}</td>
                    <td>
                      {pr.rejection ? (
                        <>
                          <StatusBadge value={pr.rejection.status} />{" "}
                          <span className="muted">{pr.rejection.category || ""}</span>
                        </>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      <button type="button" onClick={() => inspect(pr.id)}>
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager offset={offset} limit={LIMIT} total={data.total} onChange={setOffset} />
        </div>
      )}

      {selected && (
        <div className="panel">
          <div className="page-header">
            <h3>
              PR #{selected.pr_number ?? selected.id} — Problem {selected.problem_id}
            </h3>
            <button type="button" onClick={() => setSelected(null)}>
              Close
            </button>
          </div>
          {selected.rejection && (
            <div className="card">
              <h4>
                Rejection: {selected.rejection.category || "unknown"} (<StatusBadge value={selected.rejection.status} />)
              </h4>
              <p>{selected.rejection.summary || "No summary available."}</p>
              {selected.rejection.action_items.length > 0 && (
                <ul>
                  {selected.rejection.action_items.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <h4>Comments & Reviews ({selected.pr_comments.length})</h4>
          {selected.pr_comments.length === 0 ? (
            <p className="muted">No comments cached.</p>
          ) : (
            <ul className="event-list">
              {selected.pr_comments.map((c, idx) => (
                <li key={idx}>
                  <strong>{c.author || "unknown"}</strong> ({c.state || c.type || "comment"}): {c.body}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
