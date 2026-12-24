import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { ReactNode } from "react";
import { useI18n } from "../../i18n/I18nContext";

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  subtitle?: ReactNode;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function Sheet({ open, onOpenChange, title, subtitle, headerActions, children }: SheetProps) {
  const { t } = useI18n();

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[var(--bg-overlay)]" />
        <Dialog.Content
          className={[
            "fixed z-50 flex flex-col bg-[var(--bg-surface)] border-[var(--border-strong)] shadow-2xl focus:outline-none",
            // Mobile (< 768px): 90vh bottom sheet
            "inset-x-0 bottom-0 h-[90vh] w-full rounded-t-xl border-t",
            // Desktop (>= 768px): right-docked 560px slide-over drawer
            "md:inset-y-0 md:right-0 md:left-auto md:h-full md:w-[560px] md:max-w-[92vw] md:rounded-none md:border-t-0 md:border-l",
          ].join(" ")}
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5 shrink-0">
            <div className="min-w-0">
              <Dialog.Title className="m-0 text-[15px] leading-5 font-semibold text-[var(--fg-primary)] truncate">
                {title}
              </Dialog.Title>
              {subtitle ? (
                <Dialog.Description className="m-0 mt-1 text-[12px] leading-4 text-[var(--fg-secondary)]">
                  {subtitle}
                </Dialog.Description>
              ) : null}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerActions}
              <Dialog.Close
                aria-label={t("common.close")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
