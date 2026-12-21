/* 正式版 1.8 · 全量截图生成（桌面 + 移动端）
 * 用法: node tests/screenshots-1.8.js
 * 生成 screenshots/ 下全部预览图，统一为正式版 1.8 界面。
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'screenshots');
const PORT = 9688;
const BASE = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });
  const prof = path.join(os.tmpdir(), 'dsh-shots18-' + Date.now());
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad', '--disable-crash-reporter',
    '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1',
    '--window-size=1440,900', '--user-data-dir=' + prof, '--remote-debugging-port=' + PORT,
    '--allow-file-access-from-files', BASE
  ], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 80 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page'); } catch (e) { }
    if (!target) await sleep(250);
  }
  if (!target) { console.error('无法连接 Chrome'); proc.kill(); process.exit(1); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const wait = new Map(); const errors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push((d.exception && d.exception.description) || d.text);
    }
  };
  const send = (method, params) => new Promise(res => {
    const i = ++id; wait.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const shot = async name => {
    await ev('document.fonts.ready.then(()=>true)');
    await ev(`(() => {
      const t = document.getElementById('toast'); if (t) t.classList.remove('show');
      const h = document.getElementById('hintBar'); if (h) h.classList.remove('show');
      return true;
    })()`);
    await sleep(280);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOTS, name), Buffer.from(r.result.data, 'base64'));
    console.log('  saved ' + name);
  };
  const load = async (w, h, query, mobile) => {
    await send('Emulation.setDeviceMetricsOverride', {
      width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile,
      screenOrientation: { angle: mobile ? 90 : 0, type: mobile ? 'landscapePrimary' : 'portraitPrimary' }
    });
    await send('Emulation.setTouchEmulationEnabled', { enabled: !!mobile, maxTouchPoints: mobile ? 5 : 0 });
    await ev(`location.href = ${JSON.stringify(BASE + query)}`);
    await sleep(2300);
    await ev('document.fonts.ready.then(()=>true)');
  };
  const clearFx = () => ev(`(() => {
    const t = document.getElementById('toast'); if (t) t.classList.remove('show');
    const c = document.getElementById('centerFx'); if (c) c.innerHTML = '';
    const h = document.getElementById('hintBar'); if (h) h.classList.remove('show');
    return true;
  })()`);

  await send('Runtime.enable');
  await send('Page.enable');

  const ONLY = process.env.ONLY || 'all';
  if (ONLY !== 'mobile') {
  /* ================= 1. 开始界面 / 主菜单 / 繁体主菜单 ================= */
  console.log('DESKTOP · splash & menu');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 900, deviceScaleFactor: 1, mobile: false,
    screenWidth: 1920, screenHeight: 1080
  });
  await ev('location.reload()');
  await sleep(2300);
  await ev(`(() => { const p = document.querySelector('.splash-press'); if (p) p.style.animation = 'none'; return true; })()`);
  await shot('splash.png');

  await ev('UI.dismissSplash()');
  await sleep(650);
  await ev(`document.querySelector('[data-faction="eagle"]').click()`);
  await sleep(450);
  await shot('menu.png');

  await ev(`document.querySelector('#langGroup [data-lang="zh-TW"]').click()`);
  await sleep(650);
  await shot('menu-zh-tw.png');
  await ev(`document.querySelector('#langGroup [data-lang="zh-CN"]').click()`);
  await sleep(1300);

  /* ================= 2. 牌库筛选 / 历史战役 / 勋章墙 ================= */
  console.log('DESKTOP · deck / campaigns / medals');
  await load(1440, 900, '?nosplash=1');
  await ev(`document.querySelector('[data-faction="eagle"]').click()`);
  await sleep(300);
  await ev(`document.getElementById('btnDeckView').click()`);
  await sleep(500);
  await ev(`(() => {
    const chip = document.querySelector('.deck-kw-chip[data-deck-kw="at"]') || [...document.querySelectorAll('.deck-kw-chip')][1];
    if (chip) chip.click();
    return true;
  })()`);
  await sleep(500);
  await shot('ui-deck-filter.png');
  await ev(`document.getElementById('modalClose').click()`);
  await sleep(250);

  await ev(`document.getElementById('btnCampaigns').click()`);
  await sleep(600);
  await shot('campaign-page.png');
  await ev(`(() => { const c = document.querySelector('[data-camp="normandy"]') || document.querySelectorAll('.campaign-card')[6]; if (c) c.click(); return true; })()`);
  await sleep(500);
  await shot('campaign-detail.png');

  await load(1440, 900, '?nosplash=1');
  await ev(`document.getElementById('btnStats').click()`);
  await sleep(450);
  await ev(`(() => { const b = document.querySelector('#modalFoot [data-medals]'); if (b) b.click(); return true; })()`);
  await sleep(500);
  await shot('medals.png');

  /* ================= 3. 开局 / 对局 / 规则 / 结算 ================= */
  console.log('DESKTOP · opening / game / rules / result');
  await load(1440, 900, '?auto=eagle&sim=0&first=player');
  await sleep(900);
  await clearFx();
  await sleep(1300);
  await clearFx();
  await shot('opening.png');

  await ev(`(() => {
    const g = UI.game, D = window.CardData;
    g.state.active = 'player'; g.state.pending = null; g.state.over = false; UI.aiBusy = false;
    const put = (side, row, idx, typeId) => {
      if (g.unitAt(side, row, idx)) return g.unitAt(side, row, idx);
      const c = D.buildCard(g.S(side).faction, typeId) || D.buildCard('eagle', typeId);
      if (!c) return null;
      c.uid = g.newUid();
      const u = g.makeUnit(side, c);
      u.ready = true;
      g.placeUnit(u, side, row, idx);
      return u;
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
    g.S('player').f = 12; g.S('player').p = 5;
    g.state.turnOf.player = 6; g.state.turnOf.enemy = 5; g.state.turn = 11;
    g.log(null, '【战况】第 6 回合：六列战线进入胶着，双方在 COL C 一线反复争夺。', 'sys');
    UI.sel = null;
    UI.render();
    const m = g.unitAt('player', 'front', 1);
    if (m) UI.setSel({ kind: 'unit', uid: m.uid });
    return true;
  })()`);
  await sleep(600);
  await clearFx();
  await shot('game.png');

  await ev(`document.getElementById('btnRules').click()`);
  await sleep(550);
  await shot('rules.png');
  await ev(`(() => {
    const tabs = [...document.querySelectorAll('#modalBody .rules-tabs button')];
    const t = tabs.find(b => b.textContent === '行动'); if (t) t.click();
    return true;
  })()`);
  await sleep(400);
  await shot('nf-rules-actions.png');
  await ev(`(() => {
    const tabs = [...document.querySelectorAll('#modalBody .rules-tabs button')];
    const t = tabs.find(b => b.textContent === '状态词条'); if (t) t.click();
    return true;
  })()`);
  await sleep(400);
  await shot('nf-rules-status.png');
  await ev(`document.getElementById('modalClose').click()`);
  await sleep(250);

  // 结算：我方装甲已突入敌方预备线，击毁 1 HP 敌方总部
  await ev(`(() => {
    const g = UI.game, D = window.CardData;
    g.state.pending = null; g.state.over = false; g.state.active = 'player'; UI.aiBusy = false;
    g.S('enemy').hp = 1; g.S('player').f = 12;
    let u = g.unitAt('enemy', 'reserve', 5);
    if (!u) {
      const c = D.buildCard(g.S('player').faction, 'mtank') || D.buildCard('eagle', 'mtank');
      c.uid = g.newUid();
      u = g.makeUnit('player', c);
      g.placeUnit(u, 'enemy', 'reserve', 5);
    }
    u.ready = true; u.acted = false; u.moved = false; u.reloading = false; u.reloadNext = false;
    UI.sel = null;
    UI.render();
    UI.setSel({ kind: 'unit', uid: u.uid });
    return true;
  })()`);
  await sleep(300);
  await ev(`document.querySelector('.enemy-board .hq-card').click()`);
  await sleep(1300);
  await shot('result.png');


  /* ================= 4. 宽屏 1920×1080 ================= */
  console.log('DESKTOP · wide / features');
  await load(1920, 1080, '?auto=eagle&sim=0&first=player');
  await sleep(700);
  await clearFx();
  await sleep(700);
  await clearFx();
  await shot('game-wide.png');

  await load(1920, 1080, '?auto=eagle&sim=0&first=player');
  await sleep(600);
  await clearFx();
  await ev(`(() => {
    const g = UI.game, D = window.CardData;
    g.state.active = 'player'; g.state.pending = null; g.state.over = false; UI.aiBusy = false;
    const put = (side, row, idx, typeId) => {
      if (g.unitAt(side, row, idx)) return g.unitAt(side, row, idx);
      const c = D.buildCard(g.S(side).faction, typeId) || D.buildCard('eagle', typeId);
      if (!c) return null;
      c.uid = g.newUid();
      const u = g.makeUnit(side, c);
      u.ready = true;
      g.placeUnit(u, side, row, idx);
      return u;
    };
    g.state.traps.player = [
      Object.assign({ kind: 'mine_at' }, D.TRAPS.mine_at),
      Object.assign({ kind: 'mine_ap' }, D.TRAPS.mine_ap),
      Object.assign({ kind: 'wire' }, D.TRAPS.wire)
    ];
    put('player', 'front', 0, 'rifle');
    put('player', 'front', 1, 'mtank');
    put('player', 'front', 3, 'elite');
    put('player', 'reserve', 2, 'flame');
    put('player', 'hq', 1, 'aagun');
    put('player', 'navy', 1, 'navy2');
    put('enemy', 'front', 0, 'rifle');
    put('enemy', 'front', 2, 'mtank');
    put('enemy', 'front', 5, 'sniper');
    put('enemy', 'reserve', 0, 'rifle');
    put('enemy', 'reserve', 3, 'hmg');
    put('enemy', 'hq', 2, 'aagun');
    put('enemy', 'navy', 2, 'navy3');
    const tank = g.unitAt('player', 'front', 1); if (tank) tank.reloading = true;
    const inf = g.unitAt('player', 'front', 0); if (inf) inf.def = Math.max(1, inf.def - 1);
    const et = g.unitAt('enemy', 'front', 2); if (et) { et.reloading = true; et.def = Math.max(1, et.def - 2); }
    UI.sel = null; UI.render();
    return true;
  })()`);
  await sleep(420);
  await clearFx();
  await shot('features.png');


  /* ================= 5. 状态徽章 / 护航选择 ================= */
  console.log('DESKTOP · status badges / escort');
  await load(1920, 1080, '?auto=eagle&sim=0&first=player');
  await sleep(600);
  await clearFx();
  await ev(`(() => {
    const g = UI.game, D = window.CardData;
    g.state.active = 'player'; g.state.pending = null; g.state.over = false; UI.aiBusy = false;
    const put = (side, row, idx, typeId, opts) => {
      if (g.unitAt(side, row, idx)) return g.unitAt(side, row, idx);
      const c = D.buildCard(g.S(side).faction, typeId) || D.buildCard('eagle', typeId);
      if (!c) return null;
      c.uid = g.newUid();
      const u = g.makeUnit(side, c);
      u.ready = true;
      g.placeUnit(u, side, row, idx);
      if (opts && opts.def != null) u.def = opts.def;
      return u;
    };
    const a = put('player', 'front', 0, 'rifle'); if (a) a.suppressed = true;
    const b = put('player', 'front', 1, 'mtank'); if (b) b.sluggish = true;
    put('player', 'front', 2, 'flame', { def: 1 });
    const d = put('player', 'front', 3, 'mtank'); if (d) d.reloading = true;
    const e = put('enemy', 'front', 0, 'rifle'); if (e) e.suppressed = true;
    const f = put('enemy', 'front', 2, 'mtank'); if (f) f.sluggish = true;
    const h = put('enemy', 'front', 4, 'sniper'); if (h) { h.ambushUsed = true; h.def = Math.max(1, h.def - 1); }
    const i = put('enemy', 'front', 5, 'mtank'); if (i) i.reloading = true;
    g.S('player').f = 10; g.S('player').p = 6;
    UI.sel = null; UI.render();
    return true;
  })()`);
  await sleep(420);
  await clearFx();
  await shot('ui-status-badges.png');

  await load(1920, 1080, '?auto=eagle&sim=0&first=player');
  await sleep(600);
  await clearFx();
  await ev(`(() => {
    const g = UI.game, D = window.CardData;
    g.state.active = 'player'; g.state.pending = null; g.state.over = false; UI.aiBusy = false;
    const put = (side, row, idx, typeId) => {
      if (g.unitAt(side, row, idx)) return g.unitAt(side, row, idx);
      const c = D.buildCard(g.S(side).faction, typeId) || D.buildCard('eagle', typeId);
      if (!c) return null;
      c.uid = g.newUid();
      const u = g.makeUnit(side, c);
      u.ready = true;
      g.placeUnit(u, side, row, idx);
      return u;
    };
    const fighter = put('player', 'hq', 3, 'fighter');
    const target = put('player', 'hq', 0, 'rifle');
    const bomber = put('enemy', 'reserve', 2, 'bomber');
    if (fighter && target && bomber) {
      g.state.pending = {
        side: 'player', kind: 'escort',
        attackerUid: bomber.uid, targetUid: target.uid,
        candidates: [fighter.uid],
        label: '护航：敌方空军来袭，选择一架我方战斗机强制与其交战（双方互相击毁则直接同归于尽）'
      };
    }
    UI.sel = null; UI.render();
    return true;
  })()`);
  await sleep(350);
  await ev(`document.getElementById('btnEndTurn').click()`);
  await sleep(550);
  await clearFx();
  await shot('ui-escort.png');


  /* ================= 6. 新阵营：援助国 / 将领 / 对局 / 租借 ================= */
  console.log('DESKTOP · new faction flows');
  await load(1440, 900, '?nosplash=1');
  await ev(`document.querySelector('[data-faction="italy"]').click()`);
  await ev(`(() => { const s = document.getElementById('enemySelect'); s.value = 'france'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await sleep(250);
  await ev(`document.getElementById('btnStart').click()`);
  await sleep(550);
  await shot('nf-aid.png');

  await ev(`document.querySelector('[data-aid="eagle"]').click()`);
  await sleep(550);
  await shot('nf-general.png');

  await ev(`document.querySelector('[data-general]').click()`);
  await sleep(350);
  await ev(`document.querySelector('[data-tactic]').click()`);
  await sleep(700);
  await clearFx();
  await shot('nf-game.png');

  await ev(`(() => {
    const g = UI.game, D = window.CardData;
    g.state.active = 'player'; g.state.pending = null; UI.aiBusy = false;
    g.S('player').f = 40;
    const c = D.buildCard('italy', 'lend_inf');
    c.uid = g.newUid();
    g.S('player').hand.push(c);
    UI.render();
    UI.setSel({ kind: 'hand', uid: c.uid });
    UI.render();
    const slots = [...document.querySelectorAll('#playerBoard .slot.deployable')];
    if (slots.length) slots[0].click();
    return true;
  })()`);
  await sleep(600);
  await clearFx();
  await shot('nf-lease.png');
  }

  if (ONLY !== 'desktop') {
  /* ================= 7. 移动端 844×390 横屏 ================= */
  console.log('MOBILE · 844x390');
  await load(844, 390, '', true);
  await ev(`(() => { const p = document.querySelector('.splash-press'); if (p) p.style.animation = 'none'; return true; })()`);
  await sleep(500);
  await shot('mobile-844x390-splash.png');

  await ev('UI.dismissSplash()');
  await sleep(650);
  await shot('mobile-844x390-menu.png');

  await ev(`(() => {
    const s = document.getElementById('mobileFactionSelect');
    s.value = 'eagle';
    s.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await sleep(500);
  await shot('mobile-844x390-menu-faction.png');

  await ev(`document.querySelector('[data-mobile-action="rules"]').click()`);
  await sleep(450);
  await shot('mobile-844x390-rules.png');
  await ev(`document.getElementById('btnRulesClose').click()`);
  await sleep(250);

  await ev(`document.getElementById('btnStart').click()`);
  await sleep(900);
  await ev(`(() => { const g = document.querySelector('#modalRoot [data-general]'); if (g) g.click(); return true; })()`);
  await sleep(350);
  await ev(`(() => { const t = document.querySelector('#modalRoot [data-tactic]'); if (t) t.click(); return true; })()`);
  await sleep(850);

  await ev(`(() => {
    const g = UI.game, D = window.CardData;
    g.state.active = 'player'; g.state.pending = null; g.state.over = false; UI.aiBusy = false;
    const put = (side, row, idx, typeId) => {
      if (g.unitAt(side, row, idx)) return g.unitAt(side, row, idx);
      const c = D.buildCard(g.S(side).faction, typeId) || D.buildCard('eagle', typeId);
      if (!c) return null;
      c.uid = g.newUid();
      const u = g.makeUnit(side, c);
      u.ready = true;
      g.placeUnit(u, side, row, idx);
      return u;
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
    g.S('player').f = 10; g.S('player').p = 4;
    g.state.turnOf.player = 6; g.state.turnOf.enemy = 5; g.state.turn = 11;
    g.log(null, '【战况】第 6 回合：六列战线进入胶着。', 'sys');
    UI.sel = null;
    UI.render();
    return true;
  })()`);
  await sleep(700);
  await clearFx();
  await sleep(350);
  await clearFx();
  await shot('mobile-844x390-game.png');

  await ev(`(() => {
    const u = UI.game.unitAt('player', 'front', 1);
    if (!u) return false;
    UI.setSel({ kind: 'unit', uid: u.uid });
    document.getElementById('btnMobileInspect').click();
    return true;
  })()`);
  await sleep(450);
  await ev(`(() => { const b = document.querySelector('[data-inspect-go]'); if (b) b.click(); return true; })()`);
  await sleep(550);
  await clearFx();
  await shot('mobile-844x390-inspect.png');
  }

  console.log('ERRORS', errors.length ? errors.slice(0, 4) : '无');
  ws.close(); proc.kill(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });

