import { ReactNode } from "react";

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
  headerClassName?: string;
  render: (row: T) => ReactNode;
}

export interface ResponsiveTableProps<T> {
  rows: T[];
  rowKey: (row: T) => string | number;
  columns: TableColumn<T>[];
  renderMobileCard: (row: T) => ReactNode;
  emptyMessage: ReactNode;
  rowClassName?: (row: T) => string;
}

const ALIGN_CLASS: Record<NonNullable<TableColumn<unknown>["align"]>, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

export function ResponsiveTable<T>({
  rows,
  rowKey,
  columns,
  renderMobileCard,
  emptyMessage,
  rowClassName,
}: ResponsiveTableProps<T>) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-8 text-center text-[13px] text-[var(--fg-secondary)]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <>
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={[
                    "px-3 py-2 text-[11px] leading-4 font-semibold uppercase tracking-[0.04em] text-[var(--fg-muted)] whitespace-nowrap",
                    ALIGN_CLASS[col.align ?? "left"],
                    col.headerClassName ?? "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className={[
                  "border-b border-[var(--border-subtle)] last:border-b-0 transition-colors hover:bg-[var(--bg-elevated)]/60",
                  rowClassName ? rowClassName(row) : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={[
                      "px-3 py-2.5 text-[13px] leading-[18px] text-[var(--fg-primary)] align-middle",
                      ALIGN_CLASS[col.align ?? "left"],
                      col.className ?? "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="md:hidden flex flex-col gap-2.5">
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            className={[
              "rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3",
              rowClassName ? rowClassName(row) : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {renderMobileCard(row)}
          </div>
        ))}
      </div>
    </>
  );
}
