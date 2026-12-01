# 架构（ARCHITECTURE）

> **状态：已按真实实现修订（当前版本 `1.0.0-alpha.1`）。** §5 的平台事实来自 Chrome 官方文档（链接见 §7）与本项目在 Chrome 158 上的实测。

## 1. 模块与职责

所有扩展文件平铺在项目根目录，加载已解压扩展时直接选择根目录。

| 文件 | 运行环境 | 职责 |
| :--- | :--- | :--- |
| `manifest.json` | — | MV3 声明：权限 `tabs` / `storage` / `favicon`；命令 `toggle-bar`（`Alt+S`）；content script 匹配 `<all_urls>`；`web_accessible_resources` 开放 `content.css` 与 `_favicon/*`；`minimum_chrome_version` 121；版本号 `version` + `version_name`（规则见 `DEVELOPMENT.md` §5） |
| `background.js` | Service Worker | 监听 `chrome.tabs` / `chrome.windows` / `chrome.storage` 事件；计算域名、重复标签；执行切换、关闭、暂存、恢复、去重；向各窗口的活跃标签页与 popup 广播状态；处理快捷键 |
| `content.js` | Content Script；同时被 `popup.html` 以普通脚本引入 | 界面层。导出 `createApp(mode)`，包含渲染、搜索、收展状态机与全部交互。作为 content script 时自行创建 Shadow DOM 宿主并挂载 `dock` 模式；在扩展页面中只把 `createApp` 挂到 `window.ChromeBar` |
| `content.css` | Shadow DOM 内的 `<link>`；`popup.html` 的 `<link>` | 停靠栏与 popup 共用的全部样式。**不**写进 manifest 的 `content_scripts.css`，因此不会进入宿主页面文档 |
| `popup.html`、`popup.js` | 扩展弹窗页 | 引入 `content.css` 与 `content.js`，调用 `ChromeBar.createApp('popup')` 挂载同一套面板；切换标签后关闭弹窗 |
| `README.md` | — | 面向用户的安装与使用说明 |

注意：根目录整体被 Chrome 当作扩展加载。以 `_` 开头的文件或目录名是 Chrome 保留名，会导致加载失败（`Needs Verification`，未实测），新增文件时避开。

## 2. 数据流

```
chrome.tabs / windows / storage 事件
        │  （60ms 防抖）
        ▼
background.js ── buildState() ──► tabs.sendMessage → 每个普通窗口的活跃标签页（content.js）
        ▲                      └► runtime.sendMessage → popup（若打开）
        │
        └── runtime.sendMessage ◄── content.js / popup 的取数与操作请求
```

- **状态下行（推）**：标签事件触发防抖广播，只发给各窗口的活跃标签页；没有 content script 的页面发送失败属预期，已捕获。
- **状态下行（拉）**：停靠栏每次展开、页面重新可见、执行完任一操作后，都会主动 `getState`，因此不依赖是否收到过广播。
- **操作上行**：content script 不能调用 `chrome.tabs`，所有标签操作以消息交给 background 执行。
- **偏好**：content / popup 直接读写 `chrome.storage.local` 的 `prefs`，并通过 `storage.onChanged` 在所有页面间同步。

## 3. 消息协议

所有消息都是 `{ type: string, ... }`。background 校验 `sender.id` 为本扩展，并校验参数类型。

**content / popup → background**（`chrome.runtime.sendMessage`），响应统一为 `{ ok: true, ...data }` 或 `{ ok: false, error }`：

| type | 参数 | 返回 data | 行为 |
| :--- | :--- | :--- | :--- |
| `getState` | — | `{ state, self }` | 取完整状态；`self` 为发送方所在的 `{ tabId, windowId }`（popup 取最近聚焦窗口的活跃标签） |
| `activateTab` | `tabId: number` | — | 激活标签并聚焦其窗口 |
| `closeTabs` | `tabIds: number[]` | — | 关闭标签 |
| `stashGroup` | `tabIds: number[]`, `name?: string` | `{ stashed }` | 先写入暂存区，再关闭这些标签 |
| `restoreStash` | `id: string` | `{ restored, failed }` | 在发送方窗口后台打开全部网址，成功的从条目中移除 |
| `deleteStash` | `id: string` | — | 删除暂存条目 |
| `dedupe` | — | `{ closed }` | 关闭重复标签 |

**background → content / popup**，接收方回 `{ ok: true }`：

| type | 载荷 | 说明 |
| :--- | :--- | :--- |
| `state` | `{ state, self? }` | 状态广播；发给 popup 时不带 `self` |
| `toggle` | — | 快捷键触发，仅停靠栏处理 |

**`state` 结构**：

```
{
  tabs: [{ id, windowId, title, url, domain, active, audible, lastAccessed }],  // 按窗口、索引排序
  stashes: [{ id, name, createdAt, tabs: [{ url, title }] }],                    // 新的在前
  duplicateCount: number
}
```

`domain` 是 background 计算出的聚合键；按键分组、搜索过滤与排序在界面层完成。

## 4. 状态与存储

`chrome.storage.local` 的两个键：

| 键 | 结构 | 写入方 |
| :--- | :--- | :--- |
| `prefs` | `{ side: 'left'\|'top'\|'right'\|'bottom', pinned: boolean, view: 'group'\|'flat', collapsed: string[] }`（`collapsed` 为已折叠分组的域名键） | content / popup |
| `stashes` | 见 §3 的 `stashes` | background（读-改-写经串行队列） |

读取时都经过 `sanitize*` 校验并补默认值，改结构时须保持对存量数据的兼容。

标签实时状态不持久化：Service Worker 空闲约 30 秒即被终止，`background.js` 不保留任何内存状态，每次都从 `chrome.tabs.query` 重新计算。临时展开（悬停 / 快捷键）是各页面内的瞬时状态，不持久化。

## 5. 关键实现决策与平台事实

1. **样式进入 Shadow DOM**：在 shadow root 内放 `<link rel="stylesheet" href="chrome-extension://…/content.css">`，为此把 `content.css` 声明为 `web_accessible_resources`。样式加载完成前根节点保持 `hidden`；加载失败则移除停靠栏。实测在 `default-src 'none'; style-src 'none'; img-src 'none'` 的严格 CSP 页面上样式与图标仍正常加载。
2. **Favicon**：统一用 `chrome-extension://<id>/_favicon/?pageUrl=…&size=32`（`favicon` 权限 + `web_accessible_resources`）。暂存区的条目没有对应标签，也能靠网址取到图标。代价是网页可以借这两个可访问资源探测到本扩展已安装。
3. **宿主节点**：`<div id="chromebar-host">` 追加到 `<html>` 下，内联样式 `all: initial` + 零尺寸 `position: fixed` + 最大 `z-index`；面板与感应条各自 `position: fixed`。只在顶层框架、HTML 文档、非无痕上下文中挂载。
4. **不可信输入**：标题、URL 只经 `textContent` / 属性写入；界面事件一律要求 `isTrusted`，页面脚本合成的点击、悬停不会触发任何操作。
5. **Shadow DOM 为 `open`（`init.md` 硬约束）的后果**：页面脚本可读取展开状态下的标签标题与网址。缓解：收起时清空列表。见 `PRODUCT_SPEC.md` P5。
6. **按键隔离**：面板内的键盘事件在 shadow 内停止冒泡，不触发网站快捷键（网站在捕获阶段注册的监听仍会先收到）。
7. **扩展重载**：旧页面中的脚本在首次通信失败时检测到上下文失效并自毁；新脚本注入时先移除残留的宿主节点。扩展安装 / 更新后已打开的页面不会自动获得 content script，需刷新。
8. **快捷键**：`commands.onCommand` → 向活跃标签页发 `toggle`；发送失败（受限页面）时调用 `action.openPopup()`（Chrome 127+，失败只记日志）。命令只在 Chrome 聚焦时生效，无法做成系统级全局快捷键（系统级只允许 `Ctrl+Shift+[0..9]`）。
9. **其他平台事实**：content script 只能直接使用 `storage`、`runtime` 的消息相关接口等少数 API；事件监听器须在 Service Worker 顶层同步注册；`Tab.lastAccessed` 自 Chrome 121 起可用；配置了 popup 后 `action.onClicked` 不再触发。

## 6. 待验证

| # | 问题 | 说明 |
| :--- | :--- | :--- |
| T1 | 真实按键触发 `Alt+S` | 验证时用等效的 `toggle` 消息代替，命令注册本身与 macOS 上的按键可用性未实测 |
| T2 | 受限页面上的 `action.openPopup()` | 未实测 |
| T3 | 无法注入的页面完整范围 | 已知 `chrome://`、新标签页、Chrome 应用商店；其余未核实 |
| T4 | 多窗口、无痕窗口 | 逻辑已写，未实测 |
| T5 | 对 `<html>` 设置了 `transform` / `filter` 的网页 | 这类页面会改变 `position: fixed` 的参照，停靠栏位置可能异常，未实测 |

## 7. 参考文档

- Content scripts：<https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts>
- Service worker lifecycle：<https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle>
- Tabs API：<https://developer.chrome.com/docs/extensions/reference/api/tabs>
- Storage API：<https://developer.chrome.com/docs/extensions/reference/api/storage>
- Favicons：<https://developer.chrome.com/docs/extensions/how-to/ui/favicons>
- Web accessible resources：<https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources>
- Commands API：<https://developer.chrome.com/docs/extensions/reference/api/commands>
- Action API：<https://developer.chrome.com/docs/extensions/reference/api/action>
