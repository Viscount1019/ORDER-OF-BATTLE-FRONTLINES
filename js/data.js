/* =============================================================
 *  《战斗序列：战线 ORDER OF BATTLE: FRONTLINES》卡牌数据层
 *  60 张牌库 / 十大阵营专属兵种、战术卡、将领卡与 16P 研发体系 / 0F 步兵平衡体系 / 单位·状态·技能词条
 * ============================================================= */
(function (root) {
  'use strict';

  /* ---------------- 词条 ---------------- */
  const KEYWORDS = {
    maneuver: { n: '机动', d: '部署当回合即可行动；可先移动再攻击。' },
    cover: { n: '掩护', d: '保护两侧相邻友军。敌人必须先消灭本单位，才能攻击被【掩护】的单位。' },
    smoke: { n: '烟幕', d: '防御力低于一半时，无法被敌方陆军单位攻击且无法移动；若具有【掩护】词条，【掩护】失效。' },
    synergy: { n: '协同', d: '部署时，在相邻空格放置一个攻击力与防御力减半的普通步兵。' },
    at: { n: '反坦', d: '陆军专属：可主动攻击装甲与机械化步兵；处于总部线时，对行动的敌方装甲/机械化步兵进行被动拦截，先造成等同于攻击力的伤害（每单位每回合 1 次；【装弹】期间不拦截；炮兵/装甲拦截后进入【装弹】）；被其攻击时先手造成伤害，若击杀则攻击无效。' },
    repair: { n: '维修', d: '部署时，完全修复一个己方装甲或机械化步兵单位。' },
    antiair: { n: '防空', d: '陆军专属：可主动攻击敌方空军；敌方空军行动时（无视距离）进行被动拦截，先造成等同于攻击力的伤害（每单位每回合 1 次；【装弹】期间不拦截；炮兵/装甲拦截后进入【装弹】），若造成击杀，该行动无效。' },
    air_at: { n: '空军反坦', d: '空军专属：可主动攻击装甲与机械化步兵，但不具备总部线被动【反坦】拦截能力。受【重甲】减免时按反坦火力结算。' },
    air_antiair: { n: '空军防空', d: '空军专属：可主动攻击敌方空军，但不具备被动【防空】拦截能力。战斗机仍然可以在【护航】中强制交战。' },
    strafe: { n: '扫射', d: '花费油费，每回合一次：选择一个敌方步兵/机动步兵将其【压制】；或选择一个敌方轻型/中型装甲单位将其【迟滞】。【装弹】期间无法【扫射】，也无法触发【护航】。' },
    airsup: { n: '空优', d: '花费油费，每回合一次：选择一个敌方单位，使其攻击力归零，直到友方回合结束。' },
    tankhunt: { n: '坦猎', d: '花费油费，每回合一次：立即消灭一个敌方装甲单位。【装弹】期间无法使用。' },
    supply: { n: '补给', d: '花费油费：完全修复一个己方陆军单位，并重置其行动状态。' },
    aoe: { n: '群伤', d: '花费油费，每回合一次：选择一条战线（敌方或我方的前线 / 预备线），对该战线上的所有单位造成等同于攻击力的伤害。选择我方战线会造成友军伤害。' },
    guerrilla: { n: '游击', d: '可攻击装甲与机械化步兵；自身被攻击时，50% 几率不受到伤害。' },
    suppress: { n: '压制', d: '被【压制】的单位在其回合内无法移动或攻击。' },
    blockair: { n: '制空', d: '在场时，敌方空军无法行动（但仍可被空军攻击）；若被敌方空军攻击，消灭该空军。' },
    shelling: { n: '炮击', d: '持续在场，每个敌方回合开始时对敌方所有单位造成 1 点伤害；只能由敌方炮击型海军或空军消灭。' },
    immobile: { n: '固定', d: '无法移动，只能部署在战场外（总部线、海军线）。' },
    stealth: { n: '隐蔽', d: '无法被【压制】；在己方预备线时可直接攻击正前方战场的步兵单位，且不受到反击伤害。' },
    camo: { n: '伪装迷彩', d: '无法被敌方总部线的【反坦】陆军被动拦截。所有重型坦克与研发装甲单位必定携带。' },
    antipersonnel: { n: '反人员', d: '攻击后选择一个敌方步兵或机动步兵单位，将其【压制】（【隐蔽】单位免疫【压制】）。' },
    ambush: { n: '伏击', d: '每名单位限一次：第一次被敌方单位攻击时，先对其造成等同于自身攻击力的伤害；若击杀敌方，则敌方此次攻击无效。狙击小组必定拥有，突击步兵与精锐步兵约半数卡牌拥有。' },
    heavy_armor: { n: '重甲', d: '减免等同于【重甲】数值的【反坦】/【防空】伤害（含【空军反坦】、【空军防空】）。' },
    sluggish: { n: '迟滞', d: '拥有【重甲】的装甲单位被【反坦】单位主动攻击、被动拦截或反击后未受到伤害（0 伤）时触发，下个回合无法移动。' },
    strive: { n: '奋战', d: '若攻击击杀敌方单位，可再次移动并攻击（每回合限一次）。仅轻型与中型坦克拥有。' },
    assault: { n: '突击', d: '可直接部署至我方前线，无需先经过预备线。' },
    escort: { n: '护航', d: '敌方空军攻击我方总部线非战斗机单位时，选择一架我方战斗机强制与其交战：双方互相击毁时直接同归于尽（不做 50% 判定）；无论交战结果，该次来袭攻击一律无效。【装弹】中的战斗机无法触发【护航】。' },
    selfdef: { n: '自卫', d: '被敌方战斗机攻击时，反击伤害按【自卫】数值结算，而非自身攻击力。' },
    engineer: { n: '工程', d: '部署时选择一项：布置陷阱 / 维修装甲 / 为战场上的任意友方单位赋予【反坦】【机动】或【防空】/ 增固单位。若我方前线被敌军占据，仍可正常触发，但无法布置陷阱（改为总部恢复 3 点生命）。' },
    collection: { n: '收缴', d: '可攻击装甲与机械化步兵；消灭敌方单位时，将该单位复制并转为己方阵营加入特色手牌。' },
    lease: { n: '租借', d: '部署时，从开局选定的援助国同兵种单位中随机抽取 3 张，选择 1 张加入特色手牌。' },
    reloading: { n: '装弹', d: '装甲、炮兵与所有空军行动或使用技能后进入【装弹】，下一个己方回合无法攻击；【装弹】期间无法【扫射】、被动拦截或触发【护航】。' }
  };

  /* 词条分组：规则手册的单位词条 / 状态词条 / 技能词条分栏 */
  const KEYWORD_GROUPS = {
    unit: ['maneuver', 'cover', 'smoke', 'synergy', 'at', 'antiair', 'air_at', 'air_antiair', 'guerrilla',
      'blockair', 'shelling', 'immobile', 'stealth', 'camo', 'antipersonnel', 'ambush', 'heavy_armor', 'strive',
      'assault', 'escort', 'selfdef', 'collection', 'lease'],
    status: ['suppress', 'sluggish', 'reloading'],
    skill: ['aoe', 'strafe', 'airsup', 'tankhunt', 'supply', 'repair', 'engineer']
  };

  /* 工程兵 · 增固单位：部署时选择一个友方坦克或步兵，应用其中一项 */
  const ENGINEER_FORTIFY = [
    { id: 'armor_heavy', label: '重甲增固', need: 'tank', desc: '选定一个友方坦克，使其重甲 +1；若无重甲则获得【重甲1】。' },
    { id: 'armor_camo', label: '伪装迷彩', need: 'tank', needTag: 'camo', desc: '选定一个友方坦克，使其获得【伪装迷彩】：无法被敌方总部线【反坦】陆军拦截。' },
    { id: 'infantry_stealth', label: '隐蔽', need: 'infantry', needTag: 'stealth', desc: '选定一个友方步兵，使其获得【隐蔽】。' },
    { id: 'infantry_stats', label: '强化', need: 'infantry', desc: '选定一个友方步兵，使其获得 +1ATK、+1DEF。' }
  ];

  /* ---------------- 阵营别类（轴心国 / 同盟国） ---------------- */
  const BLOCS = {
    axis: { name: '轴心国', factions: ['eagle', 'italy', 'sakura', 'romania', 'finland'] },
    allies: { name: '同盟国', factions: ['dragon', 'white_eagle', 'bear', 'lion', 'france'] }
  };

  /* 伏击：狙击小组必定拥有；突击步兵/精锐步兵在构筑牌库时约半数卡牌获得 */
  const AMBUSH_CERTAIN_TYPES = ['sniper'];
  const AMBUSH_POSSIBLE_TYPES = ['elite', 'commando'];

  /* 奋战词条仅赋予轻型/中型坦克（含同底盘衍生的装甲侦察车与喷火坦克，以及研发中型坦克） */
  const STRIVE_TYPES = ['ltank', 'recon_armor', 'mtank', 'flame', 'eagle_rd2', 'bear_rd2'];

  /* ---------------- 兵种类别 ---------------- */
  const CATS = {
    infantry: { name: '步兵', color: '#8fb96b', icon: 'rifle' },
    armor: { name: '装甲', color: '#d9a441', icon: 'tank' },
    mobinf: { name: '机动步兵', color: '#6fb1d9', icon: 'moto' },
    artillery: { name: '炮兵', color: '#cf7b52', icon: 'cannon' },
    air: { name: '空军', color: '#a291e0', icon: 'plane' },
    navy: { name: '海军', color: '#4fa3a1', icon: 'ship' },
    trap: { name: '陷阱', color: '#c45b5b', icon: 'trap' }
  };

  /* ---------------- 兵种模板 ----------------
   * cost 部署费用(F) / atk 攻击力 / def 防御力 / fuel 油费
   * place: reserve(陆军) | flex(步兵可驻总部线) | air(总部线) | navy(海军线)
   * fighter: true 表示战斗机（可在敌方预备线有我方单位时攻击敌方总部，造成一半伤害）
   */
  const UNIT_TYPES = {
    /* 步兵 */
    rifle: { cat: 'infantry', cost: 0, atk: 1, def: 2, fuel: 1, tags: [], place: 'flex', art: 'rifle' },
    atinf: { cat: 'infantry', cost: 2, atk: 1, def: 3, fuel: 1, tags: ['at'], place: 'flex', onDeploy: 'at_inf', art: 'atinf' },
    aainf: { cat: 'infantry', cost: 2, atk: 1, def: 3, fuel: 1, tags: ['antiair'], place: 'flex', art: 'aainf' },
    engineer: { cat: 'infantry', cost: 2, atk: 1, def: 2, fuel: 1, tags: [], place: 'flex', onDeploy: 'engineer', art: 'engineer' },
    elite: { cat: 'infantry', cost: 4, atk: 4, def: 4, fuel: 1, tags: ['antipersonnel'], place: 'flex', art: 'elite' },
    sniper: { cat: 'infantry', cost: 2, atk: 3, def: 1, fuel: 1, tags: ['stealth'], place: 'flex', art: 'sniper' },
    hmg: { cat: 'infantry', cost: 3, atk: 2, def: 4, fuel: 1, tags: ['cover', 'antipersonnel'], place: 'flex', art: 'hmg' },
    commando: { cat: 'infantry', cost: 3, atk: 4, def: 3, fuel: 1, tags: ['maneuver', 'assault'], place: 'flex', art: 'commando' },

    /* 装甲（装弹：攻击后下一回合无法攻击；中坦重甲1、重坦重甲2） */
    ltank: { cat: 'armor', cost: 2, atk: 3, def: 3, fuel: 1, tags: ['maneuver', 'strive'], armorClass: 'light', art: 'ltank' },
    recon_armor: { cat: 'armor', cost: 3, atk: 3, def: 4, fuel: 1, tags: ['maneuver', 'cover', 'strive'], armorClass: 'light', art: 'recon_armor' },
    aatank: { cat: 'armor', cost: 4, atk: 4, def: 3, fuel: 2, tags: ['maneuver', 'antiair'], heavyArmor: 1, armorClass: 'medium', art: 'aatank' },
    mtank: { cat: 'armor', cost: 4, atk: 5, def: 5, fuel: 2, tags: ['maneuver', 'strive'], heavyArmor: 1, armorClass: 'medium', art: 'mtank' },
    flame: { cat: 'armor', cost: 4, atk: 4, def: 5, fuel: 2, tags: ['maneuver', 'smoke', 'antipersonnel', 'strive'], heavyArmor: 1, armorClass: 'medium', art: 'flame' },
    td: { cat: 'armor', cost: 5, atk: 6, def: 4, fuel: 2, tags: ['at'], heavyArmor: 1, armorClass: 'medium', art: 'td' },
    htank: { cat: 'armor', cost: 8, atk: 9, def: 9, fuel: 3, tags: ['cover'], heavyArmor: 2, armorClass: 'heavy', art: 'htank' },

    /* 机动步兵（标准油费统一为 1） */
    mob: { cat: 'mobinf', cost: 2, atk: 2, def: 3, fuel: 1, tags: ['maneuver'], art: 'moto' },
    mech: { cat: 'mobinf', cost: 4, atk: 2, def: 5, fuel: 1, tags: ['maneuver', 'cover', 'at'], mech: true, art: 'mech' },
    armored_eng: { cat: 'mobinf', cost: 4, atk: 3, def: 4, fuel: 1, tags: ['maneuver', 'repair', 'at'], mech: true, art: 'armored_eng' },
    halftrack: { cat: 'mobinf', cost: 4, atk: 4, def: 5, fuel: 1, tags: ['maneuver', 'synergy', 'cover'], mech: true, art: 'halftrack' },

    /* 炮兵（固定在总部线，不可移动；攻击后装弹；费用与油费上调，各有专属主动目标限制） */
    aagun: { cat: 'artillery', cost: 4, atk: 3, def: 3, fuel: 3, tags: ['immobile', 'antiair'], immobile: true, place: 'hq', attackRule: 'aa_only', art: 'aagun' },
    atgun: { cat: 'artillery', cost: 5, atk: 4, def: 3, fuel: 3, tags: ['immobile', 'at'], immobile: true, place: 'hq', onDeploy: 'at_gun', attackRule: 'at_ground', art: 'atgun' },
    flak: { cat: 'artillery', cost: 7, atk: 5, def: 4, fuel: 8, tags: ['immobile', 'antiair', 'at'], immobile: true, place: 'hq', attackRule: 'heavy_only', art: 'flak' },
    rocket: { cat: 'artillery', cost: 7, atk: 3, def: 3, fuel: 8, tags: ['immobile', 'aoe'], immobile: true, noattack: true, place: 'hq', art: 'rocket' },
    how: { cat: 'artillery', cost: 9, atk: 4, def: 4, fuel: 8, tags: ['immobile', 'aoe'], immobile: true, noattack: true, place: 'hq', art: 'how' },

    /* 空军（总部线；反坦克功能机放开限制提供轻/中/重多模板，部分拥有重甲1~2） */
    /* 战斗机：只能发动扫射、空袭总部（需我方突入敌方预备线）与攻击敌方总部线/海军线单位 */
    interceptor: { cat: 'air', cost: 3, atk: 3, def: 4, fuel: 1, tags: ['air_antiair'], place: 'air', fighter: true, role: 'fighter', art: 'interceptor' },
    fighter: { cat: 'air', cost: 4, atk: 4, def: 3, fuel: 2, tags: ['air_antiair', 'strafe'], place: 'air', fighter: true, role: 'fighter', art: 'fighter' },
    support: { cat: 'air', cost: 4, atk: 2, def: 3, fuel: 2, tags: ['supply', 'airsup', 'selfdef'], selfDef: 1, heavyArmor: 1, place: 'air', role: 'support', art: 'support' },
    hunter_light: { cat: 'air', cost: 4, atk: 4, def: 3, fuel: 2, tags: ['air_at', 'selfdef'], selfDef: 1, heavyArmor: 1, place: 'air', role: 'tankhunt', art: 'hunter' },
    ace_fighter: { cat: 'air', cost: 6, atk: 5, def: 5, fuel: 3, tags: ['maneuver', 'air_antiair', 'strafe'], place: 'air', fighter: true, role: 'fighter', art: 'ace_fighter' },
    bomber: { cat: 'air', cost: 6, atk: 6, def: 4, fuel: 4, tags: ['air_at'], heavyArmor: 1, place: 'air', role: 'bomber', art: 'bomber' },
    hunter: { cat: 'air', cost: 6, atk: 6, def: 5, fuel: 3, tags: ['tankhunt', 'air_at', 'selfdef'], selfDef: 2, heavyArmor: 1, place: 'air', role: 'tankhunt', art: 'hunter' },
    hunter_heavy: { cat: 'air', cost: 9, atk: 9, def: 7, fuel: 4, tags: ['tankhunt', 'air_at', 'selfdef'], selfDef: 3, heavyArmor: 2, place: 'air', role: 'tankhunt', art: 'hunter' },

    /* 海军 · 战场支援型（一次性，发动后弃置；正式版 1.0 起不结束回合） */
    navy1: { cat: 'navy', cost: 7, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'sweep', art: 'battleship' },
    navy2: { cat: 'navy', cost: 3, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'kill_aa', art: 'destroyer' },
    navy3: { cat: 'navy', cost: 5, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'jam', art: 'cruiser' },
    navy4: { cat: 'navy', cost: 6, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'airwing', art: 'carrier' },
    navy5: { cat: 'navy', cost: 3, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'kill_support', art: 'sub' },
    navy6: { cat: 'navy', cost: 7, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'production', art: 'supply_ship' },
    navy7: { cat: 'navy', cost: 4, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'dockyard', art: 'dockyard' },
    navy8: { cat: 'navy', cost: 6, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'snipe', art: 'battleship' },

    /* 海军 · 防空型（持续在场，阻止敌方空军行动；被空军攻击时消灭该空军） */
    navyaa: { cat: 'navy', cost: 4, atk: 2, def: 4, fuel: 0, tags: ['immobile', 'blockair'], immobile: true, place: 'navy', navy: 'aa', art: 'cruiser' },

    /* 海军 · 炮击型（8F，持续在场，每个敌方回合开始时对敌方所有单位造成1点伤害；只能由敌方炮击型海军或空军消灭） */
    navyshell: { cat: 'navy', cost: 8, atk: 1, def: 4, fuel: 0, tags: ['immobile', 'shelling'], immobile: true, place: 'navy', navy: 'shell', art: 'battleship' },

    /* 海军 · 歼灭指令（每 4 个己方回合配发，用于清除突入预备线的敌军；不结束回合） */
    navystrike: { cat: 'navy', cost: 2, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'annihilate', art: 'strike' },

    /* ================= 阵营研发专属单位（重置版：深度契合各国特色与最新词条体系） ================= */
    /* 德国（黑鹰）研发：机械化协同 -> 豹式G -> 虎王（重甲3） */
    eagle_rd1: { cat: 'mobinf', cost: 4, atk: 4, def: 4, fuel: 2, tags: ['maneuver', 'cover', 'smoke', 'synergy', 'at', 'repair'], mech: true, isResearch: true, pCost: 4, name: '精锐装甲掷弹兵', art: 'halftrack' },
    eagle_rd2: { cat: 'armor', cost: 8, atk: 8, def: 8, fuel: 3, tags: ['maneuver', 'cover', 'smoke', 'strive'], heavyArmor: 2, armorClass: 'medium', isResearch: true, pCost: 8, name: '豹式坦克G型', art: 'mtank' },
    eagle_rd3: { cat: 'armor', cost: 12, atk: 12, def: 12, fuel: 3, tags: ['cover', 'smoke', 'at'], heavyArmor: 3, armorClass: 'heavy', isResearch: true, pCost: 12, name: '虎王重型坦克', art: 'htank' },

    /* 英国（雄狮）研发：王牌喷火（空优重甲） -> 皇家海军光辉号 -> 流星喷气式（机动重甲2） */
    lion_rd1: { cat: 'air', cost: 4, atk: 4, def: 7, fuel: 2, tags: ['air_antiair', 'strafe', 'airsup'], heavyArmor: 1, place: 'air', fighter: true, role: 'fighter', isResearch: true, pCost: 4, name: '喷火Mk.XIV王牌机', art: 'fighter' },
    lion_rd2: { cat: 'navy', cost: 8, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'illustrious', isResearch: true, pCost: 8, name: '皇家海军光辉号', art: 'carrier' },
    lion_rd3: { cat: 'air', cost: 12, atk: 11, def: 11, fuel: 3, tags: ['maneuver', 'air_antiair', 'strafe'], heavyArmor: 2, place: 'air', fighter: true, role: 'fighter', isResearch: true, pCost: 12, name: '流星喷气式战机', art: 'jet' },

    /* 日本（樱花）研发：近卫突击联队（隐蔽反人员机动强袭） -> 大和号炮击制空战列舰 -> 樱花特攻中队 */
    sakura_rd1: { cat: 'infantry', cost: 4, atk: 5, def: 3, fuel: 1, tags: ['maneuver', 'stealth', 'antipersonnel', 'synergy'], place: 'flex', isResearch: true, pCost: 4, name: '近卫突击联队', art: 'commando' },
    sakura_rd2: { cat: 'navy', cost: 8, atk: 3, def: 8, fuel: 0, tags: ['immobile', 'shelling', 'blockair'], immobile: true, place: 'navy', navy: 'shell', isResearch: true, pCost: 8, name: '大和号战列舰', art: 'battleship' },
    sakura_rd3: { cat: 'air', cost: 10, atk: 12, def: 2, fuel: 1, tags: ['maneuver', 'air_antiair', 'strafe', 'air_at'], place: 'air', fighter: true, role: 'fighter', isResearch: true, pCost: 12, name: '樱花特攻中队', art: 'jet' },

    /* 美国（白鹰）研发：P-51D野马（机动空优） -> M26超级潘兴（重甲2） -> B-29超级空中堡垒（空军群伤重甲2） */
    white_eagle_rd1: { cat: 'air', cost: 4, atk: 5, def: 5, fuel: 2, tags: ['maneuver', 'air_antiair', 'strafe', 'airsup'], place: 'air', fighter: true, role: 'fighter', isResearch: true, pCost: 4, name: 'P-51D野马中队', art: 'ace_fighter' },
    white_eagle_rd2: { cat: 'armor', cost: 8, atk: 8, def: 8, fuel: 3, tags: ['maneuver', 'cover', 'at'], heavyArmor: 2, armorClass: 'heavy', isResearch: true, pCost: 8, name: 'M26超级潘兴', art: 'htank' },
    white_eagle_rd3: { cat: 'air', cost: 11, atk: 10, def: 9, fuel: 3, tags: ['aoe', 'air_at', 'antipersonnel'], heavyArmor: 2, place: 'air', role: 'bomber', isResearch: true, pCost: 12, name: 'B-29超级空中堡垒', art: 'bomber' },

    /* 苏联（棕熊）研发：近卫突击工兵团 -> T-34/85近卫坦克连（重甲2） -> IS-3斯大林重坦（重甲3） */
    bear_rd1: { cat: 'mobinf', cost: 4, atk: 4, def: 6, fuel: 2, tags: ['cover', 'synergy', 'at', 'repair', 'antipersonnel'], mech: true, isResearch: true, pCost: 4, name: '近卫突击工兵团', art: 'armored_eng' },
    bear_rd2: { cat: 'armor', cost: 7, atk: 7, def: 8, fuel: 2, tags: ['maneuver', 'cover', 'antipersonnel', 'strive'], heavyArmor: 2, armorClass: 'medium', isResearch: true, pCost: 8, name: 'T-34/85近卫坦克连', art: 'mtank' },
    bear_rd3: { cat: 'armor', cost: 12, atk: 11, def: 13, fuel: 3, tags: ['cover', 'smoke', 'antipersonnel'], heavyArmor: 3, armorClass: 'heavy', isResearch: true, pCost: 12, name: 'IS-3斯大林重坦', art: 'htank' },

    /* 中国（苍龙）研发：太行敌后游击纵队（隐蔽游击协同） -> 飞虎队P-40战鹰（空优重甲1） -> 百团大战总攻令 -> 远征军美械师 */
    dragon_rd1: { cat: 'mobinf', cost: 3, atk: 3, def: 4, fuel: 1, tags: ['maneuver', 'guerrilla', 'stealth', 'synergy', 'at'], mech: false, isResearch: true, pCost: 4, name: '太行敌后游击纵队', art: 'moto' },
    dragon_rd2: { cat: 'air', cost: 6, atk: 6, def: 6, fuel: 2, tags: ['maneuver', 'air_antiair', 'strafe', 'airsup', 'air_at'], heavyArmor: 1, place: 'air', fighter: true, role: 'fighter', isResearch: true, pCost: 8, name: '飞虎队P-40战鹰', art: 'ace_fighter' },
    dragon_rd3: { cat: 'navy', cost: 8, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'hundred_regiments', isResearch: true, pCost: 12, name: '百团大战总攻令', art: 'strike' },
    dragon_rd4: { cat: 'mobinf', cost: 9, atk: 9, def: 9, fuel: 2, tags: ['maneuver', 'cover', 'at', 'repair', 'antipersonnel'], mech: true, isResearch: true, pCost: 16, name: '远征军美械师', art: 'halftrack' },

    /* ================= 16P 研发（为原有六国补齐） ================= */
    eagle_rd4: { cat: 'armor', cost: 14, atk: 14, def: 16, fuel: 3, tags: ['cover', 'smoke', 'antipersonnel'], heavyArmor: 3, armorClass: 'heavy', isResearch: true, pCost: 16, name: '鼠式超重型坦克', art: 'htank' },
    lion_rd4: { cat: 'air', cost: 12, atk: 11, def: 10, fuel: 3, tags: ['aoe', 'air_at', 'antipersonnel'], heavyArmor: 2, place: 'air', role: 'bomber', isResearch: true, pCost: 16, name: '林肯重型轰炸机', art: 'bomber' },
    sakura_rd4: { cat: 'navy', cost: 11, atk: 5, def: 12, fuel: 0, tags: ['immobile', 'shelling', 'blockair'], heavyArmor: 2, immobile: true, place: 'navy', navy: 'shell', isResearch: true, pCost: 16, name: '武藏号战列舰', art: 'battleship' },
    white_eagle_rd4: { cat: 'air', cost: 13, atk: 13, def: 11, fuel: 3, tags: ['aoe', 'air_at', 'antipersonnel'], heavyArmor: 2, place: 'air', role: 'bomber', isResearch: true, pCost: 16, name: 'B-36和平使者', art: 'bomber' },
    bear_rd4: { cat: 'armor', cost: 13, atk: 13, def: 17, fuel: 3, tags: ['cover', 'smoke', 'at'], heavyArmor: 3, armorClass: 'heavy', isResearch: true, pCost: 16, name: 'IS-4重型坦克', art: 'htank' },

    /* ================= 意大利（灰狼）研发：轻装甲 -> 中型装甲 -> 优质空军 -> 战列舰 ================= */
    italy_rd1: { cat: 'armor', cost: 3, atk: 4, def: 4, fuel: 1, tags: ['maneuver', 'strive'], armorClass: 'light', isResearch: true, pCost: 4, name: 'L6/40轻型坦克', art: 'ltank' },
    italy_rd2: { cat: 'armor', cost: 5, atk: 6, def: 6, fuel: 2, tags: ['maneuver', 'strive'], heavyArmor: 1, armorClass: 'medium', isResearch: true, pCost: 8, name: 'M13/40中型坦克', art: 'mtank' },
    italy_rd3: { cat: 'air', cost: 7, atk: 7, def: 7, fuel: 2, tags: ['air_antiair', 'strafe', 'airsup'], heavyArmor: 1, place: 'air', fighter: true, role: 'fighter', isResearch: true, pCost: 12, name: 'RE.2005箭式战斗机', art: 'ace_fighter' },
    italy_rd4: { cat: 'navy', cost: 10, atk: 5, def: 10, fuel: 0, tags: ['immobile', 'shelling'], heavyArmor: 1, immobile: true, place: 'navy', navy: 'shell', isResearch: true, pCost: 16, name: '维内托级战列舰', art: 'battleship' },

    /* ================= 法国（高卢）研发：骑兵坦克 -> 重型坦克 -> 机械化师 -> 战列舰 ================= */
    france_rd1: { cat: 'armor', cost: 4, atk: 5, def: 5, fuel: 2, tags: ['maneuver'], heavyArmor: 1, armorClass: 'medium', isResearch: true, pCost: 4, name: '索玛S35骑兵坦克', art: 'mtank' },
    france_rd2: { cat: 'armor', cost: 8, atk: 8, def: 10, fuel: 3, tags: ['cover'], heavyArmor: 2, armorClass: 'heavy', isResearch: true, pCost: 8, name: 'B1 bis重型坦克', art: 'htank' },
    france_rd3: { cat: 'mobinf', cost: 6, atk: 5, def: 7, fuel: 2, tags: ['maneuver', 'cover', 'at'], mech: true, isResearch: true, pCost: 12, name: '轻机械化师', art: 'mech' },
    france_rd4: { cat: 'navy', cost: 11, atk: 5, def: 11, fuel: 0, tags: ['immobile', 'shelling', 'blockair'], heavyArmor: 1, immobile: true, place: 'navy', navy: 'shell', isResearch: true, pCost: 16, name: '黎塞留号战列舰', art: 'battleship' },

    /* ================= 罗马尼亚（黑鹫）研发：轻坦克 -> 战斗机 -> 坦歼 -> 步兵集团军 ================= */
    romania_rd1: { cat: 'armor', cost: 3, atk: 4, def: 4, fuel: 1, tags: ['maneuver', 'strive'], armorClass: 'light', isResearch: true, pCost: 4, name: 'R-2轻型坦克', art: 'ltank' },
    romania_rd2: { cat: 'air', cost: 5, atk: 5, def: 5, fuel: 2, tags: ['air_antiair', 'strafe'], place: 'air', fighter: true, role: 'fighter', isResearch: true, pCost: 8, name: 'IAR-80战斗机', art: 'fighter' },
    romania_rd3: { cat: 'armor', cost: 6, atk: 7, def: 6, fuel: 2, tags: ['at'], heavyArmor: 1, armorClass: 'medium', isResearch: true, pCost: 12, name: 'Mareșal坦克歼击车', art: 'td' },
    romania_rd4: { cat: 'infantry', cost: 8, atk: 8, def: 8, fuel: 1, tags: ['cover', 'antipersonnel', 'lease'], place: 'flex', isResearch: true, pCost: 16, name: '山地步兵集团军', art: 'elite' },

    /* ================= 芬兰（雪狐）研发：猎兵营 -> 突击炮 -> 水牛战斗机 -> 冬季战争总动员 ================= */
    finland_rd1: { cat: 'infantry', cost: 4, atk: 5, def: 4, fuel: 1, tags: ['maneuver', 'assault', 'collection'], place: 'flex', isResearch: true, pCost: 4, name: '猎兵精锐营', art: 'commando' },
    finland_rd2: { cat: 'armor', cost: 5, atk: 6, def: 5, fuel: 2, tags: ['at'], heavyArmor: 1, armorClass: 'medium', isResearch: true, pCost: 8, name: 'BT-42突击炮', art: 'td' },
    finland_rd3: { cat: 'air', cost: 6, atk: 6, def: 6, fuel: 2, tags: ['air_antiair', 'selfdef'], selfDef: 1, place: 'air', fighter: true, role: 'fighter', isResearch: true, pCost: 12, name: 'Brewster水牛战斗机', art: 'interceptor' },
    finland_rd4: { cat: 'infantry', cost: 10, atk: 10, def: 9, fuel: 1, tags: ['cover', 'collection', 'antipersonnel', 'ambush'], place: 'flex', isResearch: true, pCost: 16, name: '冬季战争总动员', art: 'elite' },

    /* ================= 盟友援助专用兵种：租借志愿兵（拥有【租借】） ================= */
    lend_inf: { cat: 'infantry', cost: 2, atk: 2, def: 2, fuel: 1, tags: ['lease'], place: 'flex', art: 'volunteer' }
  };

  /* ---------------- 阵营研发树 ---------------- */
  const RESEARCH = {
    eagle: ['eagle_rd1', 'eagle_rd2', 'eagle_rd3', 'eagle_rd4'],
    lion: ['lion_rd1', 'lion_rd2', 'lion_rd3', 'lion_rd4'],
    sakura: ['sakura_rd1', 'sakura_rd2', 'sakura_rd3', 'sakura_rd4'],
    white_eagle: ['white_eagle_rd1', 'white_eagle_rd2', 'white_eagle_rd3', 'white_eagle_rd4'],
    bear: ['bear_rd1', 'bear_rd2', 'bear_rd3', 'bear_rd4'],
    dragon: ['dragon_rd1', 'dragon_rd2', 'dragon_rd3', 'dragon_rd4'],
    italy: ['italy_rd1', 'italy_rd2', 'italy_rd3', 'italy_rd4'],
    france: ['france_rd1', 'france_rd2', 'france_rd3', 'france_rd4'],
    romania: ['romania_rd1', 'romania_rd2', 'romania_rd3', 'romania_rd4'],
    finland: ['finland_rd1', 'finland_rd2', 'finland_rd3', 'finland_rd4']
  };

  /* ---------------- 海军支援效果 ---------------- */
  const NAVY_EFFECTS = {
    sweep: { name: '饱和炮击', desc: '消灭敌方前线或预备线的所有单位。发动后不结束回合。', cost: 7 },
    kill_aa: { name: '反潜打击', desc: '消灭敌方防空型海军。发动后不结束回合。', cost: 3 },
    jam: { name: '电子干扰', desc: '下一个敌方回合无法部署单位。发动后不结束回合。', cost: 5 },
    airwing: { name: '舰载机支援', desc: '将最多4架战斗机加入总部线。发动后不结束回合。', cost: 6 },
    kill_support: { name: '破交作战', desc: '消灭敌方战场支援型海军。发动后不结束回合。', cost: 3 },
    production: { name: '战时生产', desc: '下一个友方回合获得额外10F，并抽牌至手牌满。发动后不结束回合。', cost: 7 },
    dockyard: { name: '船坞扩建', desc: '获得额外2个F槽位。发动后不结束回合。', cost: 4 },
    snipe: { name: '精确打击', desc: '消灭一个敌方单位。发动后不结束回合。', cost: 6 },
    annihilate: { name: '歼灭指令', desc: '消灭一个敌方单位；可清除突入我方预备线的敌军。发动后不结束回合。', cost: 2 },
    illustrious: { name: '光辉舰载突击', desc: '将最多8架战斗机加入总部线。发动后不结束回合。', cost: 8 },
    missouri: { name: '密苏里齐射', desc: '消灭敌方前线与预备线所有装甲与炮兵单位，并使下个己方回合额外获得6F且抽3张牌。发动后不结束回合。', cost: 10 },
    hundred_regiments: { name: '百团总攻', desc: '在我方所有空的预备线与前线格子部署3/3机动游击反坦步兵，并对敌方前线与预备线所有单位造成3点伤害。发动后不结束回合。', cost: 8 }
  };

  /* ---------------- 战术卡（开局三选一，不占手牌，每局可发动一次） ----------------
   * effect.kind:
   *   fuel_zero  —— 符合条件的友方单位本回合油费为0
   *   fuel_minus —— 符合条件的友方单位本回合油费减少 amount
   * effect 过滤：cat / cats / ids / tags / tagsAny / rows
   * effect 附加：atk（本回合攻击力加成）、strive（本回合获得奋战）
   */
  const TACTICS = {
    eagle: [
      {
        id: 'eagle_blitz', name: '闪电战', icon: '⚡', tag: '装甲突击',
        desc: '本回合所有友方轻型/中型坦克（含装甲侦察车、喷火坦克与研发中型坦克）油费为 0。',
        effect: { kind: 'fuel_zero', ids: ['ltank', 'mtank', 'recon_armor', 'flame', 'eagle_rd2', 'bear_rd2'] }
      },
      {
        id: 'eagle_pincer', name: '钳形攻势', icon: '✂', tag: '步兵机动',
        desc: '本回合所有拥有【机动】的友方步兵油费为 0。',
        effect: { kind: 'fuel_zero', cat: 'infantry', tags: ['maneuver'] }
      },
      {
        id: 'eagle_breakthrough', name: '突破', icon: '▲', tag: '全线突击',
        desc: '本回合所有友方单位获得【奋战】且油费 -1。',
        effect: { kind: 'fuel_minus', amount: 1, strive: true }
      }
    ],
    lion: [
      {
        id: 'lion_royal_air', name: '皇家空袭', icon: '✈', tag: '制空打击',
        desc: '本回合所有友方空军油费为 0。',
        effect: { kind: 'fuel_zero', cat: 'air' }
      },
      {
        id: 'lion_escort', name: '舰队护航', icon: '⚓', tag: '海空协同',
        desc: '本回合所有友方海军线与总部线单位油费 -1。',
        effect: { kind: 'fuel_minus', amount: 1, rows: ['navy', 'hq'] }
      },
      {
        id: 'lion_ground', name: '陆战动员', icon: '◆', tag: '步兵固守',
        desc: '本回合所有友方步兵与装甲单位油费 -1。',
        effect: { kind: 'fuel_minus', amount: 1, cats: ['infantry', 'armor'] }
      }
    ],
    sakura: [
      {
        id: 'sakura_banzai', name: '武士道突击', icon: '⚔', tag: '步兵突击',
        desc: '本回合所有友方步兵油费为 0。',
        effect: { kind: 'fuel_zero', cat: 'infantry' }
      },
      {
        id: 'sakura_night', name: '夜间突袭', icon: '☾', tag: '机动奇袭',
        desc: '本回合所有拥有【机动】的友方单位油费为 0。',
        effect: { kind: 'fuel_zero', tags: ['maneuver'] }
      },
      {
        id: 'sakura_kessen', name: '舰队决战', icon: '✈', tag: '海空决战',
        desc: '本回合所有友方空军油费为 0 且攻击力 +1。',
        effect: { kind: 'fuel_zero', cat: 'air', atk: 1 }
      }
    ],
    white_eagle: [
      {
        id: 'us_industry', name: '工业动员', icon: '⚙', tag: '全面运营',
        desc: '本回合所有友方单位油费 -1。',
        effect: { kind: 'fuel_minus', amount: 1 }
      },
      {
        id: 'us_air', name: '空中优势', icon: '✈', tag: '制空权',
        desc: '本回合所有友方空军油费为 0 且攻击力 +1。',
        effect: { kind: 'fuel_zero', cat: 'air', atk: 1 }
      },
      {
        id: 'us_amphib', name: '两栖登陆', icon: '⚓', tag: '登陆作战',
        desc: '本回合所有友方步兵与机动步兵油费为 0。',
        effect: { kind: 'fuel_zero', cats: ['infantry', 'mobinf'] }
      }
    ],
    bear: [
      {
        id: 'bear_deep', name: '大纵深', icon: '▲', tag: '装甲洪流',
        desc: '本回合所有友方装甲单位油费为 0。',
        effect: { kind: 'fuel_zero', cat: 'armor' }
      },
      {
        id: 'bear_mass', name: '人海冲锋', icon: '★★', tag: '步兵冲锋',
        desc: '本回合所有友方步兵油费为 0。',
        effect: { kind: 'fuel_zero', cat: 'infantry' }
      },
      {
        id: 'bear_barrage', name: '炮火准备', icon: '◎', tag: '火力准备',
        desc: '本回合所有友方炮兵与空军单位油费为 0。',
        effect: { kind: 'fuel_zero', cats: ['artillery', 'air'] }
      }
    ],
    dragon: [
      {
        id: 'dragon_guerrilla', name: '游击战', icon: '☆', tag: '游击消耗',
        desc: '本回合所有友方步兵与机动步兵油费为 0。',
        effect: { kind: 'fuel_zero', cats: ['infantry', 'mobinf'] }
      },
      {
        id: 'dragon_sabotage', name: '破袭战', icon: '✂', tag: '敌后破袭',
        desc: '本回合所有友方单位油费 -1。',
        effect: { kind: 'fuel_minus', amount: 1 }
      },
      {
        id: 'dragon_behind', name: '敌后战场', icon: '◆', tag: '游击伏击',
        desc: '本回合拥有【游击】【隐蔽】或【伏击】的友方单位油费为 0 且攻击力 +1。',
        effect: { kind: 'fuel_zero', tagsAny: ['guerrilla', 'stealth', 'ambush'], atk: 1 }
      }
    ],
    italy: [
      {
        id: 'italy_mountain', name: '山地攻势', icon: '▲', tag: '山地突击',
        desc: '本回合所有友方步兵与装甲单位油费为 0。',
        effect: { kind: 'fuel_zero', cats: ['infantry', 'armor'] }
      },
      {
        id: 'italy_fleet', name: '地中海舰队', icon: '⚓', tag: '海空协同',
        desc: '本回合所有友方海军线与总部线单位油费 -1。',
        effect: { kind: 'fuel_minus', amount: 1, rows: ['navy', 'hq'] }
      },
      {
        id: 'italy_aircover', name: '空中掩护', icon: '✈', tag: '制空掩护',
        desc: '本回合所有友方空军油费为 0。',
        effect: { kind: 'fuel_zero', cat: 'air' }
      }
    ],
    france: [
      {
        id: 'france_hold', name: '固守拖延', icon: '◆', tag: '迟滞防御',
        desc: '本回合所有友方步兵与炮兵单位油费为 0。',
        effect: { kind: 'fuel_zero', cats: ['infantry', 'artillery'] }
      },
      {
        id: 'france_maginot', name: '马奇诺火力', icon: '◎', tag: '要塞火力',
        desc: '本回合所有友方炮兵与空军单位油费 -1。',
        effect: { kind: 'fuel_minus', amount: 1, cats: ['artillery', 'air'] }
      },
      {
        id: 'france_counter', name: '重装反攻', icon: '▲', tag: '装甲反击',
        desc: '本回合所有友方装甲单位油费 -1 且攻击力 +1。',
        effect: { kind: 'fuel_minus', amount: 1, cat: 'armor', atk: 1 }
      }
    ],
    romania: [
      {
        id: 'romania_horde', name: '步兵人海', icon: '★★', tag: '人海冲锋',
        desc: '本回合所有友方步兵油费为 0。',
        effect: { kind: 'fuel_zero', cat: 'infantry' }
      },
      {
        id: 'romania_mountain', name: '山地防御', icon: '◆', tag: '山地固守',
        desc: '本回合所有友方步兵与机动步兵油费 -1 且攻击力 +1。',
        effect: { kind: 'fuel_minus', amount: 1, cats: ['infantry', 'mobinf'], atk: 1 }
      },
      {
        id: 'romania_oil', name: '油田增产', icon: '⚙', tag: '后勤动员',
        desc: '本回合所有友方单位油费 -1。',
        effect: { kind: 'fuel_minus', amount: 1 }
      }
    ],
    finland: [
      {
        id: 'finland_woodpile', name: '柴堆战术', icon: '✶', tag: '雪林伏击',
        desc: '本回合所有友方步兵油费为 0 且攻击力 +1。',
        effect: { kind: 'fuel_zero', cat: 'infantry', atk: 1 }
      },
      {
        id: 'finland_winter', name: '冬季机动', icon: '❄', tag: '雪地机动',
        desc: '本回合所有拥有【机动】的友方单位油费为 0。',
        effect: { kind: 'fuel_zero', tags: ['maneuver'] }
      },
      {
        id: 'finland_sniper', name: '狙击伏击', icon: '✜', tag: '狙击猎杀',
        desc: '本回合所有友方步兵油费 -1；拥有【收缴】的步兵攻击力 +1。',
        effect: { kind: 'fuel_minus', amount: 1, cat: 'infantry', atk: 1 }
      }
    ]
  };

  /* ---------------- 将领卡（开局三选一，不占手牌，全局持续生效） ----------------
   * effect.filters: cat / cats / armorClasses / roles / tagsAny / ids
   * effect 修正：atk / def / fuel / cost / selfDef / grantTags / striveBonus
   */
  const GENERALS = {
    eagle: [
      {
        id: 'eagle_rommel', name: '隆美尔', title: '非洲之狐', icon: '✧', tag: '装甲突击',
        desc: '本局所有友方轻型装甲【奋战】次数 +1：每次击杀后可连续再行动 2 次。',
        effect: { filters: { cat: 'armor', armorClasses: ['light'] }, striveBonus: 1 }
      },
      {
        id: 'eagle_guderian', name: '古德里安', title: '闪击战先驱', icon: '▲', tag: '装甲洪流',
        desc: '本局所有友方装甲单位攻击力 +1。',
        effect: { filters: { cat: 'armor' }, atk: 1 }
      },
      {
        id: 'eagle_manstein', name: '曼施坦因', title: '战略大师', icon: '✶', tag: '机动防御',
        desc: '本局所有友方步兵与机动步兵防御力 +1。',
        effect: { filters: { cats: ['infantry', 'mobinf'] }, def: 1 }
      }
    ],
    lion: [
      {
        id: 'lion_montgomery', name: '蒙哥马利', title: '沙漠之鼠', icon: '✧', tag: '稳守反击',
        desc: '本局所有友方机动步兵与轻型装甲防御力 +1。',
        effect: { filters: { cats: ['mobinf'], armorClasses: ['light'] }, def: 1 }
      },
      {
        id: 'lion_harris', name: '哈里斯', title: '轰炸机司令部', icon: '✈', tag: '战略轰炸',
        desc: '本局所有友方空军攻击力 +1。',
        effect: { filters: { cat: 'air' }, atk: 1 }
      },
      {
        id: 'lion_cunningham', name: '坎宁安', title: '地中海舰队司令', icon: '⚓', tag: '海权至上',
        desc: '本局所有友方海军卡部署费用 -1（最低 0）。',
        effect: { filters: { cat: 'navy' }, cost: -1 }
      }
    ],
    sakura: [
      {
        id: 'sakura_yamamoto', name: '山本五十六', title: '联合舰队总司令', icon: '✈', tag: '制空先手',
        desc: '本局所有友方战斗机获得【机动】，部署当回合即可行动。',
        effect: { filters: { roles: ['fighter'] }, grantTags: ['maneuver'] }
      },
      {
        id: 'sakura_kuribayashi', name: '栗林忠道', title: '硫磺岛守将', icon: '◆', tag: '死守',
        desc: '本局所有友方步兵防御力 +1。',
        effect: { filters: { cat: 'infantry' }, def: 1 }
      },
      {
        id: 'sakura_ozawa', name: '小泽治三郎', title: '机动舰队指挥官', icon: '✶', tag: '航空决战',
        desc: '本局所有友方空军油费 -1（最低 0）。',
        effect: { filters: { cat: 'air' }, fuel: -1 }
      }
    ],
    white_eagle: [
      {
        id: 'white_eagle_patton', name: '巴顿', title: '血胆将军', icon: '▲', tag: '步兵突进',
        desc: '本局所有友方步兵与机动步兵获得【奋战】。',
        effect: { filters: { cats: ['infantry', 'mobinf'] }, grantTags: ['strive'] }
      },
      {
        id: 'white_eagle_bradley', name: '布莱德雷', title: '大兵将军', icon: '◆', tag: '步兵固守',
        desc: '本局所有友方步兵与机动步兵防御力 +1。',
        effect: { filters: { cats: ['infantry', 'mobinf'] }, def: 1 }
      },
      {
        id: 'white_eagle_nimitz', name: '尼米兹', title: '太平洋舰队总司令', icon: '⚓', tag: '海空协同',
        desc: '本局所有友方空军与海军单位油费 -1（最低 0）。',
        effect: { filters: { cats: ['air', 'navy'] }, fuel: -1 }
      }
    ],
    bear: [
      {
        id: 'bear_zhukov', name: '朱可夫', title: '苏联元帅', icon: '★', tag: '重装突击',
        desc: '本局所有友方重型装甲获得【奋战】。',
        effect: { filters: { cat: 'armor', armorClasses: ['heavy'] }, grantTags: ['strive'] }
      },
      {
        id: 'bear_rokossovsky', name: '罗科索夫斯基', title: '白俄罗斯方面军', icon: '◆', tag: '诸兵种协同',
        desc: '本局所有友方机动步兵防御力 +1，并获得【掩护】。',
        effect: { filters: { cat: 'mobinf' }, def: 1, grantTags: ['cover'] }
      },
      {
        id: 'bear_konev', name: '科涅夫', title: '草原方面军', icon: '◎', tag: '炮火准备',
        desc: '本局所有友方炮兵攻击力 +1。',
        effect: { filters: { cat: 'artillery' }, atk: 1 }
      }
    ],
    dragon: [
      {
        id: 'dragon_xueyue', name: '薛岳', title: '天炉战法', icon: '✧', tag: '步兵固守',
        desc: '本局所有友方步兵防御力 +1。',
        effect: { filters: { cat: 'infantry' }, def: 1 }
      },
      {
        id: 'dragon_pengdehuai', name: '彭德怀', title: '百团大战指挥', icon: '☆', tag: '敌后游击',
        desc: '本局所有友方步兵与机动步兵获得【游击】。',
        effect: { filters: { cats: ['infantry', 'mobinf'] }, grantTags: ['guerrilla'] }
      },
      {
        id: 'dragon_chennault', name: '陈纳德', title: '飞虎队指挥官', icon: '✈', tag: '空中游击',
        desc: '本局所有友方空军防御力 +1。',
        effect: { filters: { cat: 'air' }, def: 1 }
      }
    ],
    italy: [
      {
        id: 'italy_messe', name: '梅塞', title: '山地军司令', icon: '✧', tag: '轻装突击',
        desc: '本局所有友方轻型装甲攻击力 +1。',
        effect: { filters: { cat: 'armor', armorClasses: ['light'] }, atk: 1 }
      },
      {
        id: 'italy_balbo', name: '巴尔博', title: '航空部长', icon: '✈', tag: '空中优势',
        desc: '本局所有友方空军攻击力 +1。',
        effect: { filters: { cat: 'air' }, atk: 1 }
      },
      {
        id: 'italy_grazi', name: '格拉齐亚尼', title: '利比亚总督', icon: '◆', tag: '步兵固守',
        desc: '本局所有友方步兵防御力 +1。',
        effect: { filters: { cat: 'infantry' }, def: 1 }
      }
    ],
    france: [
      {
        id: 'france_weygand', name: '魏刚', title: '总参谋长', icon: '◆', tag: '纵深防御',
        desc: '本局所有友方步兵防御力 +1。',
        effect: { filters: { cat: 'infantry' }, def: 1 }
      },
      {
        id: 'france_degaulle', name: '戴高乐', title: '自由法国领袖', icon: '▲', tag: '装甲反击',
        desc: '本局所有友方中型与重型装甲获得【奋战】。',
        effect: { filters: { cat: 'armor', armorClasses: ['medium', 'heavy'] }, grantTags: ['strive'] }
      },
      {
        id: 'france_darlan', name: '达尔朗', title: '海军总司令', icon: '⚓', tag: '海权至上',
        desc: '本局所有友方海军卡部署费用 -1（最低 0）。',
        effect: { filters: { cat: 'navy' }, cost: -1 }
      }
    ],
    romania: [
      {
        id: 'romania_antonescu', name: '安东内斯库', title: '国家领袖', icon: '★', tag: '步兵突击',
        desc: '本局所有友方步兵攻击力 +1。',
        effect: { filters: { cat: 'infantry' }, atk: 1 }
      },
      {
        id: 'romania_dumitrescu', name: '杜米特雷斯库', title: '第三集团军', icon: '✦', tag: '反装甲',
        desc: '本局所有拥有【反坦】的友方单位攻击力 +1。',
        effect: { filters: { tagsAny: ['at'] }, atk: 1 }
      },
      {
        id: 'romania_munteanu', name: '蒙泰亚努', title: '山地军军长', icon: '◆', tag: '山地防守',
        desc: '本局所有友方步兵与机动步兵防御力 +1。',
        effect: { filters: { cats: ['infantry', 'mobinf'] }, def: 1 }
      }
    ],
    finland: [
      {
        id: 'finland_mannerheim', name: '曼纳海姆', title: '芬兰元帅', icon: '✧', tag: '极寒防御',
        desc: '本局所有友方步兵防御力 +1。',
        effect: { filters: { cat: 'infantry' }, def: 1 }
      },
      {
        id: 'finland_sillasvuo', name: '西拉斯沃', title: '第六师师长', icon: '✜', tag: '收缴猎杀',
        desc: '本局所有拥有【收缴】的友方单位攻击力 +1。',
        effect: { filters: { tagsAny: ['collection'] }, atk: 1 }
      },
      {
        id: 'finland_talvela', name: '塔尔维拉', title: '雪林猎手', icon: '❄', tag: '冬战伏击',
        desc: '本局所有友方步兵获得【伏击】。',
        effect: { filters: { cat: 'infantry' }, grantTags: ['ambush'] }
      }
    ]
  };

  /* ---------------- 陷阱卡（整条战线生效） ---------------- */
  const TRAPS = {
    mine_at: { name: '反坦克地雷', desc: '敌方装甲单位进入己方前线时，立即消灭该单位。', trigger: 'enter', vs: 'armor' },
    mine_ap: { name: '反人员地雷', desc: '敌方步兵或机动步兵进入己方前线时，立即消灭该单位。', trigger: 'enter', vs: 'inf' },
    wire: { name: '铁丝网', desc: '敌方步兵或机动步兵进入己方前线时造成1点伤害；其他敌方单位本回合无法再进入己方前线。', trigger: 'enter', vs: 'inf', dmg: 1, lock: true },
    ditch: { name: '反坦克壕沟', desc: '敌方轻型装甲、中型装甲（含装甲侦察车/防空坦克/喷火坦克/坦克歼击车）或机械化步兵进入己方前线时造成2点伤害；其他敌方单位本回合无法再进入己方前线。', trigger: 'enter', vs: 'vet', dmg: 2, lock: true },
    gas: { name: '触发式毒气', desc: '回合结束时，消灭所有占据己方前线的敌方步兵与机动步兵单位。', trigger: 'end', vs: 'inf' }
  };

  /* ---------------- 阵营（国名为主，代号次要；0F 初始步兵不计入 60 张特色牌库） ---------------- */
  const FACTIONS = {
    eagle: {
      id: 'eagle', name: '德国', code: '黑鹰', country: '黑鹰军团', hqName: '帝国总参谋部',
      bloc: 'axis',
      color: '#7f8c96', accent: '#c5d3de',
      desc: '高轻装甲协同战术，中等空军，海军弱。0F 掷弹兵自带机动（2/2 机动），牌库补入海军与防空航空兵以缓解海上短板。',
      style: '装甲协同',
      passive: { name: '装甲协同', desc: '己方装甲单位攻击时，若相邻有另一友方装甲单位，伤害+1；轻型装甲费用-1；初始步兵拥有机动。' },
      mods: {
        rifle: { atk: 1, addTags: ['maneuver'] }, // 0F 2-2-1 机动
        ltank: { cost: -1, def: 1 },
        mtank: { def: 1 },
        elite: { atk: 1 },
        mech: { addTags: ['repair'] }
      },
      names: {
        rifle: '掷弹兵', atinf: '铁拳反坦克兵', aainf: '防空机枪班', engineer: '战斗工兵', elite: '精锐掷弹兵',
        sniper: '毛瑟狙击组', hmg: 'MG42重机枪班', commando: '空降猎兵',
        ltank: 'III号坦克', recon_armor: '美洲狮侦察车', aatank: '旋风防空坦克', mtank: 'IV号坦克', flame: '喷火III号坦克', td: '追猎者坦歼', htank: '虎式坦克',
        mob: '摩托化步兵', mech: '装甲掷弹兵', armored_eng: '装甲工兵车', halftrack: 'Sd.Kfz.251半履带车',
        aagun: '37毫米高射炮', atgun: 'PaK 40反坦克炮', flak: '88毫米重型高炮', rocket: '六管火箭炮', how: '黄蜂自行榴弹炮',
        interceptor: 'Fw 190截击机', fighter: 'Bf 109战斗机', support: 'Hs 129支援机', hunter_light: 'Hs 129反坦机', ace_fighter: '王牌Bf 109G', bomber: 'He 111轰炸机', hunter: 'Ju 87俯冲轰炸机', hunter_heavy: 'Ju 87G重炮强击机',
        navy1: 'U型潜艇群', navy2: '反潜护航舰', navy3: '电子干扰舰', navy4: '齐柏林航母',
        navy5: '破交巡洋舰', navy6: '战时动员令', navy7: '船坞扩建令', navy8: '沙恩霍斯特号',
        navyaa: '防空巡洋舰', navyshell: '俾斯麦炮击舰'
      },
      roster: [
        ['atinf', 2], ['aainf', 2], ['engineer', 2], ['elite', 3], ['sniper', 1], ['hmg', 2], ['commando', 2],
        ['ltank', 5], ['recon_armor', 2], ['aatank', 2], ['mtank', 5], ['flame', 1], ['td', 2], ['htank', 2],
        ['mob', 2], ['mech', 3], ['armored_eng', 1], ['halftrack', 1],
        ['aagun', 1], ['atgun', 1], ['flak', 1],
        ['interceptor', 2], ['fighter', 3], ['support', 1], ['hunter_light', 1], ['bomber', 1], ['hunter', 1], ['hunter_heavy', 1],
        ['navy1', 1], ['navy4', 1], ['navy8', 1], ['navyaa', 2], ['navyshell', 2]
      ]
    },
    lion: {
      id: 'lion', name: '英国', code: '雄狮', country: '雄狮军团', hqName: '白厅战时指挥部',
      bloc: 'allies',
      color: '#55637a', accent: '#c9d4e6',
      desc: '优秀的海军和空军，步兵防守反击型。0F 步兵班高防稳守（1/3），牌库补强装甲与反装甲以支撑陆战。',
      style: '海空压制',
      passive: { name: '皇家海空', desc: '战斗机与截击机部署费用-1（最低1）；所有步兵防御力+1；每回合额外获得2F。' },
      mods: {
        fighter: { cost: -1 }, interceptor: { cost: -1 },
        rifle: { def: 1 }, atinf: { def: 1 }, aainf: { def: 1 }, engineer: { def: 1 }, elite: { def: 1 },
        sniper: { def: 1 }, hmg: { def: 1 }, commando: { def: 1 },
        mtank: { tags: ['cover'] }
      },
      names: {
        rifle: '步兵班', atinf: 'PIAT反坦克组', aainf: '皇家防空步兵组', engineer: '皇家工兵', elite: '皇家陆战队',
        sniper: '恩菲尔德狙击手', hmg: '维克斯重机枪班', commando: '皇家突击队',
        ltank: '十字军坦克', recon_armor: '亨伯装甲车', aatank: '十字军防空坦克', mtank: '玛蒂尔达坦克', flame: '鳄鱼喷火坦克', td: '萤火虫坦歼', htank: '丘吉尔坦克',
        mob: '摩托侦察兵', mech: '机械化步兵', armored_eng: '皇家装甲工兵', halftrack: '布伦机枪运兵车',
        aagun: '博福斯高射炮', atgun: '17磅反坦克炮', flak: '3.7英寸高射炮', rocket: '陆地床垫火箭炮', how: '25磅榴弹炮',
        interceptor: '斗士截击机', fighter: '飓风战斗机', support: '蚊式支援机', hunter_light: '飓风反坦型', ace_fighter: '王牌喷火编队', bomber: '兰开斯特轰炸机', hunter: '台风战斗轰炸机', hunter_heavy: '暴风重型强击机',
        navy1: '皇家海军战列线', navy2: '反潜护航编队', navy3: '电子干扰舰', navy4: '皇家方舟航母',
        navy5: '破交巡洋舰', navy6: '战时生产令', navy7: '船坞扩建令', navy8: '纳尔逊号',
        navyaa: '防空巡洋舰', navyshell: '胡德炮击舰'
      },
      roster: [
        ['atinf', 2], ['aainf', 2], ['engineer', 3], ['elite', 3], ['sniper', 2], ['hmg', 4], ['commando', 2],
        ['ltank', 3], ['recon_armor', 1], ['aatank', 1], ['mtank', 4], ['flame', 1], ['td', 1], ['htank', 2],
        ['mob', 2], ['mech', 3], ['armored_eng', 1], ['halftrack', 1],
        ['aagun', 1], ['atgun', 1], ['how', 1],
        ['interceptor', 2], ['fighter', 4], ['support', 2], ['hunter_light', 2], ['ace_fighter', 1], ['bomber', 1], ['hunter', 1],
        ['navy1', 1], ['navy4', 1], ['navy6', 1], ['navyaa', 1], ['navyshell', 2]
      ]
    },
    sakura: {
      id: 'sakura', name: '日本', code: '樱花', country: '樱花军团', hqName: '大本营指挥所',
      bloc: 'axis',
      color: '#a4555c', accent: '#f0b8bd',
      desc: '优质步兵多为消耗兵种，海空中上，抢占先机。0F 步兵高攻机动（3/1 机动），牌库补入装甲与反装甲力量。',
      style: '步兵抢攻',
      passive: { name: '先手突袭', desc: '步兵部署费用-1（最低0）；初始步兵拥有机动，可部署当回合即可行动。' },
      mods: {
        rifle: { cost: 0, atk: 2, def: -1, addTags: ['maneuver'] }, // 0F 3-1-1 机动
        atinf: { cost: -1 }, aainf: { cost: -1 }, engineer: { cost: -1 }, elite: { cost: -1 },
        sniper: { cost: -1 }, hmg: { cost: -1 }, commando: { cost: -1 },
        mob: { cost: -1 },
        mech: { addTags: ['smoke'] }
      },
      names: {
        rifle: '步兵小队', atinf: '反坦克枪组', aainf: '高射机枪小队', engineer: '工兵队', elite: '海军陆战队',
        sniper: '九七式狙击手', hmg: '九二式重机枪班', commando: '挺进突击队',
        ltank: '九五式轻战车', recon_armor: '九二式装甲车', aatank: '试制防空战车', mtank: '九七式中战车', flame: '喷火装甲车', td: '三式炮战车', htank: '一式重战车',
        mob: '自行车机动队', mech: '机械化步兵', armored_eng: '装甲工兵队', halftrack: '一式半履带车',
        aagun: '九九式高射炮', atgun: '一式反坦克炮', flak: '八八式高射炮', rocket: '四式火箭炮', how: '九六式榴弹炮',
        interceptor: '隼式截击机', fighter: '零式战斗机', support: '九七式支援机', hunter_light: '九九式轻袭机', ace_fighter: '紫电改王牌机', bomber: '一式陆攻', hunter: '九九式袭击机', hunter_heavy: '天山重型攻击机',
        navy1: '联合舰队炮击', navy2: '反潜驱逐队', navy3: '电子干扰舰', navy4: '第一航空舰队',
        navy5: '破交水雷战队', navy6: '战时生产令', navy7: '船坞扩建令', navy8: '大和号',
        navyaa: '防空驱逐舰', navyshell: '长门炮击舰'
      },
      roster: [
        ['atinf', 3], ['aainf', 3], ['engineer', 2], ['elite', 3], ['sniper', 2], ['hmg', 1], ['commando', 5],
        ['ltank', 4], ['recon_armor', 2], ['aatank', 1], ['mtank', 2], ['flame', 1], ['td', 1], ['htank', 1],
        ['mob', 3], ['mech', 2], ['armored_eng', 1], ['halftrack', 1],
        ['aagun', 2], ['atgun', 1],
        ['interceptor', 2], ['fighter', 3], ['support', 2], ['hunter_light', 2], ['ace_fighter', 1], ['bomber', 1], ['hunter', 1], ['hunter_heavy', 1],
        ['navy1', 1], ['navy3', 1], ['navy4', 1], ['navy8', 1], ['navyaa', 1], ['navyshell', 1]
      ]
    },
    white_eagle: {
      id: 'white_eagle', name: '美国', code: '白鹰', country: '白鹰军团', hqName: '五角大楼司令部',
      bloc: 'allies',
      color: '#5d7891', accent: '#c5dcf0',
      desc: '陆海空均衡，需运营发挥实力。0F 步兵连攻防均衡（2/2）配合工业实力每回合额外 +3F；牌库补入早期廉价单位与更多航空兵。',
      style: '全面运营',
      passive: { name: '工业实力', desc: '每回合额外获得3F。' },
      mods: {
        rifle: { atk: 1 }, // 0F 2-2-1 均衡步兵连
        mech: { addTags: ['synergy'] }
      },
      names: {
        rifle: '步兵连', atinf: '巴祖卡小组', aainf: '四联防空步兵班', engineer: '战斗工兵', elite: '游骑兵',
        sniper: '春田狙击组', hmg: '勃朗宁重机枪班', commando: '101空降师',
        ltank: '斯图亚特坦克', recon_armor: '灰狗侦察车', aatank: 'M19双管防空坦克', mtank: '谢尔曼坦克', flame: '喷火谢尔曼', td: 'M18地狱猫坦歼', htank: '潘兴坦克',
        mob: '吉普机动队', mech: '机械化步兵', armored_eng: '推土机工程坦克', halftrack: 'M3半履带装甲车',
        aagun: '40毫米博福斯炮', atgun: '3英寸反坦克炮', flak: '90毫米高射炮', rocket: '管风琴火箭炮', how: 'M7自行榴弹炮',
        interceptor: 'P-38闪电截击机', fighter: 'P-51战斗机', support: 'C-47运输机', hunter_light: 'A-20轻型攻击机', ace_fighter: '王牌野马中队', bomber: 'B-25米切尔轰炸机', hunter: 'P-47攻击机', hunter_heavy: 'P-47D重装强击机',
        navy1: '航母战斗群', navy2: '反潜护航编队', navy3: '电子干扰舰', navy4: '埃塞克斯航母',
        navy5: '破交巡洋舰', navy6: '战时生产令', navy7: '船坞扩建令', navy8: '衣阿华号',
        navyaa: '防空驱逐舰', navyshell: '南达科他炮击舰'
      },
      roster: [
        ['atinf', 3], ['aainf', 2], ['engineer', 3], ['elite', 3], ['sniper', 2], ['hmg', 2], ['commando', 2],
        ['ltank', 4], ['recon_armor', 2], ['aatank', 1], ['mtank', 3], ['flame', 1], ['td', 1], ['htank', 1],
        ['mob', 3], ['mech', 3], ['armored_eng', 1], ['halftrack', 2],
        ['aagun', 1], ['atgun', 1], ['how', 1],
        ['interceptor', 2], ['fighter', 3], ['support', 2], ['hunter_light', 2], ['ace_fighter', 1], ['bomber', 1], ['hunter', 1],
        ['navy2', 1], ['navy4', 1], ['navy6', 1], ['navy8', 1], ['navyaa', 1], ['navyshell', 1]
      ]
    },
    bear: {
      id: 'bear', name: '苏联', code: '棕熊', country: '棕熊军团', hqName: '最高统帅部',
      bloc: 'allies',
      color: '#8f5a4a', accent: '#e8b8a8',
      desc: '陆军强大，空军中下，海军弱。0F 步兵班自带掩护（1/3 掩护）构筑钢铁人墙；牌库大幅补入航空兵与海军支援。',
      style: '钢铁洪流',
      passive: { name: '钢铁洪流', desc: '所有常规装甲单位防御力+1；重型装甲部署费用-2；初始步兵拥有掩护。' },
      mods: {
        htank: { cost: -2 },
        rifle: { def: 1, addTags: ['cover'] }, // 0F 1-3-1 掩护
        elite: { def: 1 }
      },
      names: {
        rifle: '步兵班', atinf: '反坦克枪组', aainf: '高射机枪排', engineer: '工兵连', elite: '近卫步兵',
        sniper: '莫辛纳甘狙击手', hmg: '马克沁重机枪班', commando: '海军步兵突击队',
        ltank: 'T-70坦克', recon_armor: 'BA-64装甲车', aatank: 'ZSU-37防空坦克', mtank: 'T-34坦克', flame: 'OT-34喷火坦克', td: 'SU-100坦歼', htank: 'IS-2重型坦克',
        mob: '摩托化步兵', mech: '机械化步兵', armored_eng: '装甲工程车', halftrack: '近卫装甲运兵车',
        aagun: '37毫米高射炮', atgun: 'ZiS-3反坦克炮', flak: '85毫米高射炮', rocket: '喀秋莎火箭炮', how: 'M-30榴弹炮',
        interceptor: '拉-5截击机', fighter: '雅克-9战斗机', support: '里-2支援机', hunter_light: 'IL-2早期强击机', ace_fighter: '王牌拉-7编队', bomber: '佩-2轰炸机', hunter: 'IL-2攻击机', hunter_heavy: 'IL-2M3重装强击机',
        navy1: '黑海舰队炮击', navy2: '反潜驱逐队', navy3: '电子干扰舰', navy4: '舰载航空团',
        navy5: '破交巡洋舰', navy6: '战时生产令', navy7: '船坞扩建令', navy8: '十月革命号',
        navyaa: '防空驱逐舰', navyshell: '马拉号炮击舰'
      },
      roster: [
        ['atinf', 2], ['aainf', 3], ['engineer', 2], ['elite', 4], ['sniper', 2], ['hmg', 3], ['commando', 2],
        ['ltank', 3], ['recon_armor', 1], ['aatank', 2], ['mtank', 6], ['flame', 1], ['td', 2], ['htank', 4],
        ['mob', 2], ['mech', 3], ['armored_eng', 1], ['halftrack', 1],
        ['atgun', 1], ['rocket', 1], ['how', 1],
        ['interceptor', 2], ['fighter', 3], ['support', 2], ['hunter_light', 2], ['bomber', 1], ['hunter', 1],
        ['navy1', 1], ['navyaa', 1]
      ]
    },
    dragon: {
      id: 'dragon', name: '中国', code: '苍龙', country: '苍龙军团', hqName: '战区总司令部',
      bloc: 'allies',
      color: '#6b8f5a', accent: '#cbe6bc',
      desc: '陆海空弱，但拥有游击韧性与对日特攻。0F 游击步兵（2/1 游击）擅长消耗缠斗；牌库补入航空兵、海军与反装甲火力。',
      style: '游击消耗',
      passive: { name: '游击战', desc: '普通步兵与普通机动步兵获得「游击」；步兵部署费用-1（最低0）；对日本阵营造成的伤害+1。' },
      mods: {
        rifle: { atk: 1, def: -1, tags: ['guerrilla'], cost: 0 }, // 0F 2-1-1 游击
        mob: { tags: ['guerrilla'], cost: -1 },
        atinf: { cost: -1 }, aainf: { cost: -1 }, engineer: { cost: -1 }, elite: { cost: -1, addTags: ['guerrilla', 'at'] },
        mech: { addTags: ['guerrilla'] }
      },
      names: {
        rifle: '游击步兵班', atinf: '战防炮组', aainf: '防空步兵班', engineer: '工兵排', elite: '大刀突击队',
        sniper: '山地狙击手', hmg: '民24式重机枪班', commando: '敌后武工队',
        ltank: '维克斯轻战车', recon_armor: '轻型装甲车', aatank: '防空装甲车', mtank: '谢尔曼援华型', flame: '喷火突击车', td: '战防炮车', htank: '重型战车',
        mob: '自行车游击队', mech: '机械化步兵', armored_eng: '野战工程车', halftrack: '装甲运兵车',
        aagun: '高射炮连', atgun: '战防炮连', flak: '重型高炮阵地', rocket: '迫击炮群', how: '150毫米榴弹炮',
        interceptor: '霍克-III截击机', fighter: '伊-16战斗机', support: '驼峰运输机', hunter_light: '轻型反坦攻击机', ace_fighter: '飞虎王牌中队', bomber: 'B-25援华轰炸机', hunter: '对地攻击机', hunter_heavy: '重型对地强击机',
        navy1: '江防炮舰群', navy2: '反潜炮艇', navy3: '电台干扰令', navy4: '航空志愿队',
        navy5: '破交水雷队', navy6: '战时生产令', navy7: '后方兵工厂', navy8: '宁海号巡洋舰',
        navyaa: '防空炮舰', navyshell: '中山炮击舰'
      },
      roster: [
        ['atinf', 3], ['aainf', 3], ['engineer', 2], ['elite', 4], ['sniper', 3], ['hmg', 3], ['commando', 3],
        ['ltank', 3], ['recon_armor', 1], ['aatank', 1], ['mtank', 3], ['td', 1],
        ['mob', 5], ['mech', 2], ['armored_eng', 1], ['halftrack', 1],
        ['aagun', 1], ['atgun', 2], ['rocket', 1],
        ['interceptor', 2], ['fighter', 4], ['support', 2], ['hunter_light', 2], ['bomber', 1], ['hunter', 1],
        ['navy1', 1], ['navy2', 1], ['navy4', 1], ['navyaa', 1], ['navyshell', 1]
      ]
    },

    /* ================= 意大利（灰狼 · 轴心国） ================= */
    italy: {
      id: 'italy', name: '意大利', code: '灰狼', country: '萨伏伊军团', hqName: '最高统帅部',
      bloc: 'axis', aid: true,
      color: '#6b7d5a', accent: '#d9e6c4',
      desc: '步兵素质较差，轻型装甲优秀、拥有部分中型装甲与优质空军/海军，几乎没有重型装甲。0F 游击步兵（0/4/0）拥有【游击】【突击】，擅长据守与快速抢线；牌库以轻装甲、空军与海军支援为主。',
      style: '轻装山地',
      passive: { name: '轻装山地', desc: '轻型装甲攻击力 +1 且部署费用 -1；装甲侦察车攻击力 +1；中型装甲部署费用 -1；每回合额外获得 1F；初始步兵拥有【游击】【突击】；精锐、突击、重机枪与狙击单位拥有【租借】。' },
      mods: {
        rifle: { atk: -1, def: 2, fuel: -1, addTags: ['guerrilla', 'assault'] }, // 0F 0-4-0 游击 突击
        ltank: { cost: -1, atk: 1 },
        recon_armor: { atk: 1 },
        mtank: { def: -1, cost: -1 },
        elite: { atk: 1, addTags: ['lease'] },
        commando: { addTags: ['lease'] },
        hmg: { addTags: ['lease'] },
        sniper: { addTags: ['lease'] }
      },
      names: {
        rifle: '步兵班', atinf: '布雷达反坦克组', aainf: '布雷达防空机枪组', engineer: '战斗工兵', elite: '阿尔卑斯山地兵',
        sniper: '卡尔卡诺狙击手', hmg: '布雷达重机枪班', commando: '贝尔萨列里突击队',
        ltank: 'L6/40轻坦克', recon_armor: 'AB41装甲车', aatank: '20毫米防空坦克', mtank: 'M13/40坦克', flame: '喷火装甲车', td: '47/32自行炮', htank: '重型坦克',
        mob: '摩托化步兵', mech: '机械化步兵', armored_eng: '装甲工兵', halftrack: '菲亚特626运兵车',
        aagun: '布雷达高射炮', atgun: '47/32反坦克炮', flak: '90毫米高炮', rocket: '火箭炮连', how: '100毫米榴弹炮',
        interceptor: 'G.50截击机', fighter: 'CR.42战斗机', support: 'SM.79支援机', hunter_light: 'Re.2001反坦机', ace_fighter: '王牌MC.202', bomber: 'SM.79轰炸机', hunter: 'Ba.65攻击机', hunter_heavy: '重型强击机',
        navy1: '战列舰炮击编队', navy2: '反潜驱逐队', navy3: '电讯干扰舰', navy4: '天鹰座航母',
        navy5: '破交巡洋舰', navy6: '战时生产令', navy7: '船坞扩建令', navy8: '维内托号',
        navyaa: '防空巡洋舰', navyshell: '凯撒号炮击舰', lend_inf: '德意志志愿兵'
      },
      roster: [
        ['atinf', 2], ['aainf', 2], ['engineer', 2], ['elite', 3], ['sniper', 2], ['hmg', 2], ['commando', 2], ['lend_inf', 2],
        ['ltank', 6], ['recon_armor', 4], ['aatank', 2], ['mtank', 4], ['flame', 1], ['td', 2],
        ['mob', 2], ['mech', 3], ['armored_eng', 1], ['halftrack', 1],
        ['aagun', 1], ['atgun', 1], ['how', 1],
        ['interceptor', 2], ['fighter', 3], ['support', 1], ['hunter_light', 2], ['bomber', 1], ['hunter', 1],
        ['navy1', 1], ['navy2', 1], ['navy4', 1], ['navyaa', 1]
      ]
    },

    /* ================= 法国（高卢 · 同盟国） ================= */
    france: {
      id: 'france', name: '法国', code: '高卢', country: '高卢军团', hqName: '陆军总司令部',
      bloc: 'allies', aid: true,
      color: '#4f6d92', accent: '#cfdcf0',
      desc: '优质前期步兵、较差轻型装甲、部分优质中型与重型装甲；前中期防守薄弱，需要依靠工事与步兵拖延。0F 步兵班（1/3/0）自带【掩护】。',
      style: '固守拖延',
      passive: { name: '马奇诺体系', desc: '步兵部署费用 -1（最低 0）；重型装甲部署费用 -2；初始步兵拥有【掩护】；精锐、突击、重机枪与狙击单位拥有【租借】。' },
      mods: {
        rifle: { def: 1, fuel: -1, addTags: ['cover'] }, // 0F 1-3-0 掩护
        atinf: { cost: -1 }, aainf: { cost: -1 }, engineer: { cost: -1 },
        elite: { cost: -1, addTags: ['lease'] },
        sniper: { cost: -1, addTags: ['lease'] }, hmg: { cost: -1, addTags: ['lease'] },
        commando: { cost: -1, addTags: ['lease'] },
        htank: { cost: -2 },
        mtank: { def: 1 }
      },
      names: {
        rifle: '步兵班', atinf: '25毫米反坦克组', aainf: '霍奇基斯防空组', engineer: '工兵', elite: '阿尔卑斯猎兵',
        sniper: '拉贝尔狙击手', hmg: '查特罗重机枪班', commando: '外籍军团',
        ltank: 'R35轻坦克', recon_armor: '潘哈德装甲车', aatank: '自行防空炮', mtank: 'S35坦克', flame: '喷火坦克', td: '洛林坦歼', htank: 'B1 bis坦克',
        mob: '摩托化龙骑兵', mech: '机械化步兵', armored_eng: '装甲工兵', halftrack: '洛林运兵车',
        aagun: '25毫米高射炮', atgun: '47毫米反坦克炮', flak: '90毫米高炮', rocket: '火箭炮连', how: '155毫米榴弹炮',
        interceptor: 'MS.406截击机', fighter: '德瓦蒂纳D.520', support: '布雷盖支援机', hunter_light: '布雷盖反坦机', ace_fighter: '王牌D.520', bomber: '阿米奥轰炸机', hunter: '对地攻击机', hunter_heavy: '重型强击机',
        navy1: '黎塞留炮击编队', navy2: '反潜护航编队', navy3: '电讯干扰舰', navy4: '贝亚恩航母',
        navy5: '破交巡洋舰', navy6: '战时生产令', navy7: '船坞扩建令', navy8: '敦刻尔克号',
        navyaa: '防空巡洋舰', navyshell: '布列塔尼炮击舰', lend_inf: '英联邦志愿兵'
      },
      roster: [
        ['atinf', 2], ['aainf', 2], ['engineer', 2], ['elite', 4], ['sniper', 2], ['hmg', 2], ['commando', 2], ['lend_inf', 2],
        ['ltank', 2], ['recon_armor', 1], ['aatank', 1], ['mtank', 4], ['flame', 1], ['td', 2], ['htank', 3],
        ['mob', 1], ['mech', 4], ['armored_eng', 1], ['halftrack', 2],
        ['aagun', 1], ['atgun', 2], ['flak', 1], ['how', 1],
        ['interceptor', 2], ['fighter', 3], ['support', 2], ['hunter_light', 1], ['ace_fighter', 1], ['bomber', 1],
        ['navy1', 1], ['navy4', 1], ['navyaa', 1], ['navyshell', 2]
      ]
    },

    /* ================= 罗马尼亚（黑鹫 · 轴心国） ================= */
    romania: {
      id: 'romania', name: '罗马尼亚', code: '黑鹫', country: '黑鹫军团', hqName: '王室大本营',
      bloc: 'axis', aid: true,
      color: '#8a6a3e', accent: '#ead4a8',
      desc: '优质步兵、劣质装甲、中等空军、几乎无海军。0F 步兵班（2/2/0）配合【步兵人海】每回合额外补充填线兵，靠数量与山地防线消耗对手。',
      style: '步兵人海',
      passive: { name: '步兵人海', desc: '步兵部署费用 -1（最低 0）；每回合开始额外获得 2 张 0F 填线步兵；初始步兵 2/2/0；精锐、突击、重机枪与狙击单位拥有【租借】。' },
      mods: {
        rifle: { atk: 1, fuel: -1 }, // 0F 2-2-0
        atinf: { cost: -1 }, aainf: { cost: -1 }, engineer: { cost: -1 },
        elite: { cost: -1, atk: 1, addTags: ['lease'] },
        sniper: { cost: -1, addTags: ['lease'] }, hmg: { cost: -1, addTags: ['lease'] },
        commando: { cost: -1, addTags: ['lease'] },
        mtank: { def: -1 }
      },
      names: {
        rifle: '步兵班', atinf: '博福斯反坦克组', aainf: '防空机枪组', engineer: '工兵', elite: '山地猎兵',
        sniper: '曼利彻狙击手', hmg: 'ZB-53重机枪班', commando: '边防突击队',
        ltank: 'R-1轻坦克', recon_armor: '装甲侦察车', aatank: '防空坦克', mtank: 'R-2坦克', flame: '喷火坦克', td: 'Mareșal坦歼', htank: '重型坦克',
        mob: '摩托化步兵', mech: '机械化步兵', armored_eng: '装甲工兵车', halftrack: '半履带运兵车',
        aagun: '高射炮', atgun: '75毫米反坦克炮', flak: '重型高炮', rocket: '火箭炮连', how: '100毫米榴弹炮',
        interceptor: 'IAR-80截击机', fighter: 'IAR-81战斗机', support: 'IAR-37支援机', hunter_light: 'IAR-81C反坦机', ace_fighter: '王牌IAR-81', bomber: 'PZL.37轰炸机', hunter: 'Hs 129攻击机', hunter_heavy: '重型强击机',
        navy1: '炮舰编队', navy2: '反潜炮舰', navy3: '电讯干扰舰', navy4: '航空支援队',
        navy5: '破交水雷队', navy6: '战时生产令', navy7: '船坞扩建令', navy8: '马拉塞斯蒂号',
        navyaa: '防空炮舰', navyshell: '炮击炮舰', lend_inf: '德意志援助步兵'
      },
      roster: [
        ['atinf', 4], ['aainf', 2], ['engineer', 3], ['elite', 6], ['sniper', 4], ['hmg', 4], ['commando', 3], ['lend_inf', 2],
        ['ltank', 2], ['recon_armor', 1], ['aatank', 1], ['mtank', 2], ['td', 1],
        ['mob', 3], ['mech', 2], ['armored_eng', 1], ['halftrack', 1],
        ['aagun', 1], ['atgun', 2], ['how', 1],
        ['interceptor', 2], ['fighter', 3], ['support', 2], ['hunter_light', 2], ['bomber', 1], ['hunter', 1],
        ['navy2', 1], ['navy3', 1], ['navyaa', 1]
      ]
    },

    /* ================= 芬兰（雪狐 · 轴心国） ================= */
    finland: {
      id: 'finland', name: '芬兰', code: '雪狐', country: '雪狐军团', hqName: '曼纳海姆司令部',
      bloc: 'axis', aid: true,
      color: '#5c7f8f', accent: '#d4e8f2',
      desc: '优质步兵、劣质装甲与空军、几乎无海军。0F 滑雪步兵（3/1/1）拥有【收缴】，靠雪林伏击与缴获敌军装备滚雪球。',
      style: '雪林猎杀',
      passive: { name: '极寒猎手', desc: '拥有【收缴】的单位攻击力 +1；每回合额外获得 1F；初始步兵 3/1/1 拥有【收缴】；精锐、突击、重机枪与狙击单位拥有【租借】。' },
      mods: {
        rifle: { atk: 2, def: -1, addTags: ['collection'] }, // 0F 3-1-1 收缴
        elite: { addTags: ['lease'] },
        commando: { addTags: ['collection', 'lease'] },
        engineer: { addTags: ['collection'] },
        sniper: { addTags: ['collection', 'lease'] },
        hmg: { addTags: ['lease'] },
        ltank: { cost: 1 },
        mtank: { def: -1 }
      },
      names: {
        rifle: '滑雪步兵班', atinf: '反坦克枪组', aainf: '防空机枪组', engineer: '工兵', elite: '猎兵连',
        sniper: '西蒙·海耶狙击组', hmg: '马克沁重机枪班', commando: '远程侦察队',
        ltank: '维克斯轻坦克', recon_armor: '装甲侦察车', aatank: '防空坦克', mtank: 'T-26坦克', flame: '喷火坦克', td: 'BT-42突击炮', htank: '重型坦克',
        mob: '滑雪机动队', mech: '机械化步兵', armored_eng: '装甲工兵', halftrack: '半履带车',
        aagun: '博福斯高射炮', atgun: '75毫米反坦克炮', flak: '重型高炮', rocket: '火箭炮连', how: '105毫米榴弹炮',
        interceptor: '福克D.XXI截击机', fighter: '水牛战斗机', support: '福克支援机', hunter_light: '反坦攻击机', ace_fighter: '王牌水牛', bomber: '布伦海姆轰炸机', hunter: '对地攻击机', hunter_heavy: '重型强击机',
        navy1: '海岸炮击队', navy2: '反潜炮舰', navy3: '电讯干扰舰', navy4: '航空支援队',
        navy5: '破交水雷队', navy6: '战时生产令', navy7: '船坞扩建令', navy8: '维纳莫伊宁号',
        navyaa: '防空炮舰', navyshell: '炮击炮舰', lend_inf: '德意志援助猎兵'
      },
      roster: [
        ['atinf', 5], ['aainf', 3], ['engineer', 4], ['elite', 7], ['sniper', 6], ['hmg', 4], ['commando', 5], ['lend_inf', 2],
        ['ltank', 1], ['recon_armor', 1], ['aatank', 1], ['td', 1],
        ['mob', 4], ['mech', 1], ['armored_eng', 1], ['halftrack', 1],
        ['aagun', 1], ['atgun', 2], ['how', 1],
        ['interceptor', 2], ['fighter', 3], ['support', 1], ['hunter_light', 1],
        ['navy2', 1], ['navyaa', 1]
      ]
    }
  };

  const FACTION_ORDER = ['eagle', 'italy', 'sakura', 'romania', 'finland', 'dragon', 'white_eagle', 'bear', 'lion', 'france'];

  /* 未在阵营 names 中单独命名的卡牌使用通用名 */
  const GENERIC_NAMES = {
    navystrike: '海军歼灭指令',
    lend_inf: '租借志愿兵'
  };

  /* ---------------- 卡牌构建 ---------------- */
  function applyMod(def, mod) {
    // 始终返回副本：避免阵营数值修正（如棕熊装甲防御 +1）改写共享的兵种模板
    if (!mod) return Object.assign({}, def);
    const out = Object.assign({}, def);
    if (mod.atk) out.atk = Math.max(0, out.atk + mod.atk);
    if (mod.def) out.def = Math.max(1, out.def + mod.def);
    if (mod.fuel) out.fuel = Math.max(0, out.fuel + mod.fuel);
    if (typeof mod.cost === 'number') out.cost = Math.max(0, out.cost + mod.cost);
    if (mod.tags) out.tags = mod.tags.slice();
    if (mod.addTags) {
      out.tags = (out.tags || []).slice();
      mod.addTags.forEach(t => { if (out.tags.indexOf(t) < 0) out.tags.push(t); });
    }
    return out;
  }

  /** 依据阵营修饰生成一张卡牌定义 */
  function buildCard(factionId, typeId) {
    const f = FACTIONS[factionId];
    const base = UNIT_TYPES[typeId];
    if (!base) throw new Error('未知兵种: ' + typeId);
    // 研发专属单位保留精确面板，不叠加常规阵营 mods
    const def = base.isResearch ? Object.assign({}, base, { tags: (base.tags || []).slice() }) : applyMod(base, f.mods && f.mods[typeId]);
    const name = base.name || (f.names && f.names[typeId]) || GENERIC_NAMES[typeId] || typeId;
    const tags = (def.tags || []).slice();
    const role = def.role || (def.cat === 'air' ? (def.fighter ? 'fighter' : 'bomber') : null);
    let selfDef = def.selfDef || 0;
    if (!base.isResearch) {
      if (factionId === 'dragon' && (typeId === 'rifle' || typeId === 'mob') && tags.indexOf('guerrilla') < 0) {
        tags.push('guerrilla');
      }
      if (factionId === 'bear' && def.cat === 'armor') def.def += 1;
    }
    // 护航：所有战斗机固有词条
    if (role === 'fighter' && tags.indexOf('escort') < 0) tags.push('escort');
    // 自卫：反坦克功能机与近距支援机固有词条；近距支援机一律为【自卫1】
    if (role === 'support' && !selfDef) selfDef = 1;
    if ((role === 'support' || role === 'tankhunt') && tags.indexOf('selfdef') < 0) tags.push('selfdef');
    // 伏击：狙击小组必定拥有；突击步兵/精锐步兵的伏击由 buildDeck 按牌序赋予约半数卡牌
    if (AMBUSH_CERTAIN_TYPES.indexOf(typeId) >= 0 && tags.indexOf('ambush') < 0) tags.push('ambush');
    // 奋战：仅轻型/中型坦克（白名单）固有词条，防空坦克、坦克歼击车、重型坦克不拥有
    if (STRIVE_TYPES.indexOf(typeId) >= 0 && tags.indexOf('strive') < 0) tags.push('strive');
    // 伪装迷彩：所有重型坦克与研发装甲单位必定携带
    if (def.cat === 'armor' && (def.armorClass === 'heavy' || def.isResearch) && tags.indexOf('camo') < 0) tags.push('camo');
    return {
      typeId,
      faction: factionId,
      name,
      cat: def.cat,
      catName: (CATS[def.cat] || {}).name || '',
      art: def.art || def.cat,
      cost: def.cost,
      pCost: def.pCost || 0,
      isResearch: !!def.isResearch,
      fighter: !!def.fighter,
      role,
      selfDef,
      heavyArmor: def.heavyArmor || 0,
      armorClass: def.armorClass || null,
      attackRule: def.attackRule || null,
      atk: def.atk,
      def: def.def,
      maxDef: def.def,
      fuel: def.fuel,
      tags,
      place: def.place || 'reserve',
      mech: !!def.mech,
      immobile: !!def.immobile,
      noattack: !!def.noattack,
      navy: def.navy || null,
      effect: def.effect || null,
      onDeploy: def.onDeploy || null,
      desc: (def.navy === 'support' && NAVY_EFFECTS[def.effect]) ? NAVY_EFFECTS[def.effect].desc : '',
      trait: def.cat === 'navy' ? (def.navy === 'support' ? '战场支援型' : def.navy === 'shell' ? '炮击型' : '防空型') : ''
    };
  }

  /** 获取某阵营全部研发项目定义 */
  function getResearchProjects(factionId) {
    const list = RESEARCH[factionId] || [];
    return list.map(typeId => buildCard(factionId, typeId));
  }

  /** 生成阵营 60 张牌堆（返回定义数组，实例化交给引擎） */
  const DECK_SIZE = 60;
  function buildDeck(factionId) {
    const f = FACTIONS[factionId];
    const entries = f.roster.map(e => ({ type: e[0], count: e[1], exact: 0 }));
    const total = entries.reduce((s, e) => s + e.count, 0);
    if (total !== DECK_SIZE) {
      const scale = DECK_SIZE / total;
      entries.forEach(e => {
        e.exact = e.count * scale;
        e.count = Math.floor(e.exact);
      });
      let sum = entries.reduce((s, e) => s + e.count, 0);
      const order = entries.map((e, i) => ({ i, r: e.exact - e.count })).sort((a, b) => b.r - a.r);
      let k = 0;
      while (sum < DECK_SIZE) {
        entries[order[k % order.length].i].count++;
        sum++; k++;
      }
    }
    const deck = [];
    entries.forEach(e => {
      const ambushCount = AMBUSH_POSSIBLE_TYPES.indexOf(e.type) >= 0 ? Math.max(1, Math.floor(e.count / 2)) : 0;
      for (let i = 0; i < e.count; i++) {
        const card = buildCard(factionId, e.type);
        // 约半数突击步兵/精锐步兵卡牌获得伏击（按牌序赋予，构筑结果稳定可复现）
        if (i < ambushCount && card.tags.indexOf('ambush') < 0) {
          card.tags.push('ambush');
        }
        deck.push(card);
      }
    });
    return deck;
  }

  root.CardData = {
    KEYWORDS: KEYWORDS,
    KEYWORD_GROUPS: KEYWORD_GROUPS,
    ENGINEER_FORTIFY: ENGINEER_FORTIFY,
    BLOCS: BLOCS,
    AID_FACTIONS: ['italy', 'france', 'romania', 'finland'],
    CATS: CATS,
    UNIT_TYPES: UNIT_TYPES,
    RESEARCH: RESEARCH,
    NAVY_EFFECTS: NAVY_EFFECTS,
    TACTICS: TACTICS,
    GENERALS: GENERALS,
    TRAPS: TRAPS,
    FACTIONS: FACTIONS,
    FACTION_ORDER: FACTION_ORDER,
    DECK_SIZE: DECK_SIZE,
    STRIVE_TYPES: STRIVE_TYPES,
    AMBUSH_CERTAIN_TYPES: AMBUSH_CERTAIN_TYPES,
    AMBUSH_POSSIBLE_TYPES: AMBUSH_POSSIBLE_TYPES,
    buildCard: buildCard,
    getResearchProjects: getResearchProjects,
    buildDeck: buildDeck,
    blocOf(factionId) {
      const f = FACTIONS[factionId];
      return f && f.bloc ? f.bloc : null;
    },
    aidCandidates(factionId) {
      const f = FACTIONS[factionId];
      if (!f || !f.bloc) return [];
      return BLOCS[f.bloc].factions.filter(id => id !== factionId);
    },
    hasAidMechanic(factionId) {
      const f = FACTIONS[factionId];
      return !!(f && f.aid);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
