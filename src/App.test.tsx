import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { setToken } from "./auth/token";

afterEach(() => {
  cleanup();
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
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });
});
