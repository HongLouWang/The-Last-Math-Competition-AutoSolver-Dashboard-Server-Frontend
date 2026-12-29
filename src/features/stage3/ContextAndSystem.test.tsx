import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import App from "../../App";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { ActivityPage } from "../activity/ActivityPage";
import { ContextPage } from "../context/ContextPage";
import { ReworkPage } from "../rework/ReworkPage";
import { SystemPage } from "../system/SystemPage";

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

function clickRadixTab(el: HTMLElement) {
  fireEvent.mouseDown(el, { button: 0 });
  fireEvent.click(el);
}

describe("Stage 3 Task 4: Context search, System health/sessions, Activity audit log, Rework pagination, and 10-view nav", () => {
  it("ContextPage searches archived steps with filters, safely highlights <<...>> without HTML injection, and renders deep links", async () => {
    setToken("t1");
    window.location.hash = "#/context";
    const urls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("/api/v1/ctx/search")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                run_id: 404,
                step_idx: 12,
                kind: "text",
                agent: "zcode",
                role: "prover",
                problem_id: "00000000042",
                task_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                round_n: 2,
                snippet: "Use <<Jensen>> inequality with <script>alert(1)</script> safely",
              },
              {
                run_id: 405,
                step_idx: 3,
                kind: "thinking",
                agent: "codex",
                role: "triage",
                problem_id: "00000000043",
                task_id: null,
                round_n: null,
                snippet: "Check <<convexity>> bound",
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(wrap(<ContextPage />));

    // Initial prompt before search
    expect(screen.getByText("Enter keywords to search across archived agent transcripts.")).toBeInTheDocument();
    expect(urls.some((u) => u.includes("/api/v1/ctx/search"))).toBe(false);

    fireEvent.change(screen.getByLabelText("Search archived agent steps"), { target: { value: "Jensen" } });
    fireEvent.change(screen.getByLabelText("Problem ID"), { target: { value: "00000000042" } });
    fireEvent.change(screen.getByLabelText("Task ID"), {
      target: { value: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" },
    });
    fireEvent.change(screen.getByLabelText("Agent"), { target: { value: "zcode" } });
    fireEvent.change(screen.getByLabelText("Step Kind"), { target: { value: "text" } });

    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() => expect(screen.getByText("Jensen")).toBeInTheDocument());
    const searchUrl = urls.find((u) => u.includes("/api/v1/ctx/search"));
    expect(searchUrl).toBeDefined();
    expect(searchUrl).toContain("q=Jensen");
    expect(searchUrl).toContain("problem_id=00000000042");
    expect(searchUrl).toContain("task_id=aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    expect(searchUrl).toContain("agent=zcode");
    expect(searchUrl).toContain("kind=text");

    const markEl = screen.getByText("Jensen");
    expect(markEl.tagName).toBe("MARK");
    expect(document.querySelector("script")).toBeNull();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();

    const traceLink = screen.getByRole("link", { name: /Open step in task trace/i });
    expect(traceLink).toHaveAttribute(
      "href",
      "#/tasks/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa?tab=trace&run=404&step=12"
    );
  });

  it("SystemPage renders 7 daemons, Redis watermarks, paginated sync_runs, and Browser Sessions governance", async () => {
    setToken("t1");
    window.location.hash = "#/system";
    const calls: Array<{ url: string; method: string }> = [];

    const daemons = [
      {
        name: "account-manager",
        alive: true,
        heartbeat_ts: 1766620800,
        age_seconds: 5,
        pid: 1001,
        host: "node-1",
        lock_held: true,
        supervisor_state: null,
      },
      {
        name: "scheduler",
        alive: true,
        heartbeat_ts: "2026-12-25T00:00:00Z",
        age_seconds: 8,
        pid: 1002,
        host: "node-1",
        lock_held: true,
        supervisor_state: null,
      },
      {
        name: "resumer",
        alive: true,
        heartbeat_ts: 1766620790,
        age_seconds: 12,
        pid: 1003,
        host: "node-1",
        lock_held: null,
        supervisor_state: null,
      },
      {
        name: "pr-tracker",
        alive: true,
        heartbeat_ts: 1766620780,
        age_seconds: 22,
        pid: 1004,
        host: "node-1",
        lock_held: null,
        supervisor_state: null,
      },
      {
        name: "pr-rework",
        alive: false,
        heartbeat_ts: null,
        age_seconds: 420,
        pid: null,
        host: null,
        lock_held: false,
        supervisor_state: "STOPPED",
      },
      {
        name: "control",
        alive: true,
        heartbeat_ts: 1766620799,
        age_seconds: 2,
        pid: 1006,
        host: "node-1",
        lock_held: true,
        supervisor_state: null,
      },
      {
        name: "archiver",
        alive: true,
        heartbeat_ts: 1766620795,
        age_seconds: 6,
        pid: 1007,
        host: "node-1",
        lock_held: null,
        supervisor_state: null,
      },
    ];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      calls.push({ url, method });

      if (url.endsWith("/api/v1/system/health")) {
        return new Response(
          JSON.stringify({
            supervisor_available: false,
            daemons,
            redis: {
              lake_slots_used: 3,
              lake_slots_total: 8,
              archive_queue_len: 14,
              pr_rate_last_hour: 2,
              pr_rate_limit: 6,
              effective_concurrency: 4,
              max_parallel: 6,
              pause: "none",
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/sync-runs?limit=20&offset=0")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 99,
                started_at: "2026-12-25T00:00:00Z",
                finished_at: "2026-12-25T00:01:00Z",
                upstream_sha: "abc1234def5678",
                new_problems: 5,
                newly_solved: 2,
                statement_changed: 1,
                foreign_pr_problems: 3,
                error: null,
              },
            ],
            total: 25,
            limit: 20,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/sync-runs?limit=20&offset=20")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 79,
                started_at: "2026-12-24T00:00:00Z",
                finished_at: "2026-12-24T00:01:00Z",
                upstream_sha: "fedcba987654",
                new_problems: 1,
                newly_solved: 0,
                statement_changed: 0,
                foreign_pr_problems: 0,
                error: "rate limited",
              },
            ],
            total: 25,
            limit: 20,
            offset: 20,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/auth/sessions") && method === "GET") {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 1,
                created_at: "2026-12-24T10:00:00Z",
                last_seen_at: "2026-12-25T00:10:00Z",
                expires_at: "2027-01-24T10:00:00Z",
                ip: "192.0.2.10",
                revoked: false,
                is_current: true,
              },
              {
                id: 2,
                created_at: "2026-12-23T08:00:00Z",
                last_seen_at: "2026-12-24T12:00:00Z",
                expires_at: "2027-01-23T08:00:00Z",
                ip: "192.0.2.11",
                revoked: false,
                is_current: false,
              },
              {
                id: 3,
                created_at: "2026-12-20T08:00:00Z",
                last_seen_at: "2026-12-21T12:00:00Z",
                expires_at: "2027-01-20T08:00:00Z",
                ip: "192.0.2.12",
                revoked: true,
                is_current: false,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/auth/sessions/2/revoke") && method === "POST") {
        return new Response(JSON.stringify({ id: 2, revoked: true }), { status: 200 });
      }
      if (url.endsWith("/api/auth/sessions/revoke-others") && method === "POST") {
        return new Response(JSON.stringify({ revoked_count: 1 }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(wrap(<SystemPage />));

    // Supervisor unavailable banner + 7 daemons
    await waitFor(() =>
      expect(
        screen.getByText("Supervisord socket unavailable — showing Redis heartbeat status only.")
      ).toBeInTheDocument()
    );
    for (const d of daemons) {
      expect(screen.getByText(d.name)).toBeInTheDocument();
    }
    expect(screen.getAllByText("Alive").length).toBeGreaterThanOrEqual(6);
    expect(screen.getByText("Stale")).toBeInTheDocument();
    expect(screen.getByText("STOPPED")).toBeInTheDocument();
    expect(screen.getByText(/1001/)).toBeInTheDocument();

    // Redis watermarks
    expect(screen.getByText("3 / 8")).toBeInTheDocument();
    expect(screen.getByText("14")).toBeInTheDocument();
    expect(screen.getByText("2 / 6")).toBeInTheDocument();
    expect(screen.getByText("4 / 6")).toBeInTheDocument();

    // Sync runs table & pagination
    await waitFor(() => expect(screen.getAllByText(/abc1234/).length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(screen.getAllByText(/fedcba9/).length).toBeGreaterThan(0));
    expect(calls.some((c) => c.url.includes("/api/v1/sync-runs?limit=20&offset=20"))).toBe(true);

    // Browser sessions governance (desktop table + mobile cards)
    expect(screen.getAllByText("Current").length).toBeGreaterThan(0);
    expect(screen.getAllByText("192.0.2.10").length).toBeGreaterThan(0);
    expect(screen.getAllByText("192.0.2.11").length).toBeGreaterThan(0);

    // Only session #2 (active, not current) has a per-row Revoke button (1 in desktop table, 1 in mobile card)
    const tables = document.querySelectorAll("table");
    const sessionsTable = tables[1] as HTMLElement;
    const revokeBtns = within(sessionsTable).getAllByRole("button", { name: "Revoke" });
    expect(revokeBtns).toHaveLength(1);
    fireEvent.click(revokeBtns[0]);
    const revokeDialog = await screen.findByRole("alertdialog");
    expect(within(revokeDialog).getByText("Revoke Session #2")).toBeInTheDocument();
    fireEvent.click(within(revokeDialog).getByRole("button", { name: "Revoke" }));
    await waitFor(() =>
      expect(calls.some((c) => c.url.endsWith("/api/auth/sessions/2/revoke") && c.method === "POST")).toBe(true)
    );

    // Revoke Other Sessions button -> ConfirmDialog -> POST /api/auth/sessions/revoke-others
    fireEvent.click(screen.getByRole("button", { name: "Revoke Other Sessions" }));
    const revokeOthersDialog = await screen.findByRole("alertdialog");
    expect(within(revokeOthersDialog).getByText("Revoke All Other Sessions")).toBeInTheDocument();
    fireEvent.click(within(revokeOthersDialog).getByRole("button", { name: "Revoke Other Sessions" }));
    await waitFor(() =>
      expect(calls.some((c) => c.url.endsWith("/api/auth/sessions/revoke-others") && c.method === "POST")).toBe(true)
    );
  });

  it("ActivityPage defaults to Events tab and switches to Audit Log tab with filters and Pager", async () => {
    setToken("t1");
    window.location.hash = "#/activity";
    const urls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("/api/v1/events")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 1,
                task_id: null,
                problem_id: "00000000001",
                type: "transition",
                payload: { to: "PROVING" },
                ts: "2026-12-25T00:00:00Z",
              },
            ],
            next_after_id: 1,
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/audit-logs")) {
        if (url.includes("offset=50")) {
          return new Response(
            JSON.stringify({
              items: [
                {
                  id: 51,
                  ts: "2026-12-24T23:00:00Z",
                  session_id: 9,
                  method: "DELETE",
                  path: "/api/v1/accounts/old-1",
                  status: 200,
                  detail: "removed old account",
                },
              ],
              total: 55,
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
                id: 10,
                ts: "2026-12-25T01:00:00Z",
                session_id: 4,
                method: "POST",
                path: "/api/v1/pause",
                status: 200,
                detail: { level: "drain" },
              },
            ],
            total: 55,
            limit: 50,
            offset: 0,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(wrap(<ActivityPage />));

    // Default tab is Events
    await waitFor(() => expect(screen.getByText("transition")).toBeInTheDocument());
    expect(urls.some((u) => u.includes("/api/v1/audit-logs"))).toBe(false);

    // Switch to Audit Log tab
    clickRadixTab(screen.getByRole("tab", { name: /Audit Log/i }));
    await waitFor(() => expect(screen.getAllByText("/api/v1/pause").length).toBeGreaterThan(0));
    expect(urls.some((u) => u.includes("/api/v1/audit-logs?limit=50&offset=0"))).toBe(true);
    expect(screen.getAllByText(/drain/).length).toBeGreaterThan(0);

    // Filter by method, status, and q
    fireEvent.change(screen.getByLabelText("Method"), { target: { value: "POST" } });
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "200" } });
    fireEvent.change(screen.getByLabelText("Search path or detail…"), { target: { value: "pause" } });

    await waitFor(() =>
      expect(
        urls.some(
          (u) =>
            u.includes("/api/v1/audit-logs?") &&
            u.includes("method=POST") &&
            u.includes("status=200") &&
            u.includes("q=pause")
        )
      ).toBe(true)
    );

    // Paginate with Pager
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(screen.getAllByText("/api/v1/accounts/old-1").length).toBeGreaterThan(0));
    expect(screen.getAllByText("removed old account").length).toBeGreaterThan(0);
  });

  it("ReworkPage fetches prs?has_rejection=true with server-side pagination via Pager", async () => {
    setToken("t1");
    window.location.hash = "#/rework";
    const urls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      urls.push(url);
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
      if (url.includes("/api/v1/prs") && url.includes("offset=50")) {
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
                  summary: "server page 2 rejection",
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
      if (url.includes("/api/v1/prs")) {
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
                  summary: "server page 1 rejection",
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
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(wrap(<ReworkPage />));
    await waitFor(() => expect(screen.getAllByText("server page 1 rejection").length).toBeGreaterThan(0));
    expect(urls.some((u) => u.includes("/api/v1/prs?has_rejection=true&limit=50&offset=0"))).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(screen.getAllByText("server page 2 rejection").length).toBeGreaterThan(0));
    expect(urls.some((u) => u.includes("/api/v1/prs?has_rejection=true&limit=50&offset=50"))).toBe(true);
  });

  it("AppShell & App expose all 10 nav views and route cleanly to #/context, #/accounts, and #/system", async () => {
    setToken("valid-tok");
    window.location.hash = "#/context";

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/me")) {
        return new Response(JSON.stringify({ ok: true, session_id: 1, expires_at: "2027-01-01T00:00:00Z" }), {
          status: 200,
        });
      }
      if (url.endsWith("/api/v1/status")) {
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
      }
      if (url.includes("/api/v1/accounts")) {
        return new Response(JSON.stringify({ mode: "single_account", accounts: [] }), { status: 200 });
      }
      if (url.endsWith("/api/v1/system/health")) {
        return new Response(
          JSON.stringify({
            supervisor_available: true,
            daemons: [],
            redis: {
              lake_slots_used: 0,
              lake_slots_total: 4,
              archive_queue_len: 0,
              pr_rate_last_hour: 0,
              pr_rate_limit: 6,
              effective_concurrency: 0,
              max_parallel: 4,
              pause: "none",
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/sync-runs")) {
        return new Response(JSON.stringify({ items: [], total: 0, limit: 20, offset: 0 }), { status: 200 });
      }
      if (url.endsWith("/api/auth/sessions")) {
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          status: "ok",
          postgres: { configured: true, ok: true },
          redis: { configured: true, ok: true },
        }),
        { status: 200 }
      );
    });

    render(<App />);
    const nav = await screen.findByRole("navigation", { name: "Primary" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => a.textContent?.trim())).toEqual([
      "Overview",
      "Problems",
      "Tasks",
      "Pull Requests",
      "Context",
      "Activity",
      "Statistics",
      "AI & Routing",
      "GitHub",
      "Rework",
      "System",
      "Config",
    ]);

    expect(within(nav).getByRole("link", { name: "Context" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("Enter keywords to search across archived agent transcripts.")).toBeInTheDocument();

    // Navigate to #/routing
    fireEvent.click(within(nav).getByRole("link", { name: "AI & Routing" }));
    await waitFor(() =>
      expect(within(nav).getByRole("link", { name: "AI & Routing" })).toHaveAttribute("aria-current", "page")
    );
    await waitFor(() => expect(screen.getByRole("heading", { name: "AI & Routing" })).toBeInTheDocument());

    // Navigate to #/system
    fireEvent.click(within(nav).getByRole("link", { name: "System" }));
    await waitFor(() =>
      expect(within(nav).getByRole("link", { name: "System" })).toHaveAttribute("aria-current", "page")
    );
    await waitFor(() => expect(screen.getByText("Redis Watermarks")).toBeInTheDocument());
  });
});
