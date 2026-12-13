/* Capture clean 1920x1080 UI stills for the V2 trailer.
 * Uses Chrome DevTools Protocol via Node's built-in fetch/WebSocket.
 * No npm dependencies.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const OUT = path.resolve(__dirname, '..', 'assets');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9471;
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/').replace(/ /g, '%20');

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const profile = path.join(process.env.TEMP, 'oob-v2-' + Date.now());
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad',
    '--disable-crash-reporter', '--hide-scrollbars', '--mute-audio',
    '--force-device-scale-factor=1', '--window-size=1920,1080',
    '--user-data-dir=' + profile, '--remote-debugging-port=' + PORT, URL
  ], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find(t => t.type === 'page' && t.url.includes('index.html'));
    } catch (e) {}
    if (!target) await sleep(250);
  }
  if (!target) throw new Error('Chrome target not found');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0;
  const pending = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, m => m.error ? rej(new Error(method + ': ' + JSON.stringify(m.error))) : res(m));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression, awaitPromise = false) => {
    const m = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.text || 'evaluate failed');
    return m.result.result.value;
  };
  const shot = async name => {
    await sleep(420);
    const m = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    fs.writeFileSync(path.join(OUT, name), Buffer.from(m.result.data, 'base64'));
    const info = await evaluate(`JSON.stringify({w: innerWidth, h: innerHeight, dpr: devicePixelRatio})`);
    console.log(name, info);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false
  });
  await sleep(2200);

  // Start a clean Germany vs Japan match.
  await evaluate(`(() => {
    UI.faction = 'eagle';
    UI.enemyPick = 'sakura';
    const card = document.querySelector('[data-faction="eagle"]');
    if (!card) throw new Error('eagle faction card missing');
    card.click();
    document.querySelector('#btnStart').click();
    if (!UI.game) throw new Error('game did not start');
    return document.querySelector('#enemyName').textContent;
  })()`);
  await sleep(900);

  // Build a readable mid-game snapshot. No China-faction text is introduced anywhere.
  const snapshot = await evaluate(`(() => {
    const g = UI.game;
    const D = window.CardData;
    const add = (owner, row, idx, type) => {
      const side = owner === 'player' ? g.S('player').faction : g.S('enemy').faction;
      const c = D.buildCard(side, type);
      const u = g.makeUnit(owner, c);
      u.ready = false; u.acted = false; u.moved = false;
      g.placeUnit(u, owner, row, idx);
      return u;
    };
    // Player: German battlegroup with a damaged front and a reloading panzer.
    add('player', 'front', 0, 'rifle');
    const pz = add('player', 'front', 1, 'mtank'); pz.reloading = true;
    const hmg = add('player', 'front', 2, 'hmg'); hmg.def = 2;
    add('player', 'front', 4, 'ltank');
    add('player', 'reserve', 0, 'atinf');
    add('player', 'reserve', 2, 'mech');
    add('player', 'reserve', 4, 'sniper');
    add('player', 'reserve', 5, 'engineer');
    add('player', 'hq', 1, 'atgun');
    add('player', 'hq', 6, 'aagun');
    add('player', 'navy', 1, 'navyshell');
    add('player', 'navy', 2, 'navyaa');
    // Enemy: Japanese forward screen.
    add('enemy', 'front', 1, 'ltank');
    add('enemy', 'front', 3, 'rifle');
    add('enemy', 'front', 4, 'elite');
    add('enemy', 'reserve', 2, 'mtank');
    add('enemy', 'reserve', 5, 'hmg');
    add('enemy', 'hq', 2, 'fighter');
    add('enemy', 'hq', 5, 'aagun');
    g.state.traps.player = [
      Object.assign({ kind: 'mine_at' }, D.TRAPS.mine_at),
      Object.assign({ kind: 'wire' }, D.TRAPS.wire)
    ];
    g.state.turn = 9;
    g.state.turnOf.player = 9;
    g.state.turnOf.enemy = 9;
    g.state.active = 'player';
    g.S('player').hp = 27;
    g.S('enemy').hp = 21;
    g.S('player').p = 7;
    g.S('player').f = 12;
    g.S('player').fCapBase = 16;
    g.log('player', '第 9 回合：黑鹰装甲集群完成整备，前线等待突破指令。', 'sys');
    g.log(null, '樱花军团在 COL C 方向集结。', 'warn');
    g.log('player', '工程兵已在前线布设整线陷阱。', 'trap');
    UI.render();
    // Select a playable card to reveal deployment highlights.
    const playable = g.S('player').hand.find(c => c.typeId !== 'rifle' && c.cost <= g.S('player').f);
    if (playable) UI.setSel({ kind: 'hand', uid: playable.uid });
    document.querySelectorAll('.toast,#toast').forEach(e => e.classList.add('hidden'));
    return JSON.stringify({
      player: g.S('player').faction, enemy: g.S('enemy').faction,
      hand: g.S('player').hand.length,
      units: g.unitsOf('player').length + g.unitsOf('enemy').length,
      forbidden: /中国|苍龙|dragon/i.test(document.body.innerText)
    });
  })()`);
  console.log('snapshot', snapshot);
  await shot('gameplay.png');

  // Rules manual, keyword tab (contains all 22 entries and no faction tables).
  await evaluate(`(() => {
    const b = document.querySelector('#btnRules');
    if (!b) throw new Error('rules button missing');
    b.click();
    return true;
  })()`);
  await sleep(500);
  await evaluate(`(() => {
    const t = document.querySelector('.rules-tabs [data-tab="kw"]');
    if (t) t.click();
    return true;
  })()`);
  await shot('keywords-manual.png');

  // Close modal, then capture a clean board without selection for background plates.
  await evaluate(`(() => {
    const c = document.querySelector('#modalClose');
    if (c) c.click();
    UI.setSel(null);
    document.querySelectorAll('.toast,#toast').forEach(e => e.classList.add('hidden'));
    return true;
  })()`);
  await shot('board.png');

  const forbidden = await evaluate(`/中国|苍龙|dragon/i.test(document.body.innerText)`);
  console.log('forbidden text present:', forbidden);

  ws.close();
  proc.kill();
  await sleep(300);
  process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
