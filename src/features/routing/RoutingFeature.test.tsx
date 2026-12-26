import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { RoutingPage } from "./RoutingPage";

function jsonResp(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const CAPABILITIES = {
  coding_agents: ["zcode", "opencode", "mcode", "agy", "claudecode", "codex"],
  open_coding_agents: ["zcode", "opencode", "mcode"],
  native_thinking_efforts: {
    agy: ["none", "low", "medium", "high", "xhigh", "max"],
    claudecode: ["low", "medium", "high", "xhigh", "max"],
    codex: ["none", "minimal", "low", "medium", "high", "xhigh"],
    zcode: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra_high"],
    mcode: ["off", "minimal", "low", "medium", "high", "xhigh", "max"],
    opencode: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
  },
  agy_tier_suffixes: ["none", "low", "medium", "high", "xhigh", "max"],
  builtin_proprietary_locks: {
    agy: "agy",
    claudecode: "claude_sub",
    codex: "codex_sub",
  },
  builtin_providers: [],
  metered_presets: [
    {
      preset_id: "deepseek",
      id: "deepseek",
      display_name: "DeepSeek",
      kind: "metered_api",
      protocol: "openai_chat",
      base_url: "https://api.deepseek.com/v1",
      custom_headers: {},
      models: [
        {
          model_id: "deepseek-reasoner",
          display_name: "DeepSeek Reasoner",
          input_per_1m_usd: 0.55,
          output_per_1m_usd: 2.19,
          cache_hit_per_1m_usd: 0.14,
          cache_miss_per_1m_usd: 0.55,
          cache_write_30m_per_1m_usd: 0,
          cache_write_12h_per_1m_usd: 0,
        },
      ],
    },
  ],
};

const PROVIDERS = {
  items: [
    {
      id: "zai_sub",
      display_name: "Z.ai / BigModel Coding Plan",
      kind: "subscription",
      is_builtin: true,
      protocol: "zai_sub",
      base_url: null,
      custom_headers: {},
      enabled: true,
      models: [
        {
          provider_id: "zai_sub",
          model_id: "GLM-5.4",
          display_name: "GLM-5.4",
          input_per_1m_usd: null,
          output_per_1m_usd: null,
          cache_hit_per_1m_usd: null,
          cache_miss_per_1m_usd: null,
          cache_write_30m_per_1m_usd: null,
          cache_write_12h_per_1m_usd: null,
          source: "seed",
        },
      ],
      accounts_count: 1,
      profiles_count: 1,
    },
    {
      id: "agy",
      display_name: "Google Antigravity",
      kind: "subscription",
      is_builtin: true,
      protocol: "agy",
      base_url: null,
      custom_headers: {},
      enabled: true,
      models: [
        {
          provider_id: "agy",
          model_id: "gemini-4-carbon-high",
          display_name: "Gemini 4 Carbon High",
          input_per_1m_usd: null,
          output_per_1m_usd: null,
          cache_hit_per_1m_usd: null,
          cache_miss_per_1m_usd: null,
          cache_write_30m_per_1m_usd: null,
          cache_write_12h_per_1m_usd: null,
          source: "seed",
        },
      ],
      accounts_count: 1,
      profiles_count: 1,
    },
    {
      id: "openrouter",
      display_name: "OpenRouter",
      kind: "metered_api",
      is_builtin: false,
      protocol: "openai_chat",
      base_url: "https://openrouter.ai/api/v1",
      custom_headers: { "X-Title": "TLMC AutoSolver" },
      enabled: true,
      models: [
        {
          provider_id: "openrouter",
          model_id: "deepseek/deepseek-r1",
          display_name: "DeepSeek R1",
          input_per_1m_usd: 0.55,
          output_per_1m_usd: 2.19,
          cache_hit_per_1m_usd: 0.14,
          cache_miss_per_1m_usd: null,
          cache_write_30m_per_1m_usd: 0,
          cache_write_12h_per_1m_usd: 0.55,
          source: "manual",
        },
      ],
      accounts_count: 1,
      profiles_count: 0,
    },
  ],
};

const ACCOUNTS = {
  mode: "managed",
  accounts: [
    {
      id: "acc-1",
      name: "zai-main",
      provider_id: "zai_sub",
      provider_kind: "subscription",
      auth_method: "coding_plan_key",
      region: "global",
      compatible_agents: ["zcode", "opencode"],
      subject: null,
      priority: 100,
      status: "active",
      status_reason: null,
      cooldown_until: null,
      consecutive_rate_limits: 0,
      max_concurrent: 2,
      active_leases: 0,
      day_tokens: 1000,
      week_tokens: 5000,
      day_requests: 3,
      token_expires_at: null,
      created_at: "2026-12-26T00:00:00Z",
      readings: [{ window: "weekly", remaining: 0.85, reset_at: null }],
    },
  ],
};

const PROFILES = {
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
    {
      name: "agy-carbon-high",
      coding_agent: "agy",
      provider_id: "agy",
      provider_kind: "subscription",
      model_id: "gemini-4-carbon-high",
      thinking_effort: null,
      description: null,
      allowed_accounts: [],
      referenced_by_roles: ["reviewer"],
    },
  ],
};

const ROLES = {
  items: [
    {
      role: "triage",
      enabled: true,
      follow_role: null,
      steps: ["zcode-glm-max"],
      effective_steps: ["zcode-glm-max"],
      selection_policy: "earliest_reset_balanced",
      weekly_min: 0.05,
      five_hour_min: 0.1,
      timeout_hours: 0.25,
      extra_options: {},
      available_slots: 2,
    },
    {
      role: "prover",
      enabled: true,
      follow_role: null,
      steps: ["zcode-glm-max", "agy-carbon-high"],
      effective_steps: ["zcode-glm-max", "agy-carbon-high"],
      selection_policy: "earliest_reset_balanced",
      weekly_min: 0.05,
      five_hour_min: 0.1,
      timeout_hours: 48,
      extra_options: {},
      available_slots: 2,
    },
    {
      role: "reviewer",
      enabled: true,
      follow_role: null,
      steps: ["agy-carbon-high"],
      effective_steps: ["agy-carbon-high"],
      selection_policy: "earliest_reset_balanced",
      weekly_min: 0.05,
      five_hour_min: 0.1,
      timeout_hours: 6,
      extra_options: {},
      available_slots: 1,
    },
    {
      role: "rework",
      enabled: true,
      follow_role: "triage",
      steps: [],
      effective_steps: ["zcode-glm-max"],
      selection_policy: "earliest_reset_balanced",
      weekly_min: 0.05,
      five_hour_min: 0.1,
      timeout_hours: 0.25,
      extra_options: {},
      available_slots: 2,
    },
  ],
};

const CONFIG = {
  review: { mode: "layered_with_prior", max_rounds: 6, independence: "distinct_provider" },
};

function setupRoutingFetch(extraHandler?: (method: string, url: string, body?: unknown) => Response | null) {
  const calls: Array<{ method: string; url: string; body?: unknown }> = [];
  const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, url, body });

    if (extraHandler) {
      const custom = extraHandler(method, url, body);
      if (custom) return custom;
    }

    if (method === "GET" && url.endsWith("/api/v1/routing/capabilities")) return jsonResp(CAPABILITIES);
    if (method === "GET" && url.endsWith("/api/v1/providers")) return jsonResp(PROVIDERS);
    if (method === "GET" && url.endsWith("/api/v1/accounts")) return jsonResp(ACCOUNTS);
    if (method === "GET" && url.endsWith("/api/v1/profiles")) return jsonResp(PROFILES);
    if (method === "GET" && url.endsWith("/api/v1/roles")) return jsonResp(ROLES);
    if (method === "GET" && url.endsWith("/api/v1/config")) return jsonResp(CONFIG);
    return jsonResp({});
  });
  vi.stubGlobal("fetch", mockFetch);
  return { calls, mockFetch };
}

afterEach(() => {
  cleanup();
  window.location.hash = "#/";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AI & Routing 4-tab workbench", () => {
  it("creates a custom provider from preset, saves 6-rate model pricing preserving 0 vs null, and uses slash-safe model deletion", async () => {
    const { calls } = setupRoutingFetch((method, url) => {
      if (method === "POST" && url.endsWith("/api/v1/providers")) return jsonResp({ provider: { id: "deepseek" } });
      if (method === "PUT" && url.endsWith("/api/v1/providers/openrouter/models")) return jsonResp({ model: {} });
      if (method === "DELETE" && url.includes("/api/v1/providers/openrouter/models?")) return jsonResp({ deleted: {} });
      return null;
    });

    window.location.hash = "#/routing";
    render(
      <I18nProvider>
        <ToastProvider>
          <RoutingPage />
        </ToastProvider>
      </I18nProvider>
    );

    await screen.findByText("OpenRouter");
    expect(screen.getByText("$0.00 (Free)")).toBeInTheDocument();
    expect(screen.getByText("Fallback")).toBeInTheDocument();

    // 1. Create provider from DeepSeek preset
    fireEvent.click(screen.getByRole("button", { name: /Add API Provider/i }));
    const presetSelect = await screen.findByLabelText(/Start from Preset/i);
    fireEvent.change(presetSelect, { target: { value: "deepseek" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      const postCall = calls.find((c) => c.method === "POST" && c.url.endsWith("/api/v1/providers"));
      expect(postCall).toBeDefined();
      expect((postCall!.body as Record<string, unknown>).id).toBe("deepseek");
    });

    // 2. Edit openrouter deepseek/deepseek-r1 preserving 30m=0 and Cache Miss=null
    fireEvent.click(screen.getByRole("button", { name: "Edit deepseek/deepseek-r1" }));
    const cacheMissInput = screen.getByLabelText("Cache Miss") as HTMLInputElement;
    const write30mInput = screen.getByLabelText("30m Cache Write") as HTMLInputElement;
    fireEvent.change(cacheMissInput, { target: { value: "" } });
    fireEvent.change(write30mInput, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      const putCall = calls.find(
        (c) => c.method === "PUT" && c.url.endsWith("/api/v1/providers/openrouter/models")
      );
      expect(putCall).toBeDefined();
      expect(putCall!.body).toMatchObject({
        provider_id: "openrouter",
        model_id: "deepseek/deepseek-r1",
        input_per_1m_usd: 0.55,
        output_per_1m_usd: 2.19,
        cache_hit_per_1m_usd: 0.14,
        cache_miss_per_1m_usd: null,
        cache_write_30m_per_1m_usd: 0,
        cache_write_12h_per_1m_usd: 0.55,
      });
    });

    // 3. Slash-safe DELETE query parameter
    fireEvent.click(screen.getByRole("button", { name: "Remove deepseek/deepseek-r1" }));
    await waitFor(() => {
      const delCall = calls.find(
        (c) =>
          c.method === "DELETE" &&
          c.url.endsWith("/api/v1/providers/openrouter/models?model_id=deepseek%2Fdeepseek-r1")
      );
      expect(delCall).toBeDefined();
    });
  });

  it("creates zai_sub coding_plan_key and metered_api accounts with test-connection and zero roles/models/pricing inputs", async () => {
    const { calls } = setupRoutingFetch((method, url) => {
      if (method === "POST" && url.endsWith("/api/v1/accounts")) return jsonResp({ account: { name: "test" } });
      if (method === "POST" && url.endsWith("/api/v1/accounts/test-connection")) {
        return jsonResp({ ok: true, status_code: 200, latency_ms: 42, endpoint: "https://openrouter.ai", model: null, message: "OK (200)" });
      }
      return null;
    });

    window.location.hash = "#/routing?tab=accounts";
    render(
      <I18nProvider>
        <ToastProvider>
          <RoutingPage defaultTab="accounts" />
        </ToastProvider>
      </I18nProvider>
    );

    await screen.findAllByText("zai-main");

    // 1. Create zai_sub coding_plan_key account
    fireEvent.click(screen.getByRole("button", { name: /Add Account/i }));
    expect(screen.queryByText(/^Roles$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Pricing \(USD/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Account Name"), { target: { value: "zai-key-1" } });
    fireEvent.click(screen.getByRole("button", { name: /Coding Plan Key/i }));
    fireEvent.change(screen.getByLabelText("Coding Plan API Key"), { target: { value: "sk-zai-secret" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Account/i }));

    await waitFor(() => {
      const postCall = calls.find((c) => c.method === "POST" && c.url.endsWith("/api/v1/accounts"));
      expect(postCall).toBeDefined();
      expect(postCall!.body).toMatchObject({
        name: "zai-key-1",
        provider_id: "zai_sub",
        auth_method: "coding_plan_key",
        coding_plan_key: "sk-zai-secret",
      });
    });

    // 2. Create metered_api account with daily_budget_usd & test connection
    fireEvent.click(screen.getByRole("button", { name: /Add Account/i }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Account Name"), { target: { value: "or-1" } });
    fireEvent.change(within(dialog).getByLabelText("Provider"), { target: { value: "openrouter" } });
    fireEvent.change(within(dialog).getByLabelText("API Key / Token"), { target: { value: "sk-or-123" } });
    fireEvent.change(within(dialog).getByLabelText("Daily Budget Limit (USD)"), { target: { value: "20" } });

    fireEvent.click(within(dialog).getByRole("button", { name: /Test Connection/i }));
    await screen.findByText("OK (200)");

    fireEvent.click(within(dialog).getByRole("button", { name: /Save Account/i }));
    await waitFor(() => {
      const meteredPost = calls.find(
        (c) =>
          c.method === "POST" &&
          c.url.endsWith("/api/v1/accounts") &&
          (c.body as Record<string, unknown>).name === "or-1"
      );
      expect(meteredPost).toBeDefined();
      expect(meteredPost!.body).toMatchObject({
        name: "or-1",
        provider_id: "openrouter",
        auth_method: "api_key",
        daily_budget_usd: 20,
      });
    });
  });

  it("supports ProfilesTab auto-register hint & agy suffix auto-lock, and RoleRoutingTab reorder, follow_role, and independence", async () => {
    const { calls } = setupRoutingFetch((method, url) => {
      if (method === "POST" && url.endsWith("/api/v1/profiles")) return jsonResp({ profile: { name: "ds-prover" } });
      if (method === "PUT" && url.includes("/api/v1/roles/")) return jsonResp({ role: {} });
      if (method === "PUT" && url.endsWith("/api/v1/config")) return jsonResp({ revision: 2 });
      return null;
    });

    window.location.hash = "#/routing?tab=profiles";
    render(
      <I18nProvider>
        <ToastProvider>
          <RoutingPage defaultTab="profiles" />
        </ToastProvider>
      </I18nProvider>
    );

    await screen.findByText("zcode-glm-max");
    // Delete button is disabled while referenced by prover
    expect(screen.getByRole("button", { name: "Delete Profile zcode-glm-max" })).toBeDisabled();

    // Open Add Profile dialog
    fireEvent.click(screen.getByRole("button", { name: /Add Profile/i }));
    expect(screen.queryByText(/Disable Thinking Effort/i)).not.toBeInTheDocument();

    // Check agy tier-suffix auto-lock
    fireEvent.change(screen.getByLabelText("Coding Agent"), { target: { value: "agy" } });
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: "gemini-4-carbon-high" } });
    expect(screen.getByLabelText("Thinking Effort")).toBeDisabled();

    // Switch to zcode + openrouter + unlisted model
    fireEvent.change(screen.getByLabelText("Coding Agent"), { target: { value: "zcode" } });
    fireEvent.change(screen.getByLabelText("Provider"), { target: { value: "openrouter" } });
    fireEvent.change(screen.getByLabelText("Profile Name"), { target: { value: "ds-prover" } });
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: "deepseek/custom-new" } });
    expect(screen.getByText(/will auto-register/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Thinking Effort"), { target: { value: "high" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      const profPost = calls.find((c) => c.method === "POST" && c.url.endsWith("/api/v1/profiles"));
      expect(profPost).toBeDefined();
      expect(profPost!.body).toMatchObject({
        name: "ds-prover",
        coding_agent: "zcode",
        provider_id: "openrouter",
        model_id: "deepseek/custom-new",
        thinking_effort: "high",
      });
    });

    // Switch to Role Routing tab (Radix Tabs activates on mouseDown + click)
    const rolesTab = screen.getByRole("tab", { name: /Role Routing/i });
    fireEvent.mouseDown(rolesTab, { button: 0, ctrlKey: false });
    fireEvent.click(rolesTab);
    await screen.findByText("Pipeline Role Routing");

    // Reorder prover steps (move step 2 up) and save
    fireEvent.click(screen.getByRole("button", { name: "Move up prover 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Role prover" }));

    await waitFor(() => {
      const rolePut = calls.find((c) => c.method === "PUT" && c.url.endsWith("/api/v1/roles/prover"));
      expect(rolePut).toBeDefined();
      expect((rolePut!.body as Record<string, unknown>).steps).toEqual(["agy-carbon-high", "zcode-glm-max"]);
    });

    // Toggle rework follow_role off and save
    fireEvent.click(screen.getByRole("switch", { name: "Follow Triage route" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Role rework" }));
    await waitFor(() => {
      const reworkPut = calls.find((c) => c.method === "PUT" && c.url.endsWith("/api/v1/roles/rework"));
      expect(reworkPut).toBeDefined();
      expect((reworkPut!.body as Record<string, unknown>).follow_role).toBeNull();
    });

    // Update review.independence
    fireEvent.change(screen.getByLabelText("Review Independence"), { target: { value: "distinct_model" } });
    await waitFor(() => {
      const cfgPut = calls.find((c) => c.method === "PUT" && c.url.endsWith("/api/v1/config"));
      expect(cfgPut).toBeDefined();
      expect(cfgPut!.body).toEqual({ patch: { "review.independence": "distinct_model" } });
    });
  });
});
