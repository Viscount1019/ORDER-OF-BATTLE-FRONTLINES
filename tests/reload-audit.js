/* 装弹审计：验证任何装甲/炮兵/空军都不会在连续两个己方回合都攻击 */
require('../js/data.js');
require('../js/engine.js');
require('../js/ai.js');
const Engine = globalThis.Engine;
const AI = globalThis.AI;

let violations = 0, armorAttacks = 0, games = 0;

for (let gi = 0; gi < 60; gi++) {
  const g = new Engine.Game({ playerFaction: 'eagle', enemyFaction: 'bear', seed: 5000 + gi });
  const orig = g.attack.bind(g);
  const lastTurn = {}; // uid -> {turn, side}
  g.attack = (side, uid, target) => {
    const u = g.findUnit(side, uid);
    if (u && (u.cat === 'armor' || u.cat === 'artillery' || u.cat === 'air')) {
      armorAttacks++;
      const key = u.uid;
      const turn = g.state.turnOf[side];
      if (lastTurn[key] && lastTurn[key].turn === turn - 1 && lastTurn[key].side === side) {
        violations++;
        console.log('违规：', u.name, '第', turn - 1, '与', turn, '回合连续攻击');
      }
      lastTurn[key] = { turn, side };
    }
    return orig(side, uid, target);
  };
  let guard = 0;
  while (!g.state.over && guard++ < 3000) {
    // 护航等待处理选择可能由防守方做出，此时行动方不一定是选择方
    const side = g.state.pending ? g.state.pending.side : g.state.active;
    const act = AI.next(g, side, 'normal');
    if (!act) break;
    if (act.type === 'end') { if (g.canEndTurn(side)) g.endTurn(side); continue; }
    try {
      if (act.type === 'deploy') g.deploy(side, act.cardUid, act.target);
      else if (act.type === 'move') g.move(side, act.unitUid, act.target);
      else if (act.type === 'swap') g.swap(side, act.unitUid, act.targetUid);
      else if (act.type === 'attack') g.attack(side, act.unitUid, act.target);
      else if (act.type === 'ability') g.useAbility(side, act.unitUid, act.abilityId);
      else if (act.type === 'choose') g.choose(side, act.optionId, act.targetUid);
      else if (act.type === 'research') g.research(side, act.typeId);
      else if (act.type === 'tactic') g.activateTactic(side);
    } catch (e) { console.log('动作失败', e.message); break; }
  }
  games++;
}
console.log('对局:', games, ' 装甲/炮兵/空军攻击次数:', armorAttacks, ' 连续攻击违规:', violations);
process.exit(violations ? 1 : 0);
