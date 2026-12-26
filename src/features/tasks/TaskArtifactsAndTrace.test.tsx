import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { TelemetryProvider } from "../../app/TelemetryContext";
import { setToken } from "../../auth/token";
import { CodeViewer } from "../../components/domain/CodeViewer";
import { PdfBlobViewer } from "../../components/domain/PdfBlobViewer";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { ProblemDetailPage } from "../problems/ProblemDetailPage";
import { AgentTracePane } from "./AgentTracePane";
import { ArtifactExplorerPane } from "./ArtifactExplorerPane";
import { TaskDetailPage } from "./TaskDetailPage";

const TASK_ID = "a7c4e912-8b14-419b-9c2b-821f5f3e4811";

let createObjectURLSpy: ReturnType<typeof vi.fn>;
let revokeObjectURLSpy: ReturnType<typeof vi.fn>;
const origCreateObjectURL = URL.createObjectURL;
const origRevokeObjectURL = URL.revokeObjectURL;

beforeEach(() => {
  let blobSeq = 0;
  createObjectURLSpy = vi.fn(() => {
    blobSeq += 1;
    return `blob:http://localhost/mock-pdf-${blobSeq}`;
  });
  revokeObjectURLSpy = vi.fn();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: createObjectURLSpy,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: revokeObjectURLSpy,
  });
});

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: origCreateObjectURL,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: origRevokeObjectURL,
  });
});

function clickRadixTab(el: HTMLElement) {
  fireEvent.mouseDown(el, { button: 0 });
  fireEvent.click(el);
}

function wrap(node: React.ReactNode) {
  return (
    <I18nProvider>
      <ToastProvider>
        <TelemetryProvider>{node}</TelemetryProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

function buildPausedTaskPayload(overrides: Record<string, unknown> = {}) {
  return {
    id: TASK_ID,
    problem_id: "00000000042",
    state: "PAUSED_MANUAL",
    resume_stage: "proving",
    resume_after: "2026-12-25T05:00:00Z",
    outcome: null,
    round: 1,
    prover_provider: "zcode",
    prover_model: "GLM-5.4",
    submit_approved: false,
    rework_of_submission_id: null,
    rework_context: null,
    pause_reason: "manual_pause",
    crash_count: 0,
    alive: false,
    created_at: "2026-12-25T04:00:00Z",
    finished_at: null,
    submission: null,
    rounds: [
      {
        id: 1,
        n: 1,
        status: "RUNNING",
        reviewer_provider: null,
        reviewer_model: null,
        started_at: "2026-12-25T04:00:00Z",
        finished_at: null,
        check_result: null,
        review_verdict: null,
      },
    ],
    events: [
      {
        id: 21,
        type: "task_paused_manual",
        payload: { by: "operator" },
        ts: "2026-12-25T04:10:00Z",
      },
    ],
    ...overrides,
  };
}

describe("Stage 3 Task 3: Task artifacts, agent trace, actions, and Problem unprovable/triage trace", () => {
  it("supports Resume Task, Rebind Account, 4-tab hash sync, CodeViewer & PdfBlobViewer with cleanup, and AgentTracePane filtering", async () => {
    setToken("t1");
    window.location.hash = `#/tasks/${TASK_ID}`;

    const calls: Array<{ url: string; method: string; body?: string }> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      calls.push({ url, method, body: typeof init?.body === "string" ? init.body : undefined });

      if (url.endsWith(`/api/v1/tasks/${TASK_ID}`) && method === "GET") {
        return new Response(JSON.stringify(buildPausedTaskPayload()), { status: 200 });
      }
      if (url.endsWith(`/api/v1/tasks/${TASK_ID}/resume`) && method === "POST") {
        return new Response(JSON.stringify({ id: TASK_ID, state: "QUEUED" }), { status: 200 });
      }
      if (url.includes("/api/v1/accounts?role=prover") && method === "GET") {
        return new Response(
          JSON.stringify({
            mode: "managed",
            accounts: [
              {
                id: "acc-1",
                name: "glm-1",
                provider_id: "zai_sub",
                provider_kind: "subscription",
                auth_method: "cli_oauth",
                compatible_agents: ["zcode"],
                subject: "user@example.com",
                priority: 1,
                status: "active",
                status_reason: null,
                cooldown_until: null,
                consecutive_rate_limits: 0,
                max_concurrent: 2,
                active_leases: 0,
                token_expires_at: null,
                created_at: "2026-12-24T00:00:00Z",
              },
              {
                id: "acc-2",
                name: "codex-2",
                provider_id: "codex_sub",
                provider_kind: "subscription",
                auth_method: "cli_oauth",
                compatible_agents: ["codex"],
                subject: "user2@example.com",
                priority: 2,
                status: "active",
                status_reason: null,
                cooldown_until: null,
                consecutive_rate_limits: 0,
                max_concurrent: 2,
                active_leases: 1,
                token_expires_at: null,
                created_at: "2026-12-24T00:00:00Z",
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/profiles")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                name: "zcode-glm-max",
                coding_agent: "zcode",
                provider_id: "zai_sub",
                provider_kind: "subscription",
                model_id: "GLM-5.4",
                thinking_effort: "max",
                description: null,
                allowed_accounts: [],
                referenced_by_roles: ["prover"],
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/accounts")) {
        return new Response(
          JSON.stringify({
            mode: "managed",
            accounts: [
              {
                id: "acc-1",
                name: "glm-1",
                provider_id: "zai_sub",
                provider_kind: "subscription",
                auth_method: "cli_oauth",
                compatible_agents: ["zcode"],
                subject: null,
                priority: 100,
                status: "active",
                status_reason: null,
                cooldown_until: null,
                consecutive_rate_limits: 0,
                max_concurrent: 2,
                active_leases: 0,
                token_expires_at: null,
                created_at: null,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith(`/api/v1/tasks/${TASK_ID}/pin`) && method === "POST") {
        return new Response(JSON.stringify({ id: TASK_ID, pinned_profile_name: "zcode-glm-max", pinned_account_id: "acc-1" }), { status: 200 });
      }
      if (url.includes(`/api/v1/tasks/${TASK_ID}/artifacts?source=workspace`)) {
        return new Response(
          JSON.stringify({
            task_id: TASK_ID,
            source: "workspace",
            available_sources: ["workspace", "round-1"],
            items: [
              { path: "submission/lean/Main.lean", size_bytes: 128, kind: "lean" },
              { path: "submission/report.pdf", size_bytes: 20480, kind: "pdf" },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes(`/api/v1/tasks/${TASK_ID}/artifacts?source=round-1`)) {
        return new Response(
          JSON.stringify({
            task_id: TASK_ID,
            source: "round-1",
            available_sources: ["workspace", "round-1"],
            items: [{ path: "submission/lean/Main.lean", size_bytes: 96, kind: "lean" }],
          }),
          { status: 200 }
        );
      }
      if (url.includes(`/api/v1/tasks/${TASK_ID}/artifacts/text`) && url.includes("source=workspace")) {
        return new Response(
          JSON.stringify({
            task_id: TASK_ID,
            source: "workspace",
            path: "submission/lean/Main.lean",
            size_bytes: 128,
            truncated: false,
            content: "-- Workspace proof\ntheorem main_thm : True := by\n  trivial",
          }),
          { status: 200 }
        );
      }
      if (url.includes(`/api/v1/tasks/${TASK_ID}/artifacts/text`) && url.includes("source=round-1")) {
        return new Response(
          JSON.stringify({
            task_id: TASK_ID,
            source: "round-1",
            path: "submission/lean/Main.lean",
            size_bytes: 96,
            truncated: true,
            content: "-- Round 1 draft\ntheorem draft_thm : True := by\n  sorry",
          }),
          { status: 200 }
        );
      }
      if (url.includes(`/api/v1/tasks/${TASK_ID}/artifacts/pdf`)) {
        return new Response(new Blob(["%PDF-1.4 mock"], { type: "application/pdf" }), { status: 200 });
      }
      if (url.includes(`/api/v1/ctx/runs?task_id=${TASK_ID}`)) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 101,
                task_id: TASK_ID,
                problem_id: "00000000042",
                round_n: 1,
                account_id: "acc-1",
                account_name: "glm-1",
                agent: "zcode",
                role: "prover",
                session_id: "sess-1",
                exit_code: 0,
                timed_out: false,
                failure_kind: null,
                failure_code: null,
                input_tokens: 1500,
                output_tokens: 420,
                cache_hit_tokens: 300,
                cache_miss_tokens: 1200,
                cache_write_30m_tokens: 500,
                cache_write_12h_tokens: 250,
                cost_usd: 0.425,
                started_at: "2026-12-25T04:00:00Z",
                ended_at: "2026-12-25T04:05:00Z",
                archived: true,
                step_count: 2,
              },
              {
                id: 102,
                task_id: TASK_ID,
                problem_id: "00000000042",
                round_n: 2,
                account_id: "acc-2",
                account_name: "codex-2",
                agent: "codex",
                role: "prover",
                session_id: "sess-2",
                exit_code: null,
                timed_out: false,
                failure_kind: null,
                failure_code: null,
                input_tokens: null,
                output_tokens: null,
                started_at: "2026-12-25T04:06:00Z",
                ended_at: null,
                archived: false,
                step_count: 0,
              },
            ],
            total: 2,
            limit: 50,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/ctx/runs/101/steps")) {
        const isThinkingOnly = url.includes("kind=thinking");
        return new Response(
          JSON.stringify({
            run: {
              id: 101,
              task_id: TASK_ID,
              problem_id: "00000000042",
              round_n: 1,
              account_id: "acc-1",
              account_name: "glm-1",
              agent: "zcode",
              role: "prover",
              session_id: "sess-1",
              exit_code: 0,
              timed_out: false,
              failure_kind: null,
              failure_code: null,
              input_tokens: 1500,
              output_tokens: 420,
              cache_hit_tokens: 300,
              cache_miss_tokens: 1200,
              cache_write_30m_tokens: 500,
              cache_write_12h_tokens: 250,
              cost_usd: 0.425,
              started_at: "2026-12-25T04:00:00Z",
              ended_at: "2026-12-25T04:05:00Z",
              archived: true,
              step_count: 2,
            },
            items: isThinkingOnly
              ? [
                  {
                    id: 1,
                    step_idx: 0,
                    kind: "thinking",
                    content: "Analyze subgroup divisibility step",
                    truncated: false,
                    ts: "2026-12-25T04:01:00Z",
                  },
                ]
              : [
                  {
                    id: 1,
                    step_idx: 0,
                    kind: "thinking",
                    content: "Analyze subgroup divisibility step",
                    truncated: false,
                    ts: "2026-12-25T04:01:00Z",
                  },
                  {
                    id: 2,
                    step_idx: 1,
                    kind: "tool_call",
                    content: "lake build Main",
                    truncated: false,
                    ts: "2026-12-25T04:02:00Z",
                  },
                ],
            total: isThinkingOnly ? 1 : 2,
            limit: 100,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/ctx/runs/102/steps")) {
        return new Response(
          JSON.stringify({
            run: {
              id: 102,
              task_id: TASK_ID,
              problem_id: "00000000042",
              round_n: 2,
              account_id: "acc-2",
              account_name: "codex-2",
              agent: "codex",
              role: "prover",
              session_id: "sess-2",
              exit_code: null,
              timed_out: false,
              failure_kind: null,
              failure_code: null,
              input_tokens: null,
              output_tokens: null,
              started_at: "2026-12-25T04:06:00Z",
              ended_at: null,
              archived: false,
              step_count: 0,
            },
            items: [],
            total: 0,
            limit: 100,
            offset: 0,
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

    const view = render(wrap(<TaskDetailPage id={TASK_ID} />));

    // Default tab is Pipeline; Resume Task and Pin / Unpin buttons appear for PAUSED_MANUAL + alive=false
    await waitFor(() => expect(screen.getByRole("button", { name: "Resume Task" })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Pin / Unpin" })).toBeInTheDocument();
    expect(screen.getByText("Soft Affinity")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Pipeline/i })).toHaveAttribute("aria-selected", "true");

    // Resume Task confirm flow -> POST /api/v1/tasks/:id/resume
    fireEvent.click(screen.getByRole("button", { name: "Resume Task" }));
    const confirmResume = await screen.findByRole("button", { name: /Confirm/i });
    fireEvent.click(confirmResume);
    await waitFor(() =>
      expect(
        calls.some((c) => c.url.endsWith(`/api/v1/tasks/${TASK_ID}/resume`) && c.method === "POST")
      ).toBe(true)
    );

    // Pin Task flow -> loads GET /api/v1/profiles and posts POST /api/v1/tasks/:id/pin
    fireEvent.click(screen.getByRole("button", { name: "Pin / Unpin" }));
    await screen.findByRole("option", { name: /glm-1/i });
    const acctSelect = screen.getByLabelText("Optional Specific Account");
    fireEvent.change(acctSelect, { target: { value: "glm-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Pin Task" }));
    await waitFor(() =>
      expect(
        calls.some(
          (c) =>
            c.url.endsWith(`/api/v1/tasks/${TASK_ID}/pin`) &&
            c.method === "POST" &&
            c.body === JSON.stringify({ profile_name: "zcode-glm-max", account_name: "glm-1" })
        )
      ).toBe(true)
    );

    // Switch to Events tab -> syncs ?tab=events and displays task events
    clickRadixTab(screen.getByRole("tab", { name: /Events/i }));
    await waitFor(() => expect(screen.getByText("task_paused_manual")).toBeInTheDocument());
    expect(window.location.hash).toContain("tab=events");

    // Switch to Artifacts tab -> syncs ?tab=artifacts, auto-selects Main.lean
    clickRadixTab(screen.getByRole("tab", { name: /Artifacts/i }));
    await waitFor(() => expect(screen.getByText(/Workspace proof/)).toBeInTheDocument());
    expect(window.location.hash).toContain("tab=artifacts");
    expect(screen.getByText("theorem")).toBeInTheDocument();

    // Switch source from workspace -> round-1
    const sourceSelect = screen.getByLabelText("Source");
    fireEvent.change(sourceSelect, { target: { value: "round-1" } });
    await waitFor(() => expect(screen.getByText(/Round 1 draft/)).toBeInTheDocument());
    expect(screen.getByText(/File preview truncated/i)).toBeInTheDocument();

    // Switch back to workspace and select submission/report.pdf -> PdfBlobViewer via apiFetchBlob
    fireEvent.change(sourceSelect, { target: { value: "workspace" } });
    await waitFor(() => expect(screen.getByText("submission/report.pdf")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /submission\/report\.pdf/i }));

    await waitFor(() => expect(screen.getByTitle("Report PDF")).toBeInTheDocument());
    const pdfIframe = screen.getByTitle("Report PDF");
    expect(pdfIframe).toHaveAttribute("src", expect.stringMatching(/^blob:/));
    expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
    expect(calls.some((c) => c.url.includes(`/api/v1/tasks/${TASK_ID}/artifacts/pdf?source=workspace`))).toBe(true);

    // Switching back to Main.lean revokes the PDF blob URL
    fireEvent.click(screen.getByRole("button", { name: /submission\/lean\/Main\.lean/i }));
    await waitFor(() => expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:http://localhost/mock-pdf-1"));

    // Switch to Agent Trace tab -> syncs ?tab=trace, renders runs including unarchived run 102 and 6-bucket cache/cost
    clickRadixTab(screen.getByRole("tab", { name: /Agent Trace/i }));
    await waitFor(() => expect(screen.getByText("Analyze subgroup divisibility step")).toBeInTheDocument());
    expect(window.location.hash).toContain("tab=trace");
    expect(screen.getByText("lake build Main")).toBeInTheDocument();
    expect(screen.getByText("Unarchived")).toBeInTheDocument();
    expect(screen.getAllByText("$0.4250").length).toBeGreaterThan(0);
    expect(screen.getAllByText("30m Cache Write").length).toBeGreaterThan(0);
    expect(screen.getAllByText("12h Cache Write").length).toBeGreaterThan(0);

    // Filter steps by kind chip "thinking"
    fireEvent.click(screen.getByRole("button", { name: "thinking" }));
    await waitFor(() =>
      expect(calls.some((c) => c.url.includes("/api/v1/ctx/runs/101/steps") && c.url.includes("kind=thinking"))).toBe(
        true
      )
    );
    expect(screen.queryByText("lake build Main")).not.toBeInTheDocument();

    // Clicking unarchived run 102 handles archived === false gracefully without crashing
    fireEvent.click(screen.getByRole("button", { name: /#102/i }));
    await waitFor(() =>
      expect(calls.some((c) => c.url.includes("/api/v1/ctx/runs/102/steps"))).toBe(true)
    );
    expect(screen.getByText(/No steps recorded for this run/i)).toBeInTheDocument();

    view.unmount();
  });

  it("renders UNPROVABLE.md report via MarkdownMath and opens AgentRunTraceSheet when clicking triage agent_run_id", async () => {
    setToken("t1");
    window.location.hash = "#/problems/00000000099";

    const calls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.endsWith("/api/v1/problems/00000000099")) {
        return new Response(
          JSON.stringify({
            id: "00000000099",
            local_status: "unprovable",
            upstream_status: "open",
            first_solver: null,
            triage_score: 0.15,
            triage_notes: {
              well_defined: true,
              likely_false: true,
              est_difficulty: "hard",
              small_counterexample_hint: "Fails at n = 6",
              agent_run_id: 777,
            },
            unprovable_category: "counterexample",
            rework_max_submissions: null,
            effective_rework_limit: 5,
            foreign_open_prs: [],
            last_synced_at: "2026-12-25T04:00:00Z",
            statement_md: "Prove $P(n)$ for all $n$.",
            statement_truncated: false,
            tasks: [],
            submissions: [],
            rejections: [],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/problems/00000000099/unprovable-report")) {
        return new Response(
          JSON.stringify({
            problem_id: "00000000099",
            path: "UNPROVABLE.md",
            content: "## Counterexample\n\nFor $n = 6$, we obtain $P(6) = \\text{false}$.",
            truncated: false,
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/ctx/runs/777/steps")) {
        return new Response(
          JSON.stringify({
            run: {
              id: 777,
              task_id: null,
              problem_id: "00000000099",
              round_n: null,
              account_id: "acc-1",
              account_name: "glm-1",
              agent: "zcode",
              role: "triage",
              session_id: "triage-777",
              exit_code: 0,
              timed_out: false,
              failure_kind: null,
              failure_code: null,
              input_tokens: 800,
              output_tokens: 200,
              started_at: "2026-12-25T03:00:00Z",
              ended_at: "2026-12-25T03:01:00Z",
              archived: true,
              step_count: 1,
            },
            items: [
              {
                id: 501,
                step_idx: 0,
                kind: "text",
                content: "Counterexample found at n = 6 during triage.",
                truncated: false,
                ts: "2026-12-25T03:00:30Z",
              },
            ],
            total: 1,
            limit: 100,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    const { container } = render(
      <I18nProvider>
        <ToastProvider>
          <ProblemDetailPage id="00000000099" />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByText("Unprovable Report")).toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Counterexample" })).toBeInTheDocument()
    );
    expect(calls.some((u) => u.endsWith("/api/v1/problems/00000000099/unprovable-report"))).toBe(true);
    // KaTeX rendered inside UNPROVABLE.md as well as statement
    expect(container.querySelectorAll(".katex").length).toBeGreaterThanOrEqual(2);

    // Click triage agent_run_id #777 to open AgentRunTraceSheet
    const triageRunBtn = screen.getByRole("button", { name: "#777" });
    fireEvent.click(triageRunBtn);

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Triage Run #777")).toBeInTheDocument();
    await waitFor(() =>
      expect(within(dialog).getByText("Counterexample found at n = 6 during triage.")).toBeInTheDocument()
    );
  });

  it("renders LaTeX/JSON CodeViewer, PdfBlobViewer retry + unmount revoke, markdown toggle, 404 empty artifacts, and highlighted trace step", async () => {
    setToken("t1");

    // CodeViewer for LaTeX, JSON, and Lean block comments
    const codeView = render(
      wrap(
        <div>
          <CodeViewer
            language="latex"
            path="submission/report.tex"
            sizeBytes={2048}
            content={"% LaTeX comment\n\\begin{theorem} $x^2 = 1$ \\end{theorem}"}
          />
          <CodeViewer
            language="json"
            path="verdict.json"
            content={'{\n  "pass": true,\n  "count": 3,\n  "note": null\n}'}
          />
          <CodeViewer
            language="lean"
            path="Main.lean"
            content={"/- block\ncomment -/\ntheorem t : True := by sorry"}
          />
        </div>
      )
    );
    expect(screen.getByText("\\begin")).toBeInTheDocument();
    expect(screen.getByText("$x^2 = 1$")).toBeInTheDocument();
    expect(screen.getByText('"pass"')).toBeInTheDocument();
    expect(screen.getByText("sorry")).toBeInTheDocument();
    codeView.unmount();

    // PdfBlobViewer error + retry + unmount cleanup
    let pdfAttempt = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/artifacts/pdf")) {
        pdfAttempt += 1;
        if (pdfAttempt === 1) {
          return new Response(JSON.stringify({ error: "missing", detail: "Not built" }), { status: 404 });
        }
        return new Response(new Blob(["%PDF-1.4"], { type: "application/pdf" }), { status: 200 });
      }
      if (url.includes("/artifacts?source=workspace")) {
        return new Response(JSON.stringify({ error: "not_found", detail: "No artifacts" }), { status: 404 });
      }
      if (url.includes("/ctx/runs?task_id=task-hl")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 88,
                task_id: "task-hl",
                problem_id: "00000000001",
                round_n: 1,
                account_id: null,
                account_name: null,
                agent: "zcode",
                role: "prover",
                session_id: null,
                exit_code: 0,
                timed_out: false,
                failure_kind: null,
                failure_code: null,
                input_tokens: null,
                output_tokens: null,
                started_at: null,
                ended_at: null,
                archived: true,
                step_count: 2,
              },
            ],
            total: 1,
            limit: 50,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      if (url.includes("/ctx/runs/88/steps")) {
        return new Response(
          JSON.stringify({
            run: {
              id: 88,
              task_id: "task-hl",
              problem_id: "00000000001",
              round_n: 1,
              account_id: null,
              account_name: null,
              agent: "zcode",
              role: "prover",
              session_id: null,
              exit_code: 0,
              timed_out: false,
              failure_kind: null,
              failure_code: null,
              input_tokens: null,
              output_tokens: null,
              started_at: null,
              ended_at: null,
              archived: true,
              step_count: 2,
            },
            items: [
              { id: 1, step_idx: 4, kind: "text", content: "Normal step", truncated: false, ts: null },
              { id: 2, step_idx: 5, kind: "tool_result", content: "Target error step", truncated: true, ts: null },
            ],
            total: 2,
            limit: 100,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    const pdfView = render(wrap(<PdfBlobViewer taskId={TASK_ID} source="workspace" />));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByTitle("Report PDF")).toBeInTheDocument());
    pdfView.unmount();
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);

    // ArtifactExplorerPane 404 empty state
    const emptyArtView = render(wrap(<ArtifactExplorerPane taskId={TASK_ID} />));
    await waitFor(() => expect(screen.getByText("No artifacts available for this source.")).toBeInTheDocument());
    emptyArtView.unmount();

    // AgentTracePane highlights matching step_idx
    const traceView = render(wrap(<AgentTracePane taskId="task-hl" initialRunId={88} highlightStepIdx={5} />));
    await waitFor(() => expect(screen.getByText("Target error step")).toBeInTheDocument());
    const highlighted = traceView.container.querySelector('[data-highlighted="true"]');
    expect(highlighted).not.toBeNull();
    expect(highlighted?.textContent).toContain("Target error step");
    traceView.unmount();
  });

  it("renders Running badge and live steps for an active in-progress agent run", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/ctx/runs?task_id=task-live")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 99,
                task_id: "task-live",
                problem_id: "00000000060",
                round_n: 1,
                account_id: "acc-1",
                account_name: "GPT-6.3-Astra",
                agent: "zcode",
                role: "prover",
                session_id: "sess-live-99",
                exit_code: null,
                timed_out: false,
                failure_kind: null,
                failure_code: null,
                input_tokens: 300,
                output_tokens: 80,
                cache_hit_tokens: 200,
                cache_miss_tokens: 100,
                started_at: "2026-12-26T06:00:00Z",
                ended_at: null,
                archived: false,
                running: true,
                live: true,
                step_count: 1,
              },
            ],
            total: 1,
            limit: 50,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      if (url.includes("/ctx/runs/99/steps")) {
        return new Response(
          JSON.stringify({
            run: {
              id: 99,
              task_id: "task-live",
              problem_id: "00000000060",
              round_n: 1,
              account_id: "acc-1",
              account_name: "GPT-6.3-Astra",
              agent: "zcode",
              role: "prover",
              session_id: "sess-live-99",
              exit_code: null,
              timed_out: false,
              failure_kind: null,
              failure_code: null,
              input_tokens: 300,
              output_tokens: 80,
              cache_hit_tokens: 200,
              cache_miss_tokens: 100,
              started_at: "2026-12-26T06:00:00Z",
              ended_at: null,
              archived: false,
              running: true,
              live: true,
              step_count: 1,
            },
            items: [
              {
                id: 1,
                step_idx: 0,
                kind: "thinking",
                content: "Live Lean 4 tactic exploration",
                truncated: false,
                ts: "2026-12-26T06:00:05Z",
                duration_ms: 4200,
                input_tokens: 300,
                output_tokens: 80,
                cache_hit_tokens: 200,
                cache_miss_tokens: 100,
              },
            ],
            total: 1,
            limit: 100,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    const view = render(wrap(<AgentTracePane taskId="task-live" />));
    await waitFor(() => expect(screen.getByText("Live Lean 4 tactic exploration")).toBeInTheDocument());
    expect(screen.getAllByText("Running").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Unarchived")).not.toBeInTheDocument();
    expect(screen.getByText("4.2s")).toBeInTheDocument();
    expect(screen.getAllByText("380 tokens").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Cache Hit").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Cache Miss").length).toBeGreaterThanOrEqual(2);
    view.unmount();
  });
});
