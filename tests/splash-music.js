/* 开场音乐选择与主菜单延续测试（需要 Chrome）
 * 用法: node tests/splash-music.js
 */
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const PORT = 9620;
const URL = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

(async () => {
  const prof = path.join(os.tmpdir(), 'dsh-splash-' + Date.now());
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad', '--disable-crash-reporter',
    '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1',
    '--window-size=1440,900', '--user-data-dir=' + prof, '--remote-debugging-port=' + PORT,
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

  try {
    await send('Runtime.enable');
    await sleep(1400);

    const initial = await evaluate(`(() => ({
      options: document.querySelectorAll('#splashMusicSelect option').length,
      faction: UI.SPLASH_BGM.faction,
      active: UI.splashActive,
      selected: document.getElementById('splashMusicSelect').value
    }))()`);
    ok(initial.options === 10, '开场播放器提供十国军乐选项');
    ok(initial.active === true && initial.faction === 'italy' && initial.selected === 'italy',
      '开场页默认选中并播放意大利军乐');

    const changed = await evaluate(`(() => {
      const s = document.getElementById('splashMusicSelect');
      s.value = 'eagle';
      s.dispatchEvent(new Event('change', { bubbles: true }));
      return {
        faction: UI.SPLASH_BGM.faction,
        menuFaction: UI.BGM.menuFaction,
        menuSelected: document.getElementById('menuBgmSelect').value,
        name: document.getElementById('splashMusicName').textContent
      };
    })()`);
    ok(changed.faction === 'eagle' && changed.menuFaction === 'eagle' && changed.menuSelected === 'eagle',
      '选择德国军乐后同步开场播放器与主菜单曲目');
    ok(changed.name === 'GERMANY', '开场播放器曲目标签随选择更新');

    await evaluate('UI.dismissSplash(); true');
    await sleep(600);
    const after = await evaluate(`(() => ({
      active: UI.splashActive,
      splashAudio: !!UI.SPLASH_BGM.audio,
      bgmFaction: UI.BGM.faction,
      menuFaction: UI.BGM.menuFaction,
      mode: UI.BGM.mode,
      src: UI.BGM.audio ? UI.BGM.audio.src : '',
      hidden: document.getElementById('splash').classList.contains('hidden')
    }))()`);
    ok(after.active === false && after.hidden === true, '点击任意键后进入主菜单');
    ok(after.splashAudio === false && after.bgmFaction === 'eagle' && after.menuFaction === 'eagle' &&
      after.mode === 'menu' && /eagle\.mp3$/i.test(after.src),
      '所选德国军乐由主菜单 BGM 接管并继续播放');
    ok(exceptions.length === 0, '运行期间无 JavaScript 异常' + (exceptions.length ? '：' + exceptions[0] : ''));
  } finally {
    try { ws.close(); } catch (e) { }
    proc.kill();
  }

  console.log('\n最终结果: ' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
