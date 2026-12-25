import { Activity, Pause, Play, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { useDebouncedValue, useHashRoute } from "../../app/router";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { Pager } from "../../components/Pager";
import { Button } from "../../components/ui/Button";
import { Card, CardBody } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { useI18n } from "../../i18n/I18nContext";
import type { AuditLogItem, AuditLogsPayload, EventItem, EventsListPayload } from "../../types";

export type EventCategory = "all" | "transitions" | "accounts" | "prs_sync" | "audit_ctl" | "errors";

const VALID_CATEGORIES = new Set<EventCategory>([
  "all",
  "transitions",
  "accounts",
  "prs_sync",
  "audit_ctl",
  "errors",
]);

function parseCategory(raw: string | null): EventCategory {
  if (raw && VALID_CATEGORIES.has(raw as EventCategory)) {
    return raw as EventCategory;
  }
  return "all";
}

export function classifyEventCategory(type: string): Exclude<EventCategory, "all"> {
  if (type.startsWith("ctl_")) return "audit_ctl";
  if (type.startsWith("account_") || type === "resume_deferred" || type === "task_account_rebound") {
    return "accounts";
  }
  if (type.includes("failed") || type.includes("unparseable") || type === "unprovable") {
    return "errors";
  }
  if (
    type.startsWith("pr_") ||
    type.startsWith("rework_") ||
    type.startsWith("upstream_") ||
    type.startsWith("statement_") ||
    type.startsWith("triage_")
  ) {
    return "prs_sync";
  }
  return "transitions";
}

export function eventCategoryTone(cat: Exclude<EventCategory, "all">): string {
  switch (cat) {
    case "audit_ctl":
      return "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-fg)]/30";
    case "accounts":
      return "bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)] border-[var(--status-warn-fg)]/30";
    case "errors":
      return "bg-[var(--status-err-bg)] text-[var(--status-err-fg)] border-[var(--status-err-fg)]/30";
    case "prs_sync":
      return "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-fg)]/30";
    default:
      return "bg-[var(--status-muted-bg)] text-[var(--status-muted-fg)] border-[var(--border-subtle)]";
  }
}

export function formatEventTs(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").slice(0, 19) + "Z";
}

function formatVal(v: unknown): string {
  if (v === null) return "null";
  if (v === undefined) return "undefined";
  if (typeof v === "string") return v.length > 64 ? `${v.slice(0, 61)}…` : v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  const s = JSON.stringify(v);
  return s.length > 64 ? `${s.slice(0, 61)}…` : s;
}

function formatAuditDetail(detail: string | Record<string, unknown> | null | undefined): string {
  if (detail === null || detail === undefined) return "-";
  if (typeof detail === "string") return detail || "-";
  const entries = Object.entries(detail);
  if (entries.length === 0) return "-";
  return JSON.stringify(detail);
}

const MAX_BUFFER = 500;
const AUDIT_LIMIT = 50;

export function ActivityPage() {
  const { t } = useI18n();
  const { searchParams, setQueryParams } = useHashRoute();

  const rawTab = searchParams.get("tab");
  const activeTab = rawTab === "audit" ? "audit" : "events";

  const urlCategory = parseCategory(searchParams.get("cat"));
  const urlQuery = searchParams.get("q") || "";

  const [category, setCategory] = useState<EventCategory>(urlCategory);
  const [entityQuery, setEntityQuery] = useState(urlQuery);
  const [liveTail, setLiveTail] = useState(true);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cursorRef = useRef<number>(0);

  // Audit Log tab state
  const [auditMethod, setAuditMethod] = useState("");
  const [auditStatus, setAuditStatus] = useState("");
  const [auditQuery, setAuditQuery] = useState("");
  const [auditOffset, setAuditOffset] = useState(0);
  const debouncedAuditQuery = useDebouncedValue(auditQuery, 200);

  useEffect(() => {
    setCategory(urlCategory);
  }, [urlCategory]);

  useEffect(() => {
    setEntityQuery(urlQuery);
  }, [urlQuery]);

  const fetchIncremental = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await api<EventsListPayload>(
        "GET",
        `events?after_id=${cursorRef.current}&limit=100`
      );
      setError(null);
      const items = Array.isArray(res?.items) ? res.items : [];
      if (items.length > 0) {
        if (typeof res.next_after_id === "number") {
          cursorRef.current = res.next_after_id;
        } else {
          cursorRef.current = Math.max(cursorRef.current, ...items.map((e) => e.id));
        }
        setEvents((prev) => {
          const seen = new Set(prev.map((e) => e.id));
          const merged = [...prev, ...items.filter((e) => !seen.has(e.id))];
          merged.sort((a, b) => b.id - a.id);
          return merged.slice(0, MAX_BUFFER);
        });
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.detail || err.code : String(err);
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchIncremental(true);
  }, [fetchIncremental]);

  useEffect(() => {
    if (!liveTail || activeTab !== "events") return;
    const id = window.setInterval(() => {
      if (!document.hidden) void fetchIncremental(false);
    }, 8_000);
    return () => window.clearInterval(id);
  }, [liveTail, activeTab, fetchIncremental]);

  const auditPath = useMemo(() => {
    if (activeTab !== "audit") return null;
    const sp = new URLSearchParams();
    sp.set("limit", String(AUDIT_LIMIT));
    sp.set("offset", String(auditOffset));
    if (auditMethod) sp.set("method", auditMethod);
    const trimmedStatus = auditStatus.trim();
    if (trimmedStatus && /^\d+$/.test(trimmedStatus)) sp.set("status", trimmedStatus);
    const trimmedQ = debouncedAuditQuery.trim();
    if (trimmedQ) sp.set("q", trimmedQ);
    return `audit-logs?${sp.toString()}`;
  }, [activeTab, auditOffset, auditMethod, auditStatus, debouncedAuditQuery]);

  const auditRes = useResource<AuditLogsPayload>(auditPath);

  useEffect(() => {
    const onRefresh = () => {
      if (activeTab === "audit") {
        auditRes.reload();
      } else {
        void fetchIncremental(false);
      }
    };
    window.addEventListener("tlmc:refresh", onRefresh);
    return () => window.removeEventListener("tlmc:refresh", onRefresh);
  }, [activeTab, fetchIncremental, auditRes]);

  const filtered = useMemo(() => {
    const needle = entityQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (category !== "all" && classifyEventCategory(ev.type) !== category) return false;
      if (!needle) return true;
      return (
        ev.type.toLowerCase().includes(needle) ||
        (ev.problem_id || "").toLowerCase().includes(needle) ||
        (ev.task_id || "").toLowerCase().includes(needle) ||
        JSON.stringify(ev.payload ?? {}).toLowerCase().includes(needle)
      );
    });
  }, [events, category, entityQuery]);

  const categories: Array<{ id: EventCategory; label: string }> = [
    { id: "all", label: t("activity.catAll") },
    { id: "transitions", label: t("activity.catTransitions") },
    { id: "accounts", label: t("activity.catAccounts") },
    { id: "prs_sync", label: t("activity.catPrsSync") },
    { id: "audit_ctl", label: t("activity.catAuditCtl") },
    { id: "errors", label: t("activity.catErrors") },
  ];

  const auditColumns = useMemo<TableColumn<AuditLogItem>[]>(
    () => [
      {
        key: "ts",
        header: t("activity.auditColTs"),
        className: "font-mono-tabular text-[12px] whitespace-nowrap",
        render: (row) => <span>{formatEventTs(row.ts)}</span>,
      },
      {
        key: "session_id",
        header: t("activity.auditColSession"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (row) => <span>{row.session_id ?? "-"}</span>,
      },
      {
        key: "method",
        header: t("activity.auditColMethod"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (row) => (
          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-semibold">
            {row.method}
          </span>
        ),
      },
      {
        key: "path",
        header: t("activity.auditColPath"),
        className: "font-mono-tabular text-[12px]",
        render: (row) => <span>{row.path}</span>,
      },
      {
        key: "status",
        header: t("activity.auditColStatus"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (row) => (
          <span
            className={[
              "inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-semibold",
              row.status >= 400
                ? "border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] text-[var(--status-err-fg)]"
                : "border-[var(--status-ok-fg)]/30 bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]",
            ].join(" ")}
          >
            {row.status}
          </span>
        ),
      },
      {
        key: "detail",
        header: t("activity.auditColDetail"),
        className: "max-w-[360px] font-mono text-[12px]",
        render: (row) => (
          <span className="text-[var(--fg-secondary)] break-all">{formatAuditDetail(row.detail)}</span>
        ),
      },
    ],
    [t]
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-[var(--accent-info)]" />
          <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">
            {t("activity.title")}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === "events" ? (
            <Button
              variant={liveTail ? "primary" : "secondary"}
              size="sm"
              aria-pressed={liveTail}
              onClick={() => setLiveTail((v) => !v)}
            >
              {liveTail ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {liveTail ? t("activity.liveTailOn") : t("activity.liveTailOff")}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (activeTab === "audit") auditRes.reload();
              else void fetchIncremental(false);
            }}
            disabled={activeTab === "audit" ? auditRes.isRefreshing : refreshing}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${(activeTab === "audit" ? auditRes.isRefreshing : refreshing) ? "animate-spin" : ""}`}
            />
            {t("telemetry.refresh")}
          </Button>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          setQueryParams({ tab: next === "audit" ? "audit" : null }, true);
        }}
      >
        <TabsList>
          <TabsTrigger value="events">{t("activity.tabEvents")}</TabsTrigger>
          <TabsTrigger value="audit">{t("activity.tabAudit")}</TabsTrigger>
        </TabsList>

        <TabsContent value="events" className="pt-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("activity.filterCategory")}>
              {categories.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCategory(cat.id);
                      setQueryParams({ cat: cat.id === "all" ? null : cat.id }, true);
                    }}
                    className={[
                      "h-7 rounded-md border px-2.5 text-[12px] leading-4 font-medium transition-colors cursor-pointer",
                      active
                        ? "border-[var(--accent-info)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]",
                    ].join(" ")}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-muted)]" />
              <input
                type="search"
                aria-label={t("activity.filterEntity")}
                placeholder={t("activity.filterEntity")}
                value={entityQuery}
                onChange={(e) => {
                  const v = e.target.value;
                  setEntityQuery(v);
                  setQueryParams({ q: v.trim() || null }, true);
                }}
                className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-3 text-[13px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
              />
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-2.5 text-[13px] text-[var(--status-err-fg)]"
            >
              {error}
            </div>
          ) : null}

          {loading && events.length === 0 ? (
            <Card className="p-4 flex flex-col gap-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              {filtered.length === 0 ? (
                <div className="px-4 py-8 text-center text-[13px] text-[var(--fg-secondary)]">
                  {t("activity.empty")}
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {filtered.map((ev) => {
                    const cat = classifyEventCategory(ev.type);
                    const entries = Object.entries(ev.payload ?? {});
                    return (
                      <div key={ev.id} className="px-4 py-2.5 flex flex-col gap-1.5 hover:bg-[var(--bg-elevated)]/40">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)]">#{ev.id}</span>
                            <span className="font-mono-tabular text-[11px] text-[var(--fg-secondary)]">
                              {formatEventTs(ev.ts)}
                            </span>
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] leading-4 font-mono-tabular font-semibold ${eventCategoryTone(cat)}`}
                            >
                              {ev.type}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono-tabular text-[12px]">
                            {ev.problem_id ? (
                              <a href={`#/problems/${ev.problem_id}`} className="text-[var(--accent-info)] hover:underline no-underline">
                                {ev.problem_id}
                              </a>
                            ) : null}
                            {ev.task_id ? (
                              <a href={`#/tasks/${ev.task_id}`} className="text-[var(--accent-info)] hover:underline no-underline">
                                {ev.task_id.slice(0, 8)}
                              </a>
                            ) : null}
                          </div>
                        </div>
                        {entries.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {entries.map(([k, v]) => (
                              <span
                                key={k}
                                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[var(--fg-secondary)]"
                              >
                                <span className="text-[var(--fg-muted)]">{k}=</span>
                                <span className="text-[var(--fg-primary)]">{formatVal(v)}</span>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}
        </TabsContent>

        <TabsContent value="audit" className="pt-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label={t("activity.auditFilterMethod")}
              value={auditMethod}
              onChange={(e) => {
                setAuditMethod(e.target.value);
                setAuditOffset(0);
              }}
              className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
            >
              <option value="">{t("common.all")}</option>
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>

            <input
              type="number"
              aria-label={t("activity.auditFilterStatus")}
              placeholder={t("activity.auditFilterStatus")}
              value={auditStatus}
              onChange={(e) => {
                setAuditStatus(e.target.value);
                setAuditOffset(0);
              }}
              className="h-8 w-28 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
            />

            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-muted)]" />
              <input
                type="search"
                aria-label={t("activity.auditFilterSearch")}
                placeholder={t("activity.auditFilterSearch")}
                value={auditQuery}
                onChange={(e) => {
                  setAuditQuery(e.target.value);
                  setAuditOffset(0);
                }}
                className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-3 text-[13px] text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
              />
            </div>
          </div>

          {auditRes.error ? (
            <div
              role="alert"
              className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-2.5 text-[13px] text-[var(--status-err-fg)]"
            >
              {auditRes.error.detail || auditRes.error.code}
            </div>
          ) : null}

          {auditRes.initialLoading && !auditRes.data ? (
            <Card className="p-4 flex flex-col gap-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-10 w-full" />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <CardBody className="p-0">
                <ResponsiveTable
                  rows={auditRes.data?.items ?? []}
                  rowKey={(row) => row.id}
                  columns={auditColumns}
                  emptyMessage={t("activity.auditEmpty")}
                  renderMobileCard={(row) => (
                    <div className="flex flex-col gap-1.5 text-[12px]">
                      <div className="flex items-center justify-between gap-2 font-mono-tabular">
                        <span className="font-semibold">
                          {row.method} {row.status}
                        </span>
                        <span className="text-[var(--fg-muted)]">{formatEventTs(row.ts)}</span>
                      </div>
                      <div className="font-mono-tabular text-[var(--fg-primary)] break-all">{row.path}</div>
                      <div className="font-mono text-[var(--fg-secondary)] break-all">
                        {formatAuditDetail(row.detail)}
                      </div>
                    </div>
                  )}
                />
                <div className="px-4 pb-3">
                  <Pager
                    offset={auditOffset}
                    limit={AUDIT_LIMIT}
                    total={auditRes.data?.total ?? 0}
                    onChange={setAuditOffset}
                  />
                </div>
              </CardBody>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}
