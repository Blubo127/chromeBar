# chromeBar

[简体中文](#简体中文) | [English](#english)

---

## 简体中文

超轻量、零依赖的 Chrome 标签页聚合栏（Manifest V3）。它在网页边缘放一条可停靠到上下左右任意一侧的标签栏，把同一网站的标签自动归为一组，并且可以把整组标签暂存起来、关闭以释放内存，需要时再一键恢复。

- **零构建、零依赖**：纯原生 HTML / CSS / JavaScript，下载后直接加载即可运行。
- **四向停靠**：左、右、上、下任意一侧，可收起为一条细感应条。
- **按域名聚合**：同一网站的标签自动成组，可整组折叠、关闭、暂存。
- **本地运行**：数据只保存在本机，扩展不发起任何网络请求。

### 目录

- [安装](#安装)
- [快速上手](#快速上手)
- [展开、收起与固定](#展开收起与固定)
- [更换停靠位置](#更换停靠位置)
- [管理标签](#管理标签)
- [分组与视图](#分组与视图)
- [暂存与恢复](#暂存与恢复)
- [搜索](#搜索)
- [清理重复标签](#清理重复标签)
- [在受限页面使用](#在受限页面使用)
- [快捷键一览](#快捷键一览)
- [权限与隐私](#权限与隐私)
- [常见问题](#常见问题)
- [更新与卸载](#更新与卸载)

### 安装

需要 **Chrome 121 或更高版本**。

1. 获取代码：

   ```bash
   git clone https://github.com/Blubo127/chromeBar.git
   ```

   也可以在 GitHub 页面点击 **Code → Download ZIP**，下载后解压。

2. 在地址栏打开 `chrome://extensions`，开启右上角的 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择刚才的 `chromeBar` 文件夹（里面有 `manifest.json` 的那一层）。
4. **刷新已经打开的网页**，或者新开一个网页。

安装时 Chrome 会提示扩展可以「读取和更改您在所有网站上的数据」。这是因为标签栏需要显示在每一个网页里，详见[权限与隐私](#权限与隐私)。

建议在扩展图标菜单（地址栏右侧的拼图图标）里把 chromeBar 固定到工具栏，方便在受限页面使用。

### 快速上手

1. 打开任意普通网页，页面**左侧边缘中部**会有一条很细的半透明竖条，这就是感应条。
2. 把鼠标移到感应条上，标签栏展开，列出所有窗口里打开的标签页。
3. 单击任意一行，切换到那个标签页。
4. 鼠标移出标签栏，它会自动收起。

想让它一直显示，点击感应条，或点击标签栏右上角的图钉。

### 展开、收起与固定

标签栏有三种展开方式：

| 方式 | 如何触发 | 何时收起 |
| :--- | :--- | :--- |
| 悬停展开 | 鼠标移到感应条上停留片刻 | 鼠标移出标签栏 |
| 快捷键展开 | 按 `Alt+S`（macOS 为 `Option+S`） | 再按一次快捷键、按 `Esc`、点击栏外，或切换标签后 |
| 固定 | 点击感应条，或点击右上角的图钉 | 再点一次图钉，或按快捷键 |

- 用快捷键展开时，光标会自动进入搜索框，可以直接输入。
- 固定状态对所有网页生效，并且会被记住。
- 取消固定后标签栏不会立刻消失，鼠标移出后才收起。
- 网页进入全屏（例如看视频）时，标签栏自动隐藏。

标签栏是悬浮在网页上方的，不会挤压或改变网页本身的布局。

### 更换停靠位置

两种方式，任选其一：

- **按钮**：点击工具栏右侧的四个方向图标，分别停靠到左、上、右、下。
- **拖拽**：按住标签栏左上角的六点手柄拖动，屏幕上会出现一个虚线框提示将要停靠的位置，松开鼠标即吸附到最近的一侧。

停靠在左右两侧时，标签竖向排成一列；停靠在上下两侧时，标签横向排开，放不下时自动换行。

停靠位置会被记住，并在所有网页上保持一致。

### 管理标签

| 想做的事 | 操作 |
| :--- | :--- |
| 切换到某个标签页 | 单击它。如果它在另一个窗口，那个窗口会被带到前面 |
| 关闭某个标签页 | 用鼠标中键点击它，或把鼠标移到它上面后点右侧的 `×` |
| 认出当前所在的标签页 | 它有底色高亮，标题加粗 |
| 找出正在发声的标签页 | 标题右侧有一个喇叭图标 |

列表包含所有普通窗口里的标签页，不包含无痕窗口。

### 分组与视图

工具栏左侧有两个按钮，用来切换视图：

- **聚合**（默认）：同一网站的标签归为一组。组头显示网站图标、域名和标签数量。
  - 点击组头：折叠或展开这一组。
  - 把鼠标移到组头上，右侧出现两个按钮：
    - 收纳盒图标：暂存并关闭整组（见下一节）。
    - `×`：关闭整组所有标签。
  - 某个网站只有一个标签时，不显示组头，直接显示这个标签。
- **最近**：不分组，按最近访问的时间从新到旧排列，适合快速回到刚才看过的页面。

分组规则：`www.` 前缀会被忽略，子域名归入主域名。例如 `gist.github.com` 和 `github.com` 属于同一组；`foo.github.io` 和 `bar.github.io` 这类托管站点则各自成组。

### 暂存与恢复

暂存用来处理「暂时用不到、但又不想丢掉」的一组标签：把它们保存下来并关闭，释放浏览器内存。

**暂存**：在「聚合」视图里，把鼠标移到组头，点击收纳盒图标。这一组的网址会先保存到本机，然后标签页被关闭。

**恢复**：暂存的分组显示在列表底部的「暂存区」里，每一条显示域名、标签数量和暂存时间。点击某一条，整组标签会在当前窗口后台重新打开，这一条随之从暂存区消失。

**删除**：把鼠标移到暂存条目上，点击右侧的 `×`，按钮会变成「确认删除」，再点一次才真正删除。删除后无法恢复。

说明：

- 暂存的内容在关闭浏览器、重启电脑后仍然保留。
- 恢复时网页是重新加载的，页面里未保存的内容（例如填了一半的表单）不会保留。
- 如果正在搜索，暂存和关闭整组只作用于当前显示出来的匹配标签。

### 搜索

1. 展开标签栏后按 `/`，光标进入搜索框（用快捷键展开时已自动进入）。
2. 输入关键词，列表立即按**标题或网址**过滤，不区分大小写。
3. 输入多个词并用空格隔开，会只显示同时包含所有词的标签。
4. 按 `↑` `↓` 选择，按 `Enter` 跳转到选中的标签（默认是第一条）。
5. 按 `Esc` 清空搜索；搜索框已经为空时，按 `Esc` 收起标签栏（固定状态下不会收起）。

如果光标正在网页自己的输入框里，按 `/` 会正常输入字符，不会被拦截。

### 清理重复标签

工具栏上有一个两个方块叠在一起的图标。有重复标签时，它旁边会显示重复的数量；点击它，多余的标签会被关闭。

- 只有网址**完全相同**的标签才算重复。
- 每组重复的标签保留一个：优先保留当前正在看的那个，否则保留最近访问过的那个。
- 没有重复标签时，按钮是灰色的。

### 在受限页面使用

出于浏览器的安全限制，下列页面无法显示标签栏：

- `chrome://` 开头的页面（设置、扩展管理、历史记录等）
- 新标签页
- Chrome 应用商店

在这些页面上，点击工具栏上的 chromeBar 图标，会弹出一个功能相同的面板：可以搜索、切换、关闭、分组、暂存、恢复和清理重复。在这些页面上按 `Alt+S` 也会尝试打开这个面板。

### 快捷键一览

| 按键 | 作用 |
| :--- | :--- |
| `Alt+S`（macOS：`Option+S`） | 展开 / 收起标签栏 |
| `/` | 聚焦搜索框（标签栏展开时） |
| `↑` / `↓` | 在搜索框中移动选中项 |
| `Enter` | 跳转到选中的标签页 |
| `Esc` | 清空搜索；再按一次收起标签栏（未固定时） |
| 鼠标中键 | 关闭标签页 |

修改展开快捷键：打开 `chrome://extensions/shortcuts`，找到 chromeBar 重新设置。如果 `Alt+S` 没有反应，通常是被系统或其他扩展占用了，在这里换一个组合键即可。

### 权限与隐私

| 权限 | 用途 |
| :--- | :--- |
| `tabs` | 读取标签页的标题和网址，切换、关闭和打开标签页 |
| `storage` | 在本机保存停靠位置、视图等偏好，以及暂存区 |
| `favicon` | 显示网站图标 |
| 在所有网站上运行 | 把标签栏显示在每一个网页里 |

- 所有数据只保存在本机的 `chrome.storage.local` 中。扩展不包含任何联网代码，不收集、不上传任何信息。
- 需要了解的一点：标签栏是嵌入在网页里的（使用开放模式的 Shadow DOM）。当标签栏**处于展开状态**时，当前网页自身的脚本在技术上可以读取栏中显示的标签标题和网址。收起时列表会被清空，网页无法读取。如果你介意这一点，在不信任的网站上保持标签栏收起、不要固定即可；点击工具栏图标打开的弹出面板不受此影响。

### 常见问题

**安装后网页上没有出现感应条。**
已经打开的网页需要刷新一次。另外确认当前不是受限页面（见[在受限页面使用](#在受限页面使用)）。

**按 `Alt+S` 没有反应。**
打开 `chrome://extensions/shortcuts` 检查快捷键是否已设置、是否与其他扩展冲突，必要时换一个组合键。快捷键只在 Chrome 窗口处于前台时有效。

**在 GitHub 等网站上，按 `/` 不再触发网站自己的搜索。**
标签栏展开（尤其是固定）时，`/` 会优先聚焦 chromeBar 的搜索框。收起标签栏或取消固定后，网站自己的快捷键恢复正常。

**标签栏挡住了网页内容。**
标签栏是悬浮层。取消固定让它自动收起，或者把它换到另一侧。

**无痕窗口里看不到标签栏。**
这是有意为之：扩展不处理无痕窗口的标签页。

**更新扩展后，旧网页里的标签栏消失了。**
刷新那个网页即可。

### 更新与卸载

- **更新**：在 `chromeBar` 文件夹里执行 `git pull`（或重新下载并覆盖），然后在 `chrome://extensions` 点击 chromeBar 卡片上的刷新按钮，再刷新已打开的网页。
- **卸载**：在 `chrome://extensions` 点击 chromeBar 卡片上的 **移除**。偏好设置和暂存区会一并删除；如果暂存区里还有需要的分组，请先恢复它们。

---

## English

An ultra-light, zero-dependency tab manager bar for Chrome (Manifest V3). It adds a bar at the edge of every web page that can dock to any of the four sides, automatically groups tabs from the same site, and lets you stash a whole group — saving it and closing its tabs to free memory — then bring it back with one click.

- **No build step, no dependencies**: plain HTML, CSS and JavaScript. Download it and load it.
- **Docks to four sides**: left, right, top or bottom, and collapses to a thin strip.
- **Groups by domain**: tabs from the same site are grouped; collapse, close or stash a whole group.
- **Runs locally**: data stays on your machine and the extension makes no network requests.

### Contents

- [Install](#install)
- [Quick start](#quick-start)
- [Expand, collapse and pin](#expand-collapse-and-pin)
- [Change the dock side](#change-the-dock-side)
- [Manage tabs](#manage-tabs)
- [Groups and views](#groups-and-views)
- [Stash and restore](#stash-and-restore)
- [Search](#search)
- [Clean up duplicate tabs](#clean-up-duplicate-tabs)
- [On restricted pages](#on-restricted-pages)
- [Shortcuts](#shortcuts)
- [Permissions and privacy](#permissions-and-privacy)
- [Troubleshooting](#troubleshooting)
- [Update and uninstall](#update-and-uninstall)

> The interface is currently in Simplified Chinese only. The button labels are quoted below with their meaning.

### Install

Requires **Chrome 121 or later**.

1. Get the code:

   ```bash
   git clone https://github.com/Blubo127/chromeBar.git
   ```

   Or click **Code → Download ZIP** on GitHub and unzip it.

2. Open `chrome://extensions` and turn on **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the `chromeBar` folder (the one that contains `manifest.json`).
4. **Reload the pages you already have open**, or open a new one.

Chrome will warn that the extension can "read and change all your data on all websites". The bar has to appear inside every page, which is what this refers to; see [Permissions and privacy](#permissions-and-privacy).

Pinning chromeBar to the toolbar (via the puzzle-piece menu next to the address bar) makes it easier to reach on restricted pages.

### Quick start

1. Open any ordinary web page. A thin translucent strip sits at the **middle of the left edge** — this is the handle.
2. Move the mouse onto the handle. The bar expands and lists the tabs open in all your windows.
3. Click any row to switch to that tab.
4. Move the mouse away and the bar collapses again.

To keep it open, click the handle, or click the pin icon at the top-right of the bar.

### Expand, collapse and pin

There are three ways to open the bar:

| Mode | How to trigger | When it closes |
| :--- | :--- | :--- |
| Hover | Rest the mouse on the handle | When the mouse leaves the bar |
| Shortcut | Press `Alt+S` (`Option+S` on macOS) | Press the shortcut again, press `Esc`, click outside the bar, or switch tabs |
| Pinned | Click the handle, or the pin icon | Click the pin again, or press the shortcut |

- Opening with the shortcut puts the cursor in the search box, so you can type straight away.
- Pinning applies to every page and is remembered.
- After unpinning, the bar stays open until the mouse leaves it.
- The bar hides while a page is in fullscreen (for example, a video).

The bar floats above the page. It never pushes or reflows the page's own layout.

### Change the dock side

Either of these works:

- **Buttons**: the four icons at the right of the toolbar dock the bar to the left, top, right or bottom.
- **Drag**: hold the six-dot grip at the top-left of the bar and drag. A dashed outline shows where the bar will land; release to snap to the nearest side.

On the left or right, tabs form a vertical list. On the top or bottom, they flow horizontally and wrap when they run out of room.

The side is remembered and is the same on every page.

### Manage tabs

| To do this | Do this |
| :--- | :--- |
| Switch to a tab | Click it. If it is in another window, that window comes to the front |
| Close a tab | Middle-click it, or hover it and click the `×` on the right |
| Spot the tab you are on | It has a highlighted background and a bold title |
| Find a tab playing sound | It shows a speaker icon after the title |

The list covers tabs in all normal windows. Incognito windows are not included.

### Groups and views

Two buttons at the left of the toolbar switch the view:

- **聚合 (Grouped, default)**: tabs from the same site form a group. The header shows the site icon, the domain and the number of tabs.
  - Click the header to collapse or expand the group.
  - Hover the header to reveal two buttons on the right:
    - Box icon: stash and close the whole group (see the next section).
    - `×`: close every tab in the group.
  - A site with only one tab has no header; the tab is shown on its own.
- **最近 (Recent)**: no grouping. Tabs are listed from most to least recently visited, which is handy for jumping back to something you were just looking at.

Grouping rule: a leading `www.` is ignored and subdomains join their main domain. `gist.github.com` and `github.com` are one group, while hosted sites such as `foo.github.io` and `bar.github.io` each get their own.

### Stash and restore

Stashing is for a set of tabs you do not need right now but do not want to lose: they are saved and closed, which frees browser memory.

**Stash**: in the Grouped view, hover a group header and click the box icon. The group's addresses are saved to your machine first, and then its tabs are closed.

**Restore**: stashed groups appear at the bottom of the list under **暂存区 (Stash)**. Each entry shows the domain, the number of tabs and when it was stashed. Click an entry to reopen the whole group in the background of the current window; the entry then leaves the stash.

**Delete**: hover a stash entry and click the `×`. The button changes to **确认删除 (Confirm delete)**; click it again to delete. This cannot be undone.

Notes:

- The stash survives closing the browser and restarting the computer.
- Restored pages are loaded afresh, so unsaved content in a page (a half-filled form, for example) is not kept.
- While a search is active, stashing or closing a group affects only the matching tabs currently shown.

### Search

1. With the bar open, press `/` to move to the search box (opening with the shortcut does this for you).
2. Type a keyword. The list filters instantly by **title or address**, ignoring case.
3. Separate several words with spaces to show only tabs that contain all of them.
4. Press `↑` / `↓` to move the selection and `Enter` to jump to the selected tab (the first match by default).
5. Press `Esc` to clear the search. With the box already empty, `Esc` collapses the bar (unless it is pinned).

If the cursor is in one of the page's own input fields, `/` types a character as usual and is not intercepted.

### Clean up duplicate tabs

The toolbar has an icon of two overlapping squares. When duplicates exist it shows how many; click it to close the extra tabs.

- Tabs count as duplicates only when their addresses are **exactly the same**.
- One tab from each set is kept: the one you are on if it is among them, otherwise the most recently visited.
- The button is greyed out when there are no duplicates.

### On restricted pages

Browser security rules prevent the bar from appearing on:

- pages starting with `chrome://` (settings, extensions, history and so on)
- the new tab page
- the Chrome Web Store

On these pages, click the chromeBar icon in the toolbar to open a popup panel with the same features: search, switch, close, group, stash, restore and remove duplicates. Pressing `Alt+S` on these pages also tries to open the panel.

### Shortcuts

| Key | Action |
| :--- | :--- |
| `Alt+S` (macOS: `Option+S`) | Expand / collapse the bar |
| `/` | Focus the search box (while the bar is open) |
| `↑` / `↓` | Move the selection in search |
| `Enter` | Jump to the selected tab |
| `Esc` | Clear the search; press again to collapse the bar (when not pinned) |
| Middle click | Close a tab |

To change the expand shortcut, open `chrome://extensions/shortcuts` and set a new one for chromeBar. If `Alt+S` does nothing, it is usually taken by the system or another extension; choose a different combination there.

### Permissions and privacy

| Permission | Used for |
| :--- | :--- |
| `tabs` | Reading tab titles and addresses; switching, closing and opening tabs |
| `storage` | Saving the dock side, view and other preferences, and the stash, on your machine |
| `favicon` | Showing site icons |
| Run on all sites | Showing the bar inside every web page |

- All data is kept in `chrome.storage.local` on your machine. The extension contains no networking code and collects or uploads nothing.
- One thing to be aware of: the bar is embedded in the page (using an open-mode Shadow DOM). While the bar is **expanded**, the current page's own scripts are technically able to read the tab titles and addresses shown in it. When the bar is collapsed the list is emptied and the page has nothing to read. If this matters to you, keep the bar collapsed and unpinned on sites you do not trust; the popup panel opened from the toolbar icon is not affected.

### Troubleshooting

**No handle appears after installing.**
Pages that were already open need one reload. Also check that you are not on a restricted page (see [On restricted pages](#on-restricted-pages)).

**`Alt+S` does nothing.**
Open `chrome://extensions/shortcuts` and check that the shortcut is set and does not clash with another extension; pick a different one if needed. The shortcut only works while a Chrome window is in the foreground.

**On GitHub and similar sites, `/` no longer triggers the site's own search.**
While the bar is open (especially when pinned), `/` focuses chromeBar's search box first. Collapse or unpin the bar and the site's shortcut works again.

**The bar covers part of the page.**
The bar is an overlay. Unpin it so it collapses by itself, or dock it to another side.

**The bar does not appear in incognito windows.**
This is intentional: the extension does not handle tabs in incognito windows.

**The bar disappeared from an old page after updating the extension.**
Reload that page.

### Update and uninstall

- **Update**: run `git pull` in the `chromeBar` folder (or download again and overwrite), click the reload button on the chromeBar card in `chrome://extensions`, then reload your open pages.
- **Uninstall**: click **Remove** on the chromeBar card in `chrome://extensions`. Preferences and the stash are deleted with it, so restore any stashed groups you still need first.
