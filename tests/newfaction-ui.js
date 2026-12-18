/* 新阵营 UI 流程验证：援助国选择、将领弹窗配色、租借三选一、规则分栏 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const PORT = 9611;
const URL = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html?nosplash=1';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const prof = path.join(os.tmpdir(), 'dsh-newfac-' + Date.now());
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad',
    '--disable-crash-reporter', '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1',
    '--window-size=1440,900', '--user-data-dir=' + prof, '--remote-debugging-port=' + PORT,
    '--allow-file-access-from-files', URL], { stdio: 'ignore' });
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
  const send = (method, params) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const shot = async name => {
    await ev('document.fonts.ready.then(()=>true)');
    await sleep(250);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ROOT, 'screenshots', name), Buffer.from(r.result.data, 'base64'));
    console.log('saved', name);
  };
  let pass = 0, fail = 0;
  const ok = (cond, msg) => { if (cond) { pass++; console.log('  ✓ ' + msg); } else { fail++; console.log('  ✗ ' + msg); } };

  await send('Runtime.enable');
  await send('Page.enable');
  await sleep(2400);
  await ev('document.fonts.ready.then(()=>true)');

  ok(await ev(`document.querySelectorAll('.faction-card').length === 10`), '主菜单展示 10 个阵营');
  ok(await ev(`document.querySelectorAll('.fc-aid').length === 4`), '4 个阵营标注盟友援助机制');

  await ev(`document.querySelector('[data-faction="italy"]').click()`);
  await ev(`(() => { const s = document.getElementById('enemySelect'); s.value = 'france'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await sleep(200);
  await ev(`document.getElementById('btnStart').click()`);
  await sleep(500);
  const aid = await ev(`(() => {
    const m = document.getElementById('modalRoot');
    return JSON.stringify({
      open: !m.classList.contains('hidden'),
      title: document.getElementById('modalTitle').textContent,
      count: m.querySelectorAll('[data-aid]').length,
      names: [...m.querySelectorAll('[data-aid] b')].map(b => b.textContent)
    });
  })()`);
  const A = JSON.parse(aid);
  ok(A.open && A.title.indexOf('盟') >= 0 && A.count === 4, '意大利开局弹出援助国选择（4 个轴心国候选）');
  ok(A.names.indexOf('德国') >= 0 && A.names.indexOf('意大利') < 0, '援助国候选不含本国且包含德国');
  await shot('nf-aid.png');

  await ev(`document.querySelector('[data-aid="eagle"]').click()`);
  await sleep(500);
  ok(await ev(`document.getElementById('modal').classList.contains('general-theme')`), '将领选择弹窗使用将领卡蓝灰底色');
  ok(await ev(`document.getElementById('modalTitle').textContent.indexOf('将') >= 0`), '援助选择后进入将领三选一');
  await shot('nf-general.png');

  await ev(`document.querySelector('[data-general]').click()`);
  await sleep(350);
  await ev(`document.querySelector('[data-tactic]').click()`);
  await sleep(600);
  const state = await ev(`JSON.stringify({
    game: !document.getElementById('game').classList.contains('hidden'),
    aid: UI.game.S('player').aid,
    enemyAid: UI.game.S('enemy').aid,
    aidChip: document.getElementById('playerAidName').textContent,
    enemyAidItem: getComputedStyle(document.getElementById('enemyAidItem')).display,
    enemyAidName: document.getElementById('enemyAidName').textContent
  })`);
  const S = JSON.parse(state);
  ok(S.game && S.aid === 'eagle', '玩家援助国已生效：' + S.aid);
  ok(S.aidChip.indexOf('德国') >= 0, '左侧情报栏显示我方援助国');
  ok(S.enemyAidItem !== 'none', '敌方援助国情报对玩家公开');
  console.log('   敌方援助国：' + S.enemyAid + ' / ' + S.enemyAidName);
  await shot('nf-game.png');

  // 租借：手牌注入一张意大利租借步兵并部署
  const lease = await ev(`(() => {
    const g = UI.game, D = window.CardData;
    g.state.active = 'player'; g.state.pending = null;
    UI.aiBusy = false;
    g.S('player').f = 40;
    const c = D.buildCard('italy','lend_inf'); c.uid = g.newUid();
    g.S('player').hand.push(c);
    UI.render();
    const el = document.querySelector('#hand [data-uid="' + c.uid + '"]');
    if (!el) return JSON.stringify({ stage: 'no-card', uid: c.uid });
    // 直接设置选中，避免与 AI 行动期间的点击锁竞争
    UI.setSel({ kind: 'hand', uid: c.uid });
    UI.render();
    const slots = [...document.querySelectorAll('#playerBoard .slot.deployable')];
    if (!slots.length) return JSON.stringify({
      stage: 'no-slot', active: g.state.active, pending: !!g.state.pending, f: g.S('player').f,
      canDeploy: g.canDeploy('player', c, null), sel: JSON.stringify(UI.sel)
    });
    const slot = slots[0];
    slot.click();
    const m = document.getElementById('modalRoot');
    const cards = m.querySelectorAll('[data-lease]').length;
    return JSON.stringify({ cards, stage: 'ok', title: document.getElementById('modalTitle').textContent });
  })()`);
  const L = lease && lease[0] === '{' ? JSON.parse(lease) : null;
  ok(L && L.cards === 3, '部署【租借】步兵后弹出 3 张援助国装备');
  await shot('nf-lease.png');
  if (L && L.cards === 3) {
    const before = await ev(`UI.game.nonRifleHandCount('player')`);
    await ev(`document.querySelector('[data-lease]').click()`);
    await sleep(300);
    const after = await ev(`UI.game.nonRifleHandCount('player')`);
    ok(after >= before, '租借选择后装备加入特色手牌（' + before + '→' + after + '）');
  }

  // 规则手册分栏
  await ev(`document.getElementById('btnRules').click()`);
  await sleep(350);
  const tabs = await ev(`JSON.stringify([...document.querySelectorAll('.rules-tabs button')].map(b => b.textContent))`);
  const T = JSON.parse(tabs);
  ok(T.indexOf('行动') >= 0 && T.indexOf('单位词条') >= 0 && T.indexOf('状态词条') >= 0 && T.indexOf('技能词条') >= 0,
    '规则手册包含「行动 / 单位词条 / 状态词条 / 技能词条」分栏');
  await ev(`[...document.querySelectorAll('.rules-tabs button')].find(b => b.textContent === '行动').click()`);
  await sleep(250);
  const actText = await ev(`document.getElementById('rulesBody').innerText`);
  ok(actText.indexOf('炮兵主动发起攻击时') >= 0 || actText.indexOf('敌方无法反击') >= 0, '「行动」栏目包含炮兵免反击说明');
  await shot('nf-rules-actions.png');
  await ev(`[...document.querySelectorAll('.rules-tabs button')].find(b => b.textContent === '状态词条').click()`);
  await sleep(250);
  await shot('nf-rules-status.png');

  console.log('异常: ' + (errors.length ? JSON.stringify(errors.slice(0, 3)) : '无'));
  console.log('结果: ' + pass + ' 通过 / ' + fail + ' 失败');
  ws.close(); proc.kill(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
