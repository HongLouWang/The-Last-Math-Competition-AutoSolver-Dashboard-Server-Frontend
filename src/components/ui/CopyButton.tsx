import { Check, Copy } from "lucide-react";
import { MouseEvent, useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nContext";
import { copyTextToClipboard } from "../../utils/clipboard";
import { useToast } from "./ToastProvider";

export interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
}

export function CopyButton({ value, label, className = "" }: CopyButtonProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    const ok = await copyTextToClipboard(value, event.currentTarget);
    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setCopied(false), 1500);
    } else {
      pushToast({ title: t("common.copyFailed"), tone: "err" });
    }
  }

  const accessibleLabel = label || t("common.copy");

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={accessibleLabel}
      title={copied ? t("common.copied") : accessibleLabel}
      className={[
        "inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-1 text-[12px] leading-4 font-medium transition-colors cursor-pointer",
        "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)]",
        "hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)] hover:border-[var(--border-strong)]",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]",
        className,
        copied ? "opacity-100 text-[var(--status-ok-fg)] border-[var(--status-ok-fg)]/40" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {copied ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Copy className="h-3.5 w-3.5 shrink-0" />}
      {copied ? <span>{t("common.copied")}</span> : label ? <span>{label}</span> : null}
    </button>
  );
}
