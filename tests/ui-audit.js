/* UI 尺度审计：多视口截图 + 溢出/截断/字体检测
 * 用法: node tests/ui-audit.js  (环境变量 W / H / PREFIX / MENU_ONLY)
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const W = +(process.env.W || 1440);
const H = +(process.env.H || 900);
const PREFIX = process.env.PREFIX || ('audit-' + W + 'x' + H);
const PORT = 9500 + (parseInt(process.env.PORT_OFF || '0', 10) || 0);
const MENU_ONLY = !!process.env.MENU_ONLY;
const FAC = process.env.FAC || 'eagle';
const URL = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html' +
  (MENU_ONLY ? '' : '?auto=' + FAC + '&sim=0&first=player');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const AUDIT_SELECTORS = [
  '#app', '#menu', '.menu-shell', '.menu-body', '.faction-grid', '.menu-foot',
  '#game', '.topbar', '.cmd-plate.enemy', '.turn-dial', '.cmd-plate.player', '.tb-tools',
  '#sideIntel', '#tacticPanel', '#generalPanel', '#enemyIntelPanel',
  '#warMap', '.map-grid-wrap', '#enemyBoard', '#playerBoard', '.centerline',
  '#sidebar', '.inspector-body', '.log-list',
  '.dock', '.dock-console', '.dock-hand', '.dock-end', '.hand-zones', '.card.hand-card',
  '.endturn-lever', '.hint-bar'
];

const TEXT_SELECTORS = [
  '.cmd-name', '.card .c-name', '.line-label span', '.tp-name', '.tp-desc', '.ei-item b',
  '.hz-head', '.g-head', '.g-val', '.mini-stat', '.log-item', '.insp-title', '.col-badge',
  '.card .c-tag', '.st', '.endturn-lever strong', '.tb-tools .btn', '.btn'
];

(async () => {
  const prof = path.join(os.tmpdir(), 'dsh-audit-' + Date.now());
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
    if (r.result && r.result.exceptionDetails) exceptions.push(r.result.exceptionDetails.text);
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const shot = async name => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ROOT, 'screenshots', name), Buffer.from(r.result.data, 'base64'));
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: W, height: H, deviceScaleFactor: 1, mobile: W <= 920,
    screenOrientation: { angle: 0, type: W > H ? 'landscapePrimary' : 'portraitPrimary' }
  });
  if (W <= 920) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await evaluate('location.reload()');
  await sleep(2200);
  await evaluate('document.fonts.ready.then(()=>true)');

  const fontInfo = await evaluate(`JSON.stringify({
    status: document.fonts.status,
    loaded: document.fonts.check('12px "MinBao News"'),
    body: getComputedStyle(document.body).fontFamily.slice(0, 60),
    ttfFaces: [...document.fonts].map(f => f.family + ':' + f.weight + ':' + f.status).join('|')
  })`);
  console.log('FONT', fontInfo);

  await shot(PREFIX + '-menu.png');
  console.log('MENU_AUDIT', await evaluate(`(() => {
    const doc = document.documentElement;
    const out = { overflowX: doc.scrollWidth > innerWidth + 1, scrollW: doc.scrollWidth, vw: innerWidth };
    const clip = [];
    document.querySelectorAll('.menu-head *, .faction-card *, .menu-foot *').forEach(el => {
      if (el.children.length) return;
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') {
        clip.push((el.className || el.tagName) + ' :: ' + (el.textContent || '').slice(0, 24));
      }
    });
    out.clipped = clip.slice(0, 12);
    return JSON.stringify(out);
  })()`));

  if (MENU_ONLY) { ws.close(); proc.kill(); process.exit(0); }

  await evaluate(`document.getElementById('btnStart').click()`);
  await sleep(900);
  await evaluate(`(() => {
    const m = document.getElementById('modalRoot');
    const g = m.querySelector('[data-general]'); if (g) g.click();
    return true;
  })()`);
  await sleep(350);
  await evaluate(`(() => {
    const m = document.getElementById('modalRoot');
    const t = m.querySelector('[data-tactic]'); if (t) t.click();
    return true;
  })()`);
  await sleep(1000);

  // 布置双方单位，让截图呈现真实对局棋盘（卡面文字/四角数值可读性检查）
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
    const e = g.unitsOf('enemy')[0];
    if (e) e.def = Math.max(1, e.maxDef - 1);
    UI.render();
    return true;
  })()`);
  await sleep(400);

  const audit = await evaluate(`(() => {
    const R = el => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    const sels = ${JSON.stringify(AUDIT_SELECTORS)};
    const textSels = ${JSON.stringify(TEXT_SELECTORS)};
    const doc = document.documentElement;
    const out = {
      vw: innerWidth, vh: innerHeight,
      overflowX: doc.scrollWidth > innerWidth + 1,
      overflowY: doc.scrollHeight > innerHeight + 1,
      boxes: {}, clipped: [], smallText: [], offscreen: [], overlaps: []
    };
    sels.forEach(s => { const el = document.querySelector(s); if (el) out.boxes[s] = R(el); });
    textSels.forEach(s => {
      document.querySelectorAll(s).forEach(el => {
        if (el.children.length) return;
        const st = getComputedStyle(el);
        const fs = parseFloat(st.fontSize);
        if (fs < 8.5) out.smallText.push(s + ' ' + fs.toFixed(1) + 'px :: ' + (el.textContent || '').slice(0, 14));
        if (el.scrollWidth > el.clientWidth + 1 && (st.overflow === 'hidden' || st.textOverflow === 'ellipsis')) {
          out.clipped.push(s + ' ' + Math.round(fs * 10) / 10 + 'px :: ' + (el.textContent || '').slice(0, 18));
        }
        const b = el.getBoundingClientRect();
        if (b.width && (b.right > innerWidth + 1 || b.left < -1)) out.offscreen.push(s + ' [' + Math.round(b.left) + ',' + Math.round(b.right) + ']');
      });
    });
    const rect = s => { const el = document.querySelector(s); return el ? el.getBoundingClientRect() : null; };
    const pairs = [['.topbar', '.cmd-plate.enemy'], ['.turn-dial', '.cmd-plate.enemy'], ['.turn-dial', '.cmd-plate.player'], ['.cmd-plate.player', '.tb-tools'], ['.dock-console', '.dock-hand'], ['.dock-hand', '.dock-end'], ['#sideIntel', '#warMap'], ['#warMap', '#sidebar']];
    pairs.forEach(([a, b]) => {
      const ra = rect(a), rb = rect(b);
      if (!ra || !rb) return;
      const ov = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ov > 2 && oy > 2) out.overlaps.push(a + ' × ' + b + ' = ' + Math.round(ov) + '×' + Math.round(oy));
    });
    out.clipped = [...new Set(out.clipped)].slice(0, 18);
    out.smallText = [...new Set(out.smallText)].slice(0, 18);
    out.offscreen = [...new Set(out.offscreen)].slice(0, 12);
    return JSON.stringify(out);
  })()`);
  console.log('LAYOUT', audit);
  console.log('EXCEPTIONS', exceptions.length ? exceptions.slice(0, 3) : '无');
  await shot(PREFIX + '-game.png');

  if (W <= 920) {
    await evaluate(`document.getElementById('btnSidebar').click()`);
    await sleep(300);
    await shot(PREFIX + '-sidebar.png');
    await evaluate(`document.getElementById('btnSidebar').click()`);
  }

  console.log('SHOT', path.join(ROOT, 'screenshots', PREFIX + '-game.png'));
  ws.close(); proc.kill(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
