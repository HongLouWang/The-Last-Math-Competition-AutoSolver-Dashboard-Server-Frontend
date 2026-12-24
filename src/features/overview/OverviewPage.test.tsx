import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { TelemetryProvider } from "../../app/TelemetryContext";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { OverviewPage } from "./OverviewPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

function renderOverview() {
  return render(
    <I18nProvider>
      <ToastProvider>
        <TelemetryProvider>
          <OverviewPage />
        </TelemetryProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

describe("OverviewPage command center", () => {
  it("pins READY_TO_SUBMIT tasks first, then anomalies, navigates to filtered problems from funnel segments, and renders managed account pool quotas", async () => {
    setToken("t1");
    const futureReset = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/status")) {
        return new Response(
          JSON.stringify({
            effective_pause: "none",
            config_pause: "none",
            redis_pause: "none",
            dry_run: true,
            problems: { available: 80, submitted: 10, merged: 5 },
            tasks: { PROVING: 1, PAUSED_QUOTA: 1, READY_TO_SUBMIT: 1 },
            running: [
              {
                id: "11111111-0000-0000-0000-000000000001",
                problem_id: "00000000009",
                state: "PROVING",
                round: 2,
                pause_reason: null,
                alive: true,
              },
              {
                id: "22222222-0000-0000-0000-000000000003",
                problem_id: "00000000015",
                state: "PAUSED_QUOTA",
                round: 1,
                pause_reason: "quota_exhausted",
                alive: false,
              },
              {
                id: "a7c4e912-0000-0000-0000-000000000002",
                problem_id: "00000000042",
                state: "READY_TO_SUBMIT",
                round: 4,
                pause_reason: null,
                alive: true,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/quota")) {
        return new Response(
          JSON.stringify({
            mode: "managed",
            slots: { triage: 3, prover: 4, reviewer: 4, sync: 2, submit: 1 },
            accounts: [
              {
                name: "zcode-prod-01",
                provider: "glm",
                status: "active",
                roles: ["prover", "triage"],
                active_leases: 2,
                max_concurrent: 4,
                day_tokens: 120000,
                daily_token_limit: 1000000,
                week_tokens: 450000,
                weekly_token_limit: 5000000,
                readings: [{ window: "5h", remaining: 0.78, reset_at: futureReset }],
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ status: "ok", redis: { configured: true, ok: true } }), { status: 200 });
    });

    renderOverview();

    await waitFor(() => expect(screen.getAllByText("zcode-prod-01").length).toBeGreaterThan(0));
    expect(screen.getAllByText(/2 \/ 4/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/78%/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Healthy Slots/i)).toBeInTheDocument();

    // READY_TO_SUBMIT task a7c4e912 must appear first, then anomaly 22222222, then PROVING 11111111
    const taskTable = screen.getAllByRole("table")[0];
    const rows = taskTable.querySelectorAll("tbody tr");
    expect(rows[0]).toHaveTextContent("a7c4e912");
    expect(rows[0]).toHaveTextContent("Review & Approve →");
    expect(rows[1]).toHaveTextContent("22222222");
    expect(rows[2]).toHaveTextContent("11111111");

    // Must not invent a Resume button
    expect(screen.queryByRole("button", { name: /resume/i })).not.toBeInTheDocument();

    // Clicking the "submitted" funnel segment routes to #/problems?local_status=submitted
    fireEvent.click(screen.getByRole("button", { name: /submitted \(10\)/i }));
    expect(window.location.hash).toBe("#/problems?local_status=submitted");
  });

  it("renders single_account role cards with thresholds, remaining-quota bars, and reset countdowns", async () => {
    setToken("t1");
    const futureReset = new Date(Date.now() + 90 * 60 * 1000).toISOString();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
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
        return new Response(
          JSON.stringify({
            mode: "single_account",
            roles: {
              triage: {
                provider: "glm",
                ok: true,
                weekly_min: 0.2,
                five_hour_min: 0.1,
                readings: [{ window: "5h", remaining: 0.92, reset_at: futureReset }],
              },
              prover: {
                provider: "codex",
                ok: false,
                reason: "5h window below threshold",
                weekly_min: 0.2,
                five_hour_min: 0.15,
                readings: [
                  { window: "5h", remaining: 0.08, reset_at: futureReset },
                  { window: "weekly", remaining: 0.64, reset_at: null },
                ],
              },
              reviewer: {
                provider: "agy",
                ok: true,
                readings: [{ window: "weekly", remaining: 0.85, reset_at: null }],
              },
            },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ status: "ok", redis: { configured: true, ok: true } }), { status: 200 });
    });

    renderOverview();

    await waitFor(() => expect(screen.getByText("Single-Account Mode")).toBeInTheDocument());
    expect(screen.getByText("triage")).toBeInTheDocument();
    expect(screen.getByText("prover")).toBeInTheDocument();
    expect(screen.getByText("reviewer")).toBeInTheDocument();
    expect(screen.getByText("5h window below threshold")).toBeInTheDocument();
    expect(screen.getByText("92%")).toBeInTheDocument();
    expect(screen.getByText("8%")).toBeInTheDocument();
    expect(screen.getByText("64%")).toBeInTheDocument();
    expect(screen.getByText("85%")).toBeInTheDocument();
    expect(screen.getAllByText(/Resets in/i).length).toBeGreaterThan(0);
  });
});
