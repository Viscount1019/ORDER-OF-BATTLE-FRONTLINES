/* 手机横屏 UI 冒烟测试：设置手机视口，验证牌库阅览、开局与横向布局无溢出 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const WIDTH = +(process.env.W || 844);
const HEIGHT = +(process.env.H || 390);
const PREFIX = process.env.PREFIX || 'mobile';
const IS_MOBILE = WIDTH <= 1000 && HEIGHT <= 600;
const PORT = 9337;
const URL = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const prof = path.join(require('os').tmpdir(), 'dsh-mobile-' + Date.now());
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad', '--disable-crash-reporter',
    '--user-data-dir=' + prof, '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=' + WIDTH + ',' + HEIGHT, '--remote-debugging-port=' + PORT,
    '--allow-file-access-from-files', URL
  ], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
    } catch (e) { }
    if (!target) await sleep(250);
  }
  if (!target) { console.error('无法连接 Chrome'); proc.kill(); process.exit(1); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let msgId = 0;
  const waiting = new Map();
  const exceptions = [];
  const consoleErrors = [];
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      exceptions.push((d.exception && d.exception.description) || d.text);
    }
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
      consoleErrors.push(m.params.type + ': ' + m.params.args.map(a => a.value || a.description || '').join(' '));
    }
  };
  const send = (method, params) => new Promise(res => {
    const id = ++msgId;
    waiting.set(id, res);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) {
      exceptions.push(r.result.exceptionDetails.text + ' ' + ((r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description) || ''));
    }
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const shot = async name => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ROOT, 'screenshots', name), Buffer.from(r.result.data, 'base64'));
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: true,
    screenOrientation: { angle: 90, type: 'landscapePrimary' }
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await evaluate('location.reload()');
  await sleep(1800);

  let pass = 0, fail = 0;
  const ok = (cond, msg) => { if (cond) { pass++; console.log('  ✓ ' + msg); } else { fail++; console.log('  ✗ ' + msg); } };

  console.log('视口: ' + WIDTH + '×' + HEIGHT + ' 横屏');
  ok(await evaluate(`innerWidth === ${WIDTH} && innerHeight === ${HEIGHT}`), '手机视口尺寸正确');
  ok(await evaluate(`!document.documentElement.hasAttribute('data-js-error')`), '页面无 JS 错误标记');
  ok(await evaluate(`!document.getElementById('menu').classList.contains('hidden')`), '主菜单已显示');
  ok(await evaluate(`!document.getElementById('rotateHint').offsetParent`), '横屏不显示旋转提示');

  await shot(PREFIX + '-menu.png');
  const menu = await evaluate(`(() => {
    const r = el => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
    return JSON.stringify({
      shell: r(document.querySelector('.menu-shell')),
      grid: r(document.getElementById('factionGrid')),
      overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      cards: document.querySelectorAll('.faction-card').length,
      deckBtns: document.querySelectorAll('.fc-deck-btn').length
    });
  })()`);
  const menuData = JSON.parse(menu);
  ok(menuData.cards === 6 && menuData.deckBtns === 6, '六个阵营均提供牌库阅览入口');
  ok(!menuData.overflowX, '主菜单无横向溢出');
  ok(menuData.shell.r <= WIDTH + 1 && menuData.shell.b <= HEIGHT + 1, '主菜单完整位于视口内');

  await evaluate(`document.querySelector('.faction-card').click()`);
  await evaluate(`document.querySelector('.fc-deck-btn').click()`);
  await sleep(300);
  ok(await evaluate(`!document.getElementById('modalRoot').classList.contains('hidden')`), '牌库阅览弹窗已打开');
  ok(await evaluate(`document.querySelectorAll('.deck-tile-wrap').length >= 20`), '牌库弹窗展示全部卡牌条目');
  ok(await evaluate(`document.querySelectorAll('.deck-tabs button').length === 6`), '牌库弹窗支持切换六个阵营');
  await shot(PREFIX + '-deck.png');
  await evaluate(`document.querySelectorAll('.deck-tabs button')[2].click()`);
  await sleep(150);
  ok(await evaluate(`document.querySelector('.deck-summary-main b').textContent.indexOf('日本') >= 0`), '牌库弹窗可切换查看日本阵营');
  await evaluate(`document.querySelector('#modalFoot [data-close]').click()`);

  await evaluate(`document.getElementById('btnStart').click()`);
  await sleep(1400);
  ok(await evaluate(`!document.getElementById('game').classList.contains('hidden')`), '对局界面已开始');
  ok(await evaluate(`!document.getElementById('game').hasAttribute('data-js-error')`), '对局界面无 JS 错误标记');

  const unitsBefore = await evaluate(`UI.game.unitsOf('player').length`);
  const deployed = await evaluate(`(() => {
    const c = [...document.querySelectorAll('#hand .card:not(.cant-play)')][0];
    if (!c) return 'no-card';
    c.click();
    const s = document.querySelector('#playerBoard .slot.deployable');
    if (!s) return 'no-slot';
    s.click();
    return 'ok';
  })()`);
  await sleep(350);
  ok(deployed === 'ok' && await evaluate(`UI.game.unitsOf('player').length`) > unitsBefore,
    '触控点击手牌与高亮格可完成部署');

  const ambushBadge = await evaluate(`(() => {
    const g = UI.game, D = window.CardData;
    const idx = [5, 4, 3, 2, 1, 0].find(i => !g.unitAt('player', 'reserve', i));
    if (idx == null) return 'no-slot';
    const c = D.buildCard(g.S('player').faction, 'sniper');
    c.uid = g.newUid();
    const u = g.makeUnit('player', c);
    g.placeUnit(u, 'player', 'reserve', idx);
    UI.render();
    const card = document.querySelector('[data-uid="' + u.uid + '"]');
    const b = card && card.querySelector('.ambush-badge');
    const n = card && card.querySelector('.c-name');
    if (!b || !n) return 'no-badge';
    const br = b.getBoundingClientRect(), nr = n.getBoundingClientRect();
    const overlap = !(br.right <= nr.left || br.left >= nr.right || br.bottom <= nr.top || br.top >= nr.bottom);
    return JSON.stringify({ overlap, name: n.textContent, badge: [Math.round(br.left), Math.round(br.top), Math.round(br.width), Math.round(br.height)], nameRect: [Math.round(nr.left), Math.round(nr.top), Math.round(nr.width), Math.round(nr.height)] });
  })()`);
  const AB = ambushBadge && ambushBadge[0] === '{' ? JSON.parse(ambushBadge) : null;
  ok(AB && !AB.overlap, '伏击角标保留在卡牌下部，不遮挡单位名称' + (AB ? '（' + AB.name + '）' : ''));

  const layout = await evaluate(`(() => {
    const r = el => { const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), r: Math.round(b.right), b: Math.round(b.bottom) }; };
    return JSON.stringify({
      vw: innerWidth, vh: innerHeight,
      topbar: r(document.querySelector('.topbar')),
      map: r(document.getElementById('warMap')),
      dock: r(document.querySelector('.dock')),
      board: r(document.getElementById('playerBoard')),
      hand: r(document.getElementById('hand')),
      handCards: document.querySelectorAll('#hand .card').length,
      overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      overflowY: document.documentElement.scrollHeight > innerHeight + 1,
      sidebar: r(document.getElementById('sidebar')),
      sidebarOpen: document.getElementById('sidebar').classList.contains('mobile-open')
    });
  })()`);
  const L = JSON.parse(layout);
  console.log('布局:', JSON.stringify(L));
  ok(!L.overflowX && !L.overflowY, '对局界面无页面级溢出');
  ok(L.topbar.t >= 0 && L.dock.b <= HEIGHT + 1, '顶栏与底部指挥台位于视口内');
  ok(L.map.h >= 170, '中央战区高度足够（' + L.map.h + 'px）');
  ok(L.handCards > 0 && L.hand.w > 100, '手牌托盘正常渲染（' + L.handCards + ' 张）');
  if (IS_MOBILE) ok(L.sidebar.l >= WIDTH - 1, '右侧档案默认收起为抽屉');

  await shot(PREFIX + '-game.png');
  if (IS_MOBILE) {
    await evaluate(`document.getElementById('btnSidebar').click()`);
    await sleep(250);
    ok(await evaluate(`document.getElementById('sidebar').classList.contains('mobile-open')`), '点击「档案」可展开战术档案抽屉');
    await shot(PREFIX + '-sidebar.png');
  }

  console.log('异常:', exceptions.length ? exceptions : '无');
  console.log('console.error:', consoleErrors.length ? consoleErrors.slice(0, 5) : '无');
  ok(exceptions.length === 0, '无运行时异常');
  console.log('\n结果: ' + pass + ' 通过 / ' + fail + ' 失败');
  ws.close();
  proc.kill();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
