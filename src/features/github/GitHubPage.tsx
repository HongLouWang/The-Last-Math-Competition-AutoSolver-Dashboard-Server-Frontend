import * as Dialog from "@radix-ui/react-dialog";
import { GitBranch, Pencil, PlugZap, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { ResponsiveTable, TableColumn } from "../../components/domain/ResponsiveTable";
import { StatusBadge } from "../../components/domain/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Skeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type { GitHubAccountItem, GitHubAccountsListPayload, GitHubTestPayload } from "../../types";
import { formatLocalTimestamp } from "../../utils/time";

export function GitHubPage() {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const { data, error, initialLoading, isRefreshing, reload } =
    useResource<GitHubAccountsListPayload>("github-accounts");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GitHubAccountItem | null>(null);
  const [name, setName] = useState("");
  const [githubId, setGithubId] = useState("");
  const [forkRepo, setForkRepo] = useState("");
  const [token, setToken] = useState("");
  const [canSync, setCanSync] = useState(true);
  const [canSubmit, setCanSubmit] = useState(false);
  const [priority, setPriority] = useState("100");
  const [maxConcurrent, setMaxConcurrent] = useState("8");
  const [minRatio, setMinRatio] = useState("0.05");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [testingName, setTestingName] = useState<string | null>(null);
  const [dialogTestResult, setDialogTestResult] = useState<GitHubTestPayload | null>(null);
  const [removing, setRemoving] = useState<GitHubAccountItem | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    const onGlobalRefresh = () => reload();
    window.addEventListener("tlmc:refresh", onGlobalRefresh);
    return () => window.removeEventListener("tlmc:refresh", onGlobalRefresh);
  }, [reload]);

  function notifyError(err: unknown) {
    const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
    pushToast({
      title: t("toast.actionFailed"),
      description: apiErr.detail || apiErr.code,
      tone: "err",
    });
  }

  function clearSecrets() {
    setToken("");
    setDialogTestResult(null);
    setFormError(null);
  }

  function openCreate() {
    setEditing(null);
    setName("");
    setGithubId("");
    setForkRepo("");
    setToken("");
    setCanSync(true);
    setCanSubmit(false);
    setPriority("100");
    setMaxConcurrent("8");
    setMinRatio("0.05");
    setFormError(null);
    setDialogTestResult(null);
    setDialogOpen(true);
  }

  function openEdit(item: GitHubAccountItem) {
    setEditing(item);
    setName(item.name);
    setGithubId(item.github_id);
    setForkRepo(item.fork_repo ?? "");
    setToken("");
    setCanSync(item.can_sync);
    setCanSubmit(item.can_submit);
    setPriority(String(item.priority));
    setMaxConcurrent(String(item.max_concurrent));
    setMinRatio(String(item.min_remaining_ratio));
    setFormError(null);
    setDialogTestResult(null);
    setDialogOpen(true);
  }

  async function handleTestRow(item: GitHubAccountItem) {
    if (testingName) return;
    setTestingName(item.name);
    try {
      const res = await api<GitHubTestPayload>("POST", "github-accounts/test", { name: item.name });
      pushToast({
        title: `${item.name}: ${res.ok ? "OK" : "Failed"}`,
        description: res.message,
        tone: res.ok ? "ok" : "err",
      });
      reload();
    } catch (err) {
      notifyError(err);
    } finally {
      setTestingName(null);
    }
  }

  async function handleTestDialogPat() {
    if (testingName) return;
    setTestingName("__dialog__");
    setDialogTestResult(null);
    try {
      const payload: Record<string, unknown> = {};
      if (editing && !token.trim()) {
        payload.name = editing.name;
      } else {
        payload.token = token.trim();
      }
      if (githubId.trim()) payload.github_id = githubId.trim();
      if (forkRepo.trim()) payload.fork_repo = forkRepo.trim();
      const res = await api<GitHubTestPayload>("POST", "github-accounts/test", payload);
      setDialogTestResult(res);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      setDialogTestResult({ ok: false, message: apiErr.detail || apiErr.code });
    } finally {
      setTestingName(null);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setFormError(null);

    if (canSubmit && !forkRepo.trim()) {
      setFormError(t("github.forkRequiredError"));
      return;
    }

    const parsedPriority = Number.parseInt(priority, 10);
    const parsedMax = Number.parseInt(maxConcurrent, 10);
    const parsedRatio = Number(minRatio);

    setSaving(true);
    try {
      if (editing) {
        const body: Record<string, unknown> = {
          github_id: githubId.trim(),
          fork_repo: forkRepo.trim() || null,
          can_sync: canSync,
          can_submit: canSubmit,
          priority: Number.isFinite(parsedPriority) ? parsedPriority : 100,
          max_concurrent: Number.isFinite(parsedMax) ? parsedMax : 8,
          min_remaining_ratio: Number.isFinite(parsedRatio) ? parsedRatio : 0.05,
        };
        if (token.trim()) body.token = token.trim();
        await api("PUT", `github-accounts/${encodeURIComponent(editing.name)}`, body);
        pushToast({ title: t("github.saved", { name: editing.name }), tone: "ok" });
      } else {
        const cleanName = name.trim();
        await api("POST", "github-accounts", {
          name: cleanName,
          github_id: githubId.trim(),
          fork_repo: forkRepo.trim() || null,
          token: token.trim(),
          can_sync: canSync,
          can_submit: canSubmit,
          priority: Number.isFinite(parsedPriority) ? parsedPriority : 100,
          max_concurrent: Number.isFinite(parsedMax) ? parsedMax : 8,
          min_remaining_ratio: Number.isFinite(parsedRatio) ? parsedRatio : 0.05,
        });
        pushToast({ title: t("github.saved", { name: cleanName }), tone: "ok" });
      }
      clearSecrets();
      setDialogOpen(false);
      reload();
    } catch (err) {
      notifyError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(item: GitHubAccountItem) {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      if (item.status === "disabled") {
        await api("POST", `github-accounts/${encodeURIComponent(item.name)}/enable`, {});
        pushToast({ title: t("github.enabled", { name: item.name }), tone: "ok" });
      } else {
        await api("POST", `github-accounts/${encodeURIComponent(item.name)}/disable`, {});
        pushToast({ title: t("github.disabled", { name: item.name }), tone: "ok" });
      }
      reload();
    } catch (err) {
      notifyError(err);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmRemove() {
    if (!removing || actionBusy) return;
    setActionBusy(true);
    try {
      await api("DELETE", `github-accounts/${encodeURIComponent(removing.name)}`, { force: false });
      pushToast({ title: t("github.removed", { name: removing.name }), tone: "ok" });
      setRemoving(null);
      reload();
    } catch (err) {
      notifyError(err);
    } finally {
      setActionBusy(false);
    }
  }

  const columns: TableColumn<GitHubAccountItem>[] = [
    {
      key: "name",
      header: t("github.colName"),
      render: (item) => <span className="font-mono-tabular font-medium text-[var(--fg-primary)]">{item.name}</span>,
    },
    {
      key: "github_id",
      header: t("github.colGithubId"),
      render: (item) => <span className="font-mono-tabular text-[12px]">{item.github_id}</span>,
    },
    {
      key: "fork_repo",
      header: t("github.colForkRepo"),
      render: (item) => (
        <span className="font-mono-tabular text-[12px] text-[var(--fg-secondary)]">{item.fork_repo || "-"}</span>
      ),
    },
    {
      key: "capabilities",
      header: t("github.colCapabilities"),
      render: (item) => (
        <div className="flex flex-wrap gap-1">
          {item.can_sync ? (
            <span className="rounded border border-[var(--accent-info)]/35 bg-[var(--status-info-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-info-fg)]">
              {t("github.capSync")}
            </span>
          ) : null}
          {item.can_submit ? (
            <span className="rounded border border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-ok-fg)]">
              {t("github.capSubmit")}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "rate_limit",
      header: t("github.colRateLimit"),
      render: (item) =>
        item.rate_limit_remaining != null && item.rate_limit_limit != null ? (
          <div className="flex flex-col text-[11px] font-mono-tabular">
            <span className="text-[var(--fg-primary)]">
              {item.rate_limit_remaining} / {item.rate_limit_limit}
            </span>
            {item.rate_limit_reset_at ? (
              <span className="text-[var(--fg-muted)]">{formatLocalTimestamp(item.rate_limit_reset_at)}</span>
            ) : null}
          </div>
        ) : (
          <span className="font-mono-tabular text-[12px] text-[var(--fg-muted)]">-</span>
        ),
    },
    {
      key: "status",
      header: t("github.colStatus"),
      render: (item) => <StatusBadge value={item.status} showRawInZh />,
    },
    {
      key: "actions",
      header: t("github.colActions"),
      align: "right",
      render: (item) => (
        <div className="inline-flex flex-wrap items-center justify-end gap-1">
          <Button
            variant="secondary"
            size="sm"
            disabled={testingName !== null}
            onClick={() => handleTestRow(item)}
          >
            <PlugZap className="h-3.5 w-3.5" />
            {testingName === item.name ? t("github.testingPat") : t("github.testPat")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => openEdit(item)} aria-label={t("accounts.edit")}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="sm" disabled={actionBusy} onClick={() => handleToggleStatus(item)}>
            {item.status === "disabled" ? t("accounts.enable") : t("accounts.disable")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setRemoving(item)} aria-label={t("accounts.remove")}>
            <Trash2 className="h-3.5 w-3.5 text-[var(--status-err-fg)]" />
          </Button>
        </div>
      ),
    },
  ];

  const inputClass =
    "h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] disabled:opacity-60";

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="m-0 text-[20px] leading-7 font-semibold text-[var(--fg-primary)]">{t("github.title")}</h1>
          <p className="m-0 mt-1 text-[13px] text-[var(--fg-secondary)]">{t("github.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" disabled={isRefreshing} onClick={reload}>
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            {t("telemetry.refresh")}
          </Button>
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            {t("github.addAccount")}
          </Button>
        </div>
      </div>

      {/* Upstream repo banner */}
      <Card className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[13px]">
          <GitBranch className="h-4 w-4 text-[var(--fg-muted)]" />
          <span className="text-[var(--fg-secondary)]">{t("github.upstreamRepo")}:</span>
          <code className="font-mono-tabular font-semibold text-[var(--fg-primary)]">
            {data?.upstream_repo || "-"}
          </code>
        </div>
        <a
          href="#/config"
          className="text-[12px] font-medium text-[var(--accent-info)] hover:underline no-underline"
        >
          {t("github.editUpstreamInConfig")} →
        </a>
      </Card>

      {error && !data ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)]"
        >
          {error.detail || error.code}
        </div>
      ) : null}

      {initialLoading && !data ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <Card className="overflow-hidden">
          <ResponsiveTable
            rows={data?.items ?? []}
            rowKey={(a) => a.name}
            columns={columns}
            emptyMessage={t("github.empty")}
            renderMobileCard={(item) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular font-semibold text-[var(--fg-primary)]">{item.name}</span>
                  <StatusBadge value={item.status} showRawInZh />
                </div>
                <div className="text-[12px] font-mono-tabular text-[var(--fg-secondary)]">
                  {item.github_id} {item.fork_repo ? `· ${item.fork_repo}` : ""}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => handleTestRow(item)}>
                    {t("github.testPat")}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => openEdit(item)}>
                    {t("accounts.edit")}
                  </Button>
                </div>
              </div>
            )}
          />
        </Card>
      )}

      {/* Add / Edit GitHub Account Modal */}
      <Dialog.Root
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) clearSecrets();
          setDialogOpen(open);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--bg-overlay)]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl focus:outline-none max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)]">
                {editing ? t("github.editAccount", { name: editing.name }) : t("github.addAccount")}
              </Dialog.Title>
              <Dialog.Close
                aria-label={t("common.close")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>

            <form onSubmit={handleSave} className="mt-4 flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("github.fieldName")}</span>
                  <input
                    type="text"
                    required
                    disabled={saving || Boolean(editing)}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("github.fieldGithubId")}</span>
                  <input
                    type="text"
                    required
                    disabled={saving}
                    value={githubId}
                    onChange={(e) => setGithubId(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <span>{t("github.fieldForkRepo")}</span>
                <input
                  type="text"
                  disabled={saving}
                  placeholder="owner/repo"
                  value={forkRepo}
                  onChange={(e) => setForkRepo(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                <span>{t("github.fieldToken")}</span>
                <input
                  type="password"
                  autoComplete="off"
                  required={!editing}
                  disabled={saving}
                  placeholder={editing ? t("github.fieldTokenEditHint") : "ghp_…"}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className={inputClass}
                />
              </label>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-[12px] text-[var(--fg-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canSync}
                    disabled={saving}
                    onChange={(e) => setCanSync(e.target.checked)}
                  />
                  <span>{t("github.fieldCanSync")}</span>
                </label>
                <label className="inline-flex items-center gap-2 text-[12px] text-[var(--fg-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canSubmit}
                    disabled={saving}
                    onChange={(e) => setCanSubmit(e.target.checked)}
                  />
                  <span>{t("github.fieldCanSubmit")}</span>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("github.fieldPriority")}</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    disabled={saving}
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("github.fieldMaxConcurrent")}</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    disabled={saving}
                    value={maxConcurrent}
                    onChange={(e) => setMaxConcurrent(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
                  <span>{t("github.fieldMinRemainingRatio")}</span>
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step="any"
                    disabled={saving}
                    value={minRatio}
                    onChange={(e) => setMinRatio(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              {formError ? (
                <div
                  role="alert"
                  className="rounded-md border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-3 py-2 text-[12px] text-[var(--status-err-fg)]"
                >
                  {formError}
                </div>
              ) : null}

              {dialogTestResult ? (
                <div
                  role="status"
                  className={[
                    "rounded-md border px-3 py-2 text-[12px] font-mono-tabular",
                    dialogTestResult.ok
                      ? "border-[var(--status-ok-fg)]/35 bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                      : "border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] text-[var(--status-err-fg)]",
                  ].join(" ")}
                >
                  {dialogTestResult.message}
                </div>
              ) : null}

              <div className="mt-2 flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={testingName !== null || (!editing && !token.trim())}
                  onClick={handleTestDialogPat}
                >
                  <PlugZap className="h-3.5 w-3.5" />
                  {testingName === "__dialog__" ? t("github.testingPat") : t("github.testPat")}
                </Button>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" type="button" onClick={() => setDialogOpen(false)}>
                    {t("common.cancel")}
                  </Button>
                  <Button variant="primary" size="sm" type="submit" disabled={saving}>
                    {saving ? t("common.saving") : t("common.save")}
                  </Button>
                </div>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={t("github.removeConfirmTitle", { name: removing?.name ?? "" })}
        description={t("github.removeConfirmDesc")}
        destructive
        busy={actionBusy}
        onConfirm={handleConfirmRemove}
      />
    </section>
  );
}
