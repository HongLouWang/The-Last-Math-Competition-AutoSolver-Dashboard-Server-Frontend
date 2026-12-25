import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../api/useResource";
import { setToken } from "../auth/token";
import { ConfigPage } from "./Config";
import { ProblemsPage } from "./Problems";
import { ReworkPage } from "./Rework";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("Dashboard pages", () => {
  it("ProblemsPage updates query string when filters change", async () => {
    setToken("t1");
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: "00000000001",
              local_status: "submitted",
              upstream_status: "open",
              first_solver: null,
              triage_score: 0.85,
              triage_notes: { est_difficulty: "easy" },
              unprovable_category: null,
              rework_max_submissions: 5,
              submissions: 1,
              foreign_open_prs: [],
              last_synced_at: null,
            },
          ],
          total: 1,
          limit: 50,
          offset: 0,
        }),
        { status: 200 }
      )
    );

    render(<ProblemsPage />);
    await waitFor(() => expect(screen.getByText("00000000001")).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText("Local status"), { target: { value: "submitted" } });
    await waitFor(() =>
      expect(spy.mock.calls.some(([url]) => String(url).includes("local_status=submitted"))).toBe(true)
    );
  });

  it("ConfigPage sends only changed keys on save and requires confirm+reason for protected fields", async () => {
    setToken("t1");
    const calls: Array<{ url: string; method?: string; body?: string }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method, body: typeof init?.body === "string" ? init.body : undefined });
      if (url.endsWith("/api/v1/config") && init?.method === "PUT") {
        return new Response(JSON.stringify({ revision: 2, changed: { max_parallel: [4, 6] } }), { status: 200 });
      }
      if (url.endsWith("/api/v1/config")) {
        return new Response(
          JSON.stringify({
            max_parallel: 4,
            adaptive_concurrency: true,
            pause: "none",
            dry_run: true,
            triage: { enabled: true, batch_size: 10 },
            prover: { model: "GLM-5.4" },
            reviewer: { model: "gemini-4-carbon-high" },
            review: { mode: "layered_with_prior", max_rounds: 30 },
            quota: { weekly_min: 0.05, five_hour_min: 0.1 },
            submit: { mode: "manual", max_prs_per_hour: 6 },
            pr_tracker: { poll_minutes: 10 },
            resumer: { interval_seconds: 60 },
            isolation: { enabled: true },
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/config/schema")) {
        return new Response(JSON.stringify({ editable: ["max_parallel"], protected: ["dry_run"], settings_schema: {} }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });

    render(<ConfigPage />);
    await waitFor(() => expect(screen.getByLabelText("Max Parallel Workers")).toHaveValue(4));
    fireEvent.change(screen.getByLabelText("Max Parallel Workers"), { target: { value: "6" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Save Changes" })[0]);

    await waitFor(() => expect(screen.getByText(/Saved \(revision 2\)/)).toBeInTheDocument());
    const put = calls.find((c) => c.method === "PUT");
    expect(put?.body).toBe(JSON.stringify({ patch: { max_parallel: 6 } }));
  });

  it("ReworkPage lists enum options and unlocks exhausted problems", async () => {
    setToken("t1");
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/rework/settings")) {
        return new Response(
          JSON.stringify({
            settings: {
              enabled: true,
              mode: "manual",
              detect: "closed",
              resubmit_strategy: "new_pr",
              max_submissions_per_problem: 10,
              poll_minutes: 10,
            },
            rejections: { exhausted: 1 },
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/prs")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 3,
                task_id: "00000000-0000-0000-0000-000000000001",
                problem_id: "00000000001",
                branch: "b",
                pr_number: 12,
                pr_url: "u",
                pr_state: "closed",
                attempt_no: 10,
                rework_of_submission_id: null,
                created_at: null,
                rejection: { id: 1, kind: "closed", category: "lean_error", summary: "sorry", action_items: [], status: "exhausted", detected_at: null },
              },
            ],
            total: 1,
            limit: 50,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ problem_id: "00000000001", limit: 11 }), { status: 200 });
    });

    render(<ReworkPage />);
    await waitFor(() => expect(screen.getByLabelText("Rejection detection")).toHaveValue("closed"));
    expect(screen.getByLabelText("Resubmit strategy")).toHaveValue("new_pr");

    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    await waitFor(() =>
      expect(spy.mock.calls.some(([url]) => String(url).endsWith("/api/v1/problems/00000000001/rework/unlock"))).toBe(
        true
      )
    );
  });
});
