/* 浏览器端复现：前线入侵可攻击性 + 装弹流程 */
const { spawn } = require('child_process');
const path = require('path');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html?auto=eagle&sim=2';
const PORT = 9466;

(async () => {
  const prof = path.join(process.env.TEMP, 'dsh-check-' + Date.now());
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad',
    '--disable-crash-reporter', '--user-data-dir=' + prof, '--window-size=1440,900',
    '--remote-debugging-port=' + PORT, URL], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find(t => t.type === 'page');
    } catch (e) { }
    if (!target) await new Promise(r => setTimeout(r, 250));
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map();
  const errors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
  };
  const send = (method, params) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result.exceptionDetails) return 'ERR: ' + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || r.result.exceptionDetails.text);
    return r.result.result.value;
  };
  await send('Runtime.enable');
  await new Promise(r => setTimeout(r, 2200));

  console.log('--- 1. 敌方陆军站在我方前线，我方预备线单位能否攻击 ---');
  console.log(await ev(`(() => {
    const g = UI.game; const D = window.CardData;
    const mk = (side, type, owner, row, idx) => {
      const c = D.buildCard(g.S(side).faction, type); c.uid = g.newUid();
      const u = g.makeUnit(side, c); g.placeUnit(u, owner, row, idx); return u;
    };
    // 清空我方前线/预备线并放置测试单位
    for (let i=0;i<5;i++){ ['front','reserve'].forEach(r=>{ const u=g.unitAt('player',r,i); if(u) g.removeUnit(u); }); }
    const mine = mk('player','rifle','player','reserve',2);
    mine.ready = true; mine.acted = false;
    const foe = mk('enemy','rifle','player','front',2);   // 敌军已进入我方前线
    g.S('player').f = 20; g.state.active = 'player'; g.state.pending = null;
    UI.setSel({ kind: 'unit', uid: mine.uid });
    const hi = document.querySelectorAll('#playerBoard .slot.attackable').length;
    const legal = g.legalTargets('player', mine).units.map(u => u.name);
    return JSON.stringify({ legal, 高亮格数: hi, 可点击: hi > 0 });
  })()`));

  console.log('--- 2. 点击攻击（按高亮） ---');
  console.log(await ev(`(() => {
    const g = UI.game;
    const mine = g.unitsOf('player').find(u => u.name && u.cat === 'infantry');
    const slot = document.querySelector('#playerBoard .slot.attackable');
    if (!slot) return '无高亮';
    slot.querySelector('.card').click();
    return JSON.stringify({ 攻击方存活: !mine.dead, 目标已消失: !g.unitAt('player','front',2), 日志尾: g.state.log.slice(-2).map(l=>l.text) });
  })()`));

  console.log('--- 3. 装弹 ---');
  console.log(await ev(`(() => {
    const g = UI.game; const D = window.CardData;
    g.state.pending = null;
    for (let i=0;i<5;i++){ ['front','reserve'].forEach(r=>{ const u=g.unitAt('player',r,i); if(u) g.removeUnit(u); }); }
    const mk = (side, type, owner, row, idx) => {
      const c = D.buildCard(g.S(side).faction, type); c.uid = g.newUid();
      const u = g.makeUnit(side, c); g.placeUnit(u, owner, row, idx); return u;
    };
    const tank = mk('player','mtank','player','front',2);
    const foe = mk('enemy','rifle','enemy','front',2);
    tank.ready = true; g.S('player').f = 20; g.state.active = 'player';
    g.attack('player', tank.uid, { kind:'unit', uid: foe.uid });
    const afterAttack = { reloading: tank.reloading, reloadNext: tank.reloadNext, canAttack: g.canAttack(tank) };
    g.endTurn('player');
    g.endTurn('enemy');
    const nextTurn = { reloading: tank.reloading, reloadNext: tank.reloadNext, canAttack: g.canAttack(tank) };
    g.endTurn('player');
    g.endTurn('enemy');
    const turnAfter = { reloading: tank.reloading, reloadNext: tank.reloadNext, canAttack: g.canAttack(tank) };
    UI.setSel({ kind:'unit', uid: tank.uid });
    const hi = document.querySelectorAll('#enemyBoard .slot.attackable').length;
    UI.render();
    const badge = !!document.querySelector('.reload-badge');
    return JSON.stringify({ afterAttack, nextTurn, turnAfter, 攻击高亮: hi, 装弹标记: badge });
  })()`));

  console.log('errors:', errors.length ? errors : '无');
  ws.close(); proc.kill(); process.exit(0);
})();
