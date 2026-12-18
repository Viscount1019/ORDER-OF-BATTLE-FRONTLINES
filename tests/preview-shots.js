/* 生成 README 界面预览图（桌面菜单 / 开局 / 对局 / 宽屏对局 / 规则手册）
 * 用法: node tests/preview-shots.js
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const PORT = 9561;
const base = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const prof = path.join(os.tmpdir(), 'dsh-preview-' + Date.now());
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad',
    '--disable-crash-reporter', '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1',
    '--window-size=1440,900', '--user-data-dir=' + prof, '--remote-debugging-port=' + PORT,
    '--allow-file-access-from-files', base], { stdio: 'ignore' });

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
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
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
  const load = async (w, h, query) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await ev(`location.href = ${JSON.stringify(base + query)}`);
    await sleep(2200);
  };
  const pickOpening = async () => {
    await ev(`(() => { const m = document.getElementById('modalRoot'); if (m.classList.contains('hidden')) return 'none';
      const g = m.querySelector('[data-general]'); if (g) g.click(); return 'picked'; })()`);
    await sleep(350);
    await ev(`(() => { const m = document.getElementById('modalRoot'); if (m.classList.contains('hidden')) return 'none';
      const t = m.querySelector('[data-tactic]'); if (t) t.click(); return 'picked'; })()`);
    await sleep(700);
  };

  await send('Runtime.enable');
  await send('Page.enable');

  // 开始界面（意大利背景 + 闪烁提示）
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 900, deviceScaleFactor: 1, mobile: false,
    screenWidth: 1920, screenHeight: 1080
  });
  await ev('location.reload()');
  await sleep(2000);
  await shot('splash.png');

  // 主菜单
  await ev('UI.dismissSplash()');
  await sleep(500);
  await shot('menu.png');

  // 开局（满手牌、双方刚部署）
  await load(1440, 900, '?auto=eagle&sim=0&first=player');
  await pickOpening();
  await shot('opening.png');

  // 对局中局（AI 自动推进若干动作）
  await load(1440, 900, '?auto=eagle&sim=4&first=player');
  await pickOpening();
  await ev(`(() => { const m = document.getElementById('modalRoot'); if (!m.classList.contains('hidden')) document.getElementById('modalClose').click(); return true; })()`);
  await sleep(300);
  await shot('game.png');

  // 规则手册
  await ev(`document.getElementById('btnRules').click()`);
  await sleep(500);
  await shot('rules.png');
  await ev(`document.getElementById('modalClose').click()`);

  // 宽屏 1920×1080
  await load(1920, 1080, '?auto=eagle&sim=4&first=player');
  await pickOpening();
  await ev(`(() => { const m = document.getElementById('modalRoot'); if (!m.classList.contains('hidden')) document.getElementById('modalClose').click(); return true; })()`);
  await sleep(300);
  await shot('game-wide.png');

  console.log('errors:', errors.length ? errors.slice(0, 3) : '无');
  ws.close(); proc.kill(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
