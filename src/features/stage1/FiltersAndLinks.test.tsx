import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { TelemetryProvider } from "../../app/TelemetryContext";
import { setToken } from "../../auth/token";
import { PrDetailSheet } from "../../components/domain/PrDetailSheet";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { ProblemsPage } from "../problems/ProblemsPage";
import { PullRequestsPage } from "../prs/PullRequestsPage";
import { ReworkPage } from "../rework/ReworkPage";
import { TaskDetailPage } from "../tasks/TaskDetailPage";
import { TasksPage } from "../tasks/TasksPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

function wrap(node: React.ReactNode) {
  return (
    <I18nProvider>
      <ToastProvider>{node}</ToastProvider>
    </I18nProvider>
  );
}

describe("Stage 1 filters, Rework multi-page scan & dirty bar, and GitHub proof links", () => {
  it("syncs max_triage on ProblemsPage and debounced problem_id on TasksPage and PullRequestsPage without empty problem_id", async () => {
    setToken("t1");
    const urls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      urls.push(String(input));
      return new Response(JSON.stringify({ items: [], total: 0, limit: 50, offset: 0 }), { status: 200 });
    });

    window.location.hash = "#/problems";
    const pRender = render(wrap(<ProblemsPage />));
    await waitFor(() => expect(urls.some((u) => u.includes("/api/v1/problems?"))).toBe(true));

    fireEvent.change(screen.getByLabelText("Max triage"), { target: { value: "0.7" } });
    expect(window.location.hash).toContain("max_triage=0.7");
    await waitFor(() => expect(urls.some((u) => u.includes("max_triage=0.7"))).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(window.location.hash).not.toContain("max_triage");
    pRender.unmount();

    urls.length = 0;
    window.location.hash = "#/tasks";
    const tRender = render(wrap(<TasksPage />));
    await waitFor(() => expect(urls.some((u) => u.includes("/api/v1/tasks?"))).toBe(true));
    expect(urls.some((u) => u.includes("problem_id="))).toBe(false);

    fireEvent.change(screen.getByLabelText("Problem ID"), { target: { value: "00000000042" } });
    await waitFor(() => expect(urls.some((u) => u.includes("problem_id=00000000042"))).toBe(true));
    expect(window.location.hash).toContain("problem_id=00000000042");
    tRender.unmount();

    urls.length = 0;
    window.location.hash = "#/prs";
    render(wrap(<PullRequestsPage />));
    await waitFor(() => expect(urls.some((u) => u.includes("/api/v1/prs?"))).toBe(true));
    expect(urls.some((u) => u.includes("problem_id="))).toBe(false);

    fireEvent.change(screen.getByLabelText("Problem ID"), { target: { value: "00000000099" } });
    await waitFor(() => expect(urls.some((u) => u.includes("problem_id=00000000099"))).toBe(true));
    expect(window.location.hash).toContain("problem_id=00000000099");
  });

  it("loads server-side paginated rejected PRs on ReworkPage, shows UnsavedChangesBar & revert, and edits per-problem limit", async () => {
    setToken("t1");
    window.location.hash = "#/rework";
    const calls: Array<{ url: string; method?: string; body?: string }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method, body: typeof init?.body === "string" ? init.body : undefined });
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
            rejections: { pending: 2 },
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/problems/00000000051/rework/limit") && init?.method === "PUT") {
        return new Response(JSON.stringify({ problem_id: "00000000051", limit: 15 }), { status: 200 });
      }
      if (url.includes("offset=50")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 51,
                task_id: "00000000-0000-0000-0000-000000000051",
                problem_id: "00000000051",
                branch: "submission-00000000051",
                pr_number: 510,
                pr_url: "https://github.com/org/repo/pull/510",
                pr_state: "closed",
                attempt_no: 2,
                rework_of_submission_id: null,
                created_at: null,
                rejection: {
                  id: 9,
                  kind: "closed",
                  category: "proof_gap",
                  summary: "page 2 rejection",
                  action_items: [],
                  status: "pending",
                  detected_at: null,
                },
              },
            ],
            total: 51,
            limit: 50,
            offset: 50,
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 1,
              task_id: "00000000-0000-0000-0000-000000000001",
              problem_id: "00000000001",
              branch: "submission-00000000001",
              pr_number: 101,
              pr_url: "https://github.com/org/repo/pull/101",
              pr_state: "closed",
              attempt_no: 1,
              rework_of_submission_id: null,
              created_at: null,
              rejection: {
                id: 1,
                kind: "closed",
                category: "lean_error",
                summary: "page 1 rejection",
                action_items: [],
                status: "pending",
                detected_at: null,
              },
            },
          ],
          total: 51,
          limit: 50,
          offset: 0,
        }),
        { status: 200 }
      );
    });

    render(wrap(<ReworkPage />));

    await waitFor(() => expect(screen.getAllByText("page 1 rejection").length).toBeGreaterThan(0));
    expect(calls.some((c) => c.url.includes("prs?has_rejection=true&limit=50&offset=0"))).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(screen.getAllByText("page 2 rejection").length).toBeGreaterThan(0));
    expect(calls.some((c) => c.url.includes("prs?has_rejection=true&limit=50&offset=50"))).toBe(true);

    // Dirty tracking + was value + UnsavedChangesBar + revert
    const maxSubsInput = screen.getByLabelText("Max submissions per problem");
    fireEvent.change(maxSubsInput, { target: { value: "15" } });
    expect(screen.getByText(/1 unsaved change/i)).toBeInTheDocument();
    expect(screen.getByText(/was 10/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /revert field/i }));
    expect(maxSubsInput).toHaveValue(10);
    expect(screen.queryByText(/1 unsaved change/i)).not.toBeInTheDocument();

    // Per-problem inline limit edit
    fireEvent.click(screen.getAllByRole("button", { name: "Set Limit" })[0]);
    const limitInput = screen.getByLabelText("Edit per-problem rework limit");
    fireEvent.change(limitInput, { target: { value: "15" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(
        calls.some(
          (c) =>
            c.url.endsWith("/api/v1/problems/00000000051/rework/limit") &&
            c.method === "PUT" &&
            c.body === JSON.stringify({ limit: 15 })
        )
      ).toBe(true)
    );
  });

  it("renders GitHub proof deep-links in PrDetailSheet and TaskDetailPage and supports optional unlock limit", async () => {
    setToken("t1");
    const calls: Array<{ url: string; method?: string; body?: string }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method, body: typeof init?.body === "string" ? init.body : undefined });
      if (url.endsWith("/api/v1/config")) {
        return new Response(
          JSON.stringify({
            fork_repo: "Alice/The-Last-Math-Competition",
            upstream_repo: "RSI-Labs/The-Last-Math-Competition",
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/prs/128")) {
        return new Response(
          JSON.stringify({
            id: 128,
            task_id: "4e21b809-0000-0000-0000-000000000001",
            problem_id: "00000000019",
            branch: "submission-00000000019",
            submission_dir: "submissions/00000000019",
            commit_sha: "deadbeef1234",
            pr_number: 128,
            pr_url: "https://github.com/RSI-Labs/The-Last-Math-Competition/pull/128",
            pr_state: "closed",
            attempt_no: 10,
            rework_of_submission_id: null,
            created_at: "2026-12-25T01:00:00Z",
            rejection: {
              id: 7,
              kind: "closed",
              category: "lean_error",
              summary: "Toolchain mismatch",
              action_items: [],
              status: "exhausted",
              detected_at: "2026-12-25T02:00:00Z",
            },
            history: [],
            pr_comments: [],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/problems/00000000019/rework/unlock") && init?.method === "POST") {
        return new Response(JSON.stringify({ problem_id: "00000000019", limit: 20 }), { status: 200 });
      }
      if (url.endsWith("/api/v1/tasks/task-1")) {
        return new Response(
          JSON.stringify({
            id: "task-1",
            problem_id: "00000000019",
            state: "SUBMITTED",
            resume_stage: null,
            resume_after: null,
            outcome: "submitted",
            round: 1,
            prover_provider: "zcode",
            prover_model: "GLM-5.4",
            submit_approved: true,
            rework_of_submission_id: null,
            rework_context: null,
            pause_reason: null,
            crash_count: 0,
            alive: false,
            created_at: "2026-12-25T01:00:00Z",
            finished_at: "2026-12-25T01:10:00Z",
            submission: {
              id: 128,
              pr_number: 128,
              pr_url: "https://github.com/RSI-Labs/The-Last-Math-Competition/pull/128",
              pr_state: "open",
              attempt_no: 1,
              branch: "submission-00000000019",
            },
            rounds: [],
            events: [],
          }),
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

    const sheetRender = render(
      wrap(<PrDetailSheet submissionId={128} onClose={() => {}} />)
    );

    await waitFor(() => expect(screen.getByText("Proof Artifacts on GitHub")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /Main\.lean/i })).toHaveAttribute(
      "href",
      "https://github.com/Alice/The-Last-Math-Competition/blob/deadbeef1234/submissions/00000000019/lean/Main.lean"
    );
    expect(screen.getByRole("link", { name: /report\.tex/i })).toHaveAttribute(
      "href",
      "https://github.com/Alice/The-Last-Math-Competition/blob/deadbeef1234/submissions/00000000019/report.tex"
    );
    expect(screen.getByRole("link", { name: /report\.pdf/i })).toHaveAttribute(
      "href",
      "https://github.com/Alice/The-Last-Math-Competition/blob/deadbeef1234/submissions/00000000019/report.pdf"
    );
    expect(screen.getByRole("link", { name: /Commit/i })).toHaveAttribute(
      "href",
      "https://github.com/Alice/The-Last-Math-Competition/commit/deadbeef1234"
    );

    // Optional unlock limit input
    const unlockLimitInput = screen.getByLabelText("Optional limit (blank = +1)");
    fireEvent.change(unlockLimitInput, { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: /Unlock Rework/i }));
    await waitFor(() =>
      expect(
        calls.some(
          (c) =>
            c.url.endsWith("/api/v1/problems/00000000019/rework/unlock") &&
            c.method === "POST" &&
            c.body === JSON.stringify({ limit: 20 })
        )
      ).toBe(true)
    );
    sheetRender.unmount();

    // TaskDetailPage also renders GitHub proof links when submission + config present
    render(
      wrap(
        <TelemetryProvider>
          <TaskDetailPage id="task-1" />
        </TelemetryProvider>
      )
    );

    await waitFor(() => expect(screen.getByRole("link", { name: /Main\.lean/i })).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /Main\.lean/i })).toHaveAttribute(
      "href",
      "https://github.com/Alice/The-Last-Math-Competition/blob/submission-00000000019/submissions/00000000019/lean/Main.lean"
    );
  });
});
