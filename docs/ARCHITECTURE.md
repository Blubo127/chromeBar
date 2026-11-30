# 架构（ARCHITECTURE）

> **状态：规划架构，尚未实现。** 截至 2026-11-29，仓库内没有任何扩展代码。
> 模块划分与数据流来自 `init.md`。§4.1 的平台事实于 2026-11-29 查阅 Chrome 官方文档确认（链接见 §5）；尚未确定的内容标 `Needs Verification`。代码落地后须按真实实现修订本文。

## 1. 模块与职责

| 文件 | 运行环境 | 职责 |
| :--- | :--- | :--- |
| `manifest.json` | — | 声明 Manifest V3、`tabs` / `storage` / `favicon` 权限与全局快捷键 |
| `background.js` | Service Worker | 监听 `chrome.tabs` 的创建、更新、激活、移除事件；负责域名聚合计算、去重、暂存与恢复；向当前活跃标签页广播最新状态 |
| `content.js`、`content.css` | 网页内的 Content Script | 注入 Shadow DOM 容器；渲染四向停靠栏；处理收展状态机、搜索过滤与交互事件 |
| `popup.html`、`popup.js` | 扩展弹窗页 | 受限页面的轻量兜底面板，复用相同的数据通信逻辑 |
| `README.md` | — | 面向用户的安装步骤与快捷键说明 |

**文件位置**：按 `init.md` 的精简结构，上述文件平铺在项目根目录，加载已解压扩展时直接选择项目根目录。两点 `Needs Verification`：

- 是否改放子目录，以便打包时与 `docs/` 等文件隔离。
- 根目录整体会被 Chrome 当作扩展加载；以 `_` 开头的文件名或目录名据称是 Chrome 保留名，会导致加载失败，在根目录新增文件前需留意。

## 2. 数据流

主链路（`init.md` 指定）：`chrome.tabs` 事件 → `background.js` → `content.js`（Shadow DOM）。

- **状态下行**：background 监听标签事件，重新计算聚合结果，把最新状态广播给当前活跃标签页里的 content script。
- **操作上行**：content script 不能调用 `chrome.tabs`（§4.1 第 1 条），切换、关闭、暂存、恢复等操作一律以消息交给 background 执行。
- **popup**：与 content script 使用同一套消息协议，向 background 取数和发指令。

消息协议（消息类型与载荷结构）尚未设计：`Needs Verification`，开发时定稿后补入本文。

## 3. 状态与存储

| 数据 | 存放位置 | 依据 |
| :--- | :--- | :--- |
| 停靠位置偏好 | `chrome.storage.local` | `init.md` 明确 |
| 暂存区（被收起的聚合组） | 拟用 `chrome.storage.local` | `init.md` 只称"本地暂存区" |
| 固定（Pin）状态、当前视图、分组折叠状态 | `Needs Verification` | `init.md` 未说明是否持久化 |
| 标签实时状态与聚合结果 | 不持久化，随时由 `chrome.tabs` 的查询结果重新计算 | Service Worker 会被终止，见 §4.1 第 2 条 |

存储键名与数据结构尚未设计：`Needs Verification`。

`chrome.storage.local` 的默认配额是 10 MB（Chrome 113 及更早为 5 MB），默认对 content script 开放，用户清除缓存和浏览记录时数据仍保留（来源：Storage API）。

## 4. 平台约束与待验证技术点

### 4.1 已核实的平台事实

1. **Content script 的 API 范围**：只能直接使用 `dom`、`i18n`、`storage`，以及 `runtime` 的 `connect()`、`getManifest()`、`getURL()`、`id`、`onConnect`、`onMessage`、`sendMessage()`；Tabs API 只能在 Service Worker 和扩展页面里使用。因此标签操作必须经 background 转发。（来源：Content scripts、Tabs API）
2. **Service Worker 生命周期**：空闲 30 秒后会被终止（收到事件或调用扩展 API 会重置计时），全局变量随之丢失；事件监听器必须在脚本顶层同步注册。因此 background 不能把内存变量当作唯一数据源。（来源：Service worker lifecycle、Service worker events）
3. **`tabs` 权限的作用**：`Tab` 的 `url`、`pendingUrl`、`title`、`favIconUrl` 需要 `tabs` 权限或对应的 host 权限才能读到。（来源：Tabs API）
4. **`Tab.lastAccessed`**：标签最近一次在其窗口内变为活跃的时间（毫秒时间戳），自 Chrome 121 起可用，可作为 F2.2「按最近访问排序」的数据来源。（来源：Tabs API）
5. **Favicon 接口**：`favicon` 权限对应地址 `chrome-extension://<扩展ID>/_favicon/?pageUrl=<页面URL>&size=<尺寸>`；要在 content script 注入网页的界面里使用，必须把 `_favicon/*` 声明为 `web_accessible_resources`。（来源：Favicons）
6. **快捷键**（来源：Commands API）：
   - 组合键必须包含 `Ctrl` 或 `Alt`，`Alt+S` 符合规则；macOS 上 `Alt` 即 `Option` 键。
   - 命令默认只在 Chrome 获得焦点时生效。系统级全局命令（`"global": true`）只允许 `Ctrl+Shift+[0..9]`，所以 `init.md` 所说的"全局快捷键 `Alt+S`"只能是浏览器范围内的全局。
   - 部分系统与 Chrome 快捷键优先级更高且无法覆盖；与其他扩展冲突时，后注册的一方不生效；用户可在 `chrome://extensions/shortcuts` 修改。
   - 保留命令 `_execute_action` 不会触发 `commands.onCommand`；一个扩展最多声明 4 个建议快捷键。
7. **Popup**：action 配置了 popup 之后，`action.onClicked` 不再触发；`action.openPopup()` 自 Chrome 127 起对所有扩展可用（118–126 仅限策略安装的扩展）。（来源：Action API）
8. **manifest 声明的 CSS**：`content_scripts` 的 `css` 文件在页面 DOM 构建之前注入页面文档。（来源：Content scripts）
9. **`web_accessible_resources`**：默认没有任何资源对网页开放，因为开放后恶意网站可借此探测扩展；content script 本身不需要声明。（来源：Web accessible resources）

### 4.2 待验证与待决策（Needs Verification）

| # | 问题 | 说明 |
| :--- | :--- | :--- |
| T1 | `content.css` 如何作用于 Shadow DOM | 经 manifest `css` 注入的样式位于页面文档（§4.1 第 8 条），而文档级样式不会作用到 shadow root 内部；官方 Content scripts 文档没有提及 Shadow DOM。候选方案：在 shadow root 内用 `<link>` 引入（预计需要把 `content.css` 声明为 `web_accessible_resources`），或由 `content.js` 取得样式文本后以 `<style>` / `adoptedStyleSheets` 注入。需实测后定案。 |
| T2 | 已打开标签页的注入 | 扩展安装或更新后，已打开的页面能否自动获得 content script，官方文档没有说明（通常认为不能）。若不能，则需要用户刷新页面，或申请 `scripting` 加 host 权限做程序化注入；后者超出权限基线，须用户确认。 |
| T3 | 广播目标与失败处理 | 多窗口下每个窗口各有一个活跃标签页；向没有 content script 的页面（受限页面、T2 的情形）发消息会失败，需要捕获。切换到某个标签时如何保证它的停靠栏拿到最新状态（推送还是拉取）待设计。 |
| T4 | 受限页面上的快捷键 | 受限页面没有 content script。按下快捷键时是调用 `action.openPopup()` 打开兜底面板（需 Chrome 127+），还是不响应，待定。 |
| T5 | 无法注入的页面范围 | `init.md` 举例 `chrome://` 与空白新标签页；完整范围（如 Chrome 应用商店）待核实。 |
| T6 | Favicon 来源 | `_favicon` 接口需要声明 `web_accessible_resources`（网页可借此探测扩展，见 §4.1 第 9 条）；`Tab.favIconUrl` 直接加载站点图标，是否受宿主页面 CSP 或混合内容限制待实测。两者取其一或组合。 |
| T7 | 域名聚类算法 | 见 `PRODUCT_SPEC.md` P2。 |
| T8 | `/` 与宿主页面快捷键的冲突 | 不少网站自己用 `/` 聚焦搜索。需限定只在停靠栏展开且焦点不在页面输入框时拦截，具体规则待定。 |
| T9 | 最低 Chrome 版本 | 取决于最终使用的 API：`Tab.lastAccessed` 需要 121+，`action.openPopup()` 需要 127+；`favicon` 权限的起始版本官方页面没有注明。 |
| T10 | 默认工具栏图标 | 不提供图标文件时工具栏显示什么，官方 Action 文档没有说明。见 `PRODUCT_SPEC.md` P11。 |

## 5. 参考文档

- Content scripts：<https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts>
- Service worker lifecycle：<https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle>
- Service worker events：<https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/events>
- Tabs API：<https://developer.chrome.com/docs/extensions/reference/api/tabs>
- Storage API：<https://developer.chrome.com/docs/extensions/reference/api/storage>
- Favicons：<https://developer.chrome.com/docs/extensions/how-to/ui/favicons>
- Web accessible resources：<https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources>
- Commands API：<https://developer.chrome.com/docs/extensions/reference/api/commands>
- Action API：<https://developer.chrome.com/docs/extensions/reference/api/action>
