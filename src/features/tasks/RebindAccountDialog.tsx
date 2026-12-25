import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "../../api/client";
import { useResource } from "../../api/useResource";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/ToastProvider";
import { useI18n } from "../../i18n/I18nContext";
import type { AccountsListPayload } from "../../types";

export interface RebindAccountDialogProps {
  taskId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRebound: () => void;
}

export function RebindAccountDialog({ taskId, open, onOpenChange, onRebound }: RebindAccountDialogProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const accountsRes = useResource<AccountsListPayload>(open ? "accounts?role=prover" : null);

  const [mode, setMode] = useState<"auto" | "listed" | "manual">("auto");
  const [selectedAccount, setSelectedAccount] = useState("");
  const [manualAccount, setManualAccount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setMode("auto");
      setSelectedAccount("");
      setManualAccount("");
    }
  }, [open, taskId]);

  const accounts = accountsRes.data?.accounts ?? [];
  const canSubmit =
    !submitting &&
    (mode === "auto" ||
      (mode === "listed" && selectedAccount.trim() !== "") ||
      (mode === "manual" && manualAccount.trim() !== ""));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    const payload =
      mode === "auto"
        ? { auto: true }
        : { account: mode === "listed" ? selectedAccount.trim() : manualAccount.trim() };

    setSubmitting(true);
    try {
      await api("POST", `tasks/${taskId}/rebind-account`, payload);
      pushToast({
        title: t("toast.taskRebound", { id: taskId.slice(0, 8) }),
        tone: "ok",
      });
      onOpenChange(false);
      onRebound();
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
      pushToast({
        title: t("toast.actionFailed"),
        description: apiErr.detail || apiErr.code,
        tone: "err",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--bg-overlay)]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl focus:outline-none max-h-[90vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)]">
                {t("taskDetail.rebindTitle", { id: taskId.slice(0, 8) })}
              </Dialog.Title>
              <Dialog.Description className="m-0 mt-1 text-[12px] leading-4 text-[var(--fg-secondary)]">
                {t("taskDetail.rebindDesc")}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t("common.close")}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
            <label className="flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-3 py-2 text-[13px] text-[var(--fg-primary)] cursor-pointer">
              <input
                type="radio"
                name="rebind-account-choice"
                checked={mode === "auto"}
                onChange={() => setMode("auto")}
                className="accent-[var(--accent-primary)]"
              />
              <span>{t("taskDetail.rebindAuto")}</span>
            </label>

            {accountsRes.initialLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : accounts.length > 0 ? (
              <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto">
                {accounts.map((acc) => {
                  const checked = mode === "listed" && selectedAccount === acc.name;
                  return (
                    <label
                      key={acc.id || acc.name}
                      className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12px] text-[var(--fg-primary)] cursor-pointer hover:bg-[var(--bg-elevated)]/50"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="radio"
                          name="rebind-account-choice"
                          checked={checked}
                          onChange={() => {
                            setMode("listed");
                            setSelectedAccount(acc.name);
                          }}
                          className="accent-[var(--accent-primary)]"
                        />
                        <span className="font-mono-tabular font-medium truncate">{acc.name}</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--fg-muted)] shrink-0">
                        {acc.provider} · {acc.status}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5 pt-1">
              <label className="flex items-center gap-2 text-[12px] text-[var(--fg-secondary)] cursor-pointer">
                <input
                  type="radio"
                  name="rebind-account-choice"
                  checked={mode === "manual"}
                  onChange={() => setMode("manual")}
                  className="accent-[var(--accent-primary)]"
                />
                <span>{t("taskDetail.rebindManualPlaceholder")}</span>
              </label>
              <input
                type="text"
                aria-label={t("taskDetail.rebindManualPlaceholder")}
                placeholder={t("taskDetail.rebindManualPlaceholder")}
                value={manualAccount}
                onFocus={() => setMode("manual")}
                onChange={(e) => {
                  setMode("manual");
                  setManualAccount(e.target.value);
                }}
                className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[13px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
              />
            </div>

            <div className="mt-2 flex items-center justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="secondary" disabled={submitting}>
                  {t("common.cancel")}
                </Button>
              </Dialog.Close>
              <Button type="submit" variant="primary" disabled={!canSubmit}>
                {submitting ? t("common.saving") : t("taskDetail.rebindSubmit")}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
