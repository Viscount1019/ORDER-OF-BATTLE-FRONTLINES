/* 用 Chrome DevTools Protocol 驱动界面，验证点击流程、弹窗与运行时错误 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html?auto=eagle&sim=0&first=player';
const SHOT = path.join(ROOT, 'screenshots', 'ui-test.png');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const prof = path.join(require('os').tmpdir(), 'dsh-steel-cdp-' + Date.now());
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad', '--disable-crash-reporter',
    '--user-data-dir=' + prof, '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=1440,900', '--remote-debugging-port=' + PORT,
    '--allow-file-access-from-files', URL
  ], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (target) break;
    } catch (e) { }
    await sleep(250);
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
  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) {
      exceptions.push(r.result.exceptionDetails.text + ' ' + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || ''));
    }
    return r.result && r.result.result ? r.result.result.value : undefined;
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await sleep(1500);

  // 注入测试步进器
  await evaluate(`window.__step = function () {
    const g = UI.game;
    if (!g) return 'nogame';
    if (g.state.over) return 'over';
    if (UI.aiBusy) return 'busy';
    if (g.state.active !== 'player') return 'noturn';
    if (g.state.pending) {
      const m = document.getElementById('modalRoot');
      if (!m.classList.contains('hidden')) {
        const pick = m.querySelector('.option-btn:not(.disabled):not([disabled]), .pick, [data-skip]');
        if (pick) { pick.click(); return 'pending'; }
      }
      const target = document.querySelector('.card.pending-target');
      if (target) { target.click(); return 'pending-target'; }
      return 'pending-stuck';
    }
    const cards = [...document.querySelectorAll('#hand .card')].filter(c => !c.classList.contains('cant-play'));
    if (cards.length) {
      cards[0].click();
      const slot = document.querySelector('#playerBoard .slot.deployable');
      if (slot) { slot.click(); return 'deploy'; }
      cards[0].click();
    }
    const units = [...document.querySelectorAll('#playerBoard .card:not(.exhausted)')];
    for (const u of units) {
      u.click();
      const t = document.querySelector('#enemyBoard .slot.attackable .card') ||
                document.querySelector('#enemyBoard .hq-card.attackable') ||
                document.querySelector('#playerBoard .slot.moveable');
      if (t) { t.click(); return 'unit-act'; }
      u.click();
    }
    return 'end';
  };`);

  const log = [];
  for (let i = 0; i < 60; i++) {
    const r = await evaluate('window.__step()');
    log.push(r);
    if (r === 'busy') { await sleep(300); continue; }
    if (r === 'end') {
      await evaluate(`document.getElementById('btnEndTurn').click()`);
      // 等待 AI 回合结束
      for (let k = 0; k < 100; k++) {
        await sleep(150);
        const st = await evaluate(`UI.game && (UI.game.state.over || (UI.game.state.active === 'player' && !UI.aiBusy)) ? 1 : 0`);
        if (st === 1) break;
      }
      continue;
    }
    if (r === 'over') break;
    if (r === 'pending-stuck') { await sleep(200); continue; }
    await sleep(120);
  }

  const summary = await evaluate(`JSON.stringify({
    active: UI.game.state.active,
    over: UI.game.state.over,
    turn: UI.game.state.turnOf,
    hp: [UI.game.state.sides.player.hp, UI.game.state.sides.enemy.hp],
    hand: UI.game.state.sides.player.hand.length,
    units: UI.game.unitsOf('player').length + '/' + UI.game.unitsOf('enemy').length,
    pending: UI.game.state.pending && UI.game.state.pending.kind,
    modalOpen: !document.getElementById('modalRoot').classList.contains('hidden')
  })`);
  console.log('动作序列:', log.join(' > '));
  console.log('状态:', summary);

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(SHOT, Buffer.from(shot.result.data, 'base64'));
  console.log('截图:', SHOT);
  console.log('AI错误:', await evaluate('UI.lastAIError || "无"'));
  console.log('异常:', exceptions.length ? exceptions : '无');
  console.log('console.error:', consoleErrors.length ? consoleErrors.slice(0, 5) : '无');

  ws.close();
  proc.kill();
  process.exit(exceptions.length ? 2 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
