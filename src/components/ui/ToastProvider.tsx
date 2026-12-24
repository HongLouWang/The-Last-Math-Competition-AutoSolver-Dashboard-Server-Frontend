import * as Toast from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { ReactNode, createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nContext";

export type ToastTone = "ok" | "warn" | "err" | "info";

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastRecord extends ToastInput {
  id: number;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (toast: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue>({
  pushToast: () => {},
});

const TONE_ACCENT: Record<ToastTone, string> = {
  ok: "border-l-[var(--status-ok-fg)]",
  warn: "border-l-[var(--status-warn-fg)]",
  err: "border-l-[var(--status-err-fg)]",
  info: "border-l-[var(--accent-info)]",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const nextId = useRef(1);

  const pushToast = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    setToasts((prev) => [...prev.slice(-4), { id, tone: input.tone ?? "info", ...input }]);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const value = useMemo(() => ({ pushToast }), [pushToast]);

  return (
    <ToastContext.Provider value={value}>
      <Toast.Provider swipeDirection="right" duration={4000}>
        {children}
        {toasts.map((item) => (
          <Toast.Root
            key={item.id}
            open
            onOpenChange={(open) => {
              if (!open) dismiss(item.id);
            }}
            className={[
              "flex items-start justify-between gap-3 rounded-md border border-[var(--border-strong)] border-l-2 bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-lg",
              TONE_ACCENT[item.tone],
            ].join(" ")}
          >
            <div className="min-w-0">
              <Toast.Title className="text-[13px] leading-[18px] font-medium text-[var(--fg-primary)]">
                {item.title}
              </Toast.Title>
              {item.description ? (
                <Toast.Description className="mt-0.5 text-[12px] leading-4 text-[var(--fg-secondary)] break-words">
                  {item.description}
                </Toast.Description>
              ) : null}
            </div>
            <Toast.Close
              aria-label={t("common.close")}
              className="rounded p-0.5 text-[var(--fg-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport className="fixed top-3 left-1/2 -translate-x-1/2 md:top-auto md:left-auto md:translate-x-0 md:bottom-4 md:right-4 z-[60] flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2 outline-none" />
      </Toast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
