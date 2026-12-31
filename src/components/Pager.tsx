import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import { Button } from "./ui/Button";

export interface PagerProps {
  offset: number;
  limit: number;
  total: number;
  disabled?: boolean;
  onChange: (nextOffset: number) => void;
}

export function Pager({ offset, limit, total, disabled = false, onChange }: PagerProps) {
  const { locale, t } = useI18n();
  const isOutOfRange = total > 0 && offset >= total;
  const from = total === 0 || isOutOfRange ? 0 : offset + 1;
  const to = isOutOfRange ? 0 : Math.min(total, offset + limit);
  const prevLabel = locale === "en" ? "Prev" : t("pager.previous");
  const nextLabel = locale === "en" ? "Next" : t("pager.next");

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
      <span className="text-[12px] leading-4 text-[var(--fg-secondary)] font-mono-tabular">
        {total === 0 ? t("pager.empty") : t("pager.showing", { from, to, total })}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled || offset <= 0}
          onClick={() => onChange(Math.max(0, offset - limit))}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          {prevLabel}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled || offset + limit >= total}
          onClick={() => onChange(offset + limit)}
        >
          {nextLabel}
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
