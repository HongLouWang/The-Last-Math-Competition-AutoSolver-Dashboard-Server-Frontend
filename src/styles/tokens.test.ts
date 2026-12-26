import { afterEach, describe, expect, it } from "vitest";
import type {
  DeterministicCheckResult,
  QuotaAccountItem,
  ReviewerVerdictPayload,
  TriageNotes,
} from "../types";

function resolveBootTheme(stored: string | null, systemPrefersLight: boolean): "dark" | "light" {
  if (stored === "light") return "light";
  if (stored === "dark") return "dark";
  if (stored === "system") return systemPrefersLight ? "light" : "dark";
  return "dark";
}

afterEach(() => {
  document.documentElement.removeAttribute("data-theme");
});

describe("Theme bootstrap & expanded payload types", () => {
  it("defaults to dark when localStorage is empty and resolves system preference only when mode=system", () => {
    expect(resolveBootTheme(null, true)).toBe("dark");
    expect(resolveBootTheme("light", false)).toBe("light");
    expect(resolveBootTheme("system", true)).toBe("light");
    expect(resolveBootTheme("system", false)).toBe("dark");
  });

  it("exposes complete structured types for quota accounts, triage notes, checks, and verdicts", async () => {
    const mod = await import("../types");
    expect(mod.resolveInitialTheme(null, true)).toBe("dark");
    expect(mod.resolveInitialTheme("system", true)).toBe("light");

    const acct: QuotaAccountItem = {
      name: "zcode-01",
      provider_id: "zai_sub",
      provider_kind: "subscription",
      status: "active",
      active_leases: 1,
      max_concurrent: 4,
      day_tokens: 12000,
      daily_token_limit: 500000,
      week_tokens: 80000,
      weekly_token_limit: 2000000,
      readings: [{ window: "5h", remaining: 0.78, reset_at: "2026-12-25T08:00:00Z" }],
    };
    const notes: TriageNotes = {
      well_defined: true,
      likely_false: false,
      est_difficulty: "medium",
      small_counterexample_hint: "",
      score: 0.88,
    };
    const checks: DeterministicCheckResult = {
      ok: true,
      items: [{ name: "lake_build", ok: true, detail: "" }],
    };
    const verdict: ReviewerVerdictPayload = {
      passed: true,
      compiled: true,
      semantic_match: true,
      format_ok: true,
      summary: "Valid proof",
      issues: [{ severity: "minor", location: "Main.lean:12", description: "Style", fix_hint: "Simplify" }],
    };
    expect(acct.day_tokens).toBe(12000);
    expect(notes.est_difficulty).toBe("medium");
    expect(checks.items[0].name).toBe("lake_build");
    expect(verdict.issues?.[0].severity).toBe("minor");
  });
});
