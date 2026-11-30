'use strict';

// 受限页面（chrome://、新标签页等）的兜底面板。
// 界面与消息协议复用 content.js 导出的 createApp，这里只负责挂载与弹窗特有的行为。

(() => {
  const app = window.ChromeBar.createApp('popup', {
    // 切换标签后关闭弹窗。
    onActivate: () => window.close()
  });
  document.getElementById('app').append(app.root);
  app.start().then(() => app.focusSearch());
})();
