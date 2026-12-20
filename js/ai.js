/* =============================================================
 *  《战斗序列：战线 ORDER OF BATTLE: FRONTLINES》AI 对手
 *  强化版：将领评估 / 费用曲线 / 兵种克制 / 护航风险 / 技能与支援时机
 *  next(game, side, difficulty) -> 一个动作 | null
 * ============================================================= */
(function (root) {
  'use strict';

  const D = root.CardData;
  const HAND_MAX = (root.Engine && root.Engine.HAND_MAX) || 12;

  const DIFF = {
    easy: { attackBias: 0.9, deployKeep: 0, moveChance: 0.62, ability: 0.55, aggression: 0.85, greed: 0.2 },
    normal: { attackBias: 0.05, deployKeep: 1, moveChance: 1, ability: 1, aggression: 1.0, greed: 1.0 },
    hard: { attackBias: -0.35, deployKeep: 1.1, moveChance: 1, ability: 1, aggression: 1.18, greed: 1.35 }
  };

  function tag(u, t) { return !!(u && u.tags && u.tags.indexOf(t) >= 0); }
  function role(game, u) { return game.airRole ? game.airRole(u) : (u && u.role); }

  function value(u) {
    if (!u) return 0;
    let v = (u.atk || 0) * 1.35 + (u.maxDef || u.def || 0) * 1.15 + (u.fuel || 0) * 0.18;
    if (tag(u, 'cover')) v += 2.2;
    if (tag(u, 'at') || tag(u, 'air_at')) v += 1.5;
    if (tag(u, 'maneuver')) v += 1;
    if (tag(u, 'aoe')) v += 3;
    if (tag(u, 'tankhunt')) v += 2.4;
    if (tag(u, 'stealth')) v += 1.7;
    if (tag(u, 'camo')) v += 1.2;
    if (tag(u, 'antipersonnel')) v += 1.5;
    if (tag(u, 'antiair') || tag(u, 'air_antiair')) v += 1.3;
    if (tag(u, 'ambush')) v += 2.2;
    if (tag(u, 'strive')) v += 1.3;
    if (tag(u, 'escort')) v += 1.1;
    if (tag(u, 'selfdef')) v += (u.selfDef || 1) * 0.4;
    if (tag(u, 'blockair')) v += 2.6;
    if (tag(u, 'shelling')) v += 3.4;
    if (tag(u, 'supply') || tag(u, 'airsup')) v += 1.2;
    if (u.heavyArmor) v += u.heavyArmor * 1.5;
    if (u.cat === 'air') v += 1.4;
    if (u.cat === 'navy' && u.navy === 'support') v += 1.5;
    return v;
  }

  function airInRoster(faction) {
    const f = D.FACTIONS[faction];
    if (!f) return 0;
    return f.roster.reduce((s, e) => {
      const u = D.UNIT_TYPES[e[0]];
      return s + (u && u.cat === 'air' ? e[1] : 0);
    }, 0);
  }

  function unitCount(game, side, pred) {
    return game.unitsOf(side).filter(pred).length;
  }

  /* 0F 填线步兵：仅在无更合适特色陆军单位时用于填空 */
  function isFillCard(card) {
    return !!card && card.cost === 0 && card.cat === 'infantry' && card.typeId === 'rifle';
  }

  function fieldValue(game, side) {
    return game.unitsOf(side)
      .filter(u => u.pos && (u.pos.row === 'front' || u.pos.row === 'reserve'))
      .reduce((sum, u) => sum + value(u), 0);
  }

  function reserveCount(game, side) {
    return game.unitsOnBoardArea(side, 'reserve').filter(u => u.side === side).length;
  }

  function invaderUnits(game, side) {
    return game.unitsOf(game.other(side)).filter(u => u.pos && u.pos.owner === side);
  }

  /* 根据战线压力、兵力对比、总部耐久与入侵情况动态选择进攻 / 防守 */
  function assessPosture(game, side) {
    const enemy = game.other(side);
    const S = game.S(side), E = game.S(enemy);
    const ownField = fieldValue(game, side);
    const enemyField = fieldValue(game, enemy);
    const invader = game.unitsOf(enemy).filter(u => u.pos && u.pos.owner === side).length;
    const ownInvading = game.unitsOf(side).filter(u => u.pos && u.pos.owner === enemy).length;
    const ownFront = game.unitsOnBoardArea(side, 'front').filter(u => u.side === side).length;
    const enemyFront = game.unitsOnBoardArea(enemy, 'front').filter(u => u.side === enemy).length;
    const ownHp = Math.max(0, S.hp) / Math.max(1, S.maxHp);
    const enemyHp = Math.max(0, E.hp) / Math.max(1, E.maxHp);
    let score = (ownField - enemyField) / Math.max(8, ownField + enemyField);
    score += (ownHp - enemyHp) * 1.4;
    score += (ownFront - enemyFront) * 0.18;
    score += ownInvading * 0.45 - invader * 0.8;
    if (ownFront === 0) score -= 0.9;
    if (invader > 0) score -= invader * 0.5;
    if (E.hp <= 14) score += 0.55;
    if (S.hp <= 14) score -= 0.55;
    // 我方场面明显占优且总部安全时转为进攻，否则优先稳固防线
    return score >= 0.28 ? 'attack' : 'defend';
  }

  /* ---------------- 将领选择 ---------------- */
  function generalScore(game, side, general) {
    const S = game.S(side);
    const pool = S.deck.concat(S.hand);
    let score = 0;
    pool.forEach(card => {
      if (game.generalMatches(card, general.effect.filters)) {
        score += 0.8 + value(card) * 0.25;
        if (general.effect.striveBonus) score += (tag(card, 'strive') ? 1.2 : 0.8);
        if (general.effect.grantTags && general.effect.grantTags.indexOf('strive') >= 0) score += 1.1;
      }
    });
    return score;
  }

  function chooseGeneral(game, side, diff) {
    const list = game.generalList(side);
    if (!list.length) return null;
    const ranked = list.map(g => ({ id: g.id, s: generalScore(game, side, g) })).sort((a, b) => b.s - a.s);
    const pick = (diff === 'easy' && game.rand() < 0.35) ? ranked[Math.floor(game.rand() * ranked.length)] : ranked[0];
    return pick ? pick.id : null;
  }

  /* ---------------- 部署 ---------------- */
  function enemyPressure(game, side) {
    const enemy = game.other(side);
    return game.unitsOf(enemy).filter(u => u.pos && (u.pos.row === 'front' || u.pos.row === 'reserve')).length;
  }

  function deployScore(game, side, card, diff, posture) {
    const S = game.S(side);
    const enemy = game.other(side);
    const enemyUnits = game.unitsOf(enemy);
    const enemyArmor = enemyUnits.filter(u => u.cat === 'armor' || u.mech).length;
    const enemyAir = enemyUnits.filter(u => u.cat === 'air').length + airInRoster(game.S(enemy).faction) * 0.35;
    const ownAir = game.countAir(side);
    const invaders = invaderUnits(game, side);
    const threatened = invaders.length > 0;
    const mode = posture || 'defend';
    let s = (value(card) + 2) / (card.cost + 1.4);

    // 特色陆军优先：只有没有合适手牌时才轮到 0F 填线步兵
    const landUnit = card.cat === 'infantry' || card.cat === 'armor' || card.cat === 'mobinf';
    if (landUnit) s += 1.35;
    if (card.cat === 'artillery') s += 0.55;
    if (isFillCard(card)) s -= 9;

    if (card.cat === 'air') {
      s *= game.airBlocked(side) ? 0.08 : 1.22;
      if (enemyAir >= 2 && ownAir === 0) s += 1.2;
      if (unitCount(game, enemy, u => tag(u, 'antiair') || tag(u, 'air_antiair')) >= 2) s *= 0.62;
      if (mode === 'defend' && enemyAir < 2) s *= 0.72;
    }
    if (tag(card, 'antiair') || card.typeId === 'aagun' || card.typeId === 'aainf' || card.typeId === 'aatank') {
      s += enemyAir >= 1 ? 2.2 : 0.2;
    }
    if (tag(card, 'at') || tag(card, 'air_at')) s += enemyArmor >= 1 ? 1.5 : 0.2;
    if (card.navy === 'shell') s += mode === 'attack' ? 6.5 : 4.5;
    if (card.navy === 'aa') s += enemyAir >= 2 ? 2.8 : 0.3;
    if (card.cat === 'navy' && card.navy !== 'shell' && card.navy !== 'aa') s *= 0.62;
    if ((card.tags || []).indexOf('assault') >= 0) {
      if (mode === 'attack' && !game.unitAt(side, 'front', 2)) s += 2.0;
      else s += 0.5;
    }
    if (mode === 'attack') {
      if (tag(card, 'maneuver') || tag(card, 'strive') || tag(card, 'assault')) s += 0.85;
      if (tag(card, 'cover')) s += 0.35;
      if (card.cat === 'infantry' && card.cost >= 3) s += 0.55;
    } else {
      if (tag(card, 'cover') || tag(card, 'ambush') || tag(card, 'stealth')) s += 0.75;
      if (card.def >= 4) s += (card.def - 3) * 0.42;
      if (tag(card, 'maneuver') && card.cost >= 5) s -= 0.25;
    }
    if (card.cost <= 2) s += 0.5;
    if (game.state.turnOf[side] <= 2 && card.cost >= 7) s *= 0.55;
    if (S.hand.length >= 9) s += 1.0;
    if (threatened && (card.cat === 'infantry' || card.cat === 'mobinf' || card.cat === 'armor')) s += 1.0;
    if (threatened) {
      // 入侵敌军优先应对：反坦对装甲入侵、反人员/高攻对步兵入侵更有价值
      if ((tag(card, 'at') || tag(card, 'air_at')) && invaders.some(u => u.cat === 'armor' || u.mech)) s += 1.8;
      if (tag(card, 'antipersonnel') && invaders.some(u => u.cat === 'infantry' || u.cat === 'mobinf')) s += 1.1;
      if (tag(card, 'assault') || tag(card, 'maneuver')) s += 0.6;
      if (S.hp <= 18) s += 0.5;
    }
    if (diff === 'hard' && game.state.turnOf[side] <= 4 && card.cat === 'air') s += 0.5;
    s += game.rand() * (diff === 'easy' ? 1.2 : 0.28);
    return s;
  }

  function pickDeployCell(game, side, card, rows, posture) {
    const enemy = game.other(side);
    if (card.place === 'navy') return rows[0];
    if (card.place === 'air') {
      // 空军优先靠边，避免占用总部线中央的卫戍位置
      return rows.slice().sort((a, b) => Math.abs(b.idx - 3.5) - Math.abs(a.idx - 3.5))[0];
    }
    if (game.mustDeployHQ(card)) {
      return rows.slice().sort((a, b) => Math.abs(b.idx - 3.5) - Math.abs(a.idx - 3.5))[0];
    }
    if ((card.tags || []).indexOf('assault') >= 0) {
      const reserve = rows.filter(r => r.row === 'reserve');
      if (posture === 'defend' && reserve.length) {
        return reserve.slice().sort((a, b) => Math.abs(a.idx - 2.5) - Math.abs(b.idx - 2.5))[0];
      }
      const front = rows.filter(r => r.row === 'front' && !game.unitAt(side, 'front', r.idx));
      if (front.length) {
        const enemyFront = game.B(enemy, 'front');
        front.sort((a, b) => (enemyFront[b.idx] ? 1 : 0) - (enemyFront[a.idx] ? 1 : 0));
        return front[0];
      }
      if (reserve.length) return reserve[0];
    }
    if (card.cat === 'armor' || card.cat === 'mobinf') {
      const reserve = rows.filter(r => r.row === 'reserve');
      const front = rows.filter(r => r.row === 'front');
      if (posture === 'attack' && front.length) {
        const enemyFront = game.B(enemy, 'front');
        front.sort((a, b) => (enemyFront[b.idx] ? 1 : 0) - (enemyFront[a.idx] ? 1 : 0));
        return front[0];
      }
      const pool = reserve.length ? reserve : rows;
      return pool.slice().sort((a, b) => Math.abs(a.idx - 2.5) - Math.abs(b.idx - 2.5))[0];
    }
    if (card.cat === 'infantry') {
      const front = rows.filter(r => r.row === 'front');
      const reserve = rows.filter(r => r.row === 'reserve');
      if (posture === 'attack' && front.length) {
        const enemyFront = game.B(enemy, 'front');
        if (enemyFront.filter(Boolean).length < 3) {
          front.sort((a, b) => (enemyFront[b.idx] ? 1 : 0) - (enemyFront[a.idx] ? 1 : 0));
          return front[0];
        }
      }
      if (reserve.length) {
        // 防守时填线部队优先靠近中央，便于左右支援
        return reserve.slice().sort((a, b) => Math.abs(a.idx - 2.5) - Math.abs(b.idx - 2.5))[0];
      }
      return front[0] || rows[0];
    }
    return rows[0];
  }

  function chooseDeploy(game, side, diff) {
    const S = game.S(side);
    if (S.flags.noDeploy) return null;
    const d = DIFF[diff] || DIFF.normal;
    const playable = S.hand.filter(c => c.cost <= S.f && c.navy !== 'support');
    if (!playable.length) return null;

    const posture = assessPosture(game, side);
    const readyUnits = game.unitsOf(side).filter(u => u.ready && !u.acted && !u.suppressed);
    const actionFuel = readyUnits.reduce((sum, u) => sum + Math.min(2, game.fuelCost(side, u)), 0);
    const reserveF = Math.min(d.deployKeep > 0 ? 5 : 2, Math.ceil(actionFuel * 0.55));
    const handTight = S.hand.length >= 9;

    const tryDeploy = (cards, minScore) => {
      const scored = cards.map(c => ({ c, s: deployScore(game, side, c, diff, posture) }))
        .sort((a, b) => b.s - a.s);
      for (const item of scored) {
        if (item.s < minScore && !handTight) continue;
        const c = item.c;
        const keep = handTight ? 0 : reserveF;
        if (S.f - c.cost < keep && !handTight) continue;
        const rows = game.deployRows(side, c);
        if (!rows.length) continue;
        return { type: 'deploy', cardUid: c.uid, target: pickDeployCell(game, side, c, rows, posture) };
      }
      return null;
    };

    // 特色陆军优先；但预备线为空时必须先用 0F 填线步兵补线，避免第一回合空线。
    const featured = playable.filter(c => !isFillCard(c));
    const fillers = playable.filter(isFillCard);
    const fillTarget = posture === 'defend' ? 3 : 2;
    const lineEmpty = reserveCount(game, side) === 0;
    const lineFill = (fillers.length && reserveCount(game, side) < fillTarget)
      ? tryDeploy(fillers, -100)
      : null;
    if (lineFill && lineEmpty) return lineFill;
    const threshold = diff === 'easy' ? 1.6 : (posture === 'attack' ? 0.65 : 0.85);
    const pick = tryDeploy(featured, threshold);
    if (pick) return pick;
    // 没有合适特色牌时，继续用填线步兵补足预备线。
    return lineFill || tryDeploy(fillers, 0);
  }

  /* ---------------- 海军支援（放在动作末尾，避免提前结束回合） ---------------- */
  function supportScore(game, side, card) {
    const S = game.S(side);
    const enemy = game.other(side);
    const enemyUnits = game.unitsOf(enemy);
    const front = game.unitsOnBoardArea(enemy, 'front').filter(u => u.side === enemy);
    const reserve = game.unitsOnBoardArea(enemy, 'reserve').filter(u => u.side === enemy);
    switch (card.effect) {
      case 'sweep': return (front.length + reserve.length) * 3.2 + front.reduce((s, u) => s + value(u), 0) * 0.18;
      case 'kill_aa': return enemyUnits.some(u => u.navy === 'aa') && game.countAir(side) > 0 ? 6 : 0;
      case 'jam': return enemyUnits.length >= 4 ? 5 : 0;
      case 'airwing': return game.countAir(side) < 4 ? 5.5 : 0;
      case 'production': return S.hand.length >= 5 ? 7 : 2;
      case 'dockyard': return game.state.turnOf[side] <= 8 && S.fCapBonus < 4 ? 5 : 0;
      case 'snipe': {
        const best = enemyUnits.slice().sort((a, b) => value(b) - value(a))[0];
        return best ? Math.max(0, value(best) - 4) * 1.3 : 0;
      }
      case 'kill_support': return enemyUnits.some(u => u.navy === 'support') ? 4 : 0;
      case 'annihilate': return enemyUnits.some(u => u.pos && u.pos.owner === side) ? 12 : 0;
      case 'illustrious': return game.countAir(side) < 5 ? 8 : 0;
      case 'missouri': {
        const high = enemyUnits.filter(u => (u.pos.row === 'front' || u.pos.row === 'reserve') && (u.cat === 'armor' || u.cat === 'artillery')).length;
        return high * 4 + (S.hand.length <= 6 ? 3 : 0);
      }
      case 'hundred_regiments': {
        const land = enemyUnits.filter(u => u.pos.row === 'front' || u.pos.row === 'reserve').length;
        return land * 2.2 + Math.max(0, 8 - game.unitsOf(side).length) * 0.8;
      }
      default: return 0;
    }
  }

  function chooseSupport(game, side) {
    const S = game.S(side);
    if (S.flags.noDeploy) return null;
    const supports = S.hand.filter(c => c.navy === 'support' && c.cost <= S.f);
    if (!supports.length) return null;
    const ranked = supports.map(c => ({ c, s: supportScore(game, side, c) })).sort((a, b) => b.s - a.s);
    if (!ranked.length || ranked[0].s < 3.5) return null;
    const rows = game.deployRows(side, ranked[0].c);
    if (!rows.length) return null;
    return { type: 'deploy', cardUid: ranked[0].c.uid, target: rows[0] };
  }

  /* ---------------- 研发 ---------------- */
  function chooseResearch(game, side, diff) {
    const S = game.S(side);
    if (S.p < 4 || game.nonRifleHandCount(side) >= HAND_MAX) return null;
    const projects = D.getResearchProjects(S.faction);
    const cap = game.fCap(side);
    const affordable = projects.filter(p => game.canResearch(side, p.typeId));
    if (!affordable.length) return null;
    const sorted = affordable.slice().sort((a, b) => b.pCost - a.pCost);
    for (const p of sorted) {
      if (p.pCost >= 16 && (cap >= 14 || S.p >= 16)) return { type: 'research', typeId: p.typeId };
      if (p.pCost === 12 && (cap >= 9 || S.p >= 12)) return { type: 'research', typeId: p.typeId };
      if (p.pCost === 8 && (cap >= 7 || S.p >= 8)) return { type: 'research', typeId: p.typeId };
      if (p.pCost === 4) {
        if (diff === 'hard' && S.p < 6 && cap < 6) continue;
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
    if (ready.length < 2 && (ready[0].fuel < 2) && !(t.effect.strive || t.effect.atk)) return null;
    if (diff === 'easy' && game.rand() < 0.25) return null;
    return { type: 'tactic' };
  }

  /* ---------------- 攻击 ---------------- */
  function escortRisk(game, side, a, d) {
    if (!d || !d.pos || d.pos.row !== 'hq' || role(game, d) === 'fighter') return 0;
    if (!a || a.cat !== 'air') return 0;
    const cands = game.escortCandidates(a, d);
    if (!cands.length) return 0;
    let risk = 3.2;
    cands.forEach(f => {
      const fighterDmg = game.attackPower(f, a);
      const attackerDmg = game.attackPower(a, f);
      if (attackerDmg >= f.def) risk += 2.2;
      if (fighterDmg >= a.def) risk += 3.5;
    });
    return risk;
  }

  function attackScore(game, side, a, target, posture) {
    const enemy = game.other(side);
    const preview = game.previewAttack(side, a, target);
    if (!preview || preview.prevented) return -100 - value(a);
    const mode = posture || 'attack';
    if (target.kind === 'hq') {
      const hp = game.S(enemy).hp;
      if (preview.dmg >= hp) return 10000;
      let s = 3.2 + preview.dmg * 0.75;
      if (mode === 'attack') s += 2.4;
      if (preview.willDie) s -= value(a) * 0.9;
      return s;
    }
    const d = game.findUnit(enemy, target.uid);
    if (!d) return -99;
    const dmg = preview.dmg;
    const kills = preview.kills && !tag(d, 'guerrilla');
    let s = 0;
    if (kills) s += 7.2 + value(d) * 0.55;
    else s += 1.4 + Math.min(dmg, d.def) / Math.max(1, d.def) * 2.6;
    if (preview.stealthSafe) s += 2.4;
    if (tag(a, 'antipersonnel')) s += 1.1;
    if (preview.willSluggish) s += 1.0;
    if (preview.escort) s -= escortRisk(game, side, a, d);
    if (preview.mutual50) s -= 0.5 * (value(a) * 0.8 + 1);
    if (preview.willDie) s -= value(a) * 0.95;
    if (!kills && !preview.willDie) s += 0.6;
    if (tag(a, 'strive') && kills && a.striveUsed < game.striveMax(a)) s += 3.6;
    if (kills && tag(d, 'cover')) s += 2.6;
    if (kills && tag(d, 'aoe')) s += 2.4;
    if (kills && (d.cat === 'artillery' || d.cat === 'air')) s += 3.0;
    if (kills && d.pos && d.pos.row === 'hq') s += 2.2;
    if (kills && tag(d, 'blockair')) s += 3;
    if (kills && d.cat === 'armor') s += 1;
    if (d.pos && d.pos.owner === side) {
      // 突入我方战线的敌军优先清除，尤其是炮兵 / 高价值目标
      s += 6.0 + value(d) * 0.18;
      if (d.cat === 'artillery') s += 1.6;
      if (tag(d, 'aoe') || tag(d, 'shelling')) s += 1.2;
    }
    if (mode === 'defend' && d.pos && d.pos.row === 'hq') s += 0.8;
    if (mode === 'attack') {
      if (kills) s += 0.9;
      if (d.pos && d.pos.owner === enemy && d.pos.row === 'front') s += 0.7;
    } else if (!kills) {
      s -= 1.2;
    }
    if (preview.aaRisk || preview.atIntercept || preview.atFirst || preview.ambushFirst) {
      const pre = (preview.aaRisk || 0) + (preview.atIntercept || 0) + (preview.atFirst || 0) + (preview.ambushFirst || 0);
      s -= 1.4 + Math.min(pre, a.def) / Math.max(1, a.def) * 2.2;
    }
    return s;
  }

  function bestAttack(game, side, diff) {
    const d = DIFF[diff] || DIFF.normal;
    const S = game.S(side);
    const posture = assessPosture(game, side);
    let best = null;
    for (const a of game.unitsOf(side)) {
      if (!game.canAttack(a)) continue;
      if (game.fuelCost(side, a) > S.f) continue;
      const legal = game.legalTargets(side, a);
      const candidates = [];
      if (legal.hq) candidates.push({ kind: 'hq' });
      legal.units.forEach(u => candidates.push({ kind: 'unit', uid: u.uid }));
      for (const t of candidates) {
        const s = attackScore(game, side, a, t, posture);
        if (!best || s > best.s) best = { s, unitUid: a.uid, target: t };
      }
    }
    if (!best) return null;
    // 精锐 AI 也会执行低分但必要的清场/换血；新兵会犹豫
    const threshold = d.attackBias + (posture === 'attack' ? -0.15 : 0.55);
    if (best.s < threshold) return null;
    if (diff === 'easy' && game.rand() < 0.18) return null;
    return { type: 'attack', unitUid: best.unitUid, target: best.target };
  }

  /* ---------------- 技能 ---------------- */
  function bestAbility(game, side, diff) {
    const d = DIFF[diff] || DIFF.normal;
    const S = game.S(side);
    const enemy = game.other(side);
    let best = null;
    const consider = (score, unitUid, abilityId) => {
      if (!best || score > best.s) best = { s: score, type: 'ability', unitUid, abilityId };
    };
    for (const u of game.unitsOf(side)) {
      const list = game.abilitiesOf ? game.abilitiesOf(u) : [];
      for (const info of list) {
        if (!game.canUseAbility(side, u, info.id)) continue;
        if (S.f < info.cost) continue;
        if (diff === 'easy' && game.rand() > d.ability) continue;
        if (S.f - info.cost < 1 && unitCount(game, side, x => game.canAttack(x)) > 0) continue;
        if (info.id === 'strafe') {
          const inf = game.unitsOf(enemy).filter(x =>
            (x.cat === 'infantry' || x.cat === 'mobinf') && !x.suppressed && !tag(x, 'stealth'));
          const armor = game.unitsOf(enemy).filter(x => game.isLightMediumArmor(x) && !x.sluggish);
          const bestInf = inf.slice().sort((a, b) => value(b) - value(a))[0];
          const bestArmor = armor.slice().sort((a, b) => value(b) - value(a))[0];
          const score = Math.max(bestInf ? value(bestInf) : 0, bestArmor ? value(bestArmor) : 0);
          if (score >= 4) consider(score + 2.2, u.uid, 'strafe');
        }
        if (info.id === 'airsup') {
          const target = game.unitsOf(enemy).filter(x => !x.atkZeroBy && x.atk >= 4)
            .sort((a, b) => (b.atk * 2 + value(b)) - (a.atk * 2 + value(a)))[0];
          if (target) consider(target.atk * 2 + value(target) * 0.3 - 1, u.uid, 'airsup');
        }
        if (info.id === 'tankhunt') {
          const target = game.unitsOf(enemy).filter(x => x.cat === 'armor')
            .sort((a, b) => value(b) - value(a))[0];
          if (target && value(target) >= 5) consider(value(target) * 0.9 + 2, u.uid, 'tankhunt');
        }
        if (info.id === 'supply') {
          const target = game.unitsOf(side).filter(x => x !== u && x.def < x.maxDef && value(x) >= 5)
            .sort((a, b) => (b.maxDef - b.def) * value(b) - (a.maxDef - a.def) * value(a))[0];
          if (target) consider((target.maxDef - target.def) * 1.4 + value(target) * 0.25, u.uid, 'supply');
        }
        if (info.id === 'aoe') {
          const f = game.unitsOnBoardArea(enemy, 'front').filter(x => x.side === enemy);
          const r = game.unitsOnBoardArea(enemy, 'reserve').filter(x => x.side === enemy);
          const vf = f.reduce((s, x) => s + value(x), 0);
          const vr = r.reduce((s, x) => s + value(x), 0);
          if (Math.max(vf, vr) >= 8) consider(Math.max(vf, vr) * 0.55 + 2, u.uid, 'aoe');
        }
      }
    }
    return best;
  }

  /* ---------------- 移动 ---------------- */
  function hasGoodAttack(game, side, u, posture) {
    if (!game.canAttack(u)) return false;
    if (game.fuelCost(side, u) > game.S(side).f) return false;
    const legal = game.legalTargets(side, u);
    const hqNeed = posture === 'defend' ? 4.6 : 3.0;
    const unitNeed = posture === 'defend' ? 4.2 : 3.2;
    if (legal.hq && attackScore(game, side, u, { kind: 'hq' }, posture) >= hqNeed) return true;
    return legal.units.some(d => attackScore(game, side, u, { kind: 'unit', uid: d.uid }, posture) >= unitNeed);
  }

  function bestMove(game, side, diff) {
    const d = DIFF[diff] || DIFF.normal;
    const S = game.S(side);
    const enemy = game.other(side);
    const enemyFront = game.B(enemy, 'front');
    const ownFront = game.B(side, 'front');
    const posture = assessPosture(game, side);
    let best = null;
    for (const u of game.unitsOf(side)) {
      if (!u.ready || u.acted || u.suppressed || u.moved || u.sluggish) continue;
      if (game.fuelCost(side, u) > S.f) continue;
      if (hasGoodAttack(game, side, u, posture)) continue;
      const moves = game.legalMoves(side, u);
      if (!moves.length) continue;
      for (const m of moves) {
        let s = 0;
        if (m.owner === enemy && m.row === 'reserve') s += posture === 'attack' ? 8.4 : 5.0;
        else if (m.owner === enemy && m.row === 'front') s += posture === 'attack' ? 5.6 : 4.0;
        else if (m.owner === side && m.row === 'front') s += posture === 'defend' ? 3.6 : 2.4;
        else if (m.owner === side && m.row === 'reserve' && u.pos.row === 'hq') s += 2.2;
        else if (m.owner === side && m.row === 'reserve') s += posture === 'defend' ? 0.4 : -1.6;
        else s += 0.3;
        if (m.owner === side && m.row === 'front' && !ownFront[m.idx]) s += posture === 'defend' ? 1.5 : 0.8;
        if (m.owner === enemy && m.row === 'front' && !enemyFront[m.idx]) s += 1.2;
        if (u.cat === 'armor' || u.cat === 'mobinf') s += posture === 'attack' ? 0.7 : 0.2;
        if (u.def * 2 <= u.maxDef && m.row === 'front') s -= 5.5;
        if (u.def * 2 <= u.maxDef && u.pos.row === 'front' && m.row === 'reserve' && m.owner === side) s += posture === 'defend' ? 4.2 : 2.2;
        if (u.pos.row === 'hq' && m.row === 'reserve') s += posture === 'defend' ? 1.8 : 1.0;
        if (posture === 'defend' && tag(u, 'cover') && m.owner === side && m.row === 'front') s += 0.8;
        s += 0.12 * (u.atk + u.def);
        if (!best || s > best.s) best = { s, unitUid: u.uid, target: m };
      }
    }
    if (!best) return null;
    if (best.s < (diff === 'easy' ? 1.3 : (posture === 'defend' ? 0.85 : 0.55))) return null;
    if (diff === 'easy' && game.rand() > d.moveChance) return null;
    return { type: 'move', unitUid: best.unitUid, target: best.target };
  }

  /* ---------------- 换位 ---------------- */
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
          score = u.def * 2 <= u.maxDef ? 3.8 : -1.2;
        } else if (u.pos.row === 'reserve' && s.row === 'front') {
          score = u.def * 2 > u.maxDef ? 3.0 : -2.2;
          if (v.def * 2 <= v.maxDef) score -= 2.8;
          if (u.cat === 'armor') score += 0.6;
          if (tag(u, 'strive')) score += 0.5;
        } else {
          score = 0.2;
          if (tag(v, 'cover') && !tag(u, 'cover')) score += 1.5;
          if (tag(u, 'cover') && !tag(v, 'cover')) score += 0.7;
          if (tag(u, 'antiair') && !tag(v, 'antiair')) score += 0.3;
        }
        if (!best || score > best.s) best = { s: score, unitUid: u.uid, targetUid: v.uid };
      }
    }
    if (!best || best.s < 2) return null;
    if (diff === 'easy' && game.rand() < 0.35) return null;
    return { type: 'swap', unitUid: best.unitUid, targetUid: best.targetUid };
  }

  /* ---------------- 待选项 ---------------- */
  function resolvePending(game, side, diff) {
    const p = game.state.pending;
    const enemy = game.other(side);
    if (!p) return null;

    switch (p.kind) {
      case 'strafe': {
        const sup = (p.suppress || []).map(id => game.findUnit(enemy, id)).filter(Boolean);
        const slu = (p.sluggish || []).map(id => game.findUnit(enemy, id)).filter(Boolean);
        const bestInf = sup.slice().sort((a, b) => value(b) - value(a))[0];
        const bestArmor = slu.slice().sort((a, b) => value(b) - value(a))[0];
        if (bestArmor && (!bestInf || value(bestArmor) > value(bestInf) + 1)) return { type: 'choose', optionId: bestArmor.uid };
        if (bestInf) return { type: 'choose', optionId: bestInf.uid };
        if (bestArmor) return { type: 'choose', optionId: bestArmor.uid };
        return { type: 'choose', optionId: 'skip' };
      }
      case 'escort': {
        const cands = (p.candidates || []).map(id => game.findUnit(side, id)).filter(Boolean);
        if (!cands.length) return { type: 'choose', optionId: 'skip' };
        const attacker = game.findUnit(enemy, p.attackerUid);
        cands.sort((a, b) => {
          const sa = (attacker ? (a.atk >= attacker.def ? 2 : 0) + (a.def > (attacker.atk - (a.heavyArmor || 0)) ? 2 : 0) : 0) + value(a);
          const sb = (attacker ? (b.atk >= attacker.def ? 2 : 0) + (b.def > (attacker.atk - (b.heavyArmor || 0)) ? 2 : 0) : 0) + value(b);
          return sb - sa;
        });
        return { type: 'choose', optionId: cands[0].uid };
      }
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
        return { type: 'choose', optionId: targets[0].uid };
      }
      case 'engineer': {
        const field = game.unitsOf(side).filter(x => x.pos && (x.pos.row === 'front' || x.pos.row === 'reserve'));
        const tanks = field.filter(x => x.cat === 'armor');
        const infantry = field.filter(x => x.cat === 'infantry');
        const options = (p.options || []).map(o => o.id);
        const has = id => options.indexOf(id) >= 0;
        const bestBy = (list, score) => list.slice().sort((a, b) => score(b) - score(a))[0];
        const enemyArmor = game.unitsOf(enemy).filter(u => u.cat === 'armor' || u.mech);
        const enemyAir = game.unitsOf(enemy).filter(u => u.cat === 'air');
        const enemyAt = game.unitsOf(enemy).filter(u => tag(u, 'at') || tag(u, 'air_at'));
        const enemyHQAt = game.unitsOf(enemy).filter(u =>
          u.pos && u.pos.owner === enemy && u.pos.row === 'hq' && tag(u, 'at'));
        const damaged = game.unitsOf(side).filter(x => (x.cat === 'armor' || (x.cat === 'mobinf' && x.mech)) && x.def < x.maxDef);
        const noAt = field.filter(x => !tag(x, 'at') && !tag(x, 'air_at'));
        const noAA = field.filter(x => !tag(x, 'antiair') && !tag(x, 'air_antiair'));
        const noCamo = tanks.filter(x => !tag(x, 'camo'));

        const critical = damaged.filter(x => x.def * 2 <= x.maxDef);
        if (has('repair') && critical.length) {
          return { type: 'choose', optionId: 'repair', targetUid: bestBy(critical, value).uid };
        }
        if (has('grant_antiair') && enemyAir.length && noAA.length) {
          return { type: 'choose', optionId: 'grant_antiair', targetUid: bestBy(noAA, u => u.atk + u.def).uid };
        }
        if (has('fortify') && tanks.length && (enemyHQAt.length || enemyAt.length >= 2) && noCamo.length) {
          return { type: 'choose', optionId: 'fortify' };
        }
        if (has('grant_at') && enemyArmor.length && noAt.length) {
          return { type: 'choose', optionId: 'grant_at', targetUid: bestBy(noAt, u => u.atk * 1.4 + u.def + value(u) * 0.2).uid };
        }
        const enemyFront = game.unitsOnBoardArea(enemy, 'front').filter(u => u.side === enemy).reduce((s, u) => s + value(u), 0);
        const ownFront = game.unitsOnBoardArea(side, 'front').filter(u => u.side === side).reduce((s, u) => s + value(u), 0);
        if (has('trap') && diff !== 'easy' && enemyFront > ownFront + 2) return { type: 'choose', optionId: 'trap' };
        if (has('fortify') && infantry.length && diff !== 'easy') {
          return { type: 'choose', optionId: 'fortify' };
        }
        if (has('grant_maneuver')) {
          const targets = field.filter(x => !tag(x, 'maneuver') && x.ready && !x.acted);
          if (targets.length) {
            return { type: 'choose', optionId: 'grant_maneuver', targetUid: bestBy(targets, u => u.atk * 2 + u.def).uid };
          }
        }
        if (has('repair') && damaged.length) {
          return { type: 'choose', optionId: 'repair', targetUid: bestBy(damaged, u => (u.maxDef - u.def) * value(u)).uid };
        }
        if (has('grant_at') && noAt.length) {
          return { type: 'choose', optionId: 'grant_at', targetUid: bestBy(noAt, u => u.atk + u.def).uid };
        }
        if (has('heal')) return { type: 'choose', optionId: 'heal' };
        if (has('trap')) return { type: 'choose', optionId: 'trap' };
        return { type: 'choose', optionId: 'skip' };
      }
      case 'engineer_fortify': {
        const field = game.unitsOf(side).filter(x => x.pos && (x.pos.row === 'front' || x.pos.row === 'reserve'));
        const tanks = field.filter(x => x.cat === 'armor');
        const infantry = field.filter(x => x.cat === 'infantry');
        const options = (p.options || []).map(o => o.id);
        const has = id => options.indexOf(id) >= 0;
        const bestBy = (list, score) => list.slice().sort((a, b) => score(b) - score(a))[0];
        const enemyAt = game.unitsOf(enemy).filter(u => tag(u, 'at') || tag(u, 'air_at'));
        const enemyHQAt = game.unitsOf(enemy).filter(u =>
          u.pos && u.pos.owner === enemy && u.pos.row === 'hq' && tag(u, 'at'));
        const noCamo = tanks.filter(x => !tag(x, 'camo'));
        const noStealth = infantry.filter(x => !tag(x, 'stealth'));
        if (has('armor_camo') && noCamo.length && (enemyHQAt.length || enemyAt.length)) {
          return { type: 'choose', optionId: 'armor_camo', targetUid: bestBy(noCamo, value).uid };
        }
        if (has('armor_heavy') && tanks.length && enemyAt.length) {
          return { type: 'choose', optionId: 'armor_heavy', targetUid: bestBy(tanks, u => value(u) - (u.heavyArmor || 0) * 2).uid };
        }
        if (has('infantry_stealth') && noStealth.length &&
          game.unitsOf(enemy).some(u => tag(u, 'antipersonnel') || tag(u, 'strafe'))) {
          return { type: 'choose', optionId: 'infantry_stealth', targetUid: bestBy(noStealth, u => u.def * 2 + u.atk).uid };
        }
        if (has('armor_camo') && noCamo.length) {
          return { type: 'choose', optionId: 'armor_camo', targetUid: bestBy(noCamo, value).uid };
        }
        if (has('infantry_stats') && infantry.length) {
          return { type: 'choose', optionId: 'infantry_stats', targetUid: bestBy(infantry, u => u.atk * 2 + u.def).uid };
        }
        if (has('armor_heavy') && tanks.length) {
          return { type: 'choose', optionId: 'armor_heavy', targetUid: bestBy(tanks, value).uid };
        }
        return { type: 'choose', optionId: 'skip' };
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
      case 'tankhunt':
      case 'supply':
      case 'snipe':
      case 'suppress_inf':
      case 'airsup': {
        const targets = (p.targets || []).map(id => game.findUnit(p.kind === 'supply' ? side : enemy, id)).filter(Boolean);
        if (!targets.length) return { type: 'choose', optionId: 'skip' };
        if (p.kind === 'airsup') targets.sort((a, b) => (b.atk * 2 + value(b)) - (a.atk * 2 + value(a)));
        else if (p.kind === 'supply') targets.sort((a, b) => (b.maxDef - b.def) * value(b) - (a.maxDef - a.def) * value(a));
        else targets.sort((a, b) => value(b) - value(a));
        return { type: 'choose', optionId: targets[0].uid };
      }
      case 'aoe': {
        const lineValue = (owner, row) => game.unitsOnBoardArea(owner, row)
          .filter(x => x.side === owner).reduce((s, u) => s + value(u), 0);
        const options = [
          { id: 'enemy_front', score: lineValue(enemy, 'front') },
          { id: 'enemy_reserve', score: lineValue(enemy, 'reserve') },
          { id: 'own_front', score: -lineValue(side, 'front') * 1.2 },
          { id: 'own_reserve', score: -lineValue(side, 'reserve') * 1.2 }
        ].sort((a, b) => b.score - a.score);
        if (options[0].score <= 0) return { type: 'choose', optionId: 'skip' };
        return { type: 'choose', optionId: options[0].id };
      }
      case 'sweep': {
        const f = game.unitsOnBoardArea(enemy, 'front').filter(x => x.side === enemy).reduce((s, u) => s + value(u), 0) -
          game.unitsOnBoardArea(side, 'front').filter(x => x.side === side).reduce((s, u) => s + value(u), 0);
        const r = game.unitsOnBoardArea(enemy, 'reserve').filter(x => x.side === enemy).reduce((s, u) => s + value(u), 0) -
          game.unitsOnBoardArea(side, 'reserve').filter(x => x.side === side).reduce((s, u) => s + value(u), 0);
        return { type: 'choose', optionId: f >= r ? 'front' : 'reserve' };
      }
      case 'lease': {
        const cards = p.cards || [];
        if (!cards.length) return { type: 'choose', optionId: 'skip' };
        const score = c => (c.atk || 0) * 2 + (c.def || 0) + (c.fuel > 0 ? 0.5 : 0) - (c.cost || 0) * 0.3;
        let best = 0;
        cards.forEach((c, i) => { if (score(c) > score(cards[best])) best = i; });
        return { type: 'choose', optionId: String(best) };
      }
      default:
        return { type: 'choose', optionId: 'skip' };
    }
  }

  /* ---------------- 主入口 ---------------- */
  function next(game, side, diff) {
    const st = game.state;
    if (st.over) return null;
    if (st.pending) return resolvePending(game, st.pending.side, diff);
    if (st.active !== side) return null;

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
    const aS = chooseSupport(game, side);
    if (aS) return aS;
    return { type: 'end' };
  }

  root.AI = { next, resolvePending, value, DIFF, chooseGeneral, generalScore, chooseSupport, assessPosture, isFillCard };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.AI;
})(typeof window !== 'undefined' ? window : globalThis);
