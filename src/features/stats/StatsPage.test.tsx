import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { StatsPage } from "./StatsPage";
import type { StatsPayload } from "./types";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

const metrics = {
  runs: 2,
  input_tokens: 300,
  output_tokens: 50,
  total_tokens: 350,
  cache_hit_tokens: 50,
  cache_miss_tokens: 5,
  cache_write_30m_tokens: 1,
  cache_write_12h_tokens: 2,
  cost_usd: 0.5,
  llm_calls: 4,
  tool_calls: 2,
  duration_s: 600,
  runs_without_call_counts: 1,
  runs_without_tokens: 0,
};
const classes = {
  proved: 3,
  disproved: 2,
  unprovable: 1,
  no_conclusion: 1,
  in_progress: 0,
  unprovable_by_category: { ill_defined: 1 },
};

function payload(overrides: Partial<StatsPayload> = {}): StatsPayload {
  return {
    generated_at: "2026-12-29T08:00:00Z",
    cached: false,
    window: { range: "all", since: null, until: null, tz: "UTC" },
    outcomes: {
      problems_total: 10,
      problems_attempted: 7,
      problems_never_attempted: 3,
      by_problem: classes,
      by_task: { ...classes, no_conclusion: 4 },
      triage: {
        scored: 8,
        missing: 1,
        untriaged: 1,
        batches: 2,
        failed_batches: 0,
        histogram: Array.from({ length: 10 }, (_, i) => ({ lo: i / 10, hi: (i + 1) / 10, count: i === 9 ? 8 : 0 })),
      },
      review: {
        reviewed_rounds: 4,
        accepted_rounds: 2,
        round_pass_rate: 0.5,
        reviewed_tasks: 3,
        accepted_tasks: 2,
        task_pass_rate: 0.6667,
        avg_rounds_to_accept: 1.5,
        avg_rounds_all: 2,
      },
      prs: { submitted: 3, open: 1, merged: 1, closed: 1, rework_submissions: 1, rejections: 1, problems_merged: 1 },
      success: {
        by_model: [
          { key: "glm-5", tasks: 5, proved: 3, disproved: 1, unprovable: 1, no_conclusion: 0, success_rate: 0.8 },
        ],
        by_agent: [],
      },
    },
    usage: {
      totals: metrics,
      per_task: {
        tasks: 1,
        avg_total_tokens: 350,
        avg_cost_usd: 0.5,
        avg_duration_s: 600,
        avg_llm_calls: 4,
        avg_tool_calls: 2,
      },
      breakdowns: {
        model: [{ key: "glm-5", ...metrics }],
        coding_agent: [],
        role: [],
        provider: [],
        account: [],
        agent_profile: [],
      },
      daily: [{ day: "2026-12-29", runs: 2, total_tokens: 350, cache_hit_tokens: 50, cost_usd: 0.5 }],
    },
    ...overrides,
  };
}

function renderPage() {
  return render(
    <I18nProvider initialLocale="en">
      <ToastProvider>
        <StatsPage />
      </ToastProvider>
    </I18nProvider>
  );
}

describe("StatsPage", () => {
  it("loads, renders outcome cards, switches range and refreshes with fresh=true", async () => {
    setToken("t1");
    const urls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      urls.push(String(input));
      return new Response(JSON.stringify(payload()), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    renderPage();
    await waitFor(() => expect(screen.getByTestId("stats-outcome-proved")).toBeTruthy());
    expect(screen.getByTestId("stats-outcome-proved").textContent).toContain("3");
    expect(screen.getByText(/1 runs have no call counts yet/)).toBeTruthy();
    expect(urls[0]).toContain("/api/v1/stats?range=all&tz=");
    expect(urls[0]).not.toContain("fresh=true");

    fireEvent.click(screen.getByRole("button", { name: "7 days" }));
    await waitFor(() => expect(urls.some((u) => u.includes("range=7d"))).toBe(true));
    expect(window.location.hash).toContain("range=7d");
    expect(urls.filter((u) => u.includes("range=7d")).every((u) => !u.includes("fresh=true"))).toBe(true);

    await waitFor(() => expect(screen.getByTestId("stats-outcome-proved")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() =>
      expect(urls.some((u) => u.includes("range=7d") && u.includes("fresh=true"))).toBe(true)
    );
  });

  it("sends since/until only after a custom range is applied", async () => {
    setToken("t1");
    const urls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      urls.push(String(input));
      return new Response(JSON.stringify(payload()), { status: 200 });
    });
    renderPage();
    await waitFor(() => expect(screen.getByTestId("stats-outcome-proved")).toBeTruthy());
    const before = urls.length;

    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    expect(window.location.hash).toContain("range=custom");
    expect(urls.length).toBe(before);

    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01T00:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(urls.some((u) => u.includes("range=custom") && u.includes("since="))).toBe(true));
    expect(window.location.hash).toContain("since=");
  });

  it("toggles to task-level counts and shows error state", async () => {
    setToken("t1");
    let fail = false;
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      fail
        ? new Response(JSON.stringify({ error: "internal", detail: "boom" }), { status: 500 })
        : new Response(JSON.stringify(payload()), { status: 200 })
    );
    renderPage();
    await waitFor(() => expect(screen.getByTestId("stats-outcome-proved")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "By task" }));
    expect(screen.getByTestId("stats-outcome-no_conclusion").textContent).toContain("4");
    fail = true;
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(screen.getByText(/boom/)).toBeTruthy());
  });
});
