/* Node 自动对战测试：验证引擎稳定性与基础平衡 */
require('../js/data.js');
require('../js/engine.js');
require('../js/ai.js');

const Engine = globalThis.Engine;
const AI = globalThis.AI;
const D = globalThis.CardData;

const factions = D.FACTION_ORDER;

function applyAction(g, side, act) {
  switch (act.type) {
    case 'deploy': return g.deploy(side, act.cardUid, act.target);
    case 'move': return g.move(side, act.unitUid, act.target);
    case 'swap': return g.swap(side, act.unitUid, act.targetUid);
    case 'attack': return g.attack(side, act.unitUid, act.target);
    case 'ability': return g.useAbility(side, act.unitUid, act.abilityId);
    case 'choose': return g.choose(side, act.optionId, act.targetUid);
    case 'research': return g.research(side, act.typeId);
    case 'tactic': return g.activateTactic(side);
    default: throw new Error('未知动作 ' + act.type);
  }
}

function sig(a) {
  if (!a) return 'null';
  if (a.type === 'deploy') return 'd:' + a.cardUid + ':' + a.target.row + a.target.idx;
  if (a.type === 'move') return 'm:' + a.unitUid + ':' + a.target.row + a.target.idx;
  if (a.type === 'swap') return 'w:' + a.unitUid + ':' + a.targetUid;
  if (a.type === 'attack') return 'a:' + a.unitUid + ':' + JSON.stringify(a.target);
  if (a.type === 'ability') return 'u:' + a.unitUid;
  if (a.type === 'choose') return 'c:' + a.optionId + ':' + (a.targetUid || '');
  if (a.type === 'research') return 'r:' + a.typeId;
  return a.type;
}

function playGame(f1, f2, seed, diff) {
  const g = new Engine.Game({ playerFaction: f1, enemyFaction: f2, seed, playerName: f1, enemyName: f2 });
  // 与实际对局一致：双方按难度自动选择将领
  ['player', 'enemy'].forEach(side => {
    const gid = AI.chooseGeneral(g, side, diff);
    if (gid) g.setGeneral(side, gid, true);
  });
  let steps = 0;
  let lastSig = '';
  let repeat = 0;
  const stats = { actions: 0, attacks: 0, deploys: 0, errors: [] };
  while (!g.state.over && steps < 4000) {
    steps++;
    // 【护航】等待处理时由防守方做出选择，可能不是当前行动方
    const side = g.state.pending ? g.state.pending.side : g.state.active;
    let act;
    try {
      act = AI.next(g, side, diff);
    } catch (e) {
      stats.errors.push('AI.next: ' + e.stack);
      break;
    }
    if (!act) { stats.errors.push('AI 返回 null（' + side + '）'); break; }
    // 签名需含阵营与回合，否则敌我连续"结束回合"会被误判为重复动作
    const s = side + '@' + g.state.turn + '|' + sig(act);
    if (s === lastSig) { repeat++; } else { repeat = 0; lastSig = s; }
    if (repeat > 3) { stats.errors.push('重复动作: ' + s + ' / turn=' + g.state.turn + ' side=' + side); break; }
    if (act.type === 'end') {
      if (!g.canEndTurn(side)) { stats.errors.push('无法结束回合 pending=' + JSON.stringify(g.state.pending && g.state.pending.kind)); break; }
      g.endTurn(side);
      continue;
    }
    try {
      applyAction(g, side, act);
      stats.actions++;
      if (act.type === 'attack') stats.attacks++;
      if (act.type === 'deploy') stats.deploys++;
    } catch (e) {
      stats.errors.push('执行失败 ' + s + ' :: ' + e.message + '\n' + act.type);
      break;
    }
  }
  return { winner: g.state.winner, turns: g.state.turn, steps, hp: [g.state.sides.player.hp, g.state.sides.enemy.hp], stats };
}

function main() {
  const diff = process.argv[2] || 'normal';
  // 10 阵营两两对阵共 90 组，每组 10 局 = 900 场；可用第二个参数覆盖每组局数
  const gamesPer = +(process.argv[3] || 10);
  let total = 0, wins = { player: 0, enemy: 0, draw: 0, none: 0 };
  let turns = 0, errors = 0;
  let attacks = 0, deploys = 0, hpSum = 0;
  const byFaction = {};
  const matrix = {};
  factions.forEach(f => { byFaction[f] = { games: 0, wins: 0 }; matrix[f] = {}; factions.forEach(g => { if (g !== f) matrix[f][g] = { w: 0, n: 0 }; }); });
  const t0 = Date.now();
  let firstErr = null;

  for (let i = 0; i < factions.length; i++) {
    for (let j = 0; j < factions.length; j++) {
      if (i === j) continue;
      for (let k = 0; k < gamesPer; k++) {
        const r = playGame(factions[i], factions[j], 1000 + k * 37 + i * 101 + j * 13, diff);
        total++;
        turns += r.turns;
        attacks += r.stats.attacks;
        deploys += r.stats.deploys;
        hpSum += Math.max(0, r.hp[0]) + Math.max(0, r.hp[1]);
        if (r.winner === 'draw') wins.draw++;
        else if (r.winner === 'player' || r.winner === 'enemy') wins[r.winner]++;
        else wins.none++;
        byFaction[factions[i]].games++;
        if (r.winner === 'player') byFaction[factions[i]].wins++;
        byFaction[factions[j]].games++;
        if (r.winner === 'enemy') byFaction[factions[j]].wins++;
        matrix[factions[i]][factions[j]].n++;
        if (r.winner === 'player') matrix[factions[i]][factions[j]].w++;
        if (r.winner === 'enemy') matrix[factions[j]][factions[i]].w++;
        matrix[factions[j]][factions[i]].n++;
        if (r.stats.errors.length) {
          errors++;
          if (!firstErr) firstErr = { a: factions[i], b: factions[j], seed: 1000 + k * 37 + i * 101 + j * 13, e: r.stats.errors[0] };
        }
      }
    }
  }
  console.log('对局数:', total, total === 900 ? '（正式版标准 900 场）' : '', ' 用时:', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  console.log('平均回合:', (turns / total).toFixed(1), '（约', (turns / total / 2).toFixed(1), '轮）',
    ' 平均部署:', (deploys / total).toFixed(1), ' 平均攻击:', (attacks / total).toFixed(1),
    ' 残血合计:', (hpSum / total).toFixed(1));
  console.log('胜负:', JSON.stringify(wins));
  console.log('阵营胜率:');
  Object.keys(byFaction).forEach(f => {
    const b = byFaction[f];
    console.log('  ' + D.FACTIONS[f].name + '  ' + (b.games ? (b.wins / b.games * 100).toFixed(1) + '%' : '-') + '  (' + b.wins + '/' + b.games + ')');
  });
  console.log('对阵胜率矩阵（行=先手阵营，列=对手）:');
  const names = factions.map(f => D.FACTIONS[f].name);
  console.log('            ' + names.map(n => n.padEnd(6)).join(''));
  factions.forEach(f => {
    const row = factions.map(g => {
      if (g === f) return '  -   ';
      const m = matrix[f][g];
      return ((m.n ? (m.w / m.n * 100).toFixed(0) : '-') + '%').padEnd(6);
    });
    console.log('  ' + D.FACTIONS[f].name.padEnd(4) + '  ' + row.join(''));
  });
  console.log('错误对局:', errors);
  if (firstErr) console.log('首个错误:', JSON.stringify(firstErr, null, 2));
}

main();
