import { describe, expect, it } from "vitest";
import { buildStatsPath, formatCompact, formatPercent, formatUsd, parseRange } from "./statsQuery";

describe("statsQuery", () => {
  it("builds paths for preset and custom ranges", () => {
    expect(buildStatsPath({ range: "7d", tz: "Asia/Shanghai" })).toBe("stats?range=7d&tz=Asia%2FShanghai");
    expect(
      buildStatsPath({ range: "custom", since: "2026-12-01T00:00:00.000Z", until: null, tz: "UTC", fresh: true })
    ).toBe("stats?range=custom&since=2026-12-01T00%3A00%3A00.000Z&tz=UTC&fresh=true");
    expect(buildStatsPath({ range: "all", since: "ignored", tz: "UTC" })).toBe("stats?range=all&tz=UTC");
  });

  it("parses ranges defensively", () => {
    expect(parseRange("30d")).toBe("30d");
    expect(parseRange("1y")).toBe("all");
    expect(parseRange(null)).toBe("all");
  });

  it("formats compact numbers", () => {
    expect(formatCompact(950)).toBe("950");
    expect(formatCompact(12_300)).toBe("12.3K");
    expect(formatCompact(4_560_000)).toBe("4.56M");
    expect(formatCompact(7_000_000_000)).toBe("7B");
    expect(formatCompact(999_950)).toBe("1M");
    expect(formatCompact(12.345)).toBe("12.3");
  });

  it("formats percentages and USD with null fallbacks", () => {
    expect(formatPercent(null)).toBe("–");
    expect(formatPercent(0.6667)).toBe("66.7%");
    expect(formatUsd(null)).toBe("–");
    expect(formatUsd(0.5)).toBe("$0.5000");
    expect(formatUsd(12.3)).toBe("$12.30");
  });
});
