import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import type { AccountDetailPayload, AccountSummary, AccountsListPayload } from "../../types";
import { formatLocalTimestamp } from "../../utils/time";
import { AccountsPage } from "./AccountsPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

function makeAccount(overrides: Partial<AccountSummary> = {}): AccountSummary {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    name: "glm-alpha",
    provider: "zcode",
    subject: "alpha@example.com",
    roles: ["prover", "triage"],
    priority: 10,
    status: "active",
    status_reason: null,
    cooldown_until: null,
    consecutive_rate_limits: 0,
    max_concurrent: 3,
    active_leases: 1,
    weekly_min: 0.1,
    five_hour_min: 0.15,
    daily_token_limit: 500000,
    weekly_token_limit: 2000000,
    daily_request_limit: 200,
    day_tokens: 120000,
    week_tokens: 450000,
    day_requests: 35,
    token_expires_at: "2026-12-26T00:00:00Z",
    last_refreshed_at: "2026-12-25T00:00:00Z",
    last_quota_at: "2026-12-25T00:05:00Z",
    last_used_at: "2026-12-25T00:08:00Z",
    created_at: "2026-12-01T00:00:00Z",
    metadata: { auth_mode: "oauth", has_zai_api_key: false },
    readings: [{ window: "5h", remaining: 0.85, reset_at: "2026-12-25T05:00:00Z" }],
    ...overrides,
  };
}

function renderAccountsPage() {
  return render(
    <I18nProvider>
      <ToastProvider>
        <AccountsPage />
      </ToastProvider>
    </I18nProvider>
  );
}

describe("AccountsPage, AccountDetailSheet, AccountLimitsDialog, and QuotaSnapshotsChart", () => {
  it("lists managed accounts, syncs provider/role/status filters to query params, and renders row fields", async () => {
    setToken("t1");
    window.location.hash = "#/accounts";

    const listPayload: AccountsListPayload = {
      mode: "managed",
      accounts: [
        makeAccount(),
        makeAccount({
          id: "22222222-2222-2222-2222-222222222222",
          name: "agy-beta",
          provider: "agy",
          subject: "beta@example.com",
          roles: ["reviewer"],
          priority: 20,
          status: "cooldown",
          status_reason: "429 rate limited",
          cooldown_until: "2026-12-25T01:30:00Z",
          active_leases: 0,
          max_concurrent: 2,
          daily_token_limit: null,
          weekly_token_limit: null,
          daily_request_limit: null,
          day_tokens: 0,
          week_tokens: 0,
          day_requests: 0,
          token_expires_at: null,
        }),
      ],
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/accounts")) {
        return new Response(JSON.stringify(listPayload), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderAccountsPage();

    await waitFor(() => expect(screen.getAllByText("glm-alpha").length).toBeGreaterThan(0));
    expect(screen.getAllByText("alpha@example.com").length).toBeGreaterThan(0);
    expect(screen.getAllByText("1 / 3").length).toBeGreaterThan(0);
    expect(screen.getAllByText("120k / 500k").length).toBeGreaterThan(0);
    const expectedExpiry = formatLocalTimestamp("2026-12-26T00:00:00Z");
    const expectedCooldown = formatLocalTimestamp("2026-12-25T01:30:00Z");
    expect(expectedExpiry).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2} [+-]\d{2}:\d{2}$/);
    expect(screen.getAllByText(expectedExpiry).length).toBeGreaterThan(0);
    expect(screen.getAllByText(expectedCooldown).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Provider"), { target: { value: "zai" } });
    expect(window.location.hash).toContain("provider=zai");

    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "prover" } });
    expect(window.location.hash).toContain("role=prover");

    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "active" } });
    expect(window.location.hash).toContain("status=active");

    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(([u]) => {
          const s = String(u);
          return s.includes("provider=zai") && s.includes("role=prover") && s.includes("status=active");
        })
      ).toBe(true)
    );
  });

  it("opens AccountDetailSheet via Details, renders QuotaSnapshotsChart SVG, refreshes, edits limits, enables/disables, and handles 409 pinned_tasks remove", async () => {
    setToken("t1");
    window.location.hash = "#/accounts";

    let account = makeAccount({ status: "active" });
    let pinnedTasks = 2;
    const calls: Array<{ url: string; method: string; body: Record<string, unknown> | null }> = [];

    const buildDetail = (): AccountDetailPayload => ({
      account,
      snapshots: [
        {
          id: 1,
          provider: "zcode",
          window: "5h",
          remaining_fraction: 0.9,
          reset_at: "2026-12-25T05:00:00Z",
          taken_at: "2026-12-25T00:00:00Z",
        },
        {
          id: 2,
          provider: "zcode",
          window: "5h",
          remaining_fraction: 0.72,
          reset_at: "2026-12-25T05:00:00Z",
          taken_at: "2026-12-25T01:00:00Z",
        },
        {
          id: 3,
          provider: "zcode",
          window: "weekly",
          remaining_fraction: 0.64,
          reset_at: "2026-12-31T00:00:00Z",
          taken_at: "2026-12-25T01:00:00Z",
        },
      ],
      pinned_tasks: pinnedTasks,
      recent_events: [
        {
          id: 99,
          task_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
          problem_id: "00000000042",
          type: "account_quota_low",
          payload: { account: "glm-alpha", window: "5h" },
          ts: "2026-12-25T00:10:00Z",
        },
      ],
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null;
      calls.push({ url, method, body });

      if (url.endsWith("/api/v1/accounts/glm-alpha/refresh") && method === "POST") {
        account = { ...account, last_refreshed_at: "2026-12-25T02:00:00Z" };
        return new Response(JSON.stringify({ account, refreshed: true, readings: [] }), { status: 200 });
      }
      if (url.endsWith("/api/v1/accounts/glm-alpha/limits") && method === "PUT") {
        account = {
          ...account,
          roles: (body?.roles as string[]) ?? account.roles,
          priority: (body?.priority as number) ?? account.priority,
          max_concurrent: (body?.max_concurrent as number) ?? account.max_concurrent,
          weekly_min: (body?.weekly_min as number | null) ?? null,
          five_hour_min: (body?.five_hour_min as number | null) ?? null,
          daily_token_limit: (body?.daily_token_limit as number | null) ?? null,
          weekly_token_limit: (body?.weekly_token_limit as number | null) ?? null,
          daily_request_limit: (body?.daily_request_limit as number | null) ?? null,
        };
        return new Response(JSON.stringify({ account }), { status: 200 });
      }
      if (url.endsWith("/api/v1/accounts/glm-alpha/disable") && method === "POST") {
        account = { ...account, status: "disabled", status_reason: (body?.reason as string) ?? "manual disable" };
        return new Response(JSON.stringify({ account }), { status: 200 });
      }
      if (url.endsWith("/api/v1/accounts/glm-alpha/enable") && method === "POST") {
        account = { ...account, status: "active", status_reason: null };
        return new Response(JSON.stringify({ account }), { status: 200 });
      }
      if (url.endsWith("/api/v1/accounts/glm-alpha") && method === "DELETE") {
        if (!body?.force) {
          return new Response(
            JSON.stringify({
              error: "pinned_tasks",
              detail: "refusing to remove glm-alpha: 2 unfinished task(s) are pinned to it",
            }),
            { status: 409 }
          );
        }
        return new Response(JSON.stringify({ removed: "glm-alpha", sandbox_purged: Boolean(body.purge_sandbox) }), {
          status: 200,
        });
      }
      if (url.endsWith("/api/v1/accounts/glm-alpha") && method === "GET") {
        return new Response(JSON.stringify(buildDetail()), { status: 200 });
      }
      if (url.includes("/api/v1/accounts")) {
        return new Response(JSON.stringify({ mode: "managed", accounts: [account] }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderAccountsPage();

    await waitFor(() => expect(screen.getAllByText("glm-alpha").length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole("button", { name: "Details" })[0]);

    expect(window.location.hash).toBe("#/accounts?inspect=glm-alpha");
    await waitFor(() => expect(screen.getByText("Account glm-alpha")).toBeInTheDocument());

    // Chart SVG and legend rendered for snapshots
    const chartSvg = screen.getByRole("img", { name: "Quota Snapshots Chart" });
    expect(chartSvg).toHaveAttribute("viewBox", "0 0 480 140");
    expect(chartSvg.querySelectorAll("polyline").length).toBeGreaterThanOrEqual(1);
    expect(chartSvg.querySelectorAll("circle").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/72%/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/64%/).length).toBeGreaterThan(0);

    // Recent event rendered
    expect(screen.getByText("account_quota_low")).toBeInTheDocument();

    // Force Refresh
    fireEvent.click(screen.getByRole("button", { name: "Force Refresh" }));
    await waitFor(() =>
      expect(calls.some((c) => c.url.endsWith("/api/v1/accounts/glm-alpha/refresh") && c.method === "POST")).toBe(true)
    );

    // Edit Limits: weekly/5h floors are edited as percentages (10% -> 20%), 0 clears daily_request_limit to null
    fireEvent.click(screen.getByRole("button", { name: "Edit Limits" }));
    const limitsDialog = await screen.findByRole("dialog", { name: /Edit Limits/i });
    expect(within(limitsDialog).getByLabelText("Weekly Floor (%)")).toHaveValue(10);
    expect(within(limitsDialog).getByLabelText("5h Floor (%)")).toHaveValue(15);
    expect(within(limitsDialog).getAllByText("0 = no limit").length).toBe(3);
    fireEvent.click(within(limitsDialog).getByLabelText("submit"));
    fireEvent.change(within(limitsDialog).getByLabelText("Priority"), { target: { value: "5" } });
    fireEvent.change(within(limitsDialog).getByLabelText("Weekly Floor (%)"), { target: { value: "20" } });
    fireEvent.change(within(limitsDialog).getByLabelText("Daily Request Limit"), { target: { value: "0" } });
    fireEvent.click(within(limitsDialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(calls.some((c) => c.url.endsWith("/api/v1/accounts/glm-alpha/limits") && c.method === "PUT")).toBe(true)
    );
    const limitsCall = calls.find((c) => c.url.endsWith("/api/v1/accounts/glm-alpha/limits") && c.method === "PUT");
    expect(limitsCall?.body).toEqual({
      roles: ["prover", "triage", "submit"],
      priority: 5,
      max_concurrent: 3,
      weekly_min: 0.2,
      five_hour_min: 0.15,
      daily_token_limit: 500000,
      weekly_token_limit: 2000000,
      daily_request_limit: null,
    });

    // Disable with reason, then Enable
    fireEvent.click(screen.getByRole("button", { name: "Disable" }));
    const disableDialog = await screen.findByRole("alertdialog");
    fireEvent.change(within(disableDialog).getByLabelText("Disable reason"), {
      target: { value: "maintenance window" },
    });
    fireEvent.click(within(disableDialog).getByRole("button", { name: "Confirm" }));

    await waitFor(() =>
      expect(calls.some((c) => c.url.endsWith("/api/v1/accounts/glm-alpha/disable") && c.method === "POST")).toBe(true)
    );
    const disableCall = calls.find((c) => c.url.endsWith("/api/v1/accounts/glm-alpha/disable") && c.method === "POST");
    expect(disableCall?.body).toEqual({ reason: "maintenance window" });

    // Enable button now appears because status became disabled
    const enableBtn = await screen.findByRole("button", { name: "Enable" });
    fireEvent.click(enableBtn);
    await waitFor(() =>
      expect(calls.some((c) => c.url.endsWith("/api/v1/accounts/glm-alpha/enable") && c.method === "POST")).toBe(true)
    );

    // Remove -> 409 pinned_tasks -> Force Remove
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    const removeDialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(removeDialog).getByLabelText("Purge local sandbox directory"));
    fireEvent.click(within(removeDialog).getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(screen.getByText("Account Has Pinned Tasks")).toBeInTheDocument());
    expect(screen.getByText(/2 active pinned task\(s\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Force Remove" }));
    await waitFor(() =>
      expect(
        calls.some(
          (c) =>
            c.url.endsWith("/api/v1/accounts/glm-alpha") &&
            c.method === "DELETE" &&
            c.body?.force === true &&
            c.body?.purge_sandbox === true
        )
      ).toBe(true)
    );
    await waitFor(() => expect(window.location.hash).toBe("#/accounts"));
  });

  it("renders snapshotsEmpty message when account detail has no snapshots and supports direct ?inspect= link", async () => {
    setToken("t1");
    window.location.hash = "#/accounts?inspect=codex-one";

    const acct = makeAccount({ name: "codex-one", provider: "codex", status: "needs_reauth" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/accounts/codex-one")) {
        return new Response(
          JSON.stringify({
            account: acct,
            snapshots: [],
            pinned_tasks: 0,
            recent_events: [],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ mode: "managed", accounts: [acct] }), { status: 200 });
    });

    renderAccountsPage();

    await waitFor(() => expect(screen.getByText("Account codex-one")).toBeInTheDocument());
    expect(screen.getByText("No quota snapshots recorded yet.")).toBeInTheDocument();
    expect(screen.getByText("No recent events for this account.")).toBeInTheDocument();
  });

  it("renders Single-Account Mode informational fallback card when mode is single_account", async () => {
    setToken("t1");
    window.location.hash = "#/accounts";

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ mode: "single_account", accounts: [] }), { status: 200 })
    );

    renderAccountsPage();

    await waitFor(() => expect(screen.getByText("Single-Account Mode")).toBeInTheDocument());
    expect(
      screen.getByText("No managed accounts are configured in the database. The control plane is running in single-account fallback mode.")
    ).toBeInTheDocument();
  });

  it("exposes all 7 providers, live quota readings, Import Ambient, and Refresh All", async () => {
    setToken("t1");
    window.location.hash = "#/accounts";

    let mode: "single_account" | "managed" = "single_account";
    let accounts: AccountSummary[] = [];
    const calls: Array<{ url: string; method: string }> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push({ url, method });

      if (url.endsWith("/api/v1/accounts/import-ambient") && method === "POST") {
        mode = "managed";
        accounts = [
          makeAccount({ name: "ambient-zcode", provider: "zcode" }),
          makeAccount({
            id: "33333333-3333-3333-3333-333333333333",
            name: "ambient-claudecode",
            provider: "claudecode",
            readings: [{ window: "5h", remaining: 0.62, reset_at: null }],
          }),
        ];
        return new Response(JSON.stringify({ mode: "managed", imported: accounts, count: 2 }), { status: 200 });
      }
      if (url.endsWith("/api/v1/accounts/refresh-all") && method === "POST") {
        accounts = accounts.map((a) => ({
          ...a,
          readings: [{ window: "5h", remaining: 0.91, reset_at: null }],
        }));
        return new Response(JSON.stringify({ accounts, refreshed_count: 2, errors: [] }), { status: 200 });
      }
      if (url.includes("/api/v1/accounts")) {
        return new Response(JSON.stringify({ mode, accounts }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderAccountsPage();

    await waitFor(() => expect(screen.getByText("Single-Account Mode")).toBeInTheDocument());

    const providerSelect = screen.getByLabelText("Provider");
    for (const p of [
      "agy",
      "claude_sub",
      "codex_sub",
      "zai",
      "minimax",
      "openai_compat",
      "anthropic_compat",
      "gemini_api",
      "github",
    ]) {
      expect(within(providerSelect).getByRole("option", { name: p })).toBeInTheDocument();
    }

    // Trigger Import Ambient from single-account fallback card
    fireEvent.click(screen.getAllByRole("button", { name: "Import Ambient Accounts" })[0]);
    const confirmDialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(confirmDialog).getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(screen.getAllByText("ambient-claudecode").length).toBeGreaterThan(0));
    expect(screen.getAllByText("85%").length).toBeGreaterThan(0);
    expect(screen.getAllByText("62%").length).toBeGreaterThan(0);

    // Trigger Refresh All
    fireEvent.click(screen.getByRole("button", { name: "Refresh All" }));
    await waitFor(() =>
      expect(calls.some((c) => c.url.endsWith("/api/v1/accounts/refresh-all") && c.method === "POST")).toBe(true)
    );
    await waitFor(() => expect(screen.getAllByText("91%").length).toBeGreaterThan(0));
  });

  it("supports direct API-key creation, headless OAuth login flow, and detail Re-authenticate", async () => {
    setToken("t1");
    window.location.hash = "#/accounts";

    let accounts: AccountSummary[] = [
      makeAccount({ name: "agy-old", provider: "agy", status: "needs_reauth", readings: [] }),
    ];
    let loginState: "running" | "succeeded" = "running";
    const calls: Array<{ url: string; method: string; body: Record<string, unknown> | null }> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null;
      calls.push({ url, method, body });

      if (url.endsWith("/api/v1/accounts") && method === "POST") {
        const created = makeAccount({ name: String(body?.name ?? "gh-1"), provider: String(body?.provider ?? "github") });
        accounts = [...accounts, created];
        return new Response(JSON.stringify({ account: created }), { status: 200 });
      }
      if (url.endsWith("/api/v1/accounts/login/start") && method === "POST") {
        loginState = "running";
        return new Response(
          JSON.stringify({
            session_id: "sess1234abcd",
            provider: body?.provider ?? "agy",
            account_name: body?.name ?? "agy-old",
            state: "running",
            auth_url: "https://accounts.google.com/o/oauth2/auth?client=1",
            user_code: "WXYZ-9876",
            awaiting_input: true,
            output: "Open https://accounts.google.com/o/oauth2/auth?client=1",
            error: null,
            account: null,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/accounts/login/sess1234abcd/input") && method === "POST") {
        loginState = "succeeded";
        accounts = accounts.map((a) => (a.name === "agy-old" ? { ...a, status: "active" } : a));
        return new Response(
          JSON.stringify({
            session_id: "sess1234abcd",
            provider: "agy",
            account_name: "agy-old",
            state: loginState,
            auth_url: "https://accounts.google.com/o/oauth2/auth?client=1",
            user_code: "WXYZ-9876",
            awaiting_input: false,
            output: "Login succeeded",
            error: null,
            account: accounts[0],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/accounts/agy-old") && method === "GET") {
        return new Response(
          JSON.stringify({
            account: accounts[0],
            snapshots: [],
            pinned_tasks: 0,
            recent_events: [],
          }),
          { status: 200 }
        );
      }
      if (url.includes("/api/v1/accounts")) {
        return new Response(JSON.stringify({ mode: "managed", accounts }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderAccountsPage();
    await waitFor(() => expect(screen.getAllByText("agy-old").length).toBeGreaterThan(0));

    // 1. Direct GitHub account creation
    fireEvent.click(screen.getByRole("button", { name: "Add Account" }));
    const addDialog = await screen.findByRole("dialog", { name: "Add Managed Account" });
    fireEvent.change(within(addDialog).getByLabelText("Account Name"), { target: { value: "gh-submit" } });
    fireEvent.change(within(addDialog).getByLabelText("Provider"), { target: { value: "github" } });
    fireEvent.change(within(addDialog).getByLabelText("GitHub Personal Access Token"), {
      target: { value: "ghp_pat_test" },
    });
    fireEvent.change(within(addDialog).getByLabelText("GitHub ID"), { target: { value: "alice" } });
    fireEvent.click(within(addDialog).getByRole("button", { name: "Save Account" }));

    await waitFor(() =>
      expect(
        calls.some(
          (c) =>
            c.url.endsWith("/api/v1/accounts") &&
            c.method === "POST" &&
            c.body?.name === "gh-submit" &&
            c.body?.provider === "github"
        )
      ).toBe(true)
    );

    // 2. Detail sheet -> Re-authenticate via headless OAuth flow
    fireEvent.click(screen.getAllByRole("button", { name: "Details" })[0]);
    await waitFor(() => expect(screen.getByText("Account agy-old")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Re-authenticate" }));

    const reauthDialog = await screen.findByRole("dialog", { name: /Re-authenticate Account — agy-old/ });
    fireEvent.click(within(reauthDialog).getByRole("button", { name: "Start Headless Login" }));

    await waitFor(() => expect(within(reauthDialog).getByText("WXYZ-9876")).toBeInTheDocument());
    expect(within(reauthDialog).getByText("https://accounts.google.com/o/oauth2/auth?client=1")).toBeInTheDocument();

    fireEvent.change(within(reauthDialog).getByPlaceholderText("Paste authorization code…"), {
      target: { value: "oauth-code-99" },
    });
    fireEvent.click(within(reauthDialog).getByRole("button", { name: "Submit Code" }));

    await waitFor(() =>
      expect(
        calls.some(
          (c) =>
            c.url.endsWith("/api/v1/accounts/login/sess1234abcd/input") &&
            c.method === "POST" &&
            c.body?.text === "oauth-code-99"
        )
      ).toBe(true)
    );
  });
});
