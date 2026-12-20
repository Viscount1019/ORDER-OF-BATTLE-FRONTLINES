/* =============================================================
 *  《战斗序列：战线 ORDER OF BATTLE: FRONTLINES》游戏引擎
 *  纯逻辑，无 DOM 依赖，可在浏览器与 Node 中运行（含随机先后手 / 战术卡 / 撤销快照）。
 * ============================================================= */
(function (root) {
  'use strict';

  const D = root.CardData;

  /* ---------------- 常量 ---------------- */
  const COLS = 6;          // 前线 / 预备线 列数（A-F 六列）
  const HQ_SLOTS = 8;      // 总部线：总部独占中央，两侧各4格共8个空军/卫戍格
  const NAVY_SLOTS = 4;    // 海军线格数
  const MAX_F = 16;        // 基础 F 槽位上限（船坞扩建最高可至 20）
  const MAX_F_HARD = 20;   // 含扩建硬上限
  const HQ_HP = 35;        // 总部生命
  const INIT_HAND = 4;     // 开局手牌总数（2 张 0F 填线步兵 + 2 张特色牌）
  const HAND_MAX = 12;     // 特色手牌+研发手牌上限（不含 0F 填线步兵）
  const RIFLE_HAND_MAX = 6;// 填线步兵手牌区上限
  const ROWS = ['front', 'reserve', 'hq', 'navy'];
  const ROW_CN = { front: '前线', reserve: '预备线', hq: '总部线', navy: '海军线' };

  function mulberry32(a) {
    const rand = function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    rand.getState = () => a;
    rand.setState = v => { a = v | 0; };
    return rand;
  }

  class Game {
    constructor(opts) {
      opts = opts || {};
      this.opts = opts;
      this.rng = mulberry32(opts.seed == null ? (Date.now() & 0x7fffffff) : opts.seed);
      this.state = {
        turn: 1,
        turnOf: { player: 0, enemy: 0 },
        active: 'player',
        over: false,
        winner: null,
        boards: {
          player: { front: new Array(COLS).fill(null), reserve: new Array(COLS).fill(null), hq: new Array(HQ_SLOTS).fill(null), navy: new Array(NAVY_SLOTS).fill(null) },
          enemy: { front: new Array(COLS).fill(null), reserve: new Array(COLS).fill(null), hq: new Array(HQ_SLOTS).fill(null), navy: new Array(NAVY_SLOTS).fill(null) }
        },
        traps: { player: [], enemy: [] },
        frontLock: { player: false, enemy: false },
        sides: {},
        pending: null,
        kills: { player: 0, enemy: 0 },
        log: [],
        events: [],
        uid: 1
      };
      this.events = [];
      this.undoSnapshot = null;
      this.setup(opts.playerFaction || 'eagle', opts.enemyFaction || 'bear', opts.playerName, opts.enemyName);
    }

    /* ---------------- 初始化 ---------------- */
    setup(pf, ef, pn, en) {
      const st = this.state;
      st.sides.player = this.makeSide('player', pf, pn || '你');
      st.sides.enemy = this.makeSide('enemy', ef, en || '敌方');
      this.shuffle(st.sides.player.deck);
      this.shuffle(st.sides.enemy.deck);
      this.dealOpeningHand('player');
      this.dealOpeningHand('enemy');
      // 随机先后手；后手方在首次己方回合获得补偿
      const forced = this.opts.firstSide;
      const firstSide = forced === 'player' || forced === 'enemy'
        ? forced
        : (this.rand() < 0.5 ? 'player' : 'enemy');
      st.startingSide = firstSide;
      st.secondSide = this.other(firstSide);
      // 战术卡：AI 自动三选一；玩家在普通对局中由 UI 三选一（deferPlayerTactic）
      if (!this.opts.deferPlayerTactic) this.autoAssignTactic('player', true);
      this.autoAssignTactic('enemy', true);
      this.log(null, '战斗开始：' + D.FACTIONS[pf].name + ' 对阵 ' + D.FACTIONS[ef].name, 'sys');
      this.log(null, '随机先后手：' + (firstSide === 'player' ? '你' : '敌方') + '先手；后手方首回合获得 +2F 与额外 1 张特色牌', 'sys');
      // 盟友援助：意大利 / 法国 / 罗马尼亚 / 芬兰开局选定同阵营别的一个援助国
      ['player', 'enemy'].forEach(sideId => {
        const fac = st.sides[sideId].faction;
        if (!D.hasAidMechanic(fac)) return;
        const candidates = D.aidCandidates(fac);
        if (!candidates.length) return;
        let pick = sideId === 'player' ? this.opts.playerAid : this.opts.enemyAid;
        if (!pick || candidates.indexOf(pick) < 0) pick = candidates[Math.floor(this.rand() * candidates.length)];
        st.sides[sideId].aid = pick;
        this.log(sideId, '【盟友援助】' + this.sideName(sideId) + '（' + D.FACTIONS[fac].name + '）的援助国：' + D.FACTIONS[pick].name + '（敌方已获知该情报）', 'sys');
        this.ev({ t: 'aid', side: sideId, aid: pick });
      });
      this.startTurn(firstSide, true);
    }

    placeInitialGuards(sideId) {
      const S = this.S(sideId);
      const aaCard = D.buildCard(S.faction, 'aainf');
      aaCard.uid = this.newUid();
      const aaUnit = this.makeUnit(sideId, aaCard);
      this.placeUnit(aaUnit, sideId, 'hq', 3);

      const atCard = D.buildCard(S.faction, 'atinf');
      atCard.uid = this.newUid();
      const atUnit = this.makeUnit(sideId, atCard);
      this.placeUnit(atUnit, sideId, 'hq', 4);
    }

    /** 填线步兵数量（不计入 60 张牌库与特色手牌上限） */
    rifleHandCount(sideId) {
      return this.S(sideId).hand.filter(c => c.typeId === 'rifle').length;
    }
    nonRifleHandCount(sideId) {
      return this.S(sideId).hand.filter(c => c.typeId !== 'rifle').length;
    }

    /** 将 count 张本阵营 0F 初始步兵加入填线步兵手牌区 */
    addRiflesToHand(sideId, count) {
      const S = this.S(sideId);
      let added = 0;
      for (let i = 0; i < count; i++) {
        if (this.rifleHandCount(sideId) >= RIFLE_HAND_MAX) break;
        const card = D.buildCard(S.faction, 'rifle');
        card.uid = this.newUid();
        this.prepareCard(sideId, card);
        S.hand.push(card);
        added++;
      }
      return added;
    }

    /** 将 1 张工程兵加入特色陆军手牌；特色手牌已满时自动失效并记录战报 */
    addEngineerToHand(sideId) {
      const S = this.S(sideId);
      const card = D.buildCard(S.faction, 'engineer');
      card.uid = this.newUid();
      this.prepareCard(sideId, card);
      if (this.nonRifleHandCount(sideId) >= HAND_MAX) {
        this.log(sideId, this.sideName(sideId) + '特色手牌已满，工程兵自动失效（不进入牌库）', 'warn');
        this.ev({ t: 'burn', side: sideId, count: 1, names: [card.name], source: 'engineer' });
        return false;
      }
      S.hand.push(card);
      this.log(sideId, '【工程兵】获得 1 张「' + card.name + '」（每 3 个己方回合配发）', 'buff');
      this.ev({ t: 'drawEngineer', side: sideId, card });
      return true;
    }

    /**
     * 开局手牌：2 张 0F 初始步兵 + 抽 2 张特色牌。
     * 第 1 个己方回合开始再补 2 张 0F 步兵并抽 1 张特色牌，故首回合共 4 名 0F 步兵 + 3 张特色牌 = 7 张。
     * 海军歼灭指令改为每 4 个己方回合配发 1 张（第 4、8、12…个己方回合）。
     */
    dealOpeningHand(sideId) {
      const S = this.S(sideId);
      this.addRiflesToHand(sideId, 2);
      this.draw(sideId, 2, true);
    }

    /** 将 1 张海军歼灭指令加入手牌；特色手牌已满时自动弃置并记录战报 */
    addNavalStrikeToHand(sideId) {
      const S = this.S(sideId);
      const strike = D.buildCard(S.faction, 'navystrike');
      strike.uid = this.newUid();
      this.prepareCard(sideId, strike);
      if (this.nonRifleHandCount(sideId) >= HAND_MAX) {
        this.log(sideId, this.sideName(sideId) + '特色手牌已满，海军歼灭指令自动失效（不进入牌库）', 'warn');
        this.ev({ t: 'burn', side: sideId, count: 1, names: [strike.name], source: 'strike' });
        return false;
      }
      S.hand.push(strike);
      this.log(sideId, '【海军指令】获得 1 张「海军歼灭指令」（每 4 个己方回合配发）', 'buff');
      this.ev({ t: 'drawStrike', side: sideId, card: strike });
      return true;
    }

    makeSide(id, faction, name) {
      const f = D.FACTIONS[faction];
      if (!f) throw new Error('未知阵营 ' + faction);
      return {
        id, faction, factionName: f.name, name,
        hp: HQ_HP, maxHp: HQ_HP,
        f: 0, fCapBase: 2, fCapBonus: 0, bonusF: 0,
        p: 0, researched: 0,
        aid: null,
        deck: D.buildDeck(faction),
        hand: [], discard: [],
        tactic: null, tacticUsed: false, tacticActiveTurn: null,
        general: null,
        lastSwapTurn: 0,
        flags: { noDeploy: false, drawFull: false, drawBonus: 0 },
        airCap: HQ_SLOTS
      };
    }

    /* ---------------- 基础工具 ---------------- */
    other(id) { return id === 'player' ? 'enemy' : 'player'; }
    S(id) { return this.state.sides[id]; }
    B(owner, row) { return this.state.boards[owner][row]; }
    rand() { return this.rng(); }
    sideName(id) { return id === 'player' ? '你' : '敌方'; }

    newUid() { return this.state.uid++; }

    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }

    log(side, text, cls) {
      const entry = { side, text, cls: cls || '', turn: this.state.turn };
      this.state.log.push(entry);
      if (this.state.log.length > 300) this.state.log.shift();
      this.ev({ t: 'log', entry });
      return entry;
    }

    ev(e) { this.state.events.push(e); this.events.push(e); }

    clearEvents() { this.state.events = []; this.events = []; }

    unitAt(owner, row, idx) { return this.state.boards[owner][row][idx] || null; }

    /** 遍历某方所有单位 */
    unitsOf(sideId) {
      const out = [];
      const b = this.state.boards;
      for (const owner of ['player', 'enemy']) {
        for (const row of ROWS) {
          const arr = b[owner][row];
          for (let i = 0; i < arr.length; i++) {
            const u = arr[i];
            if (u && u.side === sideId) out.push(u);
          }
        }
      }
      return out;
    }

    unitsOnBoardArea(owner, row) {
      return this.B(owner, row).filter(Boolean);
    }

    /** 战场上的友方单位（前线 / 预备线；不含总部线与海军线） */
    battlefieldUnits(sideId) {
      return this.unitsOf(sideId).filter(u => u.pos && (u.pos.row === 'front' || u.pos.row === 'reserve'));
    }

    hasTag(u, tag) { return u && u.tags && u.tags.indexOf(tag) >= 0; }

    placeUnit(u, owner, row, idx) {
      const arr = this.B(owner, row);
      if (arr[idx]) throw new Error('格子已被占用');
      arr[idx] = u;
      u.pos = { owner, row, idx };
    }

    removeUnit(u) {
      const arr = this.B(u.pos.owner, u.pos.row);
      if (arr[u.pos.idx] === u) arr[u.pos.idx] = null;
      u.pos = null;
    }

    /* ---------------- 抽牌 / 弃牌 ---------------- */
    draw(sideId, n, silent) {
      const S = this.S(sideId);
      let drawn = 0;
      const burnedNames = [];
      for (let i = 0; i < n; i++) {
        if (!S.deck.length) {
          if (!S.discard.length) break;
          S.deck = this.shuffle(S.discard.splice(0, S.discard.length));
          this.log(sideId, this.sideName(sideId) + '将弃牌堆洗回牌库', 'sys');
        }
        if (this.nonRifleHandCount(sideId) >= HAND_MAX) {
          const burned = S.deck.pop();
          S.discard.push(burned);
          burnedNames.push(burned.name);
          if (!silent) this.log(sideId, this.sideName(sideId) + '手牌已满，自动弃牌「' + burned.name + '」', 'warn');
          continue;
        }
        const card = S.deck.pop();
        if (!card) break;
        card.uid = card.uid || this.newUid();
        this.prepareCard(sideId, card);
        S.hand.push(card);
        drawn++;
      }
      if (burnedNames.length && !silent) {
        this.ev({ t: 'burn', side: sideId, count: burnedNames.length, names: burnedNames });
      }
      if (drawn && !silent) this.ev({ t: 'draw', side: sideId, n: drawn });
      return drawn;
    }

    /* ---------------- 费用 ---------------- */
    pay(sideId, amount) {
      const S = this.S(sideId);
      if (S.f < amount) return false;
      S.f -= amount;
      return true;
    }

    fCap(sideId) { const S = this.S(sideId); return Math.min(MAX_F_HARD, S.fCapBase + S.fCapBonus); }

    /* ---------------- 战术卡 / 行动油费 / 撤销 / 弃牌 ---------------- */
    tacticList(sideId) {
      const S = this.S(sideId);
      return (D.TACTICS && D.TACTICS[S.faction]) || [];
    }

    setTactic(sideId, tacticId, silent) {
      const S = this.S(sideId);
      const list = this.tacticList(sideId);
      const def = list.find(t => t.id === tacticId);
      if (!def) throw new Error('本阵营没有该战术卡');
      S.tactic = Object.assign({}, def, { effect: Object.assign({}, def.effect) });
      S.tacticUsed = false;
      S.tacticActiveTurn = null;
      if (!silent) {
        this.log(sideId, '选择战术卡「' + def.name + '」：' + def.desc, 'buff');
        this.ev({ t: 'tacticPick', side: sideId, tactic: def });
      }
      return S.tactic;
    }

    autoAssignTactic(sideId, silent) {
      const list = this.tacticList(sideId);
      if (!list.length) return null;
      return this.setTactic(sideId, list[Math.floor(this.rand() * list.length)].id, silent);
    }

    tacticActive(sideId) {
      const S = this.S(sideId);
      return !!(S.tactic && S.tacticUsed && S.tacticActiveTurn === this.state.turnOf[sideId]);
    }

    /** 判断某个单位是否符合战术卡过滤条件（不要求战术已发动） */
    tacticMatchesUnit(u, effect) {
      if (!u || u.dead || !effect) return false;
      if (effect.cat && u.cat !== effect.cat) return false;
      if (effect.cats && effect.cats.indexOf(u.cat) < 0) return false;
      if (effect.ids && effect.ids.indexOf(u.typeId) < 0) return false;
      if (effect.rows && (!u.pos || effect.rows.indexOf(u.pos.row) < 0)) return false;
      const tags = u.tags || [];
      if (effect.tags && !effect.tags.every(t => tags.indexOf(t) >= 0)) return false;
      if (effect.tagsAny && !effect.tagsAny.some(t => tags.indexOf(t) >= 0)) return false;
      return true;
    }

    /** 当前生效战术是否作用于该单位 */
    tacticAffects(u) {
      if (!u || u.dead) return false;
      const S = this.S(u.side);
      if (!this.tacticActive(u.side)) return false;
      return this.tacticMatchesUnit(u, S.tactic.effect);
    }

    tacticStrive(u) {
      if (!u || !this.tacticAffects(u)) return false;
      return !!this.S(u.side).tactic.effect.strive;
    }

    /** 单位本次行动的有效油费（受战术卡影响） */
    fuelCost(sideId, u) {
      const base = (u && u.fuel) || 0;
      if (!u || !this.tacticAffects(u)) return base;
      const effect = this.S(sideId).tactic.effect;
      if (effect.kind === 'fuel_zero') return 0;
      if (effect.kind === 'fuel_minus') return Math.max(0, base - (effect.amount || 0));
      return base;
    }

    canActivateTactic(sideId) {
      const S = this.S(sideId);
      if (this.state.over || this.state.active !== sideId || this.state.pending) return false;
      return !!(S.tactic && !S.tacticUsed);
    }

    activateTactic(sideId) {
      const S = this.S(sideId);
      if (!this.canActivateTactic(sideId)) throw new Error('本回合无法发动战术卡');
      S.tacticUsed = true;
      S.tacticActiveTurn = this.state.turnOf[sideId];
      this.log(sideId, '【战术卡·' + S.tactic.name + '】' + S.tactic.desc, 'ability');
      this.ev({ t: 'tactic', side: sideId, tactic: S.tactic });
      return true;
    }

    /* ---------------- 将领卡 ---------------- */
    generalList(sideId) {
      const S = this.S(sideId);
      return (D.GENERALS && D.GENERALS[S.faction]) || [];
    }

    /**
     * 将领筛选：提供的兵种/装甲等级/空军定位/兵种 ID 条件按 OR 处理；
     * tagsAny 作为附加条件（满足任一即可）。
     */
    generalMatches(def, filters) {
      if (!def || !filters) return false;
      const tags = def.tags || [];
      let hasPrimary = false;
      let primary = false;
      if (filters.cat) {
        hasPrimary = true;
        primary = primary || def.cat === filters.cat;
      }
      if (filters.cats) {
        hasPrimary = true;
        primary = primary || filters.cats.indexOf(def.cat) >= 0;
      }
      if (filters.roles) {
        hasPrimary = true;
        primary = primary || filters.roles.indexOf(def.role) >= 0;
      }
      if (filters.armorClasses) {
        hasPrimary = true;
        primary = primary || filters.armorClasses.indexOf(def.armorClass) >= 0;
      }
      if (filters.ids) {
        hasPrimary = true;
        primary = primary || filters.ids.indexOf(def.typeId) >= 0;
      }
      if (hasPrimary && !primary) return false;
      if (filters.tagsAny && !filters.tagsAny.some(t => tags.indexOf(t) >= 0)) return false;
      return true;
    }

    applyGeneralToCard(sideId, card) {
      const S = this.S(sideId);
      if (!card || !S || !S.general) return card;
      if (card._generalApplied === S.general.id) return card;
      const eff = S.general.effect || {};
      if (this.generalMatches(card, eff.filters)) {
        if (eff.atk) card.atk = Math.max(0, card.atk + eff.atk);
        if (eff.def) {
          card.def = Math.max(1, card.def + eff.def);
          card.maxDef = card.def;
        }
        if (eff.fuel) card.fuel = Math.max(0, card.fuel + eff.fuel);
        if (eff.cost) card.cost = Math.max(0, card.cost + eff.cost);
        if (eff.selfDef) card.selfDef = Math.max(0, (card.selfDef || 0) + eff.selfDef);
        if (eff.grantTags && eff.grantTags.length) {
          card.tags = (card.tags || []).slice();
          eff.grantTags.forEach(t => { if (card.tags.indexOf(t) < 0) card.tags.push(t); });
        }
        if (eff.striveBonus) card.striveBonus = (card.striveBonus || 0) + eff.striveBonus;
      }
      card._generalApplied = S.general.id;
      return card;
    }

    applyGeneralToUnit(u) {
      if (!u || u.dead) return u;
      const S = this.S(u.side);
      if (!S || !S.general) return u;
      if (u._generalApplied === S.general.id) return u;
      const eff = S.general.effect || {};
      if (this.generalMatches(u, eff.filters)) {
        if (eff.atk) u.atk = Math.max(0, u.atk + eff.atk);
        if (eff.def) {
          u.def = Math.max(1, u.def + eff.def);
          u.maxDef = Math.max(1, u.maxDef + eff.def);
        }
        if (eff.fuel) u.fuel = Math.max(0, u.fuel + eff.fuel);
        if (eff.selfDef) u.selfDef = Math.max(0, (u.selfDef || 0) + eff.selfDef);
        if (eff.grantTags && eff.grantTags.length) {
          u.tags = (u.tags || []).slice();
          eff.grantTags.forEach(t => { if (u.tags.indexOf(t) < 0) u.tags.push(t); });
        }
        if (eff.striveBonus) u.striveBonus = (u.striveBonus || 0) + eff.striveBonus;
      }
      u._generalApplied = S.general.id;
      return u;
    }

    /** 在卡牌进入手牌/牌库/战场前应用将领加成（幂等） */
    prepareCard(sideId, card) {
      return this.applyGeneralToCard(sideId, card);
    }

    setGeneral(sideId, generalId, silent) {
      const S = this.S(sideId);
      const list = this.generalList(sideId);
      const def = list.find(g => g.id === generalId);
      if (!def) throw new Error('本阵营没有该将领卡');
      if (S.general && S.general.id !== generalId) throw new Error('本局已经选择过将领');
      S.general = Object.assign({}, def, { effect: Object.assign({}, def.effect, { filters: Object.assign({}, def.effect.filters) }) });
      S.hand.forEach(c => this.applyGeneralToCard(sideId, c));
      S.deck.forEach(c => this.applyGeneralToCard(sideId, c));
      S.discard.forEach(c => this.applyGeneralToCard(sideId, c));
      this.unitsOf(sideId).forEach(u => this.applyGeneralToUnit(u));
      if (!silent) {
        this.log(sideId, '【将领卡·' + def.name + '】' + def.title + '：' + def.desc, 'buff');
        this.ev({ t: 'generalPick', side: sideId, general: def });
      }
      return S.general;
    }

    autoAssignGeneral(sideId, silent) {
      const list = this.generalList(sideId);
      if (!list.length) return null;
      if (this.S(sideId).general) return this.S(sideId).general;
      return this.setGeneral(sideId, list[Math.floor(this.rand() * list.length)].id, silent);
    }

    /** 单位每回合可触发的奋战次数（基础 1 次，隆美尔使轻型装甲 +1） */
    striveMax(u) {
      if (!u) return 0;
      if (!this.hasTag(u, 'strive') && !this.tacticStrive(u)) return 0;
      return 1 + (u.striveBonus || 0);
    }

    /** 记录一次可撤销的玩家行动快照（只保留最近一步） */
    pushUndo(label) {
      const st = this.state;
      if (st.over || st.active !== 'player' || st.pending) return false;
      this.undoSnapshot = {
        label: label || '行动',
        state: JSON.parse(JSON.stringify(st)),
        rng: this.rng.getState()
      };
      return true;
    }

    canUndo() {
      return !!this.undoSnapshot && this.state.active === 'player' && !this.state.over && !this.state.pending;
    }

    undoLabel() { return this.undoSnapshot ? this.undoSnapshot.label : ''; }

    clearUndo() { this.undoSnapshot = null; }

    undoLast() {
      const snap = this.undoSnapshot;
      if (!snap) throw new Error('没有可撤销的行动');
      this.state = snap.state;
      this.rng.setState(snap.rng);
      this.undoSnapshot = null;
      this.events = [];
      this.state.events = [];
      this.log(null, '【撤销】已撤销：' + snap.label, 'sys');
      this.ev({ t: 'undo', label: snap.label });
      return snap.label;
    }

    /** 手动弃牌：仅在特色+研发手牌已满时可弃置 1 张，获得 2F */
    discardCard(sideId, cardUid) {
      const st = this.state;
      if (st.over) throw new Error('对局已结束');
      if (st.active !== sideId) throw new Error('不是你的回合');
      if (st.pending) throw new Error('还有待处理的选择');
      const S = this.S(sideId);
      if (this.nonRifleHandCount(sideId) < HAND_MAX) throw new Error('仅在手牌已满时可手动弃牌');
      const card = S.hand.find(c => c.uid === cardUid);
      if (!card) throw new Error('手牌中没有该卡');
      if (card.typeId === 'rifle') throw new Error('填线步兵不计入手牌上限，不能手动弃置');
      S.hand = S.hand.filter(c => c.uid !== cardUid);
      S.discard.push(card);
      S.f += 2;
      this.log(sideId, '【手动弃牌】弃置「' + card.name + '」，获得 +2F', 'buff');
      this.ev({ t: 'discard', side: sideId, card, gain: 2 });
      return card;
    }

    /* ---------------- 回合 ---------------- */
    startTurn(sideId, first) {
      const st = this.state;
      const S = this.S(sideId);
      // 战争长期化：40个己方回合后按剩余总部耐久判定
      if (st.turnOf[sideId] >= 40 && !st.over) {
        const p = st.sides.player.hp, e = st.sides.enemy.hp;
        st.over = true;
        st.winner = p === e ? 'draw' : (p > e ? 'player' : 'enemy');
        st.timeout = true;
        this.log(null, '战局陷入僵持，战争结束：按总部耐久判定', 'sys');
        this.ev({ t: 'over', winner: st.winner, timeout: true });
        return;
      }
      st.active = sideId;
      st.turnOf[sideId]++;
      st.turn++;
      st.frontLock[sideId] = false;
      if (sideId === 'player') this.undoSnapshot = null;

      // 重构 F 增长曲线：第1回合 4F；第2~5回合每回合 +2F（6/8/10/12F）；第6回合起每回合 +1F 至基础上限 16F
      const t = st.turnOf[sideId];
      S.fCapBase = t <= 5 ? (2 + t * 2) : Math.min(MAX_F, 12 + (t - 5));
      S.f = this.fCap(sideId) + S.bonusF;
      S.bonusF = 0;

      // 美国：工业实力（每回合额外 +3F）
      if (S.faction === 'white_eagle') {
        S.f += 3;
      }
      // 英国：皇家海空（每回合额外 +2F）
      if (S.faction === 'lion') {
        S.f += 2;
      }
      // 芬兰：极寒猎手（每回合额外 +1F）
      if (S.faction === 'finland') {
        S.f += 1;
      }
      // 意大利：轻装山地（每回合额外 +1F）
      if (S.faction === 'italy') {
        S.f += 1;
      }
      // 随机先后手的后手补偿：首次己方回合额外 +2F，并在正常抽牌后额外抽 1 张
      const secondFirstTurn = sideId === st.secondSide && t === 1;
      if (secondFirstTurn) S.f += 2;

      // 整备
      const reloadingNow = [];
      this.unitsOf(sideId).forEach(u => {
        if (u.suppressed) { u.ready = false; u.acted = true; }
        else { u.ready = true; u.acted = false; u.moved = false; }
        // 装弹：上一回合攻击过的装甲/炮兵，本回合无法攻击
        if (u.reloadNext) { u.reloading = true; u.reloadNext = false; reloadingNow.push(u.name); }
        else { u.reloading = false; }
        // 迟滞：上一回合被反坦攻击未受伤的重甲装甲，本回合无法移动
        if (u.sluggishNext) { u.sluggish = true; u.sluggishNext = false; }
        else { u.sluggish = false; }
        // 奋战：每回合限一次，回合开始时重置
        u.striveUsed = false;
      });
      if (reloadingNow.length) {
        this.log(sideId, '装弹：' + reloadingNow.join('、') + ' 本回合无法攻击', 'warn');
      }

      // 敌方炮击型海军：每个敌方回合开始时，对其所有单位造成 1 点伤害
      const enemyId = this.other(sideId);
      const shellShips = this.unitsOf(enemyId).filter(u => u.navy === 'shell');
      if (shellShips.length) {
        shellShips.forEach(ship => {
          const targets = this.unitsOf(sideId).slice();
          if (!targets.length) return;
          this.log(enemyId, '【炮击海军·' + ship.name + '】炮击' + this.sideName(sideId) + '全体单位，各造成1点伤害！', 'attack');
          this.ev({ t: 'ability', unit: ship.uid, name: '舰炮轰击', text: ship.name + ' 炮击全体敌军（-1）' });
          targets.forEach(v => {
            if (!v.dead) {
              this.ev({ t: 'attack', from: ship.uid, to: v.uid, dmg: 1, shelling: true, unitCat: ship.cat });
              this.dealDamage(v, 1, { kind: 'shelling' });
            }
          });
        });
        this.checkWin();
        if (st.over) return;
      }

      // 抽牌规则（正式版 1.5）：每个己方回合开始，加入 2 张 0F 填线步兵并抽 1 张特色牌；
      // 每 3 个己方回合（第 3、6、9…回合）额外将 1 张工程兵加入特色陆军手牌；
      // 每 4 个己方回合（第 4、8、12…回合）额外配发 1 张海军歼灭指令（正式版 1.4）。
      this.addRiflesToHand(sideId, 2);
      // 罗马尼亚：步兵人海（每回合额外补充 2 张 0F 填线步兵）
      if (S.faction === 'romania') this.addRiflesToHand(sideId, 2);
      this.draw(sideId, 1);
      if (t % 3 === 0) this.addEngineerToHand(sideId);
      if (t % 4 === 0) this.addNavalStrikeToHand(sideId);
      if (secondFirstTurn) {
        this.draw(sideId, 1);
        this.log(sideId, '【后手补偿】首回合额外 +2F，并额外抽 1 张特色牌', 'buff');
        this.ev({ t: 'compensation', side: sideId, f: 2, draw: 1 });
      }
      if (S.flags.drawBonus > 0) {
        const db = S.flags.drawBonus;
        S.flags.drawBonus = 0;
        this.draw(sideId, db);
      }
      if (S.flags.drawFull) {
        S.flags.drawFull = false;
        this.draw(sideId, Math.max(0, HAND_MAX - this.nonRifleHandCount(sideId)));
      }
      this.log(sideId, '—— ' + this.sideName(sideId) + '的回合开始（F ' + S.f + ' · +2填线步兵 · 抽1特色牌' +
        (S.faction === 'romania' ? ' +2人海填线兵' : '') +
        (t % 3 === 0 ? ' · +1工程兵' : '') +
        (t % 4 === 0 ? ' · +1歼灭指令' : '') + '）——', 'turn');
      this.ev({ t: 'turn', side: sideId });
    }

    endTurn(sideId) {
      const st = this.state;
      if (st.over) return;
      if (st.active !== sideId) throw new Error('不是你的回合');
      if (st.pending) throw new Error('还有待处理的选择');

      this.endTraps(sideId);

      // 解除压制，并解除友方「空优」施加在敌方单位上的攻击力归零效果
      this.unitsOf(sideId).forEach(u => { u.suppressed = false; u.ready = true; });
      const enemyId = this.other(sideId);
      this.unitsOf(enemyId).forEach(u => {
        if (u.atkZeroBy === sideId) { u.atkZeroBy = null; }
      });
      // 清除本回合限制
      st.frontLock[sideId] = false;
      const S = this.S(sideId);
      if (S.flags.noDeploy) S.flags.noDeploy = false;

      this.log(sideId, this.sideName(sideId) + '结束回合', 'turn');
      this.ev({ t: 'endturn', side: sideId });
      if (sideId === 'player') this.undoSnapshot = null;

      const next = this.other(sideId);
      this.startTurn(next, false);
    }

    /** 回合结束时的陷阱（触发式毒气）：同样触发后整条战线陷阱失效 */
    endTraps(endingSide) {
      for (const defSide of ['player', 'enemy']) {
        const list = this.state.traps[defSide];
        const gas = list.find(t => t.kind === 'gas');
        if (!gas) continue;
        const victims = [];
        for (let j = 0; j < COLS; j++) {
          const u = this.unitAt(defSide, 'front', j);
          if (u && u.side !== defSide && (u.cat === 'infantry' || u.cat === 'mobinf')) victims.push(u);
        }
        if (!victims.length) continue;
        this.clearTrapLine(defSide);
        this.log(defSide, '【陷阱·' + gas.name + '】在' + this.sideName(defSide) + '前线释放毒气！', 'trap');
        this.ev({ t: 'trap', trap: gas, side: defSide });
        victims.forEach(u => this.destroy(u, '毒气'));
      }
    }

    /* ---------------- 支援 / 攻击范围 ---------------- */
    /** 烟幕生效状态：防御力低于一半 */
    isSmokeActive(u) {
      return !!(u && !u.dead && this.hasTag(u, 'smoke') && u.def * 2 < u.maxDef);
    }

    isProtected(u) {
      if (u.cat === 'air' || u.cat === 'navy' || u.pos.row === 'hq') return false;
      // 互相掩护时都可以被攻击：拥有生效中掩护词条的单位自身不受相邻掩护保护
      if (this.hasTag(u, 'cover') && !this.isSmokeActive(u)) return false;
      const arr = this.B(u.pos.owner, u.pos.row);
      const left = arr[u.pos.idx - 1];
      const right = arr[u.pos.idx + 1];
      // 烟幕生效时，若具有掩护词条，掩护失效
      const cov = x => x && x.side === u.side && this.hasTag(x, 'cover') && !this.isSmokeActive(x);
      return cov(left) || cov(right);
    }

    /** 空军分工：fighter 战斗机 / tankhunt 反坦克功能机 / support 近距支援机 / bomber 轰炸机 */
    airRole(u) {
      if (!u || u.cat !== 'air') return null;
      return u.role || (u.fighter ? 'fighter' : 'bomber');
    }

    /** 防空火力：陆军【防空】与空军【空军防空】都可主动打空军，但只有陆军能被动拦截 */
    hasAntiAir(u) {
      return this.hasTag(u, 'antiair') || this.hasTag(u, 'air_antiair');
    }

    /** 反坦火力：陆军【反坦】与空军【空军反坦】都可打装甲，但只有陆军总部线能被动拦截 */
    hasAntiTank(u) {
      return this.hasTag(u, 'at') || this.hasTag(u, 'air_at');
    }

    /** 轻型/中型装甲：按兵种装甲等级判定；缺少等级数据时回退为重甲值 < 2 */
    isLightMediumArmor(u) {
      if (!u || u.dead || u.cat !== 'armor') return false;
      if (u.armorClass) return u.armorClass === 'light' || u.armorClass === 'medium';
      return (u.heavyArmor || 0) < 2;
    }

    /**
     * 护航候选：敌方战斗机来袭我方反坦克功能机/近距支援机时，我方在场且可出动的战斗机。
     */
    escortCandidates(a, d) {
      if (!a || !d || a.dead || d.dead) return [];
      if (a.side === d.side) return [];
      // 任何敌方空军攻击我方总部线非战斗机单位，都可触发护航
      if (a.cat !== 'air') return [];
      if (!d.pos || d.pos.row !== 'hq') return [];
      if (this.airRole(d) === 'fighter') return [];
      return this.unitsOf(d.side).filter(x =>
        !x.dead && x.side === d.side && x.uid !== d.uid &&
        this.airRole(x) === 'fighter' && this.hasTag(x, 'escort') &&
        !x.suppressed && !x.reloading && !x.reloadNext);
    }

    /** 兵种克制：攻击方能否攻击该目标 */
    canTargetCat(a, d) {
      if (!d) return false;
      // 炮兵专属主动攻击目标限制
      if (a.attackRule === 'at_ground') {
        return !!(d.cat === 'armor' || d.mech);
      }
      // 防空炮：仅可主动攻击敌方空军（被动防空拦截保持不变）
      if (a.attackRule === 'aa_only') return d.cat === 'air';
      if (a.attackRule === 'heavy_only') {
        return (d.heavyArmor || 0) > 0;
      }
      // 空军分工：战斗机 / 反坦克功能机 / 近距支援机 / 轰炸机
      if (a.cat === 'air') {
        const role = this.airRole(a);
        if (role === 'fighter') {
          return d.side !== a.side && d.pos && (d.pos.row === 'hq' || d.pos.row === 'navy');
        }
        if (role === 'tankhunt') {
          return d.cat === 'armor' && d.side !== a.side;
        }
        if (role === 'support') {
          if (d.side === a.side) return false;
          return d.cat === 'infantry' || d.cat === 'armor' || d.cat === 'mobinf' ||
            d.cat === 'artillery' || d.cat === 'navy';
        }
      }
      if (d.cat === 'navy') {
        if (d.navy === 'shell') return a.cat === 'air' || a.navy === 'shell';
        return a.cat === 'air';
      }
      if (d.cat === 'air') return this.hasAntiAir(a);
      if (d.cat === 'armor') {
        if (a.cat === 'armor') return true;
        return this.hasAntiTank(a) || this.hasTag(a, 'guerrilla') || this.hasTag(a, 'collection');
      }
      if (d.cat === 'mobinf' && d.mech) {
        if (a.cat === 'infantry') return this.hasAntiTank(a) || this.hasTag(a, 'guerrilla') || this.hasTag(a, 'collection');
        return true;
      }
      return true;
    }

    /** 隐蔽远射判定：隐蔽单位在己方预备线可直接攻击正前方战场（敌方前线或预备线，同列）的步兵单位 */
    isStealthSnipe(a, d) {
      if (!a || !d || !a.pos || !d.pos) return false;
      if (!this.hasTag(a, 'stealth')) return false;
      return a.pos.owner === a.side && a.pos.row === 'reserve' &&
        d.pos.owner !== a.side && (d.pos.row === 'front' || d.pos.row === 'reserve') &&
        a.pos.idx === d.pos.idx && d.cat === 'infantry';
    }

    /** 压制目标单位（隐蔽单位无法被压制） */
    suppressUnit(u, sourceName) {
      if (!u || u.dead) return false;
      if (this.hasTag(u, 'stealth')) {
        this.log(u.side, '「' + u.name + '」处于【隐蔽】，免疫压制', 'buff');
        return false;
      }
      u.suppressed = true;
      this.log(u.side, '「' + u.name + '」被' + (sourceName ? '【' + sourceName + '】' : '') + '压制', 'debuff');
      this.ev({ t: 'suppress', unit: u.uid });
      return true;
    }

    inAttackRange(a, d) {
      if (!a || !d) return false;
      // 炮击型海军可主动炮击敌方炮击型海军
      if (a.navy === 'shell') return d.navy === 'shell' && d.side !== a.side;
      if (a.cat === 'air') {
        const role = this.airRole(a);
        // 战斗机：无法攻击战场单位，只能攻击敌方总部线/海军线单位（空袭总部另由 legalTargets 判定）
        if (role === 'fighter') {
          if (d.pos.owner === a.side) return false;
          return d.pos.row === 'hq' || d.pos.row === 'navy';
        }
        // 反坦克功能机：只打装甲（含敌方总部线与突入我方预备线的装甲）
        if (role === 'tankhunt') return d.cat === 'armor';
        // 近距支援机：打所有陆军单位与敌方海军，但不能打敌方空军
        if (role === 'support') {
          if (d.cat === 'navy') return d.pos.owner !== a.side;
          return d.cat === 'infantry' || d.cat === 'armor' || d.cat === 'mobinf' || d.cat === 'artillery';
        }
        // 战术轰炸机：可攻击敌方前线、预备线、总部线与海军线单位
        if (d.cat === 'navy' || d.cat === 'air') return d.pos.owner !== a.side;
        if (d.pos.owner === a.side) return false;
        return d.pos.row === 'front' || d.pos.row === 'reserve' || d.pos.row === 'hq';
      }
      // 炮兵专属主动攻击射程：
      if (a.attackRule === 'heavy_only') {
        return d.pos.owner !== a.side && (d.heavyArmor || 0) > 0;
      }
      if (a.attackRule === 'at_ground') {
        return d.pos.owner !== a.side && (d.cat === 'armor' || d.mech) && d.pos.row !== 'navy';
      }
      // 防空炮：只能主动攻击敌方空军（无视距离）
      if (a.attackRule === 'aa_only') return d.cat === 'air' && d.pos.owner !== a.side;
      // 地面防空单位（防空步兵、防空坦克）可主动攻击敌方空军
      if (d.cat === 'air') return this.hasAntiAir(a) && d.pos.owner !== a.side;
      if (d.cat === 'navy' || d.pos.row === 'hq') return false;
      // 隐蔽单位在己方预备线可直接狙击正前方战场的步兵（无视前线阻挡）
      if (this.isStealthSnipe(a, d)) return true;
      if (a.pos.row === 'hq') {
        // 总部线单位：炮兵/反坦炮可支援战场，卫戍部队可射击进入己方预备线的敌军
        if (a.cat === 'artillery' && !a.noattack) return d.pos.owner !== a.side && (d.pos.row === 'front' || d.pos.row === 'reserve');
        return d.pos.owner === a.side && d.pos.row === 'reserve';
      }
      if (a.pos.owner === d.pos.owner) {
        // 严格相邻：同排左右一格，或前线/预备线同列
        if (a.pos.row === d.pos.row) return Math.abs(a.pos.idx - d.pos.idx) === 1;
        const pair = [a.pos.row, d.pos.row].sort().join(',');
        return pair === 'front,reserve' && a.pos.idx === d.pos.idx;
      }
      // 跨阵营：只认同列正对，不存在斜线
      if (a.pos.row === 'front' && d.pos.row === 'front') return a.pos.idx === d.pos.idx;
      // 越过空置的敌方前线打击其预备线：仅装甲与炮兵可用
      if (a.pos.row === 'front' && d.pos.row === 'reserve' && a.pos.idx === d.pos.idx) {
        if (a.cat !== 'armor' && a.cat !== 'artillery') return false;
        return !this.unitAt(d.pos.owner, 'front', d.pos.idx);
      }
      // 炮兵驻守预备线时的纵深射击：己方与敌方前线同列均为空才可直瞄
      if (a.cat === 'artillery' && a.pos.owner === a.side && a.pos.row === 'reserve' &&
        d.pos.owner !== a.side && d.pos.row === 'reserve' && a.pos.idx === d.pos.idx) {
        return !this.unitAt(a.side, 'front', a.pos.idx) && !this.unitAt(d.pos.owner, 'front', d.pos.idx);
      }
      return false;
    }

    /**
     * 敌军突入我方预备线后的攻击限制（正式版 1.1）：
     * 我方前线与总部线单位无法攻击它，但预备线同行单位可以正常攻击；
     * 空军与海军不受此限制。
     */
    invaderImmune(a, d) {
      if (!a || !d || !a.pos || !d.pos) return false;
      if (a.side === d.side) return false;
      if (d.pos.owner !== a.side || d.pos.row !== 'reserve') return false;
      if (a.cat === 'air' || a.cat === 'navy') return false;
      return a.pos.row === 'front' || a.pos.row === 'hq';
    }

    canAttack(a) {
      if (!a || a.dead) return false;
      if (!a.ready || a.acted || a.suppressed) return false;
      if (a.reloading) return false;
      if (a.cat === 'navy' && a.navy !== 'shell') return false;
      if (a.noattack) return false;
      return true;
    }

    /** 装甲、炮兵与所有空军需要装弹：行动后立即显示图标，下个己方回合无法攻击 */
    usesReload(u) { return u && (u.cat === 'armor' || u.cat === 'artillery' || u.cat === 'air'); }

    /** 行动后立即进入装弹：当回合显示【装】图标，下个己方回合清除 */
    markReloading(u) {
      if (!u || !this.usesReload(u)) return;
      u.reloading = true;
      u.reloadNext = true;
      this.ev({ t: 'reload', unit: u.uid, name: u.name, air: u.cat === 'air' });
    }

    /** 诊断为什么单位 a 不能攻击目标 d（返回清晰的中文原因） */
    whyCannotTarget(a, d) {
      if (!a || a.dead || !a.pos) return '我方单位无效';
      if (a.reloading) return '装弹中：本回合无法攻击';
      if (a.suppressed) return '已被压制，无法攻击';
      if (!a.ready || a.acted) return '本回合已行动完毕';
      if (a.noattack) return '该单位无法主动攻击（请使用技能）';
      if (a.cat === 'navy' && a.navy !== 'shell') return '该海军单位无法主动攻击';
      if (!d || d.dead || !d.pos) return '目标无效';
      if (d.side === a.side) return '不能攻击友方单位';
      if (a.attackRule === 'at_ground' && !(d.cat === 'armor' || d.mech)) {
        return '反坦克炮仅可主动攻击装甲或机械化步兵';
      }
      if (a.attackRule === 'aa_only' && d.cat !== 'air') return '防空炮仅可主动攻击敌方空军';
      if (a.attackRule === 'heavy_only' && !(d.heavyArmor > 0)) {
        return '重型高射反坦克炮仅可主动攻击拥有【重甲】的单位';
      }
      if (!this.canTargetCat(a, d)) {
        const role = this.airRole(a);
        if (role === 'fighter') return '战斗机无法攻击战场上的单位（仅可扫射、空袭总部或攻击敌方总部线/海军线）';
        if (role === 'tankhunt') return '反坦克功能机仅可攻击敌方装甲单位';
        if (role === 'support') return '近距支援机无法攻击敌方空军（仅可攻击陆军与海军）';
        if (d.navy === 'shell') return '炮击型海军只能由空军或炮击型海军消灭';
        if (d.cat === 'navy') return '只有空军可以攻击海军';
        if (d.cat === 'air') return '需要【防空】或【空军防空】词条才能攻击空军';
        if (d.cat === 'armor') return '需要装甲、【反坦】、【空军反坦】或【游击】才能攻击装甲单位';
        if (d.cat === 'mobinf' && d.mech) return '步兵需要【反坦】或【游击】才能攻击机械化步兵';
        return '兵种克制限制，无法攻击该目标';
      }
      if (this.invaderImmune(a, d)) return '突入我方预备线的敌军无法被前线或总部线单位攻击（仅可被预备线同行单位、空军或海军指令攻击）';
      if (a.cat !== 'air' && this.hasTag(d, 'smoke') && d.def * 2 < d.maxDef) return '目标【烟幕】生效（防御低于一半），陆军无法攻击';
      if (a.cat === 'air' && d.cat !== 'navy' && d.cat !== 'air' && this.airBlocked(a.side)) return '敌方【制空】海军在场，封锁了我方空军对地行动';
      if (this.isProtected(d)) {
        const arr = this.B(d.pos.owner, d.pos.row);
        const left = arr[d.pos.idx - 1];
        const right = arr[d.pos.idx + 1];
        const isCov = x => x && x.side === d.side && this.hasTag(x, 'cover') && !this.isSmokeActive(x);
        if (isCov(left)) return '受左侧「' + left.name + '」【掩护】保护，需先消灭掩护者';
        if (isCov(right)) return '受右侧「' + right.name + '」【掩护】保护，需先消灭掩护者';
        return '受相邻友军【掩护】保护，需先消灭掩护者';
      }
      if (!this.inAttackRange(a, d)) return '超出攻击射程（需同列正对或相邻格）';
      return null;
    }

    /** 无法攻击敌方总部的原因 */
    whyCannotAttackHQ(a) {
      if (!a || a.dead || !a.pos) return '我方单位无效';
      if (a.reloading) return '装弹中：本回合无法攻击';
      if (a.suppressed) return '已被压制，无法攻击';
      if (!a.ready || a.acted) return '本回合已行动完毕';
      if (a.noattack) return '该单位无法主动攻击';
      if (this.legalTargets(a.side, a).hq) return null;
      const enemyId = this.other(a.side);
      const airRole = this.airRole(a);
      if (a.cat === 'air' && (airRole === 'fighter' || airRole === 'support')) {
        if (this.airBlocked(a.side)) return '敌方【制空】海军在场，封锁了我方空军对地行动';
        const hasIn = this.B(enemyId, 'reserve').some(x => x && x.side === a.side);
        if (!hasIn) return (airRole === 'fighter' ? '战斗机' : '近距支援机') + '空袭总部需要敌方预备线已有我方突入单位';
        return '无法攻击总部';
      }
      if (a.cat === 'artillery') return '炮兵无法直接攻击总部';
      if (!(a.pos && a.pos.owner === enemyId && a.pos.row === 'reserve')) {
        return '需要我方单位突入敌方预备线才能攻击总部';
      }
      return '无法攻击总部';
    }

    /** 战前伤害与风险实时预览（纯计算，不修改任何状态） */
    previewAttack(sideId, a, target) {
      if (!a || a.dead) return null;
      const enemyId = this.other(sideId);
      const out = {
        dmg: 0, heavyReduced: 0, kills: false, willSluggish: false,
        aaRisk: 0, atIntercept: 0, atFirst: 0, ambushFirst: 0, counterDmg: 0,
        mutual50: false, blockAirSuicide: false, stealthSafe: false,
        willDie: false, targetDef: 0, remainingDef: 0, atkNow: this.attackPower(a, null),
        escort: false, selfDef: 0
      };
      if (!target) return null;
      const d = target.kind === 'hq' ? null : this.findUnit(enemyId, target.uid);
      if (target.kind !== 'hq' && !d) return null;
      if (d) { out.targetDef = d.def; out.remainingDef = d.def; }
      if (d) out.escort = this.escortCandidates(a, d).length > 0;
      // 按真实结算顺序累计伤害；被先手击落时后续火力不会开火。
      let remaining = a.def;
      const interceptLoss = guns => {
        let loss = 0;
        for (const gun of guns) {
          if (remaining <= 0) break;
          const hit = Math.max(0, this.attackPower(gun, a) - (a.heavyArmor || 0));
          loss += hit; remaining -= hit;
        }
        return loss;
      };
      // 1. 预估敌方防空拦截（每单位每回合最多1次，装弹/压制不拦截）
      if (a.cat === 'air') {
        const aa = this.unitsOf(enemyId).filter(x =>
          this.interceptReady(x) && x.cat !== 'air' && x.cat !== 'navy' &&
          this.hasAntiAir(x) && this.attackPower(x, a) > 0);
        out.aaRisk = interceptLoss(aa);
      }
      // 2. 预估敌方总部线反坦拦截（【伪装迷彩】免疫）
      if ((a.cat === 'armor' || a.mech) && !this.hasTag(a, 'camo')) {
        const atg = this.unitsOf(enemyId).filter(x =>
          this.interceptReady(x) && x.pos && x.pos.owner === enemyId && x.pos.row === 'hq' &&
          x.cat !== 'air' && x.cat !== 'navy' && this.hasAntiTank(x) && this.attackPower(x, a) > 0);
        out.atIntercept = interceptLoss(atg);
      }
      if (remaining <= 0) { out.willDie = true; out.prevented = true; return out; }
      if (target.kind === 'hq') {
        const raw = this.attackPower(a, null);
        out.dmg = (a.cat === 'air' && this.airRole(a) === 'fighter') ? Math.max(1, Math.floor(raw / 2)) : raw;
        out.kills = out.dmg >= this.S(enemyId).hp;
        out.willDie = (out.aaRisk + out.atIntercept) >= a.def;
        return out;
      }
      // 伏击 / 反坦先手：目标在敌方攻击前抢先造成伤害，若击杀则攻击无效。
      // 伏击为每名单位限一次，仅在第一次被敌方单位攻击时触发。
      const ambushFirst = this.hasTag(d, 'ambush') && !d.ambushUsed;
      const atFirstTrigger = (a.cat === 'armor' || a.mech) && this.hasTag(d, 'at');
      if (ambushFirst || atFirstTrigger) {
        const preIsAT = this.hasTag(d, 'at') && (a.cat === 'armor' || a.mech);
        const preDmg = Math.max(0, this.attackPower(d, a) - (preIsAT ? (a.heavyArmor || 0) : 0));
        if (ambushFirst) out.ambushFirst = preDmg;
        else out.atFirst = preDmg;
        remaining -= preDmg;
        if (remaining <= 0) { out.willDie = true; out.prevented = true; return out; }
      }
      const rawDmg = this.attackPower(a, d);
      const isAA = this.hasAntiAir(a) && d.cat === 'air';
      const isAT = this.hasAntiTank(a) && (d.cat === 'armor' || d.mech);
      if (d.heavyArmor > 0 && (isAA || isAT)) {
        out.heavyReduced = Math.min(rawDmg, d.heavyArmor);
        out.dmg = Math.max(0, rawDmg - d.heavyArmor);
      } else {
        out.dmg = rawDmg;
      }
      out.kills = out.dmg >= d.def;
      out.remainingDef = Math.max(0, d.def - out.dmg);
      if (!out.kills && d.cat === 'armor' && d.heavyArmor > 0 && this.hasAntiTank(a) && out.dmg === 0) {
        out.willSluggish = true;
      }
      if (a.cat === 'air' && this.hasTag(d, 'blockair')) {
        out.blockAirSuicide = true;
      }
      const stealthSnipe = this.isStealthSnipe(a, d);
      out.stealthSafe = stealthSnipe;
      const canBack = !stealthSnipe && a.cat !== 'artillery' && d.cat !== 'artillery' && d.cat !== 'navy' && !d.noattack &&
        this.canTargetCat(d, a) && this.inAttackRange(d, a) && !this.invaderImmune(d, a);
      // 自卫：被敌方战斗机攻击时，反击伤害按自卫数值结算，而非攻击力
      const selfDefBack = (this.airRole(a) === 'fighter' && (d.selfDef || 0) > 0) ? d.selfDef : 0;
      out.selfDef = selfDefBack;
      const back = selfDefBack > 0 ? selfDefBack : (canBack ? this.attackPower(d, a) : 0);
      if (!out.blockAirSuicide && !out.kills) out.counterDmg = Math.max(0, back);
      else if (!out.blockAirSuicide && out.kills && back > 0 && back >= remaining) out.mutual50 = true;
      // willDie 表示必死；50% 临死反击单列 mutual50，不能显示为必死。
      out.willDie = (!out.kills && !this.hasTag(a, 'guerrilla') && out.counterDmg >= remaining) || out.blockAirSuicide;
      out.randomDodge = this.hasTag(d, 'guerrilla') || (out.counterDmg > 0 && this.hasTag(a, 'guerrilla'));
      return out;
    }

    /** 有效目标（含掩护/烟幕/制空/预备线攻击限制过滤） */
    canBeTargeted(a, d) {
      if (!a || a.dead || !a.pos || !d || d.dead || !d.pos || a.side === d.side) return false;
      if (!this.canTargetCat(a, d)) return false;
      if (!this.inAttackRange(a, d)) return false;
      if (this.invaderImmune(a, d)) return false;
      if (a.cat !== 'air' && this.hasTag(d, 'smoke') && d.def * 2 < d.maxDef) return false;
      // 制空：敌方空军仍可攻击海军，但无法攻击地面目标
      if (a.cat === 'air' && d.cat !== 'navy' && d.cat !== 'air' && this.airBlocked(a.side)) return false;
      if (this.isProtected(d)) return false;
      return true;
    }

    /* ---------------- 部署 ---------------- */
    /** 战场外（总部线）强制部署判定：防空 / 反坦 / 群伤 / 固定 / 炮兵 只能先部署在总部线 */
    mustDeployHQ(card) {
      if (!card) return false;
      if (card.place === 'air' || card.place === 'hq') return true;
      if (card.cat === 'artillery' || card.immobile) return true;
      const tags = card.tags || [];
      return tags.indexOf('antiair') >= 0 || tags.indexOf('at') >= 0 || tags.indexOf('aoe') >= 0;
    }

    deployRows(sideId, card) {
      const rows = [];
      const add = (row, count) => {
        for (let i = 0; i < count; i++) {
          if (!this.unitAt(sideId, row, i)) rows.push({ owner: sideId, row, idx: i });
        }
      };
      if (card.place === 'navy') { add('navy', NAVY_SLOTS); return rows; }
      if (this.mustDeployHQ(card)) { add('hq', HQ_SLOTS); return rows; }
      if (card.place === 'reserve') { add('reserve', COLS); return rows; }
      // 步兵：不具有【反坦】/【防空】/【突击】时只能部署在预备线；
      // 【反坦】【防空】步兵已由 mustDeployHQ 强制部署在总部线，拥有【突击】的步兵保留原有预备线/总部线并追加己方前线。
      if (card.cat === 'infantry') {
        add('reserve', COLS);
        if ((card.tags || []).indexOf('assault') >= 0) {
          add('hq', HQ_SLOTS);
          add('front', COLS);
        }
        return rows;
      }
      // flex：其余常规兵种可在预备线 / 总部线
      add('reserve', COLS);
      add('hq', HQ_SLOTS);
      return rows;
    }

    canDeploy(sideId, card, target) {
      const S = this.S(sideId);
      if (this.state.over) return false;
      if (this.state.active !== sideId) return false;
      if (this.state.pending) return false;
      if (S.flags.noDeploy) return false;
      if (!S.hand.some(c => c.uid === card.uid)) return false;
      if (S.f < card.cost) return false;
      const rows = this.deployRows(sideId, card);
      if (!target) return rows.length > 0;
      if (card.place === 'air' && this.countAir(sideId) >= HQ_SLOTS) return false;
      return rows.some(r => r.row === target.row && r.idx === target.idx);
    }

    deploy(sideId, cardUid, target) {
      const S = this.S(sideId);
      if (this.state.over) throw new Error('对局已结束');
      if (this.state.active !== sideId) throw new Error('不是你的回合');
      if (this.state.pending) throw new Error('还有待处理的选择');
      if (S.flags.noDeploy) throw new Error('本回合无法部署单位');
      const card = S.hand.find(c => c.uid === cardUid);
      if (!card) throw new Error('手牌中没有该卡');
      if (!this.canDeploy(sideId, card, target)) throw new Error('无法在该位置部署：' + card.name);
      if (!this.pay(sideId, card.cost)) throw new Error('费用不足');

      S.hand = S.hand.filter(c => c.uid !== cardUid);

      if (card.navy === 'support') {
        this.resolveNavySupport(sideId, card);
        return true;
      }

      const u = this.makeUnit(sideId, card);
      this.placeUnit(u, target.owner, target.row, target.idx);
      this.ev({ t: 'deploy', unit: u });
      this.log(sideId, this.sideName(sideId) + '部署「' + card.name + '」到' + ROW_CN[target.row], 'deploy');

      this.onDeploy(sideId, u);
      this.checkWin();
      return true;
    }

    countAir(sideId) {
      return this.unitsOf(sideId).filter(u => u.cat === 'air').length;
    }

    /* ---------------- 牌局内研发系统 ---------------- */
    canResearch(sideId, typeId) {
      if (this.state.over) return false;
      if (this.state.active !== sideId) return false;
      if (this.state.pending) return false;
      const S = this.S(sideId);
      const list = D.RESEARCH[S.faction] || [];
      if (list.indexOf(typeId) < 0) return false;
      const base = D.UNIT_TYPES[typeId];
      if (!base || !base.pCost) return false;
      if (S.p < base.pCost) return false;
      if (this.nonRifleHandCount(sideId) >= HAND_MAX) return false;
      return true;
    }

    research(sideId, typeId) {
      if (this.state.over) throw new Error('对局已结束');
      if (this.state.active !== sideId) throw new Error('不是你的回合');
      if (this.state.pending) throw new Error('还有待处理的选择');
      const S = this.S(sideId);
      const list = D.RESEARCH[S.faction] || [];
      if (list.indexOf(typeId) < 0) throw new Error('本阵营无法研发该项目');
      const base = D.UNIT_TYPES[typeId];
      if (!base || !base.pCost) throw new Error('无效研发项目');
      if (S.p < base.pCost) throw new Error('研发点不足（需要 ' + base.pCost + 'P）');
      if (this.nonRifleHandCount(sideId) >= HAND_MAX) throw new Error('特色手牌已满（上限 ' + HAND_MAX + ' 张），无法加入研发卡');

      S.p -= base.pCost;
      S.researched++;
      const card = D.buildCard(S.faction, typeId);
      card.uid = this.newUid();
      this.prepareCard(sideId, card);
      S.hand.push(card);
      this.log(sideId, '【科技研发】' + this.sideName(sideId) + '消耗 ' + base.pCost + 'P，研发「' + card.name + '」并加入手牌！', 'buff');
      this.ev({ t: 'research', side: sideId, card });
      return card;
    }

    makeUnit(sideId, card) {
      this.prepareCard(sideId, card);
      return {
        uid: this.newUid(),
        cardUid: card.uid,
        side: sideId,
        faction: card.faction || this.S(sideId).faction,
        typeId: card.typeId,
        name: card.name,
        cat: card.cat,
        art: card.art || card.cat,
        cost: card.cost,
        pCost: card.pCost || 0,
        isResearch: !!card.isResearch,
        fighter: !!card.fighter,
        role: card.role || (card.cat === 'air' ? (card.fighter ? 'fighter' : 'bomber') : null),
        selfDef: card.selfDef || 0,
        striveBonus: card.striveBonus || 0,
        heavyArmor: card.heavyArmor || 0,
        armorClass: card.armorClass || null,
        attackRule: card.attackRule || null,
        atk: card.atk,
        def: card.def,
        maxDef: card.maxDef,
        fuel: card.fuel,
        tags: card.tags.slice(),
        mech: card.mech,
        immobile: card.immobile,
        noattack: card.noattack,
        navy: card.navy,
        effect: card.effect,
        place: card.place,
        ready: card.tags.indexOf('maneuver') >= 0,
        acted: false,
        moved: false,
        reloading: false,
        reloadNext: false,
        interceptTurn: -1,
        sluggish: false,
        sluggishNext: false,
        striveUsed: false,
        ambushUsed: false,
        summoned: this.state.turn,
        suppressed: false,
        _generalApplied: card._generalApplied || null,
        pos: null,
        dead: false
      };
    }

    onDeploy(sideId, u) {
      const S = this.S(sideId);
      const enemyId = this.other(sideId);

      // 租借：拥有【租借】的单位部署时，从援助国同类兵种中随机征调 3 张备选
      if (this.hasTag(u, 'lease')) this.startLease(sideId, u);

      // 协同
      if (this.hasTag(u, 'synergy')) {
        const row = (u.pos.row === 'front' || u.pos.row === 'reserve') ? u.pos.row : 'reserve';
        const cells = [];
        const arr = this.B(u.pos.owner, row);
        [u.pos.idx - 1, u.pos.idx + 1].forEach(i => {
          if (i >= 0 && i < COLS && !arr[i]) cells.push(i);
        });
        if (cells.length) {
          const idx = cells[Math.floor(this.rand() * cells.length)];
          const card = D.buildCard(S.faction, 'rifle');
          card.name = '协同步兵';
          card.atk = Math.max(1, Math.floor(u.atk / 2));
          card.def = Math.max(1, Math.floor(u.maxDef / 2));
          card.maxDef = card.def;
          const token = this.makeUnit(sideId, card);
          token.ready = false;
          this.placeUnit(token, u.pos.owner, row, idx);
          this.log(sideId, '【协同】生成一名协同步兵（' + card.atk + '/' + card.def + '）', 'buff');
          this.ev({ t: 'deploy', unit: token });
        }
      }

      // 维修
      if (this.hasTag(u, 'repair')) {
        const targets = this.unitsOf(sideId).filter(x =>
          x !== u && (x.cat === 'armor' || (x.cat === 'mobinf' && x.mech)) && x.def < x.maxDef);
        if (targets.length) {
          this.state.pending = { side: sideId, kind: 'repair', unitUid: u.uid, targets: targets.map(t => t.uid), label: '维修：选择一个目标完全修复' };
          S.pendingUnit = u;
          return;
        }
      }

      // 部署效果
      if (u.typeId === 'atinf') {
        const targets = this.unitsOf(enemyId).filter(x => x.cat === 'armor');
        if (targets.length) {
          this.state.pending = { side: sideId, kind: 'at_inf', unitUid: u.uid, targets: targets.map(t => t.uid), label: '反装甲步兵：选择一个敌方装甲单位（50%几率造成伤害）' };
          S.pendingUnit = u;
        }
        return;
      }
      if (u.typeId === 'atgun') {
        const targets = this.unitsOf(enemyId).filter(x => x.cat === 'armor' || (x.cat === 'mobinf' && x.mech));
        if (targets.length) {
          this.state.pending = { side: sideId, kind: 'at_gun', unitUid: u.uid, targets: targets.map(t => t.uid), label: '反坦克炮：选择一个敌方装甲或机械化步兵，造成伤害（可被反击）' };
          S.pendingUnit = u;
        }
        return;
      }
      if (u.typeId === 'engineer') {
        const options = [
          {
            id: 'repair', label: '维修装甲', desc: '完全修复一个己方装甲或机械化单位。', need: 'repairable'
          },
          {
            id: 'grant_at', label: '赋予【反坦】', desc: '选择一个战场上的友方单位，使其获得【反坦】。', need: 'battlefield', needTag: 'at'
          },
          {
            id: 'grant_maneuver', label: '赋予【机动】', desc: '选择一个战场上的友方单位，使其获得【机动】。', need: 'battlefield', needTag: 'maneuver'
          },
          {
            id: 'grant_antiair', label: '赋予【防空】', desc: '选择一个战场上的友方单位，使其获得【防空】。', need: 'battlefield', needTag: 'antiair'
          },
          {
            id: 'fortify', label: '增固单位', desc: '选择一个友方坦克或步兵，进行重甲 / 伪装迷彩 / 隐蔽 / 强化增固。', need: 'fortify'
          }
        ];
        options.unshift(this.frontFallen(sideId)
          ? { id: 'heal', label: '修复总部', desc: '我方前线被敌军占据，无法布置陷阱：为总部恢复 3 点生命。' }
          : { id: 'trap', label: '布置陷阱', desc: '从全部陷阱卡中选择一张，布置到己方前线（覆盖整条战线）。' });
        this.state.pending = {
          side: sideId, kind: 'engineer', unitUid: u.uid,
          label: '工程兵：选择一项部署效果', options
        };
        S.pendingUnit = u;
      }
    }

    /** 租借：从援助国同兵种随机征调 3 张，交由玩家三选一 */
    startLease(sideId, u) {
      const S = this.S(sideId);
      const aid = S.aid;
      if (!aid || !u) return false;
      const roster = (D.FACTIONS[aid] && D.FACTIONS[aid].roster) || [];
      const types = [];
      roster.forEach(entry => {
        const type = entry[0];
        const base = D.UNIT_TYPES[type];
        if (!base || base.isResearch) return;
        if (base.cat !== u.cat) return;
        if (types.indexOf(type) < 0) types.push(type);
      });
      if (!types.length) return false;
      this.shuffle(types);
      const cards = types.slice(0, 3).map(type => {
        const c = D.buildCard(aid, type);
        c.uid = this.newUid();
        return c;
      });
      this.log(sideId, '【租借】「' + u.name + '」部署：从援助国' + D.FACTIONS[aid].name + '征调 3 张同类兵种装备', 'buff');
      this.ev({ t: 'ability', unit: u.uid, name: '租借', text: '【租借】' + u.name + ' 征调装备' });
      this.state.pending = {
        side: sideId,
        kind: 'lease',
        unitUid: u.uid,
        fromFaction: aid,
        cards,
        label: '租借：从援助国「' + D.FACTIONS[aid].name + '」的同类兵种中选择 1 张加入特色手牌'
      };
      return true;
    }

    frontFallen(sideId) {
      return this.B(sideId, 'front').some(u => u && u.side !== sideId);
    }

    healHQ(sideId, amount) {
      const S = this.S(sideId);
      S.hp = Math.min(S.maxHp, S.hp + amount);
      this.ev({ t: 'hqheal', side: sideId, amount });
    }

    /* ---------------- 移动 & 换位 ---------------- */
    legalMoves(sideId, u) {
      if (!u || u.dead || !u.ready || u.acted || u.suppressed || u.moved || u.sluggish) return [];
      if (u.cat === 'air' || u.cat === 'navy' || u.immobile) return [];
      // 烟幕生效（防御力低于一半）时无法移动
      if (this.isSmokeActive(u)) return [];
      if (u.pos.row === 'hq') {
        // 总部线非固定单位（含步兵/装甲/机动步兵）可移入战场（己方预备线空位）
        const out = [];
        for (let i = 0; i < COLS; i++) if (!this.unitAt(sideId, 'reserve', i)) out.push({ owner: sideId, row: 'reserve', idx: i });
        return out;
      }
      const out = [];
      const pos = u.pos;
      const push = (owner, row, idx) => {
        const arr = this.B(owner, row);
        if (idx < 0 || idx >= arr.length) return;
        if (arr[idx]) return;
        out.push({ owner, row, idx });
      };
      // 同排左右
      push(pos.owner, pos.row, pos.idx - 1);
      push(pos.owner, pos.row, pos.idx + 1);
      if (pos.owner === sideId) {
        if (pos.row === 'reserve') push(sideId, 'front', pos.idx);
        if (pos.row === 'front') {
          push(sideId, 'reserve', pos.idx);
          // 挺进敌方前线
          if (!this.state.frontLock[sideId] && !this.unitAt(this.other(sideId), 'front', pos.idx)) {
            out.push({ owner: this.other(sideId), row: 'front', idx: pos.idx });
          }
        }
      } else {
        // 已突入敌方纵深的单位
        if (pos.row === 'front') push(pos.owner, 'reserve', pos.idx);
        if (pos.row === 'front') push(sideId, 'front', pos.idx); // 撤回
      }
      // 去重
      const seen = new Set();
      return out.filter(m => {
        const k = m.owner + m.row + m.idx;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    }

    move(sideId, unitUid, target) {
      if (this.state.over) throw new Error('对局已结束');
      if (this.state.active !== sideId) throw new Error('不是你的回合');
      if (this.state.pending) throw new Error('还有待处理的选择');
      const u = this.findUnit(sideId, unitUid);
      if (!u) throw new Error('单位不存在');
      const legal = this.legalMoves(sideId, u).some(m => m.owner === target.owner && m.row === target.row && m.idx === target.idx);
      if (!legal) throw new Error('无法移动到该位置');
      const moveCost = this.fuelCost(sideId, u);
      if (moveCost > 0 && !this.pay(sideId, moveCost)) throw new Error('油费不足');

      // 敌方总部线反坦拦截（装甲/机械化步兵行动前）
      this.armorReact(sideId, u);
      if (u.dead) { this.checkWin(); return true; }

      const from = { owner: u.pos.owner, row: u.pos.row, idx: u.pos.idx };
      this.removeUnit(u);
      this.placeUnit(u, target.owner, target.row, target.idx);
      u.moved = true;
      this.ev({ t: 'move', unit: u, unitCat: u.cat, unitType: u.typeId, from, to: target });
      this.log(sideId, '「' + u.name + '」移动至' + this.sideName(target.owner) + ROW_CN[target.row] + '[' + (target.idx + 1) + ']', 'move');

      // 进入敌方前线 → 触发陷阱
      if (target.owner !== sideId && target.row === 'front') {
        this.checkTraps(sideId, target.owner, target.idx, u);
      }
      this.checkWin();
      return true;
    }

    /** 换位：同排左右相邻或同列前线/预备线相邻的两个友方非固定单位可互换位置；换位算作移动行动（换位后仅可攻击） */
    legalSwaps(sideId, u) {
      if (!u || u.dead || !u.ready || u.acted || u.suppressed || u.moved || u.sluggish) return [];
      if (u.cat === 'air' || u.cat === 'navy' || u.immobile || this.isSmokeActive(u)) return [];
      if (!u.pos || (u.pos.row !== 'front' && u.pos.row !== 'reserve')) return [];
      const out = [];
      const seen = new Set();
      const consider = (row, idx) => {
        const arr = this.B(u.pos.owner, row);
        if (idx < 0 || idx >= arr.length) return;
        const v = arr[idx];
        if (!v || v.side !== sideId || v.immobile || v.suppressed || v.sluggish || this.isSmokeActive(v)) return;
        const key = v.uid;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({ owner: u.pos.owner, row, idx, uid: v.uid });
      };
      // 左右换位
      consider(u.pos.row, u.pos.idx - 1);
      consider(u.pos.row, u.pos.idx + 1);
      // 前后换位：同列的前线 ⇄ 预备线
      consider(u.pos.row === 'front' ? 'reserve' : 'front', u.pos.idx);
      return out;
    }

    swap(sideId, unitUid, targetUid) {
      if (this.state.over) throw new Error('对局已结束');
      if (this.state.active !== sideId) throw new Error('不是你的回合');
      if (this.state.pending) throw new Error('还有待处理的选择');
      const u = this.findUnit(sideId, unitUid);
      const v = this.findUnit(sideId, targetUid);
      if (!u || !v) throw new Error('单位不存在');
      const legal = this.legalSwaps(sideId, u).some(s => s.uid === v.uid);
      if (!legal) throw new Error('无法与该单位换位');
      const swapCost = this.fuelCost(sideId, u);
      if (swapCost > 0 && !this.pay(sideId, swapCost)) throw new Error('油费不足');

      this.armorReact(sideId, u);
      if (u.dead) { this.checkWin(); return true; }

      const from = { owner: u.pos.owner, row: u.pos.row, idx: u.pos.idx };
      const to = { owner: v.pos.owner, row: v.pos.row, idx: v.pos.idx };
      this.removeUnit(u);
      this.removeUnit(v);
      this.placeUnit(u, to.owner, to.row, to.idx);
      this.placeUnit(v, from.owner, from.row, from.idx);
      u.moved = true; // 换位后仅可攻击
      const dir = from.row === to.row ? '左右' : '前后';
      this.S(sideId).lastSwapTurn = this.state.turnOf[sideId];
      this.ev({ t: 'swap', from: u.uid, to: v.uid, dir, name: u.name + ' ⇄ ' + v.name });
      this.log(sideId, '【' + dir + '换位】「' + u.name + '」与「' + v.name + '」交换位置（换位后仅可攻击）', 'move');
      // 被换位的单位同样消耗本回合移动机会，但保留攻击机会
      v.moved = true;
      this.checkWin();
      return true;
    }

    findUnit(sideId, uid) {
      const id = Number(uid);
      if (!isFinite(id)) return null;
      return this.unitsOf(sideId).find(u => u.uid === id) || null;
    }

    /* ---------------- 陷阱（整条战线生效） ---------------- */
    trapMatches(trap, unit) {
      const cat = unit.cat;
      if (trap.kind === 'mine_at') return cat === 'armor';
      if (trap.kind === 'mine_ap') return cat === 'infantry' || cat === 'mobinf';
      if (trap.kind === 'wire') return cat === 'infantry' || cat === 'mobinf';
      if (trap.kind === 'ditch') return (unit.typeId === 'ltank' || unit.typeId === 'mtank' || unit.typeId === 'recon_armor' || unit.typeId === 'aatank' || unit.typeId === 'flame' || unit.typeId === 'td') || (cat === 'mobinf' && unit.mech);
      return false;
    }

    /** 任一格触发后，整条战线的陷阱全部失效 */
    clearTrapLine(defSide) {
      const list = this.state.traps[defSide];
      this.state.traps[defSide] = [];
      return list;
    }

    checkTraps(attackerSide, defSide, idx, unit) {
      const list = this.state.traps[defSide];
      if (!list.length) return;
      let trap = null;
      for (let i = 0; i < list.length; i++) {
        if (this.trapMatches(list[i], unit)) { trap = list[i]; break; }
      }
      if (!trap) return;

      const others = list.length - 1;
      this.clearTrapLine(defSide);
      this.log(defSide, '【陷阱·' + trap.name + '】在' + this.sideName(attackerSide) + '进入前线时触发！整条战线其余陷阱失效', 'trap');
      this.ev({ t: 'trap', trap, side: defSide });

      if (trap.kind === 'mine_at' || trap.kind === 'mine_ap') {
        this.destroy(unit, trap.name);
        return;
      }
      if (trap.kind === 'wire' || trap.kind === 'ditch') {
        this.dealDamage(unit, trap.dmg, { kind: 'trap' });
        if (trap.lock) {
          this.state.frontLock[attackerSide] = true;
          this.log(defSide, '【' + trap.name + '】' + this.sideName(attackerSide) + '本回合无法再进入前线', 'trap');
        }
      }
    }

    /* ---------------- 攻击 ---------------- */
    legalTargets(sideId, u) {
      if (!this.canAttack(u)) return { units: [], hq: false };
      const enemyId = this.other(sideId);
      const units = this.unitsOf(enemyId).filter(d => this.canBeTargeted(u, d));
      let hq = false;
      if (u.pos.owner === enemyId && u.pos.row === 'reserve' && u.cat !== 'artillery') {
        hq = true;
      }
      // 战斗机与近距支援机可以在敌方预备线有我方突入单位的情况下空袭敌方总部
      const airRole = this.airRole(u);
      if (u.cat === 'air' && (airRole === 'fighter' || airRole === 'support') && !this.airBlocked(sideId)) {
        const hasInEnemyReserve = this.B(enemyId, 'reserve').some(x => x && x.side === sideId);
        if (hasInEnemyReserve) hq = true;
      }
      return { units, hq };
    }

    attack(sideId, unitUid, target) {
      if (this.state.over) throw new Error('对局已结束');
      if (this.state.active !== sideId) throw new Error('不是你的回合');
      if (this.state.pending) throw new Error('还有待处理的选择');
      const a = this.findUnit(sideId, unitUid);
      if (!a) throw new Error('单位不存在');
      if (!this.canAttack(a)) throw new Error('该单位本回合无法攻击');
      const enemyId = this.other(sideId);

      // 护航：敌方空军攻击我方总部线非战斗机单位时，若我方场上有可用战斗机则强制交战
      if (target.kind === 'unit') {
        const escortTarget = this.findUnit(enemyId, target.uid);
        const fighters = this.escortCandidates(a, escortTarget);
        if (fighters.length) {
          const legal = this.legalTargets(sideId, a);
          if (!legal.units.some(x => x.uid === escortTarget.uid)) throw new Error('无法攻击该目标');
          if (!this.pay(sideId, this.fuelCost(sideId, a))) throw new Error('油费不足');
          // 出动即消耗行动与油费：即使被护航拦下，本次出击也已执行
          a.acted = true; a.ready = false;
          this.markReloading(a);
          this.state.pending = {
            side: escortTarget.side,
            kind: 'escort',
            attackerUid: a.uid,
            targetUid: escortTarget.uid,
            candidates: fighters.map(f => f.uid),
            label: '护航：敌方空军来袭，选择一架我方战斗机强制与其交战（双方互相击毁则直接同归于尽）'
          };
          return true;
        }
      }
      return this._resolveAttack(sideId, a, target);
    }

    /** 执行一次攻击结算（护航判定已完成） */
    _resolveAttack(sideId, a, target, opts) {
      if (!a || a.dead) return false;
      const paid = !!(opts && opts.paid);
      const enemyId = this.other(sideId);

      if (target.kind === 'hq') {
        if (!paid) {
          const legal = this.legalTargets(sideId, a);
          if (!legal.hq) throw new Error('无法攻击总部');
        }
        if (!paid) {
          if (!this.pay(sideId, this.fuelCost(sideId, a))) throw new Error('油费不足');
          a.acted = true; a.ready = false;
          this.markReloading(a);
        }
        this.airReact(sideId, a);
        if (a.dead) { this.checkWin(); return true; }
        this.armorReact(sideId, a);
        if (a.dead) { this.checkWin(); return true; }
        const rawDmg = this.attackPower(a, null);
        const isAirHq = a.cat === 'air' && this.airRole(a) === 'fighter';
        const dmg = isAirHq ? Math.max(1, Math.floor(rawDmg / 2)) : rawDmg;
        this.log(sideId, '「' + a.name + '」' + (isAirHq ? '空袭' : '攻击') + this.sideName(enemyId) + '总部，造成' + dmg + '点伤害' + (isAirHq ? '（半伤）' : '') + '！', 'attack');
        this.state.sides[enemyId].hp -= dmg;
        this.ev({ t: 'hqhit', side: enemyId, amount: dmg, fromName: a.name });
        this.checkWin();
        if (!this.state.over) this.triggerAntiPersonnel(sideId, a);
        return true;
      }

      const d = this.findUnit(enemyId, target.uid);
      if (!d) throw new Error('目标不存在');
      if (!paid) {
        const legal = this.legalTargets(sideId, a);
        if (!legal.units.some(x => x.uid === d.uid)) throw new Error('无法攻击该目标');
      }
      if (!paid) {
        if (!this.pay(sideId, this.fuelCost(sideId, a))) throw new Error('油费不足');
        a.acted = true; a.ready = false;
        this.markReloading(a);
      }

      // 1. 防空拦截：敌方空军行动前先承受防空伤害，若击杀则行动无效
      this.airReact(sideId, a);
      if (a.dead) { this.checkWin(); return true; }

      // 2. 总部线反坦拦截：装甲/机械化步兵行动前先承受敌方总部线反坦伤害，若击杀则行动无效
      this.armorReact(sideId, a);
      if (a.dead) { this.checkWin(); return true; }

      // 3. 伏击 / 反坦先手：目标在敌方攻击前抢先造成伤害，若击杀则攻击无效
      // 伏击为每名单位限一次：第一次被敌方单位攻击时触发，之后不再抢先反击。
      const ambushFirst = this.hasTag(d, 'ambush') && !d.ambushUsed;
      const atFirstTrigger = (a.cat === 'armor' || a.mech) && this.hasTag(d, 'at');
      if ((ambushFirst || atFirstTrigger) && !d.dead) {
        if (ambushFirst) d.ambushUsed = true;
        const preDmg = this.attackPower(d, a);
        if (preDmg > 0) {
          const preLabel = ambushFirst ? '伏击' : '反坦先手';
          this.log(enemyId, '【' + preLabel + '】「' + d.name + '」抢先' + (ambushFirst ? '伏击' : '迎击') + '「' + a.name + '」，造成' + preDmg + '点伤害' + (ambushFirst ? '（本局首次）' : '') + '！', 'attack');
          this.ev({ t: 'attack', from: d.uid, to: a.uid, dmg: preDmg, counter: true, text: '【' + preLabel + '】' + d.name + ' ' + (ambushFirst ? '伏击' : '迎击') + ' ' + a.name + ' (-' + preDmg + ')' });
          const preOpts = ambushFirst ? { kind: 'ambush', attacker: d, p: true } : { kind: 'at_first', attacker: d, p: true };
          this.dealDamage(a, preDmg, preOpts);
          // 迟滞：反坦单位抢先迎击重甲装甲且造成 0 伤时同样触发
          this.maybeSluggishByAT(a, d, preOpts.dealt);
          if (a.dead) {
            this.log(sideId, '「' + a.name + '」被' + preLabel + '摧毁，攻击无效！', 'warn');
            this.checkWin();
            return true;
          }
        }
      }

      // 隐蔽单位在预备线远射正前方战场步兵时，不受到反击伤害
      const stealthSnipe = this.isStealthSnipe(a, d);
      // 炮兵主动发起攻击时，敌方无法反击
      const canBack = !stealthSnipe && a.cat !== 'artillery' && d.cat !== 'artillery' && d.cat !== 'navy' && !d.noattack &&
        this.canTargetCat(d, a) && this.inAttackRange(d, a) && !this.invaderImmune(d, a);
      // 自卫：被敌方战斗机攻击时，反击伤害按自卫数值结算，而非攻击力
      const selfDefBack = (this.airRole(a) === 'fighter' && (d.selfDef || 0) > 0) ? d.selfDef : 0;
      const back = selfDefBack > 0 ? selfDefBack : (canBack ? this.attackPower(d, a) : 0);

      const dmg = this.attackPower(a, d);
      this.ev({ t: 'attack', from: a.uid, to: d.uid, dmg, unitCat: a.cat, unitType: a.typeId, text: a.name + (stealthSnipe ? ' 隐蔽狙击 ' : ' 攻击 ') + d.name + ' (-' + dmg + ')' });
      this.log(sideId, '「' + a.name + '」' + (stealthSnipe ? '隐蔽狙击' : '攻击') + '「' + d.name + '」，造成' + dmg + '点伤害' + (stealthSnipe ? '（不受反击）' : ''), 'attack');
      const dmgOpts = { kind: 'attack', attacker: a, dealt: 0, p: true };
      this.dealDamage(d, dmg, dmgOpts);

      // 迟滞：拥有重甲的装甲单位被反坦单位主动攻击且未受到伤害时，下个回合无法移动
      this.maybeSluggishByAT(d, a, dmgOpts.dealt);
      // 收缴：拥有【收缴】的单位消灭敌方单位时，复制该单位并转为己方阵营加入手牌
      if (d.dead && this.hasTag(a, 'collection')) this.collectSpoils(sideId, d);

      // 制空词条：若防空型海军被敌方空军攻击，消灭该空军
      if (a.cat === 'air' && this.hasTag(d, 'blockair') && !a.dead) {
        this.log(enemyId, '【制空拦截】「' + d.name + '」防空火力击落了来袭的「' + a.name + '」！', 'attack');
        this.destroy(a, '制空拦截');
      }

      // 反击：
      // 1. 防守方存活且可反击：正常反击
      // 2. 防守方死亡，但若其反击攻击力足以造成攻击方死亡：50% 几率同归于尽
      if (!a.dead && !d.dead && back > 0) {
        this.log(enemyId, '「' + d.name + '」反击，造成' + back + '点伤害', 'attack');
        this.ev({ t: 'attack', from: d.uid, to: a.uid, dmg: back, counter: true, text: d.name + ' 反击 ' + a.name + ' (-' + back + ')' });
        const backOpts = { kind: 'attack', p: true };
        this.dealDamage(a, back, backOpts);
        // 迟滞：被反坦单位反击且造成 0 伤时同样触发
        this.maybeSluggishByAT(a, d, backOpts.dealt);
        if (a.dead && this.hasTag(d, 'collection')) this.collectSpoils(enemyId, a);
      } else if (!a.dead && d.dead && back > 0 && back >= a.def) {
        if (this.rand() < 0.5) {
          this.log(enemyId, '「' + d.name + '」临死反击，与「' + a.name + '」同归于尽！', 'attack');
          this.ev({ t: 'attack', from: d.uid, to: a.uid, dmg: back, counter: true, mutual: true, text: d.name + ' 与 ' + a.name + ' 同归于尽！' });
          this.dealDamage(a, back, { kind: 'counter_fatal', p: true });
        }
      }

      // 奋战：装甲单位攻击击杀敌方单位后，可再次移动并攻击（每回合限一次）
      if (!a.dead && d.dead && this.striveMax(a) > 0 && a.striveUsed < this.striveMax(a) && !this.state.over) {
        a.striveUsed++;
        // 奋战窗口内暂时允许再次行动，但仍保留 reloadNext，最终攻击后图标会再次亮起
        a.reloading = false;
        a.acted = false; a.ready = true; a.moved = false;
        this.log(sideId, '【奋战】「' + a.name + '」击杀目标，可再次移动并攻击！', 'buff');
        this.ev({ t: 'ability', unit: a.uid, name: '奋战', text: a.name + ' 奋战：击杀后再行动！' });
      }

      this.checkWin();
      if (!this.state.over) this.triggerAntiPersonnel(sideId, a);
      return true;
    }

    /** 反人员：攻击后选择一个敌方步兵或机动步兵将其压制 */
    triggerAntiPersonnel(sideId, a) {
      if (!a || !this.hasTag(a, 'antipersonnel')) return;
      const enemyId = this.other(sideId);
      const targets = this.unitsOf(enemyId).filter(x =>
        !x.dead && (x.cat === 'infantry' || x.cat === 'mobinf') && !x.suppressed && !this.hasTag(x, 'stealth'));
      if (!targets.length) return;
      this.state.pending = {
        side: sideId,
        kind: 'suppress_inf',
        unitUid: a.uid,
        targets: targets.map(t => t.uid),
        label: '反人员（' + a.name + '）：直接点击战场上高亮的敌方步兵或机动步兵将其压制'
      };
    }

    /**
     * 护航交战：我方战斗机强制拦截来袭的敌方战斗机。
     * 双方互相击毁时不做 50% 判定，直接同归于尽；拦截一旦发生，该次来袭攻击即告无效。
     */
    escortDuel(defSide, attacker, fighter, victim) {
      const atkSide = this.other(defSide);
      const fighterDmg = this.attackPower(fighter, attacker);
      const attackerDmg = this.attackPower(attacker, fighter);
      this.log(defSide, '【护航】「' + fighter.name + '」强行拦截「' + attacker.name + '」！', 'attack');
      this.ev({ t: 'ability', unit: fighter.uid, name: '护航', text: '【护航】' + fighter.name + ' 拦截 ' + attacker.name });
      this.ev({ t: 'attack', from: fighter.uid, to: attacker.uid, dmg: fighterDmg, counter: true, text: fighter.name + ' 护航交火 ' + attacker.name + ' (-' + fighterDmg + ')' });
      this.dealDamage(attacker, fighterDmg, { kind: 'air_duel', attacker: fighter, p: true });
      if (!attacker.dead) {
        this.log(atkSide, '「' + attacker.name + '」与护航战机交火，对「' + fighter.name + '」造成' + attackerDmg + '点伤害', 'attack');
        this.ev({ t: 'attack', from: attacker.uid, to: fighter.uid, dmg: attackerDmg, counter: true, text: attacker.name + ' 迎击 ' + fighter.name + ' (-' + attackerDmg + ')' });
        this.dealDamage(fighter, attackerDmg, { kind: 'air_duel', p: true });
      } else if (attackerDmg >= fighter.def) {
        // 双方攻击均足以击毁对方：强制同归于尽，不进行 50% 存活判定
        this.log(defSide, '【护航】「' + fighter.name + '」与「' + attacker.name + '」同归于尽！', 'attack');
        this.ev({ t: 'attack', from: attacker.uid, to: fighter.uid, dmg: attackerDmg, counter: true, mutual: true, text: '【护航】' + fighter.name + ' 与 ' + attacker.name + ' 同归于尽！' });
        this.destroy(fighter, '护航交战', { p: true });
      }
      this.checkWin();
      return { mutual: attacker.dead && fighter.dead };
    }

    attackPower(a, d) {
      if (!a || a.atkZeroBy) return 0; // 空优效果：攻击力归零直到友方回合结束
      let atk = a.atk;
      const S = this.S(a.side);
      if (S.faction === 'eagle' && a.cat === 'armor' && a.pos) {
        const arr = this.B(a.pos.owner, a.pos.row);
        const nb = [arr[a.pos.idx - 1], arr[a.pos.idx + 1]].filter(x => x && x.side === a.side && x.cat === 'armor');
        if (nb.length) atk += 1;
      }
      if (S.faction === 'dragon' && d) {
        const F = this.S(d.side);
        if (F.faction === 'sakura') atk += 1;
      }
      // 芬兰：极寒猎手（拥有【收缴】的单位攻击力 +1）
      if (S.faction === 'finland' && this.hasTag(a, 'collection')) atk += 1;
      if (this.tacticAffects(a)) {
        const eff = this.S(a.side).tactic.effect;
        if (eff.atk) atk += eff.atk;
      }
      return atk;
    }

    /* ---------------- 伤害 / 死亡 ---------------- */
    /** 迟滞统一判定：重甲装甲被【反坦】来源（主动攻击 / 被动拦截 / 反击）造成 0 伤时触发 */
    maybeSluggishByAT(target, source, dealt) {
      if (!target || target.dead || !source) return false;
      if (target.cat !== 'armor' || (target.heavyArmor || 0) <= 0) return false;
      if (!this.hasAntiTank(source)) return false;
      if (dealt !== 0 || target.sluggishNext) return false;
      target.sluggishNext = true;
      // 立即置为迟滞状态：与扫射一致，触发当回合即显示横幅
      target.sluggish = true;
      this.log(target.side, '【迟滞】「' + target.name + '」被【反坦】火力阻滞（0 伤），下个回合无法移动！', 'debuff');
      this.ev({ t: 'ability', unit: target.uid, name: '迟滞', text: '【迟滞】' + target.name + ' 下回合无法移动！' });
      return true;
    }

    /** 收缴：将阵亡单位复制为击杀方阵营的卡牌并加入手牌 */
    collectSpoils(sideId, deadUnit) {
      if (!deadUnit || !deadUnit.typeId) return false;
      const S = this.S(sideId);
      const base = D.UNIT_TYPES[deadUnit.typeId];
      if (!base) return false;
      const card = D.buildCard(S.faction, deadUnit.typeId);
      if (this.nonRifleHandCount(sideId) >= HAND_MAX) {
        this.log(sideId, '【收缴】特色手牌已满，缴获的「' + deadUnit.name + '」无法入列', 'warn');
        this.ev({ t: 'burn', side: sideId, count: 1, names: [deadUnit.name], source: 'collection' });
        return false;
      }
      card.uid = this.newUid();
      this.prepareCard(sideId, card);
      S.hand.push(card);
      this.log(sideId, '【收缴】缴获「' + deadUnit.name + '」，以「' + card.name + '」加入特色手牌', 'buff');
      this.ev({ t: 'draw', side: sideId, card });
      return true;
    }

    dealDamage(u, amount, opts) {
      if (!u || u.dead) return false;
      opts = opts || {};
      if (opts.kind === 'attack' && this.hasTag(u, 'guerrilla')) {
        if (this.rand() < 0.5) {
          this.log(u.side, '「' + u.name + '」发动游击，规避了伤害', 'buff');
          this.ev({ t: 'dodge', unit: u.uid });
          opts.dealt = 0;
          return false;
        }
      }
      // 重甲减伤：减免等同于重甲数值的反坦 / 防空伤害
      if (u.heavyArmor > 0) {
        const isAA = opts.kind === 'aa' || (opts.attacker && this.hasAntiAir(opts.attacker) && u.cat === 'air');
        const isAT = opts.kind === 'at_react' || opts.kind === 'at_first' ||
          (opts.attacker && this.hasAntiTank(opts.attacker) && (u.cat === 'armor' || u.mech));
        if (isAA || isAT) {
          const reduced = Math.max(0, amount - u.heavyArmor);
          if (reduced === 0) {
            this.log(u.side, '【重甲' + u.heavyArmor + '】「' + u.name + '」完全格挡了' + (isAA ? '防空' : '反坦') + '伤害！', 'buff');
            this.ev({ t: 'block', unit: u.uid, text: '【重甲' + u.heavyArmor + '】' + u.name + ' 格挡伤害（0伤）' });
            opts.dealt = 0;
            return false;
          }
          amount = reduced;
        }
      }
      opts.dealt = amount;
      u.def -= amount;
      this.ev({ t: 'damage', unit: u.uid, amount, def: u.def });
      if (u.def <= 0) { this.destroy(u, opts.cause, { p: !!opts.p }); return true; }
      return false;
    }

    destroy(u, cause, opts) {
      if (!u || u.dead) return;
      u.dead = true;
      this.removeUnit(u);
      const fac = u.faction || this.S(u.side).faction;
      // 0F 填线步兵不洗回 60 张特色牌库
      if (u.typeId !== 'rifle') {
        this.S(u.side).discard.push({ uid: u.cardUid || this.newUid(), ...D.buildCard(fac, u.typeId) });
      }
      // 研发点：仅【主动攻击】【技能】【反击】造成的击杀才给击杀方 +1P
      const killerSide = this.other(u.side);
      const K = this.S(killerSide);
      const gainP = !!(opts && opts.p);
      if (gainP) K.p += 1;
      this.state.kills[killerSide] = (this.state.kills[killerSide] || 0) + 1;
      this.ev({ t: 'death', unit: u.uid, cause, name: u.name });
      if (gainP) this.ev({ t: 'gainP', side: killerSide, amount: 1, total: K.p });
      this.log(u.side, '「' + u.name + '」被消灭' + (cause ? '（' + cause + '）' : '') +
        (gainP ? ' · ' + this.sideName(killerSide) + '+1P' : ' · 无研发点'), 'death');
    }

    /* ---------------- 空军 / 装甲 拦截 ---------------- */
    airBlocked(sideId) {
      const enemyId = this.other(sideId);
      return this.unitsOf(enemyId).some(u => this.hasTag(u, 'blockair'));
    }

    /** 拦截就绪：未装弹、未被压制、本回合尚未开火 */
    interceptReady(u) {
      if (!u || u.dead) return false;
      if (u.cat === 'air' || u.cat === 'navy') return false;
      if (u.reloading || u.reloadNext || u.suppressed) return false;
      if (u.interceptTurn === this.state.turn) return false;
      return true;
    }

    /** 该单位是否具备被动拦截能力（防空 / 总部线反坦） */
    isInterceptor(u) {
      if (!u || u.dead) return false;
      // 只有陆军拥有被动拦截；空军/海军即使拥有防空、反坦火力也不会自动拦截
      if (u.cat === 'air' || u.cat === 'navy') return false;
      if (this.hasTag(u, 'antiair')) return true;
      return this.hasTag(u, 'at') && u.pos && u.pos.row === 'hq';
    }

    /** 拦截状态：ready 警戒就绪 / fired 本回合已开火 / reloading 装弹中 / suppressed 被压制 */
    interceptStatus(u) {
      if (!this.isInterceptor(u)) return null;
      if (u.suppressed) return 'suppressed';
      if (u.reloading || u.reloadNext) return 'reloading';
      if (u.interceptTurn === this.state.turn) return 'fired';
      return 'ready';
    }

    airReact(sideId, u) {
      if (!u || u.dead || u.cat !== 'air') return;
      const enemyId = this.other(sideId);
      // 防空词条：敌方空军行动时（无视距离），先对其造成等同于攻击力的伤害，若击杀则行动无效
      // 每个拦截单位每回合最多开火 1 次；装弹 / 被压制期间不拦截
      const aa = this.unitsOf(enemyId).filter(x =>
        this.interceptReady(x) && x.cat !== 'air' && x.cat !== 'navy' &&
        this.hasAntiAir(x) && this.attackPower(x, u) > 0);
      aa.forEach(gun => {
        if (u.dead) return;
        const dmg = this.attackPower(gun, u);
        this.markInterceptorFired(gun);
        this.log(enemyId, '【防空拦截】' + this.sideName(enemyId) + '「' + gun.name + '」对「' + u.name + '」造成' + dmg + '点伤害', 'attack');
        this.ev({ t: 'attack', from: gun.uid, to: u.uid, dmg, aa: true, intercept: true, unitCat: gun.cat, unitType: gun.typeId, text: '【防空拦截】' + gun.name + ' 拦截 ' + u.name + ' (-' + dmg + ')' });
        this.dealDamage(u, dmg, { kind: 'aa' });
      });
    }

    /** 总部线反坦拦截：敌方装甲/机械化步兵行动时（无视距离），先对其造成等同于攻击力的伤害，若击杀则行动无效 */
    armorReact(sideId, u) {
      if (!u || u.dead) return;
      if (u.cat !== 'armor' && !u.mech) return;
      // 【伪装迷彩】：无法被敌方总部线【反坦】陆军被动拦截
      if (this.hasTag(u, 'camo')) return;
      const enemyId = this.other(sideId);
      const atGuards = this.unitsOf(enemyId).filter(x =>
        this.interceptReady(x) &&
        x.pos && x.pos.owner === enemyId && x.pos.row === 'hq' &&
        x.cat !== 'air' && x.cat !== 'navy' && this.hasAntiTank(x) && this.attackPower(x, u) > 0);
      atGuards.forEach(gun => {
        if (u.dead) return;
        const dmg = this.attackPower(gun, u);
        this.markInterceptorFired(gun);
        this.log(enemyId, '【反坦拦截】总部线「' + gun.name + '」对「' + u.name + '」造成' + dmg + '点伤害', 'attack');
        this.ev({ t: 'attack', from: gun.uid, to: u.uid, dmg, at: true, intercept: true, unitCat: gun.cat, unitType: gun.typeId, text: '【反坦拦截】' + gun.name + ' 拦截 ' + u.name + ' (-' + dmg + ')' });
        const reactOpts = { kind: 'at_react' };
        this.dealDamage(u, dmg, reactOpts);
        // 迟滞：被总部线【反坦】被动拦截且造成 0 伤时同样触发
        this.maybeSluggishByAT(u, gun, reactOpts.dealt);
      });
    }

    /** 拦截开火：本回合不再拦截；炮兵/装甲进入装弹，装弹期间不再拦截 */
    markInterceptorFired(gun) {
      if (!gun) return;
      gun.interceptTurn = this.state.turn;
      this.markReloading(gun);
    }

    /* ---------------- 技能（支持多技能，如近距支援机同时拥有补给与空优） ---------------- */
    abilitiesOf(u) {
      if (!u) return [];
      const list = [];
      const cost = this.fuelCost(u.side, u);
      if (this.hasTag(u, 'strafe')) list.push({ id: 'strafe', name: '扫射', cost, desc: D.KEYWORDS.strafe.d });
      if (this.hasTag(u, 'tankhunt')) list.push({ id: 'tankhunt', name: '坦猎', cost, desc: D.KEYWORDS.tankhunt.d });
      if (this.hasTag(u, 'supply')) list.push({ id: 'supply', name: '补给', cost, desc: D.KEYWORDS.supply.d });
      if (this.hasTag(u, 'airsup')) list.push({ id: 'airsup', name: '空优', cost, desc: D.KEYWORDS.airsup.d });
      if (this.hasTag(u, 'aoe')) list.push({ id: 'aoe', name: '群伤', cost, desc: D.KEYWORDS.aoe.d });
      return list;
    }

    abilityInfo(u) {
      const list = this.abilitiesOf(u);
      return list.length ? list[0] : null;
    }

    canUseAbility(sideId, u, abilityId) {
      if (!u || u.dead || this.state.active !== sideId) return false;
      if (!u.ready || u.acted || u.moved || u.suppressed || u.reloading) return false;
      const list = this.abilitiesOf(u);
      const info = abilityId ? list.find(x => x.id === abilityId) : list[0];
      if (!info) return false;
      if (this.S(sideId).f < info.cost) return false;
      if (u.cat === 'air' && this.airBlocked(sideId)) return false;
      return true;
    }

    useAbility(sideId, unitUid, abilityId) {
      if (this.state.over) throw new Error('对局已结束');
      if (this.state.active !== sideId) throw new Error('不是你的回合');
      if (this.state.pending) throw new Error('还有待处理的选择');
      const u = this.findUnit(sideId, unitUid);
      if (!this.canUseAbility(sideId, u, abilityId)) throw new Error('无法使用技能');
      const list = this.abilitiesOf(u);
      const info = abilityId ? list.find(x => x.id === abilityId) : list[0];
      const enemyId = this.other(sideId);

      if (info.id === 'strafe') {
        // 扫射：压制敌方步兵/机动步兵，或迟滞敌方轻型/中型装甲
        const infTargets = this.unitsOf(enemyId).filter(x =>
          !x.dead && (x.cat === 'infantry' || x.cat === 'mobinf') && !this.hasTag(x, 'stealth'));
        const armorTargets = this.unitsOf(enemyId).filter(x => this.isLightMediumArmor(x));
        if (!infTargets.length && !armorTargets.length) throw new Error('没有可扫射的目标');
        if (!this.pay(sideId, info.cost)) throw new Error('油费不足');
        u.acted = true; u.ready = false; u.abilityUsed = true;
        this.markReloading(u);
        // 防空先手拦截：若击杀则行动无效
        this.airReact(sideId, u);
        if (u.dead) { this.checkWin(); return true; }
        this.log(sideId, '「' + u.name + '」发动【扫射】，选择压制步兵或迟滞轻/中型装甲！', 'ability');
        this.ev({ t: 'ability', unit: u.uid, name: '扫射', text: u.name + ' 发动【扫射】' });
        this.state.pending = {
          side: sideId,
          kind: 'strafe',
          unitUid: u.uid,
          targets: infTargets.map(t => t.uid).concat(armorTargets.map(t => t.uid)),
          suppress: infTargets.map(t => t.uid),
          sluggish: armorTargets.map(t => t.uid),
          label: '扫射：点击敌方步兵/机动步兵将其压制，或点击敌方轻/中型装甲将其迟滞'
        };
        return true;
      }

      if (info.id === 'airsup') {
        const targets = this.unitsOf(enemyId);
        if (!targets.length) throw new Error('没有可选的敌方单位');
        this.state.pending = { side: sideId, kind: 'airsup', unitUid: u.uid, targets: targets.map(t => t.uid), label: '空优：直接点击战场上高亮的敌方单位，使其攻击力归零直到友方回合结束' };
        return true;
      }

      if (info.id === 'tankhunt') {
        const targets = this.unitsOf(enemyId).filter(x => x.cat === 'armor');
        if (!targets.length) throw new Error('没有敌方装甲单位');
        this.state.pending = { side: sideId, kind: 'tankhunt', unitUid: u.uid, targets: targets.map(t => t.uid), label: '坦猎：直接点击战场上高亮的敌方装甲单位消灭' };
        return true;
      }

      if (info.id === 'supply') {
        const targets = this.unitsOf(sideId).filter(x =>
          x !== u && (x.cat === 'infantry' || x.cat === 'armor' || x.cat === 'mobinf' || x.cat === 'artillery'));
        if (!targets.length) throw new Error('没有可补给的陆军单位');
        this.state.pending = { side: sideId, kind: 'supply', unitUid: u.uid, targets: targets.map(t => t.uid), label: '补给：直接点击战场上高亮的友方陆军单位完全修复并重置行动' };
        return true;
      }

      if (info.id === 'aoe') {
        this.state.pending = { side: sideId, kind: 'aoe', unitUid: u.uid, label: '群伤：选择炮击战线（敌方或我方的前线/预备线）' };
        return true;
      }
      return false;
    }

    /* ---------------- 处理选择 ---------------- */
    pending() { return this.state.pending; }

    /**
     * 跳过当前待处理选择：用于所有弹窗/单位选择的兜底，保证绝不会卡死。
     * 分类型处理：护航=放弃拦截并继续结算；强制效果=自动选一个合法目标；
     * 可选效果（维修/补给/反人员/工程兵等）=取消本次附加效果。
     */
    skipPending(sideId) {
      const p = this.state.pending;
      if (!p) return false;
      if (p.side !== sideId) throw new Error('不是由你做出选择');
      try {
        if (p.kind === 'escort') {
          // 放弃护航：不选择战斗机，来袭攻击仍按正常流程结算
          const attacker = this.findUnit(this.other(sideId), p.attackerUid);
          const victim = this.findUnit(sideId, p.targetUid);
          this.state.pending = null;
          this.log(sideId, '放弃【护航】，来袭攻击继续结算', 'warn');
          this.ev({ t: 'skipPending', side: sideId, kind: p.kind });
          if (attacker && !attacker.dead && victim && !victim.dead) {
            this._resolveAttack(this.other(sideId), attacker, { kind: 'unit', uid: victim.uid }, { paid: true });
          }
          this.checkWin();
          return true;
        }
        // 已进入不可取消流程的强制效果：由系统选择合法目标
        if (p.kind === 'strafe' || p.kind === 'snipe') {
          const targets = (p.targets || []).map(uid => this.findUnit(this.other(sideId), uid))
            .filter(Boolean);
          if (targets.length) {
            targets.sort((a, b) => (b.atk + b.def) - (a.atk + a.def));
            this.log(sideId, '跳过选择：系统自动选择「' + targets[0].name + '」', 'sys');
            this.ev({ t: 'skipPending', side: sideId, kind: p.kind, auto: targets[0].uid });
            return this.choose(sideId, targets[0].uid);
          }
        }
        if (p.kind === 'aoe') {
          const enemyId = this.other(sideId);
          const ef = this.unitsOnBoardArea(enemyId, 'front').filter(u => u.side === enemyId).length;
          const er = this.unitsOnBoardArea(enemyId, 'reserve').filter(u => u.side === enemyId).length;
          if (ef || er) {
            const opt = ef >= er ? 'enemy_front' : 'enemy_reserve';
            const label = ef >= er ? '敌方前线' : '敌方预备线';
            this.log(sideId, '跳过选择：系统自动选择' + label, 'sys');
            this.ev({ t: 'skipPending', side: sideId, kind: p.kind, auto: opt });
            return this.choose(sideId, opt);
          }
          this.state.pending = null;
          this.log(sideId, '跳过选择：敌方前线与预备线均为空，本次【群伤】取消', 'sys');
          this.ev({ t: 'skipPending', side: sideId, kind: p.kind, auto: 'cancel' });
          return true;
        }
        if (p.kind === 'sweep') {
          const enemyId = this.other(sideId);
          const f = this.unitsOnBoardArea(enemyId, 'front').filter(u => u.side === enemyId).length;
          const r = this.unitsOnBoardArea(enemyId, 'reserve').filter(u => u.side === enemyId).length;
          this.log(sideId, '跳过选择：系统自动选择' + (f >= r ? '敌方前线' : '敌方预备线'), 'sys');
          this.ev({ t: 'skipPending', side: sideId, kind: p.kind, auto: f >= r ? 'front' : 'reserve' });
          return this.choose(sideId, f >= r ? 'front' : 'reserve');
        }
        this.state.pending = null;
        this.log(sideId, '已跳过本次选择', 'sys');
        this.ev({ t: 'skipPending', side: sideId, kind: p.kind });
        return true;
      } catch (e) {
        // 目标已死亡/无合法目标时同样清空，绝不能让 UI 卡在待选择状态
        this.state.pending = null;
        this.log(sideId, '已跳过本次选择（无合法目标）', 'sys');
        this.ev({ t: 'skipPending', side: sideId, kind: p.kind });
        return true;
      }
    }

    choose(sideId, optionId, targetUid) {
      const p = this.state.pending;
      if (!p) throw new Error('当前没有待处理的选择');
      if (p.side !== sideId) throw new Error('不是由你做出选择');
      const S = this.S(sideId);
      const enemyId = this.other(sideId);
      const unit = p.unitUid ? this.findUnit(sideId, p.unitUid) : null;
      if (optionId === 'skip') return this.skipPending(sideId);

      const done = () => { this.state.pending = null; };
      const fail = (msg) => { throw new Error(msg); };

      switch (p.kind) {
        case 'lease': {
          const idx = Number(optionId);
          const card = (p.cards || [])[idx];
          if (!card) fail('无效的租借选择');
          done();
          if (this.nonRifleHandCount(sideId) >= HAND_MAX) {
            this.log(sideId, '【租借】特色手牌已满，「' + card.name + '」无法入列', 'warn');
            return true;
          }
          card.uid = this.newUid();
          this.prepareCard(sideId, card);
          S.hand.push(card);
          this.log(sideId, '【租借】获得援助国装备「' + card.name + '」', 'buff');
          this.ev({ t: 'draw', side: sideId, card });
          return true;
        }
        case 'strafe': {
          const target = this.findUnit(enemyId, optionId);
          if (!target || !(p.targets || []).includes(target.uid)) fail('目标无效');
          done();
          if ((p.suppress || []).includes(target.uid)) {
            this.suppressUnit(target, '扫射');
          } else {
            // 迟滞：当回合不可移动，并延续到下个回合
            target.sluggish = true;
            target.sluggishNext = true;
            this.log(target.side, '【迟滞】「' + target.name + '」被扫射火力阻滞，本回合与下个回合无法移动！', 'debuff');
            this.ev({ t: 'ability', unit: target.uid, name: '迟滞', text: '【迟滞】' + target.name + ' 无法移动！' });
          }
          this.checkWin();
          return true;
        }
        case 'escort': {
          // UI 弹窗传入的是字符串 uid，需统一为数字再比对
          const pickedUid = Number(optionId);
          if (!isFinite(pickedUid) || (p.candidates || []).indexOf(pickedUid) < 0) fail('无效的护航选择');
          const attacker = this.findUnit(this.other(p.side), p.attackerUid);
          const fighter = this.findUnit(p.side, pickedUid);
          const victim = this.findUnit(p.side, p.targetUid);
          done();
          if (!attacker || attacker.dead) return true;
          if (!fighter || fighter.dead) {
            if (victim && !victim.dead) this._resolveAttack(this.other(p.side), attacker, { kind: 'unit', uid: victim.uid }, { paid: true });
            this.checkWin();
            return true;
          }
          this.escortDuel(p.side, attacker, fighter, victim);
          // 护航拦截成功：无论交战结果如何，该次来袭攻击一律无效
          this.log(this.other(p.side), '「' + (victim ? victim.name : '目标') + '」受到护航掩护，本次攻击无效！', 'buff');
          this.ev({ t: 'ability', unit: victim ? victim.uid : 0, name: '护航掩护', text: '【护航】本次攻击无效' });
          this.checkWin();
          return true;
        }
        case 'at_inf': {
          if (optionId === 'skip') { done(); return true; }
          const target = this.findUnit(enemyId, optionId);
          if (!target || !p.targets.includes(target.uid)) fail('目标无效');
          done();
          if (this.rand() < 0.5) {
            this.log(sideId, '【反装甲】「' + target.name + '」被命中！', 'attack');
            this.ev({ t: 'ability', unit: unit ? unit.uid : 0, name: '反装甲' });
            this.dealDamage(target, unit ? unit.atk : 2, { kind: 'ability', p: true });
          } else {
            this.log(sideId, '【反装甲】攻击未能奏效', 'warn');
          }
          this.checkWin();
          return true;
        }
        case 'at_gun': {
          if (optionId === 'skip') { done(); return true; }
          const target = this.findUnit(enemyId, optionId);
          if (!target || !p.targets.includes(target.uid)) fail('目标无效');
          done();
          this.log(sideId, '【反坦克炮】轰击「' + target.name + '」', 'attack');
          this.ev({ t: 'ability', unit: unit ? unit.uid : 0, name: '反坦克炮' });
          const dead = this.dealDamage(target, unit.atk, { kind: 'ability', p: true });
          if (!dead && unit && !unit.dead) {
            this.log(enemyId, '「' + target.name + '」反击反坦克炮，造成' + target.atk + '点伤害', 'attack');
            this.dealDamage(unit, target.atk, { kind: 'attack', p: true });
          }
          this.checkWin();
          return true;
        }
        case 'engineer': {
          if (optionId === 'trap') {
            const picks = Object.keys(D.TRAPS);
            this.state.pending = { side: sideId, kind: 'engineer_trap', unitUid: p.unitUid, picks, label: '选择一张陷阱卡布置到己方前线（覆盖整条战线）' };
            return true;
          }
          if (optionId === 'heal') {
            done();
            this.healHQ(sideId, 3);
            this.log(sideId, '【工程兵】为总部恢复3点生命', 'buff');
            return true;
          }
          if (optionId === 'fortify') {
            this.state.pending = {
              side: sideId, kind: 'engineer_fortify', unitUid: p.unitUid,
              options: D.ENGINEER_FORTIFY.map(o => Object.assign({}, o)),
              label: '增固单位：选择一项增固效果'
            };
            return true;
          }
          const grantTags = { grant_at: 'at', grant_maneuver: 'maneuver', grant_antiair: 'antiair' };
          if (optionId === 'repair' || grantTags[optionId]) {
            if (!targetUid) fail('需要选择目标');
            const t = this.findUnit(sideId, targetUid);
            if (!t) fail('目标无效');
            if (optionId === 'repair') {
              if (!(t.cat === 'armor' || (t.cat === 'mobinf' && t.mech))) fail('只能维修装甲或机械化步兵');
              t.def = t.maxDef;
              this.log(sideId, '【工程兵】维修「' + t.name + '」至满防御', 'buff');
              this.ev({ t: 'heal', unit: t.uid });
            } else {
              if (!(t.pos && (t.pos.row === 'front' || t.pos.row === 'reserve'))) fail('只能选择战场上的友方单位');
              const grantTag = grantTags[optionId];
              if (this.hasTag(t, grantTag)) fail('该单位已具有【' + D.KEYWORDS[grantTag].n + '】');
              t.tags.push(grantTag);
              this.log(sideId, '【工程兵】「' + t.name + '」获得【' + D.KEYWORDS[grantTag].n + '】', 'buff');
              this.ev({ t: 'buff', unit: t.uid });
            }
            done();
            return true;
          }
          fail('未知选项');
          break;
        }
        case 'engineer_fortify': {
          if (!targetUid) fail('需要选择目标');
          const def = (D.ENGINEER_FORTIFY || []).find(o => o.id === optionId);
          if (!def) fail('无效的增固效果');
          const t = this.findUnit(sideId, targetUid);
          if (!t) fail('目标无效');
          if (def.need === 'tank' && t.cat !== 'armor') fail('该效果只能选择友方坦克');
          if (def.need === 'infantry' && t.cat !== 'infantry') fail('该效果只能选择友方步兵');
          if (def.needTag && this.hasTag(t, def.needTag)) fail('该单位已具有【' + D.KEYWORDS[def.needTag].n + '】');
          if (optionId === 'armor_heavy') {
            t.heavyArmor = (t.heavyArmor || 0) + 1;
            this.log(sideId, '【工程兵·增固】「' + t.name + '」重甲提升至 ' + t.heavyArmor, 'buff');
          } else if (optionId === 'armor_camo') {
            t.tags.push('camo');
            this.log(sideId, '【工程兵·增固】「' + t.name + '」获得【伪装迷彩】', 'buff');
          } else if (optionId === 'infantry_stealth') {
            t.tags.push('stealth');
            this.log(sideId, '【工程兵·增固】「' + t.name + '」获得【隐蔽】', 'buff');
          } else if (optionId === 'infantry_stats') {
            t.atk += 1;
            t.def += 1;
            t.maxDef += 1;
            this.log(sideId, '【工程兵·增固】「' + t.name + '」获得 +1ATK / +1DEF（当前 ' + t.atk + '/' + t.def + '）', 'buff');
          } else {
            fail('未知的增固效果');
          }
          this.ev({ t: 'buff', unit: t.uid });
          done();
          return true;
        }
        case 'engineer_trap': {
          const kind = optionId;
          if (!D.TRAPS[kind]) fail('无效陷阱');
          const list = this.state.traps[sideId];
          if (list.length >= 5) { done(); this.log(sideId, '前线陷阱已满', 'warn'); return true; }
          list.push(Object.assign({}, D.TRAPS[kind], { kind }));
          this.log(sideId, '【工程兵】在前线布设陷阱「' + D.TRAPS[kind].name + '」（覆盖整条战线）', 'buff');
          this.ev({ t: 'trapSet', side: sideId, kind });
          done();
          return true;
        }
        case 'repair': {
          if (optionId === 'skip') { done(); return true; }
          const t = this.findUnit(sideId, optionId);
          if (!t || !p.targets.includes(t.uid)) fail('目标无效');
          t.def = t.maxDef;
          this.log(sideId, '【维修】「' + t.name + '」恢复至满防御', 'buff');
          this.ev({ t: 'heal', unit: t.uid });
          done();
          return true;
        }
        case 'tankhunt': {
          if (optionId === 'skip') { done(); return true; }
          const t = this.findUnit(enemyId, optionId);
          if (!t || !p.targets.includes(t.uid)) fail('目标无效');
          done();
          this.pay(sideId, this.fuelCost(sideId, unit));
          unit.acted = true; unit.ready = false;
          this.markReloading(unit);
          this.airReact(sideId, unit);
          if (unit.dead) { this.checkWin(); return true; }
          this.log(sideId, '【坦猎】「' + unit.name + '」锁定「' + t.name + '」并摧毁！', 'ability');
          this.ev({ t: 'ability', unit: unit.uid, name: '坦猎', text: unit.name + ' 坦猎摧毁 ' + t.name });
          this.destroy(t, '坦猎', { p: true });
          this.checkWin();
          return true;
        }
        case 'supply': {
          if (optionId === 'skip') { done(); return true; }
          const t = this.findUnit(sideId, optionId);
          if (!t || !p.targets.includes(t.uid)) fail('目标无效');
          done();
          this.pay(sideId, this.fuelCost(sideId, unit));
          unit.acted = true; unit.ready = false;
          this.markReloading(unit);
          this.airReact(sideId, unit);
          if (unit.dead) { this.checkWin(); return true; }
          t.def = t.maxDef;
          t.acted = false; t.ready = true; t.moved = false; t.suppressed = false;
          this.log(sideId, '【补给】「' + t.name + '」被完全修复并重置行动', 'buff');
          this.ev({ t: 'heal', unit: t.uid, text: unit.name + ' 补给修复 ' + t.name });
          return true;
        }
        case 'airsup': {
          if (optionId === 'skip') { done(); return true; }
          const t = this.findUnit(enemyId, optionId);
          if (!t || !p.targets.includes(t.uid)) fail('目标无效');
          done();
          this.pay(sideId, this.fuelCost(sideId, unit));
          unit.acted = true; unit.ready = false;
          this.markReloading(unit);
          this.airReact(sideId, unit);
          if (unit.dead) { this.checkWin(); return true; }
          t.atkZeroBy = sideId;
          this.log(sideId, '【空优】「' + unit.name + '」压制空中优势，使「' + t.name + '」攻击力归零直到友方回合结束！', 'ability');
          this.ev({ t: 'ability', unit: unit.uid, target: t.uid, from: unit.uid, to: t.uid, name: '空优', text: unit.name + '【空优】使 ' + t.name + ' 攻击力归零' });
          return true;
        }
        case 'aoe': {
          const spec = {
            enemy_front: { owner: enemyId, row: 'front' },
            enemy_reserve: { owner: enemyId, row: 'reserve' },
            own_front: { owner: sideId, row: 'front' },
            own_reserve: { owner: sideId, row: 'reserve' },
            // 兼容旧版两选项调用
            front: { owner: enemyId, row: 'front' },
            reserve: { owner: enemyId, row: 'reserve' }
          }[optionId];
          if (!spec) fail('无效的群伤战线');
          done();
          if (!this.pay(sideId, this.fuelCost(sideId, unit))) fail('油费不足');
          unit.acted = true; unit.ready = false;
          this.markReloading(unit);
          const friendly = spec.owner === sideId;
          const victims = this.unitsOnBoardArea(spec.owner, spec.row).filter(x => x.side === spec.owner);
          this.log(sideId, '【群伤】「' + unit.name + '」炮击' + (friendly ? '我方' : '敌方') + ROW_CN[spec.row] +
            (friendly ? '（友军伤害）' : '') + '！', 'ability');
          this.ev({ t: 'ability', unit: unit.uid, name: '群伤', row: spec.row, owner: spec.owner, friendly });
          victims.forEach(v => {
            if (friendly) {
              this.log(sideId, '【群伤】友军「' + v.name + '」在炮火覆盖中受到 ' + unit.atk + ' 点友军伤害', 'debuff');
              this.ev({ t: 'attack', from: unit.uid, to: v.uid, dmg: unit.atk, friendly: true, text: '【群伤】友伤 ' + v.name + ' (-' + unit.atk + ')' });
              this.dealDamage(v, unit.atk, { kind: 'ability', p: false });
            } else {
              this.dealDamage(v, unit.atk, { kind: 'ability', p: true });
            }
          });
          this.checkWin();
          return true;
        }
        case 'sweep': {
          const row = optionId === 'front' ? 'front' : 'reserve';
          const victims = this.unitsOnBoardArea(enemyId, row).filter(x => x.side === enemyId);
          this.log(sideId, '【饱和炮击】覆盖' + this.sideName(enemyId) + ROW_CN[row] + '！', 'ability');
          this.ev({ t: 'ability', name: '饱和炮击', row });
          victims.forEach(v => this.destroy(v, '饱和炮击', { p: true }));
          done();
          if (p.navyCard) S.discard.push(p.navyCard);
          this.checkWin();
          return true;
        }
        case 'snipe': {
          const t = this.findUnit(enemyId, optionId);
          if (!t || !(p.targets || []).includes(t.uid)) fail('目标无效');
          const isAnnihilate = p.navyCard && p.navyCard.effect === 'annihilate';
          this.log(sideId, '【' + (isAnnihilate ? '歼灭指令' : '精确打击') + '】消灭「' + t.name + '」', 'ability');
          this.ev({ t: 'ability', name: isAnnihilate ? '歼灭指令' : '精确打击' });
          this.destroy(t, isAnnihilate ? '歼灭指令' : '精确打击', { p: true });
          done();
          // 歼灭指令为周期配发的指令卡，不进入 60 张特色牌库循环
          if (p.navyCard && !isAnnihilate) S.discard.push(p.navyCard);
          this.checkWin();
          return true;
        }
        case 'suppress_inf': {
          if (optionId === 'skip') { done(); return true; }
          const t = this.findUnit(enemyId, optionId);
          if (!t || !(p.targets || []).includes(t.uid)) fail('目标无效');
          done();
          this.suppressUnit(t, '反人员');
          return true;
        }
        case 'sweep_line':
          done();
          return true;
        default:
          fail('未知选择');
      }
    }

    /* ---------------- 海军支援 ---------------- */
    resolveNavySupport(sideId, card) {
      const S = this.S(sideId);
      const enemyId = this.other(sideId);
      const eff = card.effect;
      this.log(sideId, '发动海军支援「' + card.name + '」：' + card.desc, 'ability');
      this.ev({ t: 'navy', card, side: sideId });

      const finish = () => {
        S.discard.push(card);
        this.state.pending = null;
        this.checkWin();
        // 正式版 1.0：所有海军指令均不结束回合，玩家可以继续行动。
      };

      switch (eff) {
        case 'kill_aa': {
          const t = this.unitsOf(enemyId).filter(u => u.navy === 'aa');
          if (t.length) { this.destroy(t[0], '反潜打击', { p: true }); }
          else this.log(sideId, '敌方没有防空型海军', 'warn');
          finish();
          return;
        }
        case 'kill_support': {
          const t = this.unitsOf(enemyId).filter(u => u.navy === 'support');
          if (t.length) this.destroy(t[0], '破交作战', { p: true });
          else this.log(sideId, '敌方没有战场支援型海军', 'warn');
          finish();
          return;
        }
        case 'jam': {
          const E = this.S(enemyId);
          E.flags.noDeploy = true;
          this.log(sideId, '电子干扰：' + this.sideName(enemyId) + '下个回合无法部署单位', 'debuff');
          finish();
          return;
        }
        case 'production': {
          S.bonusF += 10;
          S.flags.drawFull = true;
          this.log(sideId, '战时生产：下个回合额外获得10F并抽满手牌', 'buff');
          finish();
          return;
        }
        case 'dockyard': {
          S.fCapBonus += 2;
          this.log(sideId, '船坞扩建：F槽位+2', 'buff');
          finish();
          return;
        }
        case 'airwing': {
          const left = Math.min(4, HQ_SLOTS - this.countAir(sideId));
          const empty = [];
          for (let i = 0; i < HQ_SLOTS; i++) if (!this.unitAt(sideId, 'hq', i)) empty.push(i);
          const n = Math.min(left, empty.length);
          for (let i = 0; i < n; i++) {
            const c = D.buildCard(S.faction, 'fighter');
            const u = this.makeUnit(sideId, c);
            u.ready = false;
            this.placeUnit(u, sideId, 'hq', empty[i]);
            this.ev({ t: 'deploy', unit: u });
          }
          this.log(sideId, '舰载机支援：' + n + '架战斗机加入总部线', 'buff');
          finish();
          return;
        }
        case 'sweep': {
          this.state.pending = { side: sideId, kind: 'sweep', label: '饱和炮击：选择要覆盖的敌方战线', navyCard: card };
          return;
        }
        case 'snipe': {
          const targets = this.unitsOf(enemyId);
          if (!targets.length) { this.log(sideId, '敌方没有可选目标', 'warn'); finish(); return; }
          this.state.pending = { side: sideId, kind: 'snipe', targets: targets.map(t => t.uid), navyCard: card, label: '精确打击：选择一个敌方单位消灭' };
          return;
        }
        case 'annihilate': {
          const targets = this.unitsOf(enemyId);
          if (!targets.length) {
            S.discard.push(card);
            this.log(sideId, '敌方没有可选目标', 'warn');
            this.state.pending = null;
            return;
          }
          this.log(sideId, '发动「' + card.name + '」', 'ability');
          this.state.pending = { side: sideId, kind: 'snipe', targets: targets.map(t => t.uid), navyCard: card, noEndTurn: true, label: '歼灭指令：选择一个敌方单位消灭（可清除突入预备线的敌军，不结束回合）' };
          return;
        }
        case 'illustrious': {
          // 8F 皇家海军光辉号：将八张战斗机加入总部线（不再消灭敌方防空单位）
          const empty = [];
          for (let i = 0; i < HQ_SLOTS; i++) if (!this.unitAt(sideId, 'hq', i)) empty.push(i);
          const n = Math.min(8, empty.length);
          for (let i = 0; i < n; i++) {
            const c = D.buildCard(S.faction, 'fighter');
            const u = this.makeUnit(sideId, c);
            u.ready = false;
            this.placeUnit(u, sideId, 'hq', empty[i]);
            this.ev({ t: 'deploy', unit: u });
          }
          this.log(sideId, '【皇家海军光辉号】将 ' + n + ' 架战斗机加入总部线！', 'buff');
          finish();
          return;
        }
        case 'missouri': {
          // 10F 密苏里号战列舰：消灭敌方前线与预备线所有装甲与炮兵，下回合+6F并抽3张牌
          const targets = this.unitsOf(enemyId).filter(u =>
            (u.pos.row === 'front' || u.pos.row === 'reserve') && (u.cat === 'armor' || u.cat === 'artillery'));
          targets.forEach(u => this.destroy(u, '密苏里主炮齐射', { p: true }));
          S.bonusF += 6;
          S.flags.drawBonus = (S.flags.drawBonus || 0) + 3;
          this.log(sideId, '【密苏里号战列舰】摧毁敌方 ' + targets.length + ' 个装甲/炮兵单位，下回合+6F并抽3张牌！', 'buff');
          finish();
          return;
        }
        case 'hundred_regiments': {
          // 8F 百团大战总攻令：填满己方空的预备线与前线格子（3/3机动游击反坦），并对敌方前线与预备线造成3点伤害（不结束回合）
          let spawned = 0;
          ['reserve', 'front'].forEach(row => {
            for (let i = 0; i < COLS; i++) {
              if (!this.unitAt(sideId, row, i)) {
                const c = D.buildCard(S.faction, 'rifle');
                c.name = '游击精锐';
                c.atk = 3; c.def = 3; c.maxDef = 3; c.fuel = 1;
                c.tags = ['maneuver', 'guerrilla', 'at'];
                const u = this.makeUnit(sideId, c);
                u.ready = true;
                this.placeUnit(u, sideId, row, i);
                this.ev({ t: 'deploy', unit: u });
                spawned++;
              }
            }
          });
          const victims = this.unitsOf(enemyId).filter(u => u.pos.row === 'front' || u.pos.row === 'reserve');
          victims.forEach(v => this.dealDamage(v, 3, { kind: 'ability', p: true }));
          S.discard.push(card);
          this.state.pending = null;
          this.log(sideId, '【百团大战总攻令】部署 ' + spawned + ' 名游击精锐，并重创敌军 ' + victims.length + ' 个单位！', 'buff');
          this.checkWin();
          return;
        }
        default:
          finish();
      }
    }

    /* ---------------- 胜负 ---------------- */
    checkWin() {
      const st = this.state;
      if (st.over) return;
      const p = st.sides.player, e = st.sides.enemy;
      if (p.hp <= 0 && e.hp <= 0) { st.over = true; st.winner = 'draw'; }
      else if (e.hp <= 0) { st.over = true; st.winner = 'player'; }
      else if (p.hp <= 0) { st.over = true; st.winner = 'enemy'; }
      if (st.over) {
        this.log(null, st.winner === 'player' ? '胜利！敌方总部被摧毁' : st.winner === 'enemy' ? '失败……你的总部被摧毁' : '同归于尽', 'sys');
        this.ev({ t: 'over', winner: st.winner });
      }
    }

    /* ---------------- 给 UI 的提示 ---------------- */
    canEndTurn(sideId) {
      return !this.state.over && this.state.active === sideId && !this.state.pending;
    }
  }

  root.Engine = { Game, COLS, HQ_SLOTS, NAVY_SLOTS, HQ_HP, MAX_F, MAX_F_HARD, HAND_MAX, RIFLE_HAND_MAX, INIT_HAND, ROWS, ROW_CN };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
