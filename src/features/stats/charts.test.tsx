import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FunnelBar, Histogram, TrendChart } from "./charts";

afterEach(cleanup);

describe("stats charts", () => {
  it("renders histogram bars with accessible labels", () => {
    render(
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
  });

  it("renders empty states", () => {
    render(<TrendChart points={[]} ariaLabel="trend" emptyLabel="No data" />);
    expect(screen.getByText("No data")).toBeTruthy();
    render(<FunnelBar segments={[]} emptyLabel="Nothing" />);
    expect(screen.getByText("Nothing")).toBeTruthy();
    render(<Histogram bins={[]} ariaLabel="hist" emptyLabel="Empty histogram" />);
    expect(screen.getByText("Empty histogram")).toBeTruthy();
  });

  it("renders a trend polyline for non-empty data", () => {
    const { container } = render(
      <TrendChart
        points={[
          { label: "d1", value: 1 },
          { label: "d2", value: 3 },
        ]}
        ariaLabel="trend"
        emptyLabel="No data"
      />
    );
    expect(container.querySelector("polyline")?.getAttribute("points")).toBeTruthy();
  });

  it("renders funnel segments proportionally with a legend", () => {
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
  });
});
