import { AlertTriangle } from "lucide-react";
import { Fragment, ReactNode, useMemo } from "react";
import { useI18n } from "../../i18n/I18nContext";
import { CopyButton } from "../ui/CopyButton";

export type CodeLanguage = "lean" | "latex" | "json" | "text";

export interface CodeViewerProps {
  content: string;
  language: CodeLanguage;
  path?: string;
  sizeBytes?: number;
  truncated?: boolean;
  className?: string;
}

const LEAN_KEYWORDS = new Set([
  "theorem",
  "lemma",
  "def",
  "example",
  "structure",
  "inductive",
  "class",
  "instance",
  "where",
  "by",
  "import",
  "open",
  "namespace",
  "section",
  "end",
  "have",
  "show",
  "calc",
  "match",
  "with",
  "fun",
  "let",
  "in",
  "if",
  "then",
  "else",
  "do",
  "return",
  "variable",
  "universe",
  "axiom",
  "private",
  "protected",
  "noncomputable",
  "partial",
  "unsafe",
  "mutual",
  "deriving",
  "extends",
  "abbrev",
  "opaque",
  "macro",
  "syntax",
  "elab",
  "attribute",
  "Prop",
  "Type",
  "Sort",
  "true",
  "false",
]);

const LEAN_WARN_KEYWORDS = new Set(["sorry", "admit"]);

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function tokenizeLeanLines(lines: string[]): ReactNode[][] {
  let blockDepth = 0;

  return lines.map((line, lineIdx) => {
    const nodes: ReactNode[] = [];
    let i = 0;
    let plainStart = 0;
    let tokKey = 0;

    const flushPlain = (end: number) => {
      if (end > plainStart) {
        nodes.push(<Fragment key={`${lineIdx}-p-${tokKey++}`}>{line.slice(plainStart, end)}</Fragment>);
      }
    };

    while (i < line.length) {
      if (blockDepth > 0) {
        const start = i;
        while (i < line.length && blockDepth > 0) {
          if (line[i] === "/" && line[i + 1] === "-") {
            blockDepth += 1;
            i += 2;
          } else if (line[i] === "-" && line[i + 1] === "/") {
            blockDepth -= 1;
            i += 2;
          } else {
            i += 1;
          }
        }
        nodes.push(
          <span key={`${lineIdx}-bc-${tokKey++}`} className="italic text-[var(--fg-muted)]">
            {line.slice(start, i)}
          </span>
        );
        plainStart = i;
        continue;
      }

      if (line[i] === "/" && line[i + 1] === "-") {
        flushPlain(i);
        const start = i;
        blockDepth = 1;
        i += 2;
        while (i < line.length && blockDepth > 0) {
          if (line[i] === "/" && line[i + 1] === "-") {
            blockDepth += 1;
            i += 2;
          } else if (line[i] === "-" && line[i + 1] === "/") {
            blockDepth -= 1;
            i += 2;
          } else {
            i += 1;
          }
        }
        nodes.push(
          <span key={`${lineIdx}-bc-${tokKey++}`} className="italic text-[var(--fg-muted)]">
            {line.slice(start, i)}
          </span>
        );
        plainStart = i;
        continue;
      }

      if (line[i] === "-" && line[i + 1] === "-") {
        flushPlain(i);
        nodes.push(
          <span key={`${lineIdx}-lc-${tokKey++}`} className="italic text-[var(--fg-muted)]">
            {line.slice(i)}
          </span>
        );
        plainStart = line.length;
        break;
      }

      if (line[i] === '"') {
        flushPlain(i);
        const start = i;
        i += 1;
        while (i < line.length) {
          if (line[i] === "\\" && i + 1 < line.length) {
            i += 2;
          } else if (line[i] === '"') {
            i += 1;
            break;
          } else {
            i += 1;
          }
        }
        nodes.push(
          <span key={`${lineIdx}-str-${tokKey++}`} className="text-[var(--status-ok-fg)]">
            {line.slice(start, i)}
          </span>
        );
        plainStart = i;
        continue;
      }

      if (/[A-Za-z_]/.test(line[i])) {
        const start = i;
        i += 1;
        while (i < line.length && /[A-Za-z0-9_']/.test(line[i])) {
          i += 1;
        }
        const word = line.slice(start, i);
        if (LEAN_WARN_KEYWORDS.has(word)) {
          flushPlain(start);
          nodes.push(
            <span key={`${lineIdx}-warn-${tokKey++}`} className="font-semibold text-[var(--status-warn-fg)]">
              {word}
            </span>
          );
          plainStart = i;
        } else if (LEAN_KEYWORDS.has(word)) {
          flushPlain(start);
          nodes.push(
            <span key={`${lineIdx}-kw-${tokKey++}`} className="font-semibold text-[var(--accent-info)]">
              {word}
            </span>
          );
          plainStart = i;
        }
        continue;
      }

      if (/\d/.test(line[i]) && (i === 0 || !/[A-Za-z0-9_']/.test(line[i - 1]))) {
        flushPlain(i);
        const start = i;
        while (i < line.length && /[\d.]/.test(line[i])) {
          i += 1;
        }
        nodes.push(
          <span key={`${lineIdx}-num-${tokKey++}`} className="text-[var(--status-ready-fg)]">
            {line.slice(start, i)}
          </span>
        );
        plainStart = i;
        continue;
      }

      i += 1;
    }

    flushPlain(line.length);
    return nodes;
  });
}

function tokenizeLatexLine(line: string, lineIdx: number): ReactNode[] {
  const nodes: ReactNode[] = [];
  let i = 0;
  let plainStart = 0;
  let tokKey = 0;

  const flushPlain = (end: number) => {
    if (end > plainStart) {
      nodes.push(<Fragment key={`${lineIdx}-p-${tokKey++}`}>{line.slice(plainStart, end)}</Fragment>);
    }
  };

  while (i < line.length) {
    if (line[i] === "%" && (i === 0 || line[i - 1] !== "\\")) {
      flushPlain(i);
      nodes.push(
        <span key={`${lineIdx}-c-${tokKey++}`} className="italic text-[var(--fg-muted)]">
          {line.slice(i)}
        </span>
      );
      plainStart = line.length;
      break;
    }

    if (line[i] === "$" && (i === 0 || line[i - 1] !== "\\")) {
      flushPlain(i);
      const isDouble = line[i + 1] === "$";
      const delim = isDouble ? "$$" : "$";
      const start = i;
      i += delim.length;
      while (i < line.length) {
        if (line[i] === "\\" && i + 1 < line.length) {
          i += 2;
        } else if (isDouble && line[i] === "$" && line[i + 1] === "$") {
          i += 2;
          break;
        } else if (!isDouble && line[i] === "$") {
          i += 1;
          break;
        } else {
          i += 1;
        }
      }
      nodes.push(
        <span key={`${lineIdx}-m-${tokKey++}`} className="text-[var(--status-ok-fg)]">
          {line.slice(start, i)}
        </span>
      );
      plainStart = i;
      continue;
    }

    if (line[i] === "\\") {
      flushPlain(i);
      const start = i;
      i += 1;
      if (i < line.length && /[A-Za-z@]/.test(line[i])) {
        while (i < line.length && /[A-Za-z@]/.test(line[i])) {
          i += 1;
        }
      } else if (i < line.length) {
        i += 1;
      }
      nodes.push(
        <span key={`${lineIdx}-cmd-${tokKey++}`} className="font-medium text-[var(--accent-info)]">
          {line.slice(start, i)}
        </span>
      );
      plainStart = i;
      continue;
    }

    if (line[i] === "{" || line[i] === "}") {
      flushPlain(i);
      nodes.push(
        <span key={`${lineIdx}-br-${tokKey++}`} className="text-[var(--fg-secondary)]">
          {line[i]}
        </span>
      );
      i += 1;
      plainStart = i;
      continue;
    }

    i += 1;
  }

  flushPlain(line.length);
  return nodes;
}

function tokenizeJsonLine(line: string, lineIdx: number): ReactNode[] {
  const nodes: ReactNode[] = [];
  let i = 0;
  let plainStart = 0;
  let tokKey = 0;

  const flushPlain = (end: number) => {
    if (end > plainStart) {
      nodes.push(<Fragment key={`${lineIdx}-p-${tokKey++}`}>{line.slice(plainStart, end)}</Fragment>);
    }
  };

  while (i < line.length) {
    if (line[i] === '"') {
      flushPlain(i);
      const start = i;
      i += 1;
      while (i < line.length) {
        if (line[i] === "\\" && i + 1 < line.length) {
          i += 2;
        } else if (line[i] === '"') {
          i += 1;
          break;
        } else {
          i += 1;
        }
      }
      const rest = line.slice(i);
      const isKey = /^\s*:/.test(rest);
      nodes.push(
        <span
          key={`${lineIdx}-str-${tokKey++}`}
          className={isKey ? "font-medium text-[var(--accent-info)]" : "text-[var(--status-ok-fg)]"}
        >
          {line.slice(start, i)}
        </span>
      );
      plainStart = i;
      continue;
    }

    if (line.startsWith("true", i) && !/[A-Za-z0-9_]/.test(line[i + 4] ?? "")) {
      flushPlain(i);
      nodes.push(
        <span key={`${lineIdx}-bool-${tokKey++}`} className="font-semibold text-[var(--status-warn-fg)]">
          true
        </span>
      );
      i += 4;
      plainStart = i;
      continue;
    }
    if (line.startsWith("false", i) && !/[A-Za-z0-9_]/.test(line[i + 5] ?? "")) {
      flushPlain(i);
      nodes.push(
        <span key={`${lineIdx}-bool-${tokKey++}`} className="font-semibold text-[var(--status-warn-fg)]">
          false
        </span>
      );
      i += 5;
      plainStart = i;
      continue;
    }
    if (line.startsWith("null", i) && !/[A-Za-z0-9_]/.test(line[i + 4] ?? "")) {
      flushPlain(i);
      nodes.push(
        <span key={`${lineIdx}-null-${tokKey++}`} className="italic text-[var(--fg-muted)]">
          null
        </span>
      );
      i += 4;
      plainStart = i;
      continue;
    }

    if (
      (line[i] === "-" || /\d/.test(line[i])) &&
      (i === 0 || !/[A-Za-z0-9_"]/.test(line[i - 1]))
    ) {
      const m = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(line.slice(i));
      if (m) {
        flushPlain(i);
        nodes.push(
          <span key={`${lineIdx}-num-${tokKey++}`} className="text-[var(--status-ready-fg)]">
            {m[0]}
          </span>
        );
        i += m[0].length;
        plainStart = i;
        continue;
      }
    }

    i += 1;
  }

  flushPlain(line.length);
  return nodes;
}

export function CodeViewer({
  content,
  language,
  path,
  sizeBytes,
  truncated = false,
  className = "",
}: CodeViewerProps) {
  const { t } = useI18n();

  const renderedLines = useMemo(() => {
    const lines = content.split(/\r?\n/);
    if (language === "lean") {
      return tokenizeLeanLines(lines);
    }
    if (language === "latex") {
      return lines.map((line, idx) => tokenizeLatexLine(line, idx));
    }
    if (language === "json") {
      return lines.map((line, idx) => tokenizeJsonLine(line, idx));
    }
    return lines.map((line) => [line]);
  }, [content, language]);

  return (
    <div
      className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {path ? (
            <code className="text-[12px] font-mono-tabular font-medium text-[var(--fg-primary)] truncate">
              {path}
            </code>
          ) : null}
          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] uppercase font-mono-tabular text-[var(--fg-secondary)]">
            {language}
          </span>
          {sizeBytes !== undefined ? (
            <span className="text-[11px] font-mono-tabular text-[var(--fg-muted)]">
              {formatByteSize(sizeBytes)}
            </span>
          ) : null}
          {truncated ? (
            <span className="inline-flex items-center gap-1 rounded border border-[var(--status-warn-fg)]/35 bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-warn-fg)]">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span>{t("taskDetail.artifactsTruncated")}</span>
            </span>
          ) : null}
        </div>
        <CopyButton value={content} />
      </div>

      <div className="overflow-x-auto max-h-[640px] overflow-y-auto bg-[var(--bg-canvas)]/50">
        <table className="w-full border-collapse text-[12px] leading-5 font-mono-tabular">
          <tbody>
            {renderedLines.map((tokens, idx) => (
              <tr key={idx} className="hover:bg-[var(--bg-elevated)]/45">
                <td className="select-none w-12 px-3 py-0.5 text-right align-top text-[var(--fg-muted)] border-r border-[var(--border-subtle)]/60">
                  {idx + 1}
                </td>
                <td className="px-3 py-0.5 whitespace-pre text-[var(--fg-primary)]">
                  {tokens.length === 0 || (tokens.length === 1 && tokens[0] === "") ? "\u00A0" : tokens}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
