# 开发与运行（DEVELOPMENT）

> **状态：尚无可运行代码。** 截至 2026-11-29，仓库里只有规范与文档。§2、§3 是代码就绪后的预期流程，还没有实际执行过；首次跑通后请据实修订。

## 1. 环境

- **浏览器**：Chrome。最低版本 `Needs Verification`（见 `ARCHITECTURE.md` T9）。
- **工具链**：不需要 Node.js、Python、包管理器或任何构建工具（Zero-Build，见 `TECH_STACK.md`）。
- **Git**：当前目录**尚未初始化为 Git 仓库**（2026-11-29 检查）。在初始化之前，`AGENTS.md` 要求的 `git status` / `git diff` 检查无法执行；是否以及何时 `git init` 由用户决定。`.gitignore` 已就绪。

## 2. 加载与运行（预期流程）

1. 打开 `chrome://extensions`，开启右上角的「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择 `manifest.json` 所在目录（按当前规划即项目根目录）。
3. 打开或刷新任意普通网页，停靠栏应出现在页面边缘；在 `chrome://` 等受限页面，点击工具栏图标使用 popup 面板。

改动代码后，先在 `chrome://extensions` 点击扩展卡片上的刷新按钮，再刷新目标网页（content script 只在页面加载时注入）。

## 3. 调试入口

| 目标 | 入口 |
| :--- | :--- |
| `background.js` | `chrome://extensions` 扩展卡片上的「Service Worker」链接 |
| `content.js` | 目标网页的 DevTools：Console 的执行上下文切换到本扩展，或 Sources → Content scripts |
| `popup` | 右键工具栏图标，选择检查弹出内容（Inspect popup） |
| 快捷键 | `chrome://extensions/shortcuts` |
| 存储内容 | 在 Service Worker 的 Console 中执行 `chrome.storage.local.get(null).then(console.log)` |

## 4. 验证

- 没有构建步骤，自动化测试与 Lint 均未配置（是否引入开发期工具见 `TECH_STACK.md` §4）。
- 目前唯一的验证方式，是在 Chrome 中加载扩展后对照 `PRODUCT_SPEC.md` 的功能清单手动走查。至少覆盖：受改动影响的功能、四个停靠方向、浅色与深色模式，以及一个受限页面上的 popup。
- 汇报时写明实际验证了哪些项、哪些没有验证。

## 5. 本地服务脚本

不适用。本项目没有本地服务或后台进程，所以不提供 `sh/start.sh`、`sh/stop.sh`、`sh/status.sh`；`.run/` 目前没有用途，只是按规范保持忽略。
