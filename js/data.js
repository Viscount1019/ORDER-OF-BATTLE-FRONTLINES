/* =============================================================
 *  《战斗序列：战线 ORDER OF BATTLE: FRONTLINES》卡牌数据层
 *  80 张牌库 / 六大阵营专属兵种、战术卡与研发体系 / 0F 步兵平衡体系 / 伏击词条
 * ============================================================= */
(function (root) {
  'use strict';

  /* ---------------- 词条 ---------------- */
  const KEYWORDS = {
    maneuver: { n: '机动', d: '部署当回合即可行动；可先移动再攻击。' },
    cover: { n: '掩护', d: '保护两侧相邻友军。敌人必须先消灭本单位，才能攻击被掩护的单位。' },
    smoke: { n: '烟幕', d: '防御力低于一半时，无法被敌方陆军单位攻击且无法移动；若具有掩护词条，掩护失效。' },
    synergy: { n: '协同', d: '部署时，在相邻空格放置一个攻击力与防御力减半的普通步兵。' },
    at: { n: '反坦', d: '可攻击装甲与机械化步兵；处于总部线时，敌方装甲或机械化步兵行动时先对其造成等同于攻击力的伤害（每单位每回合最多拦截 1 次；装弹期间不拦截，炮兵/装甲拦截后进入装弹）；被其攻击时先手造成伤害，若击杀则攻击无效。' },
    repair: { n: '维修', d: '部署时，完全修复一个己方装甲或机械化步兵单位。' },
    antiair: { n: '防空', d: '可攻击敌方空军；敌方空军行动时（无视距离），先对其造成等同于攻击力的伤害（每单位每回合最多拦截 1 次；装弹期间不拦截，炮兵/装甲拦截后进入装弹），若造成击杀，该行动无效。' },
    strafe: { n: '扫射', d: '花费油费，每回合一次：压制敌方前线所有步兵、机动步兵。' },
    airsup: { n: '空优', d: '花费油费，每回合一次：选择一个敌方单位，使其攻击力归零，直到友方回合结束。' },
    tankhunt: { n: '坦猎', d: '花费油费，每回合一次：立即消灭一个敌方装甲单位。' },
    supply: { n: '补给', d: '花费油费：完全修复一个己方陆军单位，并重置其行动状态。' },
    aoe: { n: '群伤', d: '花费油费，每回合一次：对一条战线上的所有单位造成等同于攻击力的伤害。' },
    guerrilla: { n: '游击', d: '可攻击装甲与机械化步兵；自身被攻击时，50%几率不受到伤害。' },
    suppress: { n: '压制', d: '被压制的单位在其回合内无法移动或攻击。' },
    blockair: { n: '制空', d: '在场时，敌方空军无法行动（但仍可被空军攻击）；若被敌方空军攻击，消灭该空军。' },
    shelling: { n: '炮击', d: '持续在场，每个敌方回合开始时对敌方所有单位造成1点伤害；只能由敌方炮击型海军或空军消灭。' },
    immobile: { n: '固定', d: '无法移动，只能部署在战场外（总部线、海军线）。' },
    stealth: { n: '隐蔽', d: '无法被压制；在己方预备线时可直接攻击正前方战场的步兵单位，且不受到反击伤害。' },
    antipersonnel: { n: '反人员', d: '攻击后选择一个敌方步兵或机动步兵单位，将其压制（隐蔽单位免疫压制）。' },
    ambush: { n: '伏击', d: '敌方单位攻击时，先对其造成等同于自身攻击力的伤害；若击杀敌方，则敌方此次攻击无效。狙击小组必定拥有，突击步兵与精锐步兵约半数卡牌拥有。' },
    heavy_armor: { n: '重甲', d: '减免等同于重甲数值的反坦/防空伤害。' },
    sluggish: { n: '迟滞', d: '拥有重甲的装甲单位被反坦单位主动攻击且未受到伤害时触发，下个回合无法移动。' },
    strive: { n: '奋战', d: '若攻击击杀敌方单位，可再次移动并攻击（每回合限一次）。仅轻型与中型坦克拥有。' }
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
    atinf: { cat: 'infantry', cost: 2, atk: 2, def: 2, fuel: 1, tags: ['at'], place: 'flex', onDeploy: 'at_inf', art: 'atinf' },
    aainf: { cat: 'infantry', cost: 2, atk: 2, def: 2, fuel: 1, tags: ['antiair'], place: 'flex', art: 'aainf' },
    engineer: { cat: 'infantry', cost: 2, atk: 1, def: 2, fuel: 1, tags: [], place: 'flex', onDeploy: 'engineer', art: 'engineer' },
    elite: { cat: 'infantry', cost: 2, atk: 3, def: 2, fuel: 2, tags: ['antipersonnel'], place: 'flex', art: 'elite' },
    sniper: { cat: 'infantry', cost: 2, atk: 3, def: 1, fuel: 1, tags: ['stealth'], place: 'flex', art: 'sniper' },
    hmg: { cat: 'infantry', cost: 3, atk: 2, def: 4, fuel: 1, tags: ['cover', 'antipersonnel'], place: 'flex', art: 'hmg' },
    commando: { cat: 'infantry', cost: 3, atk: 3, def: 2, fuel: 1, tags: ['maneuver', 'stealth'], place: 'flex', art: 'commando' },

    /* 装甲（装弹：攻击后下一回合无法攻击；中坦重甲1、重坦重甲2） */
    ltank: { cat: 'armor', cost: 2, atk: 3, def: 3, fuel: 1, tags: ['maneuver', 'strive'], art: 'ltank' },
    recon_armor: { cat: 'armor', cost: 3, atk: 3, def: 4, fuel: 1, tags: ['maneuver', 'cover', 'strive'], art: 'recon_armor' },
    aatank: { cat: 'armor', cost: 4, atk: 3, def: 4, fuel: 2, tags: ['maneuver', 'antiair'], heavyArmor: 1, art: 'aatank' },
    mtank: { cat: 'armor', cost: 4, atk: 5, def: 5, fuel: 2, tags: ['maneuver', 'strive'], heavyArmor: 1, art: 'mtank' },
    flame: { cat: 'armor', cost: 4, atk: 4, def: 5, fuel: 2, tags: ['maneuver', 'smoke', 'antipersonnel', 'strive'], heavyArmor: 1, art: 'flame' },
    td: { cat: 'armor', cost: 5, atk: 6, def: 4, fuel: 2, tags: ['at'], heavyArmor: 1, art: 'td' },
    htank: { cat: 'armor', cost: 8, atk: 9, def: 9, fuel: 4, tags: ['cover'], heavyArmor: 2, art: 'htank' },

    /* 机动步兵 */
    mob: { cat: 'mobinf', cost: 2, atk: 2, def: 1, fuel: 1, tags: ['maneuver'], art: 'moto' },
    mech: { cat: 'mobinf', cost: 4, atk: 4, def: 4, fuel: 2, tags: ['maneuver', 'cover', 'at'], mech: true, art: 'mech' },
    armored_eng: { cat: 'mobinf', cost: 4, atk: 3, def: 4, fuel: 2, tags: ['maneuver', 'repair', 'at'], mech: true, art: 'armored_eng' },
    halftrack: { cat: 'mobinf', cost: 5, atk: 4, def: 5, fuel: 2, tags: ['maneuver', 'synergy', 'cover'], mech: true, art: 'halftrack' },

    /* 炮兵（固定在总部线，不可移动；攻击后装弹；费用与油费上调，各有专属主动目标限制） */
    aagun: { cat: 'artillery', cost: 4, atk: 3, def: 3, fuel: 2, tags: ['immobile', 'antiair'], immobile: true, place: 'hq', attackRule: 'aa_ground', art: 'aagun' },
    atgun: { cat: 'artillery', cost: 5, atk: 4, def: 3, fuel: 3, tags: ['immobile', 'at'], immobile: true, place: 'hq', onDeploy: 'at_gun', attackRule: 'at_ground', art: 'atgun' },
    flak: { cat: 'artillery', cost: 7, atk: 5, def: 4, fuel: 3, tags: ['immobile', 'antiair', 'at'], immobile: true, place: 'hq', attackRule: 'heavy_only', art: 'flak' },
    rocket: { cat: 'artillery', cost: 7, atk: 3, def: 3, fuel: 5, tags: ['immobile', 'aoe'], immobile: true, noattack: true, place: 'hq', art: 'rocket' },
    how: { cat: 'artillery', cost: 9, atk: 4, def: 4, fuel: 7, tags: ['immobile', 'aoe'], immobile: true, noattack: true, place: 'hq', art: 'how' },

    /* 空军（总部线；反坦克功能机放开限制提供轻/中/重多模板，部分拥有重甲1~2） */
    interceptor: { cat: 'air', cost: 3, atk: 3, def: 4, fuel: 1, tags: ['antiair'], place: 'air', fighter: true, art: 'interceptor' },
    fighter: { cat: 'air', cost: 4, atk: 4, def: 3, fuel: 2, tags: ['antiair', 'strafe'], place: 'air', fighter: true, art: 'fighter' },
    support: { cat: 'air', cost: 4, atk: 2, def: 3, fuel: 2, tags: ['supply', 'airsup'], heavyArmor: 1, place: 'air', art: 'support' },
    hunter_light: { cat: 'air', cost: 4, atk: 4, def: 3, fuel: 2, tags: ['at'], heavyArmor: 1, place: 'air', art: 'hunter' },
    ace_fighter: { cat: 'air', cost: 6, atk: 5, def: 5, fuel: 3, tags: ['maneuver', 'antiair', 'strafe'], place: 'air', fighter: true, art: 'ace_fighter' },
    bomber: { cat: 'air', cost: 6, atk: 6, def: 4, fuel: 4, tags: ['at'], heavyArmor: 1, place: 'air', art: 'bomber' },
    hunter: { cat: 'air', cost: 6, atk: 6, def: 5, fuel: 3, tags: ['tankhunt', 'at'], heavyArmor: 1, place: 'air', art: 'hunter' },
    hunter_heavy: { cat: 'air', cost: 9, atk: 9, def: 7, fuel: 4, tags: ['tankhunt', 'at'], heavyArmor: 2, place: 'air', art: 'hunter' },

    /* 海军 · 战场支援型（一次性，发动后弃置并结束回合） */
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

    /* 海军 · 炮击型（4F，持续在场，每个敌方回合开始时对敌方所有单位造成1点伤害；只能由敌方炮击型海军或空军消灭） */
    navyshell: { cat: 'navy', cost: 4, atk: 1, def: 4, fuel: 0, tags: ['immobile', 'shelling'], immobile: true, place: 'navy', navy: 'shell', art: 'battleship' },

    /* 海军 · 歼灭指令（每 2 个己方回合配发，用于清除突入预备线的敌军；不结束回合） */
    navystrike: { cat: 'navy', cost: 2, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'annihilate', art: 'strike' },

    /* ================= 阵营研发专属单位（重置版：深度契合各国特色与最新词条体系） ================= */
    /* 德国（黑鹰）研发：机械化协同 -> 豹式G -> 虎王（重甲3） */
    eagle_rd1: { cat: 'mobinf', cost: 4, atk: 4, def: 4, fuel: 2, tags: ['maneuver', 'cover', 'smoke', 'synergy', 'at', 'repair'], mech: true, isResearch: true, pCost: 4, name: '精锐装甲掷弹兵', art: 'halftrack' },
    eagle_rd2: { cat: 'armor', cost: 8, atk: 8, def: 8, fuel: 3, tags: ['maneuver', 'cover', 'smoke', 'strive'], heavyArmor: 2, isResearch: true, pCost: 8, name: '豹式坦克G型', art: 'mtank' },
    eagle_rd3: { cat: 'armor', cost: 12, atk: 12, def: 12, fuel: 3, tags: ['cover', 'smoke', 'at'], heavyArmor: 3, isResearch: true, pCost: 12, name: '虎王重型坦克', art: 'htank' },

    /* 英国（雄狮）研发：王牌喷火（空优重甲） -> 皇家海军光辉号 -> 流星喷气式（机动重甲2） */
    lion_rd1: { cat: 'air', cost: 4, atk: 4, def: 7, fuel: 2, tags: ['antiair', 'strafe', 'airsup'], heavyArmor: 1, place: 'air', fighter: true, isResearch: true, pCost: 4, name: '喷火Mk.XIV王牌机', art: 'fighter' },
    lion_rd2: { cat: 'navy', cost: 8, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'illustrious', isResearch: true, pCost: 8, name: '皇家海军光辉号', art: 'carrier' },
    lion_rd3: { cat: 'air', cost: 12, atk: 11, def: 11, fuel: 3, tags: ['maneuver', 'antiair', 'strafe'], heavyArmor: 2, place: 'air', fighter: true, isResearch: true, pCost: 12, name: '流星喷气式战机', art: 'jet' },

    /* 日本（樱花）研发：近卫突击联队（隐蔽反人员机动强袭） -> 大和号炮击制空战列舰 -> 樱花特攻中队 */
    sakura_rd1: { cat: 'infantry', cost: 4, atk: 5, def: 3, fuel: 1, tags: ['maneuver', 'stealth', 'antipersonnel', 'synergy'], place: 'flex', isResearch: true, pCost: 4, name: '近卫突击联队', art: 'commando' },
    sakura_rd2: { cat: 'navy', cost: 8, atk: 3, def: 8, fuel: 0, tags: ['immobile', 'shelling', 'blockair'], immobile: true, place: 'navy', navy: 'shell', isResearch: true, pCost: 8, name: '大和号战列舰', art: 'battleship' },
    sakura_rd3: { cat: 'air', cost: 10, atk: 12, def: 2, fuel: 1, tags: ['maneuver', 'antiair', 'strafe', 'at'], place: 'air', fighter: true, isResearch: true, pCost: 12, name: '樱花特攻中队', art: 'jet' },

    /* 美国（白鹰）研发：P-51D野马（机动空优） -> M26超级潘兴（重甲2） -> B-29超级空中堡垒（空军群伤重甲2） */
    white_eagle_rd1: { cat: 'air', cost: 4, atk: 5, def: 5, fuel: 2, tags: ['maneuver', 'antiair', 'strafe', 'airsup'], place: 'air', fighter: true, isResearch: true, pCost: 4, name: 'P-51D野马中队', art: 'ace_fighter' },
    white_eagle_rd2: { cat: 'armor', cost: 8, atk: 8, def: 8, fuel: 3, tags: ['maneuver', 'cover', 'at'], heavyArmor: 2, isResearch: true, pCost: 8, name: 'M26超级潘兴', art: 'htank' },
    white_eagle_rd3: { cat: 'air', cost: 11, atk: 10, def: 9, fuel: 3, tags: ['aoe', 'at', 'antipersonnel'], heavyArmor: 2, place: 'air', isResearch: true, pCost: 12, name: 'B-29超级空中堡垒', art: 'bomber' },

    /* 苏联（棕熊）研发：近卫突击工兵团 -> T-34/85近卫坦克连（重甲2） -> IS-3斯大林重坦（重甲3） */
    bear_rd1: { cat: 'mobinf', cost: 4, atk: 4, def: 6, fuel: 2, tags: ['cover', 'synergy', 'at', 'repair', 'antipersonnel'], mech: true, isResearch: true, pCost: 4, name: '近卫突击工兵团', art: 'armored_eng' },
    bear_rd2: { cat: 'armor', cost: 7, atk: 7, def: 8, fuel: 2, tags: ['maneuver', 'cover', 'antipersonnel', 'strive'], heavyArmor: 2, isResearch: true, pCost: 8, name: 'T-34/85近卫坦克连', art: 'mtank' },
    bear_rd3: { cat: 'armor', cost: 12, atk: 11, def: 13, fuel: 3, tags: ['cover', 'smoke', 'antipersonnel'], heavyArmor: 3, isResearch: true, pCost: 12, name: 'IS-3斯大林重坦', art: 'htank' },

    /* 中国（苍龙）研发：太行敌后游击纵队（隐蔽游击协同） -> 飞虎队P-40战鹰（空优重甲1） -> 百团大战总攻令 */
    dragon_rd1: { cat: 'mobinf', cost: 3, atk: 3, def: 4, fuel: 1, tags: ['maneuver', 'guerrilla', 'stealth', 'synergy', 'at'], mech: false, isResearch: true, pCost: 4, name: '太行敌后游击纵队', art: 'moto' },
    dragon_rd2: { cat: 'air', cost: 6, atk: 6, def: 6, fuel: 2, tags: ['maneuver', 'antiair', 'strafe', 'airsup', 'at'], heavyArmor: 1, place: 'air', fighter: true, isResearch: true, pCost: 8, name: '飞虎队P-40战鹰', art: 'ace_fighter' },
    dragon_rd3: { cat: 'navy', cost: 8, atk: 0, def: 3, fuel: 0, tags: [], place: 'navy', navy: 'support', effect: 'hundred_regiments', isResearch: true, pCost: 12, name: '百团大战总攻令', art: 'strike' }
  };

  /* ---------------- 阵营研发树 ---------------- */
  const RESEARCH = {
    eagle: ['eagle_rd1', 'eagle_rd2', 'eagle_rd3'],
    lion: ['lion_rd1', 'lion_rd2', 'lion_rd3'],
    sakura: ['sakura_rd1', 'sakura_rd2', 'sakura_rd3'],
    white_eagle: ['white_eagle_rd1', 'white_eagle_rd2', 'white_eagle_rd3'],
    bear: ['bear_rd1', 'bear_rd2', 'bear_rd3'],
    dragon: ['dragon_rd1', 'dragon_rd2', 'dragon_rd3']
  };

  /* ---------------- 海军支援效果 ---------------- */
  const NAVY_EFFECTS = {
    sweep: { name: '饱和炮击', desc: '消灭敌方前线或预备线的所有单位。', cost: 7 },
    kill_aa: { name: '反潜打击', desc: '消灭敌方防空型海军。', cost: 3 },
    jam: { name: '电子干扰', desc: '下一个敌方回合无法部署单位。', cost: 5 },
    airwing: { name: '舰载机支援', desc: '将最多4架战斗机加入总部线。', cost: 6 },
    kill_support: { name: '破交作战', desc: '消灭敌方战场支援型海军。', cost: 3 },
    production: { name: '战时生产', desc: '下一个友方回合获得额外10F，并抽牌至手牌满。', cost: 7 },
    dockyard: { name: '船坞扩建', desc: '获得额外2个F槽位。', cost: 4 },
    snipe: { name: '精确打击', desc: '消灭一个敌方单位。', cost: 6 },
    annihilate: { name: '歼灭指令', desc: '消灭一个敌方单位；可清除突入我方预备线的敌军。不结束回合。', cost: 2 },
    illustrious: { name: '光辉舰载突击', desc: '将最多8架战斗机加入总部线。', cost: 8 },
    missouri: { name: '密苏里齐射', desc: '消灭敌方前线与预备线所有装甲与炮兵单位，并使下个己方回合额外获得6F且抽3张牌。', cost: 10 },
    hundred_regiments: { name: '百团总攻', desc: '在我方所有空的预备线与前线格子部署3/3机动游击反坦步兵，并对敌方前线与预备线所有单位造成3点伤害（不结束回合）。', cost: 8 }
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

  /* ---------------- 阵营（国名为主，代号次要；0F 初始步兵不计入 80 张特色牌库） ---------------- */
  const FACTIONS = {
    eagle: {
      id: 'eagle', name: '德国', code: '黑鹰', country: '黑鹰军团', hqName: '帝国总参谋部',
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
        ['atinf', 4], ['aainf', 4], ['engineer', 3], ['elite', 4], ['sniper', 3], ['hmg', 3], ['commando', 2],
        ['ltank', 6], ['recon_armor', 4], ['aatank', 2], ['mtank', 6], ['flame', 2], ['td', 2], ['htank', 2],
        ['mob', 3], ['mech', 4], ['armored_eng', 2], ['halftrack', 2],
        ['aagun', 1], ['atgun', 1], ['flak', 1],
        ['interceptor', 2], ['fighter', 3], ['support', 3], ['hunter_light', 1], ['bomber', 1], ['hunter', 1], ['hunter_heavy', 1],
        ['navy1', 1], ['navy4', 1], ['navy8', 1], ['navyaa', 2], ['navyshell', 2]
      ]
    },
    lion: {
      id: 'lion', name: '英国', code: '雄狮', country: '雄狮军团', hqName: '白厅战时指挥部',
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
        ['atinf', 4], ['aainf', 4], ['engineer', 4], ['elite', 4], ['sniper', 2], ['hmg', 5], ['commando', 3],
        ['ltank', 4], ['recon_armor', 3], ['aatank', 2], ['mtank', 5], ['flame', 1], ['td', 3], ['htank', 3],
        ['mob', 2], ['mech', 4], ['armored_eng', 1], ['halftrack', 2],
        ['aagun', 1], ['atgun', 1], ['how', 1],
        ['interceptor', 2], ['fighter', 5], ['support', 2], ['hunter_light', 2], ['ace_fighter', 1], ['bomber', 1], ['hunter', 1], ['hunter_heavy', 1],
        ['navy4', 1], ['navy6', 1], ['navyaa', 1], ['navyshell', 3]
      ]
    },
    sakura: {
      id: 'sakura', name: '日本', code: '樱花', country: '樱花军团', hqName: '大本营指挥所',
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
        ['atinf', 4], ['aainf', 4], ['engineer', 4], ['elite', 4], ['sniper', 3], ['hmg', 3], ['commando', 5],
        ['ltank', 5], ['recon_armor', 3], ['aatank', 3], ['mtank', 3], ['flame', 1], ['td', 2], ['htank', 1],
        ['mob', 4], ['mech', 3], ['armored_eng', 1], ['halftrack', 1],
        ['aagun', 2], ['atgun', 2],
        ['interceptor', 3], ['fighter', 4], ['support', 2], ['hunter_light', 2], ['ace_fighter', 1], ['bomber', 1], ['hunter', 1], ['hunter_heavy', 1],
        ['navy1', 1], ['navy3', 1], ['navy4', 1], ['navy8', 1], ['navyaa', 1], ['navyshell', 2]
      ]
    },
    white_eagle: {
      id: 'white_eagle', name: '美国', code: '白鹰', country: '白鹰军团', hqName: '五角大楼司令部',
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
        ['atinf', 4], ['aainf', 3], ['engineer', 4], ['elite', 4], ['sniper', 2], ['hmg', 3], ['commando', 3],
        ['ltank', 5], ['recon_armor', 2], ['aatank', 2], ['mtank', 5], ['flame', 1], ['td', 3], ['htank', 2],
        ['mob', 4], ['mech', 3], ['armored_eng', 1], ['halftrack', 3],
        ['aagun', 2], ['atgun', 1], ['how', 1],
        ['interceptor', 3], ['fighter', 3], ['support', 2], ['hunter_light', 2], ['ace_fighter', 2], ['bomber', 1], ['hunter', 1], ['hunter_heavy', 1],
        ['navy4', 1], ['navy6', 1], ['navy8', 1], ['navyaa', 2], ['navyshell', 2]
      ]
    },
    bear: {
      id: 'bear', name: '苏联', code: '棕熊', country: '棕熊军团', hqName: '最高统帅部',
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
        ['atinf', 3], ['aainf', 4], ['engineer', 3], ['elite', 4], ['sniper', 2], ['hmg', 4], ['commando', 2],
        ['ltank', 3], ['recon_armor', 2], ['aatank', 3], ['mtank', 6], ['flame', 2], ['td', 3], ['htank', 5],
        ['mob', 3], ['mech', 3], ['armored_eng', 1], ['halftrack', 1],
        ['atgun', 1], ['rocket', 1], ['how', 1],
        ['interceptor', 2], ['fighter', 4], ['support', 4], ['hunter_light', 2], ['ace_fighter', 1], ['bomber', 1], ['hunter', 1], ['hunter_heavy', 1],
        ['navy1', 1], ['navy2', 1], ['navy3', 1], ['navyaa', 2], ['navyshell', 2]
      ]
    },
    dragon: {
      id: 'dragon', name: '中国', code: '苍龙', country: '苍龙军团', hqName: '战区总司令部',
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
        ['atinf', 4], ['aainf', 4], ['engineer', 3], ['elite', 5], ['sniper', 4], ['hmg', 4], ['commando', 4],
        ['ltank', 3], ['recon_armor', 2], ['aatank', 3], ['mtank', 4], ['td', 3],
        ['mob', 5], ['mech', 3], ['armored_eng', 1], ['halftrack', 1],
        ['aagun', 1], ['atgun', 2], ['rocket', 2],
        ['interceptor', 3], ['fighter', 4], ['support', 3], ['hunter_light', 2], ['bomber', 2], ['hunter', 1],
        ['navy1', 1], ['navy2', 1], ['navy4', 1], ['navy8', 1], ['navyaa', 2], ['navyshell', 1]
      ]
    }
  };

  const FACTION_ORDER = ['eagle', 'lion', 'sakura', 'white_eagle', 'bear', 'dragon'];

  /* 未在阵营 names 中单独命名的卡牌使用通用名 */
  const GENERIC_NAMES = {
    navystrike: '海军歼灭指令'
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
    if (!base.isResearch) {
      if (factionId === 'dragon' && (typeId === 'rifle' || typeId === 'mob') && tags.indexOf('guerrilla') < 0) {
        tags.push('guerrilla');
      }
      if (factionId === 'bear' && def.cat === 'armor') def.def += 1;
    }
    // 伏击：狙击小组必定拥有；突击步兵/精锐步兵的伏击由 buildDeck 按牌序赋予约半数卡牌
    if (AMBUSH_CERTAIN_TYPES.indexOf(typeId) >= 0 && tags.indexOf('ambush') < 0) tags.push('ambush');
    // 奋战：仅轻型/中型坦克（白名单）固有词条，防空坦克、坦克歼击车、重型坦克不拥有
    if (STRIVE_TYPES.indexOf(typeId) >= 0 && tags.indexOf('strive') < 0) tags.push('strive');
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
      heavyArmor: def.heavyArmor || 0,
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

  /** 生成阵营 80 张牌堆（返回定义数组，实例化交给引擎） */
  const DECK_SIZE = 80;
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
    CATS: CATS,
    UNIT_TYPES: UNIT_TYPES,
    RESEARCH: RESEARCH,
    NAVY_EFFECTS: NAVY_EFFECTS,
    TACTICS: TACTICS,
    TRAPS: TRAPS,
    FACTIONS: FACTIONS,
    FACTION_ORDER: FACTION_ORDER,
    DECK_SIZE: DECK_SIZE,
    STRIVE_TYPES: STRIVE_TYPES,
    AMBUSH_CERTAIN_TYPES: AMBUSH_CERTAIN_TYPES,
    AMBUSH_POSSIBLE_TYPES: AMBUSH_POSSIBLE_TYPES,
    buildCard: buildCard,
    getResearchProjects: getResearchProjects,
    buildDeck: buildDeck
  };
})(typeof window !== 'undefined' ? window : globalThis);
