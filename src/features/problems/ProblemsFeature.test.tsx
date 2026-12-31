import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { ProblemDetailPage } from "./ProblemDetailPage";
import { ProblemsPage } from "./ProblemsPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("Problems & ProblemDetail feature", () => {
  it("syncs local_status filter to hash URL and renders external PR badge", async () => {
    setToken("t1");
    window.location.hash = "#/problems";
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: "00000000042",
              local_status: "ready_to_submit",
              upstream_status: "open",
              first_solver: null,
              triage_score: 0.88,
              triage_notes: { est_difficulty: "medium", likely_false: true },
              unprovable_category: null,
              rework_max_submissions: 5,
              submissions: 2,
              foreign_open_prs: [{ number: 184, url: "https://github.com/example/pull/184", author: "euler-lab" }],
              last_synced_at: "2026-12-25T04:00:00Z",
              triaged_at: "2026-12-25T01:00:00Z",
              first_proved_at: "2026-12-25T02:00:00Z",
              last_activity_at: "2026-12-25T03:30:00Z",
            },
          ],
          total: 1,
          limit: 50,
          offset: 0,
        }),
        { status: 200 }
      )
    );

    render(
      <I18nProvider>
        <ToastProvider>
          <ProblemsPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getAllByText("00000000042").length).toBeGreaterThan(0));
    expect(screen.getAllByText(/1 ext PR/i).length).toBeGreaterThan(0);
    expect(screen.queryByRole("columnheader", { name: "Synced" })).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Triaged" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "First Proved" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Last Attempt / Submit" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Local status"), { target: { value: "submitted" } });
    expect(window.location.hash).toBe("#/problems?local_status=submitted");
    await waitFor(() => expect(spy.mock.calls.some(([u]) => String(u).includes("local_status=submitted"))).toBe(true));

    fireEvent.change(screen.getByLabelText("Triage status"), { target: { value: "true" } });
    expect(window.location.hash).toBe("#/problems?local_status=submitted&triaged=true");
    await waitFor(() => expect(spy.mock.calls.some(([u]) => String(u).includes("triaged=true"))).toBe(true));

    const triagedPill = screen.getByRole("button", { name: "Triaged" });
    expect(triagedPill).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(triagedPill);
    expect(window.location.hash).toBe("#/problems?local_status=submitted");
    expect(triagedPill).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(triagedPill);
    expect(window.location.hash).toBe("#/problems?local_status=submitted&triaged=true");
    expect(triagedPill).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(window.location.hash).toBe("#/problems");
  });

  it("paginates on a single Next/Prev click and surfaces errors during page transitions", async () => {
    setToken("t1");
    window.location.hash = "#/problems";
    const mkProblem = (id: string) => ({
      id,
      local_status: "available",
      upstream_status: "open",
      first_solver: null,
      triage_score: 0.7,
      triage_notes: { est_difficulty: "medium" },
      unprovable_category: null,
      rework_max_submissions: null,
      submissions: 0,
      foreign_open_prs: [],
      last_synced_at: null,
      triaged_at: null,
      first_proved_at: null,
      last_activity_at: null,
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("offset=50")) {
        return new Response(
          JSON.stringify({ items: [mkProblem("00000000129")], total: 120, limit: 50, offset: 50 }),
          { status: 200 }
        );
      }
      if (url.includes("offset=100")) {
        return new Response(
          JSON.stringify({ error: "timeout", detail: "problems page timeout" }),
          { status: 504 }
        );
      }
      return new Response(
        JSON.stringify({ items: [mkProblem("00000000357")], total: 120, limit: 50, offset: 0 }),
        { status: 200 }
      );
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <ProblemsPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getAllByText("00000000357").length).toBeGreaterThan(0));
    expect(screen.getByText("Showing 1–50 of 120")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    await waitFor(() => expect(screen.getAllByText("00000000129").length).toBeGreaterThan(0));
    expect(window.location.hash).toBe("#/problems?offset=50");
    expect(screen.getByText("Showing 51–100 of 120")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("problems page timeout"));
  });

  it("renders KaTeX statement, previously omitted Tasks tab, structured Triage card, Foreign Open PR alert, and Radix Reset dialog", async () => {
    setToken("t1");
    window.location.hash = "#/problems/00000000042";
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/reset") && init?.method === "POST") {
        return new Response(JSON.stringify({ id: "00000000042" }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          id: "00000000042",
          local_status: "ready_to_submit",
          upstream_status: "open",
          first_solver: null,
          triage_score: 0.88,
          triage_notes: {
            well_defined: true,
            likely_false: false,
            est_difficulty: "medium",
            small_counterexample_hint: "Checked up to 10^4",
          },
          unprovable_category: null,
          rework_max_submissions: 5,
          effective_rework_limit: 5,
          foreign_open_prs: [{ number: 184, url: "https://github.com/example/pull/184", author: "euler-lab" }],
          last_synced_at: "2026-12-25T04:00:00Z",
          statement_md: "Prove that $$\\sum_{d \\mid n} \\varphi(d) = n$$ for all $n \\ge 1$.",
          statement_truncated: false,
          tasks: [
            {
              id: "a7c4e912-0000-0000-0000-000000000001",
              state: "READY_TO_SUBMIT",
              outcome: null,
              round: 4,
              prover_model: "GLM-5.4",
              submit_approved: false,
              rework_of_submission_id: null,
              pause_reason: null,
              created_at: "2026-12-25T03:00:00Z",
              finished_at: null,
            },
          ],
          submissions: [],
          rejections: [],
        }),
        { status: 200 }
      );
    });

    const { container } = render(
      <I18nProvider>
        <ToastProvider>
          <ProblemDetailPage id="00000000042" />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(container.querySelector(".katex")).not.toBeNull());
    expect(screen.getByText("Checked up to 10^4")).toBeInTheDocument();
    expect(screen.getByText(/euler-lab/)).toBeInTheDocument();
    expect(screen.getAllByText("a7c4e912").length).toBeGreaterThan(0);

    // Guarded Reset Problem uses Radix AlertDialog instead of window.confirm
    fireEvent.click(screen.getByRole("button", { name: "Reset Problem" }));
    const confirmBtn = await screen.findByRole("button", { name: /Confirm Reset/i });
    fireEvent.click(confirmBtn);
    await waitFor(() =>
      expect(spy.mock.calls.some(([u, i]) => String(u).endsWith("/problems/00000000042/reset") && i?.method === "POST")).toBe(true)
    );
  });
});
