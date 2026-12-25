import { AlertTriangle, RefreshCw, Server, ShieldOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ApiError, fetchSessions, revokeOtherSessions, revokeSession } from "../../api/client";
import { useResource } from "../../api/useResource";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Pager } from "../../components/Pager";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Skeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type {
  AuthSessionItem,
  AuthSessionsPayload,
  SyncRunItem,
  SyncRunsPayload,
  SystemHealthPayload,
} from "../../types";

function formatTimestamp(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === "") return "-";
  if (typeof val === "number") {
    const ms = val > 1e12 ? val : val * 1000;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toISOString().replace("T", " ").slice(0, 19) + "Z";
  }
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toISOString().replace("T", " ").slice(0, 19) + "Z";
}

function WatermarkBar({ used, total }: { used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.max(0, Math.round((used / total) * 100))) : 0;
  return (
    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
      <div
        className="h-full bg-[var(--accent-info)] transition-[width] duration-200"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function SystemPage() {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const [syncOffset, setSyncOffset] = useState(0);
  const healthRes = useResource<SystemHealthPayload>("system/health");
  const syncRes = useResource<SyncRunsPayload>(`sync-runs?limit=20&offset=${syncOffset}`);
  const sessionsRes = useResource<AuthSessionsPayload>("auth/sessions", { fetcher: fetchSessions });

  const [revokeTarget, setRevokeTarget] = useState<AuthSessionItem | null>(null);
  const [revokeOthersOpen, setRevokeOthersOpen] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);

  useEffect(() => {
    const onGlobalRefresh = () => {
      healthRes.reload();
      syncRes.reload();
      sessionsRes.reload();
    };
    window.addEventListener("tlmc:refresh", onGlobalRefresh);
    return () => window.removeEventListener("tlmc:refresh", onGlobalRefresh);
  }, [healthRes, syncRes, sessionsRes]);

  const anyRefreshing = healthRes.isRefreshing || syncRes.isRefreshing || sessionsRes.isRefreshing;

  function handleRefreshAll() {
    healthRes.reload();
    syncRes.reload();
    sessionsRes.reload();
  }

  async function confirmRevokeSingle() {
    if (!revokeTarget || sessionBusy) return;
    setSessionBusy(true);
    try {
      await revokeSession(revokeTarget.id);
      pushToast({ title: t("toast.sessionRevoked", { id: revokeTarget.id }), tone: "ok" });
      setRevokeTarget(null);
      sessionsRes.reload();
    } catch (err) {
      const msg = err instanceof ApiError ? err.detail || err.code : String(err);
      pushToast({ title: t("toast.actionFailed"), description: msg, tone: "err" });
    } finally {
      setSessionBusy(false);
    }
  }

  async function confirmRevokeOthers() {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      const res = await revokeOtherSessions();
      pushToast({
        title: t("toast.otherSessionsRevoked", { count: res.revoked_count }),
        tone: "ok",
      });
      setRevokeOthersOpen(false);
      sessionsRes.reload();
    } catch (err) {
      const msg = err instanceof ApiError ? err.detail || err.code : String(err);
      pushToast({ title: t("toast.actionFailed"), description: msg, tone: "err" });
    } finally {
      setSessionBusy(false);
    }
  }

  const syncColumns = useMemo<TableColumn<SyncRunItem>[]>(
    () => [
      {
        key: "id",
        header: "ID",
        className: "font-mono-tabular whitespace-nowrap",
        render: (r) => <span>#{r.id}</span>,
      },
      {
        key: "started_at",
        header: t("system.syncStartedAt"),
        className: "font-mono-tabular text-[12px] whitespace-nowrap",
        render: (r) => <span>{formatTimestamp(r.started_at)}</span>,
      },
      {
        key: "upstream_sha",
        header: t("system.syncUpstreamSha"),
        className: "font-mono-tabular text-[12px] whitespace-nowrap",
        render: (r) => (
          <span title={r.upstream_sha ?? undefined}>
            {r.upstream_sha ? r.upstream_sha.slice(0, 10) : "-"}
          </span>
        ),
      },
      {
        key: "new_problems",
        header: t("system.syncNewProblems"),
        align: "right",
        className: "font-mono-tabular",
        render: (r) => <span>{r.new_problems}</span>,
      },
      {
        key: "newly_solved",
        header: t("system.syncNewlySolved"),
        align: "right",
        className: "font-mono-tabular",
        render: (r) => <span>{r.newly_solved}</span>,
      },
      {
        key: "statement_changed",
        header: t("system.syncStatementChanged"),
        align: "right",
        className: "font-mono-tabular",
        render: (r) => <span>{r.statement_changed}</span>,
      },
      {
        key: "foreign_pr_problems",
        header: t("system.syncForeignPrs"),
        align: "right",
        className: "font-mono-tabular",
        render: (r) => <span>{r.foreign_pr_problems}</span>,
      },
      {
        key: "error",
        header: t("system.syncError"),
        className: "max-w-[240px]",
        render: (r) =>
          r.error ? (
            <span className="text-[12px] text-[var(--status-err-fg)] break-words">{r.error}</span>
          ) : (
            <span className="text-[var(--fg-muted)]">-</span>
          ),
      },
    ],
    [t]
  );

  const sessionColumns = useMemo<TableColumn<AuthSessionItem>[]>(
    () => [
      {
        key: "id",
        header: t("system.sessionId"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (s) => <span>#{s.id}</span>,
      },
      {
        key: "ip",
        header: t("system.sessionIp"),
        className: "font-mono-tabular whitespace-nowrap",
        render: (s) => <span>{s.ip}</span>,
      },
      {
        key: "created_at",
        header: t("system.sessionCreatedAt"),
        className: "font-mono-tabular text-[12px] whitespace-nowrap",
        render: (s) => <span>{formatTimestamp(s.created_at)}</span>,
      },
      {
        key: "last_seen_at",
        header: t("system.sessionLastSeen"),
        className: "font-mono-tabular text-[12px] whitespace-nowrap",
        render: (s) => <span>{formatTimestamp(s.last_seen_at)}</span>,
      },
      {
        key: "expires_at",
        header: t("system.sessionExpiresAt"),
        className: "font-mono-tabular text-[12px] whitespace-nowrap",
        render: (s) => <span>{formatTimestamp(s.expires_at)}</span>,
      },
      {
        key: "status",
        header: t("system.sessionStatus"),
        render: (s) => (
          <div className="inline-flex flex-wrap items-center gap-1.5">
            {s.is_current ? (
              <span className="inline-flex items-center rounded border border-[var(--status-info-fg)]/35 bg-[var(--status-info-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-info-fg)]">
                {t("system.sessionCurrentBadge")}
              </span>
            ) : null}
            {s.revoked ? (
              <span className="inline-flex items-center rounded border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-err-fg)]">
                {t("system.sessionRevokedBadge")}
              </span>
            ) : (
              <span className="inline-flex items-center rounded border border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-ok-fg)]">
                {t("system.sessionActiveBadge")}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "actions",
        header: "",
        align: "right",
        className: "whitespace-nowrap",
        render: (s) =>
          !s.is_current && !s.revoked ? (
            <Button variant="danger" size="sm" onClick={() => setRevokeTarget(s)}>
              {t("system.sessionRevoke")}
            </Button>
          ) : null,
      },
    ],
    [t]
  );

  const sessions = sessionsRes.data?.items ?? [];
  const hasOtherActiveSessions = sessions.some((s) => !s.is_current && !s.revoked);
  const health = healthRes.data;
  const redis = health?.redis;

  return (
    <section className="flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Server className="h-5 w-5 text-[var(--accent-info)]" />
          <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">
            {t("system.title")}
          </h1>
        </div>
        <Button variant="secondary" size="sm" onClick={handleRefreshAll} disabled={anyRefreshing}>
          <RefreshCw className={`h-3.5 w-3.5 ${anyRefreshing ? "animate-spin" : ""}`} />
          {t("telemetry.refresh")}
        </Button>
      </div>

      {health && !health.supervisor_available ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-4 py-2.5 text-[13px] text-[var(--status-warn-fg)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{t("system.supervisorUnavailable")}</span>
        </div>
      ) : null}

      {healthRes.error && !health ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
        >
          <span>{healthRes.error.detail || healthRes.error.code}</span>
          <Button variant="secondary" size="sm" onClick={healthRes.reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : null}

      {/* Daemons Grid */}
      <Card>
        <CardHeader title={t("system.daemonsTitle")} />
        <CardBody>
          {healthRes.initialLoading && !health ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : health ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {health.daemons.map((d) => (
                <div
                  key={d.name}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[13px] font-semibold text-[var(--fg-primary)] truncate">
                      {d.name}
                    </span>
                    <span
                      className={[
                        "inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-semibold",
                        d.alive
                          ? "border-[var(--status-ok-fg)]/30 bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                          : "border-[var(--status-err-fg)]/30 bg-[var(--status-err-bg)] text-[var(--status-err-fg)]",
                      ].join(" ")}
                    >
                      {d.alive ? t("system.alive") : t("system.stale")}
                    </span>
                  </div>

                  <dl className="m-0 grid grid-cols-2 gap-x-2 gap-y-1 text-[12px]">
                    <dt className="text-[var(--fg-muted)]">{t("system.pid")}</dt>
                    <dd className="m-0 text-right font-mono-tabular text-[var(--fg-primary)]">
                      {d.pid ?? "-"}
                    </dd>

                    <dt className="text-[var(--fg-muted)]">{t("system.age")}</dt>
                    <dd className="m-0 text-right font-mono-tabular text-[var(--fg-primary)]">
                      {d.age_seconds != null ? `${d.age_seconds}s` : "-"}
                    </dd>

                    <dt className="text-[var(--fg-muted)]">{t("system.lockHeld")}</dt>
                    <dd className="m-0 text-right font-mono-tabular text-[var(--fg-primary)]">
                      {d.lock_held === null ? "-" : d.lock_held ? t("common.yes") : t("common.no")}
                    </dd>

                    <dt className="text-[var(--fg-muted)]">{t("system.supervisorState")}</dt>
                    <dd className="m-0 text-right font-mono-tabular text-[var(--fg-primary)]">
                      {d.supervisor_state ?? "-"}
                    </dd>
                  </dl>

                  {d.heartbeat_ts != null ? (
                    <div className="border-t border-[var(--border-subtle)] pt-1.5 text-[11px] font-mono-tabular text-[var(--fg-muted)] truncate">
                      {formatTimestamp(d.heartbeat_ts)}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </CardBody>
      </Card>

      {/* Redis Watermarks */}
      {redis ? (
        <Card>
          <CardHeader
            title={t("system.redisTitle")}
            actions={
              <div className="flex items-center gap-2 text-[12px]">
                <span className="text-[var(--fg-muted)]">{t("system.pause")}:</span>
                <StatusBadge value={redis.pause} />
              </div>
            }
          />
          <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                {t("system.lakeSlots")}
              </div>
              <div className="mt-1 font-mono-tabular text-[16px] font-semibold text-[var(--fg-primary)]">
                {`${redis.lake_slots_used} / ${redis.lake_slots_total}`}
              </div>
              <WatermarkBar used={redis.lake_slots_used} total={redis.lake_slots_total} />
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                {t("system.prRate")}
              </div>
              <div className="mt-1 font-mono-tabular text-[16px] font-semibold text-[var(--fg-primary)]">
                {`${redis.pr_rate_last_hour} / ${redis.pr_rate_limit}`}
              </div>
              <WatermarkBar used={redis.pr_rate_last_hour} total={redis.pr_rate_limit} />
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                {t("system.effectiveConcurrency")}
              </div>
              <div className="mt-1 font-mono-tabular text-[16px] font-semibold text-[var(--fg-primary)]">
                {`${redis.effective_concurrency} / ${redis.max_parallel}`}
              </div>
              <WatermarkBar used={redis.effective_concurrency} total={redis.max_parallel} />
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--fg-muted)]">
                {t("system.archiveQueue")}
              </div>
              <div className="mt-1 font-mono-tabular text-[16px] font-semibold text-[var(--fg-primary)]">
                {redis.archive_queue_len}
              </div>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {/* Sync Runs */}
      <Card className="overflow-hidden">
        <CardHeader title={t("system.syncRunsTitle")} />
        {syncRes.initialLoading && !syncRes.data ? (
          <CardBody className="flex flex-col gap-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardBody>
        ) : (
          <CardBody className="p-0">
            <ResponsiveTable
              rows={syncRes.data?.items ?? []}
              rowKey={(r) => r.id}
              columns={syncColumns}
              emptyMessage={t("system.syncEmpty")}
              renderMobileCard={(r) => (
                <div className="flex flex-col gap-1.5 text-[12px]">
                  <div className="flex items-center justify-between font-mono-tabular">
                    <span className="font-semibold">#{r.id}</span>
                    <span className="text-[var(--fg-muted)]">{formatTimestamp(r.started_at)}</span>
                  </div>
                  <div className="font-mono-tabular text-[var(--fg-secondary)]">
                    {r.upstream_sha ? r.upstream_sha.slice(0, 10) : "-"}
                  </div>
                  <div className="flex flex-wrap gap-3 font-mono-tabular text-[var(--fg-secondary)]">
                    <span>{t("system.syncNewProblems")}: {r.new_problems}</span>
                    <span>{t("system.syncNewlySolved")}: {r.newly_solved}</span>
                    <span>{t("system.syncStatementChanged")}: {r.statement_changed}</span>
                    <span>{t("system.syncForeignPrs")}: {r.foreign_pr_problems}</span>
                  </div>
                  {r.error ? <div className="text-[var(--status-err-fg)]">{r.error}</div> : null}
                </div>
              )}
            />
            <div className="px-4 pb-3">
              <Pager
                offset={syncOffset}
                limit={20}
                total={syncRes.data?.total ?? 0}
                onChange={setSyncOffset}
              />
            </div>
          </CardBody>
        )}
      </Card>

      {/* Browser Sessions */}
      <Card className="overflow-hidden">
        <CardHeader
          title={t("system.sessionsTitle")}
          actions={
            <Button
              variant="danger"
              size="sm"
              disabled={!hasOtherActiveSessions || sessionBusy}
              onClick={() => setRevokeOthersOpen(true)}
            >
              <ShieldOff className="h-3.5 w-3.5" />
              {t("system.sessionRevokeOthers")}
            </Button>
          }
        />
        {sessionsRes.initialLoading && !sessionsRes.data ? (
          <CardBody className="flex flex-col gap-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardBody>
        ) : (
          <ResponsiveTable
            rows={sessions}
            rowKey={(s) => s.id}
            columns={sessionColumns}
            emptyMessage={t("common.empty")}
            renderMobileCard={(s) => (
              <div className="flex flex-col gap-2 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular font-semibold">
                    #{s.id} · {s.ip}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {s.is_current ? (
                      <span className="rounded border border-[var(--status-info-fg)]/35 bg-[var(--status-info-bg)] px-1.5 py-0.5 text-[11px] text-[var(--status-info-fg)]">
                        {t("system.sessionCurrentBadge")}
                      </span>
                    ) : null}
                    <span className="text-[11px] text-[var(--fg-secondary)]">
                      {s.revoked ? t("system.sessionRevokedBadge") : t("system.sessionActiveBadge")}
                    </span>
                  </div>
                </div>
                <div className="font-mono-tabular text-[var(--fg-muted)]">
                  {formatTimestamp(s.last_seen_at)}
                </div>
                {!s.is_current && !s.revoked ? (
                  <div className="flex justify-end">
                    <Button variant="danger" size="sm" onClick={() => setRevokeTarget(s)}>
                      {t("system.sessionRevoke")}
                    </Button>
                  </div>
                ) : null}
              </div>
            )}
          />
        )}
      </Card>

      <ConfirmDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
        title={t("system.sessionRevokeConfirmTitle", { id: revokeTarget?.id ?? "" })}
        description={t("system.sessionRevokeConfirmDesc")}
        confirmLabel={t("system.sessionRevoke")}
        destructive
        busy={sessionBusy}
        onConfirm={confirmRevokeSingle}
      />

      <ConfirmDialog
        open={revokeOthersOpen}
        onOpenChange={setRevokeOthersOpen}
        title={t("system.sessionRevokeOthersConfirmTitle")}
        description={t("system.sessionRevokeOthersConfirmDesc")}
        confirmLabel={t("system.sessionRevokeOthers")}
        destructive
        busy={sessionBusy}
        onConfirm={confirmRevokeOthers}
      />
    </section>
  );
}
