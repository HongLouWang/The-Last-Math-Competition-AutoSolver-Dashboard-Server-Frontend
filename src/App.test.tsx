import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete window.__TLMC_CONFIG__;
});

describe("App welcome page", () => {
  it("renders welcome heading, architecture highlights, and connected backend health", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "ok",
          service: "tlmc-autoresolver-dashboard-server",
          timestamp_utc: "2026-12-23T02:30:00+00:00",
          postgres: { configured: true, ok: true, schema_present: true },
          redis: { configured: true, ok: true },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<App />);

    expect(
      screen.getByRole("heading", { name: "Welcome to TLMC AutoResolver Dashboard" })
    ).toBeInTheDocument();
    expect(screen.getByText("Formal Proving & Reports")).toBeInTheDocument();
    expect(screen.getByText("Layered Verification")).toBeInTheDocument();
    expect(screen.getByText("Independent Container Topology")).toBeInTheDocument();
    expect(screen.getByText("READY")).toBeInTheDocument();
    expect(screen.queryByText(/Django Admin/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("CONNECTED")).toBeInTheDocument();
    });
    expect(screen.getByText("PostgreSQL: connected")).toBeInTheDocument();
    expect(screen.getByText("Redis: connected")).toBeInTheDocument();
  });

  it("falls back gracefully to standalone mode when backend healthz is unreachable", async () => {
    window.__TLMC_CONFIG__ = { apiBaseUrl: "http://127.0.0.1:8011" };
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Connection refused"));

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("STANDALONE MODE")).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Backend API not connected \(Connection refused\)/i)
    ).toBeInTheDocument();
  });
});
