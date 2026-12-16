/* =============================================================
 *  《战斗序列：战线 ORDER OF BATTLE: FRONTLINES》AI 对手
 *  next(game, side, difficulty) -> 一个动作 | null（含战术卡 / 前后换位）
 * ============================================================= */
(function (root) {
  'use strict';

  const D = root.CardData;
  const HAND_MAX = (root.Engine && root.Engine.HAND_MAX) || 12;

  const DIFF = {
    easy: { attackBias: 1.4, deployKeep: 0, moveChance: 0.55, ability: 0.5 },
    normal: { attackBias: 0.6, deployKeep: 1, moveChance: 0.85, ability: 0.85 },
    hard: { attackBias: 0.15, deployKeep: 1, moveChance: 1, ability: 1 }
  };

  function value(u) {
    if (!u) return 0;
    let v = u.atk * 1.25 + u.def;
    if (u.tags.indexOf('cover') >= 0) v += 2;
    if (u.tags.indexOf('at') >= 0) v += 1.5;
    if (u.tags.indexOf('maneuver') >= 0) v += 1;
    if (u.tags.indexOf('aoe') >= 0) v += 3;
    if (u.tags.indexOf('tankhunt') >= 0) v += 2;
    if (u.tags.indexOf('stealth') >= 0) v += 1.5;
    if (u.tags.indexOf('antipersonnel') >= 0) v += 1.5;
    if (u.tags.indexOf('antiair') >= 0) v += 1.2;
    if (u.tags.indexOf('ambush') >= 0) v += 2;
    if (u.heavyArmor) v += u.heavyArmor * 1.4;
    return v;
  }

  function tag(u, t) { return u && u.tags.indexOf(t) >= 0; }

  function airInRoster(faction) {
    const f = D.FACTIONS[faction];
    if (!f) return 0;
    return f.roster.reduce((s, e) => {
      const u = D.UNIT_TYPES[e[0]];
      return s + (u && u.cat === 'air' ? e[1] : 0);
    }, 0);
  }

  /* ---------------- 部署 ---------------- */
  function canDeployTo(game, side, card) {
    return game.deployRows(side, card);
  }

  function pickDeployCell(game, side, card, rows) {
    // 优先：预备线 > 总部线
    const order = { reserve: 0, hq: 1 };
    rows = rows.slice().sort((a, b) => ((order[a.row] || 0) - (order[b.row] || 0)) || (a.idx - b.idx));
    if (card.navy === 'support') return rows[0];
    // 装甲/机械化尽量靠中间，便于协同；步兵随意
    if (card.cat === 'armor' || card.cat === 'mobinf') {
      const mid = rows.slice().sort((a, b) => Math.abs(a.idx - 2.5) - Math.abs(b.idx - 2.5));
      return mid[0];
    }
    return rows[0];
  }

  function shouldPlaySupport(game, side, card, diff) {
    const st = game.state;
    const enemy = game.other(side);
    const enemyUnits = game.unitsOf(enemy);
    const S = game.S(side);
    const own = game.S(side);
    switch (card.effect) {
      case 'sweep': {
        const front = game.unitsOnBoardArea(enemy, 'front').filter(u => u.side === enemy).length;
        const reserve = game.unitsOnBoardArea(enemy, 'reserve').filter(u => u.side === enemy).length;
        return front + reserve >= 3 || (front >= 2 && S.f >= 8);
      }
      case 'kill_aa':
        return enemyUnits.some(u => u.navy === 'aa') && own.airCap > 0;
      case 'jam':
        return enemyUnits.length >= 4;
      case 'airwing':
        return game.countAir(side) < 3 && game.unitsOf(enemy).length >= 3;
      case 'production':
        return S.hand.length >= 5 || game.state.turnOf[side] >= 5;
      case 'dockyard':
        return game.state.turnOf[side] <= 8 && S.fCapBonus < 4;
      case 'snipe':
        return enemyUnits.some(u => value(u) >= 9);
      case 'kill_support':
        return enemyUnits.some(u => u.navy === 'support');
      case 'annihilate': {
        const invaders = game.unitsOf(enemy).filter(u => u.pos.owner === side);
        return invaders.length > 0;
      }
      case 'illustrious': {
        const enemyAA = enemyUnits.filter(u => tag(u, 'antiair') || u.navy === 'aa').length;
        return enemyAA >= 1 || game.countAir(side) <= 4;
      }
      case 'missouri': {
        const heavy = enemyUnits.filter(u => (u.pos.row === 'front' || u.pos.row === 'reserve') && (u.cat === 'armor' || u.cat === 'artillery')).length;
        return heavy >= 1 || S.hand.length <= 6;
      }
      case 'hundred_regiments': {
        return enemyUnits.filter(u => u.pos.row === 'front' || u.pos.row === 'reserve').length >= 2 || game.unitsOf(side).length <= 6;
      }
      default:
        return false;
    }
  }

  /* ---------------- 研发 ---------------- */
  function chooseResearch(game, side, diff) {
    const S = game.S(side);
    if (S.p < 4 || game.nonRifleHandCount(side) >= HAND_MAX) return null;
    const projects = D.getResearchProjects(S.faction);
    if (!projects.length) return null;

    // 根据当前 F 槽位与难度决定是立刻研发 4P 还是攒 8P/12P
    const cap = game.fCap(side);
    const affordable = projects.filter(p => game.canResearch(side, p.typeId));
    if (!affordable.length) return null;

    // 优先选高阶可研发且近期能打得出的项目
    const sorted = affordable.slice().sort((a, b) => b.pCost - a.pCost);
    for (const p of sorted) {
      if (p.pCost === 12) return { type: 'research', typeId: p.typeId };
      if (p.pCost === 8 && (cap >= 7 || S.p >= 10 || diff === 'easy')) return { type: 'research', typeId: p.typeId };
      if (p.pCost === 4) {
        // 如果已经到了后期且手里 P 接近 8，精锐难度会稍微攒一下
        if (diff === 'hard' && cap >= 8 && S.p >= 6 && S.p < 8) continue;
        return { type: 'research', typeId: p.typeId };
      }
    }
    return null;
  }

  /* ---------------- 战术卡 ---------------- */
  function chooseTactic(game, side, diff) {
    if (!game.canActivateTactic(side)) return null;
    const t = game.S(side).tactic;
    if (!t) return null;
    const affected = game.unitsOf(side).filter(u => game.tacticMatchesUnit(u, t.effect));
    const ready = affected.filter(u => u.ready && !u.acted && !u.suppressed);
    if (!ready.length) return null;
    const actionable = ready.filter(u => game.fuelCost(side, u) <= game.S(side).f &&
      (game.canAttack(u) || game.legalMoves(side, u).length));
    if (!actionable.length) return null;
    // 至少两单位受益，或单个单位本次行动油费≥2时才有发动价值
    if (ready.length < 2 && (ready[0].fuel < 2) && !(t.effect.strive || t.effect.atk)) return null;
    if (diff === 'easy' && game.rand() < 0.25) return null;
    return { type: 'tactic' };
  }

  function chooseDeploy(game, side, diff) {
    const S = game.S(side);
    if (S.flags.noDeploy) return null;
    const d = DIFF[diff] || DIFF.normal;
    const playable = S.hand.filter(c => c.cost <= S.f);

    // 海军支援（会结束回合）
    const support = playable.filter(c => c.navy === 'support');
    if (support.length && game.state.turnOf[side] >= 2) {
      for (const c of support) {
        if (shouldPlaySupport(game, side, c, diff) && (diff !== 'easy' || game.rand() < 0.5)) {
          const rows = game.deployRows(side, c);
          if (rows.length) return { type: 'deploy', cardUid: c.uid, target: rows[0] };
        }
      }
    }

    const keep = d.deployKeep + (S.hand.length > 6 ? -1 : 0);
    const normal = playable.filter(c => c.cat !== 'navy');
    // 防空海军在敌方有空军时可用；炮击型海军随时优先部署
    const aaNavy = playable.filter(c => c.navy === 'aa' && game.unitsOf(game.other(side)).some(u => u.cat === 'air'));
    const shellNavy = playable.filter(c => c.navy === 'shell');

    let pool = normal.concat(aaNavy).concat(shellNavy);
    if (!pool.length) return null;

    // 便宜且属性高者优先，同时为行动保留油费
    pool = pool.filter(c => S.f - c.cost >= 0);
    const readyUnits = game.unitsOf(side).filter(u => u.ready && !u.acted && !u.suppressed);
    const reserveF = Math.min(6, Math.ceil(readyUnits.length * 1.2));
    const enemyId = game.other(side);
    const airThreat = game.unitsOf(enemyId).filter(u => u.cat === 'air').length + airInRoster(game.S(enemyId).faction) * 0.5;
    const scored = pool.map(c => {
      let s = (c.atk + c.def + 1) / (c.cost + 1.5);
      if (c.cat === 'air') s *= (game.airBlocked(side) ? 0.15 : 1.15);
      if (c.typeId === 'aagun' || c.typeId === 'aainf' || c.typeId === 'aatank') s *= airThreat >= 2 ? 1.65 : 0.75;
      if (c.navy === 'shell') s += 4.0;
      if (game.state.turnOf[side] <= 3 && c.cost >= 6) s *= 0.25;
      s += game.rand() * 0.35;
      return { c, s };
    }).sort((a, b) => b.s - a.s);

    for (const item of scored) {
      const c = item.c;
      // 保留燃料：不把行动油费花光
      if (S.f - c.cost < reserveF && S.hand.length < 9) continue;
      if (S.f - c.cost < 1 && game.state.turnOf[side] > 2 && S.hand.length < 9) continue;
      const rows = canDeployTo(game, side, c);
      if (!rows.length) continue;
      return { type: 'deploy', cardUid: c.uid, target: pickDeployCell(game, side, c, rows) };
    }
    return null;
  }

  /* ---------------- 攻击 ---------------- */
  function attackScore(game, side, a, target) {
    const enemy = game.other(side);
    // 使用引擎顺序预览，避免 AI 与 UI 各自重复一套拦截/减伤规则。
    const preview = game.previewAttack(side, a, target);
    if (!preview || preview.prevented) return -100 - value(a);
    if (target.kind === 'hq') {
      const hp = game.S(enemy).hp;
      return preview.dmg >= hp ? 1000 : 4 + preview.dmg * 0.6 - (preview.willDie ? value(a) : 0);
    }
    const d = game.findUnit(enemy, target.uid);
    if (!d) return -99;
    const dmg = preview.dmg;
    const kills = preview.kills && !tag(d, 'guerrilla');
    const stealthSnipe = preview.stealthSafe;
    const dies = preview.willDie;
    let s = 0;
    if (kills) s += 4 + value(d) * 0.45;
    else s += 1.2 + Math.min(dmg, d.def) / Math.max(1, d.def) * 2;
    if (stealthSnipe) s += 2.2;
    if (tag(a, 'antipersonnel')) s += 1.0;
    // 反击风险：若击杀目标，仍有 50% 几率同归于尽；若未击杀，则必定吃反击
    // 必死与 50% 同归于尽分别计价；先手损耗已经计入预览剩余耐久。
    if (dies || preview.mutual50) s -= (dies ? 1 : 0.5) * (3 + value(a) * 0.45);
    if (!kills && !dies) s += 0.5;
    // 优先击杀关键单位
    if (kills && (tag(d, 'cover') || tag(d, 'aoe'))) s += 2;
    if (kills && d.cat === 'armor') s += 1;
    if (kills && tag(d, 'blockair')) s += 3;
    // 突入我方纵深的敌军必须优先清除
    if (d.pos.owner === side) s += 4.5;
    const preLoss = preview.aaRisk + preview.atIntercept + preview.atFirst + (preview.ambushFirst || 0);
    if (preLoss > 0) s -= 1.2 + Math.min(preLoss, a.def) / Math.max(1, a.def);
    if (preview.willSluggish) s += 0.8;
    return s;
  }

  function bestAttack(game, side, diff) {
    const d = DIFF[diff] || DIFF.normal;
    const enemy = game.other(side);
    const S = game.S(side);
    let best = null;
    for (const a of game.unitsOf(side)) {
      if (!game.canAttack(a)) continue;
      if (game.fuelCost(side, a) > S.f) continue;
      const legal = game.legalTargets(side, a);
      const candidates = [];
      if (legal.hq) candidates.push({ kind: 'hq' });
      legal.units.forEach(u => candidates.push({ kind: 'unit', uid: u.uid }));
      for (const t of candidates) {
        const s = attackScore(game, side, a, t);
        if (!best || s > best.s) best = { s, unitUid: a.uid, target: t };
      }
    }
    if (!best) return null;
    if (best.s < d.attackBias) return null;
    if (diff === 'easy' && game.rand() < 0.25) return null;
    return { type: 'attack', unitUid: best.unitUid, target: best.target };
  }

  /* ---------------- 移动 ---------------- */
  function hasGoodAttack(game, side, u) {
    if (!game.canAttack(u)) return false;
    if (game.fuelCost(side, u) > game.S(side).f) return false;
    const legal = game.legalTargets(side, u);
    if (legal.hq && attackScore(game, side, u, { kind: 'hq' }) >= 3) return true;
    return legal.units.some(d => attackScore(game, side, u, { kind: 'unit', uid: d.uid }) >= 3);
  }

  function bestMove(game, side, diff) {
    const d = DIFF[diff] || DIFF.normal;
    const S = game.S(side);
    const enemy = game.other(side);
    let best = null;
    for (const u of game.unitsOf(side)) {
      if (!u.ready || u.acted || u.suppressed || u.moved || u.sluggish) continue;
      if (game.fuelCost(side, u) > S.f) continue;
      if (hasGoodAttack(game, side, u)) continue;
      const moves = game.legalMoves(side, u);
      if (!moves.length) continue;
      for (const m of moves) {
        let s = 0;
        if (m.owner === enemy && m.row === 'front') s += u.cat === 'armor' ? 4 : 3.5;   // 突入敌方前线
        else if (m.owner === enemy && m.row === 'reserve') s += 6;                        // 突破到预备线
        else if (m.owner === side && m.row === 'front') s += 2.2;                          // 推进前线
        else if (m.owner === side && m.row === 'reserve' && u.pos.row === 'hq') s += 2.0;  // 总部线部队开赴战场
        else if (m.owner === side && m.row === 'reserve') s -= 1.5;                        // 后撤
        else s += 0.4;
        // 移动后能否攻击
        s += 0.15 * (u.atk + u.def);
        if (!best || s > best.s) best = { s, unitUid: u.uid, target: m };
      }
    }
    if (!best) return null;
    if (best.s < 0.8) return null;
    if (diff === 'easy' && game.rand() > d.moveChance) return null;
    return { type: 'move', unitUid: best.unitUid, target: best.target };
  }

  /* ---------------- 前后/左右换位 ---------------- */
  function bestSwap(game, side, diff) {
    const S = game.S(side);
    if (S.lastSwapTurn && S.lastSwapTurn === game.state.turnOf[side]) return null;
    let best = null;
    for (const u of game.unitsOf(side)) {
      if (!u.ready || u.acted || u.moved || u.suppressed || u.sluggish) continue;
      if (game.fuelCost(side, u) > S.f) continue;
      for (const s of game.legalSwaps(side, u)) {
        const v = game.findUnit(side, s.uid);
        if (!v) continue;
        let score = 0;
        if (u.pos.row === 'front' && s.row === 'reserve') {
          // 残血单位后撤
          score = u.def * 2 <= u.maxDef ? 3.2 : -1;
        } else if (u.pos.row === 'reserve' && s.row === 'front') {
          // 健康单位前推；不要把残血单位送到前线
          score = u.def * 2 > u.maxDef ? 2.6 : -2;
          if (v.def * 2 <= v.maxDef) score -= 2.5;
          if (u.cat === 'armor') score += 0.5;
        } else {
          // 左右调整：优先让非掩护单位站到掩护单位旁
          score = 0.2;
          if (tag(v, 'cover') && !tag(u, 'cover')) score += 1.4;
          if (tag(u, 'cover') && !tag(v, 'cover')) score += 0.6;
        }
        if (!best || score > best.s) best = { s: score, unitUid: u.uid, targetUid: v.uid };
      }
    }
    if (!best || best.s < 2) return null;
    if (diff === 'easy' && game.rand() < 0.35) return null;
    return { type: 'swap', unitUid: best.unitUid, targetUid: best.targetUid };
  }

  /* ---------------- 技能 ---------------- */
  function bestAbility(game, side, diff) {
    const d = DIFF[diff] || DIFF.normal;
    const enemy = game.other(side);
    const S = game.S(side);
    for (const u of game.unitsOf(side)) {
      const list = game.abilitiesOf ? game.abilitiesOf(u) : (game.abilityInfo(u) ? [game.abilityInfo(u)] : []);
      for (const info of list) {
        if (!game.canUseAbility(side, u, info.id)) continue;
        if (S.f < info.cost) continue;
        if (diff === 'easy' && game.rand() > d.ability) continue;

        if (info.id === 'strafe') {
          const victims = game.unitsOf(enemy).filter(x =>
            x.pos && x.pos.row === 'front' && (x.cat === 'infantry' || x.cat === 'mobinf') && !x.suppressed && !tag(x, 'stealth'));
          if (victims.length >= 2) return { type: 'ability', unitUid: u.uid, abilityId: 'strafe' };
        }
        if (info.id === 'airsup') {
          const heavy = game.unitsOf(enemy).filter(x => !x.atkZeroBy && x.atk >= 4);
          if (heavy.length) return { type: 'ability', unitUid: u.uid, abilityId: 'airsup' };
        }
        if (info.id === 'tankhunt') {
          const targets = game.unitsOf(enemy).filter(x => x.cat === 'armor');
          if (targets.length && diff !== 'easy') return { type: 'ability', unitUid: u.uid, abilityId: 'tankhunt' };
        }
        if (info.id === 'supply') {
          const targets = game.unitsOf(side).filter(x => x !== u && x.def < x.maxDef && value(x) >= 6 &&
            (x.cat === 'infantry' || x.cat === 'armor' || x.cat === 'mobinf' || x.cat === 'artillery'));
          if (targets.length) return { type: 'ability', unitUid: u.uid, abilityId: 'supply' };
        }
        if (info.id === 'aoe') {
          const f = game.unitsOnBoardArea(enemy, 'front').filter(x => x.side === enemy).length;
          const r = game.unitsOnBoardArea(enemy, 'reserve').filter(x => x.side === enemy).length;
          if (Math.max(f, r) >= 2 && S.f >= info.cost) return { type: 'ability', unitUid: u.uid, abilityId: 'aoe' };
        }
      }
    }
    return null;
  }

  /* ---------------- 处理待选项 ---------------- */
  function resolvePending(game, side, diff) {
    const p = game.state.pending;
    const enemy = game.other(side);
    if (!p) return null;

    switch (p.kind) {
      case 'at_inf': {
        const targets = (p.targets || []).map(id => game.findUnit(enemy, id)).filter(Boolean);
        if (!targets.length) return { type: 'choose', optionId: 'skip' };
        targets.sort((a, b) => value(b) - value(a));
        return { type: 'choose', optionId: targets[0].uid };
      }
      case 'at_gun': {
        const gun = game.findUnit(side, p.unitUid);
        const targets = (p.targets || []).map(id => game.findUnit(enemy, id)).filter(Boolean);
        if (!targets.length || !gun) return { type: 'choose', optionId: 'skip' };
        targets.sort((a, b) => value(b) - value(a));
        for (const t of targets) {
          const killsTarget = gun.atk >= t.def;
          const dies = t.atk >= gun.def;
          if (killsTarget && !dies) return { type: 'choose', optionId: t.uid };
          if (killsTarget && dies && value(t) > value(gun)) return { type: 'choose', optionId: t.uid };
        }
        return { type: 'choose', optionId: 'skip' };
      }
      case 'engineer': {
        const damaged = game.unitsOf(side).filter(x => x.cat === 'armor' || (x.cat === 'mobinf' && x.mech)).filter(x => x.def < x.maxDef);
        const rifles = game.unitsOf(side).filter(x => x.typeId === 'rifle');
        const armorOnBoard = game.unitsOf(side).filter(x => x.cat === 'armor').length;
        if (damaged.length && armorOnBoard >= 2) {
          damaged.sort((a, b) => value(b) - value(a));
          return { type: 'choose', optionId: 'repair', targetUid: damaged[0].uid };
        }
        if (rifles.length && diff !== 'easy') {
          rifles.sort((a, b) => b.def - a.def);
          return { type: 'choose', optionId: 'upgrade', targetUid: rifles[0].uid };
        }
        if (game.S(side).hand.length && diff !== 'easy') {
          return { type: 'choose', optionId: 'trap' };
        }
        const r2 = game.unitsOf(side).filter(x => x.typeId === 'rifle');
        if (r2.length) return { type: 'choose', optionId: 'grant_at', targetUid: r2[0].uid };
        return { type: 'choose', optionId: 'trap' };
      }
      case 'engineer_trap': {
        const armor = game.unitsOf(enemy).filter(u => u.cat === 'armor').length;
        const inf = game.unitsOf(enemy).filter(u => u.cat === 'infantry' || u.cat === 'mobinf').length;
        let pick = p.picks[0];
        const has = k => p.picks.indexOf(k) >= 0;
        if (has('mine_at') && armor >= 2) pick = 'mine_at';
        else if (has('mine_ap') && inf >= 2) pick = 'mine_ap';
        else if (has('ditch') && armor >= 1) pick = 'ditch';
        else if (has('wire') && inf >= 1) pick = 'wire';
        else pick = p.picks[Math.floor(game.rand() * p.picks.length)];
        return { type: 'choose', optionId: pick };
      }
      case 'repair': {
        const targets = (p.targets || []).map(id => game.findUnit(side, id)).filter(Boolean);
        if (!targets.length) return { type: 'choose', optionId: 'skip' };
        targets.sort((a, b) => (b.maxDef - b.def) * value(b) - (a.maxDef - a.def) * value(a));
        return { type: 'choose', optionId: targets[0].uid };
      }
      case 'tankhunt': {
        const targets = (p.targets || []).map(id => game.findUnit(enemy, id)).filter(Boolean);
        if (!targets.length) return { type: 'choose', optionId: 'skip' };
        targets.sort((a, b) => value(b) - value(a));
        return { type: 'choose', optionId: targets[0].uid };
      }
      case 'supply': {
        const targets = (p.targets || []).map(id => game.findUnit(side, id)).filter(Boolean);
        if (!targets.length) return { type: 'choose', optionId: 'skip' };
        targets.sort((a, b) => (b.maxDef - b.def) * value(b) - (a.maxDef - a.def) * value(a));
        return { type: 'choose', optionId: targets[0].uid };
      }
      case 'aoe':
      case 'sweep': {
        const f = game.unitsOnBoardArea(enemy, 'front').filter(x => x.side === enemy).reduce((s, u) => s + value(u), 0);
        const r = game.unitsOnBoardArea(enemy, 'reserve').filter(x => x.side === enemy).reduce((s, u) => s + value(u), 0);
        return { type: 'choose', optionId: f >= r ? 'front' : 'reserve' };
      }
      case 'snipe':
      case 'suppress_inf':
      case 'airsup': {
        const targets = (p.targets || []).map(id => game.findUnit(enemy, id)).filter(Boolean);
        if (!targets.length) return { type: 'choose', optionId: 'skip' };
        targets.sort((a, b) => (p.kind === 'airsup' ? b.atk - a.atk : value(b) - value(a)));
        return { type: 'choose', optionId: targets[0].uid };
      }
      default:
        return null;
    }
  }

  /* ---------------- 主入口 ---------------- */
  function next(game, side, diff) {
    const st = game.state;
    if (st.over) return null;
    if (st.active !== side) return null;
    if (st.pending) return resolvePending(game, side, diff);

    const a0 = chooseResearch(game, side, diff);
    if (a0) return a0;
    const aT = chooseTactic(game, side, diff);
    if (aT) return aT;
    const a1 = chooseDeploy(game, side, diff);
    if (a1) return a1;
    const a2 = bestAbility(game, side, diff);
    if (a2) return a2;
    const a3 = bestAttack(game, side, diff);
    if (a3) return a3;
    const aSwap = bestSwap(game, side, diff);
    if (aSwap) return aSwap;
    const a4 = bestMove(game, side, diff);
    if (a4) return a4;
    return { type: 'end' };
  }

  root.AI = { next, value, DIFF };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.AI;
})(typeof window !== 'undefined' ? window : globalThis);
