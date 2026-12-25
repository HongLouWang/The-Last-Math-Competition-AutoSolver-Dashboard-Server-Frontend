import { AlertTriangle, FileCode, FileText, FolderOpen } from "lucide-react";
import { useMemo, useState } from "react";
import { useResource } from "../../api/useResource";
import { CodeViewer, formatByteSize } from "../../components/domain/CodeViewer";
import { MarkdownMath } from "../../components/domain/MarkdownMath";
import { PdfBlobViewer } from "../../components/domain/PdfBlobViewer";
import { Button } from "../../components/ui/Button";
import { Card, CardBody } from "../../components/ui/Card";
import { CopyButton } from "../../components/ui/CopyButton";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/I18nContext";
import type { ArtifactEntry, ArtifactListPayload, ArtifactTextPayload } from "../../types";

export interface ArtifactExplorerPaneProps {
  taskId: string;
}

function pickDefaultEntry(items: ArtifactEntry[]): ArtifactEntry | null {
  if (items.length === 0) return null;
  const mainLean = items.find((i) => i.path === "submission/lean/Main.lean");
  if (mainLean) return mainLean;
  const firstNonPdf = items.find((i) => i.kind !== "pdf");
  return firstNonPdf ?? items[0];
}

export function ArtifactExplorerPane({ taskId }: ArtifactExplorerPaneProps) {
  const { t } = useI18n();
  const [source, setSource] = useState("workspace");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [markdownMode, setMarkdownMode] = useState<"rendered" | "raw">("rendered");

  const listRes = useResource<ArtifactListPayload>(
    `tasks/${taskId}/artifacts?source=${encodeURIComponent(source)}`
  );

  const items = listRes.data?.items ?? [];
  const availableSources =
    listRes.data?.available_sources && listRes.data.available_sources.length > 0
      ? listRes.data.available_sources
      : ["workspace"];

  const selectedEntry = useMemo(() => {
    if (items.length === 0) return null;
    if (selectedPath) {
      const found = items.find((item) => item.path === selectedPath);
      if (found) return found;
    }
    return pickDefaultEntry(items);
  }, [items, selectedPath]);

  const textPath =
    selectedEntry && selectedEntry.kind !== "pdf"
      ? `tasks/${taskId}/artifacts/text?source=${encodeURIComponent(source)}&path=${encodeURIComponent(selectedEntry.path)}`
      : null;

  const textRes = useResource<ArtifactTextPayload>(textPath);

  function handleSourceChange(nextSource: string) {
    setSource(nextSource);
    setSelectedPath(null);
  }

  const isEmptyOrMissing =
    listRes.error?.status === 404 || (!listRes.initialLoading && listRes.data !== null && items.length === 0);

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-[var(--fg-secondary)]" aria-hidden="true" />
          <label
            htmlFor="artifact-source-select"
            className="text-[12px] font-medium text-[var(--fg-secondary)]"
          >
            {t("taskDetail.artifactsSource")}
          </label>
          <select
            id="artifact-source-select"
            aria-label={t("taskDetail.artifactsSource")}
            value={source}
            onChange={(e) => handleSourceChange(e.target.value)}
            className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 text-[12px] font-mono-tabular text-[var(--fg-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
          >
            {availableSources.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
        </div>
      </div>

      {listRes.initialLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-4">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : listRes.error && listRes.error.status !== 404 && !listRes.data ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
        >
          <span>{listRes.error.detail || listRes.error.code}</span>
          <Button variant="secondary" size="sm" onClick={listRes.reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : isEmptyOrMissing ? (
        <div className="py-8 text-center text-[13px] text-[var(--fg-secondary)]">
          {t("taskDetail.artifactsEmpty")}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-4 items-start">
          {/* File list */}
          <div className="flex flex-col gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-1.5 max-h-[640px] overflow-y-auto">
            {items.map((entry) => {
              const active = selectedEntry?.path === entry.path;
              const Icon = entry.kind === "pdf" || entry.kind === "markdown" ? FileText : FileCode;
              return (
                <button
                  key={entry.path}
                  type="button"
                  onClick={() => setSelectedPath(entry.path)}
                  aria-current={active ? "true" : undefined}
                  className={[
                    "flex flex-col gap-1 rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer border",
                    active
                      ? "bg-[var(--bg-surface)] border-[var(--accent-info)]/60 text-[var(--fg-primary)]"
                      : "bg-transparent border-transparent text-[var(--fg-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--fg-primary)]",
                  ].join(" ")}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--fg-muted)]" aria-hidden="true" />
                    <span className="font-mono-tabular text-[12px] font-medium truncate" title={entry.path}>
                      {entry.path}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pl-5">
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] uppercase font-mono-tabular text-[var(--fg-secondary)]">
                      {entry.kind}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                      {formatByteSize(entry.size_bytes)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Content viewer */}
          <div className="min-w-0">
            {selectedEntry?.kind === "pdf" ? (
              <PdfBlobViewer
                taskId={taskId}
                source={source}
                filename={selectedEntry.path.split("/").pop() || "report.pdf"}
              />
            ) : selectedEntry ? (
              textRes.initialLoading ? (
                <Skeleton className="h-72 w-full" />
              ) : textRes.error && !textRes.data ? (
                <div
                  role="alert"
                  className="rounded-lg border border-[var(--status-err-fg)]/35 bg-[var(--status-err-bg)] px-4 py-3 text-[13px] text-[var(--status-err-fg)] flex items-center justify-between gap-3"
                >
                  <span>{textRes.error.detail || textRes.error.code}</span>
                  <Button variant="secondary" size="sm" onClick={textRes.reload}>
                    {t("common.retry")}
                  </Button>
                </div>
              ) : textRes.data ? (
                selectedEntry.kind === "markdown" ? (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-3 py-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <code className="text-[12px] font-mono-tabular font-medium text-[var(--fg-primary)] truncate">
                          {textRes.data.path}
                        </code>
                        <span className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">
                          {formatByteSize(textRes.data.size_bytes)}
                        </span>
                        {textRes.data.truncated ? (
                          <span className="inline-flex items-center gap-1 rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-warn-fg)]">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span>{t("taskDetail.artifactsTruncated")}</span>
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <div
                          role="group"
                          className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5"
                        >
                          <button
                            type="button"
                            aria-pressed={markdownMode === "rendered"}
                            onClick={() => setMarkdownMode("rendered")}
                            className={[
                              "rounded px-2 py-0.5 text-[12px] font-medium transition-colors cursor-pointer",
                              markdownMode === "rendered"
                                ? "bg-[var(--bg-surface)] text-[var(--fg-primary)]"
                                : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
                            ].join(" ")}
                          >
                            {t("problemDetail.rendered")}
                          </button>
                          <button
                            type="button"
                            aria-pressed={markdownMode === "raw"}
                            onClick={() => setMarkdownMode("raw")}
                            className={[
                              "rounded px-2 py-0.5 text-[12px] font-medium transition-colors cursor-pointer",
                              markdownMode === "raw"
                                ? "bg-[var(--bg-surface)] text-[var(--fg-primary)]"
                                : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
                            ].join(" ")}
                          >
                            {t("problemDetail.rawMarkdown")}
                          </button>
                        </div>
                        <CopyButton value={textRes.data.content} />
                      </div>
                    </div>
                    <CardBody className="max-h-[640px] overflow-y-auto">
                      {markdownMode === "rendered" ? (
                        <MarkdownMath content={textRes.data.content} />
                      ) : (
                        <pre className="m-0 overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[12px] leading-5 font-mono-tabular text-[var(--fg-primary)] whitespace-pre-wrap break-words">
                          {textRes.data.content}
                        </pre>
                      )}
                    </CardBody>
                  </div>
                ) : (
                  <CodeViewer
                    content={textRes.data.content}
                    language={selectedEntry.kind}
                    path={textRes.data.path}
                    sizeBytes={textRes.data.size_bytes}
                    truncated={textRes.data.truncated}
                  />
                )
              ) : null
            ) : null}
          </div>
        </div>
      )}
    </Card>
  );
}
