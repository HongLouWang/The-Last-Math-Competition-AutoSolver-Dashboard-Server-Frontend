# TLMC AutoResolver Dashboard Frontend Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign `The-Last-Math-Competition-AutoResolver-Dashboard-Server-Frontend` into a precision scientific mission-control console (dark/light/system theme, built-in `en`/`zh-CN` bilingual toggle, KaTeX math conjecture rendering, silent SWR polling with `503`/`504` snapshot retention, URL-synced filtering, shared slide-over PR inspector, structured round/triage/diff views, and mobile card degradation) with **zero backend or RPC protocol changes**.

**Architecture:** Modular feature-sliced React 19 + TypeScript SPA (`src/app`, `src/i18n`, `src/components/{ui,domain}`, `src/features/{overview,problems,tasks,prs,config,rework}`) styled with Tailwind CSS v4 (`@tailwindcss/vite`) and CSS custom property tokens (`src/styles/tokens.css`), backed by accessible Radix headless primitives, self-hosted `Geist` / `JetBrains Mono` / `KaTeX` assets, and a lightweight stale-while-revalidate `useResource` hook layered directly over the existing `src/api/client.ts`.

**Tech Stack:** React 19, TypeScript ~5.7, Vite 6.2, Tailwind CSS v4 (`@tailwindcss/vite`), Radix UI (`dialog`, `alert-dialog`, `tabs`, `switch`, `tooltip`, `toast`), `lucide-react`, `react-markdown`, `remark-math`, `rehype-katex`, `katex`, `@fontsource-variable/geist`, `@fontsource-variable/jetbrains-mono`, Vitest 3 + Testing Library.

**Spec:** `docs/design/2026-12-25-frontend-redesign-design.md`

## Global Constraints

- **Zero backend changes**: Do not modify `The-Last-Math-Competition-AutoResolver-Dashboard-Server` or `tlmc` Python code. Consume only existing `/healthz`, `/api/auth/{login,logout,me}`, and allow-listed `/api/v1/*` routes.
- **No external CDN calls**: All UI fonts, monospace fonts, icons, and KaTeX stylesheets/`.woff2` math fonts must bundle locally into `dist/assets/*` via Vite.
- **Dockerfile compatibility**: Keep `@tailwindcss/vite` configured inside `vite.config.ts` and CSS imports under `src/` so the existing `Dockerfile` (`COPY index.html tsconfig.json vite.config.ts ./` + `COPY src ./src` → `npm run build`) succeeds with zero structural breakage.
- **Default locale & theme**: `I18nProvider` defaults to `"en"` (`localStorage` key `tlmc.locale`) so existing English Vitest selectors and repository conventions stay 100% compatible; `ThemeProvider` defaults to `"dark"` (`localStorage` key `tlmc.theme`).
- **Accessibility & existing test contracts**: Preserve `<input aria-label="Access key">`, `"Unlock"`, `<nav aria-label="Primary">`, nav link labels (`Overview`, `Problems`, `Tasks`, `Pull Requests`, `Rework`, `Config`), `"Log out"`, filter labels (`"Local status"`, `"Upstream status"`, `"Min triage"`, `"Search problems"`, `"Task state"`, `"PR state"`), and config/rework field `aria-label`s (`"Max Parallel Workers"`, `"Save Changes"`, `"Rejection detection"`, `"Resubmit strategy"`, `"Unlock"`).
- **XSS-safe math/Markdown**: Never enable `rehype-raw` or `dangerouslySetInnerHTML` on untrusted problem statements or GitHub PR comments.
- **Tabular numbers**: Apply `font-mono tabular-nums` to all problem IDs, task UUIDs, PR numbers, round counts, triage scores, quota numbers, and timestamps.
- **Commit scope**: Work and commit strictly inside the `The-Last-Math-Competition-AutoResolver-Dashboard-Server-Frontend` git repository; keep `npm test` and `npm run build` green at the end of every task.

## File Structure

```text
index.html                                         # Modify: synchronous pre-paint theme bootstrap script
package.json                                       # Modify: add Tailwind v4, Radix, Lucide, KaTeX, Fontsource
vite.config.ts                                     # Modify: register @tailwindcss/vite & test setup file
src/
  main.tsx                                         # Modify: import self-hosted fonts, katex.min.css, styles/tokens.css
  types.ts                                         # Modify: add complete typed shapes for existing backend payloads
  App.tsx                                          # Modify: compose Theme, I18n, Toast, AuthGate, Telemetry, AppShell
  test/
    setup.ts                                       # Create: ResizeObserver / matchMedia jsdom polyfills for Radix & responsive tests
  styles/
    tokens.css                                     # Create: Tailwind v4 @import, dark/light semantic tokens, type scale, KaTeX overrides
    tokens.test.ts                                 # Create: theme bootstrap & token contract tests
  api/
    client.ts                                      # Existing (unchanged)
    client.test.ts                                 # Existing (unchanged)
    useResource.ts                                 # Create: SWR silent polling, deduplication, 503/504 stale retention, global auto-poll toggle
    useResource.test.tsx                           # Create: unit tests for initial skeleton vs silent refresh vs 503/504 vs 401
  auth/
    token.ts                                       # Existing (unchanged)
    AuthGate.tsx                                   # Modify: precision security terminal, password reveal, /healthz dot, i18n/theme controls
    AuthGate.test.tsx                              # Modify: keep existing 3 tests + add password reveal & /healthz indicator tests
  i18n/
    messages/
      en.ts                                        # Create: canonical English UI dictionary
      zh.ts                                        # Create: Simplified Chinese UI dictionary with technical enum pairing
    I18nContext.tsx                                # Create: I18nProvider, useI18n(), formatEnum()
  app/
    ThemeContext.tsx                               # Create: dark / light / system ThemeProvider & useTheme()
    ThemeAndI18n.test.tsx                          # Create: persistence, system media listener, and bilingual enum formatting tests
    router.ts                                      # Create: hash path + hash query two-way sync & useDebouncedValue()
    router.test.tsx                                # Create: hash query parsing, back/forward restoration, debounce tests
    TelemetryContext.tsx                           # Create: shared status (10s) + healthz (30s) silent poll & guarded global Pause controller
    AppShell.tsx                                   # Create: collapsible grouped sidebar, mobile nav drawer, sticky Global Telemetry Bar
  components/
    Pager.tsx                                      # Modify: precision styled pagination with bilingual copy
    StatusBadge.tsx                                # Modify: re-export src/components/domain/StatusBadge.tsx
    ui/
      Button.tsx                                   # Create: 13px precision button variants (primary, secondary, ghost, danger)
      Card.tsx                                     # Create: 1px hairline surface panel & header helpers
      Skeleton.tsx                                 # Create: subtle pulse skeleton blocks
      CopyButton.tsx                               # Create: clipboard copy chip/icon with 1.5s copied feedback
      ConfirmDialog.tsx                            # Create: Radix AlertDialog wrapper for stop / reset / approve / unlock guards
      ToastProvider.tsx                            # Create: Radix Toast provider & useToast() hook
      Sheet.tsx                                    # Create: Radix Dialog desktop right 560px drawer / <768px 90vh bottom sheet
      Tabs.tsx                                     # Create: Radix Tabs precision styled wrapper
      Switch.tsx                                   # Create: Radix Switch accessible boolean control
    domain/
      StatusBadge.tsx                              # Create: semantic tone taxonomy + bilingual enum tooltip/pairing
      MarkdownMath.tsx                             # Create: XSS-safe react-markdown + remark-math + rehype-katex renderer
      ResponsiveTable.tsx                          # Create: desktop <table> + <768px <MobileRecordCard> container
      PrDetailSheet.tsx                            # Create: cross-page 4-section PR inspector drawer (metadata, rejection, history, comments)
      DomainComponents.test.tsx                    # Create: KaTeX rendering, XSS safety, responsive card fallback, StatusBadge tests
  features/
    overview/
      LifecycleFunnelBar.tsx                       # Create: proportional status bar navigating to filtered #/problems
      ActiveTasksTable.tsx                         # Create: priority-sorted running tasks table (READY_TO_SUBMIT pinned)
      QuotaPanel.tsx                               # Create: single_account window meters + managed account pool matrix
      OverviewPage.tsx                             # Create: 3-tier Overview command center
      OverviewPage.test.tsx                        # Create: single/managed quota, funnel navigation, pinned approval row tests
    prs/
      PullRequestsPage.tsx                         # Create: URL-synced PR filter pills, table/cards, and PrDetailSheet wiring
      PullRequestsPage.test.tsx                    # Create: filter sync, drawer open, attempt history switch, inline unlock tests
    problems/
      TriageDiagnosticsCard.tsx                    # Create: structured triage_notes diagnostics + collapsible Raw JSON
      ProblemsPage.tsx                             # Create: URL-synced filters, 300ms debounced search, external PR & likely_false indicators
      ProblemDetailPage.tsx                        # Create: 65%/35% split KaTeX reader, Tasks/Submissions/Rejections tabs, sticky ops rail
      ProblemsFeature.test.tsx                     # Create: debounce, URL sync, KaTeX toggle, Tasks tab, ConfirmDialog reset tests
    tasks/
      ChecksMatrix.tsx                             # Create: 6-item deterministic checks matrix + auto-expanded failing build logs
      ReviewVerdictPane.tsx                        # Create: 4-gate pills + summary + BLOCKER/MAJOR/MINOR issue cards
      RoundPipelineInspector.tsx                   # Create: desktop vertical round rail / mobile pills + Structured/Raw JSON toggle
      TasksPage.tsx                                # Create: 15s silent poll, state pills, crash_count & heartbeat indicators
      TaskDetailPage.tsx                           # Create: approval banner + RoundPipelineInspector + submission chip + event timeline
      TasksFeature.test.tsx                        # Create: round selection preservation across polls, checks/verdict parsing, approval modal tests
    config/
      UnsavedChangesBar.tsx                        # Create: sticky bottom dirty summary bar (Discard / Preview Diff & Save)
      RevisionDiffTable.tsx                        # Create: visual rose-strikethrough -> emerald config revision table
      ConfigPage.tsx                               # Create: 5-domain grouped editable cards + locked protected safety card
      ConfigAndRework.test.tsx                     # Create: dirty indicator, patch diffing, protected guard, visual diff, rework unlock tests
    rework/
      ReworkPage.tsx                               # Create: rejection KPI strip + grouped policy form + Tracked Rejections with PrDetailSheet
  pages/
    Overview.tsx                                   # Modify: thin re-export of features/overview/OverviewPage
    Problems.tsx                                   # Modify: thin re-export of features/problems/ProblemsPage
    ProblemDetail.tsx                              # Modify: thin re-export of features/problems/ProblemDetailPage
    Tasks.tsx                                      # Modify: thin re-export of features/tasks/TasksPage
    TaskDetail.tsx                                 # Modify: thin re-export of features/tasks/TaskDetailPage
    PullRequests.tsx                               # Modify: thin re-export of features/prs/PullRequestsPage
    Config.tsx                                     # Modify: thin re-export of features/config/ConfigPage
    Rework.tsx                                     # Modify: thin re-export of features/rework/ReworkPage
    Pages.test.tsx                                 # Modify: wrap with providers if needed while keeping all 3 original integration assertions green
```

---

### Task 1: Build Toolchain, Self-Hosted Assets, Tailwind CSS v4, and Typed API Contracts

**Files:**
- Modify: `package.json`
- Modify: `vite.config.ts`
- Modify: `index.html`
- Modify: `src/main.tsx`
- Modify: `src/types.ts`
- Create: `src/test/setup.ts`
- Create: `src/styles/tokens.css`
- Test: `src/styles/tokens.test.ts`

**Interfaces:**
- Consumes: Existing `package.json`, `vite.config.ts`, and backend JSON schemas in `docs/design/2026-12-25-frontend-redesign-design.md` (§2, §9).
- Produces:
  - `applyBootTheme(storage?: Storage, prefersLight?: boolean): "dark" | "light"` helper and matching inline script in `index.html` setting `document.documentElement.dataset.theme`.
  - Complete exported interfaces in `src/types.ts`: `QuotaReading`, `QuotaAccountItem`, `TriageNotes`, `DeterministicCheckItem`, `DeterministicCheckResult`, `ReviewIssueItem`, `ReviewerVerdictPayload`, `ForeignOpenPr`, plus enriched `QuotaPayload`, `ProblemListItem`, `ProblemDetailPayload`, `TaskListItem`, `TaskDetailPayload`, `SubmissionSummary`, `PrDetailPayload`.
  - `src/styles/tokens.css` with `@import "tailwindcss";`, Dark Carbon (`[data-theme="dark"]` / `:root`) and Light Academic Paper (`[data-theme="light"]`) CSS custom properties, typography utility classes, and KaTeX container styles.

- [ ] **Step 1: Install curated frontend packages**

Run inside `The-Last-Math-Competition-AutoResolver-Dashboard-Server-Frontend`:
```bash
npm install tailwindcss @tailwindcss/vite lucide-react \
  @radix-ui/react-dialog @radix-ui/react-alert-dialog @radix-ui/react-tabs \
  @radix-ui/react-switch @radix-ui/react-tooltip @radix-ui/react-toast \
  react-markdown remark-math rehype-katex katex \
  @fontsource-variable/geist @fontsource-variable/jetbrains-mono
npm install -D @types/katex
```

- [ ] **Step 2: Write the failing theme-bootstrap and types contract test**

Create `src/styles/tokens.test.ts`:
```ts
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
      provider: "glm",
      status: "active",
      roles: ["prover"],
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/styles/tokens.test.ts`
Expected: FAIL (`resolveInitialTheme` and new types not exported from `../types`).

- [ ] **Step 4: Implement `vite.config.ts`, `src/test/setup.ts`, `src/types.ts`, `src/styles/tokens.css`, `index.html`, and `src/main.tsx`**

Create `src/test/setup.ts` (needed by Radix UI primitives and responsive matchMedia tests in jsdom):
```ts
import "@testing-library/jest-dom/vitest";

if (typeof window !== "undefined" && !window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
```

Update `vite.config.ts`:
```ts
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "dist",
    assetsDir: "assets",
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8011",
        changeOrigin: true,
      },
      "/healthz": {
        target: "http://127.0.0.1:8011",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
```

Update `src/types.ts` (preserving every existing export while adding complete backend-aligned types and `resolveInitialTheme`):
```ts
export type ThemeMode = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

export function resolveInitialTheme(stored: string | null, systemPrefersLight: boolean): ResolvedTheme {
  if (stored === "light") return "light";
  if (stored === "dark") return "dark";
  if (stored === "system") return systemPrefersLight ? "light" : "dark";
  return "dark";
}

export interface ProbeStatus {
  configured: boolean;
  ok: boolean;
  schema_present?: boolean;
  error_type?: string | null;
}

export interface HealthPayload {
  status: string;
  service: string;
  timestamp_utc: string;
  postgres?: ProbeStatus;
  redis?: ProbeStatus;
}

export interface RunningTaskSummary {
  id: string;
  problem_id: string;
  state: string;
  round: number;
  pause_reason: string | null;
  alive: boolean;
}

export interface StatusPayload {
  effective_pause: "none" | "drain" | "stop";
  config_pause: string;
  redis_pause: string;
  dry_run: boolean;
  problems: Record<string, number>;
  tasks: Record<string, number>;
  running: RunningTaskSummary[];
}

export interface QuotaReading {
  window: string;
  remaining: number;
  reset_at: string | null;
}

export interface QuotaRoleInfo {
  provider: string;
  ok: boolean;
  reason?: string | null;
  error?: string;
  weekly_min?: number;
  five_hour_min?: number;
  readings?: QuotaReading[];
}

export interface QuotaAccountItem {
  name: string;
  provider: string;
  status: string;
  roles: string[];
  active_leases: number;
  max_concurrent: number;
  day_tokens?: number;
  daily_token_limit?: number | null;
  week_tokens?: number;
  weekly_token_limit?: number | null;
  readings: QuotaReading[];
}

export interface QuotaPayload {
  mode: "single_account" | "managed";
  roles?: Record<string, QuotaRoleInfo>;
  accounts?: QuotaAccountItem[];
  slots?: Record<string, number>;
}

export type TriageNotes = {
  id?: string;
  well_defined?: boolean;
  likely_false?: boolean;
  small_counterexample_hint?: string;
  est_difficulty?: "easy" | "medium" | "hard" | "very_hard" | string;
  score?: number;
  agent_run_id?: number;
  missing?: boolean;
} & Record<string, unknown>;

export type ForeignOpenPr = {
  number?: number;
  url?: string;
  author?: string;
  title?: string;
} & Record<string, unknown>;

export interface ProblemListItem {
  id: string;
  local_status: string;
  upstream_status: string;
  first_solver: string | null;
  triage_score: number | null;
  triage_notes: TriageNotes | null;
  unprovable_category: string | null;
  rework_max_submissions: number | null;
  submissions: number;
  foreign_open_prs: ForeignOpenPr[];
  last_synced_at: string | null;
}

export interface RejectionSummary {
  id: number;
  submission_id?: number;
  kind: string;
  category: string | null;
  summary: string | null;
  action_items: string[];
  status: string;
  detected_at: string | null;
}

export interface SubmissionSummary {
  id: number;
  task_id: string;
  problem_id?: string;
  branch: string;
  pr_number: number | null;
  pr_url: string | null;
  pr_state: string;
  attempt_no: number;
  rework_of_submission_id: number | null;
  comments_count?: number;
  rejection?: RejectionSummary | null;
  last_polled_at?: string | null;
  merged_at?: string | null;
  closed_at?: string | null;
  created_at: string | null;
}

export interface ProblemTaskSummary {
  id: string;
  state: string;
  outcome: string | null;
  round: number;
  prover_model: string | null;
  submit_approved: boolean;
  rework_of_submission_id: number | null;
  pause_reason: string | null;
  created_at: string | null;
  finished_at: string | null;
}

export interface ProblemDetailPayload extends Omit<ProblemListItem, "submissions"> {
  statement_md: string;
  statement_truncated: boolean;
  effective_rework_limit: number;
  created_at?: string | null;
  updated_at?: string | null;
  tasks: ProblemTaskSummary[];
  submissions: SubmissionSummary[];
  rejections: RejectionSummary[];
}

export interface TaskListItem {
  id: string;
  problem_id: string;
  state: string;
  outcome: string | null;
  round: number;
  prover_provider: string | null;
  prover_model: string | null;
  submit_approved: boolean;
  rework_of_submission_id: number | null;
  pause_reason: string | null;
  crash_count: number;
  alive: boolean;
  created_at: string | null;
  updated_at?: string | null;
  finished_at: string | null;
}

export interface DeterministicCheckItem {
  name: string;
  ok: boolean;
  detail: string;
}

export interface DeterministicCheckResult {
  ok: boolean;
  items: DeterministicCheckItem[];
}

export interface ReviewIssueItem {
  severity: "blocker" | "major" | "minor";
  location: string;
  description: string;
  fix_hint?: string;
}

export interface ReviewerVerdictPayload {
  pass?: boolean;
  passed?: boolean;
  compiled: boolean;
  semantic_match: boolean;
  format_ok: boolean;
  summary?: string;
  issues?: ReviewIssueItem[];
}

export interface TaskRoundItem {
  id: number;
  n: number;
  status: string;
  check_result: DeterministicCheckResult | Record<string, unknown> | null;
  reviewer_provider: string | null;
  reviewer_model: string | null;
  review_verdict: ReviewerVerdictPayload | Record<string, unknown> | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface TaskSubmissionBadge {
  id: number;
  pr_number: number | null;
  pr_url: string | null;
  pr_state: string;
  attempt_no: number;
  branch: string;
}

export interface TaskDetailPayload extends TaskListItem {
  resume_stage: string | null;
  resume_after: string | null;
  rework_context: string | null;
  rounds: TaskRoundItem[];
  submission: TaskSubmissionBadge | SubmissionSummary | null;
  events: Array<{ id: number; type: string; payload: Record<string, unknown>; ts: string | null }>;
}

export interface PrCommentItem {
  type?: string;
  author?: string;
  state?: string;
  body?: string;
  created_at?: string;
}

export interface PrHistoryItem {
  id: number;
  task_id: string;
  pr_number: number | null;
  pr_url: string | null;
  pr_state: string;
  attempt_no: number;
  created_at: string | null;
}

export interface PrDetailPayload extends SubmissionSummary {
  submission_dir: string;
  commit_sha: string | null;
  pr_comments: PrCommentItem[];
  history: PrHistoryItem[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface ConfigSchemaPayload {
  editable: string[];
  protected: string[];
  settings_schema: Record<string, unknown>;
}

export interface ConfigRevisionItem {
  id: number;
  ts: string | null;
  actor: string;
  diff: Record<string, [unknown, unknown]>;
}

export interface ReworkSettingsPayload {
  settings: {
    enabled: boolean;
    mode: "auto" | "manual" | null;
    detect: "closed" | "changes_requested" | "both";
    resubmit_strategy: "new_pr" | "update_or_new" | "reopen";
    max_submissions_per_problem: number;
    poll_minutes: number;
  };
  rejections: Record<string, number>;
}
```

Create `src/styles/tokens.css` defining all semantic Dark Carbon and Light Academic Paper tokens, font families, architectural dot-grid utility, and KaTeX prose styling:
```css
@import "tailwindcss";

:root,
[data-theme="dark"] {
  color-scheme: dark;
  --font-sans: "Geist Variable", "Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB",
    "Noto Sans CJK SC", sans-serif;
  --font-mono: "JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  --bg-canvas: #09090b;
  --bg-sidebar: #0c0c0f;
  --bg-surface: #121215;
  --bg-elevated: #18181b;
  --bg-overlay: rgba(9, 9, 11, 0.72);
  --border-subtle: #27272a;
  --border-strong: #3f3f46;

  --fg-primary: #fafafa;
  --fg-secondary: #a1a1aa;
  --fg-muted: #71717a;

  --accent-primary: #10b981;
  --accent-primary-fg: #022c22;
  --accent-info: #0ea5e9;

  --status-ok-bg: rgba(16, 185, 129, 0.14);
  --status-ok-fg: #34d399;
  --status-info-bg: rgba(14, 165, 233, 0.14);
  --status-info-fg: #38bdf8;
  --status-ready-bg: rgba(16, 185, 129, 0.22);
  --status-ready-fg: #6ee7b7;
  --status-warn-bg: rgba(245, 158, 11, 0.16);
  --status-warn-fg: #fbbf24;
  --status-err-bg: rgba(239, 68, 68, 0.16);
  --status-err-fg: #f87171;
  --status-muted-bg: #27272a;
  --status-muted-fg: #a1a1aa;
}

[data-theme="light"] {
  color-scheme: light;
  --bg-canvas: #fafafa;
  --bg-sidebar: #f4f4f5;
  --bg-surface: #ffffff;
  --bg-elevated: #f4f4f5;
  --bg-overlay: rgba(9, 9, 11, 0.4);
  --border-subtle: #e4e4e7;
  --border-strong: #d4d4d8;

  --fg-primary: #09090b;
  --fg-secondary: #52525b;
  --fg-muted: #71717a;

  --accent-primary: #059669;
  --accent-primary-fg: #ffffff;
  --accent-info: #0284c7;

  --status-ok-bg: #ecfdf5;
  --status-ok-fg: #065f46;
  --status-info-bg: #f0f9ff;
  --status-info-fg: #075985;
  --status-ready-bg: #d1fae5;
  --status-ready-fg: #047857;
  --status-warn-bg: #fffbeb;
  --status-warn-fg: #92400e;
  --status-err-bg: #fef2f2;
  --status-err-fg: #991b1b;
  --status-muted-bg: #e4e4e7;
  --status-muted-fg: #52525b;
}

* {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  min-height: 100%;
  background-color: var(--bg-canvas);
  color: var(--fg-primary);
  font-family: var(--font-sans);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

code,
pre,
.font-mono-tabular {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.bg-console-grid {
  background-color: var(--bg-canvas);
  background-image: radial-gradient(var(--border-subtle) 1px, transparent 1px);
  background-size: 20px 20px;
}

.conjecture-prose {
  font-size: 0.875rem;
  line-height: 1.65;
  color: var(--fg-primary);
}
.conjecture-prose p {
  margin: 0 0 0.85rem;
}
.conjecture-prose pre {
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 0.75rem 0.9rem;
  overflow-x: auto;
  font-size: 0.8125rem;
}
.conjecture-prose .katex-display {
  overflow-x: auto;
  overflow-y: hidden;
  padding: 0.5rem 0;
}
```

Update `index.html` to initialize `data-theme` synchronously before paint:
```html
<!doctype html>
<html lang="en" data-theme="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>TLMC AutoResolver Dashboard</title>
    <script>
      (function () {
        try {
          var m = window.localStorage.getItem("tlmc.theme");
          var light = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
          var resolved = m === "light" ? "light" : m === "system" ? (light ? "light" : "dark") : "dark";
          document.documentElement.setAttribute("data-theme", resolved);
        } catch (_e) {
          document.documentElement.setAttribute("data-theme", "dark");
        }
      })();
    </script>
    <script src="/config.js"></script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Update `src/main.tsx` to load self-hosted fonts, KaTeX CSS, and `tokens.css` (keeping `./styles.css` imported right before `./styles/tokens.css` until legacy pages are replaced in Task 10):
```tsx
import "@fontsource-variable/geist";
import "@fontsource-variable/jetbrains-mono";
import "katex/dist/katex.min.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./styles/tokens.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

- [ ] **Step 5: Run tests and production build, then commit**

Run:
```bash
npm test && npm run build
```
Expected: PASS (all existing tests + `tokens.test.ts` green; Vite bundles `.woff2` fonts into `dist/assets/`).

Commit:
```bash
git add package.json package-lock.json vite.config.ts index.html src/main.tsx src/types.ts src/test/setup.ts src/styles/tokens.css src/styles/tokens.test.ts
git commit -m "feat(design-system): add Tailwind v4, self-hosted fonts/KaTeX, theme tokens, and expanded API types"
```

---

### Task 2: Three-State Theme Engine (`ThemeContext`) and Type-Safe Bilingual `i18n` (`I18nContext`)

**Files:**
- Create: `src/app/ThemeContext.tsx`
- Create: `src/i18n/messages/en.ts`
- Create: `src/i18n/messages/zh.ts`
- Create: `src/i18n/I18nContext.tsx`
- Test: `src/app/ThemeAndI18n.test.tsx`

**Interfaces:**
- Consumes: `ThemeMode`, `ResolvedTheme`, `resolveInitialTheme` from `src/types.ts`.
- Produces:
  - `THEME_STORAGE_KEY = "tlmc.theme"`, `ThemeProvider({ children })`, `useTheme(): { mode: ThemeMode; resolvedTheme: ResolvedTheme; setTheme: (next: ThemeMode) => void }`.
  - `LOCALE_STORAGE_KEY = "tlmc.locale"`, `Locale = "en" | "zh"`, `MessageKey`, `I18nProvider({ children, initialLocale?: Locale })`, `useI18n(): { locale: Locale; setLocale: (next: Locale) => void; t: (key: MessageKey, vars?: Record<string, string | number>) => string; formatEnum: (raw: string | null | undefined) => { label: string; raw: string; isTranslated: boolean } }`.

- [ ] **Step 1: Write the failing unit tests for Theme and Bilingual i18n**

Create `src/app/ThemeAndI18n.test.tsx`:
```tsx
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from "../i18n/I18nContext";
import { THEME_STORAGE_KEY, ThemeProvider, useTheme } from "./ThemeContext";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

function Probe() {
  const { mode, resolvedTheme, setTheme } = useTheme();
  const { locale, setLocale, t, formatEnum } = useI18n();
  const badge = formatEnum("READY_TO_SUBMIT");
  return (
    <div>
      <span data-testid="theme">{`${mode}:${resolvedTheme}`}</span>
      <span data-testid="nav-problems">{t("nav.problems")}</span>
      <span data-testid="enum-label">{`${badge.label}|${badge.raw}`}</span>
      <button type="button" onClick={() => setTheme("light")}>
        to-light
      </button>
      <button type="button" onClick={() => setLocale(locale === "en" ? "zh" : "en")}>
        toggle-lang
      </button>
    </div>
  );
}

describe("ThemeProvider and I18nProvider", () => {
  it("defaults to dark theme and English locale, and persists changes to localStorage", () => {
    render(
      <ThemeProvider>
        <I18nProvider>
          <Probe />
        </I18nProvider>
      </ThemeProvider>
    );

    expect(screen.getByTestId("theme")).toHaveTextContent("dark:dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(screen.getByTestId("nav-problems")).toHaveTextContent("Problems");
    expect(screen.getByTestId("enum-label")).toHaveTextContent("READY_TO_SUBMIT|READY_TO_SUBMIT");

    fireEvent.click(screen.getByText("to-light"));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    fireEvent.click(screen.getByText("toggle-lang"));
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("zh");
    expect(screen.getByTestId("nav-problems")).toHaveTextContent("题目与分诊");
    expect(screen.getByTestId("enum-label")).toHaveTextContent("待审批|READY_TO_SUBMIT");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/ThemeAndI18n.test.tsx`
Expected: FAIL (missing modules `ThemeContext` and `I18nContext`).

- [ ] **Step 3: Implement `ThemeContext.tsx` and `src/i18n/*`**

Create `src/app/ThemeContext.tsx`:
```tsx
import { ReactNode, createContext, useContext, useEffect, useMemo, useState } from "react";
import { ResolvedTheme, ThemeMode, resolveInitialTheme } from "../types";

export const THEME_STORAGE_KEY = "tlmc.theme";

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: "dark",
  resolvedTheme: "dark",
  setTheme: () => {},
});

function readStoredMode(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "dark" || raw === "light" || raw === "system") return raw;
  } catch {
    // ignore storage errors
  }
  return "dark";
}

function prefersLightScheme(): boolean {
  return Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(readStoredMode);
  const [systemLight, setSystemLight] = useState<boolean>(prefersLightScheme);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mql = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = (e: MediaQueryListEvent) => setSystemLight(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const resolvedTheme = resolveInitialTheme(mode, systemLight);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme);
  }, [resolvedTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolvedTheme,
      setTheme: (next: ThemeMode) => {
        setMode(next);
        try {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          // ignore storage errors
        }
      },
    }),
    [mode, resolvedTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
```

Create `src/i18n/messages/en.ts` containing all canonical English strings across `AuthGate`, `AppShell`, `Overview`, `Problems`, `ProblemDetail`, `Tasks`, `TaskDetail`, `PullRequests`, `PrDetailSheet`, `Config`, `Rework`, confirmation dialogs, and status enums, and `src/i18n/messages/zh.ts` satisfying `Record<keyof typeof enMessages, string>` plus `ENUM_ZH_LABELS: Record<string, string>` (`READY_TO_SUBMIT: "待审批"`, `PROVING: "证明中"`, `CHECKING: "检查中"`, `REVIEWING: "审阅中"`, `QUEUED: "排队中"`, `SUBMITTED: "已提交"`, `PAUSED_QUOTA: "配额暂停"`, `PAUSED_MANUAL: "手动暂停"`, `CRASHED: "已崩溃"`, `FAILED_BUDGET: "轮次耗尽"`, `FAILED_CRASH: "崩溃失败"`, `ABORTED: "已中止"`, `UNPROVABLE: "不可证"`, `available: "待领取"`, `in_progress: "进行中"`, `ready_to_submit: "待审批"`, `submitted: "已提 PR"`, `merged: "已合并"`, `pr_closed: "PR 已关闭"`, `resubmit_exhausted: "重做耗尽"`, `unprovable: "不可证"`, `solved_upstream: "上游已解"`, `open: "开启"`, `closed: "已关闭"`, `superseded: "已取代"`, `exhausted: "已耗尽"`, `reworking: "重做中"`, `pending: "待处理"`, `reason_unknown: "原因未知"`, `active: "活跃"`, `cooldown: "冷却中"`, `needs_reauth: "需重认证"`).

Create `src/i18n/I18nContext.tsx`:
```tsx
import { ReactNode, createContext, useCallback, useContext, useMemo, useState } from "react";
import { MessageKey, enMessages } from "./messages/en";
import { ENUM_ZH_LABELS, zhMessages } from "./messages/zh";

export type Locale = "en" | "zh";
export const LOCALE_STORAGE_KEY = "tlmc.locale";

export interface FormattedEnum {
  label: string;
  raw: string;
  isTranslated: boolean;
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  formatEnum: (raw: string | null | undefined) => FormattedEnum;
}

function readStoredLocale(fallback?: Locale): Locale {
  if (fallback) return fallback;
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw === "en" || raw === "zh") return raw;
  } catch {
    // ignore storage errors
  }
  return "en";
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  setLocale: () => {},
  t: (key, vars) => interpolate(enMessages[key], vars),
  formatEnum: (raw) => ({ label: raw || "-", raw: raw || "-", isTranslated: false }),
});

export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => readStoredLocale(initialLocale));

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
    } catch {
      // ignore storage errors
    }
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      const dict = locale === "zh" ? zhMessages : enMessages;
      return interpolate(dict[key] ?? enMessages[key], vars);
    },
    [locale]
  );

  const formatEnum = useCallback(
    (raw: string | null | undefined): FormattedEnum => {
      const clean = raw || "-";
      if (locale === "zh" && clean in ENUM_ZH_LABELS) {
        return { label: ENUM_ZH_LABELS[clean], raw: clean, isTranslated: true };
      }
      return { label: clean, raw: clean, isTranslated: false };
    },
    [locale]
  );

  const value = useMemo(() => ({ locale, setLocale, t, formatEnum }), [locale, setLocale, t, formatEnum]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/app/ThemeAndI18n.test.tsx && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/ThemeContext.tsx src/i18n/messages/en.ts src/i18n/messages/zh.ts src/i18n/I18nContext.tsx src/app/ThemeAndI18n.test.tsx
git commit -m "feat(i18n,theme): add three-state theme provider and type-safe EN/ZH localization"
```

---

### Task 3: SWR Silent-Polling Resource Hook (`useResource`) and Two-Way Hash Query Router (`router.ts`)

**Files:**
- Create: `src/api/useResource.ts`
- Create: `src/app/router.ts`
- Test: `src/api/useResource.test.tsx`
- Test: `src/app/router.test.tsx`

**Interfaces:**
- Consumes: `api`, `ApiError` from `src/api/client.ts`.
- Produces:
  - `useResource<T>(path: string | null, options?: { pollMs?: number; enabled?: boolean }): UseResourceResult<T>` where `UseResourceResult<T>` has `{ data: T | null; error: ApiError | null; initialLoading: boolean; isRefreshing: boolean; isStaleError: boolean; lastUpdatedAt: number | null; reload: () => void }`.
  - `useGlobalAutoPoll(): [boolean, (enabled: boolean) => void]`, `resetResourceCacheForTests(): void`.
  - `parseHashLocation(hash: string): { pathname: string; searchParams: URLSearchParams }`, `buildHashUrl(pathname: string, params?: Record<string, string | number | null | undefined>): string`, `useHashRoute()`, `useDebouncedValue<T>(value: T, delayMs: number): T`.

- [ ] **Step 1: Write the failing unit tests for `useResource` and `router`**

Create `src/api/useResource.test.tsx`:
```tsx
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setToken } from "../auth/token";
import { resetResourceCacheForTests, useResource } from "./useResource";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("useResource SWR & 503/504 stale retention", () => {
  it("shows initialLoading only before first snapshot, then revalidates silently and retains stale data on 504", async () => {
    setToken("tok-1");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ count: 10 }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "timeout", detail: "control channel timeout" }), { status: 504 })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ count: 11 }), { status: 200 }));

    const { result } = renderHook(() => useResource<{ count: number }>("status"));
    expect(result.current.initialLoading).toBe(true);

    await waitFor(() => expect(result.current.data).toEqual({ count: 10 }));
    expect(result.current.initialLoading).toBe(false);
    expect(result.current.isStaleError).toBe(false);
    expect(result.current.lastUpdatedAt).not.toBeNull();

    // Reload hits 504 -> must retain { count: 10 } and flag isStaleError = true!
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.isStaleError).toBe(true));
    expect(result.current.data).toEqual({ count: 10 });
    expect(result.current.error?.status).toBe(504);

    // Next reload recovers -> clears error and updates data to { count: 11 }
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toEqual({ count: 11 }));
    expect(result.current.isStaleError).toBe(false);
    expect(result.current.error).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });
});
```

Create `src/app/router.test.tsx`:
```tsx
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildHashUrl, parseHashLocation, useDebouncedValue, useHashRoute } from "./router";

afterEach(() => {
  window.location.hash = "";
  vi.useRealTimers();
});

describe("Hash query router & debounce hook", () => {
  it("parses and builds hash routes with query parameters cleanly", () => {
    const parsed = parseHashLocation("#/problems?local_status=submitted&offset=50");
    expect(parsed.pathname).toBe("/problems");
    expect(parsed.searchParams.get("local_status")).toBe("submitted");
    expect(parsed.searchParams.get("offset")).toBe("50");

    expect(buildHashUrl("/problems", { local_status: "merged", q: "", offset: 0 })).toBe(
      "#/problems?local_status=merged"
    );
  });

  it("synchronizes query param updates to window.location.hash", () => {
    window.location.hash = "#/prs?state=open";
    const { result } = renderHook(() => useHashRoute());
    expect(result.current.pathname).toBe("/prs");
    expect(result.current.searchParams.get("state")).toBe("open");

    act(() => {
      result.current.setQueryParams({ inspect: 128 });
    });
    expect(window.location.hash).toBe("#/prs?state=open&inspect=128");
  });

  it("debounces search string updates by delayMs", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ val }) => useDebouncedValue(val, 300), {
      initialProps: { val: "" },
    });
    rerender({ val: "abelian" });
    expect(result.current).toBe("");
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current).toBe("abelian");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/api/useResource.test.tsx src/app/router.test.tsx`
Expected: FAIL (missing modules).

- [ ] **Step 3: Implement `src/api/useResource.ts` and `src/app/router.ts`**

Create `src/api/useResource.ts`:
```ts
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ApiError, api } from "./client";

export interface UseResourceOptions {
  pollMs?: number;
  enabled?: boolean;
  fetcher?: () => Promise<unknown>;
}

export interface UseResourceResult<T> {
  data: T | null;
  error: ApiError | null;
  initialLoading: boolean;
  isRefreshing: boolean;
  isStaleError: boolean;
  lastUpdatedAt: number | null;
  reload: () => void;
}

const inflight = new Map<string, Promise<unknown>>();
let globalAutoPoll = true;
const autoPollListeners = new Set<() => void>();

export function setGlobalAutoPoll(enabled: boolean): void {
  globalAutoPoll = enabled;
  for (const fn of autoPollListeners) fn();
}

export function useGlobalAutoPoll(): [boolean, (enabled: boolean) => void] {
  const val = useSyncExternalStore(
    (cb) => {
      autoPollListeners.add(cb);
      return () => autoPollListeners.delete(cb);
    },
    () => globalAutoPoll
  );
  return [val, setGlobalAutoPoll];
}

export function resetResourceCacheForTests(): void {
  inflight.clear();
  globalAutoPoll = true;
}

export function useResource<T>(path: string | null, options: UseResourceOptions = {}): UseResourceResult<T> {
  const { pollMs, enabled = true, fetcher } = options;
  const [autoPoll] = useGlobalAutoPoll();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(path && enabled));
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [nonce, setNonce] = useState(0);
  const prevPathRef = useRef<string | null>(path);

  if (prevPathRef.current !== path) {
    prevPathRef.current = path;
  }

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!path || !enabled) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);

    const key = `${path}::${nonce}`;
    let req = inflight.get(key) as Promise<T> | undefined;
    if (!req) {
      req = (fetcher ? (fetcher() as Promise<T>) : api<T>("GET", path)).finally(() => {
        inflight.delete(key);
      });
      inflight.set(key, req);
    }

    req
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
        setLastUpdatedAt(Date.now());
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err instanceof ApiError ? err : new ApiError(0, "network_error", String(err));
        if (apiErr.status === 401) {
          setData(null);
        }
        setError(apiErr);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [path, enabled, nonce, fetcher]);

  useEffect(() => {
    if (!pollMs || pollMs <= 0 || !enabled || !path || !autoPoll) return;
    const id = window.setInterval(() => {
      if (!document.hidden) reload();
    }, pollMs);
    return () => window.clearInterval(id);
  }, [pollMs, enabled, path, autoPoll, reload]);

  return {
    data,
    error,
    initialLoading: loading && data === null,
    isRefreshing: loading && data !== null,
    isStaleError: data !== null && error !== null && error.status !== 401,
    lastUpdatedAt,
    reload,
  };
}
```

Create `src/app/router.ts`:
```ts
import { useCallback, useEffect, useMemo, useState } from "react";

export interface ParsedHashRoute {
  pathname: string;
  searchParams: URLSearchParams;
}

export function parseHashLocation(rawHash: string): ParsedHashRoute {
  const h = rawHash && rawHash.startsWith("#/") ? rawHash.slice(1) : "/";
  const qIdx = h.indexOf("?");
  if (qIdx === -1) {
    return { pathname: h || "/", searchParams: new URLSearchParams() };
  }
  return {
    pathname: h.slice(0, qIdx) || "/",
    searchParams: new URLSearchParams(h.slice(qIdx + 1)),
  };
}

export function buildHashUrl(
  pathname: string,
  params?: Record<string, string | number | null | undefined>
): string {
  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const sp = new URLSearchParams();
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === "" || (k === "offset" && Number(v) === 0)) {
        continue;
      }
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `#${cleanPath}?${qs}` : `#${cleanPath}`;
}

export function useHashRoute() {
  const [hash, setHash] = useState<string>(() => window.location.hash || "#/");

  useEffect(() => {
    const onHash = () => setHash(window.location.hash || "#/");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const parsed = useMemo(() => parseHashLocation(hash), [hash]);

  const setQueryParams = useCallback(
    (patch: Record<string, string | number | null | undefined>, replace = false) => {
      const current = parseHashLocation(window.location.hash || "#/");
      const merged: Record<string, string | number | null | undefined> = {};
      current.searchParams.forEach((val, key) => {
        merged[key] = val;
      });
      Object.assign(merged, patch);
      const nextHash = buildHashUrl(current.pathname, merged);
      if (replace) {
        window.history.replaceState(null, "", nextHash);
        setHash(nextHash);
      } else {
        window.location.hash = nextHash;
        setHash(nextHash);
      }
    },
    []
  );

  const navigate = useCallback((hashUrl: string) => {
    const target = hashUrl.startsWith("#") ? hashUrl : `#${hashUrl}`;
    window.location.hash = target;
    setHash(target);
  }, []);

  return {
    hash,
    pathname: parsed.pathname,
    searchParams: parsed.searchParams,
    setQueryParams,
    navigate,
  };
}

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/api/useResource.test.tsx src/app/router.test.tsx && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/api/useResource.ts src/api/useResource.test.tsx src/app/router.ts src/app/router.test.tsx
git commit -m "feat(core): add SWR silent-polling useResource hook and hash query router"
```

---

### Task 4: Design System UI Primitives and Domain Components (`StatusBadge`, `MarkdownMath`, `ResponsiveTable`)

**Files:**
- Create: `src/components/ui/Button.tsx`
- Create: `src/components/ui/Card.tsx`
- Create: `src/components/ui/Skeleton.tsx`
- Create: `src/components/ui/CopyButton.tsx`
- Create: `src/components/ui/ConfirmDialog.tsx`
- Create: `src/components/ui/ToastProvider.tsx`
- Create: `src/components/ui/Sheet.tsx`
- Create: `src/components/ui/Tabs.tsx`
- Create: `src/components/ui/Switch.tsx`
- Create: `src/components/domain/StatusBadge.tsx`
- Create: `src/components/domain/MarkdownMath.tsx`
- Create: `src/components/domain/ResponsiveTable.tsx`
- Modify: `src/components/StatusBadge.tsx`
- Modify: `src/components/Pager.tsx`
- Test: `src/components/domain/DomainComponents.test.tsx`

**Interfaces:**
- Consumes: `useI18n` from `src/i18n/I18nContext.tsx`, semantic CSS variables from `src/styles/tokens.css`.
- Produces:
  - `Button({ variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md"; ... })`
  - `Card`, `CardHeader`, `Skeleton`, `CopyButton({ value: string; label?: string })`
  - `ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, cancelLabel, destructive, busy, children, onConfirm })`
  - `ToastProvider({ children })`, `useToast(): { pushToast: (t: { title: string; description?: string; tone?: "ok" | "warn" | "err" | "info" }) => void }`
  - `Sheet({ open, onOpenChange, title, subtitle, children })` (Radix `Dialog` right `560px` drawer on desktop, `90vh` bottom sheet on `< 768px`)
  - `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` (Radix `Tabs`)
  - `Switch({ checked, onCheckedChange, disabled, "aria-label": ariaLabel })` (Radix `Switch`)
  - `StatusBadge({ value, showRawInZh?: boolean })`
  - `MarkdownMath({ content })` (`react-markdown` + `remark-math` + `rehype-katex`, XSS-safe)
  - `ResponsiveTable<T>({ rows, rowKey, columns, renderMobileCard, emptyMessage, rowClassName })`

- [ ] **Step 1: Write the failing domain component tests**

Create `src/components/domain/DomainComponents.test.tsx`:
```tsx
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { I18nProvider } from "../../i18n/I18nContext";
import { MarkdownMath } from "./MarkdownMath";
import { ResponsiveTable } from "./ResponsiveTable";
import { StatusBadge } from "./StatusBadge";

afterEach(() => cleanup());

describe("Domain primitives", () => {
  it("renders KaTeX equations while escaping raw HTML script/img tags", () => {
    const md = "Let $n \\ge 3$ and $$\\sum_{d \\mid n} \\varphi(d) = n$$ <script>window.__xss=1</script>";
    const { container } = render(<MarkdownMath content={md} />);
    expect(container.querySelector(".katex")).not.toBeNull();
    expect(container.querySelector("script")).toBeNull();
  });

  it("renders bilingual StatusBadge pairing localized label with canonical enum tooltip", () => {
    render(
      <I18nProvider initialLocale="zh">
        <StatusBadge value="READY_TO_SUBMIT" showRawInZh />
      </I18nProvider>
    );
    const badge = screen.getByTitle("READY_TO_SUBMIT");
    expect(badge).toHaveTextContent("待审批");
    expect(badge).toHaveTextContent("READY_TO_SUBMIT");
  });

  it("renders both desktop table markup and mobile card container in ResponsiveTable", () => {
    render(
      <ResponsiveTable
        rows={[{ id: "00000000001", score: 0.9 }]}
        rowKey={(r) => r.id}
        emptyMessage="Empty"
        columns={[
          { key: "id", header: "ID", render: (r) => r.id },
          { key: "score", header: "Score", render: (r) => r.score.toFixed(2) },
        ]}
        renderMobileCard={(r) => <div data-testid="mobile-card">{`Card ${r.id}`}</div>}
      />
    );
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByTestId("mobile-card")).toHaveTextContent("Card 00000000001");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/domain/DomainComponents.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `src/components/ui/*` and `src/components/domain/*`**

Implement key domain modules:
- `src/components/domain/StatusBadge.tsx`: classifies values into `ready` (`READY_TO_SUBMIT`, `ready_to_submit`), `ok` (`ok`, `none`, `merged`, `SUBMITTED`, `done`, `available`, `active`, `proven`), `info` (`PROVING`, `CHECKING`, `REVIEWING`, `QUEUED`, `in_progress`, `open`, `submitted`), `warn` (`drain`, `pending`, `reworking`, `PAUSED_QUOTA`, `PAUSED_MANUAL`, `cooldown`, `disproven`), `err` (`stop`, `closed`, `pr_closed`, `resubmit_exhausted`, `exhausted`, `failed`, `reason_unknown`, `CRASHED`, `FAILED_CRASH`, `FAILED_BUDGET`, `ABORTED`, `needs_reauth`), and `muted` (`UNPROVABLE`, `unprovable`, `solved_upstream`, `superseded`, `-`), rendering a `12px` monospace pill with `title={raw}` and optional `待审批 · READY_TO_SUBMIT` dual text when `locale === "zh" && showRawInZh`. Re-export from `src/components/StatusBadge.tsx`.
- `src/components/domain/MarkdownMath.tsx`:
```tsx
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";

export function MarkdownMath({ content, className = "" }: { content: string; className?: string }) {
  return (
    <div className={`conjecture-prose ${className}`.trim()}>
      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
```
- `src/components/domain/ResponsiveTable.tsx`: renders `hidden md:block overflow-x-auto` precision `<table>` (`11px` uppercase column headers, `13px` rows, `1px` `var(--border-subtle)` dividers) alongside `md:hidden flex flex-col gap-2.5` rendering `renderMobileCard(row)` so mobile viewports (`< 768px`) degrade cleanly to cards via pure CSS media queries without JS resize flicker.
- `src/components/ui/{Button,Card,Skeleton,CopyButton,ConfirmDialog,ToastProvider,Sheet,Tabs,Switch}.tsx` & updated `src/components/Pager.tsx`: build cleanly on `@radix-ui/*` and `lucide-react` using the `13px` explicit control typography and `1px` hairline tokens from `tokens.css`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/domain/DomainComponents.test.tsx && npm test && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/
git commit -m "feat(ui): add Radix primitives, KaTeX MarkdownMath, bilingual StatusBadge, and ResponsiveTable"
```

---

### Task 5: Redesigned `AuthGate` Security Terminal, Global `TelemetryContext`, and Collapsible `AppShell`

**Files:**
- Modify: `src/auth/AuthGate.tsx`
- Modify: `src/auth/AuthGate.test.tsx`
- Create: `src/app/TelemetryContext.tsx`
- Create: `src/app/AppShell.tsx`
- Modify: `src/App.tsx`
- Modify: `src/App.test.tsx`

**Interfaces:**
- Consumes: `ThemeProvider`/`useTheme`, `I18nProvider`/`useI18n`, `ToastProvider`/`useToast`, `ConfirmDialog`, `useResource`, `useHashRoute`, `fetchHealthz`, `api`, `logout`.
- Produces:
  - Redesigned `AuthGate`: architectural dot-grid background, top-right `EN | 中文` and Theme controls, `420px` terminal card, password input (`aria-label="Access key"`) with `Show / Hide` reveal button, `"Unlock"` primary CTA, `401`/`429`/`503` alert callouts, and unauthenticated `/healthz` reachability indicator in the card footer.
  - `TelemetryProvider` & `useTelemetry()`: single deduplicated silent poll of `GET /api/v1/status` (`10_000ms`) and `GET /healthz` (`30_000ms`), `autoPoll` toggle, `requestPauseChange(level)` (`none`/`drain` immediate POST + toast; `stop` opens destructive `ConfirmDialog` first), and `isDegraded` (`status.isStaleError || health.isStaleError`) amber reconnect strip.
  - `AppShell`: desktop collapsible grouped sidebar (`224px` / `60px` rail, `localStorage` `tlmc.sidebar`, `<nav aria-label="Primary">` with `MONITOR` group `Overview`, `Problems`, `Tasks`, `Pull Requests` and `CONTROL` group `Rework`, `Config`; footer `EN | 中文`, Theme, `Log out`), mobile `<768px` slide-out navigation drawer, and sticky `52px` Global Telemetry Bar (`DRY RUN` / `LIVE SUBMIT` pill, `Pause` switcher, `PG · Redis` probe dot, `"Updated Xs ago"`, `Refresh`).

- [ ] **Step 1: Extend `AuthGate.test.tsx` and `App.test.tsx` with new shell & guard assertions**

Add tests verifying:
1. In `src/auth/AuthGate.test.tsx`: clicking the password visibility toggle switches `#access-key-input` between `type="password"` and `type="text"`, and all 3 original tests continue passing unchanged.
2. In `src/App.test.tsx`:
   - Keeps both original tests (`renders access-key gate on first visit` and `renders navigation and overview once session is verified`).
   - Adds test: `Global Telemetry Bar displays DRY RUN badge, switches pause=drain directly, and guards pause=stop behind a confirmation dialog` (clicking `stop` opens dialog -> confirming sends `POST /api/v1/pause` with `{"level":"stop"}`).
   - Adds test: `retains rendered status snapshot and shows amber degraded banner when a subsequent status poll returns 504`.

- [ ] **Step 2: Run tests to verify new assertions fail**

Run: `npx vitest run src/auth/AuthGate.test.tsx src/App.test.tsx`
Expected: FAIL on new password toggle, global pause stop confirmation, and 504 degraded banner assertions.

- [ ] **Step 3: Implement `AuthGate.tsx`, `TelemetryContext.tsx`, `AppShell.tsx`, and `App.tsx`**

Key implementation details:
- In `AuthGate.tsx`:
  - Probe `fetchHealthz()` once in `locked` state (silently catching errors so unit tests mocking only `/api/auth/login` never fail if `/healthz` returns non-JSON or is unmocked; guard with `if (typeof resp?.ok === "boolean")`).
  - Keep `<label htmlFor="access-key-input">`, `<input id="access-key-input" aria-label="Access key" type={showKey ? "text" : "password"}>`, inline `<button type="button" onClick={() => setShowKey(v => !v)}>{showKey ? t("auth.hide") : t("auth.show")}</button>`, and submit button `{submitting ? t("auth.unlocking") : t("auth.unlock")}` (which renders `"Unlock"` in default `"en"`).
- In `TelemetryContext.tsx`:
  - Use `useResource<StatusPayload>("status", { pollMs: 10_000 })` and `useResource<HealthPayload>("__healthz__", { pollMs: 30_000, fetcher: async () => { const r = await fetchHealthz(); if (!r.ok) throw new ApiError(r.status, "healthz_failed"); return r.json(); } })`.
  - When `requestPauseChange("stop")` is invoked, open `ConfirmDialog` (`"Confirm Emergency Stop"` / `"确认紧急停止 (Pause: stop)"`); only dispatch `await api("POST", "pause", { level: "stop" })` upon confirm.
- In `App.tsx`:
  - Wrap root tree in `<ThemeProvider><I18nProvider><ToastProvider><AuthGate><TelemetryProvider><DashboardRouter /></TelemetryProvider></AuthGate></ToastProvider></I18nProvider></ThemeProvider>`.
  - Route on `useHashRoute().pathname` (`/`, `/problems`, `/problems/:11d`, `/tasks`, `/tasks/:uuid`, `/prs`, `/rework`, `/config`) so hash query strings (`#/problems?local_status=submitted`) match `/problems` cleanly!

- [ ] **Step 4: Run tests and build to verify everything passes**

Run: `npm test && npm run build`
Expected: PASS (all existing + new shell/auth tests green).

- [ ] **Step 5: Commit**

```bash
git add src/auth/AuthGate.tsx src/auth/AuthGate.test.tsx src/app/TelemetryContext.tsx src/app/AppShell.tsx src/App.tsx src/App.test.tsx
git commit -m "feat(shell): redesign AuthGate terminal, collapsible AppShell, and guarded Global Telemetry Bar"
```

---

### Task 6: Three-Tier `Overview` Command Center and Adaptive Multi-Account `QuotaPanel`

**Files:**
- Create: `src/features/overview/LifecycleFunnelBar.tsx`
- Create: `src/features/overview/ActiveTasksTable.tsx`
- Create: `src/features/overview/QuotaPanel.tsx`
- Create: `src/features/overview/OverviewPage.tsx`
- Modify: `src/pages/Overview.tsx`
- Test: `src/features/overview/OverviewPage.test.tsx`

**Interfaces:**
- Consumes: `useTelemetry()` (`status`), `useResource<QuotaPayload>("quota", { pollMs: 30_000 })`, `buildHashUrl`, `ResponsiveTable`, `StatusBadge`, `CopyButton`, `Card`, `Skeleton`, `useI18n`.
- Produces:
  - `LifecycleFunnelBar({ problems, onSelectStatus })`: proportional segmented bar across `available`, `in_progress`, `ready_to_submit`, `submitted`, `merged`, `pr_closed`, `resubmit_exhausted`, `unprovable`, `solved_upstream`; clicking any segment navigates to `buildHashUrl("/problems", { local_status })`.
  - `ActiveTasksTable({ running })`: sorts `READY_TO_SUBMIT` first (emerald tint + `Review & Approve →` CTA to `#/tasks/:id`), then `!alive || pause_reason` anomalies, then active workers; renders copyable short UUID, problem link, `StatusBadge`, `Round`, pulse `Alive` indicator, `Pause Reason`, and mobile summary cards.
  - `QuotaPanel({ quota, initialLoading })`:
    - `mode === "single_account"`: role cards (`triage`, `prover`, `reviewer`) with provider, health status, `weekly_min`/`five_hour_min` markers, and horizontal progress bars + relative `reset_at` countdowns for every entry in `readings[]`.
    - `mode === "managed"`: `Healthy Slots` strip (`triage`, `prover`, `reviewer`, `sync`, `submit`) + `Managed Account Matrix` rendering every item in `quota.accounts[]` (`name`, `provider`, `status`, `roles[]`, `active_leases / max_concurrent`, `day_tokens / daily_token_limit`, `week_tokens / weekly_token_limit`, and window `readings[]`).
  - `OverviewPage` (re-exported from `src/pages/Overview.tsx`).

- [ ] **Step 1: Write the failing unit tests for `OverviewPage`**

Create `src/features/overview/OverviewPage.test.tsx`:
```tsx
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TelemetryProvider } from "../../app/TelemetryContext";
import { resetResourceCacheForTests } from "../../api/useResource";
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

describe("OverviewPage command center", () => {
  it("pins READY_TO_SUBMIT tasks first, navigates to filtered problems from funnel segments, and renders managed account pool quotas", async () => {
    setToken("t1");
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
            tasks: { PROVING: 1, READY_TO_SUBMIT: 1 },
            running: [
              { id: "11111111-0000-0000-0000-000000000001", problem_id: "00000000009", state: "PROVING", round: 2, pause_reason: null, alive: true },
              { id: "a7c4e912-0000-0000-0000-000000000002", problem_id: "00000000042", state: "READY_TO_SUBMIT", round: 4, pause_reason: null, alive: true },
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
                readings: [{ window: "5h", remaining: 0.78, reset_at: "2026-12-25T09:00:00Z" }],
              },
            ],
          }),
          { status: 200 }
        );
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

    await waitFor(() => expect(screen.getByText("zcode-prod-01")).toBeInTheDocument());
    expect(screen.getByText(/2 \/ 4/)).toBeInTheDocument();
    expect(screen.getByText(/78%/)).toBeInTheDocument();

    // READY_TO_SUBMIT task a7c4e912 must appear before PROVING task 11111111 in the desktop table
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("a7c4e912");
    expect(rows[2]).toHaveTextContent("11111111");

    // Clicking the "submitted" funnel segment routes to #/problems?local_status=submitted
    fireEvent.click(screen.getByRole("button", { name: /submitted \(10\)/i }));
    expect(window.location.hash).toBe("#/problems?local_status=submitted");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/overview/OverviewPage.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `LifecycleFunnelBar`, `ActiveTasksTable`, `QuotaPanel`, `OverviewPage`, and re-export from `src/pages/Overview.tsx`**

Implement all 4 files under `src/features/overview/` per spec §5.2:
- Each segment button in `LifecycleFunnelBar` has accessible label `${status} (${count})` and calls `window.location.hash = buildHashUrl("/problems", { local_status: status })`.
- `ActiveTasksTable` sorts rows deterministically without mutating `running`: priority `0` = `state === "READY_TO_SUBMIT"`, priority `1` = `!alive || Boolean(pause_reason)`, priority `2` = all other active states.
- `QuotaPanel` supports both `quota.mode === "single_account"` (rendering `quota.roles` + `readings[]` progress meters) and `quota.mode === "managed"` (rendering `quota.slots` + `quota.accounts[]` concurrency, token limit bars, and `readings[]`).
- Replace `src/pages/Overview.tsx` with `export { OverviewPage } from "../features/overview/OverviewPage";`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/features/overview/OverviewPage.test.tsx && npm test && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/overview/ src/pages/Overview.tsx
git commit -m "feat(overview): build 3-tier command center, lifecycle funnel, and multi-account quota matrix"
```

---

### Task 7: Shared Cross-Page `PrDetailSheet` Slide-over Drawer and `PullRequests` Feature

**Files:**
- Create: `src/components/domain/PrDetailSheet.tsx`
- Create: `src/features/prs/PullRequestsPage.tsx`
- Modify: `src/pages/PullRequests.tsx`
- Test: `src/features/prs/PullRequestsPage.test.tsx`

**Interfaces:**
- Consumes: `Sheet`, `ConfirmDialog`, `useToast`, `StatusBadge`, `CopyButton`, `MarkdownMath`, `ResponsiveTable`, `Pager`, `useResource`, `useHashRoute`, `api`.
- Produces:
  - `PrDetailSheet({ submissionId, onSelectSubmission, onClose, onMutated })`:
    - Fetches `GET /api/v1/prs/${submissionId}` when `submissionId !== null`.
    - Section 1: Header (`PR #${pr_number ?? id}`, `StatusBadge(pr_state)`, `Attempt #${attempt_no}`, links to `#/problems/${problem_id}` and `#/tasks/${task_id}`, external `View on GitHub ↗`) + copyable chips for `branch`, `commit_sha`, `submission_dir`.
    - Section 2: `Rejection Diagnosis` card (`rejection.status`, `kind`, `category`, `summary`, bulleted `action_items[]`, plus guarded `Unlock Rework` button when `rejection.status === "exhausted" && problem_id` calling `POST problems/${problem_id}/rework/unlock`).
    - Section 3: `Submission History` chain (`history[]` ordered by `attempt_no`), highlighting `h.id === submissionId` and calling `onSelectSubmission?.(h.id)` when clicking another attempt.
    - Section 4: `GitHub Reviews & Comments` (`pr_comments[]` rendered via `MarkdownMath`).
  - `PullRequestsPage` (re-exported from `src/pages/PullRequests.tsx`): URL-synced `?state=&offset=&inspect=` quick filter pills + `<select aria-label="PR state">`, responsive table/cards, and `PrDetailSheet` replacing the old bottom-appended detail panel.

- [ ] **Step 1: Write the failing unit tests for `PullRequestsPage` and `PrDetailSheet`**

Create `src/features/prs/PullRequestsPage.test.tsx`:
```tsx
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { PullRequestsPage } from "./PullRequestsPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("PullRequestsPage & PrDetailSheet", () => {
  it("syncs PR state filter to hash URL, opens slide-over drawer with attempt history & comments, and unlocks exhausted rework", async () => {
    setToken("t1");
    window.location.hash = "#/prs";
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/v1/problems/00000000019/rework/unlock") && init?.method === "POST") {
        return new Response(JSON.stringify({ problem_id: "00000000019", limit: 11 }), { status: 200 });
      }
      if (url.endsWith("/api/v1/prs/128")) {
        return new Response(
          JSON.stringify({
            id: 128,
            task_id: "4e21b809-0000-0000-0000-000000000001",
            problem_id: "00000000019",
            branch: "tlmc/00000000019-att10",
            submission_dir: "submissions/00000000019",
            commit_sha: "9f3c1d8a",
            pr_number: 128,
            pr_url: "https://github.com/example/repo/pull/128",
            pr_state: "closed",
            attempt_no: 10,
            rework_of_submission_id: 119,
            created_at: "2026-12-25T01:00:00Z",
            rejection: {
              id: 7,
              kind: "closed",
              category: "lean_error",
              summary: "Toolchain mismatch",
              action_items: ["Update Finset lemma"],
              status: "exhausted",
              detected_at: "2026-12-25T02:00:00Z",
            },
            history: [
              { id: 41, task_id: "t-1", pr_number: 41, pr_url: null, pr_state: "closed", attempt_no: 1, created_at: null },
              { id: 128, task_id: "t-10", pr_number: 128, pr_url: null, pr_state: "closed", attempt_no: 10, created_at: null },
            ],
            pr_comments: [{ author: "maintainer", state: "CHANGES_REQUESTED", body: "Please update Main.lean" }],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 128,
              task_id: "4e21b809-0000-0000-0000-000000000001",
              problem_id: "00000000019",
              branch: "tlmc/00000000019-att10",
              pr_number: 128,
              pr_url: "https://github.com/example/repo/pull/128",
              pr_state: "closed",
              attempt_no: 10,
              rework_of_submission_id: 119,
              comments_count: 1,
              created_at: "2026-12-25T01:00:00Z",
              rejection: {
                id: 7,
                kind: "closed",
                category: "lean_error",
                summary: "Toolchain mismatch",
                action_items: ["Update Finset lemma"],
                status: "exhausted",
                detected_at: null,
              },
            },
          ],
          total: 1,
          limit: 50,
          offset: 0,
        }),
        { status: 200 }
      );
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <PullRequestsPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getAllByText("#128").length).toBeGreaterThan(0));

    fireEvent.change(screen.getByLabelText("PR state"), { target: { value: "closed" } });
    expect(window.location.hash).toBe("#/prs?state=closed");

    fireEvent.click(screen.getAllByRole("button", { name: "Details" })[0]);
    expect(window.location.hash).toBe("#/prs?state=closed&inspect=128");

    await waitFor(() => expect(screen.getByText("Update Finset lemma")).toBeInTheDocument());
    expect(screen.getByText("9f3c1d8a")).toBeInTheDocument();
    expect(screen.getByText(/Please update Main\.lean/)).toBeInTheDocument();
    expect(screen.getByText(/#1 · PR #41/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Unlock Rework/i }));
    await waitFor(() =>
      expect(spy.mock.calls.some(([u]) => String(u).endsWith("/api/v1/problems/00000000019/rework/unlock"))).toBe(true)
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/prs/PullRequestsPage.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `PrDetailSheet.tsx`, `PullRequestsPage.tsx`, and re-export from `src/pages/PullRequests.tsx`**

Implement `src/components/domain/PrDetailSheet.tsx` and `src/features/prs/PullRequestsPage.tsx` per spec §5.7, and update `src/pages/PullRequests.tsx` to re-export `PullRequestsPage`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/features/prs/PullRequestsPage.test.tsx && npm test && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/domain/PrDetailSheet.tsx src/features/prs/ src/pages/PullRequests.tsx
git commit -m "feat(prs): add cross-page slide-over PrDetailSheet and URL-synced PullRequests view"
```

---

### Task 8: `Problems` List and Two-Column KaTeX `ProblemDetail` Feature

**Files:**
- Create: `src/features/problems/TriageDiagnosticsCard.tsx`
- Create: `src/features/problems/ProblemsPage.tsx`
- Create: `src/features/problems/ProblemDetailPage.tsx`
- Modify: `src/pages/Problems.tsx`
- Modify: `src/pages/ProblemDetail.tsx`
- Test: `src/features/problems/ProblemsFeature.test.tsx`

**Interfaces:**
- Consumes: `useResource`, `useHashRoute`, `useDebouncedValue`, `MarkdownMath`, `ResponsiveTable`, `PrDetailSheet`, `ConfirmDialog`, `useToast`, `StatusBadge`, `CopyButton`, `Tabs`, `Pager`, `api`.
- Produces:
  - `ProblemsPage` (re-exported from `src/pages/Problems.tsx`):
    - URL-synchronized `?local_status=&upstream_status=&min_triage=&q=&offset=`.
    - Preserves `<select aria-label="Local status">`, `<select aria-label="Upstream status">`, `<input aria-label="Min triage">`, `<input type="search" aria-label="Search problems">` (`300ms` debounced query param `q` while dropdowns update immediately!), plus quick filter pills (`All`, `available`, `in_progress`, `ready_to_submit`, `submitted`, `merged`, `resubmit_exhausted`, `unprovable`).
    - Surfaces `triage_notes?.likely_false` warning badge, `foreign_open_prs.length` external PR chip, `submissions / limit`, and relative `last_synced_at`.
  - `TriageDiagnosticsCard({ score, notes })`: renders `score` meter + structured fields (`est_difficulty`, `well_defined`, `likely_false`, `small_counterexample_hint`, `agent_run_id`) + collapsible `Raw JSON` disclosure.
  - `ProblemDetailPage({ id })` (re-exported from `src/pages/ProblemDetail.tsx`):
    - Desktop `lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]` two-column split:
      - Left 65%: `Conjecture Statement` card (`Rendered` KaTeX `MarkdownMath` vs `Markdown` source toggle + `Copy` + `statement_truncated` badge) + `Tabs` (`Tasks (N)` surfacing `data.tasks`, `Submissions (N)` with `Details` opening `PrDetailSheet`, `Rejections (N)` showing `action_items[]`).
      - Right 35% sticky rail: Status & attribution (`first_solver`, `unprovable_category`, `last_synced_at`), `TriageDiagnosticsCard`, amber `Foreign Open PRs` warning card when `foreign_open_prs.length > 0`, `Per-Problem Submission Limit` editor (`Save Limit`), `Unlock Rework` confirmation dialog (with optional custom new limit), and destructive `Reset Problem` `ConfirmDialog` (eliminating `window.confirm`).

- [ ] **Step 1: Write the failing unit tests for `ProblemsPage` and `ProblemDetailPage`**

Create `src/features/problems/ProblemsFeature.test.tsx`:
```tsx
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { ProblemDetailPage } from "./ProblemDetailPage";
import { ProblemsPage } from "./ProblemsPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("Problems & ProblemDetail feature", () => {
  it("syncs local_status filter to hash URL and renders external PR badge", async () => {
    setToken("t1");
    window.location.hash = "#/problems";
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: "00000000042",
              local_status: "ready_to_submit",
              upstream_status: "open",
              first_solver: null,
              triage_score: 0.88,
              triage_notes: { est_difficulty: "medium", likely_false: true },
              unprovable_category: null,
              rework_max_submissions: 5,
              submissions: 2,
              foreign_open_prs: [{ number: 184, url: "https://github.com/example/pull/184", author: "euler-lab" }],
              last_synced_at: "2026-12-25T04:00:00Z",
            },
          ],
          total: 1,
          limit: 50,
          offset: 0,
        }),
        { status: 200 }
      )
    );

    render(
      <I18nProvider>
        <ToastProvider>
          <ProblemsPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getAllByText("00000000042").length).toBeGreaterThan(0));
    expect(screen.getAllByText(/1 ext PR/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Local status"), { target: { value: "submitted" } });
    expect(window.location.hash).toBe("#/problems?local_status=submitted");
    await waitFor(() => expect(spy.mock.calls.some(([u]) => String(u).includes("local_status=submitted"))).toBe(true));
  });

  it("renders KaTeX statement, previously omitted Tasks tab, structured Triage card, Foreign Open PR alert, and Radix Reset dialog", async () => {
    setToken("t1");
    window.location.hash = "#/problems/00000000042";
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/reset") && init?.method === "POST") {
        return new Response(JSON.stringify({ id: "00000000042" }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          id: "00000000042",
          local_status: "ready_to_submit",
          upstream_status: "open",
          first_solver: null,
          triage_score: 0.88,
          triage_notes: {
            well_defined: true,
            likely_false: false,
            est_difficulty: "medium",
            small_counterexample_hint: "Checked up to 10^4",
          },
          unprovable_category: null,
          rework_max_submissions: 5,
          effective_rework_limit: 5,
          foreign_open_prs: [{ number: 184, url: "https://github.com/example/pull/184", author: "euler-lab" }],
          last_synced_at: "2026-12-25T04:00:00Z",
          statement_md: "Prove that $$\\sum_{d \\mid n} \\varphi(d) = n$$ for all $n \\ge 1$.",
          statement_truncated: false,
          tasks: [
            {
              id: "a7c4e912-0000-0000-0000-000000000001",
              state: "READY_TO_SUBMIT",
              outcome: null,
              round: 4,
              prover_model: "GLM-5.4",
              submit_approved: false,
              rework_of_submission_id: null,
              pause_reason: null,
              created_at: "2026-12-25T03:00:00Z",
              finished_at: null,
            },
          ],
          submissions: [],
          rejections: [],
        }),
        { status: 200 }
      );
    });

    const { container } = render(
      <I18nProvider>
        <ToastProvider>
          <ProblemDetailPage id="00000000042" />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(container.querySelector(".katex")).not.toBeNull());
    expect(screen.getByText("Checked up to 10^4")).toBeInTheDocument();
    expect(screen.getByText(/euler-lab/)).toBeInTheDocument();
    expect(screen.getAllByText("a7c4e912").length).toBeGreaterThan(0);

    // Guarded Reset Problem uses Radix AlertDialog instead of window.confirm
    fireEvent.click(screen.getByRole("button", { name: "Reset Problem" }));
    const confirmBtn = await screen.findByRole("button", { name: /Confirm Reset/i });
    fireEvent.click(confirmBtn);
    await waitFor(() =>
      expect(spy.mock.calls.some(([u, i]) => String(u).endsWith("/problems/00000000042/reset") && i?.method === "POST")).toBe(true)
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/problems/ProblemsFeature.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `TriageDiagnosticsCard`, `ProblemsPage`, `ProblemDetailPage`, and update `src/pages/{Problems,ProblemDetail}.tsx`**

Implement all 3 components under `src/features/problems/` per spec §5.3–§5.4, ensuring `Pages.test.tsx` (`ProblemsPage updates query string when filters change`) also stays 100% green!

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/features/problems/ProblemsFeature.test.tsx src/pages/Pages.test.tsx && npm test && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/problems/ src/pages/Problems.tsx src/pages/ProblemDetail.tsx
git commit -m "feat(problems): add URL-synced Problems table and 65/35 KaTeX ProblemDetail inspector"
```

---

### Task 9: `Tasks` List and `TaskDetail` Interactive Round Pipeline Inspector

**Files:**
- Create: `src/features/tasks/ChecksMatrix.tsx`
- Create: `src/features/tasks/ReviewVerdictPane.tsx`
- Create: `src/features/tasks/RoundPipelineInspector.tsx`
- Create: `src/features/tasks/TasksPage.tsx`
- Create: `src/features/tasks/TaskDetailPage.tsx`
- Modify: `src/pages/Tasks.tsx`
- Modify: `src/pages/TaskDetail.tsx`
- Test: `src/features/tasks/TasksFeature.test.tsx`

**Interfaces:**
- Consumes: `useResource`, `useHashRoute`, `useTelemetry`, `ResponsiveTable`, `PrDetailSheet`, `ConfirmDialog`, `useToast`, `StatusBadge`, `CopyButton`, `Pager`, `api`.
- Produces:
  - `ChecksMatrix({ checkResult })`: renders 6-row matrix (`forbidden_tokens`, `lake_build`, `axioms`, `latex`, `layout`, `scripts`) from `DeterministicCheckResult`, auto-expanding dark monospace terminal logs for any failed check (`ok === false`) and providing `Copy Log`.
  - `ReviewVerdictPane({ verdict, reviewerModel })`: renders 4 boolean gate pills (`Pass`, `Compiled`, `Semantic Match`, `Format OK`), formatted `summary`, and severity-sorted `ReviewIssueItem` cards (`BLOCKER` rose, `MAJOR` amber, `MINOR` info/muted) with monospace `location` and `fix_hint` (falling back cleanly to key-value JSON for non-standard shapes).
  - `RoundPipelineInspector({ rounds, selectedRoundN, onSelectRound })`: desktop `220px` vertical timeline rail / `<768px` horizontal pill strip + `[Structured | Raw JSON]` toggle; defaults to latest round and **preserves user-selected round across `15s` silent background polls**.
  - `TasksPage` (re-exported from `src/pages/Tasks.tsx`) & `TaskDetailPage({ id })` (re-exported from `src/pages/TaskDetail.tsx`): includes emerald `READY_TO_SUBMIT` approval banner with `ConfirmDialog` summarizing problem ID, round, and `dry_run` status before `POST submissions/:id/approve`, linked `submission` badge opening `PrDetailSheet(submission.id)`, collapsible `rework_context`, and structured `events[]` timeline.

- [ ] **Step 1: Write the failing unit tests for `TasksPage` and `TaskDetailPage`**

Create `src/features/tasks/TasksFeature.test.tsx`:
```tsx
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { TelemetryProvider } from "../../app/TelemetryContext";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { TaskDetailPage } from "./TaskDetailPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("TaskDetailPage round pipeline inspector", () => {
  it("defaults to latest round, parses 6 deterministic checks and graded AI review issues, switches rounds, and guards submission approval", async () => {
    setToken("t1");
    const taskId = "a7c4e912-8b14-419b-9c2b-821f5f3e4811";
    window.location.hash = `#/tasks/${taskId}`;
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith(`/submissions/${taskId}/approve`) && init?.method === "POST") {
        return new Response(JSON.stringify({ result: "queued" }), { status: 200 });
      }
      if (url.endsWith(`/api/v1/tasks/${taskId}`)) {
        return new Response(
          JSON.stringify({
            id: taskId,
            problem_id: "00000000042",
            state: "READY_TO_SUBMIT",
            resume_stage: null,
            resume_after: null,
            outcome: null,
            round: 2,
            prover_provider: "zcode",
            prover_model: "GLM-5.4",
            submit_approved: false,
            rework_of_submission_id: null,
            rework_context: null,
            pause_reason: null,
            crash_count: 0,
            alive: true,
            created_at: "2026-12-25T04:00:00Z",
            finished_at: null,
            submission: { id: 128, pr_number: 128, pr_url: null, pr_state: "open", attempt_no: 1, branch: "tlmc/42" },
            rounds: [
              {
                id: 1,
                n: 1,
                status: "CHECK_FAILED",
                reviewer_provider: null,
                reviewer_model: null,
                started_at: "2026-12-25T04:00:00Z",
                finished_at: "2026-12-25T04:05:00Z",
                check_result: {
                  ok: false,
                  items: [{ name: "forbidden_tokens", ok: false, detail: "Main.lean:14: sorry" }],
                },
                review_verdict: null,
              },
              {
                id: 2,
                n: 2,
                status: "ACCEPTED",
                reviewer_provider: "agy",
                reviewer_model: "gemini-4-carbon-high",
                started_at: "2026-12-25T04:06:00Z",
                finished_at: "2026-12-25T04:18:00Z",
                check_result: {
                  ok: true,
                  items: [
                    { name: "forbidden_tokens", ok: true, detail: "" },
                    { name: "lake_build", ok: true, detail: "" },
                    { name: "axioms", ok: true, detail: "axioms: ['Classical.choice', 'propext']" },
                    { name: "latex", ok: true, detail: "" },
                    { name: "layout", ok: true, detail: "" },
                    { name: "scripts", ok: true, detail: "no scripts/verify" },
                  ],
                },
                review_verdict: {
                  pass: true,
                  compiled: true,
                  semantic_match: true,
                  format_ok: true,
                  summary: "Complete formal proof matching conjecture.",
                  issues: [
                    {
                      severity: "minor",
                      location: "report.tex:L118",
                      description: "Clarify subgroup index notation",
                      fix_hint: "Add explicit definition in Lemma 3",
                    },
                  ],
                },
              },
            ],
            events: [{ id: 10, type: "ready_to_submit", payload: { round: 2 }, ts: "2026-12-25T04:18:02Z" }],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          effective_pause: "none",
          config_pause: "none",
          redis_pause: "none",
          dry_run: true,
          problems: {},
          tasks: {},
          running: [],
        }),
        { status: 200 }
      );
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <TelemetryProvider>
            <TaskDetailPage id={taskId} />
          </TelemetryProvider>
        </ToastProvider>
      </I18nProvider>
    );

    // Defaults to latest Round 2
    await waitFor(() => expect(screen.getByText("Complete formal proof matching conjecture.")).toBeInTheDocument());
    expect(screen.getByText("report.tex:L118")).toBeInTheDocument();
    expect(screen.getByText(/Classical\.choice/)).toBeInTheDocument();

    // Selecting Round 1 reveals auto-expanded failing build log
    fireEvent.click(screen.getByRole("button", { name: /Round 1/i }));
    expect(screen.getByText(/Main\.lean:14: sorry/)).toBeInTheDocument();

    // Approve Submission opens confirmation modal then POSTs
    fireEvent.click(screen.getByRole("button", { name: "Approve Submission" }));
    const confirmApprove = await screen.findByRole("button", { name: /Confirm Approval/i });
    fireEvent.click(confirmApprove);
    await waitFor(() =>
      expect(spy.mock.calls.some(([u, i]) => String(u).endsWith(`/submissions/${taskId}/approve`) && i?.method === "POST")).toBe(true)
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/tasks/TasksFeature.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ChecksMatrix`, `ReviewVerdictPane`, `RoundPipelineInspector`, `TasksPage`, `TaskDetailPage`, and update `src/pages/{Tasks,TaskDetail}.tsx`**

Implement all 5 modules under `src/features/tasks/` per spec §5.5–§5.6 and re-export from `src/pages/Tasks.tsx` and `src/pages/TaskDetail.tsx`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/features/tasks/TasksFeature.test.tsx && npm test && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/tasks/ src/pages/Tasks.tsx src/pages/TaskDetail.tsx
git commit -m "feat(tasks): add interactive round pipeline inspector, checks matrix, and AI verdict pane"
```

---

### Task 10: 5-Domain Grouped `Config`, Visual `RevisionDiffTable`, `Rework` Feature, Legacy Cleanup, and Production Verification

**Files:**
- Create: `src/features/config/UnsavedChangesBar.tsx`
- Create: `src/features/config/RevisionDiffTable.tsx`
- Create: `src/features/config/ConfigPage.tsx`
- Create: `src/features/rework/ReworkPage.tsx`
- Modify: `src/pages/Config.tsx`
- Modify: `src/pages/Rework.tsx`
- Modify: `src/pages/Pages.test.tsx`
- Modify: `src/main.tsx`
- Delete: `src/styles.css`
- Delete: `src/useApi.ts`
- Modify: `README.md`
- Test: `src/features/config/ConfigAndRework.test.tsx`

**Interfaces:**
- Consumes: `useResource`, `useHashRoute`, `PrDetailSheet`, `ResponsiveTable`, `Switch`, `Button`, `Card`, `StatusBadge`, `useToast`, `useI18n`, `api`.
- Produces:
  - `ConfigPage` (re-exported from `src/pages/Config.tsx`):
    - Groups the 15 editable fields into 5 semantic cards (`Concurrency & Pause`, `Triage`, `Models & Review Policy`, `Quota Thresholds`, `Submission & Polling`) preserving exact `aria-label` attributes (`"Max Parallel Workers"`, etc.) and top `"Save Changes"` button (sending `{ patch }` with only modified keys).
    - Highlights modified fields with amber accent + `was <orig>` chip + per-field reset button, and displays sticky bottom `UnsavedChangesBar` (`Discard` / `Save Changes`) whenever `Object.keys(editablePatch).length > 0`.
    - Separates `Protected Safety Settings` (`dry_run`, `isolation.enabled`) behind `"Edit Protected…"` unlock requiring `confirmChecked === true` and non-empty `reason` (`aria-label="Reason for protected change"`).
    - Renders structured `Editable / Protected Prefix Rules` chips and `RevisionDiffTable` turning `r.diff` (`{ key: [oldVal, newVal] }`) into rose-strikethrough `[oldVal]` `→` emerald `[newVal]` chips.
  - `ReworkPage` (re-exported from `src/pages/Rework.tsx`):
    - Renders `rework.data.rejections` status counter KPI pills, grouped 6-field policy form (`"Rejection detection"`, `"Resubmit strategy"`, etc. + `"Save Rework Settings"`), and `Tracked Rejections` responsive table/cards with both `"Details"` (opening `PrDetailSheet`) and `"Unlock"` (for `status === "exhausted"`).
  - Removes obsolete `src/styles.css` and `src/useApi.ts`, updates `src/main.tsx` and `README.md`, and verifies production assets & test suites.

- [ ] **Step 1: Write the failing unit tests for grouped `ConfigPage`, `RevisionDiffTable`, and `ReworkPage`**

Create `src/features/config/ConfigAndRework.test.tsx`:
```tsx
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { ConfigPage } from "./ConfigPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("Grouped ConfigPage & visual revision diffs", () => {
  it("highlights dirty fields with floating UnsavedChangesBar, supports Discard, and renders visual before->after revision chips", async () => {
    setToken("t1");
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/config/schema")) {
        return new Response(JSON.stringify({ editable: ["max_parallel"], protected: ["dry_run"], settings_schema: {} }), {
          status: 200,
        });
      }
      if (url.endsWith("/api/v1/config/revisions")) {
        return new Response(
          JSON.stringify({
            items: [{ id: 14, ts: "2026-12-25T03:12:00Z", actor: "session-4", diff: { max_parallel: [2, 4] } }],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          max_parallel: 4,
          adaptive_concurrency: true,
          pause: "none",
          dry_run: true,
          triage: { enabled: true, batch_size: 10 },
          prover: { model: "GLM-5.4" },
          reviewer: { model: "gemini-4-carbon-high" },
          review: { mode: "layered_with_prior", max_rounds: 30 },
          quota: { weekly_min: 0.05, five_hour_min: 0.1 },
          submit: { mode: "manual", max_prs_per_hour: 6 },
          pr_tracker: { poll_minutes: 10 },
          resumer: { interval_seconds: 60 },
          isolation: { enabled: true },
        }),
        { status: 200 }
      );
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <ConfigPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getByLabelText("Max Parallel Workers")).toHaveValue(4));
    // Visual diff table renders #14 session-4 and 2 -> 4 chips
    expect(screen.getByText("#14")).toBeInTheDocument();
    expect(screen.getByText("session-4")).toBeInTheDocument();

    // Editing max_parallel shows floating unsaved changes bar and "was 4" indicator
    fireEvent.change(screen.getByLabelText("Max Parallel Workers"), { target: { value: "8" } });
    expect(screen.getByText(/1 unsaved change/i)).toBeInTheDocument();
    expect(screen.getByText(/was 4/i)).toBeInTheDocument();

    // Discard restores original value 4 and hides floating bar
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.getByLabelText("Max Parallel Workers")).toHaveValue(4);
    expect(screen.queryByText(/1 unsaved change/i)).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/config/ConfigAndRework.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ConfigPage`, `UnsavedChangesBar`, `RevisionDiffTable`, `ReworkPage`, remove obsolete `styles.css`/`useApi.ts`, and update `README.md`**

1. Implement `src/features/config/{UnsavedChangesBar,RevisionDiffTable,ConfigPage}.tsx` and `src/features/rework/ReworkPage.tsx` per spec §5.8–§5.9. Note: for boolean fields (`adaptive_concurrency`, `triage.enabled`, `dry_run`, `isolation.enabled`, `rework.enabled`), ensure accessible `role="switch"` or `<input type="checkbox">` compatibility and keep all `aria-label` strings matching `Pages.test.tsx`.
2. Re-export `ConfigPage` and `ReworkPage` from `src/pages/Config.tsx` and `src/pages/Rework.tsx`.
3. Remove `import "./styles.css";` from `src/main.tsx`, delete `src/styles.css` and `src/useApi.ts`, and ensure `src/pages/Pages.test.tsx` wraps renders or consumes default context cleanly so all 3 original assertions pass.
4. Update `README.md` with brief documentation of the theme toggle (`tlmc.theme`), bilingual toggle (`tlmc.locale`), and self-hosted font/KaTeX asset bundling.

- [ ] **Step 4: Run full verification suite (unit tests, production bundle, zero-CDN asset check)**

Run:
```bash
npm test
npm run build
ls -lh dist/assets/*.woff2
! grep -RIn "fonts.googleapis.com\|cdn.jsdelivr.net\|unpkg.com" dist/
```
Expected:
- All Vitest test suites PASS (`client.test.ts`, `AuthGate.test.tsx`, `App.test.tsx`, `Pages.test.tsx`, `tokens.test.ts`, `ThemeAndI18n.test.tsx`, `useResource.test.tsx`, `router.test.tsx`, `DomainComponents.test.tsx`, `OverviewPage.test.tsx`, `PullRequestsPage.test.tsx`, `ProblemsFeature.test.tsx`, `TasksFeature.test.tsx`, `ConfigAndRework.test.tsx`).
- `npm run build` succeeds with zero TypeScript errors, emitting fingerprinted `Geist`, `JetBrains Mono`, and `KaTeX` `.woff2` files under `dist/assets/` and zero external CDN references in `dist/`.

- [ ] **Step 5: Commit**

```bash
git rm src/styles.css src/useApi.ts
git add src/features/config/ src/features/rework/ src/pages/Config.tsx src/pages/Rework.tsx src/pages/Pages.test.tsx src/main.tsx README.md
git commit -m "feat(config,rework): add 5-domain grouped settings, unsaved diff bar, visual revision diffs, and cleanup legacy CSS"
```

---

## Self-Review Against Spec (`docs/design/2026-12-25-frontend-redesign-design.md`)

| Spec Section | Requirement Summary | Implementing Task(s) |
|---|---|---|
| §1 & §9 | Zero backend changes; full TypeScript coverage of existing `/api/v1/*` & `/healthz` payloads | Task 1 (`src/types.ts`), Tasks 5–10 |
| §2.1–§2.3 | Dark Carbon default / Light Academic Paper / System theme tokens, explicit type scale, 100% self-hosted `Geist`, `JetBrains Mono`, and `KaTeX` assets | Task 1 (`index.html`, `tokens.css`, `main.tsx`), Task 2 (`ThemeContext`), Task 10 (`dist/` zero-CDN audit) |
| §3 | Type-safe `en` (default) / `zh-CN` toggle persisted in `tlmc.locale`, bilingual technical enum correlation | Task 2 (`I18nContext`), Task 4 (`StatusBadge`) |
| §4.1–§4.3 | Collapsible grouped sidebar (`MONITOR` / `CONTROL`), mobile drawer, sticky Global Telemetry Bar (`DRY RUN`, guarded `Pause` switcher, `/healthz` dots, freshness counter) | Task 5 (`TelemetryContext`, `AppShell`, `App.tsx`) |
| §4.4 | Hash routing with two-way hash query parameter synchronization & `300ms` search debounce | Task 3 (`router.ts`), Tasks 7–9 |
| §5.1 | `AuthGate` security terminal with password reveal toggle, `401`/`429`/`503` recovery alerts, `/healthz` footer probe | Task 5 (`AuthGate.tsx`) |
| §5.2 | `Overview` 3-tier command center: KPI strip, interactive `LifecycleFunnelBar`, pinned `READY_TO_SUBMIT` tasks table, single & managed multi-account `QuotaPanel` | Task 6 (`src/features/overview/*`) |
| §5.3–§5.4 | `Problems` list (URL sync, debounce, external PR & `likely_false` badges) + 65%/35% `ProblemDetail` (KaTeX reader, `Tasks`/`Submissions`/`Rejections` tabs, structured `TriageDiagnosticsCard`, Foreign Open PR alert, Radix `Reset` & `Unlock` modals) | Task 8 (`src/features/problems/*`) |
| §5.5–§5.6 | `Tasks` list (`crash_count`, heartbeat) + `TaskDetail` (`READY_TO_SUBMIT` approval banner, round-preserving `RoundPipelineInspector`, 6-item `ChecksMatrix` + logs, 4-gate `ReviewVerdictPane` + graded issues, `submission` chip, structured `events`) | Task 9 (`src/features/tasks/*`) |
| §5.7 | `PullRequests` list + shared cross-page 4-section `PrDetailSheet` (metadata, rejection + inline unlock, `history[]` attempt switcher, Markdown `pr_comments[]`) | Task 7 (`PrDetailSheet.tsx`, `PullRequestsPage.tsx`), integrated in Tasks 8, 9, 10 |
| §5.8–§5.9 | `Config` 5-domain grouped cards, dirty indicators, floating `UnsavedChangesBar`, locked protected settings, visual `RevisionDiffTable`, and `Rework` KPI strip + policy form + rejection triage | Task 10 (`src/features/config/*`, `src/features/rework/*`) |
| §6.1–§6.2 | Silent SWR polling (`useResource`), `503`/`504` stale-snapshot retention + amber reconnect banner, Radix `ConfirmDialog` & `ToastProvider` | Task 3 (`useResource.ts`), Task 4 (`ConfirmDialog`, `ToastProvider`), Task 5 (`TelemetryContext`) |
| §7 | Responsive `<768px` mobile card degradation (`ResponsiveTable`), `90vh` bottom-sheet `PrDetailSheet`, horizontal round pills, `>= 44px` touch targets | Task 4 (`ResponsiveTable`, `Sheet`), Tasks 5–10 |
| §8.3 | Zero `Dockerfile` breakage (`@tailwindcss/vite` in `vite.config.ts`) and 100% continuity of existing Vitest contracts | Task 1, Task 5, Task 10 |
