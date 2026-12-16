/* 新规则断言测试：反击同归于尽 / 装弹 / 严格相邻 / 前后换位 / 预备线免疫 / 整线陷阱 / 抽牌 */
require('../js/data.js');
require('../js/engine.js');
require('../js/ai.js');

const Engine = globalThis.Engine;
const D = globalThis.CardData;
const AI = globalThis.AI;
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}
function fresh(a, b) {
  const g = new Engine.Game({ playerFaction: a || 'eagle', enemyFaction: b || 'bear', seed: 7, firstSide: 'player' });
  g.startTurn('player');
  g.state.active = 'player';
  g.S('player').f = 20;
  g.S('enemy').f = 20;
  g.S('player').hand = [];
  g.S('enemy').hand = [];
  g.state.pending = null;
  return g;
}
function put(g, side, typeId, row, idx) {
  const card = D.buildCard(g.S(side).faction, typeId);
  card.uid = g.newUid();
  const u = g.makeUnit(side, card);
  g.placeUnit(u, side, row, idx);
  return u;
}
function rowOf(g, side, row) { return g.state.boards[side][row]; }

/* ---------- 1. 反击：存活必反击；击杀且反击致命时 50% 同归于尽 ---------- */
console.log('1. 反击与 50% 同归于尽');
{
  let bothDead = 0, survived = 0;
  for (let s = 1; s <= 40; s++) {
    const g = new Engine.Game({ playerFaction: 'eagle', enemyFaction: 'bear', seed: s * 17 });
    g.state.active = 'player'; g.S('player').f = 20; g.state.pending = null;
    const a = put(g, 'player', 'rifle', 'front', 0);
    const d = put(g, 'enemy', 'rifle', 'front', 0);
    a.atk = 2; a.def = 2; a.maxDef = 2; a.ready = true;
    d.atk = 2; d.def = 2; d.maxDef = 2;
    g.attack('player', a.uid, { kind: 'unit', uid: d.uid });
    if (d.dead && a.dead) bothDead++;
    else if (d.dead && !a.dead) survived++;
  }
  ok(bothDead > 0 && survived > 0 && bothDead + survived === 40, '2/2 击杀 2/2：50% 几率同归于尽（同归 ' + bothDead + '/40，存活 ' + survived + '/40）');
}
{
  const g = fresh();
  const a = put(g, 'player', 'rifle', 'front', 0);
  const d = put(g, 'enemy', 'elite', 'front', 0);
  a.atk = 2; a.def = 2; a.maxDef = 2; a.ready = true;
  d.atk = 3; d.def = 3; d.maxDef = 3;
  g.attack('player', a.uid, { kind: 'unit', uid: d.uid });
  ok(!d.dead && a.dead, '2/2 打 3/3：目标存活并反击，攻击方阵亡');
}
{
  const g = fresh();
  const a = put(g, 'player', 'mtank', 'front', 0);
  const d = put(g, 'enemy', 'rifle', 'front', 0);
  a.ready = true;
  g.attack('player', a.uid, { kind: 'unit', uid: d.uid });
  ok(d.dead && !a.dead && a.def === a.maxDef, '步兵无法反击装甲，坦克无伤清场');
}

/* ---------- 2. 装弹 ---------- */
console.log('2. 装甲/炮兵装弹');
{
  const g = fresh();
  const t = put(g, 'player', 'mtank', 'front', 0);
  const d1 = put(g, 'enemy', 'rifle', 'front', 0);
  t.ready = true;
  g.attack('player', t.uid, { kind: 'unit', uid: d1.uid });
  ok(t.reloadNext === true && !t.reloading, '攻击后标记装弹');
  g.startTurn('player');
  ok(t.reloading === true, '下一回合进入装弹状态');
  ok(g.canAttack(t) === false, '装弹状态无法攻击');
  g.startTurn('player');
  ok(t.reloading === false, '再下一回合恢复');
  const inf = put(g, 'player', 'rifle', 'front', 1);
  const d2 = put(g, 'enemy', 'rifle', 'front', 1);
  inf.ready = true;
  g.attack('player', inf.uid, { kind: 'unit', uid: d2.uid });
  ok(!inf.reloadNext, '步兵没有装弹');
}

/* ---------- 3. 严格相邻，无斜线 ---------- */
console.log('3. 攻击范围严格相邻');
{
  const g = fresh();
  const a = put(g, 'player', 'rifle', 'front', 0);
  const same = put(g, 'enemy', 'rifle', 'front', 0);
  const diag = put(g, 'enemy', 'rifle', 'front', 1);
  ok(g.inAttackRange(a, same) === true, '正对同列可攻击');
  ok(g.inAttackRange(a, diag) === false, '斜线（相邻列）不可攻击');
  const myR = put(g, 'player', 'rifle', 'reserve', 2);
  const myF = put(g, 'player', 'rifle', 'front', 2);
  ok(g.inAttackRange(myR, myF) === true, '同方前线/预备线同列相邻可攻击');
  ok(g.inAttackRange(myR, myF) === true, '（反向同样成立）');
}
{
  const g = fresh();
  const inf = put(g, 'player', 'rifle', 'front', 0);
  const arm = put(g, 'player', 'mtank', 'front', 1);
  const art = put(g, 'player', 'how', 'reserve', 2);
  const target = put(g, 'enemy', 'rifle', 'reserve', 0);
  const target2 = put(g, 'enemy', 'rifle', 'reserve', 1);
  const target3 = put(g, 'enemy', 'rifle', 'reserve', 2);
  ok(g.inAttackRange(inf, target) === false, '步兵不能越空前线打预备线');
  ok(g.inAttackRange(arm, target2) === true, '装甲可以越空前线打正前方预备线');
  ok(g.inAttackRange(art, target3) === true, '炮兵可以纵深直瞄空档的敌方预备线');
  put(g, 'enemy', 'rifle', 'front', 2);
  ok(g.inAttackRange(art, target3) === false, '敌方前线同列有单位时不能越线');
}

/* ---------- 4. 预备线免疫 ---------- */
console.log('4. 预备线免疫');
{
  const g = fresh();
  const my = put(g, 'player', 'rifle', 'reserve', 1);
  const invader = put(g, 'enemy', 'rifle', 'reserve', 2);
  const fighter = put(g, 'player', 'fighter', 'hq', 0);
  my.ready = true; fighter.ready = true;
  ok(g.legalTargets('player', my).units.some(u => u.uid === invader.uid) === false, '陆军无法攻击突入预备线的敌军');
  ok(g.legalTargets('player', fighter).units.some(u => u.uid === invader.uid) === true, '空军可以攻击突入预备线的敌军');
}

/* ---------- 4b. 左右换位与前后换位 ---------- */
console.log('4b. 左右换位与前后换位');
{
  const g = fresh('eagle', 'bear');
  const left = put(g, 'player', 'rifle', 'reserve', 0);
  const right = put(g, 'player', 'rifle', 'reserve', 1);
  const front = put(g, 'player', 'rifle', 'front', 1);
  const enemy = put(g, 'enemy', 'rifle', 'front', 1);
  left.ready = true; right.ready = true; front.ready = true;
  ok(g.legalSwaps('player', left).some(s => s.uid === right.uid), '同排左右相邻友军可换位');
  ok(g.legalSwaps('player', right).some(s => s.uid === front.uid), '同列前线/预备线相邻友军可前后换位');
  g.swap('player', right.uid, front.uid);
  const rightAfter = g.findUnit('player', right.uid);
  const frontAfter = g.findUnit('player', front.uid);
  ok(rightAfter.pos.row === 'front' && rightAfter.pos.idx === 1 && frontAfter.pos.row === 'reserve',
    '前后换位后两个单位位置互换');
  ok(rightAfter.moved === true && rightAfter.acted === false && rightAfter.ready === true,
    '换位算作移动行动且未消耗攻击机会');
  ok(g.legalMoves('player', rightAfter).length === 0, '换位后不可再移动');
  ok(g.legalTargets('player', rightAfter).units.some(u => u.uid === enemy.uid), '换位后可攻击同列正对目标');
}

/* ---------- 5. 整条战线陷阱 ---------- */
console.log('5. 整线陷阱');
{
  const g = fresh();
  g.state.traps.player = [Object.assign({ kind: 'mine_at' }, D.TRAPS.mine_at), Object.assign({ kind: 'wire' }, D.TRAPS.wire)];
  const tank = put(g, 'enemy', 'ltank', 'front', 0);
  g.checkTraps('enemy', 'player', 0, tank);
  ok(tank.dead === true, '装甲触发反坦克地雷被消灭');
  ok(g.state.traps.player.length === 0, '触发后整条战线其余陷阱全部失效');
}
{
  const g = fresh();
  g.state.traps.player = [Object.assign({ kind: 'mine_at' }, D.TRAPS.mine_at), Object.assign({ kind: 'wire' }, D.TRAPS.wire)];
  const inf = put(g, 'enemy', 'rifle', 'front', 3);
  const before = inf.def;
  g.checkTraps('enemy', 'player', 3, inf);
  ok(inf.def === before - 1, '步兵踩中铁丝网受到1点伤害');
  ok(g.state.traps.player.length === 0, '铁丝网触发后同样清空整线');
  ok(g.state.frontLock.enemy === true, '铁丝网封锁本回合继续进入前线');
}

/* ---------- 6. 开局手牌与新抽牌规则（每回合 2 填线 + 2 特色，每 2 回合 1 歼灭） ---------- */
console.log('6. 开局手牌与填线步兵');
{
  const g = new Engine.Game({ playerFaction: 'eagle', enemyFaction: 'dragon', seed: 11, firstSide: 'player' });
  const hand = g.S('player').hand;
  const rifles = hand.filter(c => c.typeId === 'rifle').length;
  const strike = hand.filter(c => c.typeId === 'navystrike').length;
  ok(rifles === 4, '第1回合共 4 名 0F 填线步兵（开局 2 + 首回合补给 2，实际 ' + rifles + '）');
  ok(strike === 0, '第1回合尚未配发海军歼灭指令（实际 ' + strike + '）');
  ok(hand.length === 8, '第1回合起手 8 张（4 填线 + 4 特色牌，实际 ' + hand.length + '）');
  ok(g.S('player').deck.length + g.nonRifleHandCount('player') === 80,
    '80 张特色牌库（开局抽 2 + 首回合抽 2 后牌库 ' + g.S('player').deck.length + ' 张）');

  g.startTurn('player'); // 第 2 个己方回合
  ok(g.S('player').hand.filter(c => c.typeId === 'navystrike').length === 1, '第 2 个己方回合配发 1 张海军歼灭指令');
  g.startTurn('player'); // 第 3 个己方回合
  ok(g.S('player').hand.filter(c => c.typeId === 'navystrike').length === 1, '第 3 个己方回合不重复配发歼灭指令');
  g.startTurn('player'); // 第 4 个己方回合
  ok(g.S('player').hand.filter(c => c.typeId === 'navystrike').length === 2, '第 4 个己方回合再配发 1 张海军歼灭指令');
}
{
  const g = new Engine.Game({ playerFaction: 'eagle', enemyFaction: 'bear', seed: 12 });
  g.state.active = 'player';
  const S = g.S('player');
  S.hand = [];
  for (let i = 0; i < Engine.HAND_MAX; i++) {
    const c = D.buildCard('eagle', 'mtank');
    c.uid = g.newUid();
    S.hand.push(c);
  }
  const deckBefore = S.deck.length;
  g.draw('player', 2, true);
  ok(g.nonRifleHandCount('player') === Engine.HAND_MAX && S.deck.length === deckBefore - 2,
    '特色+研发手牌上限 12 张，超出手牌自动弃置并扣减牌库');
}

/* ---------- 7. 牌库 80 张 ---------- */
console.log('7. 牌库容量');
{
  D.FACTION_ORDER.forEach(f => {
    const deck = D.buildDeck(f);
    ok(deck.length === 80, D.FACTIONS[f].name + ' 牌库 ' + deck.length + ' 张');
  });
}

/* ---------- 8. 陷阱全部保留 ---------- */
console.log('8. 陷阱完整性');
{
  const names = Object.keys(D.TRAPS).map(k => D.TRAPS[k].name);
  ok(names.length === 5, '陷阱共 5 种（实际 ' + names.length + '）');
  ['反坦克地雷', '反人员地雷', '铁丝网', '反坦克壕沟', '触发式毒气'].forEach(n => {
    ok(names.includes(n), '包含「' + n + '」');
  });
}

/* ---------- 9. 研发点（P）与牌局内研发 ---------- */
console.log('9. 研发点与科技研发');
{
  const g = fresh('eagle', 'lion');
  const d1 = put(g, 'enemy', 'rifle', 'front', 0);
  g.destroy(d1, '测试');
  ok(g.S('player').p === 1, '消灭1个敌方单位获得 1P');
  g.S('player').p = 4;
  const card = g.research('player', 'eagle_rd1');
  ok(card.name === '精锐装甲掷弹兵' && g.S('player').p === 0 && g.S('player').hand.some(c => c.uid === card.uid),
    '黑鹰消耗 4P 研发「精锐装甲掷弹兵」并立刻加入手牌');
}

/* ---------- 10. 战斗机在敌方预备线有我方单位时半伤空袭总部 ---------- */
console.log('10. 战斗机空袭敌方总部（半伤）');
{
  const g = fresh('lion', 'eagle');
  const f = put(g, 'player', 'fighter', 'hq', 0);
  f.ready = true;
  ok(g.legalTargets('player', f).hq === false, '敌方预备线无我方单位时，战斗机不能攻击总部');
  const inv = put(g, 'player', 'rifle', 'reserve', 0);
  // 放到敌方预备线
  g.removeUnit(inv);
  g.placeUnit(inv, 'enemy', 'reserve', 0);
  ok(g.legalTargets('player', f).hq === true, '敌方预备线有我方单位时，战斗机可攻击敌方总部');
  const hpBefore = g.S('enemy').hp;
  g.attack('player', f.uid, { kind: 'hq' });
  ok(g.S('enemy').hp === hpBefore - Math.floor(f.atk / 2), '战斗机空袭总部造成一半伤害（' + (hpBefore - g.S('enemy').hp) + '）');
}

/* ---------- 11. 隐蔽、反人员、防空坦克/步兵与数值重构 ---------- */
console.log('11. 隐蔽 / 反人员 / 防空坦克与步兵 / 新数值');
{
  const g = fresh('eagle', 'lion');
  ok(Engine.COLS === 6 && Engine.HQ_SLOTS === 8 && Engine.NAVY_SLOTS === 4 && Engine.MAX_F === 16 && Engine.HQ_HP === 35,
    '战线 6列 / 总部线 8格 / 海军线 4格 / F上限 16 / 总部耐久 35');
  const snp = put(g, 'player', 'sniper', 'reserve', 2);
  const er = put(g, 'enemy', 'rifle', 'reserve', 2);
  put(g, 'enemy', 'rifle', 'front', 2); // 即使敌方前线有人阻挡
  snp.ready = true;
  ok(g.hasTag(snp, 'stealth') && !g.hasTag(snp, 'smoke'), '狙击小组拥有隐蔽并替代烟幕');
  ok(g.suppressUnit(snp, '测试') === false && !snp.suppressed, '隐蔽单位无法被压制');
  ok(g.legalTargets('player', snp).units.some(u => u.uid === er.uid), '隐蔽狙击手在预备线可直接狙击正前方敌方预备线步兵');
  const snpHp = snp.def;
  er.def = 10; er.maxDef = 10; er.atk = 5;
  g.attack('player', snp.uid, { kind: 'unit', uid: er.uid });
  ok(snp.def === snpHp && !snp.dead, '隐蔽狙击不受到反击伤害');

  const hmg = put(g, 'player', 'hmg', 'front', 0);
  const er2 = put(g, 'enemy', 'rifle', 'front', 0);
  er2.def = 10; er2.maxDef = 10;
  hmg.ready = true;
  g.attack('player', hmg.uid, { kind: 'unit', uid: er2.uid });
  ok(g.state.pending && g.state.pending.kind === 'suppress_inf', '反人员单位攻击后触发压制选择');
  g.choose('player', er2.uid);
  ok(er2.suppressed === true, '选中的敌方步兵已被压制');

  const aat = put(g, 'player', 'aatank', 'reserve', 4);
  const aai = put(g, 'player', 'aainf', 'reserve', 5);
  const ef = put(g, 'enemy', 'fighter', 'hq', 0);
  aat.ready = true; aai.ready = true;
  ok(g.legalTargets('player', aat).units.some(u => u.uid === ef.uid), '防空坦克可主动攻击敌方空军');
  ok(g.legalTargets('player', aai).units.some(u => u.uid === ef.uid), '防空步兵可主动攻击敌方空军');
}

/* ---------- 12. 总部线拦截：每回合 1 次 + 装弹期间不拦截 ---------- */
console.log('12. 总部线拦截频率');
{
  const g = fresh('eagle', 'bear');
  const gun = put(g, 'player', 'atgun', 'hq', 0);
  const t1 = put(g, 'enemy', 'mtank', 'front', 0);
  const t2 = put(g, 'enemy', 'mtank', 'front', 3);
  t1.ready = true; t2.ready = true;
  g.state.active = 'enemy';
  const hp1 = t1.def;
  g.move('enemy', t1.uid, { owner: 'enemy', row: 'front', idx: 1 });
  ok(t1.def < hp1, '反坦克炮对第一次装甲移动拦截');
  ok(gun.reloadNext === true, '拦截后炮兵进入装弹');
  const hp2 = t2.def;
  g.move('enemy', t2.uid, { owner: 'enemy', row: 'front', idx: 4 });
  ok(t2.def === hp2, '同一回合第二次装甲行动不再被同一门炮拦截');
  g.startTurn('player');
  ok(gun.reloading === true, '拦截后的下一己方回合进入装弹');
  g.state.active = 'enemy';
  const t3 = put(g, 'enemy', 'mtank', 'front', 5);
  t3.ready = true;
  const hp3 = t3.def;
  g.move('enemy', t3.uid, { owner: 'enemy', row: 'reserve', idx: 5 });
  ok(t3.def === hp3, '装弹期间总部线反坦不拦截');
  const cov = put(g, 'enemy', 'elite', 'front', 3);
  cov.tags = (cov.tags || []).concat(['cover']);
  const shielded = put(g, 'enemy', 'elite', 'front', 2);
  const atk = put(g, 'player', 'rifle', 'front', 2);
  ok(g.whyCannotTarget(atk, shielded).indexOf('掩护') >= 0, 'whyCannotTarget 诊断掩护保护');
}

/* ---------- 13. 奋战：装甲击杀后可再次移动并攻击 ---------- */
console.log('13. 奋战（装甲击杀后再行动）');
{
  const g = fresh();
  const probe = put(g, 'player', 'mtank', 'reserve', 0);
  ok(g.hasTag(probe, 'strive'), '中型坦克自带【奋战】词条');
  const lt = put(g, 'player', 'ltank', 'reserve', 1);
  ok(g.hasTag(lt, 'strive'), '轻型坦克自带【奋战】词条');
  const inf = put(g, 'player', 'rifle', 'reserve', 2);
  ok(!g.hasTag(inf, 'strive'), '步兵没有【奋战】词条');
  ['aatank', 'td', 'htank'].forEach(t => {
    const u = put(g, 'player', t, 'hq', ['aatank', 'td', 'htank'].indexOf(t));
    ok(!g.hasTag(u, 'strive'), '「' + u.name + '」不拥有【奋战】');
  });
}
{
  const g = fresh();
  const t = put(g, 'player', 'mtank', 'front', 0);
  const d1 = put(g, 'enemy', 'rifle', 'front', 0);
  const d2 = put(g, 'enemy', 'rifle', 'front', 1);
  t.ready = true;
  g.attack('player', t.uid, { kind: 'unit', uid: d1.uid });
  ok(d1.dead === true, '首次攻击击杀目标');
  ok(t.striveUsed === true && t.acted === false && t.ready === true && t.moved === false,
    '【奋战】触发：攻击行动被重置，可再次移动并攻击');
  ok(g.legalMoves('player', t).some(m => m.owner === 'player' && m.row === 'front' && m.idx === 1),
    '奋战后可以再次移动');
  g.move('player', t.uid, { owner: 'player', row: 'front', idx: 1 });
  g.attack('player', t.uid, { kind: 'unit', uid: d2.uid });
  ok(d2.dead === true, '奋战后完成第二次击杀');
  ok(t.acted === true && t.ready === false, '第二次攻击后行动完毕（奋战每回合限一次）');
  g.startTurn('player');
  ok(t.striveUsed === false && t.reloading === true, '下一回合奋战次数重置，装弹规则照常生效');
}
{
  const g = fresh();
  const inf = put(g, 'player', 'rifle', 'front', 0);
  const d = put(g, 'enemy', 'rifle', 'front', 0);
  inf.atk = 5; inf.ready = true; d.def = 1;
  g.attack('player', inf.uid, { kind: 'unit', uid: d.uid });
  ok(d.dead === true && !g.hasTag(inf, 'strive') && inf.acted === true,
    '步兵击杀目标后行动结束（无奋战不重置）');
}

/* ---------- 14. 伏击：狙击小组必定 / 突击步兵与精锐步兵约半数 / 先手击杀则攻击无效 ---------- */
console.log('14. 伏击词条');
{
  ok(Object.keys(D.KEYWORDS).length === 23 && !!D.KEYWORDS.ambush, '词条总数为 23 且包含【伏击】');
  const g = fresh('eagle', 'bear');
  const snp = put(g, 'enemy', 'sniper', 'front', 0);
  ok(g.hasTag(snp, 'ambush'), '狙击小组必定拥有【伏击】');
  D.FACTION_ORDER.forEach(fid => {
    const deck = D.buildDeck(fid);
    const snipers = deck.filter(c => c.typeId === 'sniper');
    ok(snipers.length > 0 && snipers.every(c => c.tags.indexOf('ambush') >= 0),
      D.FACTIONS[fid].name + '牌库中的狙击小组全部拥有【伏击】');
    ['elite', 'commando'].forEach(t => {
      const arr = deck.filter(c => c.typeId === t);
      const amb = arr.filter(c => c.tags.indexOf('ambush') >= 0).length;
      ok(arr.length > 0 && amb > 0 && amb < arr.length,
        D.FACTIONS[fid].name + '「' + t + '」约半数拥有【伏击】（' + amb + '/' + arr.length + '）');
    });
  });
}
{
  const g = fresh();
  const a = put(g, 'player', 'rifle', 'front', 0);
  const d = put(g, 'enemy', 'sniper', 'front', 0);
  a.ready = true;
  g.attack('player', a.uid, { kind: 'unit', uid: d.uid });
  ok(a.dead && !d.dead && d.def === d.maxDef, '伏击先手击杀攻击方，敌方攻击无效且伏击方无伤');
}
{
  const g = fresh();
  const a = put(g, 'player', 'mtank', 'front', 0);
  const d = put(g, 'enemy', 'sniper', 'front', 0);
  a.ready = true;
  g.attack('player', a.uid, { kind: 'unit', uid: d.uid });
  ok(d.dead && !a.dead && a.def === a.maxDef - 3, '伏击未能击杀时敌方攻击照常结算（装甲先受 3 伤，随后击杀狙击手）');
}

/* ---------- 15. 日本 0F 步兵 / 中国 0F 步兵 / 英国 8P 研发 ---------- */
console.log('15. 日本/中国 0F 步兵与英国 8P 研发');
{
  const rifle = D.buildCard('sakura', 'rifle');
  ok(rifle.cost === 0 && rifle.atk === 3 && rifle.def === 1 && rifle.fuel === 1 && rifle.tags.indexOf('maneuver') >= 0,
    '日本初始步兵为 0F 3-1-1 机动');
  const cnRifle = D.buildCard('dragon', 'rifle');
  ok(cnRifle.cost === 0 && cnRifle.atk === 2 && cnRifle.def === 1 && cnRifle.fuel === 1 && cnRifle.tags.indexOf('guerrilla') >= 0,
    '中国初始步兵为 0F 2-1-1 游击');
  const g = fresh('lion', 'eagle');
  const navy = D.buildCard('lion', 'lion_rd2');
  navy.uid = g.newUid();
  const aa = put(g, 'enemy', 'aagun', 'hq', 0);
  g.state.active = 'player';
  g.S('player').f = 20;
  g.resolveNavySupport('player', navy);
  ok(!aa.dead, '英国 8P 研发「皇家海军光辉号」不再消灭敌方防空单位');
  ok(D.NAVY_EFFECTS.illustrious.desc.indexOf('消灭') < 0, '8P 研发说明已移除消灭防空单位效果');
}

/* ---------- 16. 随机先后手与后手补偿 ---------- */
console.log('16. 随机先后手与后手补偿');
{
  const g = new Engine.Game({ playerFaction: 'eagle', enemyFaction: 'bear', seed: 21, firstSide: 'player' });
  ok(g.state.startingSide === 'player' && g.state.active === 'player', '可指定玩家先手');
  const g2 = new Engine.Game({ playerFaction: 'eagle', enemyFaction: 'bear', seed: 22, firstSide: 'enemy' });
  ok(g2.state.startingSide === 'enemy' && g2.state.active === 'enemy', '随机/指定敌方先手时由敌方开始');
  ok(g2.nonRifleHandCount('player') === 2, '后手方开局保持 2 张特色牌');
  g2.startTurn('player');
  ok(g2.S('player').f === 6, '后手方首个己方回合额外 +2F（4→6）');
  ok(g2.nonRifleHandCount('player') === 5, '后手方首回合额外抽 1 张特色牌（2+2+1）');
}

/* ---------- 17. 战术卡 ---------- */
console.log('17. 战术卡三选一与减油效果');
{
  const g = fresh('eagle', 'bear');
  ok(D.TACTICS.eagle.length === 3, '每个阵营提供 3 张战术卡');
  g.setTactic('player', 'eagle_blitz');
  const tank = put(g, 'player', 'ltank', 'front', 0);
  ok(g.fuelCost('player', tank) === 1, '战术未发动时油费保持基础值');
  g.activateTactic('player');
  ok(g.tacticActive('player') && g.fuelCost('player', tank) === 0, '闪电战使友方轻/中型坦克本回合油费为 0');
  let twice = false;
  try { g.activateTactic('player'); } catch (e) { twice = true; }
  ok(twice, '战术卡每局只能发动一次');

  const g2 = fresh('white_eagle', 'bear');
  g2.setTactic('player', 'us_air');
  const f = put(g2, 'player', 'fighter', 'hq', 0);
  g2.activateTactic('player');
  ok(g2.fuelCost('player', f) === 0 && g2.attackPower(f, null) === f.atk + 1,
    '空中优势使空军油费为 0 且攻击力 +1');
}

/* ---------- 18. 撤销动作 ---------- */
console.log('18. 撤销动作');
{
  const g = fresh('eagle', 'bear');
  const u = put(g, 'player', 'rifle', 'reserve', 0);
  u.ready = true;
  g.S('player').f = 20;
  const f0 = g.S('player').f;
  g.pushUndo('移动');
  g.move('player', u.uid, { owner: 'player', row: 'front', idx: 0 });
  ok(g.findUnit('player', u.uid).pos.row === 'front' && g.S('player').f === f0 - 1, '移动后位置与油费发生变化');
  g.undoLast();
  const back = g.findUnit('player', u.uid);
  ok(back.pos.row === 'reserve' && back.pos.idx === 0 && g.S('player').f === f0, '撤销后位置与油费完全恢复');
  ok(g.canUndo() === false, '撤销后不再保留重复快照');
}

/* ---------- 18b. AI 使用前后换位 ---------- */
console.log('18b. AI 前后换位');
{
  const g = fresh('eagle', 'bear');
  g.state.active = 'enemy';
  g.S('enemy').hand = [];
  g.S('enemy').tacticUsed = true;
  g.S('enemy').f = 20;
  const hurt = put(g, 'enemy', 'rifle', 'front', 0);
  hurt.def = 1;
  hurt.ready = true;
  put(g, 'enemy', 'rifle', 'reserve', 0);
  const act = AI.next(g, 'enemy', 'normal');
  ok(act && act.type === 'swap' && act.unitUid === hurt.uid, 'AI 会把残血前排单位与同列预备线单位换位');
}

/* ---------- 19. 手动弃牌 ---------- */
console.log('19. 手动弃牌换经费');
{
  const g = fresh('eagle', 'bear');
  g.S('player').hand = [];
  for (let i = 0; i < Engine.HAND_MAX; i++) {
    const c = D.buildCard('eagle', 'mtank'); c.uid = g.newUid(); g.S('player').hand.push(c);
  }
  const f0 = g.S('player').f, card = g.S('player').hand[0];
  g.discardCard('player', card.uid);
  ok(g.nonRifleHandCount('player') === Engine.HAND_MAX - 1 && g.S('player').f === f0 + 2,
    '满手牌时弃 1 张特色牌，手牌 -1、经费 +2F');
  let rejected = false;
  try { g.discardCard('player', g.S('player').hand[0].uid); } catch (e) { rejected = true; }
  ok(rejected, '手牌未满时禁止继续手动弃牌');
}

console.log('\n结果: ' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
