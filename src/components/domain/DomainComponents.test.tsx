import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n/I18nContext";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { CopyButton } from "../ui/CopyButton";
import { MarkdownMath } from "./MarkdownMath";
import { ResponsiveTable } from "./ResponsiveTable";
import { StatusBadge } from "./StatusBadge";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Domain & UI primitives", () => {
  it("renders KaTeX equations while escaping raw HTML script/img tags", () => {
    const md =
      'Let $n \\ge 3$ and $$\\sum_{d \\mid n} \\varphi(d) = n$$ <script>window.__xss=1</script><img src="x" onerror="window.__xss=2" />';
    const { container } = render(<MarkdownMath content={md} />);
    expect(container.querySelector(".katex")).not.toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });

  it("renders bilingual StatusBadge pairing localized label with canonical enum tooltip", () => {
    render(
      <I18nProvider initialLocale="zh">
        <StatusBadge value="READY_TO_SUBMIT" showRawInZh />
        <StatusBadge value="PROVING" />
      </I18nProvider>
    );
    const readyBadge = screen.getByTitle("READY_TO_SUBMIT");
    expect(readyBadge).toHaveTextContent("待审批");
    expect(readyBadge).toHaveTextContent("READY_TO_SUBMIT");

    const provingBadge = screen.getByTitle("PROVING");
    expect(provingBadge).toHaveTextContent("证明中");
    expect(provingBadge).not.toHaveTextContent("PROVING");
  });

  it("renders both desktop table markup and mobile card container in ResponsiveTable", () => {
    render(
      <ResponsiveTable
        rows={[{ id: "00000000001", score: 0.9 }]}
        rowKey={(r) => r.id}
        emptyMessage="Empty"
        columns={[
          { key: "id", header: "ID", render: (r) => r.id },
          { key: "score", header: "Score", render: (r) => r.score.toFixed(2) },
        ]}
        renderMobileCard={(r) => <div data-testid="mobile-card">{`Card ${r.id}`}</div>}
      />
    );
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByTestId("mobile-card")).toHaveTextContent("Card 00000000001");
  });

  it("renders emptyMessage in ResponsiveTable when rows is empty", () => {
    render(
      <ResponsiveTable<{ id: string }>
        rows={[]}
        rowKey={(r) => r.id}
        emptyMessage="No records found."
        columns={[{ key: "id", header: "ID", render: (r) => r.id }]}
        renderMobileCard={(r) => <div>{r.id}</div>}
      />
    );
    expect(screen.getByText("No records found.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("fires confirm and cancel callbacks in ConfirmDialog", () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <I18nProvider initialLocale="en">
        <ConfirmDialog
          open
          onOpenChange={onOpenChange}
          title="Reset Problem"
          description="Are you sure?"
          confirmLabel="Confirm Reset"
          cancelLabel="Cancel"
          destructive
          onConfirm={onConfirm}
        />
      </I18nProvider>
    );

    expect(screen.getByText("Reset Problem")).toBeInTheDocument();
    expect(screen.getByText("Are you sure?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm Reset" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("copies text to clipboard and shows copied feedback in CopyButton", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <I18nProvider initialLocale="en">
        <CopyButton value="a7c4e912-0000-0000-0000-000000000001" label="Copy UUID" />
      </I18nProvider>
    );

    const btn = screen.getByRole("button", { name: /Copy UUID/i });
    fireEvent.click(btn);

    expect(writeText).toHaveBeenCalledWith("a7c4e912-0000-0000-0000-000000000001");
    await waitFor(() => {
      expect(screen.getByText("Copied")).toBeInTheDocument();
    });
  });

  it("falls back to execCommand and stops click propagation in CopyButton", async () => {
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: false });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    const execCommand = vi.fn().mockReturnValue(true);
    document.execCommand = execCommand;
    const parentClick = vi.fn();

    render(
      <I18nProvider initialLocale="en">
        <div onClick={parentClick}>
          <CopyButton value="fallback-branch" label="Copy branch" />
        </div>
      </I18nProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Copy branch/i }));

    expect(parentClick).not.toHaveBeenCalled();
    expect(execCommand).toHaveBeenCalledWith("copy");
    await waitFor(() => {
      expect(screen.getByText("Copied")).toBeInTheDocument();
    });
  });

  it("does not show copied state when copy fails completely", async () => {
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: false });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    document.execCommand = vi.fn().mockReturnValue(false);

    render(
      <I18nProvider initialLocale="en">
        <CopyButton value="will-fail" label="Copy text" />
      </I18nProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Copy text/i }));

    await waitFor(() => {
      expect(document.execCommand).toHaveBeenCalledWith("copy");
    });
    expect(screen.queryByText("Copied")).not.toBeInTheDocument();
  });
});
