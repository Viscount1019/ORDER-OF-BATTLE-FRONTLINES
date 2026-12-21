/* 正式版 1.8 移动端 UI 审计（横屏 / 触屏模拟）
 * 用法: node tests/mobile-ui.js
 * 环境变量: W / H / PREFIX / CHROME
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const W = +(process.env.W || 844);
const H = +(process.env.H || 390);
const PREFIX = process.env.PREFIX || ('mobile-' + W + 'x' + H);
const PORT = 9700 + (parseInt(process.env.PORT_OFF || '0', 10) || 0);
const SHOW_SPLASH = !!process.env.SPLASH;
const URL = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html' +
  (SHOW_SPLASH ? '' : '?nosplash=1');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const prof = path.join(os.tmpdir(), 'dsh-mobile-' + Date.now());
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad', '--disable-crash-reporter',
    '--user-data-dir=' + prof, '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=' + W + ',' + H, '--remote-debugging-port=' + PORT,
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
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let msgId = 0; const waiting = new Map(); const exceptions = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      exceptions.push((d.exception && d.exception.description) || d.text);
    }
  };
  const send = (method, params) => new Promise(res => {
    const id = ++msgId; waiting.set(id, res);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const shot = async name => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ROOT, 'screenshots', name), Buffer.from(r.result.data, 'base64'));
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: W, height: H, deviceScaleFactor: 1, mobile: true,
    screenOrientation: { angle: 90, type: 'landscapePrimary' }
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await evaluate('location.reload()');
  await sleep(2400);
  await evaluate('document.fonts.ready.then(()=>true)');

  if (SHOW_SPLASH) {
    console.log('SPLASH', await evaluate(`JSON.stringify({
      visible: !document.getElementById('splash').classList.contains('hidden'),
      titleSize: getComputedStyle(document.querySelector('.splash-title')).fontSize,
      musicRect: (() => { const b = document.getElementById('splashMusic').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; })(),
      overflowX: document.documentElement.scrollWidth > innerWidth + 1
    })`));
    await shot(PREFIX + '-splash.png');
    await evaluate('UI.dismissSplash()');
    await sleep(500);
  }

  const menuAudit = await evaluate(`(() => {
    const R = el => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    const cs = s => { const el = document.querySelector(s); return el ? getComputedStyle(el) : null; };
    return JSON.stringify({
      isMobile: !!UI.isMobile,
      bodyClass: document.body.className,
      coarse: matchMedia('(pointer: coarse)').matches,
      viewport: [innerWidth, innerHeight],
      menuShell: R(document.querySelector('.menu-shell')),
      factionGrid: cs('#factionGrid') && cs('#factionGrid').display,
      mobileSelect: cs('#mobileFactionSelect') && cs('#mobileFactionSelect').display,
      mobileActions: R(document.querySelector('.mobile-menu-actions')),
      warroomBg: cs('.warroom-bg') && cs('.warroom-bg').display,
      overflowX: document.documentElement.scrollWidth > innerWidth + 1
    });
  })()`);
  console.log('MENU', menuAudit);
  await shot(PREFIX + '-menu.png');

  // 下拉选择阵营，检查右侧介绍
  await evaluate(`(() => {
    const s = document.getElementById('mobileFactionSelect');
    s.value = 'eagle';
    s.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await sleep(300);
  console.log('DROPDOWN', await evaluate(`JSON.stringify({
    faction: UI.faction,
    previewTitle: (document.querySelector('#factionPreview .dos-title') || {}).textContent || '',
    startText: document.getElementById('btnStart').textContent,
    previewWidth: Math.round(document.getElementById('factionPreview').getBoundingClientRect().width)
  })`));
  await shot(PREFIX + '-menu-faction.png');

  // 移动端规则手册必须整屏页面而非弹窗
  await evaluate(`document.querySelector('[data-mobile-action="rules"]').click()`);
  await sleep(350);
  console.log('RULES', await evaluate(`JSON.stringify({
    pageVisible: !document.getElementById('rulesPage').classList.contains('hidden'),
    modalHidden: document.getElementById('modalRoot').classList.contains('hidden'),
    tabs: document.querySelectorAll('#rulesPageTabs [data-rules-tab]').length,
    bodyText: document.getElementById('rulesPageBody').textContent.slice(0, 20),
    rect: (() => { const b = document.getElementById('rulesPage').getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; })()
  })`));
  await shot(PREFIX + '-rules.png');
  await evaluate(`document.getElementById('btnRulesClose').click()`);
  await sleep(200);

  // 开始对局
  await evaluate(`document.getElementById('btnStart').click()`);
  await sleep(900);
  await evaluate(`(() => {
    const m = document.getElementById('modalRoot');
    const g = m.querySelector('[data-general]'); if (g) g.click();
    return true;
  })()`);
  await sleep(300);
  await evaluate(`(() => {
    const m = document.getElementById('modalRoot');
    const t = m.querySelector('[data-skip-tactic]'); if (t) t.click();
    else { const x = m.querySelector('[data-tactic]'); if (x) x.click(); }
    return true;
  })()`);
  await sleep(900);
  console.log('OPENING_DONE', await evaluate(`JSON.stringify({
    modalHidden: document.getElementById('modalRoot').classList.contains('hidden'),
    title: document.getElementById('modalTitle').textContent,
    active: UI.game && UI.game.state.active
  })`));

  // 布置双方单位，检查移动端牌桌尺寸
  await evaluate(`(() => {
    const g = UI.game, D = window.CardData;
    const put = (side, row, idx, typeId) => {
      if (g.unitAt(side, row, idx)) return;
      const c = D.buildCard(g.S(side).faction, typeId);
      if (!c) return;
      c.uid = g.newUid();
      const u = g.makeUnit(side, c);
      g.placeUnit(u, side, row, idx);
    };
    put('player', 'front', 0, 'rifle');
    put('player', 'front', 1, 'mtank');
    put('player', 'front', 3, 'elite');
    put('player', 'reserve', 1, 'rifle');
    put('player', 'reserve', 4, 'hmg');
    put('player', 'hq', 1, 'aagun');
    put('player', 'navy', 1, 'navy2');
    put('enemy', 'front', 0, 'rifle');
    put('enemy', 'front', 2, 'mtank');
    put('enemy', 'front', 5, 'sniper');
    put('enemy', 'reserve', 0, 'rifle');
    put('enemy', 'reserve', 3, 'hmg');
    put('enemy', 'hq', 2, 'aagun');
    put('enemy', 'navy', 2, 'navy3');
    UI.render();
    return true;
  })()`);
  await sleep(400);

  const gameAudit = await evaluate(`(() => {
    const R = el => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    const cs = s => { const el = document.querySelector(s); return el ? getComputedStyle(el) : null; };
    const cell = document.querySelector('#playerBoard .ground-slots .slot');
    return JSON.stringify({
      viewport: [innerWidth, innerHeight],
      gameCols: cs('#game').gridTemplateColumns,
      topbarH: Math.round(document.querySelector('.topbar').getBoundingClientRect().height),
      cmdPlateDisplay: cs('.cmd-plate.enemy') && cs('.cmd-plate.enemy').display,
      toolbarRect: R(document.querySelector('.tb-tools')),
      sidebar: cs('#sidebar') && cs('#sidebar').display,
      intelCollapsed: document.getElementById('sideIntel').classList.contains('is-collapsed'),
      intelRect: R(document.getElementById('sideIntel')),
      intelStyle: (() => { const s = getComputedStyle(document.getElementById('sideIntel')); return [s.position, s.top, s.bottom, s.height]; })(),
      enemyBoardRect: R(document.getElementById('enemyBoard')),
      boardVars: (() => { const s = getComputedStyle(document.getElementById('game')); return [s.getPropertyValue('--ground-cell'), s.getPropertyValue('--hq-cell'), s.getPropertyValue('--hq-row')]; })(),
      warMapRect: R(document.getElementById('warMap')),
      dockRect: R(document.querySelector('.dock')),
      handFlat: document.getElementById('hand').classList.contains('is-flat'),
      handZoneCount: document.querySelectorAll('#hand .h-zone').length,
      sortVisible: cs('#btnSortHand') && cs('#btnSortHand').display,
      inspectVisible: cs('#btnMobileInspect') && cs('#btnMobileInspect').display,
      groundCell: cell ? Math.round(cell.getBoundingClientRect().width) : 0,
      overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      overflowY: document.documentElement.scrollHeight > innerHeight + 1
    });
  })()`);
  console.log('GAME', gameAudit);
  await shot(PREFIX + '-game.png');

  // 手牌排序（按分区顺序）
  console.log('SORT_HAND', await evaluate(`(() => {
    const before = UI.game.S('player').hand.map(c => c.typeId + ':' + (c.isResearch ? 'rd' : c.cat)).join(',');
    document.getElementById('btnSortHand').click();
    const rank = c => c.isResearch ? 4 : c.typeId === 'rifle' ? 0 : c.cat === 'air' ? 2 : c.cat === 'navy' ? 3 : 1;
    const after = UI.game.S('player').hand.map(rank);
    const sorted = after.every((v, i) => i === 0 || after[i - 1] <= v);
    return JSON.stringify({ before: before.slice(0, 80), sorted, after: after.join('') });
  })()`));

  // 选择我方单位 -> 查看详情确认弹窗 -> 详情弹窗
  console.log('INSPECT_CONFIRM', await evaluate(`(() => {
    const u = UI.game.unitsOf('player')[0];
    if (!u) return JSON.stringify({ ok: false, reason: 'no unit' });
    UI.setSel({ kind: 'unit', uid: u.uid });
    const btn = document.getElementById('btnMobileInspect');
    const dis = btn.disabled;
    btn.click();
    return JSON.stringify({
      ok: true,
      sel: UI.sel && UI.sel.kind,
      disabled: dis,
      confirmVisible: !document.getElementById('modalRoot').classList.contains('hidden'),
      title: document.getElementById('modalTitle').textContent,
      bodyHasName: document.getElementById('modalBody').textContent.includes(u.name)
    });
  })()`));
  await sleep(200);
  await evaluate(`(() => { const b = document.querySelector('[data-inspect-go]'); if (b) b.click(); return true; })()`);
  await sleep(250);
  console.log('INSPECT_DETAIL', await evaluate(`JSON.stringify({
    title: document.getElementById('modalTitle').textContent,
    hasInspector: !!document.querySelector('#modalBody .modal-inspector .insp-title'),
    hasStats: document.querySelectorAll('#modalBody .insp-stat').length
  })`));
  await shot(PREFIX + '-inspect.png');
  await evaluate(`(() => { const b = document.querySelector('#modalFoot [data-close]'); if (b) b.click(); return true; })()`);

  // 旋转到竖屏：显示横屏提示
  await send('Emulation.setDeviceMetricsOverride', {
    width: H, height: W, deviceScaleFactor: 1, mobile: true,
    screenOrientation: { angle: 0, type: 'portraitPrimary' }
  });
  await sleep(350);
  console.log('PORTRAIT', await evaluate(`JSON.stringify({
    rotateDisplay: getComputedStyle(document.getElementById('rotateHint')).display,
    orientation: innerWidth > innerHeight ? 'landscape' : 'portrait'
  })`));

  console.log('EXCEPTIONS', exceptions.length ? exceptions.slice(0, 3) : '无');
  ws.close(); proc.kill(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });

