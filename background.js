'use strict';

// chromeBar Service Worker
// 链路：chrome.tabs 事件 → 本文件（聚合计算、去重、暂存）→ content.js / popup。
// Service Worker 随时可能被终止，这里不把内存变量当作数据源：
// 标签状态每次都从 chrome.tabs 重新查询，暂存区保存在 chrome.storage.local。

const STASH_KEY = 'stashes';
const BROADCAST_DELAY_MS = 60;

// ---------- 域名聚合 ----------

// 近似的「可注册域」计算（零依赖，不内置完整 Public Suffix List）。
const SECOND_LEVEL_LABELS = new Set(['co', 'com', 'net', 'org', 'edu', 'gov', 'ac', 'or', 'ne', 'go', 'mil']);
const HOSTING_SUFFIXES = [
  'github.io', 'gitlab.io', 'vercel.app', 'netlify.app', 'pages.dev', 'workers.dev',
  'web.app', 'firebaseapp.com', 'herokuapp.com', 'blogspot.com'
];

function domainOf(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch (err) {
    return '其他';
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return url.protocol.replace(':', '') || '其他';
  }
  const host = url.hostname.replace(/^www\./, '');
  if (!host.includes('.') || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return host;
  const parts = host.split('.');
  for (const suffix of HOSTING_SUFFIXES) {
    if (host.endsWith('.' + suffix)) {
      return parts.slice(-(suffix.split('.').length + 1)).join('.');
    }
  }
  const tld = parts[parts.length - 1];
  const second = parts[parts.length - 2];
  const keep = parts.length >= 3 && tld.length === 2 && SECOND_LEVEL_LABELS.has(second) ? 3 : 2;
  return parts.slice(-keep).join('.');
}

// ---------- 状态构建 ----------

const tabUrl = (tab) => tab.url || tab.pendingUrl || '';

// 范围：所有普通窗口，不含无痕窗口。
async function queryTabs() {
  const tabs = await chrome.tabs.query({ windowType: 'normal' });
  return tabs
    .filter((tab) => !tab.incognito && typeof tab.id === 'number')
    .sort((a, b) => a.windowId - b.windowId || a.index - b.index);
}

function toView(tab) {
  const url = tabUrl(tab);
  return {
    id: tab.id,
    windowId: tab.windowId,
    title: tab.title || url || '新标签页',
    url,
    domain: domainOf(url),
    active: Boolean(tab.active),
    audible: Boolean(tab.audible) && !(tab.mutedInfo && tab.mutedInfo.muted),
    lastAccessed: tab.lastAccessed || 0
  };
}

// 重复 = URL 完全相同。保留活跃标签，否则保留最近访问的一个；返回应关闭的标签 ID。
function findDuplicateIds(tabs) {
  const byUrl = new Map();
  for (const tab of tabs) {
    const url = tabUrl(tab);
    if (!url) continue;
    if (!byUrl.has(url)) byUrl.set(url, []);
    byUrl.get(url).push(tab);
  }
  const ids = [];
  for (const group of byUrl.values()) {
    if (group.length < 2) continue;
    const rank = (tab) => (tab.active ? 1e15 : 0) + (tab.lastAccessed || 0);
    const keeper = group.reduce((best, tab) => (rank(tab) > rank(best) ? tab : best));
    for (const tab of group) if (tab.id !== keeper.id) ids.push(tab.id);
  }
  return ids;
}

function sanitizeStashes(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item.id !== 'string' || !Array.isArray(item.tabs)) continue;
    const tabs = item.tabs
      .filter((t) => t && typeof t.url === 'string' && t.url)
      .map((t) => ({ url: t.url, title: typeof t.title === 'string' ? t.title : t.url }));
    if (!tabs.length) continue;
    out.push({
      id: item.id,
      name: typeof item.name === 'string' ? item.name : '未命名',
      createdAt: Number(item.createdAt) || 0,
      tabs
    });
  }
  return out;
}

async function loadStashes() {
  const data = await chrome.storage.local.get(STASH_KEY);
  return sanitizeStashes(data[STASH_KEY]);
}

// 暂存区的「读-改-写」串行执行，避免并发操作互相覆盖。
let stashQueue = Promise.resolve();
function updateStashes(mutate) {
  const run = stashQueue.then(async () => {
    const next = await mutate(await loadStashes());
    if (next) await chrome.storage.local.set({ [STASH_KEY]: next });
  });
  stashQueue = run.catch(() => {});
  return run;
}

async function buildState() {
  const [tabs, stashes] = await Promise.all([queryTabs(), loadStashes()]);
  return {
    tabs: tabs.map(toView),
    stashes,
    duplicateCount: findDuplicateIds(tabs).length
  };
}

// ---------- 广播 ----------

async function broadcast() {
  const state = await buildState();
  const actives = await chrome.tabs.query({ active: true, windowType: 'normal' });
  await Promise.all(
    actives
      .filter((tab) => !tab.incognito && typeof tab.id === 'number')
      .map((tab) =>
        chrome.tabs
          .sendMessage(tab.id, { type: 'state', state, self: { tabId: tab.id, windowId: tab.windowId } })
          // 受限页面或尚未刷新的页面没有 content script，发送失败属于预期。
          .catch(() => {})
      )
  );
  // popup 没打开时没有接收方，同样属于预期。
  chrome.runtime.sendMessage({ type: 'state', state }).catch(() => {});
}

let broadcastTimer = null;
function scheduleBroadcast() {
  clearTimeout(broadcastTimer);
  broadcastTimer = setTimeout(() => {
    broadcast().catch((err) => console.error('[chromeBar] 广播失败', err));
  }, BROADCAST_DELAY_MS);
}

const UPDATE_FIELDS = ['url', 'title', 'audible', 'mutedInfo', 'favIconUrl', 'pinned', 'discarded'];

chrome.tabs.onCreated.addListener(scheduleBroadcast);
chrome.tabs.onRemoved.addListener(scheduleBroadcast);
chrome.tabs.onActivated.addListener(scheduleBroadcast);
chrome.tabs.onMoved.addListener(scheduleBroadcast);
chrome.tabs.onAttached.addListener(scheduleBroadcast);
chrome.tabs.onDetached.addListener(scheduleBroadcast);
chrome.tabs.onReplaced.addListener(scheduleBroadcast);
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete' || UPDATE_FIELDS.some((key) => key in changeInfo)) scheduleBroadcast();
});
chrome.windows.onFocusChanged.addListener(scheduleBroadcast);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && STASH_KEY in changes) scheduleBroadcast();
});

// ---------- 操作 ----------

const isId = (value) => Number.isInteger(value) && value >= 0;

function parseIds(value) {
  if (!Array.isArray(value) || !value.length || value.length > 5000 || !value.every(isId)) {
    throw new Error('参数 tabIds 无效');
  }
  return [...new Set(value)];
}

// 若即将关闭的是全部标签页，先开一个新标签页，避免浏览器整体退出。
async function ensureSurvivor(closingIds) {
  const closing = new Set(closingIds);
  const tabs = await queryTabs();
  if (tabs.length && tabs.every((tab) => closing.has(tab.id))) {
    await chrome.tabs.create({ active: true });
  }
}

async function removeTabs(ids) {
  if (!ids.length) return;
  await ensureSurvivor(ids);
  // 逐个关闭：个别标签已被用户关掉时，不影响其余标签。
  const results = await Promise.allSettled(ids.map((id) => chrome.tabs.remove(id)));
  for (const result of results) {
    if (result.status === 'rejected') console.warn('[chromeBar] 关闭标签失败', result.reason);
  }
}

async function selfOf(sender) {
  if (sender.tab && isId(sender.tab.id)) return { tabId: sender.tab.id, windowId: sender.tab.windowId };
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab ? { tabId: tab.id, windowId: tab.windowId } : null;
}

const HANDLERS = {
  async getState(msg, sender) {
    const [state, self] = await Promise.all([buildState(), selfOf(sender)]);
    return { state, self };
  },

  async activateTab(msg) {
    if (!isId(msg.tabId)) throw new Error('参数 tabId 无效');
    const tab = await chrome.tabs.update(msg.tabId, { active: true });
    if (tab && isId(tab.windowId)) await chrome.windows.update(tab.windowId, { focused: true });
    return {};
  },

  async closeTabs(msg) {
    await removeTabs(parseIds(msg.tabIds));
    return {};
  },

  async stashGroup(msg) {
    const ids = parseIds(msg.tabIds);
    const found = await Promise.allSettled(ids.map((id) => chrome.tabs.get(id)));
    const tabs = found
      .filter((r) => r.status === 'fulfilled' && r.value && !r.value.incognito && tabUrl(r.value))
      .map((r) => r.value)
      .sort((a, b) => a.windowId - b.windowId || a.index - b.index);
    if (!tabs.length) throw new Error('没有可暂存的标签页');
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: (typeof msg.name === 'string' && msg.name.trim() ? msg.name.trim() : domainOf(tabUrl(tabs[0]))).slice(0, 100),
      createdAt: Date.now(),
      tabs: tabs.map((tab) => ({ url: tabUrl(tab), title: tab.title || tabUrl(tab) }))
    };
    // 先落盘成功，再关闭标签，避免丢失。
    await updateStashes((list) => [entry, ...list]);
    await removeTabs(tabs.map((tab) => tab.id));
    return { stashed: tabs.length };
  },

  async restoreStash(msg, sender) {
    if (typeof msg.id !== 'string') throw new Error('参数 id 无效');
    const entry = (await loadStashes()).find((item) => item.id === msg.id);
    if (!entry) throw new Error('暂存条目不存在');
    const self = await selfOf(sender);
    const failed = [];
    for (const item of entry.tabs) {
      try {
        const options = { url: item.url, active: false };
        if (self && isId(self.windowId)) options.windowId = self.windowId;
        await chrome.tabs.create(options);
      } catch (err) {
        console.warn('[chromeBar] 恢复失败', item.url, err);
        failed.push(item);
      }
    }
    // 全部恢复则移除条目；有打不开的网址时保留它们，不丢数据。
    await updateStashes((list) =>
      list.flatMap((item) => {
        if (item.id !== entry.id) return [item];
        return failed.length ? [{ ...item, tabs: failed }] : [];
      })
    );
    return { restored: entry.tabs.length - failed.length, failed: failed.length };
  },

  async deleteStash(msg) {
    if (typeof msg.id !== 'string') throw new Error('参数 id 无效');
    await updateStashes((list) => list.filter((item) => item.id !== msg.id));
    return {};
  },

  async dedupe() {
    const ids = findDuplicateIds(await queryTabs());
    await removeTabs(ids);
    return { closed: ids.length };
  }
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !msg || typeof msg.type !== 'string') return false;
  if (!Object.prototype.hasOwnProperty.call(HANDLERS, msg.type)) return false;
  HANDLERS[msg.type](msg, sender).then(
    (data) => sendResponse({ ok: true, ...data }),
    (err) => {
      console.error('[chromeBar]', msg.type, err);
      sendResponse({ ok: false, error: String((err && err.message) || err) });
    }
  );
  return true;
});

// ---------- 快捷键 ----------

chrome.commands.onCommand.addListener(async (command, commandTab) => {
  if (command !== 'toggle-bar') return;
  try {
    const tab = commandTab || (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
    if (!tab || !isId(tab.id)) throw new Error('没有活跃标签页');
    await chrome.tabs.sendMessage(tab.id, { type: 'toggle' });
  } catch (err) {
    // 受限页面没有 content script：退回到 popup 面板。
    try {
      await chrome.action.openPopup();
    } catch (popupErr) {
      console.warn('[chromeBar] 无法打开 popup', popupErr);
    }
  }
});
