/* Capture V3 trailer stills + the complete in-game rulebook text.
 * Usage: node promo/v3/tools/capture.js
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const V3 = path.join(ROOT, 'promo', 'v3');
const OUT = path.join(V3, 'assets');
const BUILD = path.join(V3, 'build');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9721;
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/').replace(/ /g, '%20');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(BUILD, { recursive: true });
  const profile = path.join(process.env.TEMP, 'oob-v3-' + Date.now());
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad',
    '--disable-crash-reporter', '--hide-scrollbars', '--mute-audio',
    '--force-device-scale-factor=1', '--window-size=1920,1080',
    '--user-data-dir=' + profile, '--remote-debugging-port=' + PORT, URL
  ], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 100 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find(t => t.type === 'page' && t.url.includes('index.html'));
    } catch (e) { }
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
  const evaluate = async expression => {
    const m = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.text || 'evaluate failed');
    return m.result.result.value;
  };
  const shot = async name => {
    await sleep(450);
    const m = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    fs.writeFileSync(path.join(OUT, name), Buffer.from(m.result.data, 'base64'));
    console.log('shot', name);
  };
  const setViewport = (w, h, mobile) => send('Emulation.setDeviceMetricsOverride', {
    width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await setViewport(1920, 1080, false);
  await sleep(2400);
  await evaluate(`document.fonts && document.fonts.ready.then(() => true)`);

  await evaluate(`(() => { document.querySelector('[data-faction="eagle"]').click(); return true; })()`);
  await sleep(500);
  await shot('menu.png');

  await evaluate(`(() => { document.querySelector('#langGroup [data-lang="zh-TW"]').click(); return true; })()`);
  await sleep(650);
  await shot('menu-zh-tw.png');
  await evaluate(`(() => { localStorage.removeItem('sf_prefs_v1'); location.reload(); return true; })()`);
  await sleep(2400);

  await evaluate(`document.getElementById('btnCampaigns').click()`);
  await sleep(500);
  await evaluate(`(() => { const c = document.querySelector('[data-camp="winter_war"]'); if (c) c.click(); return true; })()`);
  await sleep(450);
  await shot('campaign.png');
  await shot('campaign-detail.png');
  await evaluate(`document.getElementById('btnCampaignBack').click()`);
  await sleep(300);

  await evaluate(`(() => {
    UI.autoMode = true;
    UI.faction = 'eagle';
    UI.enemyPick = 'sakura';
    document.querySelector('[data-faction="eagle"]').click();
    document.getElementById('btnStart').click();
    if (!UI.game) throw new Error('game did not start');
    return true;
  })()`);
  await sleep(900);

  const snapshot = await evaluate(`(() => {
    const g = UI.game, D = window.CardData;
    const add = (owner, row, idx, type) => {
      const side = owner === 'player' ? g.S('player').faction : g.S('enemy').faction;
      const c = D.buildCard(side, type);
      const u = g.makeUnit(owner, c);
      u.ready = false; u.acted = false; u.moved = false;
      g.placeUnit(u, owner, row, idx);
      return u;
    };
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
    add('enemy', 'front', 1, 'ltank');
    add('enemy', 'front', 3, 'rifle');
    add('enemy', 'front', 4, 'elite');
    add('enemy', 'reserve', 2, 'mtank');
    add('enemy', 'reserve', 5, 'hmg');
    add('enemy', 'hq', 2, 'fighter');
    g.state.traps.player = [
      Object.assign({ kind: 'mine_at' }, D.TRAPS.mine_at),
      Object.assign({ kind: 'wire' }, D.TRAPS.wire)
    ];
    g.state.turn = 9; g.state.turnOf.player = 9; g.state.turnOf.enemy = 9;
    g.state.active = 'player';
    g.S('player').hp = 27; g.S('enemy').hp = 21;
    g.S('player').p = 7; g.S('player').f = 12;
    g.log('player', '第 9 回合：黑鹰装甲集群完成整备，前线等待突破指令。', 'sys');
    g.log(null, '樱花军团在 COL C 方向集结。', 'warn');
    g.log('player', '工程兵已在前线布设整线陷阱。', 'trap');
    UI.render();
    const playable = g.S('player').hand.find(c => c.typeId !== 'rifle' && c.cost <= g.S('player').f);
    if (playable) UI.setSel({ kind: 'hand', uid: playable.uid });
    document.querySelectorAll('.toast,#toast').forEach(e => e.classList.add('hidden'));
    return JSON.stringify({ hand: g.S('player').hand.length, units: g.unitsOf('player').length + g.unitsOf('enemy').length });
  })()`);
  console.log('snapshot', snapshot);
  await shot('gameplay.png');
  await evaluate(`(() => { UI.setSel(null); UI.render(); document.querySelectorAll('.toast,#toast').forEach(e => e.classList.add('hidden')); return true; })()`);
  await shot('board.png');

  await evaluate(`document.getElementById('btnRules').click()`);
  await sleep(450);
  const tabs = await evaluate(`JSON.stringify([...document.querySelectorAll('.rules-tabs button')].map(b => ({ id: b.dataset.tab, title: b.textContent })))`);
  const rules = [];
  for (const tab of JSON.parse(tabs)) {
    await evaluate(`(() => { const b = document.querySelector('.rules-tabs [data-tab="${tab.id}"]'); if (b) b.click(); return true; })()`);
    await sleep(250);
    const text = await evaluate(`document.getElementById('rulesBody').innerText`);
    rules.push({ id: tab.id, title: tab.title, text });
    await shot('rules-' + tab.id + '.png');
  }
  await evaluate(`document.getElementById('modalClose').click()`);

  const meta = await evaluate(`(() => {
    const D = window.CardData;
    const factions = D.FACTION_ORDER.map(id => {
      const f = D.FACTIONS[id];
      const r = D.buildCard(id, 'rifle');
      const projs = D.getResearchProjects(id);
      return {
        id, name: f.name, code: f.code, country: f.country, bloc: f.bloc,
        desc: f.desc, style: f.style, passive: f.passive,
        rifle: { name: r.name, cost: r.cost, atk: r.atk, def: r.def, fuel: r.fuel, tags: r.tags },
        research: projs.map(c => ({ name: c.name, pCost: c.pCost, cost: c.cost, atk: c.atk, def: c.def, fuel: c.fuel, tags: c.tags })),
        tactics: (D.TACTICS[id] || []).map(t => ({ name: t.name, desc: t.desc })),
        generals: (D.GENERALS[id] || []).map(t => ({ name: t.name, title: t.title, desc: t.desc }))
      };
    });
    const campaigns = (UI.CAMPAIGNS || []).map(c => ({
      id: c.id, title: c.title, era: c.era, subtitle: c.subtitle,
      playerFaction: c.playerFaction, enemyFaction: c.enemyFaction,
      desc: c.desc, brief: c.brief, maxTurns: c.maxTurns,
      objectives: (c.objectives || []).map(o => o.label),
      bonus: (c.bonus || []).map(o => o.label)
    }));
    const keywords = Object.keys(D.KEYWORDS).map(k => ({ key: k, group: Object.keys(D.KEYWORD_GROUPS).find(g => D.KEYWORD_GROUPS[g].includes(k)), name: D.KEYWORDS[k].n, desc: D.KEYWORDS[k].d }));
    const traps = Object.keys(D.TRAPS).map(k => ({ key: k, name: D.TRAPS[k].name, desc: D.TRAPS[k].desc }));
    return JSON.stringify({ version: 'beta1.0', factions, campaigns, keywords, traps });
  })()`);
  fs.writeFileSync(path.join(BUILD, 'rulebook.json'), JSON.stringify({ meta: JSON.parse(meta), rules }, null, 2), 'utf8');

  await setViewport(390, 844, true);
  await evaluate(`location.reload()`);
  await sleep(2600);
  await shot('mobile-menu.png');
  await evaluate(`document.getElementById('btnCampaigns').click()`);
  await sleep(600);
  await shot('mobile-campaign.png');
  await evaluate(`document.getElementById('btnCampaignBack').click()`);
  await sleep(300);
  await evaluate(`(() => {
    UI.autoMode = true; UI.faction = 'eagle'; UI.enemyPick = 'sakura';
    document.querySelector('[data-faction="eagle"]').click();
    document.getElementById('btnStart').click();
    return true;
  })()`);
  await sleep(900);
  await shot('mobile-game.png');

  console.log('js-error:', await evaluate(`document.documentElement.getAttribute('data-js-error')`));
  ws.close();
  proc.kill();
  process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
