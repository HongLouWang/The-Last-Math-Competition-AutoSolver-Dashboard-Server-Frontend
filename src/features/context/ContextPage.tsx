import { ArrowUpRight, Search } from "lucide-react";
import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useHashRoute } from "../../app/router";
import { Button } from "../../components/ui/Button";
import { Card, CardBody } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/I18nContext";
import type { CtxSearchHit, CtxSearchPayload } from "../../types";

const AGENT_OPTIONS = ["zcode", "agy", "codex"] as const;
const KIND_OPTIONS = ["thinking", "text", "tool_call", "tool_result"] as const;

/**
 * Safely splits `<<...>>` highlight markers produced by FTS snippets into `<mark>` JSX nodes
 * without interpreting any HTML in the underlying text.
 */
export function renderHighlightedSnippet(snippet: string): ReactNode[] {
  const parts = snippet.split(/(<<.*?>>)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("<<") && part.endsWith(">>") && part.length > 4) {
      const inner = part.slice(2, -2);
      return (
        <mark
          key={idx}
          className="rounded bg-[var(--status-warn-bg)] px-0.5 text-[var(--status-warn-fg)] font-semibold"
        >
          {inner}
        </mark>
      );
    }
    return part;
  });
}

export function ContextPage() {
  const { t } = useI18n();
  const { searchParams, setQueryParams } = useHashRoute();

  const initialQ = searchParams.get("q") || "";
  const initialProblemId = searchParams.get("problem_id") || "";
  const initialTaskId = searchParams.get("task_id") || "";
  const initialAgent = searchParams.get("agent") || "";
  const initialKind = searchParams.get("kind") || "";

  const [q, setQ] = useState(initialQ);
  const [problemId, setProblemId] = useState(initialProblemId);
  const [taskId, setTaskId] = useState(initialTaskId);
  const [agent, setAgent] = useState(initialAgent);
  const [kind, setKind] = useState(initialKind);

  const [hits, setHits] = useState<CtxSearchHit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const executeSearch = useCallback(
    async (params: { q: string; problem_id: string; task_id: string; agent: string; kind: string }) => {
      const trimmedQ = params.q.trim();
      if (!trimmedQ) {
        setHits(null);
        setError(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams();
        sp.set("q", trimmedQ);
        if (params.problem_id.trim()) sp.set("problem_id", params.problem_id.trim());
        if (params.task_id.trim()) sp.set("task_id", params.task_id.trim());
        if (params.agent) sp.set("agent", params.agent);
        if (params.kind) sp.set("kind", params.kind);
        const res = await api<CtxSearchPayload>("GET", `ctx/search?${sp.toString()}`);
        setHits(Array.isArray(res?.items) ? res.items : []);
      } catch (err) {
        const msg = err instanceof ApiError ? err.detail || err.code : String(err);
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Automatically execute search on initial load if ?q=... is already present in hash
  useEffect(() => {
    if (initialQ.trim()) {
      void executeSearch({
        q: initialQ,
        problem_id: initialProblemId,
        task_id: initialTaskId,
        agent: initialAgent,
        kind: initialKind,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setQueryParams(
      {
        q: q.trim() || null,
        problem_id: problemId.trim() || null,
        task_id: taskId.trim() || null,
        agent: agent || null,
        kind: kind || null,
      },
      true
    );
    void executeSearch({ q, problem_id: problemId, task_id: taskId, agent, kind });
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Search className="h-5 w-5 text-[var(--accent-info)]" />
        <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">
          {t("context.title")}
        </h1>
      </div>

      <Card>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="ctx-search-q"
                className="text-[12px] font-medium text-[var(--fg-secondary)]"
              >
                {t("context.searchLabel")}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="ctx-search-q"
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={t("context.searchPlaceholder")}
                  className="h-9 flex-1 min-w-[220px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                />
                <Button type="submit" variant="primary" disabled={loading || !q.trim()}>
                  <Search className="h-3.5 w-3.5" />
                  {t("context.searchButton")}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="ctx-filter-problem"
                  className="text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--fg-muted)]"
                >
                  {t("context.filterProblemId")}
                </label>
                <input
                  id="ctx-filter-problem"
                  type="text"
                  value={problemId}
                  onChange={(e) => setProblemId(e.target.value)}
                  placeholder="00000000001"
                  className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="ctx-filter-task"
                  className="text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--fg-muted)]"
                >
                  {t("context.filterTaskId")}
                </label>
                <input
                  id="ctx-filter-task"
                  type="text"
                  value={taskId}
                  onChange={(e) => setTaskId(e.target.value)}
                  placeholder="UUID"
                  className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="ctx-filter-agent"
                  className="text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--fg-muted)]"
                >
                  {t("context.filterAgent")}
                </label>
                <select
                  id="ctx-filter-agent"
                  value={agent}
                  onChange={(e) => setAgent(e.target.value)}
                  className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                >
                  <option value="">{t("common.all")}</option>
                  {AGENT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="ctx-filter-kind"
                  className="text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--fg-muted)]"
                >
                  {t("context.filterKind")}
                </label>
                <select
                  id="ctx-filter-kind"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
                >
                  <option value="">{t("common.all")}</option>
                  {KIND_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </form>
        </CardBody>
      </Card>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-2.5 text-[13px] text-[var(--status-err-fg)]"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <Card className="p-4 flex flex-col gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </Card>
      ) : hits === null ? (
        <Card className="px-4 py-8 text-center text-[13px] text-[var(--fg-secondary)]">
          {t("context.emptyPrompt")}
        </Card>
      ) : hits.length === 0 ? (
        <Card className="px-4 py-8 text-center text-[13px] text-[var(--fg-secondary)]">
          {t("context.emptyResults")}
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {hits.map((hit) => (
            <Card key={`${hit.run_id}-${hit.step_idx}`}>
              <CardBody className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono-tabular">
                    <span className="font-semibold text-[var(--fg-primary)]">#{hit.run_id}</span>
                    <span className="text-[var(--fg-muted)]">step {hit.step_idx}</span>
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] text-[var(--fg-secondary)]">
                      {hit.agent}
                    </span>
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] text-[var(--fg-secondary)]">
                      {hit.role}
                    </span>
                    <span className="rounded border border-[var(--status-info-fg)]/30 bg-[var(--status-info-bg)] px-1.5 py-0.5 text-[11px] text-[var(--status-info-fg)]">
                      {hit.kind}
                    </span>
                    {hit.round_n != null ? (
                      <span className="text-[var(--fg-muted)]">R{hit.round_n}</span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[12px] font-mono-tabular">
                    {hit.problem_id ? (
                      <a
                        href={`#/problems/${hit.problem_id}`}
                        className="text-[var(--accent-info)] hover:underline no-underline"
                      >
                        {hit.problem_id}
                      </a>
                    ) : null}
                    {hit.task_id ? (
                      <a
                        href={`#/tasks/${hit.task_id}?tab=trace&run=${hit.run_id}&step=${hit.step_idx}`}
                        className="inline-flex items-center gap-1 text-[var(--accent-info)] hover:underline no-underline font-sans font-medium"
                      >
                        <span>{t("context.openInTrace")}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>
                </div>

                <p className="m-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[12px] leading-5 text-[var(--fg-primary)] whitespace-pre-wrap break-words">
                  {renderHighlightedSnippet(hit.snippet)}
                </p>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
