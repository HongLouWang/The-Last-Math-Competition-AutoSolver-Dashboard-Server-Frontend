# TLMC AutoSolver Dashboard Frontend

[中文版](./README.zh-CN.md) | [Architecture Wiki](https://honglouwang.github.io/The-Last-Math-Competition-AutoSolver/dashboard-frontend/) ([GitHub Markdown](https://github.com/HongLouWang/The-Last-Math-Competition-AutoSolver/blob/main/docs/wiki/dashboard-frontend/index.md)) | [Full-Stack Wiki](https://honglouwang.github.io/The-Last-Math-Competition-AutoSolver/fullstack/)

React + TypeScript + Vite web frontend for **[TLMC AutoSolver](https://github.com/HongLouWang/The-Last-Math-Competition-AutoSolver)**, an unofficial pipeline for [The Last Math Competition](https://github.com/RSI-Labs/The-Last-Math-Competition).

> **Disclaimer:** This project is not affiliated with, endorsed by, or maintained by RSI-Labs. Please respect the competition rules and the terms of service of any third-party AI provider or platform you connect.

Designed to deploy and run independently via Docker (`nginx:1.27-alpine`, unprivileged UID `1000`), while seamlessly connecting to the Django Dashboard Server backend when present.

## Local Development

```bash
npm install
npm test
npm run build
npm run dev
```

By default, Vite dev server listens on `http://127.0.0.1:5173` and proxies `/api` and `/healthz` to `http://127.0.0.1:8011`.

## Standalone Docker Deployment

Run the frontend container independently of the parent AutoSolver or Dashboard Server repositories:

```bash
docker compose up -d --build
curl -fsS http://127.0.0.1:8012/frontend-healthz
```

Runtime environment variables (injected into `/config.js` and Nginx at container startup):

- `FRONTEND_HOST`: bind address inside container (default `127.0.0.1`, overridden to `0.0.0.0` in `compose.yaml`).
- `FRONTEND_PORT`: listen port (default `8012`).
- `FRONTEND_API_BASE_URL`: optional external API origin (default `""` for same-origin `/healthz` and `/api/`).
- `FRONTEND_BACKEND_UPSTREAM`: optional upstream URL (e.g., `http://host.docker.internal:8011`) if you want Nginx inside the standalone frontend container to proxy `/api/` and `/healthz` directly without Apache.

## Host Docker + Apache Deployment

1. Prepare the host Compose directory:
   ```bash
   mkdir -p /opt/tlmc-dashboard-frontend
   cp deploy/docker/compose.host.yaml \
      /opt/tlmc-dashboard-frontend/docker-compose.yml
   ```
2. Build and start the container (Nginx binds strictly to `127.0.0.1:8012`):
   ```bash
   cd /opt/tlmc-dashboard-frontend
   docker compose up -d --build
   ```
3. Configure Apache on dedicated port `8080` using `deploy/apache/tlmc-dashboard.conf.example` so `/`, `/assets/*`, and `/config.js` route to `127.0.0.1:8012`, while `/api/`, `/healthz`, and `/static/` route to the Django backend (`127.0.0.1:8011` and `/var/www/tlmc-dashboard-static/`).

## Access Key Gate & Cross-Origin API Configuration

- On first visit, the frontend blocks all views behind an access-key unlock screen. After `POST /api/auth/login`
  succeeds, the opaque session token is stored in `localStorage` (`tlmc.session`) and sent as
  `Authorization: Bearer <token>` to `/api/v1/*`.
- For cross-origin deployments, set `VITE_API_BASE` at build time (see `.env.example`) or inject
  `window.__TLMC_CONFIG__ = { apiBaseUrl: "https://dashboard-api.example.com" }` in `/config.js`.
- All PR tracking, rejection detection, reason summarization, and rework execution run inside AutoSolver; the
  frontend only displays status and triggers allow-listed actions.

## Key Views & Capabilities

- **Monitor Views:**
  - `Overview` (`#/`): KPIs, problem lifecycle funnel, active tasks, unified managed inference quota/USD spend pool, and recent activity.
  - `Problems` & `ProblemDetail` (`#/problems`): Markdown + KaTeX conjecture rendering, triage notes, foreign open PR badges, and `UNPROVABLE.md` inspection.
  - `Tasks` & `TaskDetail` (`#/tasks`): Round pipeline inspector, 6-item deterministic check matrix, graded AI review verdicts, artifact explorer with in-browser `report.pdf` viewer (authenticated Blob URL), live-polling `AgentRunTraceSheet` with 6-bucket token/cache (`30m`/`12h` cache-write) and `$cost_usd` breakdowns, and optional operator `Pin / Unpin` debugging.
  - `Pull Requests` (`#/prs`), `Context` (`#/context` full-text search over archived agent steps), and `Activity` (`#/activity` live events & audit logs).
- **Control Views:**
  - `AI & Routing` (`#/routing`, legacy `#/accounts` auto-redirects): 4-tab workbench covering **Providers & Models** (5 built-in subscription providers + custom/preset metered API providers, `/models` discovery, 6-rate USD pricing editor), **Accounts** (inference-only credentials, headless CLI OAuth terminal, quota floors or USD budgets, connection testing), **Profiles** (reusable `coding_agent` + `provider` + `model` + `thinking_effort` presets), and **Role Routing** (`triage`, `prover`, `reviewer`, `rework` ordered chains & redacted topology import/export).
  - `GitHub` (`#/github`): Dedicated GitHub PAT pool for `sync` and `submit`, fork configuration, rate-limit tracking, and live PAT testing.
  - `Rework` (`#/rework`), `System` (`#/system` daemon heartbeats, Redis watermarks, sync history, session revocation), and slimmed `Config` (`#/config` static daemon/safety/isolation knobs with protected audit confirmation & revision diffs).

## Theme, Localization & Self-Hosted Assets

- **Three-State Theme (`tlmc.theme`)**: Supports Dark Carbon (default), Light Academic Paper, and System
  (`prefers-color-scheme`) modes via the sidebar/AuthGate theme switcher, persisted in `localStorage` under
  `tlmc.theme` and initialized before first paint in `index.html`.
- **Bilingual UI (`tlmc.locale`)**: Built-in English (`en`, default) and Simplified Chinese (`zh`) toggle persisted
  in `localStorage` under `tlmc.locale`, preserving canonical technical enum names and dotted configuration paths.
- **Zero-CDN Self-Hosted Assets**: UI sans (`Geist Variable`), monospace (`JetBrains Mono Variable`), and math
  typesetting (`KaTeX`) fonts and stylesheets are bundled locally by Vite into `dist/assets/*.woff2` with zero
  external CDN requests.

## License

This project is licensed under the [GNU General Public License v3.0 (GPL-3.0)](./LICENSE).
