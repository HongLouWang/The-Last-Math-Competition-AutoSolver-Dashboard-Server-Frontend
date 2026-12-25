import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, apiFetchBlob } from "../../api/client";
import { useI18n } from "../../i18n/I18nContext";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";

export interface PdfBlobViewerProps {
  taskId: string;
  source: string;
  filename?: string;
}

export function PdfBlobViewer({ taskId, source, filename = "report.pdf" }: PdfBlobViewerProps) {
  const { t } = useI18n();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    setLoading(true);
    setError(null);
    setBlobUrl(null);

    apiFetchBlob(`tasks/${taskId}/artifacts/pdf?source=${encodeURIComponent(source)}`, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const apiErr = err instanceof ApiError ? err : new ApiError(0, "error", String(err));
        setError(apiErr);
        setLoading(false);
      });

    return () => {
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [taskId, source, retryNonce]);

  if (loading) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <span className="text-[12px] text-[var(--fg-secondary)]">{t("taskDetail.pdfLoading")}</span>
        <Skeleton className="h-[480px] w-full" />
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
      >
        <span>{error ? `${t("taskDetail.pdfError")} (${error.detail || error.code})` : t("taskDetail.pdfError")}</span>
        <Button variant="secondary" size="sm" onClick={() => setRetryNonce((n) => n + 1)}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-3 py-2">
        <code className="text-[12px] font-mono-tabular text-[var(--fg-primary)] truncate">{filename}</code>
        <a
          href={blobUrl}
          download={filename}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12px] font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] no-underline"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{t("taskDetail.pdfDownload")}</span>
        </a>
      </div>
      <div className="p-2 bg-[var(--bg-canvas)]/40">
        <iframe
          title="Report PDF"
          src={blobUrl}
          className="w-full h-[640px] rounded border border-[var(--border-subtle)] bg-white"
        />
      </div>
    </div>
  );
}
