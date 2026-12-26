# TLMC AutoSolver Dashboard Frontend — Redesign Specification

[中文版](./2026-12-25-frontend-redesign-design.zh-CN.md)

> **Evolution Note:** The design system, telemetry bar, theme/i18n engine, and core monitor views defined here
> remain active. The `Accounts` and `Config` pages were subsequently evolved into the 4-tab `AI & Routing`
> workbench (`#/routing`), dedicated `GitHub` view (`#/github`), and slimmed `Config` view in the parent repo's
> `docs/design/2026-12-26-unified-ai-routing-and-account-design.md`.

- **Status**: Approved design specification (2026-12-25)
- **Scope**: Frontend UI/UX, design system, information architecture, bilingual localization, and internal component architecture for `tlmc-autosolver-dashboard-frontend`
- **Backend Impact**: **Zero** — preserves 100% compatibility with existing `/healthz`, `/api/auth/*`, and `/api/v1/*` endpoints exposed by `The-Last-Math-Competition-AutoSolver-Dashboard-Server`

---

## 1. Goals and Non-Goals

### 1.1 Goals

1. **Precision Scientific Console Identity**: Replace the initial generic glassmorphism CSS scaffold with a high-contrast, crisp-hairline engineering console aesthetic tailored for monitoring automated Lean 4 formalization, LaTeX report checks, independent AI reviews, and upstream pull requests.
2. **Full Utilization of Existing API Payloads**: Eliminate raw `<pre>{JSON.stringify(...)}</pre>` dumps and surface valuable fields already returned by existing API endpoints that the initial UI omitted (multi-account quota pools and window readings, problem-associated tasks, foreign open PR warnings, structured triage notes, 6-step deterministic check matrices, graded AI review issues, PR resubmission history chains, and visual before/after config revision diffs).
3. **Persistent Global Telemetry & Guarded Operator Controls**: Keep `effective_pause`, `dry_run` safety status, backend/Redis health, and polling freshness visible and actionable from every screen, while wrapping high-impact write operations in accessible confirmation dialogs and toast feedback.
4. **Desktop-First Precision with Mobile Operational Readiness**: Optimize wide-screen data tables, split-column conjecture reading, and slide-over inspection on desktop monitors (`>= 1280px`), while degrading cleanly to structured summary cards, compact telemetry controls, and bottom sheets on phones (`< 768px`) for remote monitoring and emergency actions.
5. **Built-in English / Chinese (`en` / `zh-CN`) Switch**: Default to English (matching repository conventions and existing test contracts) while providing an instant, persisted bilingual toggle that translates UI chrome without obscuring underlying protocol enums or dotted configuration keys.
6. **Self-Hosted Zero-CDN Reliability & Graceful Fault Degradation**: Bundle all UI fonts, monospace fonts, and KaTeX math assets locally inside Vite `/assets/*`, and preserve last-known-good UI data snapshots with an amber degraded-channel banner during transient `503` / `504` Redis control-channel timeouts.

### 1.2 Non-Goals

- Modifying Django backend views, `facade.py` allow-listed routes, authentication/session semantics, or the `tlmc run control` Redis Streams RPC protocol.
- Introducing new write operations (e.g., killing active workers, forcing state transitions, or editing secrets in `SK/sk.json`).
- Wiring uncalled backend endpoints or query parameters beyond the current frontend capability scope (such as global `GET /api/v1/events` or `max_triage`) in this redesign phase.

---

## 2. Visual Identity and Design System

### 2.1 Aesthetic Principles

- **Surface Discipline**: Flat, layered architectural surfaces separated by `1px` hairline borders. Remove `backdrop-filter: blur(...)`, decorative radial glow washes, and marketing-style hero eyebrow pills.
- **High Signal-to-Noise Ratio**: Neutral carbon/zinc chrome keeps visual color reserved strictly for semantic signals (safety mode `DRY RUN`, active `READY_TO_SUBMIT` approvals, failing deterministic checks, quota exhaustion, and destructive actions).
- **Strict Tabular Alignment**: Every identifier, counter, score, quota percentage, round number, and timestamp uses monospace typography with `font-variant-numeric: tabular-nums` so vertical columns scan effortlessly.

### 2.2 Three-State Theme System (`dark` | `light` | `system`)

Theme preference is stored in `localStorage` under `tlmc.theme` (default: `"dark"`). An inline bootstrap script in `index.html` resolves `"dark"` / `"light"` / `"system"` (`prefers-color-scheme`) onto `document.documentElement.dataset.theme` prior to React hydration to prevent flash of unstyled theme.

#### Core Color Tokens

| Semantic Token | Dark Console (Default) | Light Academic Paper | Usage |
|---|---|---|---|
| `--bg-canvas` | `#09090b` | `#fafafa` | Root application background |
| `--bg-sidebar` | `#0c0c0f` | `#f4f4f5` | Navigation sidebar & rail background |
| `--bg-surface` | `#121215` | `#ffffff` | Primary panels, tables, forms, drawers |
| `--bg-elevated` | `#18181b` | `#f4f4f5` | Hover rows, active nav pill, code/log wells |
| `--bg-overlay` | `rgba(9, 9, 11, 0.72)` | `rgba(9, 9, 11, 0.40)` | Modal & slide-over backdrop dim |
| `--border-subtle` | `#27272a` | `#e4e4e7` | Standard `1px` panel, cell, and input dividers |
| `--border-strong` | `#3f3f46` | `#d4d4d8` | Focused controls, active cards, drawer edge |
| `--fg-primary` | `#fafafa` | `#09090b` | Primary text, headings, key metrics |
| `--fg-secondary` | `#a1a1aa` | `#52525b` | Table metadata, secondary labels, prose |
| `--fg-muted` | `#71717a` | `#71717a` | Placeholders, disabled controls, subtle captions |
| `--accent-primary` | `#10b981` | `#059669` | Primary affirmative actions (`Approve`, `Save`), healthy pulse |
| `--accent-info` | `#0ea5e9` | `#0284c7` | Active links, selected timeline node, informational tags |
| `--status-ok-bg / fg` | `rgba(16,185,129,0.14)` / `#34d399` | `#ecfdf5` / `#065f46` | `merged`, `ok`, `none`, `SUBMITTED`, `available`, `active` |
| `--status-info-bg / fg` | `rgba(14,165,233,0.14)` / `#38bdf8` | `#f0f9ff` / `#075985` | `PROVING`, `CHECKING`, `REVIEWING`, `QUEUED`, `in_progress`, `open` |
| `--status-ready-bg / fg` | `rgba(16,185,129,0.22)` / `#6ee7b7` | `#d1fae5` / `#047857` | `READY_TO_SUBMIT`, `ready_to_submit` (actionable highlight) |
| `--status-warn-bg / fg` | `rgba(245,158,11,0.16)` / `#fbbf24` | `#fffbeb` / `#92400e` | `DRY RUN`, `drain`, `PAUSED_QUOTA`, `PAUSED_MANUAL`, `reworking`, `pending` |
| `--status-err-bg / fg` | `rgba(239,68,68,0.16)` / `#f87171` | `#fef2f2` / `#991b1b` | `stop`, `CRASHED`, `FAILED_*`, `ABORTED`, `exhausted`, `resubmit_exhausted`, `closed` |
| `--status-muted-bg / fg` | `#27272a` / `#a1a1aa` | `#e4e4e7` / `#52525b` | `UNPROVABLE`, `unprovable`, `solved_upstream`, `superseded` |

### 2.3 Typography and Self-Hosted Font Stack

All web fonts and KaTeX stylesheets/fonts are bundled as npm dependencies (`@fontsource-variable/geist`, `@fontsource-variable/jetbrains-mono`, `katex`) so Vite emits fingerprinted `.woff2` files under `/assets/`. Zero external requests to Google Fonts or public CDNs are permitted.

- **UI Sans (`--font-sans`)**: `"Geist Variable", "Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", sans-serif`
- **Technical Mono (`--font-mono`)**: `"JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` with `font-variant-numeric: tabular-nums`
- **Math Typesetting**: KaTeX Computer Modern (`katex.min.css`) inside `.conjecture-prose`

#### Explicit Type Scale

| Role | Size / Line-Height | Weight | Font Family | Usage |
|---|---|---|---|---|
| Page Title | `20px / 28px` (`1.25rem`) | `600` | `--font-sans` (or `--font-mono` for entity IDs) | Top view header (`Problem 00000000042`) |
| Section Header | `14px / 20px` (`0.875rem`) | `600` | `--font-sans` | Panel titles (`Deterministic Checks`, `Quota`) |
| KPI Headline | `24px / 30px` (`1.5rem`) | `600` | `--font-mono` | Overview & Rework summary counters |
| Body / Conjecture Prose | `14px / 22px` (`0.875rem`) | `400` | `--font-sans` + KaTeX | Statement prose, PR comments, review summaries |
| Table Cell / Form Row | `13px / 18px` (`0.8125rem`) | `400–500` | `--font-sans` / `--font-mono` | Data table rows, config labels, inputs |
| Control / Button / Tab | `13px / 18px` (`0.8125rem`) | `500` | `--font-sans` | Buttons, segmented controls, select triggers |
| Column Header / Eyebrow | `11px / 16px` (`0.6875rem`) | `600` | `--font-sans` (uppercase, `+0.04em` tracking) | Sidebar group titles, table `<th>` headers |
| Badge / Mono Chip | `12px / 16px` (`0.75rem`) | `500` | `--font-mono` | `StatusBadge`, UUIDs, branch names, diff chips |

---

## 3. Bilingual Localization (`i18n`)

- **Implementation**: Compile-time type-safe dictionaries (`src/i18n/messages/en.ts` and `src/i18n/messages/zh.ts`) exposed via `<I18nProvider>` and `useI18n()`. No heavy runtime i18n framework is required.
- **Default & Persistence**: Defaults to `"en"` when `localStorage.getItem("tlmc.locale")` is unset, guaranteeing full compatibility with existing English unit tests and repository documentation. Toggling `EN | 中文` updates the UI immediately and persists to `localStorage`.
- **Technical Term Fidelity Rule**:
  - In `"en"` mode: Standard concise English labels (`Problems`, `Pull Requests`, `Max Parallel Workers`, `READY_TO_SUBMIT`).
  - In `"zh"` mode: Navigation, headers, helper descriptions, modal prompts, empty states, and toast messages render in Chinese (`题目与分诊`, `拉取请求`, `最大并发工作进程`), while protocol enums and dotted config keys preserve unambiguous technical correlation:
    - Status badges render localized meaning alongside or paired via tooltip/sub-label with the canonical enum (e.g., `待审批 · READY_TO_SUBMIT` in wide contexts or `待审批` with `title="READY_TO_SUBMIT"` in compact pills).
    - Config rows always display the localized title paired with the exact monospace dotted path (`最大并发工作进程` `max_parallel`).

---

## 4. Application Shell, Routing, and Global Telemetry

### 4.1 Layout Architecture

```mermaid
flowchart TD
    Gate["AuthGate (Token Check & Access Key Terminal)"] --> Shell["AppShell (Authenticated)"]
    Shell --> Sidebar["Left Collapsible Sidebar (Desktop 224px / 60px Rail | Mobile Drawer)"]
    Shell --> RightPane["Main Viewport Column"]
    RightPane --> Topbar["Sticky Global Telemetry Bar (52px)"]
    RightPane --> DegradedBanner["Conditional 503/504 Stale-Data Reconnect Strip"]
    RightPane --> Workspace["Routed View Canvas (Overview / Problems / ProblemDetail / Tasks / TaskDetail / PRs / Rework / Config)"]
    Shell --> PrSheet["Global Shared PrDetailSheet (Right 560px Drawer / Mobile Bottom Sheet)"]
    Shell --> ConfirmModal["Radix AlertDialog Guard & Toast Viewport"]
```

### 4.2 Left Collapsible Grouped Sidebar

- **Groups**:
  - **Monitor (`监控`)**: `Overview` (`#/`), `Problems` (`#/problems`), `Tasks` (`#/tasks`), `Pull Requests` (`#/prs`)
  - **Control (`控制`)**: `Rework` (`#/rework`), `Config` (`#/config`)
- **Collapse Behavior**: Desktop toggle collapses sidebar from `224px` (icon + label + optional active count badge, e.g., badge on `Tasks` when `READY_TO_SUBMIT > 0`) down to `60px` (icon-only rail with Radix `Tooltip` labels), persisted in `localStorage` (`tlmc.sidebar`).
- **Footer Controls**: `EN / 中文` segmented toggle, Theme selector (`Dark` / `Light` / `System`), and `Log out` button (`aria-label` / text `"Log out"`).
- **Accessibility**: Primary `<nav aria-label="Primary">` landmark preserved for keyboard navigation and screen-reader/test compatibility.

### 4.3 Sticky Top Global Telemetry Bar

Shared across all authenticated routes via `<TelemetryProvider>`, which maintains a single deduplicated background poll of `GET /api/v1/status` (default `10s`) and `GET /healthz` (default `30s`):

1. **Left Breadcrumb / Context Title**: Displays current section or entity path (e.g., `Problems / 00000000042` or `Tasks / a7c4e912`).
2. **Safety Mode Pill (`dry_run`)**:
   - `dry_run: true` → Amber bordered pill `DRY RUN` (tooltip explains upstream PR creation is simulated).
   - `dry_run: false` → High-contrast emerald/crimson indicator `LIVE SUBMIT`.
3. **Actionable Global `Pause` Switcher**:
   - Compact segmented control showing `Pause: none | drain | stop` reflecting `effective_pause` (with tooltip detailing `config_pause` vs `redis_pause` if configuration overrides Redis).
   - Clicking `none` or `drain` dispatches `POST /api/v1/pause` immediately with optimistic busy state and toast confirmation.
   - Clicking `stop` opens a guarded Radix `AlertDialog` warning that active scheduling and resumer operations halt immediately before dispatching `POST /api/v1/pause { level: "stop" }`.
4. **Backend & Redis Health Indicator**: Compact status dot + label summarizing `/healthz` (`PG · Redis OK` or specific degraded probe).
5. **Freshness & Polling Control**: Monospace relative counter (`Updated 4s ago`), auto-refresh pause/play toggle button, and manual `Refresh` button (triggers immediate revalidation of both global telemetry and the active view's queries).

### 4.4 Hash Router with Query Parameter Synchronization

To remain 100% compatible with static Nginx `try_files $uri $uri/ /index.html` and standalone Apache proxies without server-side URL rewriting, hash routing is retained and upgraded with two-way hash query synchronization:

- `#/` → `OverviewPage`
- `#/problems?local_status=...&upstream_status=...&min_triage=...&q=...&offset=...` → `ProblemsPage`
- `#/problems/:id?tab=tasks|submissions|rejections&inspect_pr=:prId` → `ProblemDetailPage`
- `#/tasks?state=...&offset=...` → `TasksPage`
- `#/tasks/:id?round=:n` → `TaskDetailPage`
- `#/prs?state=...&offset=...&inspect=:prId` → `PullRequestsPage` (+ opens `PrDetailSheet` when `inspect` is present)
- `#/rework?inspect_pr=:prId` → `ReworkPage`
- `#/config` → `ConfigPage`

Navigating from a filtered list (`#/problems?local_status=submitted&offset=50`) into a detail view and clicking `← Problems` or browser `Back` restores the exact filter and page offset.

---

## 5. Screen-by-Screen Design and Data Mapping

### 5.1 `AuthGate` (Access Key Unlock Terminal)

- **Visual Layout**: Architectural hairline micro-grid background (`--bg-canvas`) with top-right `EN | 中文` and Theme toggles, centering a `420px` terminal card (`--bg-surface`, `1px solid var(--border-subtle)`).
- **Controls & States**:
  - Checking state (`checking`): Minimalist skeleton pulse verifying `/api/auth/me`.
  - Locked state (`locked`):
    - Brand header + concise prompt.
    - `<label htmlFor="access-key-input">Access key</label>` + password input equipped with an inline `Show / Hide` eye toggle button and `autoFocus`.
    - Role-alert error callout distinguishing `401` (`Invalid key`), `429` (`Too many attempts, retry later`), `503` (`Server not configured`), session expiration (`Session expired. Please enter the access key again.`), and network reachability errors.
    - Full-width primary submit button (`Unlock` / `Unlocking…`).
    - Subtle card footer probe querying unauthenticated `GET /healthz` once on mount to display backend/Redis reachability dot without leaking any protected data.

### 5.2 `Overview` (Three-Tier Command Center)

Consumes global `status` (`10s` silent poll), `healthz` (`30s` silent poll), and `GET /api/v1/quota` (`30s` silent poll).

```
+-----------------------------------------------------------------------------------+
| [ KPI: Problems Synced ] [ KPI: Active Tasks ] [ KPI: Ready to Approve ] [ Quota ]|
| Problems Lifecycle Funnel Bar: [==== available ====|in_prog|ready|==sub==|===merged]|
+-----------------------------------------------------------------------------------+
| Active & Unfinished Tasks (status.running)                        [Filter / Sort] |
| * READY_TO_SUBMIT rows pinned & highlighted at top with quick "Inspect / Approve" |
| * Task (copy) | Problem | State | Round | Heartbeat (alive) | Pause Reason        |
+-----------------------------------------------------------------------------------+
| Adaptive Quota & Account Pool (GET /api/v1/quota)                                 |
| * single_account -> Role cards (triage/prover/reviewer) + window progress & reset |
| * managed        -> Healthy Slots strip + Pooled Account Matrix (leases & tokens) |
+-----------------------------------------------------------------------------------+
```

- **Tier 1 — KPI Strip & Interactive Lifecycle Funnel**:
  - Computes total synced problems (`sum(status.problems)`), active unfinished tasks (`status.running.length`), tasks awaiting manual approval (`status.tasks.READY_TO_SUBMIT ?? 0`, highlighted in emerald when `> 0`), and merged/submitted counts.
  - Renders a proportional multi-segment horizontal bar of `status.problems`. Hovering a segment displays exact count and percentage; clicking a segment navigates directly to `#/problems?local_status=<status>`.
- **Tier 2 — Active & Unfinished Tasks Table (`status.running`)**:
  - Automatically pins actionable `READY_TO_SUBMIT` tasks first, followed by dead/paused anomalies (`!alive` or `pause_reason != null`), then active `PROVING` / `CHECKING` / `REVIEWING` / `QUEUED` workers.
  - Columns: `Task` (8-char monospace link `#/tasks/:id` + copy full UUID button), `Problem` (11-digit monospace link `#/problems/:problem_id`), `State` (`StatusBadge`), `Round` (monospace `#n`), `Alive` (emerald pulse dot for `true`, rose/amber warning indicator for `false`), `Pause Reason`, and quick action link (`Review & Approve →` for `READY_TO_SUBMIT`).
- **Tier 3 — Adaptive Quota Visualization**:
  - **`mode === "single_account"`**: Renders 3 role cards (`triage`, `prover`, `reviewer`) showing `provider`, `ok` badge, `reason`/`error`, configured thresholds (`weekly_min`, `five_hour_min`), and horizontal remaining-quota progress bars for each entry in `readings[]` (`window`, percentage `remaining`, and formatted `reset_at` countdown).
  - **`mode === "managed"`**: Renders a top **Available Slots Strip** (`triage`, `prover`, `reviewer`, `sync`, `submit` from `quota.slots`) followed by a **Managed Account Matrix** table/grid displaying every item in `quota.accounts[]`: `name`, `provider`, `status` badge, assigned `roles[]` chips, concurrency bar (`active_leases / max_concurrent`), token budget bars (`day_tokens / daily_token_limit`, `week_tokens / weekly_token_limit` when present), and window `readings[]`.

### 5.3 `Problems` List View

Consumes `GET /api/v1/problems` with URL-synchronized filters.

- **Filter Bar**:
  - Quick Status Pills: `All`, `available`, `in_progress`, `ready_to_submit`, `submitted`, `merged`, `resubmit_exhausted`, `unprovable` (syncs with the `Local status` `<select aria-label="Local status">`).
  - `Upstream status` `<select aria-label="Upstream status">` (`All`, `open`, `proven`, `disproven`).
  - `Min triage` `<input aria-label="Min triage">` (`0.00–1.00`, step `0.05`).
  - Search `<input type="search" aria-label="Search problems">` with **300ms debounce** before firing API requests, plus one-click clear `×` and active filter reset button.
- **Desktop Table / Mobile Card Fields**:
  - `ID`: 11-digit monospace link `#/problems/:id` + hover copy button.
  - `Local`: `StatusBadge`.
  - `Upstream`: `StatusBadge` (with `first_solver` tooltip if solved upstream).
  - `Triage Score`: Monospace `0.85` + subtle 48px inline score meter + amber warning triangle if `triage_notes?.likely_false === true`.
  - `Difficulty`: Semantic chip from `triage_notes?.est_difficulty` (`easy`, `medium`, `hard`, `very_hard`, or `-`).
  - `External PRs`: Displays amber chip `1 ext PR` when `foreign_open_prs.length > 0` (else muted `-`).
  - `Submissions`: Monospace `<submissions> / <rework_max_submissions ?? "default">`.
  - `Synced`: Compact relative time from `last_synced_at` (with full ISO UTC tooltip).

### 5.4 `ProblemDetail` (`#/problems/:id` — 65% / 35% Two-Column Split)

Consumes `GET /api/v1/problems/:id` and write actions `POST problems/:id/reset`, `POST problems/:id/rework/unlock`, `PUT problems/:id/rework/limit`.

```
+---------------------------------------------------+-------------------------------+
| <- Problems / Problem 00000000042 [Copy]          | [Unlock Rework] [Reset...]    |
+---------------------------------------------------+-------------------------------+
| LEFT MAIN COLUMN (65%)                            | RIGHT STICKY COLUMN (35%)     |
| +-----------------------------------------------+ | +---------------------------+ |
| | Conjecture Statement   [Rendered|MD] [Copy]   | | | Status & Attribution      | |
| |  KaTeX-rendered math prose & Lean theorem     | | | Local / Upstream / Synced | |
| +-----------------------------------------------+ | +---------------------------+ |
|                                                   | | Triage Diagnostics        | |
| +-----------------------------------------------+ | | Score 0.88 | Difficulty   | |
| | [Tasks (3)] | Submissions (2) | Rejections(1) | | | Well-defined | Counterex. | |
| |-----------------------------------------------| | +---------------------------+ |
| | Structured relational table for selected tab  | | | Foreign Open PRs Alert    | |
| | (Submissions rows open shared PrDetailSheet)  | | +---------------------------+ |
| +-----------------------------------------------+ | | Submission Limit & Ops    | |
+---------------------------------------------------+-------------------------------+
```

- **Left Main Column (65% width on `>= 1024px`, full width on smaller viewports)**:
  1. **Conjecture Statement Reader**:
     - Header toolbar: truncation badge if `statement_truncated === true`, segmented toggle `Rendered | Raw Markdown`, and `Copy` button.
     - `Rendered` mode: `react-markdown` + `remark-math` + `rehype-katex` (strictly no raw HTML execution) rendering mathematical prose, display equations (`$$...$$`), inline math (`$...$`), and fenced Lean 4 code blocks with clean monospace styling.
     - `Raw Markdown` mode: Clean monospace `<pre>` view for exact source inspection.
  2. **Tabbed Relational Records (`Tasks` | `Submissions` | `Rejections`)**:
     - **`Tasks (data.tasks.length)`**: Surfaces the previously unrendered `data.tasks` array! Columns: `Task` (`#/tasks/:id` + copy), `State` (`StatusBadge`), `Round`, `Model` (`prover_model`), `Outcome`, `Rework` (`of #id`), `Pause Reason`, `Created / Finished`.
     - **`Submissions (data.submissions.length)`**: Columns: `Attempt` (`#attempt_no`), `PR` (external GitHub link `PR #pr_number ↗`), `State` (`StatusBadge`), `Branch` (copyable monospace), `Task` (`#/tasks/:task_id`), `Created / Merged / Closed`, and `Details` button invoking `PrDetailSheet(s.id)`.
     - **`Rejections (data.rejections.length)`**: Columns: `Status` (`StatusBadge`), `Kind`, `Category`, `Summary`, expandable `Action Items` bullet list (`r.action_items`), and `Detected At`.
- **Right Sticky Operational Column (35% width)**:
  1. **Status & Attribution Card**: `local_status`, `upstream_status`, `first_solver` (if non-null), `unprovable_category` (if non-null), `last_synced_at`.
  2. **Structured Triage Diagnostics Card**:
     - Displays `triage_score` progress bar (`0.00–1.00`) and parses `triage_notes` into structured rows: `Difficulty` (`est_difficulty`), `Well-Defined` (`well_defined` boolean badge), `Likely False` (`likely_false` — highlighted in amber/rose if `true`), `Counterexample Hint` (`small_counterexample_hint` if non-empty), and `Triage Run` (`#agent_run_id`), with a collapsible `Raw JSON` toggle for full transparency.
  3. **Foreign Open PRs Alert Card** (shown whenever `foreign_open_prs.length > 0`): Amber bordered callout listing external open PR links/authors so operators understand upstream contention.
  4. **Submission Limit & Guarded Operator Controls**:
     - Displays `Effective Rework Limit: <effective_rework_limit>` and override status (`rework_max_submissions ?? "global default"`).
     - Inline numeric input + `Save Limit` button (`PUT problems/:id/rework/limit`, empty input resets override to `null` / global default).
     - `Unlock Rework` button: opens confirmation modal (allowing optional explicit new limit or default `+1` unlock) before `POST problems/:id/rework/unlock`.
     - `Reset Problem` button: opens destructive Radix `AlertDialog` explaining that local problem state returns to `available` before `POST problems/:id/reset` (replaces native `window.confirm`).

### 5.5 `Tasks` List View

Consumes `GET /api/v1/tasks` (`15s` silent background poll) with URL-synchronized state filtering.

- **Filter Bar**:
  - Quick Filter Pills: `All`, `READY_TO_SUBMIT`, `PROVING`, `REVIEWING`, `PAUSED_QUOTA`, `CRASHED` + full 13-state `<select aria-label="Task state">`.
- **Desktop Table / Mobile Card Fields**:
  - `Task`: 8-char monospace link `#/tasks/:id` + copy full UUID button.
  - `Problem`: 11-digit link `#/problems/:problem_id`.
  - `State`: `StatusBadge`.
  - `Round`: Monospace `#round`.
  - `Prover`: `prover_provider / prover_model` (or `-`).
  - `Rework`: `of #<rework_of_submission_id>` chip when present.
  - `Crashes`: Rose/amber counter chip when `crash_count > 0` (else muted `0`).
  - `Alive`: Live heartbeat dot (`yes` / `no`).
  - `Created / Duration`: Relative timestamp + elapsed duration (`finished_at - created_at` or live age).

### 5.6 `TaskDetail` (`#/tasks/:id` — Interactive Round Pipeline Inspector)

Consumes `GET /api/v1/tasks/:id` (`15s` silent background poll) and `POST /api/v1/submissions/:id/approve`.

```
+-----------------------------------------------------------------------------------+
| <- Tasks / Task a7c4e912 [Copy UUID] · Problem 00000000042 · Prover: GLM-5.4      |
| [Conditional READY_TO_SUBMIT Callout Banner]               [Approve Submission]   |
+--------------------+--------------------------------------------------------------+
| Rounds Timeline    | Round 4 Inspector                     [Structured | Raw JSON]|
| * Round 4 ACCEPTED | +---------------------------+------------------------------+ |
| o Round 3 REJECTED | | Deterministic Checks (6/6)| Independent AI Review        | |
| o Round 2 FAILED   | | [v] forbidden_tokens      | [Pass v][Compiled v][Match v]| |
| o Round 1 FAILED   | | [v] lake_build  (> logs)  | Summary prose...             | |
|                    | | [v] axioms                | Issues (Blocker/Major/Minor) | |
|                    | | [v] latex / layout / ...  | [MINOR] report.tex:L118 ...  | |
|                    | +---------------------------+------------------------------+ |
+--------------------+--------------------------------------------------------------+
| Recent Task Events (data.events) — Structured timestamped timeline                |
+-----------------------------------------------------------------------------------+
```

- **Header & Metadata Strip**:
  - Displays `problem_id` link, `StatusBadge(state)`, `Round`, `Outcome`, `prover_provider / prover_model`, `Alive` pulse indicator, `crash_count`, `resume_stage` / `resume_after` (when paused/resuming), `pause_reason`, and linked `data.submission` pill (`PR #pr_number · pr_state`, clicking opens `PrDetailSheet(submission.id)` or external GitHub URL).
  - **`READY_TO_SUBMIT` Approval Banner**: Prominent emerald-bordered banner at top of view with `Approve Submission` primary button (opens Radix confirmation dialog summarizing problem ID, round, and `dry_run` status before calling `POST submissions/:id/approve`).
  - **Collapsible `Rework Context` Drawer**: Displayed cleanly when `rework_context` is present.
- **Interactive Round Pipeline Inspector (`data.rounds`)**:
  - Defaults selection to the latest round (`rounds[rounds.length - 1]`), or `?round=<n>` if specified in hash query, without resetting user's selected round during 15s background polls!
  - **Round Selector**: Vertical timeline rail (`220px`) on desktop; horizontal scrollable pill strip on `< 768px`. Each entry displays `Round <n>`, `StatusBadge(r.status)`, `r.reviewer_model`, and round duration (`finished_at - started_at`).
  - **Dual-Pane Structured Round View** (with `[Structured | Raw JSON]` toggle):
    1. **Deterministic Checks Pane (`r.check_result`)**:
       - Parses `{ ok: boolean, items: Array<{ name: string, ok: boolean, detail: string }> }`.
       - Displays overall pass/fail summary badge (`6 / 6 Passed` or `Failed`) and a structured row for each check (`forbidden_tokens`, `lake_build`, `axioms`, `latex`, `layout`, `scripts`) with emerald check or rose cross icon.
       - Any non-empty `detail` renders concisely inline if short (`<= 80 chars`, e.g., `axioms: ['Classical.choice', 'propext']`) or inside an expandable dark monospace build-log disclosure block with a `Copy Log` button (auto-expanded when `item.ok === false`).
    2. **Independent AI Review Pane (`r.review_verdict`)**:
       - Parses `{ pass/passed: boolean, compiled: boolean, semantic_match: boolean, format_ok: boolean, summary: string, issues: Array<{ severity: "blocker"|"major"|"minor", location: string, description: string, fix_hint: string }> }`.
       - Renders 4 boolean gate pills (`Pass`, `Compiled`, `Semantic Match`, `Format OK`), formatted `summary` block, and severity-ordered `ReviewIssue` cards (`BLOCKER` rose, `MAJOR` amber, `MINOR` info/neutral) highlighting monospace `location` and actionable `fix_hint`.
       - Falls back gracefully to formatted JSON key-value view if `review_verdict` has an unexpected legacy shape.
- **Structured Task Event Timeline (`data.events`)**:
  - Displays monospace UTC/local timestamp, color-coded event `type` badge, and compact `key=value` chips extracted from `e.payload` (with one-click raw JSON expansion for large payloads).

### 5.7 `PullRequests` List and Shared `PrDetailSheet`

- **`PullRequestsPage` (`#/prs`)**:
  - Quick Status Filter Pills (`All`, `open`, `merged`, `closed`, `superseded`) synchronized with `<select aria-label="PR state">` and hash query `?state=...&offset=...`.
  - Table columns / Mobile cards: `PR` (`#pr_number ↗` external link or `sub-<id>`), `Problem` (`#/problems/:problem_id`), `Attempt` (`#attempt_no`), `PR State` (`StatusBadge`), `Branch` (monospace + copy), `Comments` (`comments_count`), `Rejection` (`StatusBadge(rejection.status)` + `rejection.category`), `Created / Closed / Merged`, and `Details` button.
- **Global Reusable `PrDetailSheet` (`GET /api/v1/prs/:id`)**:
  - Replaces the old bottom-appended panel on `PullRequestsPage` and is shared across `PullRequestsPage`, `ProblemDetailPage` (`Submissions` tab), and `ReworkPage` (`Tracked Rejections` table).
  - Desktop: Right-docked `560px` Radix `Dialog` slide-over drawer. Mobile (`< 768px`): `90vh` bottom sheet.
  - **Four-Section Internal Layout**:
    1. **Header & Git Metadata**: `PR #pr_number` (or `Submission #id`), `StatusBadge(pr_state)`, `Attempt #attempt_no`, links to `Problem` and `Task`, external `Open on GitHub ↗` CTA, and copyable monospace chips for `branch`, `commit_sha`, and `submission_dir`.
    2. **AI Rejection Diagnosis (`selected.rejection`)**: When present, renders bordered diagnostic card with `StatusBadge(rejection.status)`, `kind`, `category` tag, `summary` text, `action_items[]` checklist, and — when `rejection.status === "exhausted"` and `problem_id` is present — an inline `Unlock Rework` action button (`POST problems/:problem_id/rework/unlock`).
    3. **Same-Problem Attempt History Chain (`selected.history`)**: Visual timeline of all attempts `#1 .. #k` on `problem_id` showing `attempt_no`, `PR #pr_number`, `pr_state` badge, and `created_at`. Clicking another attempt switches the drawer directly to that submission (`prs/:otherId`)!
    4. **GitHub Reviews & Comments (`selected.pr_comments`)**: Chronological comment stream rendering `@author`, review `state` / `type` pill (`CHANGES_REQUESTED`, `APPROVED`, `COMMENTED`), timestamp, and formatted Markdown comment body.

### 5.8 `Config` (Grouped Settings, Unsaved Diff Bar, and Visual Audit Trail)

Consumes `GET /api/v1/config`, `GET /api/v1/config/schema`, `GET /api/v1/config/revisions`, and `PUT /api/v1/config`.

- **Five Semantic Editable Domain Cards** (preserving all 15 editable fields and exact `aria-label` contracts):
  1. **Concurrency & Pause**: `Max Parallel Workers` (`max_parallel`), `Adaptive Concurrency` (`adaptive_concurrency`), `Config Pause Level` (`pause`: `none` | `drain` | `stop`).
  2. **Triage**: `Triage Enabled` (`triage.enabled`), `Triage Batch Size` (`triage.batch_size`).
  3. **Models & Review Policy**: `Prover Model` (`prover.model`), `Reviewer Model` (`reviewer.model`), `Review Mode` (`review.mode`: `layered_with_prior` | `layered_fresh` | `gemini_only`), `Review Max Rounds` (`review.max_rounds`).
  4. **Quota Thresholds**: `Quota Weekly Min` (`quota.weekly_min`), `Quota 5h Min` (`quota.five_hour_min`).
  5. **Submission & Polling**: `Submit Mode` (`submit.mode`: `manual` | `auto`), `Max PRs / Hour` (`submit.max_prs_per_hour`), `PR Tracker Poll (min)` (`pr_tracker.poll_minutes`), `Resumer Interval (s)` (`resumer.interval_seconds`).
- **Dirty-Field Feedback & Save Flow**:
  - Modified rows display an amber left accent bar, a `was <original>` chip, and a single-field revert icon.
  - Top header retains the `Save Changes` primary button (sending `{ patch }` with only changed editable keys, preserving existing test behavior), while a floating bottom **Unsaved Changes Bar** appears whenever `Object.keys(editablePatch).length > 0` showing modified count, `Discard`, and `Save Changes`.
- **Protected Safety Settings Card (`dry_run`, `isolation.enabled`)**:
  - Visually separated by an amber warning border and lock badge.
  - Clicking `Edit Protected…` unlocks the switches and reveals the required audit reason input (`aria-label="Reason for protected change"`), confirmation checkbox, and `Save Protected Changes` button (`PUT config` with `{ patch, confirm: true, reason }`).
- **Collapsible Schema Rules (`config/schema`)**: Structured two-column monospace prefix badge list (`Editable Prefixes` vs `Protected Prefixes`) with raw schema toggle.
- **Visual Revision History Table (`config/revisions`)**:
  - Columns: `ID` (`#r.id`), `Time` (formatted timestamp + relative age), `Actor` (monospace `r.actor`), and `Changes` (`r.diff` rendered as per-key visual diff badges: `max_parallel:` `[4]` (rose strikethrough) `→` `[6]` (emerald)).

### 5.9 `Rework` (PR Rework Policy and Rejection Triage)

Consumes `GET /api/v1/rework/settings`, `GET /api/v1/prs?limit=50`, `PUT /api/v1/config`, and `POST /api/v1/problems/:id/rework/unlock`.

- **Rejection Status Summary Strip**: Renders `rework.data.rejections` counts (`pending`, `reworking`, `exhausted`, `reason_unknown`, etc.) as high-contrast KPI pills.
- **Service Policy Card**: Uses the shared grouped-settings form style (dirty indicators, Radix Switch for `Enabled`, Radix/native-compatible Selects for `Approval Mode`, `Rejection detection`, `Resubmit strategy`, numeric inputs for `Max submissions per problem` and `Rework poll minutes`, and `Save Rework Settings` button).
- **Tracked Rejections Table / Mobile Cards**:
  - Lists rejected PRs (`prs.items.filter(p => p.rejection != null)`).
  - Columns: `Problem` (`#/problems/:problem_id`), `PR` (`#pr_number` + `Details` trigger opening `PrDetailSheet`), `Status` (`StatusBadge`), `Category` (monospace tag), `Summary`, and `Unlock` button when `rejection.status === "exhausted"`.

---

## 6. Silent Polling, Error Resilience, and Interaction Guardrails

### 6.1 Stale-While-Revalidate Resource Hook (`useResource`)

Upgrades data fetching over `src/api/client.ts` without heavy external state libraries:

| State | Condition | UI Presentation |
|---|---|---|
| Initial Loading | `data === null && loading` | Layout-matched `<Skeleton />` blocks (no jumping spinners) |
| Ready & Fresh | `data !== null && !error` | Rendered data + Topbar `"Updated Xs ago"` |
| Silent Revalidating | `data !== null && loading` | Subtle refresh icon spin in Topbar; **existing DOM, scroll position, open disclosures, and selected round remain untouched** |
| Transient Control Fault (`503` / `504` / Network) with Prior Snapshot | `data !== null && error != null && status !== 401` | **Keep `data` rendered**; show amber Topbar strip `"Control channel temporarily unreachable (504 timeout) — showing snapshot from 22s ago [Retry]"` with backoff |
| Initial Load Error | `data === null && error != null` | Structured inline error card with diagnostic code/detail and `Retry` button |
| Session Expired (`401`) | `status === 401` | Clears `tlmc.session`, dispatches `tlmc:unauthorized`, transitions cleanly to `AuthGate` |

### 6.2 Confirmation Dialogs and Toast Feedback

- **Guarded Write Operations**:
  - `POST /api/v1/pause { level: "stop" }` → Radix `AlertDialog` confirmation.
  - `POST /api/v1/problems/:id/reset` → Destructive Radix `AlertDialog` confirmation (replaces `window.confirm`).
  - `POST /api/v1/submissions/:id/approve` → Radix `AlertDialog` confirmation displaying problem ID, task short UUID, round number, and current `dry_run` status.
  - `PUT /api/v1/config` (protected keys) → Requires explicit unlock, audit reason string, and confirmation checkbox.
- **Toast Notifications**: Every write operation emits a non-blocking toast (bottom-right on desktop, top-center on mobile) reporting success or `ApiError` (`code: detail`), alongside inline accessible `role="alert"` error banners on forms.

---

## 7. Responsive Breakpoints and Mobile (`< 768px`) Ergonomics

| Viewport Tier | Width | Navigation | Data Tables | Detail & Inspector Surfaces |
|---|---|---|---|---|
| **Desktop Console** | `>= 1280px` | Expanded `224px` sidebar (collapsible to `60px`) + full Top Telemetry Bar | Full multi-column precision tables | 65%/35% two-column `ProblemDetail`; vertical round rail + dual-pane `TaskDetail`; `560px` right `PrDetailSheet` |
| **Compact Desktop / Tablet** | `768px – 1279px` | Auto-collapsed `60px` icon rail (expandable) + compact Top Telemetry Bar | Full tables with horizontal overflow safety | Stacked `ProblemDetail` (statement/tabs above ops cards); dual-pane `TaskDetail`; `480px` right `PrDetailSheet` |
| **Mobile Operational** | `< 768px` | Compact Topbar (`☰` slide-out navigation drawer + `DRY RUN` mini pill + tap-to-switch `Pause` control) | Automatic degradation to `<MobileRecordCard>` summary cards (zero squinting/pinching) | Single-column `ProblemDetail`; horizontal scrollable round pills on `TaskDetail`; `90vh` bottom-sheet `PrDetailSheet`; `>= 44px` touch targets |

---

## 8. Modular Frontend Architecture and Build Compatibility

### 8.1 Directory Layout

```text
src/
  api/
    client.ts              # Existing fetch/auth/Bearer/runtime-config client (preserved)
    client.test.ts         # Existing API client unit tests
    useResource.ts         # SWR silent polling, request deduplication, 503/504 snapshot retention
  auth/
    token.ts               # localStorage token helpers (tlmc.session)
    AuthGate.tsx           # Redesigned access-key security terminal
    AuthGate.test.tsx      # AuthGate unit tests
  app/
    AppShell.tsx           # Collapsible sidebar + sticky Global Telemetry Bar + mobile drawer
    router.ts              # Hash path + hash query parameter parser & URL sync hook
    TelemetryContext.tsx   # Shared status + healthz polling & global Pause action controller
    ThemeContext.tsx       # dark / light / system theme controller (tlmc.theme)
  i18n/
    I18nContext.tsx        # en / zh-CN provider & t() helper (tlmc.locale, default "en")
    messages/
      en.ts                # Canonical English strings
      zh.ts                # Simplified Chinese strings
  components/
    ui/                    # Tailwind + Radix primitives (Button, Badge, Card, Dialog, AlertDialog,
                           # Sheet, Tabs, Switch, Tooltip, Toast, Skeleton, CopyButton, Pager)
    domain/
      StatusBadge.tsx      # Unified semantic badge taxonomy with bilingual enum support
      MarkdownMath.tsx     # Safe react-markdown + remark-math + rehype-katex renderer
      PrDetailSheet.tsx    # Shared cross-page PR slide-over / bottom-sheet inspector
      ResponsiveTable.tsx  # Desktop <table> + <768px <MobileRecordCard> adaptive container
  features/
    overview/              # OverviewPage, LifecycleFunnelBar, ActiveTasksTable, QuotaPanel
    problems/              # ProblemsPage, ProblemDetailPage, TriageDiagnosticsCard
    tasks/                 # TasksPage, TaskDetailPage, RoundPipelineInspector, ChecksMatrix, ReviewVerdictPane
    prs/                   # PullRequestsPage
    config/                # ConfigPage, UnsavedChangesBar, RevisionDiffTable
    rework/                # ReworkPage
  styles/
    tokens.css             # CSS custom properties (dark/light palettes, typography) & Tailwind v4 @import
  types.ts                 # Complete TypeScript contracts aligned 1:1 with backend queries.py
  App.tsx                  # Root providers (Theme, I18n, Toast, AuthGate, Telemetry, AppShell)
  main.tsx                 # Entrypoint importing tokens.css & katex.min.css
```

### 8.2 Curated Dependency Additions

- **Styling & Icons**: `tailwindcss` (v4), `@tailwindcss/vite`, `lucide-react`
- **Accessible Headless Primitives**: `@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`, `@radix-ui/react-tabs`, `@radix-ui/react-switch`, `@radix-ui/react-tooltip`, `@radix-ui/react-toast`
- **Math & Markdown Rendering**: `react-markdown`, `remark-math`, `rehype-katex`, `katex`
- **Self-Hosted Fonts**: `@fontsource-variable/geist`, `@fontsource-variable/jetbrains-mono`

### 8.3 Docker, Nginx, and Test Suite Compatibility

1. **Zero Dockerfile Breakage**: Using `@tailwindcss/vite` inside `vite.config.ts` and `@import "tailwindcss";` inside `src/styles/tokens.css` avoids introducing root-level PostCSS/Tailwind config files outside the paths already copied by `Dockerfile` (`COPY index.html tsconfig.json vite.config.ts ./` and `COPY src ./src`).
2. **Immutable Asset Caching**: Self-hosted `.woff2` fonts (`Geist`, `JetBrains Mono`, `KaTeX_*`) compile into `dist/assets/` with content hashes, aligning with Nginx `location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }`.
3. **Runtime `/config.js` & Cross-Origin Support**: `window.__TLMC_CONFIG__.apiBaseUrl` and `VITE_API_BASE` resolution in `src/api/client.ts` remain untouched.
4. **Vitest Contract Continuity**: Defaulting `I18nProvider` to `"en"` and preserving accessible labels (`aria-label="Access key"`, `Unlock`, `aria-label="Primary"`, `Problems`, `Pull Requests`, `Config`, `Rework`, `Log out`, `Local status`, `Max Parallel Workers`, `Save Changes`, `Rejection detection`, `Resubmit strategy`, `Unlock`) keeps existing unit tests valid while adding dedicated component tests for:
   - Hash query parameter synchronization and debounced search;
   - Silent background polling and `503`/`504` stale-snapshot retention;
   - KaTeX conjecture rendering and XSS-safe Markdown handling;
   - Structured `check_result`, `review_verdict`, `triage_notes`, `quota` (`single_account` & `managed`), and `config_revisions.diff` views;
   - Bilingual `en` / `zh-CN` switching and Radix confirmation dialogs.

---

## 9. Complete API-to-UI and TypeScript Alignment Matrix

Every endpoint below already exists in `dashboard/facade.py` and `tlmc/control/{queries,actions}.py`. No new backend routes or payload changes are introduced; previously unrendered response fields are brought into `src/types.ts` and structured UI components.

| HTTP Endpoint | Poll / Trigger | Previously Omitted or Raw-JSON Fields Now Surfaced | Target Redesigned Component(s) |
|---|---|---|---|
| `GET /healthz` | `30s` silent poll (+ `AuthGate` mount) | `postgres.ok`, `redis.ok`, `timestamp_utc` only shown inside `Overview` | `AuthGate` footer reachability dot; sticky `GlobalTelemetryBar` probe pill |
| `POST /api/auth/login` | Submit on `AuthGate` | Password visibility toggle & distinct `401` / `429` / `503` recovery guidance | `AuthGate` |
| `GET /api/auth/me` | App mount | Session check skeleton | `AuthGate` |
| `POST /api/auth/logout` | Sidebar footer button | — | `AppShell` sidebar footer |
| `GET /api/v1/status` | `10s` shared silent poll | `config_pause` vs `redis_pause` comparison; proportional status distribution | `GlobalTelemetryBar`, `LifecycleFunnelBar`, `ActiveTasksTable` |
| `GET /api/v1/quota` | `30s` silent poll on `Overview` | `roles[*].readings[]` (`window`, `remaining`, `reset_at`); entire `accounts[]` pool (`active_leases`, `max_concurrent`, `day_tokens`, `daily_token_limit`, `week_tokens`, `weekly_token_limit`, `readings[]`) in `managed` mode | `QuotaPanel` (`SingleAccountQuotaGrid` / `ManagedAccountMatrix`) |
| `GET /api/v1/problems` | Filter / page change (`300ms` debounced `q`) | `foreign_open_prs` count badge, `triage_notes.likely_false` flag, `last_synced_at`, `first_solver` tooltip | `ProblemsPage` (`ResponsiveTable`) |
| `GET /api/v1/problems/:id` | Route mount / manual refresh | KaTeX rendering of `statement_md`; structured `triage_notes` (`well_defined`, `likely_false`, `est_difficulty`, `small_counterexample_hint`); `foreign_open_prs` warning card; `tasks[]` tab (previously completely omitted); `rejections[*].action_items[]` | `ProblemDetailPage`, `MarkdownMath`, `TriageDiagnosticsCard`, `PrDetailSheet` |
| `GET /api/v1/tasks` | `15s` silent poll | `prover_provider`, `crash_count`, `pause_reason`, `created_at` / `finished_at` elapsed duration | `TasksPage` (`ResponsiveTable`) |
| `GET /api/v1/tasks/:id` | `15s` silent poll | `submission` pill (`id`, `pr_number`, `pr_state`, `branch`); `resume_stage` & `resume_after`; `crash_count`; structured 6-item `check_result` matrix + build logs; structured `review_verdict` 4-gate pills + graded `ReviewIssue` cards; structured `events[]` key-value chips | `TaskDetailPage`, `RoundPipelineInspector`, `ChecksMatrix`, `ReviewVerdictPane` |
| `GET /api/v1/prs` | Filter / page change | `branch` copy chip, `merged_at` / `closed_at` / `created_at` timestamps | `PullRequestsPage` (`ResponsiveTable`) |
| `GET /api/v1/prs/:id` | `Details` drawer open (`?inspect=:id`) | `commit_sha`, `submission_dir`, `branch`, `history[]` (multi-attempt timeline across sibling submissions), Markdown-rendered `pr_comments[]`, inline `Unlock Rework` CTA when `exhausted` | `PrDetailSheet` (reused across `PullRequests`, `ProblemDetail`, `TaskDetail`, `Rework`) |
| `GET /api/v1/config` | Page mount / post-save | 5-domain semantic grouping, per-field dirty indicator (`was <orig>`) & floating unsaved bar | `ConfigPage`, `UnsavedChangesBar` |
| `GET /api/v1/config/schema` | Page mount | Structured two-column `editable` vs `protected` prefix chips | `ConfigPage` |
| `GET /api/v1/config/revisions` | Page mount / post-save | Visual rose-to-emerald `[old] → [new]` diff chips parsed from `diff` JSON | `RevisionDiffTable` |
| `GET /api/v1/rework/settings` | Page mount / post-save | Rejection status KPI summary strip + shared dirty-tracking policy form | `ReworkPage` |
| `POST /api/v1/pause` | Topbar segmented control | Radix `AlertDialog` guard on `level: "stop"` + toast feedback | `GlobalTelemetryBar` |
| `POST /api/v1/problems/:id/reset` | `Reset Problem` button | Destructive Radix `AlertDialog` replacing `window.confirm` + toast feedback | `ProblemDetailPage` |
| `POST /api/v1/problems/:id/rework/unlock` | `Unlock Rework` / `Unlock` | Radix confirmation dialog supporting optional explicit `{ limit }` override + toast | `ProblemDetailPage`, `ReworkPage`, `PrDetailSheet` |
| `PUT /api/v1/problems/:id/rework/limit` | `Save Limit` button | Clear feedback distinguishing custom numeric override vs `null` global default | `ProblemDetailPage` |
| `POST /api/v1/submissions/:id/approve` | `Approve Submission` CTA | Radix confirmation dialog summarizing problem, round, and `dry_run` mode + toast | `TaskDetailPage` |
| `PUT /api/v1/config` | `Save Changes` / `Save Protected` / `Save Rework` | Optional diff preview before commit + toast feedback | `ConfigPage`, `ReworkPage` |

### `src/types.ts` Additions Required (Strictly Matching Existing Backend Responses)

- `QuotaPayload["accounts"][number]`: add optional `day_tokens?: number`, `daily_token_limit?: number | null`, `week_tokens?: number`, `weekly_token_limit?: number | null`.
- `TriageNotes`: type structured fields `{ id?: string; well_defined?: boolean; likely_false?: boolean; small_counterexample_hint?: string; est_difficulty?: "easy" | "medium" | "hard" | "very_hard"; score?: number; agent_run_id?: number; missing?: boolean } & Record<string, unknown>`.
- `DeterministicCheckResult`: `{ ok: boolean; items: Array<{ name: string; ok: boolean; detail: string }> }`.
- `ReviewerVerdict`: `{ pass?: boolean; passed?: boolean; compiled: boolean; semantic_match: boolean; format_ok: boolean; summary?: string; issues?: Array<{ severity: "blocker" | "major" | "minor"; location: string; description: string; fix_hint?: string }> }`.
- `ForeignOpenPr`: `{ number?: number; url?: string; author?: string; title?: string } & Record<string, unknown>`.
