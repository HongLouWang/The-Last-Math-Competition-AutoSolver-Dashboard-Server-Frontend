import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { ConfigPage } from "./ConfigPage";

const FULL_CONFIG = {
  max_parallel: 4,
  adaptive_concurrency: true,
  pause: "none",
  dry_run: true,
  github_id: "Alice",
  fork_repo: "Alice/TLMC",
  upstream_repo: "RSI-Labs/TLMC",
  triage: {
    enabled: true,
    batch_size: 20,
    cli: "zcode",
    model: "GLM-5.4",
    reasoning_level: "low",
    effort: null,
    selection_policy: null,
    fallbacks: [],
  },
  prover: {
    cli: "zcode",
    model: "GLM-5.4",
    reasoning_level: "max",
    effort: null,
    timeout_hours: 48,
    session_db_per_task: false,
    selection_policy: null,
    fallbacks: [{ cli: "codex", model: "gpt-5.4", reasoning_level: null, effort: "high" }],
  },
  reviewer: {
    cli: "agy",
    model: "gemini-4-carbon-high",
    effort: null,
    reasoning_level: null,
    timeout_hours: 6,
    isolated_project: true,
    selection_policy: null,
    fallbacks: [],
  },
  review: { mode: "layered_with_prior", max_rounds: 30, independence: "distinct_provider" },
  lean: { toolchain: "leanprover/lean:v4.14.0", mathlib_tag: "v4.14.0", build_semaphore: 3 },
  submit: { mode: "manual", recheck_upstream: true, max_prs_per_hour: 6 },
  pr_tracker: { poll_minutes: 10 },
  resumer: { interval_seconds: 60, max_crash_retries: 3, unknown_reset_probe_minutes: 15 },
  rework: {
    enabled: true,
    mode: null,
    detect: "closed",
    resubmit_strategy: "new_pr",
    max_submissions_per_problem: 10,
    poll_minutes: 10,
  },
  accounts: {
    quota_cache_seconds: 60,
    refresh_interval_seconds: 300,
    refresh_lead_seconds: 900,
    rate_limit_cooldown_seconds: 300,
    rate_limit_max_cooldown_seconds: 3600,
  },
  isolation: {
    enabled: true,
    triage: true,
    resolve: true,
    filesystem: true,
    network: true,
    block_configured_repos: true,
    blocked_urls: ["github.com/RSI-Labs/TLMC"],
    extra_blocked_paths: [],
  },
  control: { read_workers: 4, max_reply_bytes: 1048576, stream_maxlen: 10000, clock_skew_seconds: 60 },
};

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function mockConfigFetch(configPayload: Record<string, unknown>, puts: Array<{ body: string }>) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    if (url.endsWith("/api/v1/config") && init?.method === "PUT") {
      puts.push({ body: String(init.body) });
      return new Response(JSON.stringify({ revision: 21, changed: {} }), { status: 200 });
    }
    if (url.endsWith("/api/v1/config/schema")) {
      return new Response(
        JSON.stringify({
          editable: ["max_parallel", "dry_run", "prover.", "triage.", "reviewer.", "review.", "quota.", "submit.", "pr_tracker.", "resumer.", "rework."],
          protected: ["isolation.", "github_id", "fork_repo", "upstream_repo", "lean.", "quota.glm_", "accounts.", "control."],
          settings_schema: {},
        }),
        { status: 200 }
      );
    }
    if (url.endsWith("/api/v1/config/revisions")) {
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    }
    return new Response(JSON.stringify(configPayload), { status: 200 });
  });
}

describe("ConfigPage full schema & array coverage", () => {
  it("edits slimmed config fields including review.independence and advanced resumer/rework fields without Sync All Tasks or agent_profiles", async () => {
    setToken("t1");
    const puts: Array<{ body: string }> = [];
    mockConfigFetch(FULL_CONFIG, puts);

    render(
      <I18nProvider>
        <ToastProvider>
          <ConfigPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByLabelText("Max Parallel Workers")).toHaveValue(4));
    expect(screen.queryByRole("button", { name: "Sync All Tasks" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Agent Profiles/i)).not.toBeInTheDocument();

    // Expand all Advanced settings disclosures
    const advToggles = screen.getAllByText("Advanced settings");
    expect(advToggles.length).toBeGreaterThanOrEqual(2);
    for (const toggle of advToggles) {
      fireEvent.click(toggle);
    }

    // Edit review.independence and advanced resumer.max_crash_retries
    const indSelect = screen.getByLabelText("Review Independence");
    expect(indSelect).toHaveValue("distinct_provider");
    fireEvent.change(indSelect, { target: { value: "distinct_model" } });

    const crashInput = screen.getByLabelText("Max Crash Retries");
    expect(crashInput).toHaveValue(3);
    fireEvent.change(crashInput, { target: { value: "5" } });

    // Preview diff and save
    fireEvent.click(screen.getByRole("button", { name: /preview diff/i }));
    const saveButtons = screen.getAllByRole("button", { name: "Save Changes" });
    expect(saveButtons.length).toBe(2);
    expect(saveButtons[0]).not.toBeDisabled();
    fireEvent.click(saveButtons[0]);

    await waitFor(() => expect(puts.length).toBe(1));
    const sent = JSON.parse(puts[0].body) as { patch: Record<string, unknown> };
    expect(sent.patch["review.independence"]).toBe("distinct_model");
    expect(sent.patch["resumer.max_crash_retries"]).toBe(5);
  });

  it("edits protected StringListEditor fields behind unlock + confirm + reason", async () => {
    setToken("t1");
    const puts: Array<{ body: string }> = [];
    mockConfigFetch(FULL_CONFIG, puts);

    render(
      <I18nProvider>
        <ToastProvider>
          <ConfigPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByLabelText("Max Parallel Workers")).toHaveValue(4));

    const advToggles = screen.getAllByText("Advanced settings");
    for (const toggle of advToggles) {
      fireEvent.click(toggle);
    }

    // Unlock protected section
    fireEvent.click(screen.getByRole("button", { name: "Edit Protected…" }));

    const blockedUrlsGroup = screen.getByRole("group", { name: "Blocked URLs" });
    const urlInput = within(blockedUrlsGroup).getByPlaceholderText("Enter URL or path…");
    fireEvent.change(urlInput, { target: { value: "github.com/example/mirror" } });
    fireEvent.click(within(blockedUrlsGroup).getByRole("button", { name: "Add entry" }));

    fireEvent.change(screen.getByLabelText("Reason for protected change"), {
      target: { value: "Add mirror block" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /confirm/i }));
    fireEvent.click(screen.getByRole("button", { name: "Save Protected Changes" }));

    await waitFor(() => expect(puts.length).toBe(1));
    const sent = JSON.parse(puts[0].body) as { patch: Record<string, unknown>; confirm: boolean; reason: string };
    expect(sent.confirm).toBe(true);
    expect(sent.reason).toBe("Add mirror block");
    expect(sent.patch["isolation.blocked_urls"]).toEqual([
      "github.com/RSI-Labs/TLMC",
      "github.com/example/mirror",
    ]);
  });

  it("renders Chinese translations without hardcoded English strings in ConfigPage and UnsavedChangesBar", async () => {
    setToken("t1");
    const puts: Array<{ body: string }> = [];
    mockConfigFetch(FULL_CONFIG, puts);

    render(
      <I18nProvider initialLocale="zh">
        <ToastProvider>
          <ConfigPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByLabelText("最大并发工作进程")).toHaveValue(4));

    expect(screen.getAllByText("高级设置").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("已锁定")).toBeInTheDocument();
    expect(screen.queryByText("Editable / Protected Prefix Rules")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("最大并发工作进程"), { target: { value: "8" } });
    expect(screen.getByRole("region", { name: "未保存更改" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "预览差异" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Preview diff" })).not.toBeInTheDocument();
  });
});
