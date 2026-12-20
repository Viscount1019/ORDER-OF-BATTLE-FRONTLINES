/* 新规则断言测试：反击同归于尽 / 装弹 / 严格相邻 / 前后换位 / 预备线突入限制 / 整线陷阱 / 抽牌 */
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
  const t = put(g, 'player', 'td', 'front', 0);
  const d1 = put(g, 'enemy', 'rifle', 'front', 0);
  t.ready = true;
  g.attack('player', t.uid, { kind: 'unit', uid: d1.uid });
  ok(t.reloadNext === true && t.reloading === true, '攻击后立即显示装弹（回合同步锁存）');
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

/* ---------- 4. 预备线突入限制 ---------- */
console.log('4. 预备线突入限制');
{
  const g = fresh();
  const my = put(g, 'player', 'rifle', 'reserve', 1);
  const invader = g.makeUnit('enemy', D.buildCard(g.S('enemy').faction, 'rifle'));
  g.placeUnit(invader, 'player', 'reserve', 2);
  const front = put(g, 'player', 'rifle', 'front', 2);
  const hq = put(g, 'player', 'rifle', 'hq', 2);
  const fighter = put(g, 'player', 'fighter', 'hq', 0);
  const support = put(g, 'player', 'support', 'hq', 1);
  my.ready = true; front.ready = true; hq.ready = true; fighter.ready = true; support.ready = true;
  ok(g.legalTargets('player', my).units.some(u => u.uid === invader.uid) === true,
    '预备线同行单位可以攻击突入预备线的敌军');
  ok(g.legalTargets('player', front).units.some(u => u.uid === invader.uid) === false,
    '前线单位无法攻击突入预备线的敌军');
  ok(g.legalTargets('player', hq).units.some(u => u.uid === invader.uid) === false,
    '总部线单位无法攻击突入预备线的敌军');
  ok(g.legalTargets('player', fighter).units.some(u => u.uid === invader.uid) === false,
    '战斗机无法攻击突入预备线的敌军（仅可扫射/空袭总部/打总部线）');
  ok(g.legalTargets('player', support).units.some(u => u.uid === invader.uid) === true,
    '近距支援机可以攻击突入预备线的敌军');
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

/* ---------- 6. 开局手牌与新抽牌规则（每回合 2 填线 + 1 特色，每 4 回合 1 歼灭） ---------- */
console.log('6. 开局手牌与填线步兵');
{
  const g = new Engine.Game({ playerFaction: 'eagle', enemyFaction: 'dragon', seed: 11, firstSide: 'player' });
  const hand = g.S('player').hand;
  const rifles = hand.filter(c => c.typeId === 'rifle').length;
  const strike = hand.filter(c => c.typeId === 'navystrike').length;
  ok(rifles === 4, '第1回合共 4 名 0F 填线步兵（开局 2 + 首回合补给 2，实际 ' + rifles + '）');
  ok(strike === 0, '第1回合尚未配发海军歼灭指令（实际 ' + strike + '）');
  ok(hand.length === 7, '第1回合起手 7 张（4 填线 + 3 特色牌，实际 ' + hand.length + '）');
  ok(g.nonRifleHandCount('player') === 3, '开局 2 张特色牌 + 首回合抽 1 张特色牌（正式版 1.3）');
  ok(g.S('player').deck.length + g.nonRifleHandCount('player') === 60,
    '60 张特色牌库（开局抽 2 + 首回合抽 1 后牌库 ' + g.S('player').deck.length + ' 张）');

  for (let t = 2; t <= 3; t++) {
    const featuredBefore = g.nonRifleHandCount('player');
    g.startTurn('player');
    const expected = featuredBefore + 1 + (t % 3 === 0 ? 1 : 0);
    ok(g.nonRifleHandCount('player') === expected,
      '第 ' + t + ' 个己方回合抽 1 张特色牌' + (t % 3 === 0 ? '并配发 1 张工程兵' : '') +
      '（' + featuredBefore + '→' + g.nonRifleHandCount('player') + '）');
    ok(g.S('player').hand.filter(c => c.typeId === 'navystrike').length === 0,
      '第 ' + t + ' 个己方回合不配发歼灭指令（每 4 回合 1 张）');
  }
  const featuredBeforeTurn4 = g.nonRifleHandCount('player');
  g.startTurn('player'); // 第 4 个己方回合
  ok(g.nonRifleHandCount('player') === featuredBeforeTurn4 + 2,
    '第 4 个己方回合抽 1 张特色牌并配发 1 张海军歼灭指令');
  ok(g.S('player').hand.filter(c => c.typeId === 'navystrike').length === 1, '第 4 个己方回合配发 1 张海军歼灭指令');
  g.startTurn('player'); // 第 5 个己方回合
  ok(g.S('player').hand.filter(c => c.typeId === 'navystrike').length === 1, '第 5 个己方回合不重复配发歼灭指令');
  g.startTurn('player'); // 第 6 个己方回合
  // 第 3 / 6 回合的工程兵会占用特色手牌上限；清理特色手牌后继续验证第 8 回合配发
  g.S('player').hand = g.S('player').hand.filter(c => c.typeId === 'rifle' || c.typeId === 'navystrike');
  g.startTurn('player'); // 第 7 个己方回合
  g.startTurn('player'); // 第 8 个己方回合
  ok(g.S('player').hand.filter(c => c.typeId === 'navystrike').length === 2,
    '第 8 个己方回合再次配发 1 张海军歼灭指令（累计 2 张）');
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

/* ---------- 7. 牌库 60 张 ---------- */
console.log('7. 牌库容量');
{
  D.FACTION_ORDER.forEach(f => {
    const deck = D.buildDeck(f);
    ok(deck.length === 60, D.FACTIONS[f].name + ' 牌库 ' + deck.length + ' 张');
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
  ok(g.S('player').p === 0, '非攻击/技能/反击的击杀不获得研发点');
  const k = put(g, 'player', 'elite', 'front', 1);
  k.ready = true; k.atk = 9;
  const d2 = put(g, 'enemy', 'rifle', 'front', 1);
  d2.def = 1; d2.maxDef = 1;
  g.S('player').f = 99;
  g.attack('player', k.uid, { kind: 'unit', uid: d2.uid });
  ok(g.S('player').p === 1, '主动攻击消灭 1 个敌方单位获得 1P');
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
  ok(gun.reloadNext === true && gun.reloading === true, '拦截后炮兵立即进入装弹');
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
  ok(t.striveUsed === 1 && t.acted === false && t.ready === true && t.moved === false && t.reloading === false,
    '【奋战】触发：攻击行动被重置，奋战窗口内不显示装弹');
  ok(g.legalMoves('player', t).some(m => m.owner === 'player' && m.row === 'front' && m.idx === 1),
    '奋战后可以再次移动');
  g.move('player', t.uid, { owner: 'player', row: 'front', idx: 1 });
  g.attack('player', t.uid, { kind: 'unit', uid: d2.uid });
  ok(d2.dead === true, '奋战后完成第二次击杀');
  ok(t.acted === true && t.ready === false && t.reloading === true, '第二次攻击后行动完毕并立即装弹（基础奋战每回合一次）');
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

/* ---------- 14. 伏击：狙击小组必定 / 突击步兵与精锐步兵约半数 / 每单位首次触发 / 先手击杀则攻击无效 ---------- */
console.log('14. 伏击词条（每名单位首次被攻击触发一次）');
{
  ok(Object.keys(D.KEYWORDS).length === 33 && !!D.KEYWORDS.ambush && !!D.KEYWORDS.escort && !!D.KEYWORDS.selfdef && !!D.KEYWORDS.assault &&
    !!D.KEYWORDS.air_at && !!D.KEYWORDS.air_antiair && !!D.KEYWORDS.engineer && !!D.KEYWORDS.collection &&
    !!D.KEYWORDS.lease && !!D.KEYWORDS.reloading && !!D.KEYWORDS.camo,
    '词条总数为 33 且包含【伏击】【护航】【自卫】【突击】【空军反坦】【空军防空】【工程】【收缴】【租借】【装弹】【伪装迷彩】');
  ok((D.KEYWORD_GROUPS.status || []).length === 3 && (D.KEYWORD_GROUPS.skill || []).length === 7,
    '状态词条 3 条（压制/迟滞/装弹）与技能词条 7 条（群伤/扫射/空优/坦猎/补给/维修/工程）分栏');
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
{
  /* 每名单位限一次：首次被攻击触发后，后续攻击不再抢先反击 */
  const g = fresh();
  const d = put(g, 'enemy', 'elite', 'front', 0);
  if (d.tags.indexOf('ambush') < 0) d.tags.push('ambush');
  const a1 = put(g, 'player', 'rifle', 'front', 0);
  a1.atk = 1; a1.ready = true;
  g.attack('player', a1.uid, { kind: 'unit', uid: d.uid });
  ok(a1.dead && d.def === d.maxDef && d.ambushUsed === true,
    '伏击首次触发：抢先击杀攻击方且标记本局已使用');
  const a2 = put(g, 'player', 'rifle', 'front', 0);
  a2.atk = 1; a2.ready = true;
  const pv = g.previewAttack('player', a2, { kind: 'unit', uid: d.uid });
  ok(pv && !pv.ambushFirst, '已触发过的【伏击】不再计入战前预判');
  g.attack('player', a2.uid, { kind: 'unit', uid: d.uid });
  ok(!d.dead && d.def === d.maxDef - 1 && a2.dead,
    '第二次被攻击不再触发伏击，伤害与反击照常结算');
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

  const gNavy = fresh('eagle', 'lion');
  const killAA = D.buildCard('eagle', 'navy2');
  killAA.uid = gNavy.newUid();
  const turnBefore = gNavy.state.turn;
  gNavy.resolveNavySupport('player', killAA);
  ok(gNavy.state.active === 'player' && gNavy.state.turn === turnBefore,
    '海军支援指令（反潜打击）发动后不结束回合');

  const gSweep = fresh('eagle', 'lion');
  const sweep = D.buildCard('eagle', 'navy1');
  sweep.uid = gSweep.newUid();
  gSweep.resolveNavySupport('player', sweep);
  gSweep.choose('player', 'front');
  ok(gSweep.state.active === 'player', '海军饱和炮击结算后不结束回合');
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
  ok(g2.nonRifleHandCount('player') === 4, '后手方首回合额外抽 1 张特色牌（2+1+1 = 4）');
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

/* ---------- 20. 空军分工 / 扫射 / 护航 / 自卫 / 突击 / 防空炮 ---------- */
console.log('20. 空军分工与新词条');
{
  const g = fresh('eagle', 'bear');
  const f = put(g, 'player', 'fighter', 'hq', 0);
  f.ready = true;
  const front = put(g, 'enemy', 'rifle', 'front', 0);
  const hqUnit = put(g, 'enemy', 'aagun', 'hq', 0);
  const navy = put(g, 'enemy', 'navyshell', 'navy', 0);
  ok(g.hasTag(f, 'escort'), '战斗机拥有【护航】词条');
  ok(g.legalTargets('player', f).units.some(u => u.uid === front.uid) === false, '战斗机不能攻击战场上的单位');
  ok(g.legalTargets('player', f).units.some(u => u.uid === hqUnit.uid) === true, '战斗机可以攻击敌方总部线单位');
  ok(g.legalTargets('player', f).units.some(u => u.uid === navy.uid) === true, '战斗机可以攻击敌方海军线单位');
  ok(g.whyCannotTarget(f, front).indexOf('战斗机') >= 0, '战斗机攻击战场单位时给出明确原因');
}
{
  const g = fresh('eagle', 'bear');
  const f = put(g, 'player', 'fighter', 'hq', 1);
  f.ready = true;
  const inf = put(g, 'enemy', 'rifle', 'front', 0);
  const tank = put(g, 'enemy', 'ltank', 'front', 1);
  const heavy = put(g, 'enemy', 'htank', 'front', 2);
  g.useAbility('player', f.uid, 'strafe');
  ok(g.state.pending && g.state.pending.kind === 'strafe', '【扫射】改为选择目标');
  ok(g.state.pending.suppress.includes(inf.uid) && g.state.pending.sluggish.includes(tank.uid),
    '扫射可选步兵（压制）与轻型装甲（迟滞）');
  ok(g.state.pending.targets.indexOf(heavy.uid) < 0, '重型坦克（重甲2）不属于扫射迟滞目标');
  g.choose('player', tank.uid);
  ok(tank.sluggish === true && tank.sluggishNext === true, '轻/中型装甲被扫射后进入【迟滞】');
  ok(inf.suppressed !== true, '未被选中的步兵不受影响');
}
{
  const g = fresh('eagle', 'bear');
  const f = put(g, 'player', 'fighter', 'hq', 1);
  f.ready = true;
  const inf = put(g, 'enemy', 'rifle', 'front', 0);
  g.useAbility('player', f.uid, 'strafe');
  g.choose('player', inf.uid);
  ok(inf.suppressed === true, '扫射也可以压制敌方步兵');
}
{
  const g = fresh('eagle', 'bear');
  const f = put(g, 'player', 'fighter', 'hq', 0);
  f.ready = true;
  const tank = put(g, 'enemy', 'htank', 'front', 0);
  const sup = put(g, 'enemy', 'support', 'hq', 3);
  const ships = put(g, 'enemy', 'navyshell', 'navy', 0);
  const th = put(g, 'player', 'hunter', 'hq', 2); th.ready = true;
  const sp = put(g, 'player', 'support', 'hq', 3); sp.ready = true;
  ok(g.hasTag(th, 'selfdef') && th.selfDef === 2, '反坦克功能机拥有【自卫2】');
  ok(g.hasTag(sp, 'selfdef') && sp.selfDef === 1, '近距支援机一律为【自卫1】');
  ok(g.legalTargets('player', th).units.some(u => u.uid === tank.uid), '反坦克功能机可以攻击装甲');
  ok(g.legalTargets('player', th).units.some(u => u.uid === sup.uid) === false, '反坦克功能机不能攻击敌方空军');
  ok(g.legalTargets('player', sp).units.some(u => u.uid === ships.uid), '近距支援机可以攻击敌方海军');
  ok(g.legalTargets('player', sp).units.some(u => u.uid === sup.uid) === false, '近距支援机不能攻击敌方空军');
}
{
  /* 自卫：被战斗机攻击时按自卫值反击 */
  const g = fresh('eagle', 'sakura');
  const f = put(g, 'player', 'interceptor', 'hq', 0);
  f.ready = true;
  const sup = put(g, 'enemy', 'support', 'hq', 1);
  sup.def = 10; sup.maxDef = 10;
  const before = f.def;
  g.attack('player', f.uid, { kind: 'unit', uid: sup.uid });
  ok(f.def === before - sup.selfDef, '【自卫】反击伤害按自卫数值结算（-' + (before - f.def) + '）');
}
{
  /* 护航：敌方战斗机来袭时强制交战；双方互毁不做 50% 判定 */
  const g = fresh('eagle', 'sakura');
  const attacker = put(g, 'player', 'ace_fighter', 'hq', 0);
  attacker.ready = true;
  const guard = put(g, 'enemy', 'fighter', 'hq', 0);
  guard.ready = true;
  const sup = put(g, 'enemy', 'support', 'hq', 2);
  g.attack('player', attacker.uid, { kind: 'unit', uid: sup.uid });
  ok(g.state.pending && g.state.pending.kind === 'escort' && g.state.pending.side === 'enemy',
    '敌机来袭时由防守方选择护航战斗机');
  // UI 弹窗传入字符串 uid，引擎需能正确解析
  g.choose('enemy', String(guard.uid));
  ok(guard.dead && !attacker.dead, '护航战机与来袭敌机交战（弱机被击落）');
  ok(g.state.pending === null, '护航结算后不再有待处理选择');
  ok(sup.def === sup.maxDef, '护航使来袭攻击无效（支援机未受伤）');
}
{
  /* 护航：双方攻击均足以击毁对方时强制同归于尽 */
  const g = fresh('eagle', 'sakura');
  const attacker = put(g, 'player', 'fighter', 'hq', 0); attacker.ready = true;
  const guard = put(g, 'enemy', 'fighter', 'hq', 0); guard.ready = true;
  const sup = put(g, 'enemy', 'support', 'hq', 2);
  g.attack('player', attacker.uid, { kind: 'unit', uid: sup.uid });
  g.choose('enemy', guard.uid);
  ok(attacker.dead && guard.dead, '护航交战中双方互相击毁时强制同归于尽（不做 50% 判定）');
  ok(sup.def === sup.maxDef, '同归于尽后支援机依然未受伤');
}
{
  /* 突击：可直接部署到前线 */
  const g = fresh('eagle', 'bear');
  const cmd = D.buildCard('eagle', 'commando');
  ok(cmd.tags.indexOf('assault') >= 0 && cmd.tags.indexOf('stealth') < 0, '突击步兵拥有【突击】且不再拥有【隐蔽】');
  const rows = g.deployRows('player', cmd);
  ok(rows.some(r => r.row === 'front'), '突击步兵可直接部署至我方前线');
  const rifle = D.buildCard('eagle', 'rifle');
  const rifleRows = g.deployRows('player', rifle);
  ok(!rifleRows.some(r => r.row === 'front'), '普通步兵不能直接部署到前线');
  ok(rifleRows.length > 0 && rifleRows.every(r => r.row === 'reserve'),
    '无【反坦】【防空】【突击】的步兵只能部署在预备线');
  const atinfRows = g.deployRows('player', D.buildCard('eagle', 'atinf'));
  ok(atinfRows.length > 0 && atinfRows.every(r => r.row === 'hq'), '【反坦】步兵只能部署在总部线');
  const aainfRows = g.deployRows('player', D.buildCard('eagle', 'aainf'));
  ok(aainfRows.length > 0 && aainfRows.every(r => r.row === 'hq'), '【防空】步兵只能部署在总部线');
  const italyRifleRows = g.deployRows('player', D.buildCard('italy', 'rifle'));
  ok(italyRifleRows.some(r => r.row === 'front'), '意大利 0F 步兵拥有【突击】，可直接部署至前线');
}
{
  /* 防空炮：仅可主动攻击敌方空军 */
  const g = fresh('eagle', 'bear');
  const aa = put(g, 'player', 'aagun', 'hq', 0); aa.ready = true;
  const inf = put(g, 'enemy', 'rifle', 'front', 0);
  const air = put(g, 'enemy', 'fighter', 'hq', 0);
  ok(g.legalTargets('player', aa).units.some(u => u.uid === inf.uid) === false, '防空炮不能主动攻击步兵');
  ok(g.legalTargets('player', aa).units.some(u => u.uid === air.uid) === true, '防空炮可以主动攻击敌方空军');
}
{
  /* 面板与费用调整 */
  const g = fresh('eagle', 'bear');
  const card = (fac, t) => D.buildCard(fac, t);
  ok(card('eagle', 'navyshell').cost === 8, '炮击型海军部署费用为 8F');
  ok(card('eagle', 'aagun').fuel === 3 && card('eagle', 'atgun').fuel === 3, '防空炮/反坦克炮油费为 3');
  ok(card('eagle', 'flak').fuel === 8 && card('eagle', 'rocket').fuel === 8 && card('eagle', 'how').fuel === 8,
    '重高炮/火箭炮/榴弹炮油费为 8');
  ok(card('eagle', 'mob').fuel === 1 && card('eagle', 'mech').fuel === 1, '机动步兵标准油费为 1');
  const mob = card('eagle', 'mob'), mech = card('eagle', 'mech');
  ok(mob.cost === 2 && mob.atk === 2 && mob.def === 3 && mob.fuel === 1, '普通机动步兵为 2F 2-3-1');
  ok(mech.cost === 4 && mech.atk === 2 && mech.def === 5 && mech.fuel === 1, '机械化步兵为 4F 2-5-1');
  const atinf = card('eagle', 'atinf'), aainf = card('eagle', 'aainf');
  ok(atinf.cost === 2 && atinf.atk === 1 && atinf.def === 3 && atinf.fuel === 1, '反装甲步兵为 2F 1-3-1');
  ok(aainf.cost === 2 && aainf.atk === 1 && aainf.def === 3 && aainf.fuel === 1, '防空步兵为 2F 1-3-1');
  const cmd = card('eagle', 'commando'), elite = card('white_eagle', 'elite');
  ok(cmd.cost === 3 && cmd.atk === 4 && cmd.def === 3 && cmd.fuel === 1, '突击步兵为 3F 4-3-1');
  ok(elite.cost === 4 && elite.atk === 4 && elite.def === 4 && elite.fuel === 1, '精锐步兵标准模板为 4F 4-4-1');
  const aatank = card('eagle', 'aatank'), halftrack = card('eagle', 'halftrack');
  ok(aatank.cost === 4 && aatank.atk === 4 && aatank.def === 3 && aatank.fuel === 2,
    '防空坦克标准模板为 4F 4-3-2');
  ok(halftrack.cost === 4 && halftrack.atk === 4 && halftrack.def === 5 && halftrack.fuel === 1,
    '半履带装甲车标准模板为 4F 4-5-1');

  // 装甲等级：扫射迟滞按 armorClass 判定轻/中型
  const g2 = fresh('eagle', 'bear');
  const pz = put(g2, 'player', 'eagle_rd2', 'reserve', 0);
  const tiger = put(g2, 'player', 'htank', 'reserve', 1);
  ok(g2.isLightMediumArmor(pz) === true, '研发中型坦克（豹式G型）属于轻/中型装甲，可被扫射迟滞');
  ok(g2.isLightMediumArmor(tiger) === false, '重型坦克（虎式）不属于轻/中型装甲');
}

/* ---------- 21. 新改动：空军装弹 / 护航范围 / 陆空词条区分 / 反坦克炮 / 战术轰炸机 / 将领 / 跳过 ---------- */
console.log('21. 空军装弹、护航与陆空词条区分');
{
  const g = fresh('eagle', 'sakura');
  const f = put(g, 'player', 'fighter', 'hq', 0);
  const inf = put(g, 'enemy', 'rifle', 'front', 0);
  f.ready = true;
  g.useAbility('player', f.uid, 'strafe');
  ok(g.state.pending && g.state.pending.kind === 'strafe', '战斗机扫射目标选择已进入待选');
  g.choose('player', inf.uid);
  ok(f.reloading === true && f.reloadNext === true, '空军使用技能后立即进入装弹');
  ok(g.canUseAbility('player', f, 'strafe') === false, '装弹期间战斗机无法再次扫射');

  const g2 = fresh('eagle', 'sakura');
  const guard = put(g2, 'player', 'fighter', 'hq', 0); guard.ready = true; guard.reloading = true;
  const sup = put(g2, 'player', 'aagun', 'hq', 2);
  const attacker = put(g2, 'enemy', 'bomber', 'hq', 0); attacker.ready = true;
  g2.state.active = 'enemy';
  g2.attack('enemy', attacker.uid, { kind: 'unit', uid: sup.uid });
  ok(g2.state.pending === null, '装弹中的战斗机无法触发护航');
}
{
  const g = fresh('eagle', 'sakura');
  const attacker = put(g, 'player', 'bomber', 'hq', 0); attacker.ready = true;
  const guard = put(g, 'enemy', 'fighter', 'hq', 0); guard.ready = true;
  const sup = put(g, 'enemy', 'aagun', 'hq', 2);
  g.attack('player', attacker.uid, { kind: 'unit', uid: sup.uid });
  ok(g.state.pending && g.state.pending.kind === 'escort',
    '敌方任意空军攻击我方总部线非战斗机单位时均可触发护航');
  g.choose('enemy', guard.uid);
  ok(sup.def === sup.maxDef, '护航触发后该次来袭攻击无效');

  const g2 = fresh('eagle', 'sakura');
  const atk = put(g2, 'player', 'fighter', 'hq', 0); atk.ready = true;
  const ef = put(g2, 'enemy', 'fighter', 'hq', 0);
  put(g2, 'enemy', 'support', 'hq', 2);
  g2.attack('player', atk.uid, { kind: 'unit', uid: ef.uid });
  ok(g2.state.pending === null, '攻击敌方战斗机不会触发护航');
}
{
  const g = fresh('eagle', 'bear');
  const f = put(g, 'player', 'fighter', 'hq', 0);
  const ai = put(g, 'player', 'aainf', 'hq', 1);
  const hunter = put(g, 'player', 'hunter', 'hq', 2);
  ok(g.hasTag(f, 'air_antiair') && !g.hasTag(f, 'antiair'), '空军使用【空军防空】而非陆军【防空】');
  ok(g.hasTag(hunter, 'air_at') && !g.hasTag(hunter, 'at'), '空军使用【空军反坦】而非陆军【反坦】');
  ok(g.isInterceptor(f) === false && g.interceptStatus(f) === null, '空军没有被动防空拦截');
  ok(g.isInterceptor(ai) === true, '陆军防空步兵拥有被动拦截');
  ok(g.hasAntiAir(f) === true && g.hasAntiTank(hunter) === true, '空军仍可主动攻击对应目标');
}
{
  const g = fresh('eagle', 'bear');
  const at = put(g, 'player', 'atgun', 'hq', 0); at.ready = true;
  const mech = put(g, 'enemy', 'mech', 'hq', 2);
  ok(g.legalTargets('player', at).units.some(u => u.uid === mech.uid),
    '反坦克炮可主动攻击敌方总部线的机械化步兵');
}
{
  const g = fresh('eagle', 'bear');
  const b = put(g, 'player', 'bomber', 'hq', 0); b.ready = true;
  const hqInf = put(g, 'enemy', 'rifle', 'hq', 2);
  const reserve = put(g, 'enemy', 'rifle', 'reserve', 3);
  const navy = put(g, 'enemy', 'navyshell', 'navy', 0);
  const legal = g.legalTargets('player', b).units.map(u => u.uid);
  ok(legal.includes(hqInf.uid) && legal.includes(reserve.uid) && legal.includes(navy.uid),
    '战术轰炸机可攻击敌方前线、预备线、总部线与海军线');
}
{
  ok(D.buildCard('eagle', 'htank').fuel === 3, '重型装甲油费为 3');
}

console.log('22. 将领卡与跳过兜底');
{
  const g = fresh('eagle', 'bear');
  g.setGeneral('player', 'eagle_rommel');
  const lt = put(g, 'player', 'ltank', 'front', 0);
  ok(g.striveMax(lt) === 2, '隆美尔使轻型装甲每回合可触发 2 次【奋战】');
  ok(lt.striveBonus === 1, '将领加成已写入轻型装甲单位');

  const g2 = fresh('bear', 'eagle');
  g2.setGeneral('player', 'bear_zhukov');
  const ht = put(g2, 'player', 'htank', 'reserve', 0);
  ok(g2.hasTag(ht, 'strive'), '朱可夫使重型装甲获得【奋战】');

  const g3 = fresh('lion', 'eagle');
  g3.setGeneral('player', 'lion_montgomery');
  const mob = put(g3, 'player', 'mob', 'reserve', 0);
  const light = put(g3, 'player', 'ltank', 'reserve', 1);
  ok(mob.def === 4 && light.def === 4, '蒙哥马利使机动步兵与轻型装甲防御力 +1');

  const g4 = fresh('sakura', 'bear');
  g4.setGeneral('player', 'sakura_yamamoto');
  const sf = put(g4, 'player', 'fighter', 'hq', 0);
  ok(g4.hasTag(sf, 'maneuver'), '山本五十六使战斗机获得【机动】');

  const g5 = fresh('dragon', 'sakura');
  g5.setGeneral('player', 'dragon_xueyue');
  const inf = put(g5, 'player', 'elite', 'reserve', 0);
  ok(inf.def === 5, '薛岳使步兵防御力 +1');

  ok(D.FACTION_ORDER.every(fid => D.GENERALS[fid].length === 3), '每个阵营提供 3 张将领卡');
  ok(D.GENERALS.eagle.some(x => x.id === AI.chooseGeneral(g, 'player', 'hard')), 'AI 可选择合法将领卡');

  const g6 = fresh('eagle', 'bear');
  const at = put(g6, 'player', 'atgun', 'hq', 0); at.ready = true;
  const mech = put(g6, 'enemy', 'mech', 'front', 1);
  g6.state.pending = { side: 'player', kind: 'at_gun', unitUid: at.uid, targets: [mech.uid], label: '测试' };
  g6.skipPending('player');
  ok(g6.state.pending === null, '跳过待选择后清空选择状态');

  // 强制型效果：跳过时自动选目标
  const g7 = fresh('eagle', 'sakura');
  const fl = put(g7, 'player', 'fighter', 'hq', 0); fl.ready = true;
  const einf7 = put(g7, 'enemy', 'rifle', 'front', 0);
  g7.useAbility('player', fl.uid, 'strafe');
  g7.skipPending('player');
  ok(g7.state.pending === null && einf7.suppressed === true, '跳过强制型扫射时自动选择合法目标');

  // 护航跳过 = 放弃拦截，来袭攻击继续结算
  const g8 = fresh('eagle', 'sakura');
  const b = put(g8, 'player', 'bomber', 'hq', 0); b.ready = true;
  const guard = put(g8, 'enemy', 'fighter', 'hq', 0); guard.ready = true;
  const aa = put(g8, 'enemy', 'aagun', 'hq', 2);
  g8.attack('player', b.uid, { kind: 'unit', uid: aa.uid });
  ok(g8.state.pending && g8.state.pending.kind === 'escort', '护航待选已生成');
  g8.skipPending('enemy');
  ok(g8.state.pending === null && !guard.dead && aa.def < aa.maxDef,
    '跳过护航视为放弃拦截，来袭攻击继续结算');
}

console.log('\n结果: ' + pass + ' 通过 / ' + fail + ' 失败');
/* ---------- 19. 现行新规则：炮兵免反击 / 迟滞扩展 / 群伤四战线 / 研发点来源 ---------- */
console.log('19. 现行新规则（炮兵/迟滞/群伤/研发点）');
{
  const g = fresh('eagle', 'bear');
  const gun = put(g, 'player', 'atgun', 'hq', 0); gun.ready = true; gun.atk = 3;
  const tank = put(g, 'enemy', 'mtank', 'front', 0); tank.def = 9; tank.maxDef = 9; tank.heavyArmor = 3;
  g.attack('player', gun.uid, { kind: 'unit', uid: tank.uid });
  ok(gun.def === gun.maxDef, '炮兵主动攻击时敌方无法反击');
  ok(tank.sluggishNext === true, '反坦炮兵 0 伤攻击重甲装甲同样触发【迟滞】');
}
{
  const g = fresh('eagle', 'bear');
  const guard = put(g, 'player', 'atgun', 'hq', 0); guard.ready = true; guard.atk = 2;
  const mover = put(g, 'enemy', 'mtank', 'front', 1); mover.ready = true; mover.def = 9; mover.maxDef = 9; mover.heavyArmor = 3;
  g.state.active = 'enemy';
  g.move('enemy', mover.uid, { owner: 'enemy', row: 'reserve', idx: 1 });
  ok(mover.sluggishNext === true, '被【反坦】被动拦截且 0 伤时触发【迟滞】');
}
{
  const g = fresh('eagle', 'bear');
  const heavy = put(g, 'player', 'mtank', 'front', 0); heavy.ready = true; heavy.def = 9; heavy.maxDef = 9;
  const at = put(g, 'enemy', 'atinf', 'front', 0); at.atk = 1; at.def = 9; at.maxDef = 9;
  g.attack('player', heavy.uid, { kind: 'unit', uid: at.uid });
  ok(heavy.sluggishNext === true, '被【反坦】反击且 0 伤时触发【迟滞】');
}
{
  const g = fresh('eagle', 'bear');
  const rocket = put(g, 'player', 'rocket', 'hq', 0); rocket.ready = true;
  const friend = put(g, 'player', 'elite', 'front', 0); friend.def = 6; friend.maxDef = 6;
  const foe = put(g, 'enemy', 'elite', 'front', 0); foe.def = 6; foe.maxDef = 6;
  g.useAbility('player', rocket.uid, 'aoe');
  g.choose('player', 'enemy_front');
  ok(friend.def === 6 && foe.def === 3, '【群伤】只伤害所选的敌方前线，不再波及我方同列单位');
}
{
  const g = fresh('eagle', 'bear');
  const rocket = put(g, 'player', 'rocket', 'hq', 0); rocket.ready = true;
  const friend = put(g, 'player', 'elite', 'front', 0); friend.def = 6; friend.maxDef = 6;
  const foe = put(g, 'enemy', 'elite', 'front', 0); foe.def = 6; foe.maxDef = 6;
  g.useAbility('player', rocket.uid, 'aoe');
  g.choose('player', 'own_front');
  ok(friend.def === 3 && foe.def === 6, '【群伤】选择我方前线时只造成友军伤害');
}
{
  const g = fresh('eagle', 'bear');
  const rocket = put(g, 'player', 'rocket', 'hq', 0); rocket.ready = true;
  const foeR = put(g, 'enemy', 'elite', 'reserve', 0); foeR.def = 6; foeR.maxDef = 6;
  const foeF = put(g, 'enemy', 'elite', 'front', 0); foeF.def = 6; foeF.maxDef = 6;
  g.useAbility('player', rocket.uid, 'aoe');
  g.choose('player', 'enemy_reserve');
  ok(foeR.def === 3 && foeF.def === 6, '【群伤】可以选择敌方预备线，且不影响敌方前线');
}
{
  const g = fresh('eagle', 'bear');
  const rocket = put(g, 'player', 'rocket', 'hq', 0); rocket.ready = true;
  const friendR = put(g, 'player', 'elite', 'reserve', 0); friendR.def = 6; friendR.maxDef = 6;
  const friendF = put(g, 'player', 'elite', 'front', 0); friendF.def = 6; friendF.maxDef = 6;
  g.useAbility('player', rocket.uid, 'aoe');
  g.choose('player', 'own_reserve');
  ok(friendR.def === 3 && friendF.def === 6, '【群伤】可以选择我方预备线，且不影响我方前线');
}
{
  const g = fresh('eagle', 'bear');
  const rocket = put(g, 'player', 'rocket', 'hq', 0); rocket.ready = true;
  const foe = put(g, 'enemy', 'elite', 'reserve', 0); foe.def = 6; foe.maxDef = 6;
  g.useAbility('player', rocket.uid, 'aoe');
  g.skipPending('player');
  ok(foe.def === 3, '跳过【群伤】时自动选择敌方有单位的战线');
}
{
  const g = fresh('eagle', 'bear');
  const rocket = put(g, 'player', 'rocket', 'hq', 0); rocket.ready = true;
  const fuel = g.S('player').f;
  g.useAbility('player', rocket.uid, 'aoe');
  g.skipPending('player');
  ok(g.state.pending === null && g.S('player').f === fuel && !rocket.acted,
    '敌方两条战线均空时跳过【群伤】不扣油费且不消耗行动');
}
{
  const g = fresh('eagle', 'bear');
  const k = put(g, 'player', 'elite', 'front', 0); k.ready = true; k.atk = 9;
  const v = put(g, 'enemy', 'rifle', 'front', 0); v.def = 1; v.maxDef = 1;
  g.attack('player', k.uid, { kind: 'unit', uid: v.uid });
  ok(g.S('player').p === 1, '主动攻击击杀敌方单位获得 1P');
  const p1 = g.S('player').p;
  const junk = put(g, 'enemy', 'rifle', 'front', 2);
  g.destroy(junk);
  ok(g.S('player').p === p1, '非攻击 / 技能 / 反击的击杀不获得研发点');
}
{
  const g = fresh('eagle', 'bear');
  const rocket = put(g, 'player', 'rocket', 'hq', 1); rocket.ready = true;
  const foe2 = put(g, 'enemy', 'rifle', 'front', 3); foe2.def = 1; foe2.maxDef = 1;
  const p2 = g.S('player').p;
  g.useAbility('player', rocket.uid, 'aoe');
  g.choose('player', 'enemy_front');
  ok(g.S('player').p === p2 + 1, '技能（【群伤】）击杀敌方单位获得 1P');
}
{
  const g = fresh('eagle', 'bear');
  const intruder = g.makeUnit('enemy', D.buildCard('bear', 'rifle'));
  g.placeUnit(intruder, 'player', 'front', 0);
  const eng = put(g, 'player', 'engineer', 'reserve', 0);
  g.onDeploy('player', eng);
  const opts = ((g.state.pending && g.state.pending.options) || []).map(o => o.id);
  ok(g.state.pending && opts.indexOf('trap') < 0 && opts.indexOf('heal') >= 0,
    '工程兵在我方前线被占时仍触发部署，但无陷阱选项（改为修复总部）');
  g.state.pending = null;
}
{
  /* 工程兵 1.5：赋予【反坦】【机动】【防空】扩展至战场任意友方单位 */
  const g = fresh('eagle', 'bear');
  const tank = put(g, 'player', 'mtank', 'front', 0);
  const rifle = put(g, 'player', 'rifle', 'front', 1);
  const inf = put(g, 'player', 'elite', 'front', 2);
  const eng = put(g, 'player', 'engineer', 'reserve', 0);
  g.onDeploy('player', eng);
  const ids = ((g.state.pending && g.state.pending.options) || []).map(o => o.id);
  ok(ids.indexOf('grant_at') >= 0 && ids.indexOf('grant_maneuver') >= 0 &&
    ids.indexOf('grant_antiair') >= 0 && ids.indexOf('fortify') >= 0,
  '工程兵提供赋予【反坦】【机动】【防空】与增固单位选项');
  g.choose('player', 'grant_at', tank.uid);
  ok(g.hasTag(tank, 'at'), '工程兵可为战场上的非普通步兵单位赋予【反坦】');
  const eng2 = put(g, 'player', 'engineer', 'reserve', 1);
  g.onDeploy('player', eng2);
  g.choose('player', 'grant_maneuver', inf.uid);
  ok(g.hasTag(inf, 'maneuver') && inf.cat === 'infantry', '赋予【机动】不再把步兵转换为机动步兵');
  const eng3 = put(g, 'player', 'engineer', 'reserve', 2);
  g.onDeploy('player', eng3);
  g.choose('player', 'grant_antiair', tank.uid);
  ok(g.hasTag(tank, 'antiair'), '工程兵可为战场上任意友方单位赋予【防空】');
}
{
  /* 增固单位：重甲 / 伪装迷彩 / 隐蔽 / +1ATK+1DEF */
  const g = fresh('eagle', 'bear');
  const tank = put(g, 'player', 'mtank', 'front', 0);
  const rifle = put(g, 'player', 'rifle', 'front', 1);
  let eng = put(g, 'player', 'engineer', 'reserve', 0);
  g.onDeploy('player', eng);
  g.choose('player', 'fortify');
  ok(g.state.pending && g.state.pending.kind === 'engineer_fortify' &&
    (g.state.pending.options || []).length === 4,
  '增固单位提供重甲 / 伪装迷彩 / 隐蔽 / 强化 4 项效果');
  g.choose('player', 'armor_heavy', tank.uid);
  ok(tank.heavyArmor === 2, '增固：坦克重甲 +1（中型装甲 1 → 2）');

  eng = put(g, 'player', 'engineer', 'reserve', 1);
  g.onDeploy('player', eng);
  g.choose('player', 'fortify');
  g.choose('player', 'armor_camo', tank.uid);
  ok(g.hasTag(tank, 'camo'), '增固：友方坦克获得【伪装迷彩】');

  eng = put(g, 'player', 'engineer', 'reserve', 2);
  g.onDeploy('player', eng);
  g.choose('player', 'fortify');
  g.choose('player', 'infantry_stealth', rifle.uid);
  ok(g.hasTag(rifle, 'stealth'), '增固：友方步兵获得【隐蔽】');

  const atk0 = rifle.atk, def0 = rifle.def;
  eng = put(g, 'player', 'engineer', 'reserve', 3);
  g.onDeploy('player', eng);
  g.choose('player', 'fortify');
  g.choose('player', 'infantry_stats', rifle.uid);
  ok(rifle.atk === atk0 + 1 && rifle.def === def0 + 1 && rifle.maxDef === def0 + 1,
    '增固：友方步兵获得 +1ATK、+1DEF（防御上限同步提升）');
}
{
  /* 伪装迷彩：重坦与研发装甲单位必定携带，并免疫总部线反坦拦截 */
  D.FACTION_ORDER.forEach(fid => {
    ok(D.buildCard(fid, 'htank').tags.indexOf('camo') >= 0,
      D.FACTIONS[fid].name + '重型装甲必定携带【伪装迷彩】');
    const armorResearch = D.getResearchProjects(fid).filter(c => c.cat === 'armor');
    ok(armorResearch.every(c => c.tags.indexOf('camo') >= 0),
      D.FACTIONS[fid].name + '全部研发装甲单位携带【伪装迷彩】');
  });
  const g = fresh('eagle', 'bear');
  const gun = put(g, 'player', 'atgun', 'hq', 0); gun.ready = true;
  const tank = put(g, 'enemy', 'htank', 'front', 0); tank.ready = true;
  const def0 = tank.def;
  g.armorReact('enemy', tank);
  ok(tank.def === def0 && gun.interceptTurn !== g.state.turn,
    '【伪装迷彩】坦克不会被敌方总部线【反坦】陆军拦截');
  const plain = put(g, 'enemy', 'mtank', 'front', 1); plain.ready = true;
  g.armorReact('enemy', plain);
  ok(plain.def < plain.maxDef, '无【伪装迷彩】的装甲仍会被总部线【反坦】拦截');
  const target = put(g, 'player', 'rifle', 'front', 2);
  const pv = g.previewAttack('enemy', tank, { kind: 'unit', uid: target.uid });
  ok(pv && pv.atIntercept === 0, '战前预判对【伪装迷彩】单位不再显示反坦拦截风险');
}
{
  /* 每 3 个己方回合将 1 张工程兵加入特色陆军手牌 */
  const g = fresh('eagle', 'bear');
  g.S('player').hand = [];
  g.startTurn('player'); // 第 3 个己方回合
  ok(g.S('player').hand.filter(c => c.typeId === 'engineer').length === 1,
    '第 3 个己方回合额外获得 1 张工程兵');
}
{
  /* AI：依据场上情况选择不同工程兵效果 */
  const g1 = fresh('eagle', 'bear');
  put(g1, 'player', 'rifle', 'front', 0);
  put(g1, 'enemy', 'fighter', 'hq', 0);
  const e1 = put(g1, 'player', 'engineer', 'reserve', 0);
  g1.onDeploy('player', e1);
  const a1 = AI.resolvePending(g1, 'player', 'hard');
  ok(a1 && a1.type === 'choose' && a1.optionId === 'grant_antiair',
    'AI 面对敌方空军且缺少防空时选择赋予【防空】');

  const g2 = fresh('eagle', 'bear');
  put(g2, 'player', 'rifle', 'front', 0);
  put(g2, 'enemy', 'mtank', 'front', 0);
  const e2 = put(g2, 'player', 'engineer', 'reserve', 0);
  g2.onDeploy('player', e2);
  const a2 = AI.resolvePending(g2, 'player', 'normal');
  ok(a2 && a2.type === 'choose' && a2.optionId === 'grant_at',
    'AI 面对敌方装甲且缺少反坦时选择赋予【反坦】');

  const g3 = fresh('eagle', 'bear');
  const tank3 = put(g3, 'player', 'mtank', 'front', 0);
  put(g3, 'enemy', 'atgun', 'hq', 0);
  const e3 = put(g3, 'player', 'engineer', 'reserve', 0);
  g3.onDeploy('player', e3);
  const a3 = AI.resolvePending(g3, 'player', 'hard');
  ok(a3 && a3.optionId === 'fortify', 'AI 面对敌方总部线反坦时选择增固单位');
  g3.choose('player', a3.optionId);
  const a3b = AI.resolvePending(g3, 'player', 'hard');
  ok(a3b && a3b.optionId === 'armor_camo', 'AI 增固时优先为坦克选择【伪装迷彩】');
  g3.choose('player', a3b.optionId, a3b.targetUid);
  ok(g3.hasTag(tank3, 'camo'), 'AI 的增固选择可正常结算');
}
{
  const g = fresh('finland', 'bear');
  const fin = put(g, 'player', 'rifle', 'front', 0); fin.ready = true; fin.atk = 9;
  const tank = put(g, 'enemy', 'mtank', 'front', 0); tank.def = 2; tank.maxDef = 2;
  const n0 = g.nonRifleHandCount('player');
  g.attack('player', fin.uid, { kind: 'unit', uid: tank.uid });
  ok(g.nonRifleHandCount('player') === n0 + 1, '【收缴】消灭敌方单位后复制其卡牌加入手牌');
}
{
  const g = fresh('italy', 'lion');
  g.S('player').aid = 'eagle';
  const c = D.buildCard('italy', 'lend_inf'); c.uid = g.newUid(); g.S('player').hand.push(c);
  g.deploy('player', c.uid, { owner: 'player', row: 'reserve', idx: 0 });
  const p = g.state.pending;
  ok(p && p.kind === 'lease' && p.cards.length === 3, '【租借】部署后从援助国征调 3 张同类兵种');
  const before = g.nonRifleHandCount('player');
  g.choose('player', '0');
  ok(g.nonRifleHandCount('player') === before + 1, '【租借】三选一后装备加入特色手牌');
}
{
  ok(D.AID_FACTIONS.length === 4 && D.aidCandidates('italy').every(id => D.FACTIONS[id].bloc === 'axis') &&
    D.aidCandidates('italy').indexOf('italy') < 0, '意大利援助国候选均为轴心国且不含本国');
  ok(D.FACTION_ORDER.every(fid => (D.RESEARCH[fid] || []).length === 4 && D.getResearchProjects(fid).some(c => c.pCost === 16)),
    '全部 10 个阵营均提供 4P / 8P / 12P / 16P 四档研发');
  const g = fresh('italy', 'france');
  g.S('player').p = 16; g.S('player').hand = [];
  const card = g.research('player', 'italy_rd4');
  ok(card.pCost === 16 && card.name === '维内托级战列舰', '意大利 16P 研发可正常研发并加入手牌');
}
{
  [['italy', 0, 4, 0, ['guerrilla', 'assault']], ['france', 1, 3, 0, ['cover']],
    ['romania', 2, 2, 0, []], ['finland', 3, 1, 1, ['collection']]].forEach(e => {
    const c = D.buildCard(e[0], 'rifle');
    const tagsOk = e[4].every(tag => c.tags.indexOf(tag) >= 0);
    ok(c.atk === e[1] && c.def === e[2] && c.fuel === e[3] && tagsOk,
      D.FACTIONS[e[0]].name + ' 0F 初始步兵为 ' + e[1] + '/' + e[2] + '/' + e[3] +
      (e[4].length ? e[4].map(tag => '【' + D.KEYWORDS[tag].n + '】').join('') : ''));
  });
}

{
  /* 【租借】扩充：四个援助阵营的特色步兵获得【租借】 */
  const leaseFactions = ['italy', 'france', 'romania', 'finland'];
  const leaseTypes = ['elite', 'commando', 'hmg', 'sniper'];
  ok(leaseFactions.every(fid => leaseTypes.every(t => D.buildCard(fid, t).tags.indexOf('lease') >= 0)),
    '意大利/法国/罗马尼亚/芬兰的精锐、突击、重机枪与狙击单位均拥有【租借】');
}
{
  /* AI：0F 填线判定与攻防姿态切换 */
  const g = fresh('eagle', 'bear');
  ok(AI.isFillCard(D.buildCard('eagle', 'rifle')) && !AI.isFillCard(D.buildCard('eagle', 'elite')),
    'AI 将 0F 普通步兵识别为填线单位，特色步兵不视为填线');
  ok(AI.assessPosture(g, 'player') === 'defend', 'AI 在兵力空虚时选择防守姿态');
  put(g, 'player', 'htank', 'front', 2);
  put(g, 'player', 'mtank', 'front', 3);
  g.S('enemy').hp = 10;
  ok(AI.assessPosture(g, 'player') === 'attack', 'AI 在兵力占优且敌方总部受损时切换进攻姿态');
}
{
  /* AI 第一回合：即使手中有特色单位，也会先用 0F 填线步兵补预备线 */
  const g = fresh('eagle', 'bear');
  const rifle = D.buildCard('eagle', 'rifle');
  const elite = D.buildCard('eagle', 'elite');
  rifle.uid = g.newUid(); elite.uid = g.newUid();
  g.prepareCard('player', rifle); g.prepareCard('player', elite);
  g.S('player').hand = [rifle, elite];
  const act = AI.next(g, 'player', 'normal');
  const card = act && act.type === 'deploy' ? g.S('player').hand.find(c => c.uid === act.cardUid) : null;
  ok(card && card.typeId === 'rifle' && act.target.row === 'reserve',
    'AI 在预备线为空时优先部署 0F 填线步兵补线');
}

console.log('\n最终结果: ' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
