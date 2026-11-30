(() => {
  'use strict';

  // chromeBar 界面层。
  // - 作为 content script：把停靠栏挂进 Shadow DOM（mode: 'open'）。
  // - 被 popup.html 引入时：只导出 createApp，由 popup.js 挂载同一套面板。
  // 标签标题、URL 等均为不可信输入，一律经 textContent / 属性写入，不拼 innerHTML。

  const IN_EXTENSION_PAGE = location.protocol === 'chrome-extension:';
  const HOST_ID = 'chromebar-host';
  const PREFS_KEY = 'prefs';
  const SIDES = ['left', 'top', 'right', 'bottom'];
  const SIDE_LABELS = { left: '左', top: '上', right: '右', bottom: '下' };
  const DEFAULT_PREFS = { side: 'left', pinned: false, view: 'group', collapsed: [] };
  const HOVER_OPEN_MS = 120;
  const HOVER_CLOSE_MS = 320;
  const DRAG_THRESHOLD_PX = 6;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const ICONS = {
    close: 'M4 4l8 8M12 4l-8 8',
    pin: 'M6 2.5h4l-.4 3.6 2.4 2.4H4l2.4-2.4L6 2.5zM8 8.5v5',
    dedupe: 'M5.5 5.5h7v7h-7zM3.5 10.5v-7h7',
    stash: 'M2.5 3.5h11v3h-11zM3.5 6.5v6h9v-6M6.5 9.2h3',
    chevron: 'M6 4l4 4-4 4',
    audio: 'M2.5 6.5h2l3-2.5v8l-3-2.5h-2zM10.5 6a3 3 0 0 1 0 4',
    grip: 'M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01',
    left: 'M2.5 3h11v10h-11zM5.5 3v10',
    right: 'M2.5 3h11v10h-11zM10.5 3v10',
    top: 'M2.5 3h11v10h-11zM2.5 6h11',
    bottom: 'M2.5 3h11v10h-11zM2.5 10h11'
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('class', 'cb-icon');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
  }

  function button(className, title, ...children) {
    const btn = el('button', 'cb-btn' + (className ? ' ' + className : ''));
    btn.type = 'button';
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.append(...children);
    return btn;
  }

  function favicon(pageUrl) {
    if (!pageUrl) return el('span', 'cb-favicon');
    const img = el('img', 'cb-favicon');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; }, { once: true });
    img.src = chrome.runtime.getURL('/_favicon/') + '?pageUrl=' + encodeURIComponent(pageUrl) + '&size=32';
    return img;
  }

  function sanitizePrefs(raw) {
    const prefs = { ...DEFAULT_PREFS, collapsed: [] };
    if (!raw || typeof raw !== 'object') return prefs;
    if (SIDES.includes(raw.side)) prefs.side = raw.side;
    if (typeof raw.pinned === 'boolean') prefs.pinned = raw.pinned;
    if (raw.view === 'group' || raw.view === 'flat') prefs.view = raw.view;
    if (Array.isArray(raw.collapsed)) prefs.collapsed = raw.collapsed.filter((k) => typeof k === 'string').slice(0, 500);
    return prefs;
  }

  function isEditable(node) {
    if (!node || node.nodeType !== 1) return false;
    return node.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName);
  }

  function formatDate(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // mode: 'dock'（页内停靠栏）| 'popup'（扩展弹窗）
  function createApp(mode, options = {}) {
    const popup = mode === 'popup';
    const host = options.host || null;
    const abort = new AbortController();
    const on = (target, type, handler, opts) =>
      target.addEventListener(type, handler, { signal: abort.signal, ...opts });

    let alive = true;
    let prefs = sanitizePrefs(null);
    let state = null;      // background 下发的 { tabs, stashes, duplicateCount }
    let self = null;       // 本页所在的 { tabId, windowId }
    let open = false;      // 临时展开（悬停 / 快捷键），不持久化
    let hold = false;      // 临时展开期间不因鼠标离开而收起
    let query = '';
    let highlight = -1;
    let rows = [];         // 当前渲染出的标签行，按显示顺序
    let groupTabs = new Map();
    let drag = null;
    let openTimer = null;
    let closeTimer = null;
    let armTimer = null;

    // ---------- DOM ----------

    const root = el('div', 'cb-root');
    root.dataset.mode = mode;

    const handle = el('div', 'cb-handle');
    handle.title = '标签聚合栏：悬停展开，点击固定';
    handle.append(el('div', 'cb-handle-bar'));
    const dropZone = el('div', 'cb-drop');

    const panel = el('div', 'cb-panel');
    const head = el('div', 'cb-head');

    const grip = el('div', 'cb-grip');
    grip.title = '拖拽到任意边缘停靠';
    grip.append(icon('grip'));

    const search = el('input', 'cb-search');
    search.type = 'text';
    search.placeholder = '搜索标题或网址（按 / 聚焦）';
    search.spellcheck = false;
    search.autocomplete = 'off';
    search.setAttribute('aria-label', '搜索标签页');

    const pinBtn = button('cb-pin', '固定展开', icon('pin'));

    const groupViewBtn = button('cb-seg-btn', '按域名聚合', document.createTextNode('聚合'));
    const flatViewBtn = button('cb-seg-btn', '按最近访问平铺', document.createTextNode('最近'));
    const seg = el('div', 'cb-seg');
    seg.append(groupViewBtn, flatViewBtn);

    const dedupeCount = el('span', 'cb-badge');
    const dedupeBtn = button('cb-dedupe', '清理重复标签页', icon('dedupe'), dedupeCount);

    const sideBtns = SIDES.map((side) => {
      const btn = button('cb-side', `停靠到${SIDE_LABELS[side]}侧`, icon(side));
      btn.dataset.side = side;
      return btn;
    });
    const sideBox = el('div', 'cb-sides');
    sideBox.append(...sideBtns);

    const rowSearch = el('div', 'cb-row');
    const rowTools = el('div', 'cb-row cb-tools');
    if (popup) {
      rowSearch.append(search);
      rowTools.append(seg, dedupeBtn);
    } else {
      rowSearch.append(grip, search, pinBtn);
      rowTools.append(seg, dedupeBtn, el('span', 'cb-spacer'), sideBox);
    }
    head.append(rowSearch, rowTools);

    const body = el('div', 'cb-body');
    const list = el('div', 'cb-list');
    const stashBox = el('div', 'cb-stash');
    body.append(list, stashBox);
    panel.append(head, body);
    if (popup) root.append(panel);
    else root.append(handle, dropZone, panel);

    // ---------- 通信与存储 ----------

    async function send(msg) {
      if (!alive) return null;
      try {
        const res = await chrome.runtime.sendMessage(msg);
        if (res && res.ok) return res;
        console.warn('[chromeBar]', msg.type, res && res.error);
      } catch (err) {
        // 扩展被重新加载或卸载后，旧页面里的脚本失效：移除界面。
        if (!chrome.runtime || !chrome.runtime.id) destroy();
        else console.warn('[chromeBar]', msg.type, err);
      }
      return null;
    }

    async function refresh() {
      const res = await send({ type: 'getState' });
      if (res) applyState(res.state, res.self);
    }

    function applyState(next, me) {
      if (!next || !Array.isArray(next.tabs)) return;
      state = next;
      if (me) self = me;
      render();
    }

    function savePrefs() {
      try {
        chrome.storage.local.set({ [PREFS_KEY]: prefs }).catch((err) => console.warn('[chromeBar] 保存偏好失败', err));
      } catch (err) {
        if (!chrome.runtime || !chrome.runtime.id) destroy();
      }
    }

    function onMessage(msg, sender, sendResponse) {
      if (!alive || !msg || sender.id !== chrome.runtime.id) return;
      if (msg.type === 'state') {
        applyState(msg.state, msg.self);
        sendResponse({ ok: true });
      } else if (msg.type === 'toggle' && !popup) {
        toggle();
        sendResponse({ ok: true });
      }
    }

    function onStorageChanged(changes, area) {
      if (!alive || area !== 'local' || !changes[PREFS_KEY]) return;
      prefs = sanitizePrefs(changes[PREFS_KEY].newValue);
      sync();
    }

    // ---------- 收展状态机 ----------

    const expanded = () => popup || prefs.pinned || open;

    function sync() {
      const side = popup ? 'left' : prefs.side;
      root.dataset.side = side;
      root.dataset.orient = side === 'top' || side === 'bottom' ? 'h' : 'v';
      root.dataset.state = expanded() ? 'expanded' : 'collapsed';
      pinBtn.setAttribute('aria-pressed', String(prefs.pinned));
      pinBtn.title = prefs.pinned ? '取消固定' : '固定展开';
      for (const btn of sideBtns) btn.setAttribute('aria-pressed', String(btn.dataset.side === side));
      groupViewBtn.setAttribute('aria-pressed', String(prefs.view === 'group'));
      flatViewBtn.setAttribute('aria-pressed', String(prefs.view === 'flat'));
      if (expanded()) {
        render();
      } else {
        // 收起时清空列表：不在页面 DOM 里保留标签数据，也省去后台重绘。
        list.replaceChildren();
        stashBox.replaceChildren();
        rows = [];
        groupTabs = new Map();
      }
    }

    function expand(keep) {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      if (keep) hold = true;
      if (expanded() && open) return;
      open = true;
      sync();
      refresh();
    }

    function collapse() {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      open = false;
      hold = false;
      if (root.contains(search.getRootNode().activeElement)) search.getRootNode().activeElement.blur();
      if (query) {
        query = '';
        search.value = '';
        highlight = -1;
      }
      sync();
    }

    function setPinned(value) {
      prefs.pinned = value;
      if (value) {
        open = false;
        hold = false;
      } else {
        // 取消固定后保持展开，鼠标移出面板再收起。
        open = true;
      }
      savePrefs();
      sync();
      if (value) refresh();
    }

    function setSide(side) {
      if (!SIDES.includes(side) || side === prefs.side) return;
      prefs.side = side;
      savePrefs();
      sync();
    }

    function focusSearch() {
      search.focus({ preventScroll: true });
      search.select();
    }

    // 快捷键：已展开则收起（含取消固定），否则展开并聚焦搜索框。
    function toggle() {
      if (expanded()) {
        if (prefs.pinned) {
          prefs.pinned = false;
          savePrefs();
        }
        collapse();
      } else {
        expand(true);
        focusSearch();
      }
    }

    // ---------- 渲染 ----------

    function tabRow(tab) {
      const row = el('div', 'cb-tab');
      row.dataset.act = 'tab';
      row.dataset.id = String(tab.id);
      row.title = tab.title + '\n' + tab.url;
      if (self && tab.id === self.tabId) row.classList.add('is-current');
      else if (tab.active) row.classList.add('is-active');
      row.append(favicon(tab.url), el('span', 'cb-title', tab.title));
      if (tab.audible) {
        const audio = el('span', 'cb-audio');
        audio.title = '正在播放声音';
        audio.append(icon('audio'));
        row.append(audio);
      }
      const closeBtn = button('cb-act', '关闭标签页', icon('close'));
      closeBtn.dataset.act = 'close';
      closeBtn.dataset.id = String(tab.id);
      row.append(closeBtn);
      rows.push({ id: tab.id, node: row });
      return row;
    }

    function groupBlock(key, items, forceOpen) {
      const collapsed = !forceOpen && prefs.collapsed.includes(key);
      const box = el('div', 'cb-group');
      if (collapsed) box.classList.add('is-collapsed');
      const headRow = el('div', 'cb-group-head');
      headRow.dataset.act = 'toggle-group';
      headRow.dataset.key = key;
      headRow.title = collapsed ? '展开整组' : '折叠整组';
      const chevron = el('span', 'cb-chevron');
      chevron.append(icon('chevron'));
      const stashBtn = button('cb-act', '暂存并关闭整组', icon('stash'));
      stashBtn.dataset.act = 'stash-group';
      stashBtn.dataset.key = key;
      const closeBtn = button('cb-act', '关闭整组', icon('close'));
      closeBtn.dataset.act = 'close-group';
      closeBtn.dataset.key = key;
      headRow.append(chevron, favicon(items[0].url), el('span', 'cb-name', key),
        el('span', 'cb-count', String(items.length)), stashBtn, closeBtn);
      box.append(headRow);
      groupTabs.set(key, items.map((tab) => tab.id));
      if (!collapsed) {
        const tabsBox = el('div', 'cb-group-tabs');
        for (const tab of items) tabsBox.append(tabRow(tab));
        box.append(tabsBox);
      }
      return box;
    }

    function renderStashes() {
      const stashes = state.stashes || [];
      if (!stashes.length) {
        stashBox.replaceChildren();
        return;
      }
      const frag = document.createDocumentFragment();
      frag.append(el('div', 'cb-stash-title', `暂存区 · ${stashes.length}`));
      for (const entry of stashes) {
        const item = el('div', 'cb-stash-item');
        item.dataset.act = 'restore';
        item.dataset.id = entry.id;
        item.title = '点击恢复整组：\n' + entry.tabs.slice(0, 12).map((t) => t.title).join('\n') +
          (entry.tabs.length > 12 ? '\n…' : '');
        const delBtn = button('cb-act', '删除暂存', icon('close'));
        delBtn.dataset.act = 'del-stash';
        delBtn.dataset.id = entry.id;
        item.append(favicon(entry.tabs[0].url), el('span', 'cb-name', entry.name),
          el('span', 'cb-count', String(entry.tabs.length)),
          el('span', 'cb-date', formatDate(entry.createdAt)), delBtn);
        frag.append(item);
      }
      stashBox.replaceChildren(frag);
    }

    function paintHighlight(scroll) {
      rows.forEach((row, index) => row.node.classList.toggle('is-highlight', index === highlight));
      if (scroll && rows[highlight]) rows[highlight].node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    function render() {
      if (!expanded() || !state) return;
      const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
      const tabs = terms.length
        ? state.tabs.filter((tab) => {
            const title = tab.title.toLowerCase();
            const url = tab.url.toLowerCase();
            return terms.every((term) => title.includes(term) || url.includes(term));
          })
        : state.tabs;

      rows = [];
      groupTabs = new Map();
      const frag = document.createDocumentFragment();
      if (prefs.view === 'flat') {
        for (const tab of [...tabs].sort((a, b) => b.lastAccessed - a.lastAccessed)) frag.append(tabRow(tab));
      } else {
        const groups = new Map();
        for (const tab of tabs) {
          if (!groups.has(tab.domain)) groups.set(tab.domain, []);
          groups.get(tab.domain).push(tab);
        }
        for (const [key, items] of groups) {
          frag.append(items.length === 1 ? tabRow(items[0]) : groupBlock(key, items, terms.length > 0));
        }
      }
      if (!tabs.length) frag.append(el('div', 'cb-empty', terms.length ? '没有匹配的标签页' : '没有打开的标签页'));

      const top = body.scrollTop;
      list.replaceChildren(frag);
      renderStashes();
      body.scrollTop = top;

      if (highlight >= rows.length) highlight = rows.length - 1;
      if (terms.length && highlight < 0 && rows.length) highlight = 0;
      if (!terms.length && !rows.length) highlight = -1;
      paintHighlight(false);

      const dup = state.duplicateCount || 0;
      dedupeCount.textContent = dup ? String(dup) : '';
      dedupeBtn.disabled = !dup;
      dedupeBtn.title = dup ? `清理 ${dup} 个重复标签页` : '没有重复标签页';
    }

    // ---------- 操作 ----------

    async function activate(tabId) {
      const res = await send({ type: 'activateTab', tabId });
      if (!res) return;
      if (options.onActivate) options.onActivate();
      if (!popup && !prefs.pinned) collapse();
    }

    async function perform(msg) {
      await send(msg);
      refresh();
    }

    function runAction(target) {
      const { act, id, key } = target.dataset;
      if (act === 'tab') {
        activate(Number(id));
      } else if (act === 'close') {
        perform({ type: 'closeTabs', tabIds: [Number(id)] });
      } else if (act === 'toggle-group') {
        const index = prefs.collapsed.indexOf(key);
        if (index >= 0) prefs.collapsed.splice(index, 1);
        else prefs.collapsed.push(key);
        savePrefs();
        render();
      } else if (act === 'close-group' && groupTabs.has(key)) {
        perform({ type: 'closeTabs', tabIds: groupTabs.get(key) });
      } else if (act === 'stash-group' && groupTabs.has(key)) {
        perform({ type: 'stashGroup', tabIds: groupTabs.get(key), name: key });
      } else if (act === 'restore') {
        perform({ type: 'restoreStash', id });
      } else if (act === 'del-stash') {
        // 删除暂存不可恢复：需要再点一次确认。
        if (target.dataset.armed) {
          perform({ type: 'deleteStash', id });
        } else {
          target.dataset.armed = '1';
          target.replaceChildren(document.createTextNode('确认删除'));
          clearTimeout(armTimer);
          armTimer = setTimeout(() => { if (alive && expanded()) render(); }, 3000);
        }
      }
    }

    // ---------- 事件 ----------
    // 页面脚本可以伪造事件（isTrusted 为 false），一律忽略，避免网页借此操作标签。

    on(body, 'click', (e) => {
      if (!e.isTrusted) return;
      const target = e.target.closest('[data-act]');
      if (target) runAction(target);
    });

    // 中键关闭标签页。
    on(body, 'mousedown', (e) => {
      if (e.button === 1 && e.target.closest('.cb-tab')) e.preventDefault();
    });
    on(body, 'auxclick', (e) => {
      if (!e.isTrusted || e.button !== 1) return;
      const row = e.target.closest('.cb-tab');
      if (!row) return;
      e.preventDefault();
      perform({ type: 'closeTabs', tabIds: [Number(row.dataset.id)] });
    });

    on(groupViewBtn, 'click', (e) => { if (e.isTrusted) setView('group'); });
    on(flatViewBtn, 'click', (e) => { if (e.isTrusted) setView('flat'); });
    function setView(view) {
      if (prefs.view === view) return;
      prefs.view = view;
      highlight = query.trim() ? 0 : -1;
      savePrefs();
      sync();
    }

    on(dedupeBtn, 'click', (e) => { if (e.isTrusted) perform({ type: 'dedupe' }); });

    on(search, 'input', () => {
      query = search.value;
      highlight = query.trim() ? 0 : -1;
      body.scrollTop = 0;
      render();
    });
    on(search, 'focus', () => { hold = true; });

    on(search, 'keydown', (e) => {
      if (e.isComposing || e.keyCode === 229) return; // 输入法组词中
      if (e.key === 'Enter') {
        e.preventDefault();
        const row = rows[highlight];
        if (row) activate(row.id);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!rows.length) return;
        const step = e.key === 'ArrowDown' ? 1 : -1;
        highlight = highlight < 0 ? (step > 0 ? 0 : rows.length - 1) : (highlight + step + rows.length) % rows.length;
        paintHighlight(true);
      } else if (e.key === 'Escape') {
        if (query) {
          e.preventDefault();
          query = '';
          search.value = '';
          highlight = -1;
          render();
        } else if (!popup) {
          if (prefs.pinned) search.blur();
          else collapse();
        }
      }
    });

    // 面板内的按键不外泄给宿主页面的快捷键；面板内按 / 聚焦搜索框。
    for (const type of ['keydown', 'keyup', 'keypress']) {
      on(root, type, (e) => {
        e.stopPropagation();
        if (type === 'keydown' && e.key === '/' && e.target !== search) {
          e.preventDefault();
          focusSearch();
        }
      });
    }

    if (!popup) {
      on(pinBtn, 'click', (e) => { if (e.isTrusted) setPinned(!prefs.pinned); });
      for (const btn of sideBtns) on(btn, 'click', (e) => { if (e.isTrusted) setSide(btn.dataset.side); });

      // 悬停感应条展开，离开面板收起。
      on(handle, 'mouseenter', (e) => {
        if (!e.isTrusted) return;
        clearTimeout(openTimer);
        openTimer = setTimeout(() => expand(false), HOVER_OPEN_MS);
      });
      on(handle, 'mouseleave', () => clearTimeout(openTimer));
      on(handle, 'click', (e) => { if (e.isTrusted) setPinned(true); });
      on(panel, 'mouseenter', () => clearTimeout(closeTimer));
      on(panel, 'mouseleave', () => {
        clearTimeout(closeTimer);
        if (prefs.pinned || !open || hold || drag) return;
        closeTimer = setTimeout(() => {
          if (!prefs.pinned && open && !hold && !drag) collapse();
        }, HOVER_CLOSE_MS);
      });

      // 拖拽手柄吸附到最近的边缘。
      const nearestEdge = (x, y) => {
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        const dist = { left: x / w, right: (w - x) / w, top: y / h, bottom: (h - y) / h };
        return SIDES.reduce((best, side) => (dist[side] < dist[best] ? side : best));
      };
      on(grip, 'pointerdown', (e) => {
        if (!e.isTrusted || e.button !== 0) return;
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        drag = { x: e.clientX, y: e.clientY, active: false, side: null };
      });
      on(grip, 'pointermove', (e) => {
        if (!drag) return;
        if (!drag.active && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_THRESHOLD_PX) return;
        drag.active = true;
        drag.side = nearestEdge(e.clientX, e.clientY);
        root.dataset.drop = drag.side;
      });
      const endDrag = (e) => {
        if (!drag) return;
        const done = drag;
        drag = null;
        delete root.dataset.drop;
        if (done.active && done.side && e.type === 'pointerup') setSide(done.side);
      };
      on(grip, 'pointerup', endDrag);
      on(grip, 'pointercancel', endDrag);

      // 页面级：点击栏外收起；Esc 收起；展开时按 / 聚焦搜索框（焦点在页面输入框内时不拦截）。
      on(document, 'pointerdown', (e) => {
        if (!e.isTrusted || prefs.pinned || !open) return;
        if (!e.composedPath().includes(host)) collapse();
      }, { capture: true });
      on(document, 'keydown', (e) => {
        if (!e.isTrusted || !expanded() || e.composedPath().includes(host)) return;
        if (e.key === 'Escape') {
          if (!prefs.pinned) collapse();
        } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditable(e.composedPath()[0])) {
          e.preventDefault();
          e.stopPropagation();
          hold = true;
          focusSearch();
        }
      }, { capture: true });

      // 网页进入全屏（如视频）时隐藏。
      on(document, 'fullscreenchange', () => {
        root.toggleAttribute('data-hidden', Boolean(document.fullscreenElement));
      });
      on(document, 'visibilitychange', () => {
        if (document.visibilityState === 'visible' && expanded()) refresh();
      });
    }

    // ---------- 生命周期 ----------

    async function start() {
      chrome.runtime.onMessage.addListener(onMessage);
      chrome.storage.onChanged.addListener(onStorageChanged);
      try {
        const data = await chrome.storage.local.get(PREFS_KEY);
        prefs = sanitizePrefs(data[PREFS_KEY]);
      } catch (err) {
        console.warn('[chromeBar] 读取偏好失败', err);
      }
      if (!alive) return;
      sync();
      if (expanded()) await refresh();
    }

    function destroy() {
      if (!alive) return;
      alive = false;
      abort.abort();
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      clearTimeout(armTimer);
      try {
        chrome.runtime.onMessage.removeListener(onMessage);
        chrome.storage.onChanged.removeListener(onStorageChanged);
      } catch (err) {
        // 扩展上下文已失效时移除监听会抛错，此时监听本身也已不会再触发。
      }
      if (host) host.remove();
      else root.remove();
    }

    return { root, start, destroy, focusSearch };
  }

  // ---------- 入口 ----------

  if (IN_EXTENSION_PAGE) {
    window.ChromeBar = { createApp };
    return;
  }

  if (window.top !== window) return;
  if (!(document.documentElement instanceof HTMLElement)) return;
  if (chrome.extension && chrome.extension.inIncognitoContext) return;

  // 扩展重新加载后，旧脚本留下的宿主节点已失效，先移除。
  const stale = document.getElementById(HOST_ID);
  if (stale) stale.remove();

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = [
    'all: initial !important',
    'position: fixed !important',
    'top: 0 !important',
    'left: 0 !important',
    'width: 0 !important',
    'height: 0 !important',
    'z-index: 2147483647 !important'
  ].join(';');

  const shadow = host.attachShadow({ mode: 'open' });
  const app = createApp('dock', { host });
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = chrome.runtime.getURL('content.css');
  // 样式就绪前保持隐藏，避免无样式内容闪现。
  app.root.hidden = true;
  link.addEventListener('load', () => { app.root.hidden = false; }, { once: true });
  link.addEventListener('error', () => {
    console.warn('[chromeBar] 样式加载失败');
    app.destroy();
  }, { once: true });
  shadow.append(link, app.root);
  document.documentElement.append(host);
  app.start();
})();
