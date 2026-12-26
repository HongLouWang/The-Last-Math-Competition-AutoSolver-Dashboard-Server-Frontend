import * as Dialog from "@radix-ui/react-dialog";
import { Pin, PinOff, X } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type { AccountsListPayload, ProfilesListPayload } from "../../types";

export interface PinTaskDialogProps {
  taskId: string;
  currentPinnedProfile?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMutated: () => void;
}

export function PinTaskDialog({
  taskId,
  currentPinnedProfile = null,
  open,
  onOpenChange,
  onMutated,
}: PinTaskDialogProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const profilesRes = useResource<ProfilesListPayload>(open ? "profiles" : null);
  const accountsRes = useResource<AccountsListPayload>(open ? "accounts" : null);

  const [profileName, setProfileName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [busy, setBusy] = useState(false);

  const profiles = useMemo(() => profilesRes.data?.items ?? [], [profilesRes.data]);
  const accounts = useMemo(() => accountsRes.data?.accounts ?? [], [accountsRes.data]);

  useEffect(() => {
    if (!open) return;
    setAccountName("");
    setProfileName(currentPinnedProfile || "");
  }, [open, currentPinnedProfile]);

  useEffect(() => {
    if (!open) return;
    if (!profileName && profiles.length > 0) {
      setProfileName(currentPinnedProfile || profiles[0].name);
    }
  }, [open, profileName, profiles, currentPinnedProfile]);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.name === profileName) ?? null,
    [profiles, profileName]
  );

  const compatibleAccounts = useMemo(() => {
    if (!selectedProfile) return [];
    const byProv = accounts.filter((a) => a.provider_id === selectedProfile.provider_id);
    if (selectedProfile.allowed_accounts.length > 0) {
      return byProv.filter((a) => selectedProfile.allowed_accounts.includes(a.name));
    }
    return byProv;
  }, [accounts, selectedProfile]);

  function notifyError(err: unknown) {
    const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
    pushToast({
      title: t("toast.actionFailed"),
      description: apiErr.detail || apiErr.code,
      tone: "err",
    });
  }

  async function handlePin(e: FormEvent) {
    e.preventDefault();
    if (busy || !profileName) return;
    setBusy(true);
    try {
      const body: Record<string, unknown> = { profile_name: profileName };
      if (accountName.trim()) {
        body.account_name = accountName.trim();
      }
      await api("POST", `tasks/${encodeURIComponent(taskId)}/pin`, body);
      pushToast({
        title: t("taskPin.pinnedToast", { id: taskId.slice(0, 8), profile: profileName }),
        tone: "ok",
      });
      onOpenChange(false);
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleUnpin() {
    if (busy) return;
    setBusy(true);
    try {
      await api("POST", `tasks/${encodeURIComponent(taskId)}/unpin`, {});
      pushToast({
        title: t("taskPin.unpinnedToast", { id: taskId.slice(0, 8) }),
        tone: "ok",
      });
      onOpenChange(false);
      onMutated();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  const selectClass =
    "h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] disabled:opacity-60";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--bg-overlay)]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)]">
                {t("taskPin.title", { id: taskId.slice(0, 8) })}
              </Dialog.Title>
              <Dialog.Description className="m-0 mt-1 text-[12px] text-[var(--fg-secondary)]">
                {t("taskPin.desc")}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t("common.close")}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <form onSubmit={handlePin} className="mt-4 flex flex-col gap-3.5">
            <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
              <span>{t("taskPin.profileLabel")}</span>
              <select
                aria-label={t("taskPin.profileLabel")}
                required
                disabled={busy}
                value={profileName}
                onChange={(e) => {
                  setProfileName(e.target.value);
                  setAccountName("");
                }}
                className={selectClass}
              >
                {profiles.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name} ({p.coding_agent} · {p.provider_id} / {p.model_id})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[12px] text-[var(--fg-secondary)]">
              <span>{t("taskPin.accountLabel")}</span>
              <select
                aria-label={t("taskPin.accountLabel")}
                disabled={busy || !selectedProfile}
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                className={selectClass}
              >
                <option value="">{t("taskPin.accountAuto")}</option>
                {compatibleAccounts.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name} ({a.status})
                  </option>
                ))}
              </select>
            </label>

            <div className="mt-2 flex items-center justify-between gap-2">
              {currentPinnedProfile ? (
                <Button type="button" variant="danger" size="sm" disabled={busy} onClick={handleUnpin}>
                  <PinOff className="h-3.5 w-3.5" />
                  {t("taskPin.unpinAction")}
                </Button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={busy || !profileName}>
                  <Pin className="h-3.5 w-3.5" />
                  {busy ? t("common.saving") : t("taskPin.pinAction")}
                </Button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
