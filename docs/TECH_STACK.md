# 技术栈（TECH_STACK）

> **状态：已按此选型实现 v0.1.0（2026-11-29）。** 选型全部来自 `init.md` 的技术约束，并覆盖 `AI_WORKFLOW.md` §2 的通用默认（React + TypeScript、FastAPI 等）。

## 1. 选型

| 层面 | 选型 | 备注 |
| :--- | :--- | :--- |
| 平台 | Chrome 扩展，Manifest V3 | 最低 Chrome 121（`minimum_chrome_version`） |
| 语言 | 原生 HTML5、CSS3、ES6+ JavaScript | 不使用 TypeScript |
| 构建 | 无（Zero-Build） | 源码即产物，直接「加载已解压的扩展程序」 |
| 依赖 | 无第三方依赖 | 没有 `package.json`，不引用 CDN |
| 后台逻辑 | Service Worker（`background.js`） | |
| 页面界面 | Content Script + Shadow DOM（`mode: 'open'`） | 与宿主页面样式隔离 |
| 兜底界面 | Action Popup（`popup.html`） | 用于无法注入的受限页面 |
| 持久化 | `chrome.storage.local` | |
| 扩展 API | `chrome.tabs`、`chrome.windows`（聚焦窗口，无需权限）、`chrome.storage`、`chrome.commands`、`chrome.action.openPopup`、`chrome.runtime` 消息、Favicon 接口 | 统一使用 `chrome.*` 命名空间，与 `init.md` 一致 |
| 权限 | `tabs`、`storage`、`favicon` | 新增须经用户确认（`AGENTS.md` §2）。另有 content script 匹配 `<all_urls>`（安装时提示可读取所有网站数据，停靠栏注入所必需）与 `web_accessible_resources`（`content.css`、`_favicon/*`） |
| 样式 | 原生 CSS | `prefers-color-scheme` 跟随系统深浅色，`backdrop-filter` 实现磨砂玻璃，CSS 自定义属性管理配色 |

## 2. 明确禁用

- React、Vue、TypeScript、Webpack、Vite，以及任何需要编译打包的框架或工具。
- 任何第三方库，包括 npm 包、CDN 脚本、图标库和 CSS 框架。

## 3. 不适用

通用模板里的以下默认项与本项目无关：Python 环境（`uv` / `conda`）、后端框架（FastAPI / Django）、数据库、Docker / Redis / 消息队列等基础设施、`sh/` 本地服务脚本、`docs/PLATFORM.md`。

## 4. 待确认（Needs Verification）

- **开发期工具**：`init.md` 没有提到 Lint、格式化或自动化测试。零构建与零依赖约束针对的是扩展产物；是否允许只在开发期使用的工具（会带来 `node_modules/`）需用户确认，目前不引入。v0.1.0 的实测脚本只用了本机 Node.js 内置模块，放在仓库之外，未入库。
- **其他 Chromium 浏览器**：是否需要兼容 Edge 等，`init.md` 未说明；目前只在 Chrome 158 上验证过。
- **`browser.*` 命名空间**：Chrome 官方文档的部分示例已改用 `browser.*`，它的可用版本尚未核实；确认之前只用 `chrome.*`。
