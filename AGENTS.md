# AGENTS.md

本项目 AI Coding Agent（Codex / Gemini CLI / Claude Code）的**唯一生效规范源**。`CLAUDE.md`、`GEMINI.md` 仅通过 `@AGENTS.md` 引用本文件；`AI_WORKFLOW.md` 是通用模板，与本文件不一致时以本文件为准。

**核心原则**：用户明确指令优先；先读现状再动手；简单主流优先；诚实验证；文档与日志随代码持续维护。

## 1. 项目概况

超轻量、零第三方依赖的 Chrome 扩展（Manifest V3），用于聚合管理当前打开的所有标签页：页内四向停靠栏（可折叠）、按域名自动聚合、分组暂存与恢复，并在受限页面以 popup 兜底。定位是比 Microsoft Edge 的垂直标签页与集锦更轻、更快。

- 原始构想见 `init.md`，需求归档见 `requests/`。
- 产品规则、架构、技术栈与运行方式的**当前真实状态**见 `docs/`。实现进度以 `docs/` 和代码为准，不要从本文件推断。

## 2. 项目硬约束

源自 `init.md`，优先于 `AI_WORKFLOW.md` §2 的通用默认选型（React + TypeScript、FastAPI 等均不适用）。

1. **Zero-Build 纯原生**：只用原生 HTML5、CSS3、ES6+ JavaScript。禁止 React、Vue、TypeScript、Webpack、Vite 等任何需要编译打包的框架或工具；代码必须能通过 `chrome://extensions` 的「加载已解压的扩展程序」直接运行。
2. **零第三方依赖**：不引入任何 npm 包、CDN 资源或外部库。
3. **Manifest V3 与权限基线**：`tabs`、`storage`、`favicon` 权限，加 `commands` 快捷键（默认 `Alt+S`）。新增权限或 host 权限前，须说明理由并经用户确认。
4. **样式完全隔离**：注入网页的停靠栏必须挂载在 Shadow DOM（`mode: 'open'`）中，与宿主页面的样式互不影响。
5. **极简克制**：自动跟随系统浅色/深色模式；主色调为深蓝/冷灰中性色；微磨砂玻璃质感；无多余装饰与动画负担。
6. **精简文件结构**：扩展代码限于 `manifest.json`、`background.js`、`content.js`、`content.css`、`popup.html`、`popup.js`，另有面向用户的 `README.md`。新增其他扩展文件前须经用户确认。
7. **通信链路**：`chrome.tabs` 事件 → `background.js`（Service Worker）→ `content.js`（Shadow DOM）；`popup` 复用同一套通信逻辑。
8. **完整可运行**：提交的代码不得省略函数，不得用 `// TODO` 占位。

本项目没有后端、数据库、本地服务和移动端，因此不建 Python 环境、`sh/` 脚本和 `docs/PLATFORM.md`。将来确需引入时，先经用户确认，再参照 `AI_WORKFLOW.md` §2、§6 执行并更新本文件。

## 3. 目录职责

| 路径 | 职责与规则 |
| :--- | :--- |
| `AGENTS.md` | 唯一生效规范源 |
| `CLAUDE.md` / `GEMINI.md` | Claude Code / Gemini CLI 入口，内容固定为引用 `@AGENTS.md`，不写入其他规则 |
| `init.md` | 原始构想，保持原貌 |
| `AI_WORKFLOW.md` | 通用规范模板，仅供参照 |
| 根目录扩展文件 | 范围见 §2 第 6 条，布局与职责见 `docs/ARCHITECTURE.md` |
| `docs/` | 项目**当前真实状态**：`PRODUCT_SPEC.md`、`ARCHITECTURE.md`、`TECH_STACK.md`、`DEVELOPMENT.md`；按需增设 `FEATURES.md`、`decisions/`（ADR） |
| `requests/` | 值得追溯的原始需求与重要变更 |
| `logs/` | 重要开发任务记录与跨 Agent 交接记录 |
| `.run/` | 运行时 PID 与锁文件（本项目暂无用途），必须被 `.gitignore` 忽略 |

- **按需创建**：不建空文档，不重复记录其他文档已有的内容；不确定的信息标记 `Needs Verification`，禁止编造。
- **状态与历史分离**：`docs/` 只写当前状态；历史过程留在 `requests/`、`logs/`、`docs/decisions/` 与 Git 中。

## 4. 任务分级与多 Agent 交接

- **小任务**（单点修复、局部微调）：检查相关代码 → 修改并验证 → 影响文档则同步。极小改动可合并记录，不必单独写日志。
- **重要任务**（新功能、Bug 修复，以及架构、权限、消息协议、存储结构或运行方式的变更）：
  1. 先读 `AGENTS.md`、`init.md`、相关 `docs/`、最近相关的 `logs/` 与 `requests/`，并检查 `git status`。
  2. 信息足以判断时直接推进；仅当缺失信息会明显改变方案、导致数据丢失或带来安全风险时，才向用户确认。
- **多 Agent 协作**：严禁依赖对话记忆。所有进度、遗留项与交接上下文必须落盘到 `docs/`、`logs/` 与 Git。

## 5. 开发、验证与 Git 安全

- **编码约束**：优先复用现有模块与模式，拒绝过度抽象。改 `chrome.storage` 数据结构须兼容存量数据；改消息协议须同时检查 background、content、popup 三端的调用与参数校验。标签标题、URL 等来自网页的内容一律视为不可信输入，禁止拼入 `innerHTML`。严禁硬编码 Secret、吞掉错误或绕过安全校验。
- **诚实验证**：本项目没有构建步骤，暂未配置自动化测试与 Lint。改动后按 `docs/DEVELOPMENT.md` 在 Chrome 中加载扩展，手动验证受影响的功能；未验证或验证失败必须如实说明，严禁声称通过。完成后核对 `git diff`。
- **分支约定**：日常开发一律在 `dev` 分支进行；`main` 只接收从 `dev` 合并过来的内容，不直接在 `main` 上提交。动手前用 `git status` 确认当前在 `dev`。流程见 `docs/DEVELOPMENT.md` §5。
- **Git 红线**：保留用户已有的未提交修改；未经明确授权，禁止 `git reset --hard`、`git clean -fd`、`git push --force`；未要求时不主动 Push。确保 `.run/` 与密钥（含扩展打包私钥 `*.pem`）不入库，且不误忽略 `docs/`、`requests/`、`logs/`。

## 6. 文档与记录维护（重要任务必检）

1. **`docs/`**：代码导致产品规则、功能入口、架构数据流、技术栈或运行方式变化时，同步修正旧文档，不堆砌过时内容。文中的 `Needs Verification` 项不阻塞时可按其建议默认推进并在日志中注明；一经确认或实测，即改写为结论。
2. **`logs/`**：文件命名 `YYYYMMDD-序号-中文主题.md`，至少包含：时间、执行 Agent、目标、核心方案、增删改文件清单、实际验证结果、同步更新的文档、未完成项或交接说明。
3. **`requests/`**：保存重要新需求、关键 Bug 或方向变更，命名同 `logs/`；保留用户原意，后续变更追加而非覆盖，密钥与 Token 须脱敏。

## 7. 交付汇报

重要任务完成后，仅汇报真实执行结果：

- 完成内容与核心改动文件（增/改/删）
- 实际执行的验证及其结果（含未验证项）
- 同步更新的 `docs/`、`requests/`、`logs/`
- 未解决问题与下一步交接建议
