# AI_WORKFLOW.md

本文件定义 AI Coding Agent（Codex / Gemini / Claude Code）在本项目中的开发与维护规范。
**核心原则**：用户明确指令优先；先读现状再动手；简单主流优先；诚实验证；文档与日志随代码持续维护。

## 1. 规范入口与目录职责

| 路径 | 职责与规则 |
| :--- | :--- |
| `AGENTS.md` | **唯一生效规范源**（Codex 原生读取），合并本模板与项目具体约束 |
| `CLAUDE.md` / `GEMINI.md` | Claude Code / Gemini CLI 入口，仅通过 `@AGENTS.md` 引用统一规范 |
| `init.md` | 原始构想与目标，原则上保持原貌 |
| `AI_WORKFLOW.md` | 通用开发规范模板 |
| `docs/` | 描述项目**当前真实状态**：按需维护 `PRODUCT_SPEC.md`、`ARCHITECTURE.md`、`FEATURES.md`、`TECH_STACK.md`、`DEVELOPMENT.md`、`PLATFORM.md` 及 `decisions/`（ADR） |
| `requests/` | 保存值得追溯的原始需求与重要变更（若已有 `prompts/requests/` 则沿用） |
| `logs/` | 重要开发任务的持续记录与跨 Agent 交接记录 |
| `sh/` | 本地开发服务的 `start.sh`、`stop.sh`、`status.sh` |
| `.run/` | 运行时 PID 与锁文件，必须写入 `.gitignore` |

- **按需创建**：不建空文档，不重复记录其他文档已有内容；不确定信息标记为 `Needs Verification`，禁止编造。
- **状态与历史分离**：`docs/` 只写当前状态；历史过程留在 `requests/`、`logs/`、`docs/decisions/` 与 Git 中。

## 2. 默认技术选型

优先沿用项目已有且运行良好的技术栈，不为统一技术栈而无故重写。新项目无特殊要求时默认遵循：

- **Python 环境**：普通 Web/脚本后端用 `uv`；深度学习/模型训练用 `conda`；禁止无理由混用。纯前端项目不建 Python 环境。
- **后端**：默认 `FastAPI`；需要内置 Admin、ORM 与完整后台管理时选 `Django`；不混用多个后端框架。
- **前端**：默认 `React + TypeScript`（Node 包管理用 `npm` / `pnpm`）；普通 SPA 用 `Vite`，需 SSR/SEO/全栈路由时再用 `Next.js`。
- **基础设施**：默认不引入 Docker、K8s、Redis、消息队列等重型设施，仅在用户要求或确有必要时引入。

## 3. 任务分级与多 Agent 交接

- **小任务**（单点修复、局部微调）：检查相关代码 -> 修改并验证 -> 若影响文档则同步。极小改动可合并记录，不必单独生成日志。
- **重要任务**（新功能、Bug 修复、API/数据库/架构/依赖/运行方式变更）：
  1. 读 `AGENTS.md`、`init.md`、相关 `docs/`、最近相关 `logs/`/`requests/`，并检查 `git status`。
  2. 信息足以判断时直接推进；仅当缺失信息会明显改变方案、导致数据丢失或安全风险时向用户确认。
- **多 Agent 协作**：严禁依赖对话记忆。所有进度、遗留项与上下文交接必须落盘到 `docs/`、`logs/` 与 Git。

## 4. 开发、验证与 Git 安全

- **编码约束**：优先复用现有模块与模式，拒绝过度抽象；改数据库须考虑 Migration 与存量数据；改 API 须检查调用方、参数校验与权限；严禁硬编码 Secret、吞掉错误或绕过安全校验。
- **诚实验证**：按改动范围运行测试、Lint、类型检查或 Build；未运行或失败必须如实说明，严禁声称通过。完成后核对 `git diff`。
- **Git 红线**：保留用户已有未提交修改；未经明确授权，禁止 `git reset --hard`、`git clean -fd`、`git push --force`，未要求时不主动 Push；检查 `.gitignore`，确保 `.run/` 与密钥不入库，且不误忽略 `docs/`、`requests/`、`logs/`。

## 5. 文档与记录持续维护（重要任务必检）

1. **`docs/`**：代码导致产品规则、功能入口、架构数据流、技术栈或运行方式变化时，同步修正旧文档，不堆砌过时内容。
2. **`logs/`**：文件命名采用 `YYYYMMDD-序号-中文主题.md`，至少包含：时间、执行 Agent、目标、核心方案、增删改文件清单、实际验证结果、同步更新的文档、未完成项或交接说明。
3. **`requests/`**：保存重要新需求、关键 Bug 或方向变更；保留用户原意，后续变更采用追加而非覆盖，注意对密钥/Token 脱敏。

## 6. 多端与本地运行脚本（`sh/`）

- **多端兼容**：仅涉及 iOS/Android/RN/Expo/Flutter/PWA 时按需维护 `PLATFORM.md`；Shell 脚本默认面向 macOS/Linux，Windows 按需补 PowerShell 适配。
- **本地服务脚本**：项目含本地服务或后台进程且尚未采用 Docker Compose / PM2 / Makefile 管理时，提供可执行脚本 `./sh/start.sh`、`./sh/stop.sh`、`./sh/status.sh` 并写入 `docs/DEVELOPMENT.md`：
  - **编写规范**：POSIX Shell，基于脚本自身定位项目根目录，正确处理路径空格；PID 存 `.run/`。
  - **`start.sh`**：防重复启动，妥善管理后台进程与 PID，输出状态与访问地址，失败报错原因。
  - **`stop.sh`**：核验 PID 与进程身份后优雅退出，安全处理已停止状态；禁止粗暴 `pkill` / `killall` 或按端口强杀。
  - **`status.sh`**：同时校验 PID 有效性、端口及健康检查（区分“进程存活”与“服务健康”），清晰输出状态。
  - 若项目形态不适用（如纯脚本/纯库），不造假脚本，直接说明实际运行方式。

## 7. 交付汇报格式

重要任务完成后，仅汇报真实执行结果：
- 完成内容与核心改动文件（增/改/删）
- 实际执行的测试 / Lint / 类型检查 / Build 结果
- 同步更新的 `docs/`、`requests/`、`logs/` 及 `sh/` 变动
- 未解决问题与下一步交接建议