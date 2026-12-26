import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { ReworkPage } from "../rework/ReworkPage";
import { ConfigPage } from "./ConfigPage";

const BASE_CONFIG = {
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
};

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("Grouped ConfigPage & visual revision diffs", () => {
  it("renders 5 domain cards, highlights dirty fields with UnsavedChangesBar, supports Discard/revert, and shows visual revision chips", async () => {
    setToken("t1");
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/config/schema")) {
        return new Response(
          JSON.stringify({
            editable: ["max_parallel", "dry_run", "triage."],
            protected: ["isolation."],
            settings_schema: {},
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/config/revisions")) {
        return new Response(
          JSON.stringify({
            items: [{ id: 14, ts: "2026-12-25T03:12:00Z", actor: "session-4", diff: { max_parallel: [2, 4] } }],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify(BASE_CONFIG), { status: 200 });
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <ConfigPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByLabelText("Max Parallel Workers")).toHaveValue(4));

    // All 5 semantic domain cards rendered
    expect(screen.getByText("Concurrency & Pause")).toBeInTheDocument();
    expect(screen.getByText("Triage")).toBeInTheDocument();
    expect(screen.getByText("Models & Review Policy")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sync All Tasks" })).toBeInTheDocument();
    expect(screen.getByText("Quota Thresholds")).toBeInTheDocument();
    expect(screen.getByText("Submission & Polling")).toBeInTheDocument();

    // Visual diff table renders #14, session-4, and rose->emerald 2 -> 4 chips
    expect(screen.getByText("#14")).toBeInTheDocument();
    expect(screen.getByText("session-4")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();

    // Editing max_parallel shows floating unsaved changes bar and "was 4" indicator
    fireEvent.change(screen.getByLabelText("Max Parallel Workers"), { target: { value: "8" } });
    expect(screen.getByText(/1 unsaved change/i)).toBeInTheDocument();
    expect(screen.getByText(/was 4/i)).toBeInTheDocument();

    // Inline diff preview toggle inside UnsavedChangesBar
    fireEvent.click(screen.getByRole("button", { name: /preview diff/i }));
    expect(screen.getByText("8")).toBeInTheDocument();

    // Single-field revert restores original value
    fireEvent.click(screen.getByRole("button", { name: /revert field/i }));
    expect(screen.getByLabelText("Max Parallel Workers")).toHaveValue(4);
    expect(screen.queryByText(/1 unsaved change/i)).not.toBeInTheDocument();

    // Edit again and verify Discard restores original value 4 and hides floating bar
    fireEvent.change(screen.getByLabelText("Max Parallel Workers"), { target: { value: "8" } });
    expect(screen.getByText(/1 unsaved change/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.getByLabelText("Max Parallel Workers")).toHaveValue(4);
    expect(screen.queryByText(/1 unsaved change/i)).not.toBeInTheDocument();
  });

  it("guards protected settings behind Edit Protected unlock, confirmation checkbox, and audit reason", async () => {
    setToken("t1");
    const calls: Array<{ url: string; method?: string; body?: string }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method, body: typeof init?.body === "string" ? init.body : undefined });
      if (url.endsWith("/api/v1/config") && init?.method === "PUT") {
        return new Response(JSON.stringify({ revision: 15, changed: { "isolation.enabled": [true, false] } }), { status: 200 });
      }
      if (url.endsWith("/api/v1/config/schema")) {
        return new Response(JSON.stringify({ editable: ["max_parallel", "dry_run"], protected: ["isolation."], settings_schema: {} }), {
          status: 200,
        });
      }
      if (url.endsWith("/api/v1/config/revisions")) {
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
      }
      return new Response(JSON.stringify(BASE_CONFIG), { status: 200 });
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <ConfigPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByLabelText("Max Parallel Workers")).toHaveValue(4));

    // Dry Run is directly editable without unlocking protected settings
    expect(screen.getByLabelText(/Dry Run/i)).not.toBeDisabled();

    // Protected switch is locked initially
    expect(screen.getByLabelText(/Isolation Enabled/i)).toBeDisabled();

    // Unlock protected section
    fireEvent.click(screen.getByRole("button", { name: "Edit Protected…" }));
    const isolationToggle = screen.getByLabelText(/Isolation Enabled/i);
    expect(isolationToggle).not.toBeDisabled();
    fireEvent.click(isolationToggle);

    // Save button remains disabled until both reason and confirm checkbox are provided
    const saveProtectedBtn = screen.getByRole("button", { name: "Save Protected Changes" });
    expect(saveProtectedBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Reason for protected change"), {
      target: { value: "Temporarily disable sandbox" },
    });
    expect(saveProtectedBtn).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox", { name: /confirm/i }));
    expect(saveProtectedBtn).not.toBeDisabled();

    fireEvent.click(saveProtectedBtn);
    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));

    const put = calls.find((c) => c.method === "PUT");
    expect(put?.body).toBe(
      JSON.stringify({
        patch: { "isolation.enabled": false },
        confirm: true,
        reason: "Temporarily disable sandbox",
      })
    );
  });
});

describe("ReworkPage rejection KPI strip, PrDetailSheet, and Unlock", () => {
  it("renders rejection KPI counts, opens PrDetailSheet via Details, and unlocks exhausted problems", async () => {
    setToken("t1");
    window.location.hash = "#/rework";
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/rework/settings")) {
        return new Response(
          JSON.stringify({
            settings: {
              enabled: true,
              mode: "manual",
              detect: "both",
              resubmit_strategy: "update_or_new",
              max_submissions_per_problem: 8,
              poll_minutes: 15,
            },
            rejections: { exhausted: 2, reworking: 1 },
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/prs/3")) {
        return new Response(
          JSON.stringify({
            id: 3,
            task_id: "00000000-0000-0000-0000-000000000001",
            problem_id: "00000000001",
            branch: "tlmc/00000000001",
            commit_sha: "abc1234",
            submission_dir: "submissions/00000000001",
            pr_number: 12,
            pr_url: "https://github.com/example/repo/pull/12",
            pr_state: "closed",
            attempt_no: 8,
            rework_of_submission_id: null,
            created_at: "2026-12-25T01:00:00Z",
            rejection: {
              id: 1,
              kind: "closed",
              category: "lean_error",
              summary: "Proof still contains sorry in Lemma 2",
              action_items: ["Remove sorry in Lemma 2"],
              status: "exhausted",
              detected_at: "2026-12-25T02:00:00Z",
            },
            pr_comments: [
              {
                author: "reviewer-bot",
                state: "CHANGES_REQUESTED",
                body: "Please fix Lemma 2.",
                created_at: "2026-12-25T01:30:00Z",
              },
            ],
            history: [
              {
                id: 3,
                task_id: "00000000-0000-0000-0000-000000000001",
                pr_number: 12,
                pr_url: null,
                pr_state: "closed",
                attempt_no: 8,
                created_at: "2026-12-25T01:00:00Z",
              },
            ],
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
                branch: "tlmc/00000000001",
                pr_number: 12,
                pr_url: "https://github.com/example/repo/pull/12",
                pr_state: "closed",
                attempt_no: 8,
                rework_of_submission_id: null,
                created_at: null,
                rejection: {
                  id: 1,
                  kind: "closed",
                  category: "lean_error",
                  summary: "Proof still contains sorry in Lemma 2",
                  action_items: [],
                  status: "exhausted",
                  detected_at: null,
                },
              },
            ],
            total: 1,
            limit: 50,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/problems/00000000001/rework/unlock") && init?.method === "POST") {
        return new Response(JSON.stringify({ problem_id: "00000000001", limit: 9 }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <ReworkPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByLabelText("Rejection detection")).toHaveValue("both"));
    expect(screen.getByLabelText("Resubmit strategy")).toHaveValue("update_or_new");

    // Rejection KPI strip renders counts
    expect(screen.getByText("reworking")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();

    // Clicking Unlock triggers POST problems/00000000001/rework/unlock
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    await waitFor(() =>
      expect(
        spy.mock.calls.some(
          ([u, i]) => String(u).endsWith("/api/v1/problems/00000000001/rework/unlock") && i?.method === "POST"
        )
      ).toBe(true)
    );

    // Clicking Details opens PrDetailSheet for PR #12
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    await waitFor(() => expect(screen.getByText("PR #12")).toBeInTheDocument());
    expect(screen.getByText("Remove sorry in Lemma 2")).toBeInTheDocument();
  });

  it("saves pending changes and posts POST /api/v1/tasks/sync-policy when confirming Sync All Tasks", async () => {
    setToken("t1");
    const calls: Array<{ url: string; method?: string; body?: string }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method, body: typeof init?.body === "string" ? init.body : undefined });
      if (url.endsWith("/api/v1/config") && init?.method === "PUT") {
        return new Response(JSON.stringify({ revision: 16 }), { status: 200 });
      }
      if (url.endsWith("/api/v1/tasks/sync-policy") && init?.method === "POST") {
        return new Response(
          JSON.stringify({ synced: 4, already_auto: 8, skipped_running: 0, task_ids: ["a", "b", "c", "d"] }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/config/schema")) {
        return new Response(JSON.stringify({ editable: ["prover."], protected: [], settings_schema: {} }), {
          status: 200,
        });
      }
      if (url.endsWith("/api/v1/config/revisions")) {
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
      }
      return new Response(JSON.stringify(BASE_CONFIG), { status: 200 });
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <ConfigPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByLabelText("Prover Model")).toHaveValue("GLM-5.4"));
    fireEvent.change(screen.getByLabelText("Prover Model"), { target: { value: "gpt-6.3-astra" } });

    fireEvent.click(screen.getByRole("button", { name: "Sync All Tasks" }));
    expect(screen.getByText("Sync Model Policy to All Tasks")).toBeInTheDocument();
    expect(screen.getByText(/unsaved config changes/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sync Tasks" }));

    await waitFor(() =>
      expect(
        screen.getAllByText("Synced 4 task(s) (8 already auto, 0 running skipped).").length
      ).toBeGreaterThan(0)
    );

    const putIdx = calls.findIndex((c) => c.url.endsWith("/api/v1/config") && c.method === "PUT");
    const syncIdx = calls.findIndex((c) => c.url.endsWith("/api/v1/tasks/sync-policy") && c.method === "POST");
    expect(putIdx).toBeGreaterThanOrEqual(0);
    expect(syncIdx).toBeGreaterThan(putIdx);
  });

  it("disables legacy inline model/cli/effort fields when a role profile is selected and supports profile fallbacks", async () => {
    setToken("t1");
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/config/schema")) {
        return new Response(JSON.stringify({ editable: ["prover.", "agent_profiles"], protected: [], settings_schema: {} }), {
          status: 200,
        });
      }
      if (url.endsWith("/api/v1/config/revisions")) {
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          ...BASE_CONFIG,
          agent_profiles: {
            "GPT-6.3-Astra": {
              coding_agent: "zcode",
              account_provider: "openai_compat",
              model: "gpt-6.3-astra",
              thinking_effort: "max",
              disable_thinking_effort: false,
              accounts: [],
            },
          },
          prover: {
            profile: "GPT-6.3-Astra",
            cli: "zcode",
            model: "GLM-5.4",
            reasoning_level: "max",
            effort: null,
            timeout_hours: 48,
            session_db_per_task: false,
            selection_policy: null,
            fallbacks: [],
          },
        }),
        { status: 200 }
      );
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <ConfigPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByLabelText("Prover Profile")).toHaveValue("GPT-6.3-Astra"));

    // Legacy inline fields overridden by profile are disabled and badged
    expect(screen.getByLabelText("Prover Model")).toBeDisabled();
    expect(screen.getByLabelText("Prover CLI")).toBeDisabled();
    expect(screen.getByLabelText("Prover Reasoning Level")).toBeDisabled();
    expect(screen.getByLabelText("Prover Effort")).toBeDisabled();
    expect(screen.getAllByText("Managed by profile: GPT-6.3-Astra").length).toBe(4);

    // Non-overridden advanced fields remain enabled
    expect(screen.getByLabelText("Prover Timeout (hours)")).not.toBeDisabled();

    // Switching back to default re-enables legacy inline fields
    fireEvent.change(screen.getByLabelText("Prover Profile"), { target: { value: "" } });
    expect(screen.getByLabelText("Prover Model")).not.toBeDisabled();
    expect(screen.getByLabelText("Prover CLI")).not.toBeDisabled();
  });
});
