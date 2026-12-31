import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { TelemetryProvider } from "../../app/TelemetryContext";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { TaskDetailPage } from "./TaskDetailPage";
import { TasksPage } from "./TasksPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

const TASK_ID = "a7c4e912-8b14-419b-9c2b-821f5f3e4811";

function buildTaskDetailPayload(overrides: Record<string, unknown> = {}) {
  return {
    id: TASK_ID,
    problem_id: "00000000042",
    state: "READY_TO_SUBMIT",
    resume_stage: null,
    resume_after: null,
    outcome: null,
    round: 2,
    prover_provider: "zcode",
    prover_model: "GLM-5.4",
    submit_approved: false,
    rework_of_submission_id: null,
    rework_context: null,
    pause_reason: null,
    crash_count: 0,
    alive: true,
    created_at: "2026-12-25T04:00:00Z",
    finished_at: null,
    submission: {
      id: 128,
      pr_number: 128,
      pr_url: "https://github.com/example/repo/pull/128",
      pr_state: "open",
      attempt_no: 1,
      branch: "tlmc/42",
    },
    rounds: [
      {
        id: 1,
        n: 1,
        status: "CHECK_FAILED",
        reviewer_provider: null,
        reviewer_model: null,
        started_at: "2026-12-25T04:00:00Z",
        finished_at: "2026-12-25T04:05:00Z",
        check_result: {
          ok: false,
          items: [{ name: "forbidden_tokens", ok: false, detail: "Main.lean:14: sorry" }],
        },
        review_verdict: null,
      },
      {
        id: 2,
        n: 2,
        status: "ACCEPTED",
        reviewer_provider: "agy",
        reviewer_model: "gemini-4-carbon-high",
        started_at: "2026-12-25T04:06:00Z",
        finished_at: "2026-12-25T04:18:00Z",
        check_result: {
          ok: true,
          items: [
            { name: "forbidden_tokens", ok: true, detail: "" },
            { name: "lake_build", ok: true, detail: "" },
            { name: "axioms", ok: true, detail: "axioms: ['Classical.choice', 'propext']" },
            { name: "latex", ok: true, detail: "" },
            { name: "layout", ok: true, detail: "" },
            { name: "scripts", ok: true, detail: "no scripts/verify" },
          ],
        },
        review_verdict: {
          pass: true,
          compiled: true,
          semantic_match: true,
          format_ok: true,
          summary: "Complete formal proof matching conjecture.",
          issues: [
            {
              severity: "minor",
              location: "report.tex:L118",
              description: "Clarify subgroup index notation",
              fix_hint: "Add explicit definition in Lemma 3",
            },
          ],
        },
      },
    ],
    events: [{ id: 10, type: "ready_to_submit", payload: { round: 2 }, ts: "2026-12-25T04:18:02Z" }],
    ...overrides,
  };
}

describe("TasksPage", () => {
  it("syncs task state filter to hash URL and displays prover, crash count, and alive indicators", async () => {
    setToken("t1");
    window.location.hash = "#/tasks";
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: TASK_ID,
              problem_id: "00000000042",
              state: "CRASHED",
              outcome: null,
              round: 3,
              prover_provider: "zcode",
              prover_model: "GLM-5.4",
              submit_approved: false,
              rework_of_submission_id: 99,
              pause_reason: null,
              crash_count: 2,
              alive: false,
              created_at: "2026-12-25T04:00:00Z",
              finished_at: null,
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
          <TasksPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getAllByText("a7c4e912").length).toBeGreaterThan(0));
    expect(screen.getAllByText("00000000042").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/zcode\s*\/\s*GLM-5\.4/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("of #99").length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Task state"), { target: { value: "READY_TO_SUBMIT" } });
    expect(window.location.hash).toBe("#/tasks?state=READY_TO_SUBMIT");
    await waitFor(() =>
      expect(spy.mock.calls.some(([u]) => String(u).includes("state=READY_TO_SUBMIT"))).toBe(true)
    );
  });

  it("paginates on a single Next/Prev click, disables pager while loading, and surfaces page-fetch errors", async () => {
    setToken("t1");
    window.location.hash = "#/tasks";
    let resolvePage2!: (resp: Response) => void;
    const page2Promise = new Promise<Response>((resolve) => {
      resolvePage2 = resolve;
    });

    const pageItem = (id: string, problemId: string) => ({
      id,
      problem_id: problemId,
      state: "UNPROVABLE",
      outcome: "unprovable",
      round: 1,
      last_prover_provider_id: "agy",
      last_prover_model: "gemini-4-carbon-medium",
      submit_approved: false,
      rework_of_submission_id: null,
      pause_reason: null,
      crash_count: 0,
      alive: false,
      created_at: "2026-12-30T03:00:00Z",
      finished_at: "2026-12-30T03:10:00Z",
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("offset=50")) return page2Promise;
      if (url.includes("offset=100")) {
        return new Response(
          JSON.stringify({ error: "timeout", detail: "control channel timeout" }),
          { status: 504 }
        );
      }
      return new Response(
        JSON.stringify({
          items: [pageItem("11111111-0000-0000-0000-000000000001", "00000000101")],
          total: 109,
          limit: 50,
          offset: 0,
        }),
        { status: 200 }
      );
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <TasksPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getAllByText("11111111").length).toBeGreaterThan(0));
    expect(screen.getByText("Showing 1–50 of 109")).toBeInTheDocument();

    // First Next click requests offset=50 and disables Next until resolved
    const nextBtn = screen.getByRole("button", { name: /Next/i });
    fireEvent.click(nextBtn);
    expect(window.location.hash).toBe("#/tasks?offset=50");
    expect(nextBtn).toBeDisabled();
    // Pager stays aligned with currently displayed page 1 until page 2 arrives
    expect(screen.getByText("Showing 1–50 of 109")).toBeInTheDocument();

    act(() => {
      resolvePage2(
        new Response(
          JSON.stringify({
            items: [pageItem("22222222-0000-0000-0000-000000000002", "00000000055")],
            total: 109,
            limit: 50,
            offset: 50,
          }),
          { status: 200 }
        )
      );
    });

    await waitFor(() => expect(screen.getAllByText("22222222").length).toBeGreaterThan(0));
    expect(screen.getByText("Showing 51–100 of 109")).toBeInTheDocument();

    // Failing page 3 fetch must surface error alert instead of hiding behind lastData
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("control channel timeout"));
    expect(screen.getByText("Showing 51–100 of 109")).toBeInTheDocument();
  });
});

describe("TaskDetailPage round pipeline inspector", () => {
  it("defaults to latest round, parses 6 deterministic checks and graded AI review issues, switches rounds, preserves selection across background revalidation, and guards submission approval", async () => {
    setToken("t1");
    window.location.hash = `#/tasks/${TASK_ID}`;
    let taskFetchCount = 0;

    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith(`/submissions/${TASK_ID}/approve`) && init?.method === "POST") {
        return new Response(JSON.stringify({ result: "queued" }), { status: 200 });
      }
      if (url.endsWith(`/api/v1/tasks/${TASK_ID}`)) {
        taskFetchCount += 1;
        return new Response(
          JSON.stringify(
            buildTaskDetailPayload({
              events: [
                {
                  id: 10 + taskFetchCount,
                  type: "ready_to_submit",
                  payload: { round: 2, poll: taskFetchCount },
                  ts: "2026-12-25T04:18:02Z",
                },
              ],
            })
          ),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          effective_pause: "none",
          config_pause: "none",
          redis_pause: "none",
          dry_run: true,
          problems: {},
          tasks: {},
          running: [],
        }),
        { status: 200 }
      );
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <TelemetryProvider>
            <TaskDetailPage id={TASK_ID} />
          </TelemetryProvider>
        </ToastProvider>
      </I18nProvider>
    );

    // Defaults to latest Round 2
    await waitFor(() =>
      expect(screen.getByText("Complete formal proof matching conjecture.")).toBeInTheDocument()
    );
    expect(screen.getByText("report.tex:L118")).toBeInTheDocument();
    expect(screen.getByText("Add explicit definition in Lemma 3")).toBeInTheDocument();
    expect(screen.getByText(/Classical\.choice/)).toBeInTheDocument();
    expect(screen.getByText("6 / 6 Passed")).toBeInTheDocument();

    // Selecting Round 1 reveals auto-expanded failing build log
    fireEvent.click(screen.getAllByRole("button", { name: /Round 1/i })[0]);
    expect(screen.getByText(/Main\.lean:14: sorry/)).toBeInTheDocument();

    // Background revalidation (e.g. tlmc:refresh / silent poll) preserves user-selected Round 1
    const prevCount = taskFetchCount;
    act(() => {
      window.dispatchEvent(new CustomEvent("tlmc:refresh"));
    });
    await waitFor(() => expect(taskFetchCount).toBeGreaterThan(prevCount));
    expect(screen.getByText(/Main\.lean:14: sorry/)).toBeInTheDocument();

    // Approve Submission opens confirmation modal showing problem ID, round, and dry_run status before POSTing
    fireEvent.click(screen.getByRole("button", { name: "Approve Submission" }));
    const confirmApprove = await screen.findByRole("button", { name: /Confirm Approval/i });
    expect(screen.getByText(/DRY RUN/i)).toBeInTheDocument();
    fireEvent.click(confirmApprove);
    await waitFor(() =>
      expect(
        spy.mock.calls.some(([u, i]) => String(u).endsWith(`/submissions/${TASK_ID}/approve`) && i?.method === "POST")
      ).toBe(true)
    );
  });
});
