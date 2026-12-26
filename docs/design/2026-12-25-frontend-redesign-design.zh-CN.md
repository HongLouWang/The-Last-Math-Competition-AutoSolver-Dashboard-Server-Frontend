# TLMC AutoSolver Dashboard 前端 — 重构设计规范

[English](./2026-12-25-frontend-redesign-design.md)

> **演进说明：** 本文档定义的设计系统、全局遥测栏、主题/国际化引擎以及核心监控视图均继续沿用。原有的 `Accounts` 和 `Config` 页面随后已在父仓库的 `docs/design/2026-12-26-unified-ai-routing-and-account-design.md` 中演进为四标签页 `AI & Routing` 工作台（`#/routing`）、独立的 `GitHub` 视图（`#/github`）以及精简后的 `Config` 视图。

- **状态**：已批准的设计规范（2026-12-25）
- **范围**：`tlmc-autosolver-dashboard-frontend` 的前端 UI/UX、设计系统、信息架构、双语本地化及内部组件架构
- **后端影响**：**零** — 与 `The-Last-Math-Competition-AutoSolver-Dashboard-Server` 暴露的现有 `/healthz`、`/api/auth/*` 及 `/api/v1/*` 接口保持 100% 兼容

---

## 1. 目标与非目标

### 1.1 目标

1. **精密科学控制台视觉风格**：用高对比度、精细细线的工程控制台美学替换最初通用的毛玻璃（glassmorphism）CSS 脚手架，专为监控自动化 Lean 4 形式化证明、LaTeX 报告校验、独立 AI 审查以及上游 Pull Request 量身定制。
2. **充分利用现有 API 响应载荷**：消除原始的 `<pre>{JSON.stringify(...)}</pre>` 转储输出，将现有 API 接口已返回但初始 UI 遗漏的高价值字段结构化呈现出来（多账号配额池与时间窗口读数、题目关联任务列表、外部未关闭 PR 警告、结构化分诊笔记、6 步确定性校验矩阵、分级 AI 审查问题、PR 重提交历史链，以及可视化的配置修订前后对比 diff）。
3. **常驻全局遥测与受保护的运维控制**：在每个界面中保持 `effective_pause`、`dry_run` 安全状态、后端/Redis 健康状况及轮询新鲜度可见且可操作，同时为高影响写操作包裹无障碍确认对话框与 Toast 反馈。
4. **桌面端优先精度与移动端运维就绪**：在桌面显示器（`>= 1280px`）上优化宽屏数据表格、分栏猜想阅读器与右侧抽屉检视，同时在手机端（`< 768px`）优雅降级为结构化摘要卡片、紧凑遥测控件与底部弹出面板，便于远程监控与紧急处置。
5. **内置英文 / 中文（`en` / `zh-CN`）切换**：默认使用英文（遵循仓库规范及现有测试契约），同时提供即时生效并持久化的双语切换开关，翻译界面文案但不遮蔽底层协议枚举或点分配置键名。
6. **零 CDN 自托管可靠性与优雅故障降级**：将所有 UI 字体、等宽字体及 KaTeX 数学资源本地打包至 Vite `/assets/*` 目录，并在遇到瞬态 `503` / `504` Redis 控制通道超时时保留最近一次有效 UI 数据快照，同时展示琥珀色通道降级横幅。

### 1.2 非目标

- 修改 Django 后端视图、`facade.py` 白名单路由、认证/会话语义，或 `tlmc run control` 的 Redis Streams RPC 协议。
- 引入新的写操作（例如强杀活跃 worker、强制状态跃迁，或编辑 `SK/sk.json` 中的密钥）。
- 在本次重构阶段接入超出当前前端能力范围的未调用后端接口或查询参数（如全局 `GET /api/v1/events` 或 `max_triage`）。

---

## 2. 视觉识别与设计系统

### 2.1 美学原则

- **界面层次纪律**：扁平、分层的建筑感界面，由 `1px` 细线边框分隔。移除 `backdrop-filter: blur(...)`、装饰性径向光晕以及营销风格的 Hero 眉标胶囊。
- **高信噪比**：中性碳黑/锌灰框架将视觉色彩严格保留给语义信号（安全模式 `DRY RUN`、待审批 `READY_TO_SUBMIT`、失败的确定性校验、配额耗尽及破坏性操作）。
- **严格表格对齐**：所有标识符、计数器、评分、配额百分比、轮次编号及时间戳均采用等宽字体并启用 `font-variant-numeric: tabular-nums`，使纵向数据列一目了然。

### 2.2 三态主题系统（`dark` | `light` | `system`）

主题偏好保存在 `localStorage` 的 `tlmc.theme` 键下（默认：`"dark"`）。`index.html` 中的内联引导脚本会在 React 水合之前将 `"dark"` / `"light"` / `"system"`（`prefers-color-scheme`）解析并写入 `document.documentElement.dataset.theme`，以防止未样式化主题闪烁（FOUT）。

#### 核心色彩 Token

| 语义 Token | 暗色控制台（默认） | 亮色学术纸面 | 用途 |
|---|---|---|---|
| `--bg-canvas` | `#09090b` | `#fafafa` | 应用根背景 |
| `--bg-sidebar` | `#0c0c0f` | `#f4f4f5` | 导航侧边栏与窄轨背景 |
| `--bg-surface` | `#121215` | `#ffffff` | 主面板、表格、表单、抽屉 |
| `--bg-elevated` | `#18181b` | `#f4f4f5` | 悬停行、当前导航项、代码/日志槽 |
| `--bg-overlay` | `rgba(9, 9, 11, 0.72)` | `rgba(9, 9, 11, 0.40)` | 模态框与侧滑抽屉遮罩层 |
| `--border-subtle` | `#27272a` | `#e4e4e7` | 标准 `1px` 面板、单元格及输入框分隔线 |
| `--border-strong` | `#3f3f46` | `#d4d4d8` | 聚焦控件、激活卡片、抽屉边缘 |
| `--fg-primary` | `#fafafa` | `#09090b` | 主文本、标题、关键指标 |
| `--fg-secondary` | `#a1a1aa` | `#52525b` | 表格元数据、次级标签、正文 |
| `--fg-muted` | `#71717a` | `#71717a` | 占位符、禁用控件、弱化说明 |
| `--accent-primary` | `#10b981` | `#059669` | 主要正向操作（`Approve`、`Save`）、健康脉冲 |
| `--accent-info` | `#0ea5e9` | `#0284c7` | 激活链接、选中时间线节点、信息标签 |
| `--status-ok-bg / fg` | `rgba(16,185,129,0.14)` / `#34d399` | `#ecfdf5` / `#065f46` | `merged`、`ok`、`none`、`SUBMITTED`、`available`、`active` |
| `--status-info-bg / fg` | `rgba(14,165,233,0.14)` / `#38bdf8` | `#f0f9ff` / `#075985` | `PROVING`、`CHECKING`、`REVIEWING`、`QUEUED`、`in_progress`、`open` |
| `--status-ready-bg / fg` | `rgba(16,185,129,0.22)` / `#6ee7b7` | `#d1fae5` / `#047857` | `READY_TO_SUBMIT`、`ready_to_submit`（可操作高亮） |
| `--status-warn-bg / fg` | `rgba(245,158,11,0.16)` / `#fbbf24` | `#fffbeb` / `#92400e` | `DRY RUN`、`drain`、`PAUSED_QUOTA`、`PAUSED_MANUAL`、`reworking`、`pending` |
| `--status-err-bg / fg` | `rgba(239,68,68,0.16)` / `#f87171` | `#fef2f2` / `#991b1b` | `stop`、`CRASHED`、`FAILED_*`、`ABORTED`、`exhausted`、`resubmit_exhausted`、`closed` |
| `--status-muted-bg / fg` | `#27272a` / `#a1a1aa` | `#e4e4e7` / `#52525b` | `UNPROVABLE`、`unprovable`、`solved_upstream`、`superseded` |

### 2.3 排版与自托管字体栈

所有 Web 字体及 KaTeX 样式表/字体均作为 npm 依赖（`@fontsource-variable/geist`、`@fontsource-variable/jetbrains-mono`、`katex`）打包，由 Vite 输出带内容指纹的 `.woff2` 文件至 `/assets/`。禁止向 Google Fonts 或公共 CDN 发起任何外部请求。

- **UI 无衬线字体（`--font-sans`）**：`"Geist Variable", "Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", sans-serif`
- **技术等宽字体（`--font-mono`）**：`"JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`，配合 `font-variant-numeric: tabular-nums`
- **数学排版**：在 `.conjecture-prose` 中使用 KaTeX Computer Modern（`katex.min.css`）

#### 明确字号层级

| 角色 | 字号 / 行高 | 字重 | 字体族 | 用途 |
|---|---|---|---|---|
| 页面标题 | `20px / 28px`（`1.25rem`） | `600` | `--font-sans`（实体 ID 使用 `--font-mono`） | 视图顶部标题（`Problem 00000000042`） |
| 分区标题 | `14px / 20px`（`0.875rem`） | `600` | `--font-sans` | 面板标题（`Deterministic Checks`、`Quota`） |
| KPI 关键数值 | `24px / 30px`（`1.5rem`） | `600` | `--font-mono` | Overview 与 Rework 汇总计数器 |
| 正文 / 猜想陈述 | `14px / 22px`（`0.875rem`） | `400` | `--font-sans` + KaTeX | 题目陈述正文、PR 评论、审查摘要 |
| 表格单元格 / 表单行 | `13px / 18px`（`0.8125rem`） | `400–500` | `--font-sans` / `--font-mono` | 数据表格行、配置标签、输入框 |
| 控件 / 按钮 / 标签页 | `13px / 18px`（`0.8125rem`） | `500` | `--font-sans` | 按钮、分段控件、下拉选择器 |
| 表头 / 眉标 | `11px / 16px`（`0.6875rem`） | `600` | `--font-sans`（大写，字距 `+0.04em`） | 侧边栏分组标题、表格 `<th>` 表头 |
| 徽章 / 等宽芯片 | `12px / 16px`（`0.75rem`） | `500` | `--font-mono` | `StatusBadge`、UUID、分支名、Diff 芯片 |

---

## 3. 双语本地化（`i18n`）

- **实现方式**：通过 `<I18nProvider>` 与 `useI18n()` 暴露编译期类型安全的词典（`src/i18n/messages/en.ts` 与 `src/i18n/messages/zh.ts`），无需引入笨重的运行时国际化框架。
- **默认值与持久化**：当 `localStorage.getItem("tlmc.locale")` 未设置时默认为 `"en"`，确保与现有英文单元测试及仓库文档完全兼容。切换 `EN | 中文` 后界面立即更新并持久化至 `localStorage`。
- **技术术语保真规则**：
  - `"en"` 模式：标准简洁的英文标签（`Problems`、`Pull Requests`、`Max Parallel Workers`、`READY_TO_SUBMIT`）。
  - `"zh"` 模式：导航、标题、辅助说明、模态提示、空状态及 Toast 消息渲染为中文（`题目与分诊`、`拉取请求`、`最大并发工作进程`），同时对协议枚举与点分配置键保留无歧义的技术映射：
    - 状态徽章在宽屏上下文中并排展示中文含义与规范枚举（例如 `待审批 · READY_TO_SUBMIT`），或在紧凑胶囊中显示中文并通过 tooltip/子标签关联原枚举（例如 `待审批` 配合 `title="READY_TO_SUBMIT"`）。
    - 配置行始终同时展示中文化标题与精确的等宽点分路径（`最大并发工作进程` `max_parallel`）。

---

## 4. 应用外壳、路由与全局遥测

### 4.1 布局架构

```mermaid
flowchart TD
    Gate["AuthGate（令牌校验与访问密钥终端）"] --> Shell["AppShell（已认证外壳）"]
    Shell --> Sidebar["左侧可折叠导航栏（桌面 224px / 60px 窄轨 | 移动端抽屉）"]
    Shell --> RightPane["主视口列"]
    RightPane --> Topbar["吸顶全局遥测栏（52px）"]
    RightPane --> DegradedBanner["条件显示 503/504 过期数据重连提示条"]
    RightPane --> Workspace["路由视图画布（Overview / Problems / ProblemDetail / Tasks / TaskDetail / PRs / Rework / Config）"]
    Shell --> PrSheet["全局共享 PrDetailSheet（右侧 560px 抽屉 / 移动端底部面板）"]
    Shell --> ConfirmModal["Radix AlertDialog 防护弹窗与 Toast 视口"]
```

### 4.2 左侧可折叠分组导航栏

- **分组**：
  - **Monitor（`监控`）**：`Overview`（`#/`）、`Problems`（`#/problems`）、`Tasks`（`#/tasks`）、`Pull Requests`（`#/prs`）
  - **Control（`控制`）**：`Rework`（`#/rework`）、`Config`（`#/config`）
- **折叠行为**：桌面端切换按钮可将侧边栏从 `224px`（图标 + 文案 + 可选活跃计数徽章，例如 `READY_TO_SUBMIT > 0` 时在 `Tasks` 上显示徽章）折叠为 `60px`（仅图标窄轨，悬停显示 Radix `Tooltip` 标签），状态持久化至 `localStorage`（`tlmc.sidebar`）。
- **底部控件**：`EN / 中文` 分段开关、主题选择器（`Dark` / `Light` / `System`）以及 `Log out` 按钮（`aria-label` / 文本为 `"Log out"`）。
- **无障碍性**：保留主 `<nav aria-label="Primary">` 地标，确保键盘导航与屏幕阅读器/测试兼容性。

### 4.3 吸顶全局遥测栏

通过 `<TelemetryProvider>` 在所有已认证路由间共享，维护对 `GET /api/v1/status`（默认 `10s`）和 `GET /healthz`（默认 `30s`）的单一去重后台轮询：

1. **左侧面包屑 / 上下文标题**：显示当前分区或实体路径（如 `Problems / 00000000042` 或 `Tasks / a7c4e912`）。
2. **安全模式胶囊（`dry_run`）**：
   - `dry_run: true` → 琥珀色边框胶囊 `DRY RUN`（tooltip 说明上游 PR 创建处于模拟模式）。
   - `dry_run: false` → 高对比度翠绿/绯红指示器 `LIVE SUBMIT`。
3. **可操作的全局 `Pause` 切换器**：
   - 紧凑分段控件，显示 `Pause: none | drain | stop` 以反映 `effective_pause`（若配置覆盖了 Redis 状态，tooltip 详细展示 `config_pause` 与 `redis_pause` 的对比）。
   - 点击 `none` 或 `drain` 立即发送 `POST /api/v1/pause`，附带乐观忙碌状态与 Toast 确认。
   - 点击 `stop` 先弹出受保护的 Radix `AlertDialog`，警告活跃调度与恢复操作将立即中止，确认后再发送 `POST /api/v1/pause { level: "stop" }`。
4. **后端与 Redis 健康指示器**：紧凑状态圆点 + 标签，汇总 `/healthz` 结果（`PG · Redis OK` 或具体降级探针）。
5. **新鲜度与轮询控制**：等宽相对计时器（`Updated 4s ago`）、自动刷新暂停/继续按钮，以及手动 `Refresh` 按钮（立即触发全局遥测与当前视图查询的重新验证）。

### 4.4 带查询参数同步的 Hash 路由器

为保持与静态 Nginx `try_files $uri $uri/ /index.html` 及独立 Apache 反向代理的 100% 兼容（无需服务端 URL 重写），继续采用 Hash 路由并升级为双向 Hash 查询参数同步：

- `#/` → `OverviewPage`
- `#/problems?local_status=...&upstream_status=...&min_triage=...&q=...&offset=...` → `ProblemsPage`
- `#/problems/:id?tab=tasks|submissions|rejections&inspect_pr=:prId` → `ProblemDetailPage`
- `#/tasks?state=...&offset=...` → `TasksPage`
- `#/tasks/:id?round=:n` → `TaskDetailPage`
- `#/prs?state=...&offset=...&inspect=:prId` → `PullRequestsPage`（存在 `inspect` 时自动打开 `PrDetailSheet`）
- `#/rework?inspect_pr=:prId` → `ReworkPage`
- `#/config` → `ConfigPage`

从筛选后的列表页（`#/problems?local_status=submitted&offset=50`）进入详情页，再点击 `← Problems` 或浏览器后退按钮时，将精确恢复先前的筛选条件与分页偏移量。

---

## 5. 分页面设计与数据映射

### 5.1 `AuthGate`（访问密钥解锁终端）

- **视觉布局**：建筑感细线微网格背景（`--bg-canvas`），右上角放置 `EN | 中文` 与主题切换控件，居中展示 `420px` 宽度的终端卡片（`--bg-surface`，`1px solid var(--border-subtle)`）。
- **控件与状态**：
  - 检查状态（`checking`）：极简骨架脉冲，验证 `/api/auth/me`。
  - 锁定状态（`locked`）：
    - 品牌标题与简洁引导提示。
    - `<label htmlFor="access-key-input">Access key</label>` + 密码输入框，内置行内 `Show / Hide` 明暗切换眼睛按钮并默认 `autoFocus`。
    - `role="alert"` 错误提示条，区分 `401`（`Invalid key`）、`429`（`Too many attempts, retry later`）、`503`（`Server not configured`）、会话过期（`Session expired. Please enter the access key again.`）以及网络不可达错误。
    - 全宽主提交按钮（`Unlock` / `Unlocking…`）。
    - 卡片底部静默探针：挂载时查询一次无需认证的 `GET /healthz`，以小圆点展示后端/Redis 可达性，不泄露任何受保护数据。

### 5.2 `Overview`（三层指挥中心）

消费全局 `status`（`10s` 静默轮询）、`healthz`（`30s` 静默轮询）以及 `GET /api/v1/quota`（`30s` 静默轮询）。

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

- **第一层 — KPI 指标条与交互式生命周期漏斗栏**：
  - 计算已同步题目总数（`sum(status.problems)`）、活跃未完成任务数（`status.running.length`）、等待人工审批任务数（`status.tasks.READY_TO_SUBMIT ?? 0`，当 `> 0` 时以翠绿色高亮），以及已合并/已提交计数。
  - 将 `status.problems` 渲染为按比例分段的多色水平条。悬停各分段显示精确数量与占比；点击任意分段直接跳转至 `#/problems?local_status=<status>`。
- **第二层 — 活跃与未完成任务表（`status.running`）**：
  - 自动将可操作的 `READY_TO_SUBMIT` 任务置顶，其次是心跳丢失/暂停异常任务（`!alive` 或 `pause_reason != null`），最后是正常运行中的 `PROVING` / `CHECKING` / `REVIEWING` / `QUEUED` 工作任务。
  - 列项：`Task`（8 位等宽链接 `#/tasks/:id` + 复制完整 UUID 按钮）、`Problem`（11 位等宽链接 `#/problems/:problem_id`）、`State`（`StatusBadge`）、`Round`（等宽 `#n`）、`Alive`（`true` 为翠绿脉冲圆点，`false` 为玫红/琥珀警告标识）、`Pause Reason`，以及快捷操作链接（`READY_TO_SUBMIT` 行提供 `Review & Approve →`）。
- **第三层 — 自适应配额可视化**：
  - **`mode === "single_account"`**：渲染 3 张角色卡片（`triage`、`prover`、`reviewer`），展示 `provider`、`ok` 徽章、`reason`/`error`、配置阈值（`weekly_min`、`five_hour_min`），以及 `readings[]` 中每个窗口的水平剩余配额进度条（`window`、剩余百分比 `remaining`、格式化 `reset_at` 倒计时）。
  - **`mode === "managed"`**：顶部渲染 **可用槽位条（Available Slots Strip）**（来自 `quota.slots` 的 `triage`、`prover`、`reviewer`、`sync`、`submit`），下方为 **托管账号矩阵（Managed Account Matrix）** 表格/网格，完整展示 `quota.accounts[]` 中每条记录的 `name`、`provider`、`status` 徽章、分配的 `roles[]` 芯片、并发进度条（`active_leases / max_concurrent`）、Token 预算进度条（存在时显示 `day_tokens / daily_token_limit`、`week_tokens / weekly_token_limit`）以及窗口 `readings[]`。

### 5.3 `Problems` 列表视图

消费 `GET /api/v1/problems`，并与 URL 查询参数双向同步。

- **筛选栏**：
  - 快捷状态胶囊：`All`、`available`、`in_progress`、`ready_to_submit`、`submitted`、`merged`、`resubmit_exhausted`、`unprovable`（与 `Local status` `<select aria-label="Local status">` 保持同步）。
  - `Upstream status` `<select aria-label="Upstream status">`（`All`、`open`、`proven`、`disproven`）。
  - `Min triage` `<input aria-label="Min triage">`（`0.00–1.00`，步长 `0.05`）。
  - 搜索框 `<input type="search" aria-label="Search problems">`，带 **300ms 防抖**，附带一键清空 `×` 与筛选重置按钮。
- **桌面表格 / 移动端卡片字段**：
  - `ID`：11 位等宽链接 `#/problems/:id` + 悬停复制按钮。
  - `Local`：`StatusBadge`。
  - `Upstream`：`StatusBadge`（若上游已解决则 tooltip 显示 `first_solver`）。
  - `Triage Score`：等宽数值 `0.85` + 48px 行内评分条；当 `triage_notes?.likely_false === true` 时显示琥珀色警告三角图标。
  - `Difficulty`：来自 `triage_notes?.est_difficulty` 的语义芯片（`easy`、`medium`、`hard`、`very_hard` 或 `-`）。
  - `External PRs`：当 `foreign_open_prs.length > 0` 时显示琥珀色芯片 `1 ext PR`（否则弱化显示 `-`）。
  - `Submissions`：等宽显示 `<submissions> / <rework_max_submissions ?? "default">`。
  - `Synced`：基于 `last_synced_at` 的紧凑相对时间（tooltip 显示完整 ISO UTC 时间）。

### 5.4 `ProblemDetail`（`#/problems/:id` — 65% / 35% 双栏布局）

消费 `GET /api/v1/problems/:id` 及写操作 `POST problems/:id/reset`、`POST problems/:id/rework/unlock`、`PUT problems/:id/rework/limit`。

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

- **左侧主栏（`>= 1024px` 时占 65% 宽度，更小视口全宽）**：
  1. **猜想陈述阅读器（Conjecture Statement Reader）**：
     - 顶部工具栏：当 `statement_truncated === true` 时显示截断徽章、分段切换开关 `Rendered | Raw Markdown` 及 `Copy` 按钮。
     - `Rendered` 模式：使用 `react-markdown` + `remark-math` + `rehype-katex`（严格禁止原始 HTML 执行）渲染数学正文、块级公式（`$$...$$`）、行内公式（`$...$`）以及带清爽等宽样式的 Lean 4 围栏代码块。
     - `Raw Markdown` 模式：简洁等宽 `<pre>` 视图，用于精确检视源码。
  2. **标签页关联记录（`Tasks` | `Submissions` | `Rejections`）**：
     - **`Tasks (data.tasks.length)`**：呈现此前未渲染的 `data.tasks` 数组！列项：`Task`（`#/tasks/:id` + 复制）、`State`（`StatusBadge`）、`Round`、`Model`（`prover_model`）、`Outcome`、`Rework`（`of #id`）、`Pause Reason`、`Created / Finished`。
     - **`Submissions (data.submissions.length)`**：列项：`Attempt`（`#attempt_no`）、`PR`（外部 GitHub 链接 `PR #pr_number ↗`）、`State`（`StatusBadge`）、`Branch`（可复制等宽芯片）、`Task`（`#/tasks/:task_id`）、`Created / Merged / Closed`，以及调用 `PrDetailSheet(s.id)` 的 `Details` 按钮。
     - **`Rejections (data.rejections.length)`**：列项：`Status`（`StatusBadge`）、`Kind`、`Category`、`Summary`、可展开的 `Action Items` 列表（`r.action_items`）以及 `Detected At`。
- **右侧吸顶运维栏（占 35% 宽度）**：
  1. **状态与归属卡片（Status & Attribution）**：`local_status`、`upstream_status`、`first_solver`（非空时显示）、`unprovable_category`（非空时显示）、`last_synced_at`。
  2. **结构化分诊诊断卡片（Structured Triage Diagnostics）**：
     - 展示 `triage_score` 进度条（`0.00–1.00`），并将 `triage_notes` 解析为结构化行：`Difficulty`（`est_difficulty`）、`Well-Defined`（`well_defined` 布尔徽章）、`Likely False`（`likely_false` — 为 `true` 时以琥珀/玫红色高亮）、`Counterexample Hint`（`small_counterexample_hint` 非空时显示）与 `Triage Run`（`#agent_run_id`），同时提供可折叠的 `Raw JSON` 开关以保证完全透明。
  3. **外部未关闭 PR 警告卡片（Foreign Open PRs Alert）**（当 `foreign_open_prs.length > 0` 时显示）：琥珀色边框提示卡，列出外部未关闭 PR 链接与作者，帮助运维人员了解上游竞争情况。
  4. **提交上限与受保护运维控件（Submission Limit & Guarded Operator Controls）**：
     - 显示 `Effective Rework Limit: <effective_rework_limit>` 及覆盖状态（`rework_max_submissions ?? "global default"`）。
     - 行内数字输入框 + `Save Limit` 按钮（`PUT problems/:id/rework/limit`，空输入将覆盖值重置为 `null` / 全局默认）。
     - `Unlock Rework` 按钮：弹出确认模态框（支持可选的显式新上限或默认 `+1` 解锁），确认后调用 `POST problems/:id/rework/unlock`。
     - `Reset Problem` 按钮：弹出破坏性 Radix `AlertDialog` 说明本地题目状态将重置为 `available`，确认后调用 `POST problems/:id/reset`（替代原生 `window.confirm`）。

### 5.5 `Tasks` 列表视图

消费 `GET /api/v1/tasks`（`15s` 静默后台轮询），支持与 URL 同步的状态筛选。

- **筛选栏**：
  - 快捷筛选胶囊：`All`、`READY_TO_SUBMIT`、`PROVING`、`REVIEWING`、`PAUSED_QUOTA`、`CRASHED` + 完整 13 状态 `<select aria-label="Task state">`。
- **桌面表格 / 移动端卡片字段**：
  - `Task`：8 位等宽链接 `#/tasks/:id` + 复制完整 UUID 按钮。
  - `Problem`：11 位链接 `#/problems/:problem_id`。
  - `State`：`StatusBadge`。
  - `Round`：等宽 `#round`。
  - `Prover`：`prover_provider / prover_model`（或 `-`）。
  - `Rework`：存在时显示 `of #<rework_of_submission_id>` 芯片。
  - `Crashes`：当 `crash_count > 0` 时显示玫红/琥珀计数芯片（否则弱化显示 `0`）。
  - `Alive`：实时心跳圆点（`yes` / `no`）。
  - `Created / Duration`：相对时间戳 + 耗时（`finished_at - created_at` 或实时已运行时间）。

### 5.6 `TaskDetail`（`#/tasks/:id` — 交互式轮次流水线检视器）

消费 `GET /api/v1/tasks/:id`（`15s` 静默后台轮询）以及 `POST /api/v1/submissions/:id/approve`。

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

- **顶部标题与元数据条**：
  - 显示 `problem_id` 链接、`StatusBadge(state)`、`Round`、`Outcome`、`prover_provider / prover_model`、`Alive` 脉冲指示、`crash_count`、`resume_stage` / `resume_after`（暂停/恢复时）、`pause_reason`，以及关联的 `data.submission` 胶囊（`PR #pr_number · pr_state`，点击打开 `PrDetailSheet(submission.id)` 或外部 GitHub 链接）。
  - **`READY_TO_SUBMIT` 审批横幅**：视图顶部醒目的翠绿边框横幅，配备 `Approve Submission` 主按钮（点击弹出 Radix 确认对话框，汇总题目 ID、轮次及 `dry_run` 状态后调用 `POST submissions/:id/approve`）。
  - **可折叠 `Rework Context` 抽屉**：当 `rework_context` 存在时清晰展示。
- **交互式轮次流水线检视器（`data.rounds`）**：
  - 默认选中最新轮次（`rounds[rounds.length - 1]`），若 Hash 查询包含 `?round=<n>` 则选中指定轮次；且在每 15 秒后台轮询刷新时绝不重置用户当前选中的轮次！
  - **轮次选择器**：桌面端为垂直时间线窄轨（`220px`）；`< 768px` 为水平可滚动胶囊条。每项显示 `Round <n>`、`StatusBadge(r.status)`、`r.reviewer_model` 以及该轮耗时（`finished_at - started_at`）。
  - **双栏结构化轮次视图**（附 `[Structured | Raw JSON]` 切换开关）：
    1. **确定性校验栏（Deterministic Checks，`r.check_result`）**：
       - 解析 `{ ok: boolean, items: Array<{ name: string, ok: boolean, detail: string }> }`。
       - 顶部展示总体通过/失败摘要徽章（`6 / 6 Passed` 或 `Failed`），并按行结构化列出每项校验（`forbidden_tokens`、`lake_build`、`axioms`、`latex`、`layout`、`scripts`）配翠绿勾选或玫红叉号图标。
       - 非空 `detail` 若较短（`<= 80 chars`，例如 `axioms: ['Classical.choice', 'propext']`）则直接行内简洁呈现；较长时放入可展开的深色等宽构建日志折叠块并配 `Copy Log` 按钮（当 `item.ok === false` 时默认自动展开）。
    2. **独立 AI 审查栏（Independent AI Review，`r.review_verdict`）**：
       - 解析 `{ pass/passed: boolean, compiled: boolean, semantic_match: boolean, format_ok: boolean, summary: string, issues: Array<{ severity: "blocker"|"major"|"minor", location: string, description: string, fix_hint: string }> }`。
       - 渲染 4 个布尔门禁胶囊（`Pass`、`Compiled`、`Semantic Match`、`Format OK`）、格式化 `summary` 块，以及按严重级别排序的 `ReviewIssue` 卡片（`BLOCKER` 玫红、`MAJOR` 琥珀、`MINOR` 信息/中性），突出显示等宽 `location` 与可执行的 `fix_hint`。
       - 若 `review_verdict` 为非预期的旧版结构，则优雅降级为格式化 JSON 键值视图。
- **结构化任务事件时间线（`data.events`）**：
  - 展示等宽 UTC/本地时间戳、按颜色区分的事件 `type` 徽章，以及从 `e.payload` 提取的紧凑 `key=value` 芯片（大载荷支持一键展开原始 JSON）。

### 5.7 `PullRequests` 列表与共享 `PrDetailSheet`

- **`PullRequestsPage`（`#/prs`）**：
  - 快捷状态筛选胶囊（`All`、`open`、`merged`、`closed`、`superseded`），与 `<select aria-label="PR state">` 及 Hash 查询 `?state=...&offset=...` 同步。
  - 表格列 / 移动端卡片：`PR`（`#pr_number ↗` 外部链接或 `sub-<id>`）、`Problem`（`#/problems/:problem_id`）、`Attempt`（`#attempt_no`）、`PR State`（`StatusBadge`）、`Branch`（等宽 + 复制）、`Comments`（`comments_count`）、`Rejection`（`StatusBadge(rejection.status)` + `rejection.category`）、`Created / Closed / Merged` 以及 `Details` 按钮。
- **全局可复用 `PrDetailSheet`（`GET /api/v1/prs/:id`）**：
  - 取代旧版 `PullRequestsPage` 底部追加的面板，并在 `PullRequestsPage`、`ProblemDetailPage`（`Submissions` 标签页）和 `ReworkPage`（`Tracked Rejections` 表格）间全局复用。
  - 桌面端：右侧停靠的 `560px` Radix `Dialog` 侧滑抽屉。移动端（`< 768px`）：`90vh` 底部弹出面板。
  - **四段式内部布局**：
    1. **标题与 Git 元数据**：`PR #pr_number`（或 `Submission #id`）、`StatusBadge(pr_state)`、`Attempt #attempt_no`、指向 `Problem` 与 `Task` 的跳转链接、外部 `Open on GitHub ↗` 操作按钮，以及可复制的 `branch`、`commit_sha` 和 `submission_dir` 等宽芯片。
    2. **AI 拒稿诊断（`selected.rejection`）**：存在时渲染带边框的诊断卡片，包含 `StatusBadge(rejection.status)`、`kind`、`category` 标签、`summary` 文本、`action_items[]` 清单；当 `rejection.status === "exhausted"` 且存在 `problem_id` 时，提供行内 `Unlock Rework` 按钮（`POST problems/:problem_id/rework/unlock`）。
    3. **同题提交历史链（`selected.history`）**：可视化呈现 `problem_id` 下所有提交尝试 `#1 .. #k` 的时间线，显示 `attempt_no`、`PR #pr_number`、`pr_state` 徽章及 `created_at`。点击任意其他尝试可直接将抽屉切换至该提交（`prs/:otherId`）！
    4. **GitHub 审查与评论（`selected.pr_comments`）**：按时间顺序展示评论流，渲染 `@author`、审查 `state` / `type` 胶囊（`CHANGES_REQUESTED`、`APPROVED`、`COMMENTED`）、时间戳及格式化 Markdown 评论正文。

### 5.8 `Config`（分组设置、未保存变更条与可视化审计日志）

消费 `GET /api/v1/config`、`GET /api/v1/config/schema`、`GET /api/v1/config/revisions` 以及 `PUT /api/v1/config`。

- **五个语义化可编辑域卡片**（保留全部 15 个可编辑字段与精确的 `aria-label` 契约）：
  1. **Concurrency & Pause**：`Max Parallel Workers`（`max_parallel`）、`Adaptive Concurrency`（`adaptive_concurrency`）、`Config Pause Level`（`pause`：`none` | `drain` | `stop`）。
  2. **Triage**：`Triage Enabled`（`triage.enabled`）、`Triage Batch Size`（`triage.batch_size`）。
  3. **Models & Review Policy**：`Prover Model`（`prover.model`）、`Reviewer Model`（`reviewer.model`）、`Review Mode`（`review.mode`：`layered_with_prior` | `layered_fresh` | `gemini_only`）、`Review Max Rounds`（`review.max_rounds`）。
  4. **Quota Thresholds**：`Quota Weekly Min`（`quota.weekly_min`）、`Quota 5h Min`（`quota.five_hour_min`）。
  5. **Submission & Polling**：`Submit Mode`（`submit.mode`：`manual` | `auto`）、`Max PRs / Hour`（`submit.max_prs_per_hour`）、`PR Tracker Poll (min)`（`pr_tracker.poll_minutes`）、`Resumer Interval (s)`（`resumer.interval_seconds`）。
- **脏字段反馈与保存流程**：
  - 已修改的行显示琥珀色左侧强调条、`was <original>` 芯片以及单字段撤销图标。
  - 顶部保留 `Save Changes` 主按钮（仅发送包含变更可编辑键的 `{ patch }`，保持既有测试行为），同时每当 `Object.keys(editablePatch).length > 0` 时底部浮现 **未保存变更条（Unsaved Changes Bar）**，显示修改计数、`Discard` 与 `Save Changes`。
- **受保护安全设置卡片（`dry_run`、`isolation.enabled`）**：
  - 以琥珀色警告边框与锁图标视觉隔离。
  - 点击 `Edit Protected…` 解锁开关并展开必填审计原因输入框（`aria-label="Reason for protected change"`）、确认复选框及 `Save Protected Changes` 按钮（调用 `PUT config` 发送 `{ patch, confirm: true, reason }`）。
- **可折叠 Schema 规则（`config/schema`）**：双栏等宽前缀徽章列表（`Editable Prefixes` vs `Protected Prefixes`），附原始 Schema 切换开关。
- **可视化修订历史表（`config/revisions`）**：
  - 列项：`ID`（`#r.id`）、`Time`（格式化时间戳 + 相对时间）、`Actor`（等宽 `r.actor`）与 `Changes`（将 `r.diff` 渲染为按键对比的可视化 Diff 徽章：`max_parallel:` `[4]`（玫红删除线）`→` `[6]`（翠绿））。

### 5.9 `Rework`（PR 返工策略与拒稿分诊）

消费 `GET /api/v1/rework/settings`、`GET /api/v1/prs?limit=50`、`PUT /api/v1/config` 及 `POST /api/v1/problems/:id/rework/unlock`。

- **拒稿状态摘要条**：将 `rework.data.rejections` 中的各状态计数（`pending`、`reworking`、`exhausted`、`reason_unknown` 等）渲染为高对比度 KPI 胶囊。
- **服务策略卡片**：采用统一的分组设置表单风格（脏状态指示、用于 `Enabled` 的 Radix Switch、兼容原生/Radix 的 `Approval Mode` / `Rejection detection` / `Resubmit strategy` 下拉框、`Max submissions per problem` 与 `Rework poll minutes` 数字输入框，以及 `Save Rework Settings` 按钮）。
- **已追踪拒稿表格 / 移动端卡片**：
  - 列出所有被拒 PR（`prs.items.filter(p => p.rejection != null)`）。
  - 列项：`Problem`（`#/problems/:problem_id`）、`PR`（`#pr_number` + 打开 `PrDetailSheet` 的 `Details` 触发器）、`Status`（`StatusBadge`）、`Category`（等宽标签）、`Summary`，以及当 `rejection.status === "exhausted"` 时显示 `Unlock` 按钮。

---

## 6. 静默轮询、容错韧性与交互防护

### 6.1 Stale-While-Revalidate 资源 Hook（`useResource`）

在 `src/api/client.ts` 之上升级数据拉取机制，不引入重型外部状态管理库：

| 状态 | 条件 | UI 呈现 |
|---|---|---|
| 初始加载中 | `data === null && loading` | 匹配布局的 `<Skeleton />` 占位块（无跳动旋转加载器） |
| 就绪且新鲜 | `data !== null && !error` | 正常渲染数据 + 顶栏 `"Updated Xs ago"` |
| 静默后台重验 | `data !== null && loading` | 顶栏刷新图标轻微旋转；**现有 DOM、滚动位置、展开的折叠块及当前选中轮次均不受影响** |
| 携带历史快照的瞬态控制通道故障（`503` / `504` / 网络） | `data !== null && error != null && status !== 401` | **保持现有 `data` 渲染不消失**；顶栏展示琥珀色提示条 `"Control channel temporarily unreachable (504 timeout) — showing snapshot from 22s ago [Retry]"` 并退避重试 |
| 初始加载失败 | `data === null && error != null` | 结构化行内错误卡片，包含诊断错误码/详情及 `Retry` 按钮 |
| 会话过期（`401`） | `status === 401` | 清除 `tlmc.session`，派发 `tlmc:unauthorized`，平滑切换至 `AuthGate` |

### 6.2 确认对话框与 Toast 反馈

- **受保护的写操作**：
  - `POST /api/v1/pause { level: "stop" }` → Radix `AlertDialog` 确认。
  - `POST /api/v1/problems/:id/reset` → 破坏性 Radix `AlertDialog` 确认（取代 `window.confirm`）。
  - `POST /api/v1/submissions/:id/approve` → Radix `AlertDialog` 确认，展示题目 ID、任务短 UUID、轮次编号以及当前 `dry_run` 状态。
  - `PUT /api/v1/config`（受保护键）→ 需显式解锁、填写审计原因字符串并勾选确认框。
- **Toast 通知**：每次写操作均弹出非阻塞 Toast（桌面端右下角、移动端顶部居中），汇报成功或 `ApiError`（`code: detail`），同时表单内保留无障碍 `role="alert"` 错误横幅。

---

## 7. 响应式断点与移动端（`< 768px`）人体工学

| 视口层级 | 宽度 | 导航形态 | 数据表格 | 详情与检视面板 |
|---|---|---|---|---|
| **桌面控制台** | `>= 1280px` | 展开 `224px` 侧边栏（可折叠为 `60px`）+ 完整顶部遥测栏 | 完整多列精密表格 | 65%/35% 双栏 `ProblemDetail`；垂直轮次轨 + 双栏 `TaskDetail`；`560px` 右侧 `PrDetailSheet` |
| **紧凑桌面 / 平板** | `768px – 1279px` | 自动折叠为 `60px` 图标窄轨（可展开）+ 紧凑顶部遥测栏 | 带水平溢出保护的完整表格 | 堆叠式 `ProblemDetail`（陈述/标签页在运维卡片上方）；双栏 `TaskDetail`；`480px` 右侧 `PrDetailSheet` |
| **移动端运维** | `< 768px` | 紧凑顶栏（`☰` 侧滑导航抽屉 + `DRY RUN` 迷你胶囊 + 点按切换 `Pause` 控件） | 自动降级为 `<MobileRecordCard>` 摘要卡片（无需缩放眯眼） | 单栏 `ProblemDetail`；`TaskDetail` 水平可滚动轮次胶囊；`90vh` 底部弹出 `PrDetailSheet`；触控目标 `>= 44px` |

---

## 8. 模块化前端架构与构建兼容性

### 8.1 目录结构

```text
src/
  api/
    client.ts              # 现有 fetch/auth/Bearer/runtime-config 客户端（保持不变）
    client.test.ts         # 现有 API 客户端单元测试
    useResource.ts         # SWR 静默轮询、请求去重、503/504 快照保留
  auth/
    token.ts               # localStorage 令牌辅助工具（tlmc.session）
    AuthGate.tsx           # 重构后的访问密钥安全终端
    AuthGate.test.tsx      # AuthGate 单元测试
  app/
    AppShell.tsx           # 可折叠侧边栏 + 吸顶全局遥测栏 + 移动端抽屉
    router.ts              # Hash 路径与 Hash 查询参数解析及 URL 同步 Hook
    TelemetryContext.tsx   # 共享 status + healthz 轮询与全局 Pause 动作控制器
    ThemeContext.tsx       # dark / light / system 主题控制器（tlmc.theme）
  i18n/
    I18nContext.tsx        # en / zh-CN Provider 与 t() 辅助函数（tlmc.locale，默认 "en"）
    messages/
      en.ts                # 规范英文文案
      zh.ts                # 简体中文文案
  components/
    ui/                    # Tailwind + Radix 基础组件（Button, Badge, Card, Dialog, AlertDialog,
                           # Sheet, Tabs, Switch, Tooltip, Toast, Skeleton, CopyButton, Pager）
    domain/
      StatusBadge.tsx      # 统一语义状态徽章分类体系，支持双语枚举
      MarkdownMath.tsx     # 安全的 react-markdown + remark-math + rehype-katex 渲染器
      PrDetailSheet.tsx    # 跨页面共享的 PR 侧滑抽屉 / 底部面板检视器
      ResponsiveTable.tsx  # 桌面端 <table> + <768px <MobileRecordCard> 自适应容器
  features/
    overview/              # OverviewPage, LifecycleFunnelBar, ActiveTasksTable, QuotaPanel
    problems/              # ProblemsPage, ProblemDetailPage, TriageDiagnosticsCard
    tasks/                 # TasksPage, TaskDetailPage, RoundPipelineInspector, ChecksMatrix, ReviewVerdictPane
    prs/                   # PullRequestsPage
    config/                # ConfigPage, UnsavedChangesBar, RevisionDiffTable
    rework/                # ReworkPage
  styles/
    tokens.css             # CSS 自定义属性（暗/亮色板、排版）及 Tailwind v4 @import
  types.ts                 # 与后端 queries.py 1:1 对齐的完整 TypeScript 类型契约
  App.tsx                  # 根 Provider 组合（Theme, I18n, Toast, AuthGate, Telemetry, AppShell）
  main.tsx                 # 入口文件，引入 tokens.css 与 katex.min.css
```

### 8.2 精选新增依赖

- **样式与图标**：`tailwindcss`（v4）、`@tailwindcss/vite`、`lucide-react`
- **无障碍无头基础组件**：`@radix-ui/react-dialog`、`@radix-ui/react-alert-dialog`、`@radix-ui/react-tabs`、`@radix-ui/react-switch`、`@radix-ui/react-tooltip`、`@radix-ui/react-toast`
- **数学与 Markdown 渲染**：`react-markdown`、`remark-math`、`rehype-katex`、`katex`
- **自托管字体**：`@fontsource-variable/geist`、`@fontsource-variable/jetbrains-mono`

### 8.3 Docker、Nginx 与测试套件兼容性

1. **零 Dockerfile 破坏**：在 `vite.config.ts` 中使用 `@tailwindcss/vite` 并在 `src/styles/tokens.css` 中使用 `@import "tailwindcss";`，避免在 `Dockerfile` 已复制路径（`COPY index.html tsconfig.json vite.config.ts ./` 与 `COPY src ./src`）之外新增根目录 PostCSS/Tailwind 配置文件。
2. **不可变资源缓存**：自托管 `.woff2` 字体（`Geist`、`JetBrains Mono`、`KaTeX_*`）编译输出至带内容哈希的 `dist/assets/`，完美匹配 Nginx 的 `location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }` 配置。
3. **运行时 `/config.js` 与跨域支持**：保留 `src/api/client.ts` 中 `window.__TLMC_CONFIG__.apiBaseUrl` 与 `VITE_API_BASE` 的解析逻辑不变。
4. **Vitest 契约延续性**：`I18nProvider` 默认 `"en"` 并保留无障碍标签（`aria-label="Access key"`、`Unlock`、`aria-label="Primary"`、`Problems`、`Pull Requests`、`Config`、`Rework`、`Log out`、`Local status`、`Max Parallel Workers`、`Save Changes`、`Rejection detection`、`Resubmit strategy`、`Unlock`），保证现有单元测试持续有效，同时补充专项组件测试覆盖：
   - Hash 查询参数同步与防抖搜索；
   - 静默后台轮询与 `503`/`504` 过期快照保留；
   - KaTeX 猜想渲染与防 XSS Markdown 处理；
   - 结构化 `check_result`、`review_verdict`、`triage_notes`、`quota`（`single_account` 与 `managed`）及 `config_revisions.diff` 视图；
   - `en` / `zh-CN` 双语切换与 Radix 确认对话框。

---

## 9. 完整 API 至 UI 与 TypeScript 对齐矩阵

下表所有接口均已存在于 `dashboard/facade.py` 与 `tlmc/control/{queries,actions}.py` 中，不引入任何新后端路由或响应体改动；此前未渲染的响应字段将被纳入 `src/types.ts` 并由结构化 UI 组件呈现。

| HTTP 接口 | 轮询 / 触发方式 | 现已结构化呈现的原遗漏或原始 JSON 字段 | 目标重构组件 |
|---|---|---|---|
| `GET /healthz` | `30s` 静默轮询（+ `AuthGate` 挂载） | `postgres.ok`、`redis.ok`、`timestamp_utc`（此前仅在 `Overview` 显示） | `AuthGate` 底部可达性圆点；吸顶 `GlobalTelemetryBar` 探针胶囊 |
| `POST /api/auth/login` | `AuthGate` 提交 | 密码显隐切换与区分 `401` / `429` / `503` 的恢复提示 | `AuthGate` |
| `GET /api/auth/me` | 应用挂载 | 会话校验骨架屏 | `AuthGate` |
| `POST /api/auth/logout` | 侧边栏底部按钮 | — | `AppShell` 侧边栏底部 |
| `GET /api/v1/status` | `10s` 共享静默轮询 | `config_pause` 与 `redis_pause` 对比；按比例状态分布 | `GlobalTelemetryBar`、`LifecycleFunnelBar`、`ActiveTasksTable` |
| `GET /api/v1/quota` | `Overview` `30s` 静默轮询 | `roles[*].readings[]`（`window`、`remaining`、`reset_at`）；`managed` 模式下完整 `accounts[]` 池（`active_leases`、`max_concurrent`、`day_tokens`、`daily_token_limit`、`week_tokens`、`weekly_token_limit`、`readings[]`） | `QuotaPanel`（`SingleAccountQuotaGrid` / `ManagedAccountMatrix`） |
| `GET /api/v1/problems` | 筛选 / 翻页（`q` `300ms` 防抖） | `foreign_open_prs` 计数徽章、`triage_notes.likely_false` 标记、`last_synced_at`、`first_solver` tooltip | `ProblemsPage`（`ResponsiveTable`） |
| `GET /api/v1/problems/:id` | 路由挂载 / 手动刷新 | `statement_md` 的 KaTeX 渲染；结构化 `triage_notes`（`well_defined`、`likely_false`、`est_difficulty`、`small_counterexample_hint`）；`foreign_open_prs` 警告卡；`tasks[]` 标签页（此前完全未渲染）；`rejections[*].action_items[]` | `ProblemDetailPage`、`MarkdownMath`、`TriageDiagnosticsCard`、`PrDetailSheet` |
| `GET /api/v1/tasks` | `15s` 静默轮询 | `prover_provider`、`crash_count`、`pause_reason`、`created_at` / `finished_at` 耗时 | `TasksPage`（`ResponsiveTable`） |
| `GET /api/v1/tasks/:id` | `15s` 静默轮询 | `submission` 胶囊（`id`、`pr_number`、`pr_state`、`branch`）；`resume_stage` 与 `resume_after`；`crash_count`；结构化 6 项 `check_result` 矩阵 + 构建日志；结构化 `review_verdict` 4 门禁胶囊 + 分级 `ReviewIssue` 卡片；结构化 `events[]` 键值芯片 | `TaskDetailPage`、`RoundPipelineInspector`、`ChecksMatrix`、`ReviewVerdictPane` |
| `GET /api/v1/prs` | 筛选 / 翻页 | `branch` 复制芯片、`merged_at` / `closed_at` / `created_at` 时间戳 | `PullRequestsPage`（`ResponsiveTable`） |
| `GET /api/v1/prs/:id` | `Details` 抽屉打开（`?inspect=:id`） | `commit_sha`、`submission_dir`、`branch`、`history[]`（跨同题提交的多轮尝试时间线）、Markdown 渲染的 `pr_comments[]`、`exhausted` 时行内 `Unlock Rework` 按钮 | `PrDetailSheet`（在 `PullRequests`、`ProblemDetail`、`TaskDetail`、`Rework` 间复用） |
| `GET /api/v1/config` | 页面挂载 / 保存后 | 5 域语义分组、逐字段脏状态标识（`was <orig>`）及底部浮动未保存栏 | `ConfigPage`、`UnsavedChangesBar` |
| `GET /api/v1/config/schema` | 页面挂载 | 双栏结构化 `editable` 与 `protected` 前缀芯片 | `ConfigPage` |
| `GET /api/v1/config/revisions` | 页面挂载 / 保存后 | 从 `diff` JSON 解析的可视化玫红至翠绿 `[old] → [new]` Diff 芯片 | `RevisionDiffTable` |
| `GET /api/v1/rework/settings` | 页面挂载 / 保存后 | 拒稿状态 KPI 摘要条 + 共享脏状态追踪策略表单 | `ReworkPage` |
| `POST /api/v1/pause` | 顶栏分段控件 | `level: "stop"` 的 Radix `AlertDialog` 防护 + Toast 反馈 | `GlobalTelemetryBar` |
| `POST /api/v1/problems/:id/reset` | `Reset Problem` 按钮 | 取代 `window.confirm` 的破坏性 Radix `AlertDialog` + Toast 反馈 | `ProblemDetailPage` |
| `POST /api/v1/problems/:id/rework/unlock` | `Unlock Rework` / `Unlock` | 支持可选显式 `{ limit }` 覆盖的 Radix 确认框 + Toast | `ProblemDetailPage`、`ReworkPage`、`PrDetailSheet` |
| `PUT /api/v1/problems/:id/rework/limit` | `Save Limit` 按钮 | 清晰区分自定义数字上限与 `null` 全局默认值的反馈 | `ProblemDetailPage` |
| `POST /api/v1/submissions/:id/approve` | `Approve Submission` 按钮 | 汇总题目、轮次与 `dry_run` 模式的 Radix 确认框 + Toast | `TaskDetailPage` |
| `PUT /api/v1/config` | `Save Changes` / `Save Protected` / `Save Rework` | 提交前可选 Diff 预览 + Toast 反馈 | `ConfigPage`、`ReworkPage` |

### `src/types.ts` 所需补充类型（严格匹配现有后端响应）

- `QuotaPayload["accounts"][number]`：补充可选字段 `day_tokens?: number`、`daily_token_limit?: number | null`、`week_tokens?: number`、`weekly_token_limit?: number | null`。
- `TriageNotes`：类型化结构字段 `{ id?: string; well_defined?: boolean; likely_false?: boolean; small_counterexample_hint?: string; est_difficulty?: "easy" | "medium" | "hard" | "very_hard"; score?: number; agent_run_id?: number; missing?: boolean } & Record<string, unknown>`。
- `DeterministicCheckResult`：`{ ok: boolean; items: Array<{ name: string; ok: boolean; detail: string }> }`。
- `ReviewerVerdict`：`{ pass?: boolean; passed?: boolean; compiled: boolean; semantic_match: boolean; format_ok: boolean; summary?: string; issues?: Array<{ severity: "blocker" | "major" | "minor"; location: string; description: string; fix_hint?: string }> }`。
- `ForeignOpenPr`：`{ number?: number; url?: string; author?: string; title?: string } & Record<string, unknown>`。
