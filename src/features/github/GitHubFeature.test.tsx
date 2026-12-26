import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { GitHubPage } from "./GitHubPage";

function jsonResp(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GitHubPage", () => {
  it("lists github accounts, validates fork_repo for can_submit, creates a PAT account, and runs Test PAT", async () => {
    const calls: Array<{ method: string; url: string; body?: unknown }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = (init?.method ?? "GET").toUpperCase();
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        calls.push({ method, url, body });

        if (method === "GET" && url.endsWith("/api/v1/github-accounts")) {
          return jsonResp({
            upstream_repo: "RSI-Labs/The-Last-Math-Competition",
            items: [
              {
                id: "gh-1",
                name: "gh-sync-1",
                github_id: "alice",
                fork_repo: "alice/tlmc-fork",
                can_sync: true,
                can_submit: true,
                priority: 100,
                max_concurrent: 8,
                active_leases: 0,
                min_remaining_ratio: 0.05,
                status: "active",
                status_reason: null,
                cooldown_until: null,
                rate_limit_remaining: 4920,
                rate_limit_limit: 5000,
                rate_limit_reset_at: "2026-12-26T10:00:00Z",
                last_checked_at: "2026-12-26T09:00:00Z",
                last_used_at: null,
                created_at: "2026-12-26T00:00:00Z",
              },
            ],
          });
        }
        if (method === "POST" && url.endsWith("/api/v1/github-accounts")) {
          return jsonResp({ github_account: { name: "gh-submit-2" } });
        }
        if (method === "POST" && url.endsWith("/api/v1/github-accounts/test")) {
          return jsonResp({
            ok: true,
            login: "alice",
            rate_limit_remaining: 4999,
            rate_limit_limit: 5000,
            message: "Authenticated as alice (4999/5000)",
          });
        }
        return jsonResp({});
      })
    );

    render(
      <I18nProvider>
        <ToastProvider>
          <GitHubPage />
        </ToastProvider>
      </I18nProvider>
    );

    await screen.findByText("RSI-Labs/The-Last-Math-Competition");
    expect(screen.getAllByText("gh-sync-1").length).toBeGreaterThan(0);
    expect(screen.getByText("4920 / 5000")).toBeInTheDocument();

    // Test existing PAT
    fireEvent.click(screen.getAllByRole("button", { name: /Test PAT/i })[0]);
    await waitFor(() => {
      const testCall = calls.find((c) => c.method === "POST" && c.url.endsWith("/api/v1/github-accounts/test"));
      expect(testCall).toBeDefined();
      expect(testCall!.body).toEqual({ name: "gh-sync-1" });
    });

    // Open Add GitHub Account dialog
    fireEvent.click(screen.getByRole("button", { name: /Add GitHub Account/i }));
    fireEvent.change(screen.getByLabelText("Account Name"), { target: { value: "gh-submit-2" } });
    fireEvent.change(screen.getByLabelText("GitHub Username"), { target: { value: "bob" } });
    fireEvent.change(screen.getByLabelText("Personal Access Token (PAT)"), { target: { value: "ghp_secret" } });
    fireEvent.click(screen.getByLabelText(/Allow PR submission/i));

    // Submitting without fork_repo shows validation error
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    await screen.findByText(/Fork repository is required/i);

    // Fill fork_repo and submit
    fireEvent.change(screen.getByLabelText(/Fork Repository/i), { target: { value: "bob/tlmc-fork" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      const createCall = calls.find((c) => c.method === "POST" && c.url.endsWith("/api/v1/github-accounts"));
      expect(createCall).toBeDefined();
      expect(createCall!.body).toMatchObject({
        name: "gh-submit-2",
        github_id: "bob",
        fork_repo: "bob/tlmc-fork",
        token: "ghp_secret",
        can_sync: true,
        can_submit: true,
      });
    });
  });
});
