# TLMC AutoSolver Dashboard Frontend

[English](./README.md) | [架构百科 Wiki](https://honglouwang.github.io/The-Last-Math-Competition-AutoSolver/zh/dashboard-frontend/)（[仓库 Markdown 版](https://github.com/HongLouWang/The-Last-Math-Competition-AutoSolver/blob/main/docs/wiki/zh/dashboard-frontend/index.md)） | [全栈统一架构 Wiki](https://honglouwang.github.io/The-Last-Math-Competition-AutoSolver/zh/fullstack/)

面向非官方项目 **[TLMC AutoSolver](https://github.com/HongLouWang/The-Last-Math-Competition-AutoSolver)**（[The Last Math Competition](https://github.com/RSI-Labs/The-Last-Math-Competition)）的 React + TypeScript + Vite Web 控制台前端。

> **免责声明**：本项目与 RSI-Labs 无任何隶属、赞助或官方合作关系。请遵守比赛规则以及你所接入的各第三方 AI 服务商或平台的服务条款。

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
   mkdir -p /opt/tlmc-dashboard-frontend
   cp deploy/docker/compose.host.yaml \
      /opt/tlmc-dashboard-frontend/docker-compose.yml
   ```
2. 构建并启动容器（Nginx 严格绑定 `127.0.0.1:8012`）：
   ```bash
   cd /opt/tlmc-dashboard-frontend
   docker compose up -d --build
   ```
3. 使用 `deploy/apache/tlmc-dashboard.conf.example` 在专用端口 `8080` 配置 Apache，将 `/`、`/assets/*`、`/config.js` 路由至 `127.0.0.1:8012`，并将 `/api/`、`/healthz`、`/static/` 路由至 Django 后端（`127.0.0.1:8011` 与 `/var/www/tlmc-dashboard-static/`）。

## 访问密钥门禁与跨域 API 配置

- 首次访问时，前端会在访问密钥解锁页面拦截所有视图。通过 `POST /api/auth/login` 验证后，不透明会话令牌会保存在 `localStorage`（`tlmc.session`），并以 `Authorization: Bearer <token>` 请求 `/api/v1/*`。
- 跨域部署时，可在构建期设置 `VITE_API_BASE`（见 `.env.example`），或在 `/config.js` 中注入 `window.__TLMC_CONFIG__ = { apiBaseUrl: "https://dashboard-api.example.com" }`。
- 所有 PR 跟踪、拒稿检测、原因汇总与返工执行均在 AutoSolver 内部完成；前端仅负责展示状态和触发白名单动作。

## 核心功能视图

- **监控视图：**
  - `Overview`（`#/`）：核心 KPI、题目生命周期漏斗、活跃任务、统一托管推理额度/美元花费池与近期动态。
  - `Problems` 与 `ProblemDetail`（`#/problems`）：Markdown + KaTeX 数学公式渲染、Triage 评估备注、外部开放 PR 提示与 `UNPROVABLE.md` 查看。
  - `Tasks` 与 `TaskDetail`（`#/tasks`）：轮次流水线检视、6 项确定性校验矩阵、分级 AI 评审结论、产物浏览器与浏览器内 `report.pdf` 预览（鉴权 Blob URL）、自动轮询的 `AgentRunTraceSheet`（含 6 维 Token / `30m`/`12h` 缓存写入与美元花费 `cost_usd` 明细）以及排障用任务 `Pin / Unpin`。
  - `Pull Requests`（`#/prs`）、`Context`（`#/context` 归档 Agent 步骤全文检索）与 `Activity`（`#/activity` 实时事件流与审计日志）。
- **控制视图：**
  - `AI & Routing`（`#/routing`，旧 `#/accounts` 自动跳转）：四页签联动工作台，涵盖 **Providers & Models**（5 个内置订阅源 + 自定义/预设按量 API 供应商、`/models` 自动探测、6 项美元单价编辑）、**Accounts**（纯推理账号、无头 CLI OAuth 登录终端、配额保护线或美元预算、连通性测试）、**Profiles**（可复用 `coding_agent` + `provider` + `model` + `thinking_effort` 预设）与 **Role Routing**（`triage`、`prover`、`reviewer`、`rework` 有序主备链及脱敏拓扑导入导出）。
  - `GitHub`（`#/github`）：独立 GitHub PAT 凭据池（`sync`/`submit` 权限、Fork 目标配置、每小时限流监控与 PAT 连通性测试）。
  - `Rework`（`#/rework`）、`System`（`#/system` 守护进程心跳、Redis 水位线、同步历史与会话吊销）与瘦身版 `Config`（`#/config` 纯静态系统/安全隔离参数，带受保护项审计确认与历史差异对比）。

## 主题、本地化与自托管静态资源

- **三态主题（`tlmc.theme`）**：通过侧边栏 / AuthGate 切换器支持深色碳黑（Dark Carbon，默认）、浅色学术纸张（Light Academic Paper）与跟随系统（`prefers-color-scheme`），持久化于 `localStorage` 的 `tlmc.theme` 并在 `index.html` 首帧绘制前初始化。
- **双语界面（`tlmc.locale`）**：内置英文（`en`，默认）与简体中文（`zh`）切换，持久化于 `localStorage` 的 `tlmc.locale`，同时保留规范的技术枚举名与点分配置路径。
- **零外部 CDN 自托管资源**：无衬线字体（`Geist Variable`）、等宽字体（`JetBrains Mono Variable`）与数学公式排版（`KaTeX`）字体和样式均由 Vite 本地打包至 `dist/assets/*.woff2`，零外部 CDN 请求。

## 开源协议

本项目基于 [GNU General Public License v3.0 (GPL-3.0)](./LICENSE) 协议开源。
