import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import App from "../../App";
import { TelemetryProvider } from "../../app/TelemetryContext";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { OverviewPage } from "../overview/OverviewPage";
import { ActivityPage } from "./ActivityPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("ActivityPage & Overview RecentActivityCard", () => {
  it("fetches events via cursor, classifies categories, filters by category and entity/payload text with hash sync, toggles Live Tail, and appends incremental tail events", async () => {
    setToken("t1");
    let callCount = 0;
    const requestedUrls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/api/v1/events")) {
        callCount += 1;
        if (callCount === 1) {
          return new Response(
            JSON.stringify({
              items: [
                {
                  id: 101,
                  task_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                  problem_id: "00000000001",
                  type: "transition",
                  payload: { from: "QUEUED", to: "PROVING" },
                  ts: "2026-12-25T02:00:00Z",
                },
                {
                  id: 102,
                  task_id: null,
                  problem_id: null,
                  type: "ctl_pause_set",
                  payload: { actor: "session-1", level: "drain" },
                  ts: "2026-12-25T02:01:00Z",
                },
                {
                  id: 103,
                  task_id: null,
                  problem_id: "00000000002",
                  type: "pr_opened",
                  payload: { pr_number: 42 },
                  ts: "2026-12-25T02:01:30Z",
                },
                {
                  id: 104,
                  task_id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
                  problem_id: "00000000003",
                  type: "prover_failed",
                  payload: { reason: "timeout" },
                  ts: "2026-12-25T02:01:45Z",
                },
              ],
              next_after_id: 104,
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 105,
                task_id: null,
                problem_id: null,
                type: "account_cooldown",
                payload: { account: "glm-1", seconds: 300 },
                ts: "2026-12-25T02:02:00Z",
              },
            ],
            next_after_id: 105,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <ActivityPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByText("ctl_pause_set")).toBeInTheDocument());
    expect(requestedUrls.some((u) => u.includes("events?after_id=0&limit=100"))).toBe(true);
    expect(screen.getByText("00000000001")).toBeInTheDocument();
    expect(screen.getByText("pr_opened")).toBeInTheDocument();
    expect(screen.getByText("prover_failed")).toBeInTheDocument();

    // Filter to Control Audit category and sync cat=audit_ctl to hash
    fireEvent.click(screen.getByRole("button", { name: "Control Audit" }));
    expect(screen.getByText("ctl_pause_set")).toBeInTheDocument();
    expect(screen.queryByText("transition")).not.toBeInTheDocument();
    expect(window.location.hash).toContain("cat=audit_ctl");

    // Check Errors category
    fireEvent.click(screen.getByRole("button", { name: "Errors" }));
    expect(screen.getByText("prover_failed")).toBeInTheDocument();
    expect(screen.queryByText("ctl_pause_set")).not.toBeInTheDocument();

    // Reset to All and filter by entity/payload text with hash sync
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    const searchInput = screen.getByPlaceholderText("Filter by problem, task, type, or payload…");
    fireEvent.change(searchInput, { target: { value: "PROVING" } });
    expect(screen.getByText("transition")).toBeInTheDocument();
    expect(screen.queryByText("ctl_pause_set")).not.toBeInTheDocument();
    expect(window.location.hash).toContain("q=PROVING");

    fireEvent.change(searchInput, { target: { value: "" } });

    // Toggle Live Tail Off / On
    const tailBtn = screen.getByRole("button", { name: "Live Tail On" });
    fireEvent.click(tailBtn);
    expect(screen.getByRole("button", { name: "Live Tail Off" })).toBeInTheDocument();

    // Click Refresh to tail event #105 via cursor after_id=104
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(screen.getByText("account_cooldown")).toBeInTheDocument());
    expect(requestedUrls.some((u) => u.includes("events?after_id=104&limit=100"))).toBe(true);
  });

  it("renders RecentActivityCard inside OverviewPage with latest 8 events and link to #/activity", async () => {
    setToken("t1");
    const items = Array.from({ length: 10 }, (_, idx) => ({
      id: idx + 1,
      task_id: null,
      problem_id: `000000000${String(idx + 1).padStart(2, "0")}`,
      type: `event_type_${idx + 1}`,
      payload: { idx: idx + 1 },
      ts: "2026-12-25T02:00:00Z",
    }));

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/status")) {
        return new Response(
          JSON.stringify({
            effective_pause: "none",
            config_pause: "none",
            redis_pause: "none",
            dry_run: true,
            problems: { available: 5 },
            tasks: {},
            running: [],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/quota")) {
        return new Response(JSON.stringify({ mode: "single_account", roles: {} }), { status: 200 });
      }
      if (url.includes("/api/v1/events")) {
        return new Response(JSON.stringify({ items, next_after_id: 10 }), { status: 200 });
      }
      return new Response(JSON.stringify({ status: "ok", redis: { configured: true, ok: true } }), { status: 200 });
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <TelemetryProvider>
            <OverviewPage />
          </TelemetryProvider>
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByText("Recent Activity")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText("event_type_10")).toBeInTheDocument());

    // Latest 8 events (10..3) shown, oldest 2 (1..2) omitted
    expect(screen.getByText("event_type_3")).toBeInTheDocument();
    expect(screen.queryByText("event_type_2")).not.toBeInTheDocument();
    expect(screen.queryByText("event_type_1")).not.toBeInTheDocument();

    const viewAll = screen.getByRole("link", { name: "View all →" });
    expect(viewAll).toHaveAttribute("href", "#/activity");
  });

  it("wires #/activity in AppShell MONITOR_NAV and routes to ActivityPage in App", async () => {
    setToken("valid-tok");
    window.location.hash = "#/activity";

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
            problems: { available: 12 },
            tasks: {},
            running: [],
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/events")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 50,
                task_id: null,
                problem_id: "00000000050",
                type: "ctl_config_updated",
                payload: { actor: "admin" },
                ts: "2026-12-25T03:00:00Z",
              },
            ],
            next_after_id: 50,
          }),
          { status: 200 }
        );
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
    await waitFor(() => expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument());
    const navLink = screen.getByRole("link", { name: "Activity" });
    expect(navLink).toHaveAttribute("href", "#/activity");
    expect(navLink).toHaveAttribute("aria-current", "page");

    await waitFor(() => expect(screen.getByText("ctl_config_updated")).toBeInTheDocument());
  });
});
