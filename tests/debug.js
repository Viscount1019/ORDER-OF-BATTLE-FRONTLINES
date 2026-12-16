/* 调试：打印一局对战的关键动作 */
require('../js/data.js');
require('../js/engine.js');
require('../js/ai.js');
const Engine = globalThis.Engine, AI = globalThis.AI;

const f1 = process.argv[2] || 'sakura';
const f2 = process.argv[3] || 'eagle';
const seed = +(process.argv[4] || 1652);

const g = new Engine.Game({ playerFaction: f1, enemyFaction: f2, seed, playerName: f1, enemyName: f2 });
let steps = 0, lastSig = '', repeat = 0;
function apply(side, act) {
  switch (act.type) {
    case 'deploy': return g.deploy(side, act.cardUid, act.target);
    case 'move': return g.move(side, act.unitUid, act.target);
    case 'swap': return g.swap(side, act.unitUid, act.targetUid);
    case 'attack': return g.attack(side, act.unitUid, act.target);
    case 'ability': return g.useAbility(side, act.unitUid);
    case 'choose': return g.choose(side, act.optionId, act.targetUid);
    case 'research': return g.research(side, act.typeId);
    case 'tactic': return g.activateTactic(side);
  }
}
function sig(a) {
  if (!a) return 'null';
  if (a.type === 'deploy') return 'd:' + a.cardUid;
  if (a.type === 'move') return 'm:' + a.unitUid + ':' + a.target.owner + a.target.row + a.target.idx;
  if (a.type === 'attack') return 'a:' + a.unitUid + ':' + JSON.stringify(a.target);
  if (a.type === 'ability') return 'u:' + a.unitUid;
  if (a.type === 'choose') return 'c:' + a.optionId;
  return a.type;
}
while (!g.state.over && steps < 600) {
  steps++;
  const side = g.state.active;
  const act = AI.next(g, side, 'normal');
  if (!act) { console.log('AI null'); break; }
  const s = side + '@' + g.state.turn + '|' + sig(act);
  if (s === lastSig) repeat++; else { repeat = 0; lastSig = s; }
  if (repeat > 3) { console.log('REPEAT', s, side); break; }
  if (act.type === 'end') { g.endTurn(side); continue; }
  const before = g.state.log.length;
  try { apply(side, act); } catch (e) { console.log('ERR', s, e.message); break; }
  const newLogs = g.state.log.slice(before).filter(l => l.cls !== 'sys');
  if (process.argv[5] === '-v') {
    console.log('[' + g.state.turn + '][' + side + '] ' + s + '  F=' + g.state.sides[side].f + ' HP=' + g.state.sides.player.hp + '/' + g.state.sides.enemy.hp);
    newLogs.forEach(l => console.log('    ' + l.text));
  }
}
console.log('结果:', g.state.winner, '回合', g.state.turn, 'HP', g.state.sides.player.hp, g.state.sides.enemy.hp);
function dump(side) {
  const S = g.state.sides[side];
  console.log('--- ' + side + ' HP ' + S.hp + ' F ' + S.f + ' 手牌 ' + S.hand.length + ' 牌库 ' + S.deck.length + ' ---');
  ['front', 'reserve', 'hq', 'navy'].forEach(row => {
    const arr = g.state.boards[side][row].filter(Boolean).map(u => (u.side === side ? '' : '[敌]') + u.name + '(' + u.atk + '/' + u.def + ')');
    console.log('  ' + row + ': ' + (arr.join(' ') || '-'));
  });
}
dump('player'); dump('enemy');
console.log('部署数:', g.state.log.filter(l => l.cls === 'deploy').length);
console.log('玩家手牌:', g.state.sides.player.hand.map(c => c.name).join(','));
console.log('玩家牌库:', g.state.sides.player.deck.length, '弃牌', g.state.sides.player.discard.length);
console.log('最后20条:');
g.state.log.slice(-20).forEach(l => console.log('  ' + l.text));
