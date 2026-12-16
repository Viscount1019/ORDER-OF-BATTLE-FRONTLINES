/* 生成特性展示截图：整线陷阱 + 装弹状态 + 歼灭指令手牌 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html?auto=eagle&sim=6&first=player';
const PORT = 9455;

(async () => {
  const prof = path.join(process.env.TEMP, 'dsh-shot-' + Date.now());
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad',
    '--disable-crash-reporter', '--user-data-dir=' + prof, '--hide-scrollbars',
    '--force-device-scale-factor=1', '--window-size=1440,900', '--remote-debugging-port=' + PORT, URL], { stdio: 'ignore' });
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
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } };
  const send = (method, params) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result.result.value;
  await new Promise(r => setTimeout(r, 2500));
  await ev(`(() => {
    const g = UI.game;
    const D = window.CardData;
    g.state.traps.player = [
      Object.assign({ kind: 'mine_at' }, D.TRAPS.mine_at),
      Object.assign({ kind: 'wire' }, D.TRAPS.wire)
    ];
    let tanks = g.unitsOf('player').filter(u => u.cat === 'armor');
    if (!tanks.length) {
      const D2 = window.CardData;
      const c = D2.buildCard(g.S('player').faction, 'mtank'); c.uid = g.newUid();
      const u = g.makeUnit('player', c);
      const idx = [0,1,2,3,4].find(i => !g.unitAt('player','reserve',i));
      if (idx != null) { g.placeUnit(u, 'player', 'reserve', idx); tanks = [u]; }
    }
    if (tanks[0]) tanks[0].reloading = true;
    const inf = g.unitsOf('player').filter(u => u.cat === 'infantry')[0];
    if (inf) { inf.def = Math.max(1, inf.maxDef - 1); }
    UI.render();
  })()`);
  console.log(await ev(`JSON.stringify({traps: UI.game.state.traps.player.length, reload: UI.game.unitsOf('player').filter(u=>u.reloading).length, tag: document.querySelectorAll('.trap-chip').length, badge: document.querySelectorAll('.reload-badge').length})`));
  await new Promise(r => setTimeout(r, 400));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ROOT, 'screenshots', 'features.png'), Buffer.from(shot.result.data, 'base64'));
  console.log('ok');
  ws.close(); proc.kill(); process.exit(0);
})();
