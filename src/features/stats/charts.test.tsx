import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FunnelBar, Histogram, HorizontalBarChart, TrendChart } from "./charts";

afterEach(cleanup);

describe("stats charts", () => {
  it("renders histogram bars with accessible labels and interactive hover/pin readout", () => {
    const { container } = render(
      <Histogram
        bins={[
          { lo: 0, hi: 0.1, count: 2 },
          { lo: 0.1, hi: 0.2, count: 0 },
        ]}
        ariaLabel="hist"
      />
    );
    expect(screen.getByRole("img", { name: "hist" })).toBeTruthy();
    expect(screen.getByText("0.0–0.1: 2")).toBeTruthy();

    const bin0 = container.querySelector('[data-bin="0"]') as HTMLElement;
    fireEvent.mouseEnter(bin0);
    expect(screen.getByTestId("histogram-active-readout").textContent).toContain("100.0%");

    fireEvent.click(bin0);
    expect(bin0.getAttribute("aria-pressed")).toBe("true");
  });

  it("renders empty states", () => {
    render(<TrendChart points={[]} ariaLabel="trend" emptyLabel="No data" />);
    expect(screen.getByText("No data")).toBeTruthy();
    render(<FunnelBar segments={[]} emptyLabel="Nothing" />);
    expect(screen.getByText("Nothing")).toBeTruthy();
    render(<Histogram bins={[]} ariaLabel="hist" emptyLabel="Empty histogram" />);
    expect(screen.getByText("Empty histogram")).toBeTruthy();
    render(<HorizontalBarChart items={[]} emptyLabel="No bars" />);
    expect(screen.getByText("No bars")).toBeTruthy();
  });

  it("renders a trend polyline for non-empty data and supports hover, pin, and bar mode", () => {
    const onActive = vi.fn();
    const onPin = vi.fn();
    const { container, rerender } = render(
      <TrendChart
        points={[
          { label: "d1", value: 1 },
          { label: "d2", value: 3 },
        ]}
        ariaLabel="trend"
        emptyLabel="No data"
        onActiveIndexChange={onActive}
        onPinnedIndexChange={onPin}
      />
    );
    expect(container.querySelector("polyline")?.getAttribute("points")).toBeTruthy();

    const slice1 = container.querySelector('[data-point-index="1"]') as HTMLElement;
    fireEvent.mouseEnter(slice1);
    expect(onActive).toHaveBeenCalledWith(1);
    fireEvent.click(slice1);
    expect(onPin).toHaveBeenCalledWith(1);

    rerender(
      <TrendChart
        points={[
          { label: "d1", value: 1 },
          { label: "d2", value: 3 },
        ]}
        ariaLabel="trend"
        emptyLabel="No data"
        chartType="bar"
        activeIndex={1}
      />
    );
    expect(container.querySelector("polyline")).toBeNull();
    expect(screen.getByTestId("trend-readout-trend").textContent).toContain("+200.0%");
  });

  it("renders funnel segments proportionally with interactive legend and pin state", () => {
    const { container } = render(
      <FunnelBar
        emptyLabel="Nothing"
        segments={[
          { key: "a", label: "Open", value: 1, color: "red" },
          { key: "b", label: "Merged", value: 3, color: "blue" },
        ]}
      />
    );
    const bars = container.querySelectorAll("[data-segment]");
    expect(bars).toHaveLength(2);
    expect((bars[1] as HTMLElement).style.width).toBe("75%");
    expect(screen.getByText("Merged", { exact: false })).toBeTruthy();

    fireEvent.mouseEnter(bars[1]);
    expect(screen.getByTestId("funnel-active-readout").textContent).toContain("75.0%");

    fireEvent.click(bars[1]);
    expect(bars[1].getAttribute("aria-pressed")).toBe("true");
  });

  it("renders interactive horizontal bar chart with selection callback", () => {
    const onSelect = vi.fn();
    const { container } = render(
      <HorizontalBarChart
        emptyLabel="No bars"
        items={[
          { key: "m1", label: "glm-5", value: 300 },
          { key: "m2", label: "claude", value: 100 },
        ]}
        onSelectKey={onSelect}
      />
    );
    const bar = container.querySelector('[data-bar-key="m1"]') as HTMLElement;
    expect(bar.textContent).toContain("75.0%");
    fireEvent.click(bar);
    expect(onSelect).toHaveBeenCalledWith("m1");
  });
});
