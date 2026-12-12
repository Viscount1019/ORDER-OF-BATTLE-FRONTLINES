/* 输出关键布局元素的位置，用于校准棋盘居中 */
const { spawn } = require('child_process');
const path = require('path');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + ROOT.replace(/\\/g, '/').replace(/ /g, '%20') + '/index.html?auto=eagle&sim=6';
const PORT = 9444;

(async () => {
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad',
    '--disable-crash-reporter', '--user-data-dir=' + path.join(process.env.TEMP, 'dsh-measure'),
    '--window-size=1920,1080', '--remote-debugging-port=' + PORT, URL], { stdio: 'ignore' });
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
  console.log(await ev(`(() => {
    const r = el => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    return JSON.stringify({
      vw: innerWidth, vh: innerHeight,
      area: r(document.getElementById('boardArea')),
      stage: r(document.getElementById('stage')),
      playerBoard: r(document.querySelector('.player-board')),
      hqRow: r(document.querySelector('.player-board .hq-line .hq-slots')),
      log: r(document.getElementById('logPanel')),
      scale: getComputedStyle(document.getElementById('stage')).getPropertyValue('--s'),
      logOpen: document.getElementById('boardArea').className
    }, null, 1);
  })()`));
  ws.close(); proc.kill(); process.exit(0);
})();
