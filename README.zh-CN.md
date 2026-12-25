# TLMC AutoSolver Dashboard Frontend

[English](./README.md)

面向 **The Last Math Competition AutoSolver Dashboard** 的 React + TypeScript + Vite Web 前端。

支持通过 Docker（`nginx:1.27-alpine`，非特权 UID `1000`）独立部署运行，同时可无缝对接 Django Dashboard Server 后端。

## 本地开发

```bash
npm install
npm test
npm run build
npm run dev
```

默认情况下，Vite 开发服务器监听 `http://127.0.0.1:5173`，并将 `/api` 与 `/healthz` 代理至 `http://127.0.0.1:8011`。

## 独立 Docker 部署

可独立于父仓库 AutoSolver 或 Dashboard Server 单独运行前端容器：

```bash
docker compose up -d --build
curl -fsS http://127.0.0.1:8012/frontend-healthz
```

运行时环境变量（容器启动时自动注入 `/config.js` 与 Nginx 配置）：

- `FRONTEND_HOST`：容器内监听地址（默认 `127.0.0.1`，在 `compose.yaml` 中覆盖为 `0.0.0.0`）。
- `FRONTEND_PORT`：监听端口（默认 `8012`）。
- `FRONTEND_API_BASE_URL`：可选外部 API 源地址（默认 `""`，使用同源 `/healthz` 与 `/api/`）。
- `FRONTEND_BACKEND_UPSTREAM`：可选上游地址（例如 `http://host.docker.internal:8011`），用于在不使用 Apache 时让独立前端容器内的 Nginx 直接反代 `/api/` 与 `/healthz`。

## 宿主机 Docker + Apache 部署

1. 准备宿主机 Compose 目录：
   ```bash
   mkdir -p /opt/the-last-math-competition-autosolver-dashboard-server-frontend
   cp deploy/docker/compose.host.yaml \
      /opt/the-last-math-competition-autosolver-dashboard-server-frontend/docker-compose.yml
   ```
2. 构建并启动容器（Nginx 严格绑定 `127.0.0.1:8012`）：
   ```bash
   cd /opt/the-last-math-competition-autosolver-dashboard-server-frontend
   docker compose up -d --build
   ```
3. 使用 `deploy/apache/tlmc-dashboard.conf.example` 在专用端口 `8080` 配置 Apache，将 `/`、`/assets/*`、`/config.js` 路由至 `127.0.0.1:8012`，并将 `/api/`、`/healthz`、`/static/` 路由至 Django 后端（`127.0.0.1:8011` 与 `/var/www/tlmc-dashboard-static/`）。

## 访问密钥门禁与跨域 API 配置

- 首次访问时，前端会在访问密钥解锁页面拦截所有视图。通过 `POST /api/auth/login` 验证后，不透明会话令牌会保存在 `localStorage`（`tlmc.session`），并以 `Authorization: Bearer <token>` 请求 `/api/v1/*`。
- 跨域部署时，可在构建期设置 `VITE_API_BASE`（见 `.env.example`），或在 `/config.js` 中注入 `window.__TLMC_CONFIG__ = { apiBaseUrl: "https://dashboard-api.example.com" }`。
- 所有 PR 跟踪、拒稿检测、原因汇总与返工执行均在 AutoSolver 内部完成；前端仅负责展示状态和触发白名单动作。

## 主题、本地化与自托管静态资源

- **三态主题（`tlmc.theme`）**：通过侧边栏 / AuthGate 切换器支持深色碳黑（Dark Carbon，默认）、浅色学术纸张（Light Academic Paper）与跟随系统（`prefers-color-scheme`），持久化于 `localStorage` 的 `tlmc.theme` 并在 `index.html` 首帧绘制前初始化。
- **双语界面（`tlmc.locale`）**：内置英文（`en`，默认）与简体中文（`zh`）切换，持久化于 `localStorage` 的 `tlmc.locale`，同时保留规范的技术枚举名与点分配置路径。
- **零外部 CDN 自托管资源**：无衬线字体（`Geist Variable`）、等宽字体（`JetBrains Mono Variable`）与数学公式排版（`KaTeX`）字体和样式均由 Vite 本地打包至 `dist/assets/*.woff2`，零外部 CDN 请求。
