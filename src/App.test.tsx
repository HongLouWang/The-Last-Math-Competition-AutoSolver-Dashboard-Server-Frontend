import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "./api/useResource";
import App from "./App";
import { setToken } from "./auth/token";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
  delete window.__TLMC_CONFIG__;
});

describe("App shell", () => {
  it("renders access-key gate on first visit when no session token exists", () => {
    render(<App />);
    expect(screen.getByLabelText("Access key")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unlock" })).toBeInTheDocument();
  });

  it("renders navigation and overview once session is verified", async () => {
    setToken("valid-tok");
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
            tasks: { PROVING: 1 },
            running: [],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/quota")) {
        return new Response(JSON.stringify({ mode: "single_account", roles: {} }), { status: 200 });
      }
      return new Response(JSON.stringify({ status: "ok", redis: { configured: true, ok: true } }), { status: 200 });
    });

    render(<App />);
    await waitFor(() => expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Problems" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pull Requests" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Config" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Rework" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Statistics" })).toHaveAttribute("href", "#/stats");
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  it("routes #/stats to the Statistics page with a breadcrumb", async () => {
    setToken("valid-tok");
    window.location.hash = "#/stats?range=7d";
    const statsUrls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/me")) {
        return new Response(JSON.stringify({ ok: true, session_id: 1, expires_at: "2027-01-01T00:00:00Z" }), {
          status: 200,
        });
      }
      if (url.includes("/api/v1/stats?")) {
        statsUrls.push(url);
        return new Response(JSON.stringify({ error: "unavailable", detail: "stats offline" }), { status: 503 });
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
      if (url.endsWith("/api/v1/quota")) {
        return new Response(JSON.stringify({ mode: "single_account", roles: {} }), { status: 200 });
      }
      return new Response(JSON.stringify({ status: "ok", redis: { configured: true, ok: true } }), { status: 200 });
    });

    render(<App />);
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Statistics" })).toBeInTheDocument());
    await waitFor(() => expect(statsUrls.some((u) => u.includes("range=7d"))).toBe(true));
    expect(screen.getByRole("link", { name: "Statistics" })).toHaveAttribute("aria-current", "page");
  });

  it("Global Telemetry Bar displays DRY RUN badge, toggles Drain, guards Pause AutoSolver behind confirmation, shows paused banner, and resumes on click", async () => {
    setToken("valid-tok");
    let currentPause: "none" | "drain" | "stop" = "none";
    const pauseCalls: Array<{ level: string }> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method || "GET").toUpperCase();
      if (url.endsWith("/api/auth/me")) {
        return new Response(JSON.stringify({ ok: true, session_id: 1, expires_at: "2027-01-01T00:00:00Z" }), {
          status: 200,
        });
      }
      if (url.endsWith("/api/v1/pause") && method === "POST") {
        const body = JSON.parse(String(init?.body || "{}")) as { level: "none" | "drain" | "stop" };
        pauseCalls.push(body);
        currentPause = body.level;
        return new Response(JSON.stringify({ ok: true, level: body.level }), { status: 200 });
      }
      if (url.endsWith("/api/v1/status")) {
        return new Response(
          JSON.stringify({
            effective_pause: currentPause,
            config_pause: "none",
            redis_pause: currentPause,
            dry_run: true,
            problems: { available: 12 },
            tasks: { PROVING: 1 },
            running: [],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/quota")) {
        return new Response(JSON.stringify({ mode: "single_account", roles: {} }), { status: 200 });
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
    await waitFor(() => expect(screen.getByText("DRY RUN")).toBeInTheDocument());

    // Direct pause=drain does not open a confirmation dialog and shows drain banner
    fireEvent.click(screen.getByRole("button", { name: "Drain" }));
    await waitFor(() => expect(pauseCalls).toEqual([{ level: "drain" }]));
    await waitFor(() => expect(screen.getByText(/AutoSolver is draining/i)).toBeInTheDocument());

    // Pause Now from drain banner opens ConfirmDialog and does NOT POST until confirmed
    fireEvent.click(screen.getByRole("button", { name: "Pause Now" }));
    await waitFor(() => expect(screen.getByText("Confirm Emergency Stop")).toBeInTheDocument());
    expect(pauseCalls).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Confirm Stop" }));
    await waitFor(() => expect(pauseCalls).toEqual([{ level: "drain" }, { level: "stop" }]));
    await waitFor(() => expect(screen.getByText(/AutoSolver is paused/i)).toBeInTheDocument());

    // Clicking Resume AutoSolver clears pause directly to "none" and hides the banner
    const resumeButtons = screen.getAllByRole("button", { name: "Resume AutoSolver" });
    fireEvent.click(resumeButtons[0]);
    await waitFor(() =>
      expect(pauseCalls).toEqual([{ level: "drain" }, { level: "stop" }, { level: "none" }])
    );
    await waitFor(() => expect(screen.queryByText(/AutoSolver is paused/i)).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Pause AutoSolver" })).toBeInTheDocument();
  });

  it("retains rendered status snapshot and shows amber degraded banner when a subsequent status poll returns 504", async () => {
    setToken("valid-tok");
    let failStatus = false;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/auth/me")) {
        return new Response(JSON.stringify({ ok: true, session_id: 1, expires_at: "2027-01-01T00:00:00Z" }), {
          status: 200,
        });
      }
      if (url.endsWith("/api/v1/status")) {
        if (!failStatus) {
          return new Response(
            JSON.stringify({
              effective_pause: "none",
              config_pause: "none",
              redis_pause: "none",
              dry_run: true,
              problems: { available: 12 },
              tasks: { PROVING: 1 },
              running: [],
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({ error: "timeout", detail: "control channel timeout" }),
          { status: 504 }
        );
      }
      if (url.endsWith("/api/v1/quota")) {
        return new Response(JSON.stringify({ mode: "single_account", roles: {} }), { status: 200 });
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
    await waitFor(() => expect(screen.getByText("DRY RUN")).toBeInTheDocument());

    failStatus = true;
    const header = screen.getByRole("banner");
    fireEvent.click(within(header).getByRole("button", { name: "Refresh" }));

    await waitFor(() =>
      expect(screen.getByText(/Control channel temporarily unreachable/i)).toBeInTheDocument()
    );
    // Snapshot data remains rendered
    expect(screen.getByText("DRY RUN")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
