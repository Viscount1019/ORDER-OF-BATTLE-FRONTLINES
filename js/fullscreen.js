/* =============================================================
 *  《战斗序列：战线 ORDER OF BATTLE: FRONTLINES》全屏进入脚本
 *  浏览器不允许脚本直接模拟 F11，因此使用 Fullscreen API 实现等效全屏：
 *  - 玩家点击「部署开战」进入牌局时自动请求全屏；
 *  - 在页面内按 F11 时也会请求 Fullscreen API；
 *  - 若浏览器或自动测试环境拒绝，则静默忽略，不影响游戏运行。
 * ============================================================= */
(function () {
  'use strict';

  function activeElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function enter() {
    if (activeElement()) return;
    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!request) return;
    try {
      const result = request.call(root, { navigationUI: 'hide' });
      if (result && typeof result.catch === 'function') result.catch(function () { });
    } catch (e) {
      /* 非用户手势 / 浏览器策略拒绝：保持普通窗口运行 */
    }
  }

  function exit() {
    if (!activeElement()) return;
    const leave = document.exitFullscreen || document.webkitExitFullscreen;
    if (!leave) return;
    try {
      const result = leave.call(document);
      if (result && typeof result.catch === 'function') result.catch(function () { });
    } catch (e) { }
  }

  function isActive() {
    return !!activeElement();
  }

  window.GameFullscreen = { enter: enter, exit: exit, isActive: isActive };

  // 页面内 F11：优先交给 Fullscreen API；浏览器保留快捷键时仍由浏览器处理。
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'F11') return;
    enter();
  }, true);
})();
