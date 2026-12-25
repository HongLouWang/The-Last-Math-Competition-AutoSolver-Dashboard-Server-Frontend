# TLMC AutoSolver Dashboard Frontend

[中文版](./README.zh-CN.md)

React + TypeScript + Vite web frontend for **The Last Math Competition AutoSolver Dashboard**.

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
   mkdir -p /opt/the-last-math-competition-autosolver-dashboard-server-frontend
   cp deploy/docker/compose.host.yaml \
      /opt/the-last-math-competition-autosolver-dashboard-server-frontend/docker-compose.yml
   ```
2. Build and start the container (Nginx binds strictly to `127.0.0.1:8012`):
   ```bash
   cd /opt/the-last-math-competition-autosolver-dashboard-server-frontend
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

## Theme, Localization & Self-Hosted Assets

- **Three-State Theme (`tlmc.theme`)**: Supports Dark Carbon (default), Light Academic Paper, and System
  (`prefers-color-scheme`) modes via the sidebar/AuthGate theme switcher, persisted in `localStorage` under
  `tlmc.theme` and initialized before first paint in `index.html`.
- **Bilingual UI (`tlmc.locale`)**: Built-in English (`en`, default) and Simplified Chinese (`zh`) toggle persisted
  in `localStorage` under `tlmc.locale`, preserving canonical technical enum names and dotted configuration paths.
- **Zero-CDN Self-Hosted Assets**: UI sans (`Geist Variable`), monospace (`JetBrains Mono Variable`), and math
  typesetting (`KaTeX`) fonts and stylesheets are bundled locally by Vite into `dist/assets/*.woff2` with zero
  external CDN requests.
