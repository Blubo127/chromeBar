# 开发与运行（DEVELOPMENT）

> **状态：v0.1.0 已可运行（2026-11-29）。** 加载与功能在 Chrome 158（macOS）上通过 DevTools 协议实测；通过 `chrome://extensions` 界面手动加载的流程是标准流程，本次未由 Agent 操作。

## 1. 环境

- **浏览器**：Chrome 121 及以上（`manifest.json` 的 `minimum_chrome_version`；`Tab.lastAccessed` 需要 121，受限页面的快捷键兜底 `action.openPopup()` 需要 127）。
- **工具链**：不需要 Node.js、Python、包管理器或任何构建工具。
- **Git**：仓库已初始化，按 `AGENTS.md` §5 执行 `git status` / `git diff` 检查。

## 2. 加载与运行

1. 打开 `chrome://extensions`，开启右上角的「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择项目根目录。
3. 刷新已打开的网页或新开网页，页面边缘出现感应条；在 `chrome://` 等受限页面点击工具栏图标使用 popup。

改动代码后：在 `chrome://extensions` 点击扩展卡片上的刷新按钮，再刷新目标网页（旧页面里的停靠栏会在下一次操作时自行移除）。

## 3. 调试入口

| 目标 | 入口 |
| :--- | :--- |
| `background.js` | `chrome://extensions` 扩展卡片上的「Service Worker」链接 |
| 停靠栏 | 目标网页的 DevTools：Elements 中 `<html>` 末尾的 `#chromebar-host` → `#shadow-root`；Console 的执行上下文切换到本扩展 |
| `popup` | 右键工具栏图标 →「检查弹出内容」；或直接在标签页打开 `chrome-extension://<扩展ID>/popup.html` |
| 快捷键 | `chrome://extensions/shortcuts` |
| 存储内容 | 在 Service Worker 的 Console 执行 `chrome.storage.local.get(null).then(console.log)`；清空用 `chrome.storage.local.clear()` |

## 4. 验证

仓库内没有自动化测试与 Lint（是否引入开发期工具待用户确认，见 `TECH_STACK.md` §4）。

- **语法检查**（需本机有 Node.js，可选）：`node --check background.js && node --check content.js && node --check popup.js`。
- **手动走查**：加载扩展后对照 `PRODUCT_SPEC.md` 的功能清单验证。至少覆盖：受改动影响的功能、四个停靠方向、浅色与深色模式、一个受限页面上的 popup。
- **脚本化实测（可选做法）**：Chrome 137 起正式版不再支持 `--load-extension`。v0.1.0 的验证是用临时脚本通过 `--remote-debugging-pipe --enable-unsafe-extension-debugging` 启动一个独立临时配置的 Chrome，再用 DevTools 协议的 `Extensions.loadUnpacked` 加载本目录，并以 `Input.dispatch*` 发送真实（`isTrusted`）的鼠标键盘事件。脚本未入库（零依赖约束下是否保留开发期脚本待用户确认）；做法与覆盖项记录在 `logs/20261129-02-核心功能首版实现.md`。注意本机若配置了系统代理，测试用的本地域名需加 `--no-proxy-server`。
- 汇报时写明实际验证了哪些项、哪些没有验证。

## 5. 本地服务脚本

不适用。本项目没有本地服务或后台进程，不提供 `sh/` 脚本；`.run/` 目前没有用途，只是按规范保持忽略。
