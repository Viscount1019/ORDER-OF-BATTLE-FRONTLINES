/* =============================================================
 *  《战斗序列：战线 ORDER OF BATTLE: FRONTLINES》界面层
 * ============================================================= */
(function () {
  'use strict';

  const D = window.CardData;
  const Engine = window.Engine;
  const AI = window.AI;

  const $ = id => document.getElementById(id);
  const KEY = D.KEYWORDS;
  /** 词条统一着色：把文本中的【词条】包成白色高亮（不改变文字本身） */
  function KW(s) {
    return String(s == null ? '' : s).replace(/【([^】]+)】/g, '<span class="kw-solid">【$1】</span>');
  }
  function blocName(fid) {
    const b = D.blocOf ? D.blocOf(fid) : null;
    return b && D.BLOCS[b] ? D.BLOCS[b].name : '';
  }
  /** 兵种详细类型：IV号坦克 → 中型装甲，美洲狮 → 装甲侦察车 */
  function unitTypeLabel(u) {
    if (!u) return '';
    let label = '';
    if (u.typeId && baseName && u.cat) label = baseName(u.cat, u.typeId);
    if (!label || label === u.typeId) label = (D.CATS[u.cat] || {}).name || '';
    if (u.cat === 'armor' && u.armorClass) {
      const cls = { light: '轻型', medium: '中型', heavy: '重型' }[u.armorClass];
      if (cls && label.indexOf(cls) < 0) label = label || (cls + '装甲');
    }
    if (u.cat === 'air' && u.role) {
      const roles = { fighter: '战斗机', tankhunt: '反坦攻击机', support: '近距支援机', bomber: '轰炸机' };
      if (roles[u.role]) label = roles[u.role];
    }
    return label || ((D.CATS[u.cat] || {}).name || '');
  }

  /* ---------------- 阵营专属徽章 SVG ---------------- */
  const FACTION_EMBLEM_SVG = {
    // 黑鹰：铁十字展翅徽
    eagle: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2.6 5.4L21 8.5l-4.2 3.2L21 15l-6.4 1.1L12 22l-2.6-5.9L3 15l4.2-3.3L3 8.5l6.4-1.1zM12 7.5L10.3 10.3 7.5 12l2.8 1.7L12 16.5l1.7-2.8L16.5 12l-2.8-1.7z"/></svg>',
    // 雄狮：皇家皇冠盾徽
    lion: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 5l4 3 4-4 4 4 4-3-1.5 6H5.5zM5.5 12.5h13v3c0 3.6-2.9 5.9-6.5 7-3.6-1.1-6.5-3.4-6.5-7zm6.5 1.8l-2.4 2.4 2.4 2.4 2.4-2.4z"/></svg>',
    // 樱花：五瓣樱花旭日徽
    sakura: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2c1.4 2.2 2.4 4.2 1.6 6.2 2-1 4.2-1 6.4.4-1.6 2-3.2 3.4-5.4 3.4 1.8 1.4 2.6 3.4 2 6-2.4-.8-4.2-2-4.6-4.2-.4 2.2-2.2 3.4-4.6 4.2-.6-2.6.2-4.6 2-6-2.2 0-3.8-1.4-5.4-3.4 2.2-1.4 4.4-1.4 6.4-.4-.8-2 .2-4 1.6-6.2zm0 8a2 2 0 100 4 2 2 0 000-4z"/></svg>',
    // 白鹰：五角白星飞翼徽
    white_eagle: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.2l2.5 5.6 6.1.6-4.6 4 1.4 6-5.4-3.2-5.4 3.2 1.4-6-4.6-4 6.1-.6zM2 14.5l4.2 1.2-1.2 2.8-3-1.5zm20 0l-4.2 1.2 1.2 2.8 3-1.5z"/></svg>',
    // 棕熊：苏维埃红星重盾徽
    bear: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2.8 6.2 6.7.6-5.1 4.4 1.6 6.6L12 16.3 6 19.8l1.6-6.6-5.1-4.4 6.7-.6z"/></svg>',
    // 苍龙：古印云龙纹徽
    dragon: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 3h18v18H3zm2 2v14h14V5zm2.5 3h9v2.2h-6.8v2.6h5.6v2.2H9.7v1.8h6.8V19h-9zm2.2 4.5h3.2v1.6H9.7z"/></svg>',
    // 灰狼：萨伏伊盾徽 + 五角星
    italy: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 2h14v11c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9zM7 4v9c0 3.2 2 5.6 5 6.9 3-1.3 5-3.7 5-6.9V4zm5 2.2l1.2 2.7 2.9.3-2.2 1.9.7 2.9L12 12.5 9.4 14l.7-2.9-2.2-1.9 2.9-.3z"/></svg>',
    // 高卢：洛林十字
    france: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M10.6 2h2.8v4.2h4V9h-4v4.6h3.4v2.6h-3.4V22h-2.8v-5.8H7.2v-2.6h3.4V9h-4V6.2h4z"/></svg>',
    // 黑鹫：王冠盾徽
    romania: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 6l2.5 3L9 5l3 3.4L15 5l2.5 4L20 6l-1 12H5zM6 9v7h12V9l-1.5 1.5L15 8l-3 3.2L9 8 7.5 10.5zM8 18h8v3H8z"/></svg>',
    // 雪狐：雪花徽
    finland: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M11 2h2v6.1l4.3-2.5 1 1.7L13.9 10l4.4 2.6-1 1.7L13 11.9V17l2.6 1.5-1 1.7L12 18.5l-2.6 1.7-1-1.7L11 17v-5.1l-4.3 2.4-1-1.7L10.1 10 5.7 7.3l1-1.7L11 8.1z"/></svg>'
  };
  function factionEmblem(fac) { return FACTION_EMBLEM_SVG[fac] || FACTION_EMBLEM_SVG.eagle; }

  /* ---------------- 十大阵营专属总部建筑 SVG ---------------- */
  const HQ_ART_SVG = {
    // 黑鹰：帝国总参谋部（重型混凝土碉堡+铁十字旗塔）
    eagle: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M22 4h4v8h-4zm-4 3h12v2.5H18zM10 14h28l4 6v22H6V20zm4 6v18h6v-8h8v8h6V20zm-6 2h3v4H8zm29 0h3v4h-3zM21 15h6v4h-6z"/></svg>',
    // 雄狮：白厅战时指挥部（皇家圆顶穹殿+皇冠柱廊）
    lion: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M24 4l3 4h-6zm-9 10c0-5 4-8 9-8s9 3 9 8v3H15zm-7 5h32v4H8zm2 6h4v13h-4zm7 0h4v13h-4zm10 0h4v13h-4zm7 0h4v13h-4zM6 40h36v4H6z"/></svg>',
    // 樱花：大本营指挥所（多层城郭天守阁+旭日光环）
    sakura: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M24 5l10 6H14zm-7 7h14v4H17zm-6 5l13-1 13 1-3 4H14zm2 5h22v5H13zm-6 6h34l-3 4H10zm2 5h28l4 10H6zm9 3v7h10v-7z"/></svg>',
    // 白鹰：五角大楼司令部（五角要塞建筑+中央白星）
    white_eagle: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M24 4l20 14-7.6 24H11.6L4 18zm0 5.5L9.8 19.6l5.4 17.4h17.6l5.4-17.4zm0 5.5l2.3 5.2 5.6.6-4.2 3.7 1.3 5.5-5-3-5 3 1.3-5.5-4.2-3.7 5.6-.6z"/></svg>',
    // 棕熊：最高统帅部（克里姆林红星尖塔+厚重城墙）
    bear: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M24 3l1.6 3.5 3.8.4-2.9 2.5.9 3.6-3.4-2-3.4 2 .9-3.6-2.9-2.5 3.8-.4zm-3 11h6l2 8h-10zm-6 9h18v7H15zm-9 8h36v13H6zm4-4h4v4h-4zm7 0h4v4h-4zm10 0h4v4h-4zm7 0h4v4h-4zm-13 9v8h6v-8z"/></svg>',
    // 苍龙：战区总司令部（重檐城楼+飞檐城门）
    dragon: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M24 5l16 7-3 3H11l-3-3zm-11 11h22v5H13zm-7 6h36l-3 4H9zm2 5h32v17H8zm11 6v11h10V33c0-3-2-5-5-5s-5 2-5 5z"/></svg>',
    // 灰狼：最高统帅部（意大利式拱廊司令部）
    italy: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M8 12h32v4H8zm2 6h4v20H10zm8 0h4v20h-4zm8 0h4v20h-4zm8 0h4v20h-4zM6 38h36v5H6zM6 8h36v3H6zm18-6l3 4h-6z"/></svg>',
    // 高卢：陆军总司令部（马奇诺要塞炮塔）
    france: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M8 20h32v4H8zm2 6h6v16H10zm9 0h6v16h-6zm9 0h6v16h-6zM6 42h36v4H6zM20 4h8v4h-8zm-2 6h12v2H18zm-2 4h16v4H16zm8 0v8h-2V18z"/></svg>',
    // 黑鹫：王室大本营（王冠古堡）
    romania: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M10 12l4 5 5-7 5 7 5-7 5 7 4-5v9H10zm2 11h24v4H12zm-3 6h30v14H9zm4 4v10h6V33zm10 0v10h6V33zm10 0v10h6V33z"/></svg>',
    // 雪狐：曼纳海姆司令部（雪原掩体指挥部）
    finland: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M6 26h36v4H6zm3-6h30l3 6H6zm4-4h6v4h-6zm12 0h6v4h-6zm-6 4h6v4h-6zm-9 10h36v14H4zm4 4v10h10V34zm18 0v10h10V34zm-8-9h4v9h-4z"/></svg>'
  };
  function hqArt(fac) { return HQ_ART_SVG[fac] || HQ_ART_SVG.eagle; }

  /* ---------------- 兵种与子类型精细插画 SVG ---------------- */
  const ART_SVG = {
    // 步兵系（普通填线步兵使用钢盔图标）
    rifle: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 4C6.8 4 3.2 7.8 3 13l-1.5 2.4c-.3.5 0 1.1.6 1.2 2.4.5 5.9.9 9.9.9s7.5-.4 9.9-.9c.6-.1.9-.7.6-1.2L21 13C20.8 7.8 17.2 4 12 4zm0 2c3.8 0 6.5 2.7 6.8 6.6H5.2C5.5 8.7 8.2 6 12 6zm-5 12.2l1.6 2.1h6.8l1.6-2.1h-2.1l-.9 1.1H10l-.9-1.1z"/></svg>',
    atinf: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2 11h13v2.5H2zm13-.8l5-1.2v6.5l-5-1.2zM6 13.5h2.2l-.8 4H5.2zm5.5 0h2l1.2 4h-2zM18 6l3 2.2-3 2.2z"/></svg>',
    aainf: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9.5 13.5L18 5l1.4 1.4-8.5 8.5zm-2-1.5L15 4.5l1.2 1.2-7.5 7.5zM6 14h6l2 5.5h-2l-1.2-3.5H7.2L6 19.5H4zM17 3h4v4l-1.5-1.5-1 1z"/></svg>',
    engineer: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M14.7 6.3a4.5 4.5 0 00-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 005.8-5.8l-2.5 2.5-2.1-2.1 2.5-2.5zM17 15l3 3-2 2-3-3z"/></svg>',
    elite: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 13.8l-4.6 2.5.9-5.2-3.8-3.6 5.2-.7zM6 19h12v2.2H6z"/></svg>',
    sniper: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3a9 9 0 100 18 9 9 0 000-18zm0 2a7 7 0 110 14 7 7 0 010-14zm-.9 1.5h1.8v3.6h3.6v1.8h-3.6v3.6h-1.8v-3.6H7.5v-1.8h3.6z"/></svg>',
    hmg: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 10h12v3.5H3zm12 1h7v1.5h-7zM7 13.5h2l-2.5 6H4.5zm4.5 0h2l2.5 6h-2zM6 8h5v2H6z"/></svg>',
    commando: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2C7 2 3 5.5 3 10h18c0-4.5-4-8-9-8zM5.5 11l5.5 5.5V11zm13 0H13v5.5zM11 17h2v5h-2z"/></svg>',
    // 租借志愿兵：补给箱 + 交换箭头
    volunteer: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 9h9V7H6V5h6V3h3l-2 2v2h5v2h-3v3h-3V9H3zm0 2h3v8H3zm5 0h4v8H8zm6-6h7v2l-2 1v5h-3V8l-2-1zM4 19h16v2H4z"/></svg>',

    // 装甲系
    ltank: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 14.5h16v2H4zm2-3.5h10l1.5 3H4.5zm3-3h5v3H9zm5 1h6v1.2h-6zM5 17.5a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2zm4.6 0a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2zm4.8 0a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2zm4.6 0a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2z"/></svg>',
    recon_armor: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 13l3-4h9l4 3v3H3zm7-6h4v2h-4zm4 .6h5v1h-5zM6 16a2.3 2.3 0 100 4.6A2.3 2.3 0 006 16zm6 0a2.3 2.3 0 100 4.6 2.3 2.3 0 000-4.6zm6 0a2.3 2.3 0 100 4.6 2.3 2.3 0 000-4.6z"/></svg>',
    aatank: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 14.5h18v2.2H3zm2-3h14l1 2.5H4zm4-2.5h6v2.5H9zm3.5-1l6-5 1.3 1.3-6 5zm-2-1.5l5.5-4.5 1.1 1.2-5.5 4.5zM3.5 17.5h17v2.3h-17z"/></svg>',
    mtank: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 15.6h18v1.1H3zM4.2 13.1h15.6c.7 0 1.2.5 1.2 1.2v1H3v-1c0-.7.5-1.2 1.2-1.2zM8.4 9.2h6.4c.6 0 1 .4 1 1v2.3H7.4V10.2c0-.6.4-1 1-1zM15.2 10.3h6.3v1.1h-6.3zM3.2 18.4h1.5v1.2H3.2zM7 18.4h1.5v1.2H7zM10.8 18.4h1.5v1.2h-1.5zM14.6 18.4H16v1.2h-1.4zM18.4 18.4h1.5v1.2h-1.5z"/></svg>',
    flame: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2 14h13l1.5 2.5H2zm3-4h7v3.5H5zm7 1h3v1.2h-3zm4.2-2.2c1.8 1.2 4.3.8 5.6 2.8-1.5 2-4 1.6-5.6 2.8.8-1.6.8-4 0-5.6zM3.5 17.8h12v2H3.5z"/></svg>',
    td: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2.5 14.5h16.5l1.5 2H2.5zm2-4.5h9.5l2 4H3.5zm9.5 1h8v1.5h-8zM3.5 17.5h16v2.2h-16z"/></svg>',
    htank: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2 14h20v3H2zm1.5-3.2h17l1 2.7H2.5zm4-4h8.5l1.2 3.5H6.3zm8.7 1.2h6.8v1.5h-6.8zM2.5 17.8h19v2.4h-19z"/></svg>',

    // 机动步兵系
    moto: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5.2 15.1a3.1 3.1 0 100 6.2 3.1 3.1 0 000-6.2zm0 1.5a1.6 1.6 0 110 3.2 1.6 1.6 0 010-3.2zM18.8 15.1a3.1 3.1 0 100 6.2 3.1 3.1 0 000-6.2zm0 1.5a1.6 1.6 0 110 3.2 1.6 1.6 0 010-3.2zM13 8.2h2.6l1.2 3.1 1.4-.5.5 1.3-2.3.9-1-2.6h-2.1l-1.6 3.1h3.6l.6 1.5H9.9l-1.3 2.1H7.1l2.2-3.6zM7.6 6.1h4.8v1.6H7.6z"/></svg>',
    mech: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 10h13l5 3v3.5H3zm2-2.5h7v2H5zm1.5 10a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4zm11 0a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4zm-6.5.5h5v2.5h-5z"/></svg>',
    armored_eng: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 10.5h11l3 3v3H4zm14 1.5l3 2v4l-3-1.5zm-12-4h6v2H6zM4.5 17.5h12.5v2.2H4.5z"/></svg>',
    halftrack: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2.5 10h13l5.5 3.2V16H2.5zm3-2.5h8v2h-8zm12.5 9.2a2.4 2.4 0 100 4.8 2.4 2.4 0 000-4.8zM3.5 17h10v3.2h-10z"/></svg>',

    // 炮兵系
    aagun: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M10.5 14l8.5-9.5 1.4 1.3-8.5 9.5zm-1.5-2l7.5-8.5 1.2 1.1-7.5 8.5zM4 17.5h16v2.5H4zm4-3.5h8l1.5 3H6.5z"/></svg>',
    atgun: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 11.5h17v2H3zm5-3h4v7H8zm-3 6l-2.5 4h2.2l2-3.5zm8 0a3 3 0 100 6 3 3 0 000-6zm0 1.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3z"/></svg>',
    flak: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M11 13l9-8 1.5 1.5-9 8zM6 12h7l1.5 4.5H4.5zM2 17.5h20v2.5H2zm8-11h3v4h-3z"/></svg>',
    rocket: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 13.5l10-8 1.4 1.6-10 8zm2.5 2l10-8 1.4 1.6-10 8zm9.5-11l4-1-1 4zM3 18h18v2.5H3z"/></svg>',
    how: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M11.4 8.2l9.3-3.1.6 1.7-8.2 3.6 1.1 2.4-3.1 1.4-1.1-2.4-1.4.6 1.6 3.7-2 5.3H6.5l1.6-5.3-3.4-1.5.8-1.9 3.4 1.5 1-2.3-1.6-.7.9-2.1zM5.9 15.3a3.2 3.2 0 100 6.4 3.2 3.2 0 000-6.4zm0 1.5a1.7 1.7 0 110 3.4 1.7 1.7 0 010-3.4z"/></svg>',

    // 空军系
    interceptor: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1.5l1.5 6.8 8 4.2v1.6l-8-1.8-.8 5.2 2.8 1.8V21l-3.5-.8-3.5.8v-1.7l2.8-1.8-.8-5.2-8 1.8v-1.6l8-4.2z"/></svg>',
    // 战斗机：后掠三角翼 + 机首空速管，强调制空
    fighter: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1.6l1.2 5.8 4.6 1.9.7 1.7-4.9-.9-.5 3.5 6.2 3.4v2.1l-6.6-1.3-.6 3.3 2.7 2.1V22L12 20.1 9.2 22v-1.8l2.7-2.1-.6-3.3L4.7 16v-2.1l6.2-3.4-.5-3.5-4.9.9.7-1.7 4.6-1.9zM11.2 9.4h1.6v4.6h-1.6z"/></svg>',
    ace_fighter: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1l2 7.2 8.2 3.5v2l-8.2-1.4-1 5 3.4 2.2v1.7L12 20l-4.4 1.2v-1.7l3.4-2.2-1-5-8.2 1.4v-2l8.2-3.5zM12 9.2l1.2 2.5-1.2 1-1.2-1z"/></svg>',
    jet: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1l1.8 6.5 8.7 6.5v1.8l-8.5-3-.6 4.8 3.6 2.6v1.6L12 20.5l-5 1.3v-1.6l3.6-2.6-.6-4.8-8.5 3V14l8.7-6.5z"/></svg>',
    bomber: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2.2 6.5h7.8v2.6l-7.6.8-.9 5.5 3.5 1.8v1.8l-5-.8-5 .8v-1.8l3.5-1.8-.9-5.5-7.6-.8V8.5h7.8z"/></svg>',
    // 反坦克功能机：机首下挂大口径机炮与破甲弹，强调对地猎杀
    hunter: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 6.4l1.6 3.6 3.7-1.8.8 1.6-3.8 2.2 5.2 3.1v1.9l-6.2-1.3-.5 3.4 2.1 1.8v1.4L12 22.6l-2.9 1.2v-1.4l2.1-1.8-.5-3.4-6.2 1.3v-1.9l5.2-3.1-3.8-2.2.8-1.6 3.7 1.8zM10.9 1.2h2.2v6.6h-2.2zM8.9 2.6h6.2v1.5H8.9z"/></svg>',
    // 近距支援机：舱顶伞降标识 + 机腹补给箱，强调投送与对地支援
    support: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3.2c2.7 0 4.9 1.9 4.9 4.3 0 1.8-1.3 3.4-3.2 4l1.6 3.1 5 2.6v1.8l-6-1.2-.6 3.2 2.1 1.8v1.4L12 22.8l-4.8 1.4v-1.4l2.1-1.8-.6-3.2-6 1.2v-1.8l5-2.6 1.6-3.1a4.3 4.3 0 01-3.2-4c0-2.4 2.2-4.3 4.9-4.3zm0 1.9c-1.8 0-3.1 1.1-3.1 2.4s1.3 2.4 3.1 2.4 3.1-1.1 3.1-2.4-1.3-2.4-3.1-2.4zM9.4 16.2h5.2v2.4H9.4zm1-1.2h3.2v1H10.4z"/></svg>',

    // 海军系
    battleship: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2 15l2 4.5h16L22 15zm3-2l2-4h3V5h4v4h3l2 4zm5-10h4v1.5h-4z"/></svg>',
    carrier: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2 13.5h20l-2 5.5H4zm1-2.5h18v1.8H3zm12-5h3.5v4.5H15zm-9 2.5h5v1.5H6z"/></svg>',
    cruiser: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 14.4l1.5 4.2c.3.9 1.1 1.4 2 1.4h11c.9 0 1.7-.5 2-1.4l1.5-4.2zM11.2 3.2h1.6v2.2h2.7v1.6h-2.7v5h-1.6v-5H8.5V5.4h2.7zM4.2 13.1l1.4-3.2h3v2.1zM19.8 13.1h-4.4v-2.1h3z"/></svg>',
    destroyer: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2 15l2 4h16l2-4zm5-3l2-5h4l2 5zm3-7h2v2h-2z"/></svg>',
    sub: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 14.5c0-2 3-3.5 9-3.5s9 1.5 9 3.5-3 3.5-9 3.5-9-1.5-9-3.5zM9 7.5h4.5v3.5H9zm1.5-3h1.5v3h-1.5z"/></svg>',
    supply_ship: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2.5 14.5l2 4.5h15l2-4.5zM5 9.5h5v4H5zm6 0h5v4h-5zm5.5-2.5h2.5v6.5h-2.5z"/></svg>',
    dockyard: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 18h18v2.5H3zm2-12h3v11H5zm2-1h11v2H7zm8 2h2v5h-2zm-3 5h6v5h-6z"/></svg>',
    strike: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5zm0 5.5L10.5 10 8 11l2.5 1 1.5 2.5 1.5-2.5L16 11l-2.5-1z"/></svg>',
    trap: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 4.2c4.4 0 7.9 3.3 7.9 7.4 0 4.5-3.5 7.4-7.9 7.4s-7.9-2.9-7.9-7.4c0-4.1 3.5-7.4 7.9-7.4zm0 2.2c-3.2 0-5.8 2.3-5.8 5.2 0 3.3 2.6 5.2 5.8 5.2s5.8-1.9 5.8-5.2c0-2.9-2.6-5.2-5.8-5.2zM11.1 1.2h1.8v2.1h-1.8zM11.1 20.7h1.8v2.1h-1.8zM2.2 11.1h2.1v1.8H2.2zM19.7 11.1h2.1v1.8h-2.1z"/></svg>'
  };
  const ICON_BY_CAT = { infantry: 'rifle', armor: 'mtank', mobinf: 'moto', artillery: 'how', air: 'fighter', navy: 'cruiser', trap: 'trap' };
  function icon(cat) { return ART_SVG[ICON_BY_CAT[cat]] || ART_SVG.rifle; }
  function unitArt(u) {
    if (!u) return '';
    if (u.art && ART_SVG[u.art]) return ART_SVG[u.art];
    if (u.typeId && D.UNIT_TYPES[u.typeId] && D.UNIT_TYPES[u.typeId].art && ART_SVG[D.UNIT_TYPES[u.typeId].art]) {
      return ART_SVG[D.UNIT_TYPES[u.typeId].art];
    }
    return icon(u.cat);
  }

  const ROW_CN = { front: '前线', reserve: '预备线', hq: '总部线', navy: '海军线' };
  const ROW_EN = { front: 'FRONT', reserve: 'RESERVE', hq: 'HQ LINE', navy: 'NAVAL' };



  /* ---------------- 兵种专属音效（WebAudio 实时物理合成） ---------------- */
  const SFX = {
    ctx: null, enabled: true, noiseBuf: null, volume: 1,
    setVolume(v) { this.volume = Math.max(0, Math.min(1, v)); },
    ensure() {
      if (!this.ctx) {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        try { this.ctx.resume(); } catch (e) { }
      }
    },
    getNoiseBuf() {
      this.ensure();
      if (!this.ctx) return null;
      if (!this.noiseBuf) {
        const sr = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, sr * 1.2, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
      }
      return this.noiseBuf;
    },
    tone(freq, dur, type, vol, slide, delay) {
      if (!this.enabled) return;
      this.ensure();
      if (!this.ctx) return;
      const c = this.ctx, t = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(25, slide), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (vol || 0.06) * this.volume), t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur, freq, vol, q, delay, slideFreq) {
      if (!this.enabled) return;
      const buf = this.getNoiseBuf();
      if (!buf || !this.ctx) return;
      const c = this.ctx, t = c.currentTime + (delay || 0);
      const src = c.createBufferSource();
      src.buffer = buf;
      const flt = c.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(freq || 800, t);
      if (slideFreq) flt.frequency.exponentialRampToValueAtTime(Math.max(80, slideFreq), t + dur);
      flt.Q.value = q || 1.2;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (vol || 0.08) * this.volume), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(flt); flt.connect(g); g.connect(c.destination);
      src.start(t); src.stop(t + dur + 0.02);
    },
    deploy() { this.tone(280, 0.1, 'triangle', 0.05, 420); },
    /* 兵种移动音效：步兵行军 / 机动步兵半履带 / 装甲履带轰鸣 */
    unitMove(cat, type) {
      if (!this.enabled) return;
      if (cat === 'infantry') {
        // 步兵皮靴行军声（三步踏步）
        [0, 0.13, 0.26].forEach(d => {
          this.tone(110, 0.07, 'sine', 0.07, 55, d);
          this.noise(0.06, 420, 0.04, 1.5, d);
        });
      } else if (cat === 'mobinf') {
        // 机动步兵半履带车引擎声
        this.tone(72, 0.36, 'sawtooth', 0.045, 96, 0);
        this.tone(108, 0.36, 'triangle', 0.03, 140, 0.04);
        this.noise(0.32, 320, 0.035, 1.8, 0);
      } else if (cat === 'armor') {
        // 装甲重型履带碾压与柴油机声
        this.tone(54, 0.44, 'sawtooth', 0.06, 44, 0);
        this.noise(0.42, 180, 0.055, 1.0, 0);
        [0.06, 0.18, 0.3].forEach(d => this.noise(0.05, 950, 0.025, 3, d));
      } else {
        this.tone(200, 0.12, 'triangle', 0.04, 260);
      }
    },
    /* 兵种攻击音效：重机枪连射 / 狙击 / 喷火 / 坦克主炮 / 火炮 / 空军俯冲 */
    unitAttack(cat, type) {
      if (!this.enabled) return;
      if (type === 'hmg') {
        // 重机枪班组：5连发密集机枪扫射
        [0, 0.065, 0.13, 0.195, 0.26].forEach(d => {
          this.noise(0.05, 1650, 0.085, 1.4, d);
          this.tone(170, 0.045, 'square', 0.04, 85, d);
        });
      } else if (type === 'sniper') {
        // 狙击小组：清脆枪裂+回声
        this.noise(0.08, 2800, 0.11, 2.0, 0, 600);
        this.tone(920, 0.11, 'sawtooth', 0.04, 180, 0);
      } else if (type === 'flame') {
        // 喷火坦克：高压烈焰呼啸
        this.noise(0.48, 900, 0.1, 0.9, 0, 320);
        this.tone(120, 0.45, 'sawtooth', 0.035, 65, 0);
      } else if (cat === 'armor') {
        // 坦克主炮轰鸣
        this.tone(135, 0.34, 'sawtooth', 0.1, 32, 0);
        this.noise(0.38, 260, 0.12, 0.8, 0.01, 90);
      } else if (cat === 'artillery' || cat === 'navy') {
        // 重炮/舰炮齐射
        this.tone(420, 0.14, 'sine', 0.04, 160, 0);
        this.tone(105, 0.42, 'sawtooth', 0.11, 28, 0.11);
        this.noise(0.42, 220, 0.12, 0.7, 0.11, 80);
      } else if (cat === 'air') {
        // 空军俯冲机炮
        this.tone(680, 0.28, 'sawtooth', 0.04, 240, 0);
        [0.08, 0.15, 0.22].forEach(d => this.noise(0.05, 2100, 0.075, 1.6, d));
      } else {
        // 步兵/机动步兵步枪点射
        [0, 0.1].forEach(d => {
          this.noise(0.06, 1900, 0.08, 1.6, d);
          this.tone(240, 0.06, 'square', 0.035, 95, d);
        });
      }
    },
    attack() { this.unitAttack('infantry', 'rifle'); },
    hit() { this.noise(0.14, 340, 0.06, 1.0); this.tone(140, 0.14, 'sawtooth', 0.045, 55); },
    death() { this.tone(88, 0.3, 'sawtooth', 0.07, 32); this.noise(0.3, 180, 0.08, 0.9); },
    turn() { this.tone(620, 0.16, 'sine', 0.04, 840); },
    radioAck() {
      // 缺失外语语音包时的二战野战步话机无线电应答音效
      this.noise(0.06, 2200, 0.05, 3.0, 0);
      this.tone(880, 0.06, 'square', 0.03, 880, 0.05);
      this.tone(1120, 0.08, 'square', 0.03, 1120, 0.13);
      this.noise(0.05, 1900, 0.04, 3.0, 0.21);
    },
    research() { [440, 587, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'triangle', 0.05), i * 65)); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.32, 'triangle', 0.06), i * 130)); },
    lose() { [392, 311, 262].forEach((f, i) => setTimeout(() => this.tone(f, 0.38, 'sine', 0.06), i * 160)); }
  };

  /* ---------------- 本地偏好与战绩持久化 ---------------- */
  const PREFS = {
    key: 'sf_prefs_v1',
    load() {
      try { return JSON.parse(localStorage.getItem(this.key) || '{}') || {}; } catch (e) { return {}; }
    },
    save(patch) {
      try {
        const cur = Object.assign(this.load(), patch || {});
        localStorage.setItem(this.key, JSON.stringify(cur));
      } catch (e) { }
    }
  };

  /* ---------------- 繁体中文本地化（简 -> 繁，运行时转换 + 持久化） ---------------- */
  const I18N = {
    lang: 'zh-CN',
    observer: null,
    phrases: {
      '游戏': '遊戲', '设置': '設定', '界面': '介面', '信息': '資訊', '默认': '預設', '保存': '儲存',
      '视频': '影片', '文件': '檔案', '文件夹': '資料夾', '程序': '程式', '鼠标': '滑鼠', '网络': '網路',
      '在线': '線上', '离线': '離線', '打印': '列印', '屏幕': '螢幕', '软件': '軟體', '硬件': '硬體',
      '内存': '記憶體', '用户': '使用者', '账号': '帳號', '登录': '登入', '加载': '載入', '支持': '支援',
      '标准': '標準', '准备': '準備', '轻松': '輕鬆', '复制': '複製', '特征': '特徵', '关系': '關係',
      '历史战役': '歷史戰役', '游戏规则': '遊戲規則', '规则手册': '規則手冊', '新手教程': '新手教學',
      '意大利': '義大利', '罗马尼亚': '羅馬尼亞', '德国': '德國', '英国': '英國', '美国': '美國',
      '法国': '法國', '苏联': '蘇聯', '中国': '中國', '芬兰': '芬蘭'
    },
    chars: {
      '爱': '愛', '罢': '罷', '备': '備', '贝': '貝', '笔': '筆', '边': '邊', '变': '變', '标': '標',
      '别': '別', '产': '產', '长': '長', '场': '場', '车': '車', '彻': '徹', '陈': '陳', '称': '稱',
      '惩': '懲', '迟': '遲', '齿': '齒', '冲': '衝', '处': '處', '础': '礎', '传': '傳', '创': '創',
      '纯': '純', '词': '詞', '从': '從', '丛': '叢', '达': '達', '带': '帶', '单': '單', '担': '擔',
      '当': '當', '党': '黨', '导': '導', '岛': '島', '灯': '燈', '敌': '敵', '递': '遞', '点': '點',
      '电': '電', '钓': '釣', '调': '調', '东': '東', '动': '動', '冻': '凍', '栋': '棟', '斗': '鬥',
      '独': '獨', '读': '讀', '断': '斷', '队': '隊', '对': '對', '尔': '爾', '发': '發', '罚': '罰',
      '阀': '閥', '飞': '飛', '废': '廢', '费': '費', '奋': '奮', '丰': '豐', '风': '風', '冯': '馮',
      '凤': '鳳', '妇': '婦', '复': '復', '该': '該', '赶': '趕', '冈': '岡', '刚': '剛', '钢': '鋼',
      '岗': '崗', '个': '個', '给': '給', '巩': '鞏', '沟': '溝', '构': '構', '购': '購', '关': '關',
      '观': '觀', '馆': '館', '贯': '貫', '广': '廣', '归': '歸', '龟': '龜', '规': '規', '贵': '貴',
      '国': '國', '过': '過', '汉': '漢', '号': '號', '轰': '轟', '后': '後', '护': '護', '划': '劃',
      '怀': '懷', '坏': '壞', '欢': '歡', '环': '環', '还': '還', '汇': '匯', '会': '會', '秽': '穢',
      '浑': '渾', '伙': '夥', '获': '獲', '击': '擊', '鸡': '雞', '积': '積', '极': '極', '际': '際',
      '继': '繼', '纪': '紀', '济': '濟', '夹': '夾', '价': '價', '艰': '艱', '坚': '堅', '歼': '殲',
      '检': '檢', '见': '見', '荐': '薦', '剑': '劍', '键': '鍵', '舰': '艦', '讲': '講', '奖': '獎',
      '将': '將', '节': '節', '洁': '潔', '结': '結', '紧': '緊', '进': '進', '仅': '僅', '惊': '驚',
      '竞': '競', '旧': '舊', '剧': '劇', '据': '據', '惧': '懼', '觉': '覺', '决': '決', '绝': '絕',
      '军': '軍', '开': '開', '凯': '凱', '壳': '殼', '库': '庫', '块': '塊', '宽': '寬', '矿': '礦',
      '亏': '虧', '扩': '擴', '蜡': '蠟', '来': '來', '兰': '蘭', '拦': '攔', '栏': '欄', '烂': '爛',
      '劳': '勞', '乐': '樂', '类': '類', '离': '離', '礼': '禮', '丽': '麗', '历': '歷', '联': '聯',
      '连': '連', '恋': '戀', '练': '練', '粮': '糧', '两': '兩', '疗': '療', '辽': '遼', '猎': '獵',
      '临': '臨', '邻': '鄰', '灵': '靈', '龄': '齡', '领': '領', '刘': '劉', '龙': '龍', '楼': '樓',
      '卢': '盧', '虏': '虜', '鲁': '魯', '陆': '陸', '虑': '慮', '乱': '亂', '论': '論', '罗': '羅',
      '络': '絡', '妈': '媽', '马': '馬', '买': '買', '卖': '賣', '迈': '邁', '满': '滿', '门': '門',
      '闷': '悶', '梦': '夢', '灭': '滅', '鸣': '鳴', '亩': '畝', '难': '難', '鸟': '鳥', '宁': '寧',
      '农': '農', '欧': '歐', '盘': '盤', '赔': '賠', '频': '頻', '齐': '齊', '骑': '騎', '岂': '豈',
      '签': '簽', '钱': '錢', '浅': '淺', '强': '強', '抢': '搶', '亲': '親', '轻': '輕', '庆': '慶',
      '穷': '窮', '区': '區', '权': '權', '劝': '勸', '让': '讓', '热': '熱', '认': '認', '荣': '榮',
      '软': '軟', '锐': '銳', '赛': '賽', '伞': '傘', '丧': '喪', '扫': '掃', '杀': '殺', '涩': '澀',
      '师': '師', '时': '時', '实': '實', '识': '識', '势': '勢', '适': '適', '释': '釋', '兽': '獸',
      '输': '輸', '属': '屬', '术': '術', '树': '樹', '帅': '帥', '双': '雙', '谁': '誰', '顺': '順',
      '说': '說', '丝': '絲', '诉': '訴', '岁': '歲', '孙': '孫', '虽': '雖', '锁': '鎖', '台': '臺',
      '态': '態', '摊': '攤', '贪': '貪', '谈': '談', '叹': '嘆', '汤': '湯', '讨': '討', '腾': '騰',
      '题': '題', '体': '體', '条': '條', '铁': '鐵', '听': '聽', '厅': '廳', '头': '頭', '图': '圖',
      '涂': '塗', '团': '團', '围': '圍', '伟': '偉', '为': '為', '卫': '衛', '温': '溫', '闻': '聞',
      '稳': '穩', '务': '務', '误': '誤', '雾': '霧', '牺': '犧', '习': '習', '乡': '鄉', '详': '詳',
      '线': '線', '现': '現', '宪': '憲', '县': '縣', '响': '響', '项': '項', '写': '寫', '谢': '謝',
      '兴': '興', '须': '須', '许': '許', '选': '選', '学': '學', '寻': '尋', '压': '壓', '亚': '亞',
      '严': '嚴', '阳': '陽', '养': '養', '样': '樣', '钥': '鑰', '药': '藥', '爷': '爺', '页': '頁',
      '业': '業', '叶': '葉', '医': '醫', '义': '義', '议': '議', '艺': '藝', '亿': '億', '忆': '憶',
      '隐': '隱', '应': '應', '营': '營', '拥': '擁', '优': '優', '邮': '郵', '犹': '猶', '鱼': '魚',
      '与': '與', '语': '語', '预': '預', '员': '員', '园': '園', '远': '遠', '愿': '願', '约': '約',
      '跃': '躍', '阅': '閱', '云': '雲', '运': '運', '杂': '雜', '脏': '臟', '贼': '賊', '赠': '贈',
      '战': '戰', '张': '張', '帐': '帳', '这': '這', '针': '針', '阵': '陣', '争': '爭', '郑': '鄭',
      '证': '證', '织': '織', '职': '職', '执': '執', '纸': '紙', '质': '質', '钟': '鐘', '种': '種',
      '众': '眾', '轴': '軸', '诸': '諸', '猪': '豬', '专': '專', '转': '轉', '赚': '賺', '庄': '莊',
      '装': '裝', '壮': '壯', '状': '狀', '资': '資', '总': '總', '纵': '縱', '组': '組', '钻': '鑽',
      '余': '餘', '么': '麼', '几': '幾', '于': '於', '无': '無', '里': '裡',
      '择': '擇', '简': '簡', '览': '覽', '档': '檔', '讯': '訊', '试': '試', '验': '驗', '续': '續',
      '启': '啟', '闭': '閉', '确': '確', '编': '編', '视': '視', '问': '問', '访': '訪', '帮': '幫',
      '坛': '壇', '删': '刪', '盖': '蓋', '谈': '談', '讲': '講', '让': '讓', '请': '請', '谢': '謝',
      '欢': '歡', '迎': '迎', '进': '進', '还': '還', '从': '從', '来': '來', '会': '會', '员': '員'
    },
    toTW(text) {
      let out = String(text);
      Object.keys(this.phrases).forEach(k => { if (out.indexOf(k) >= 0) out = out.split(k).join(this.phrases[k]); });
      return out.replace(/[\u4e00-\u9fff]/g, ch => this.chars[ch] || ch);
    },
    shouldSkip(el) {
      if (!el) return false;
      const tag = (el.nodeName || '').toUpperCase();
      return tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'KBD' || tag === 'SAMP' ||
        tag === 'TEXTAREA' || tag === 'INPUT' || (el.classList && el.classList.contains('no-i18n'));
    },
    translateTextNode(node) {
      if (!node || !node.nodeValue || !node.nodeValue.trim()) return;
      if (this.shouldSkip(node.parentElement)) return;
      const next = this.toTW(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
    },
    translateAttrs(el) {
      if (!el || el.nodeType !== 1 || this.shouldSkip(el)) return;
      ['title', 'placeholder', 'aria-label', 'alt'].forEach(attr => {
        const v = el.getAttribute && el.getAttribute(attr);
        if (v) {
          const next = this.toTW(v);
          if (next !== v) el.setAttribute(attr, next);
        }
      });
    },
    translateTree(root) {
      if (!root) return;
      if (root.nodeType === 3) { this.translateTextNode(root); return; }
      if (root.nodeType !== 1) return;
      this.translateAttrs(root);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let n;
      while ((n = walker.nextNode())) this.translateTextNode(n);
      if (root.querySelectorAll) root.querySelectorAll('[title],[placeholder],[aria-label],[alt]').forEach(el => this.translateAttrs(el));
    },
    startObserver() {
      if (this.observer || typeof MutationObserver === 'undefined') return;
      this.observer = new MutationObserver(records => {
        records.forEach(r => {
          if (r.type === 'childList') r.addedNodes.forEach(n => this.translateTree(n));
        });
      });
      this.observer.observe(document.body, { childList: true, subtree: true });
    },
    apply(lang) {
      this.lang = lang === 'zh-TW' ? 'zh-TW' : 'zh-CN';
      document.documentElement.lang = this.lang === 'zh-TW' ? 'zh-Hant-TW' : 'zh-CN';
      document.documentElement.setAttribute('data-lang', this.lang);
      document.querySelectorAll('#langGroup [data-lang]').forEach(b => {
        b.classList.toggle('active', b.dataset.lang === this.lang);
      });
      if (this.lang === 'zh-TW') {
        this.translateTree(document.body);
        this.startObserver();
      }
    }
  };

  const STATS = {
    key: 'sf_stats_v1',
    load() {
      try { return JSON.parse(localStorage.getItem(this.key) || '{}') || {}; } catch (e) { return {}; }
    },
    record(factionId, won, turns, researched, draw) {
      const data = this.load();
      if (!data[factionId]) data[factionId] = { games: 0, wins: 0, fastest: 0, researched: 0 };
      const r = data[factionId];
      r.games++;
      if (won) {
        r.wins++;
        if (!r.fastest || turns < r.fastest) r.fastest = turns;
      }
      r.researched += researched || 0;
      r.maxResearch = Math.max(r.maxResearch || 0, researched || 0);
      r.draws = (r.draws || 0) + (draw ? 1 : 0);
      try { localStorage.setItem(this.key, JSON.stringify(data)); } catch (e) { }
    }
  };

  /* ---------------- 勋章墙记录（新手教程 / 历史战役主目标 / 额外功勋） ---------------- */
  const MEDALS = {
    key: 'sf_medals_v1',
    load() {
      let data = {};
      try { data = JSON.parse(localStorage.getItem(this.key) || '{}') || {}; } catch (e) { data = {}; }
      data.tutorial = !!data.tutorial;
      data.campaigns = data.campaigns && typeof data.campaigns === 'object' ? data.campaigns : {};
      // 从旧版新手教程完成偏好迁移一次
      if (!data.tutorial) {
        const p = PREFS.load();
        if (p.tutorialCompleted) data.tutorial = true;
      }
      return data;
    },
    save(data) {
      try { localStorage.setItem(this.key, JSON.stringify(data)); } catch (e) { }
    },
    awardTutorial() {
      const data = this.load();
      if (data.tutorial) return false;
      data.tutorial = true;
      this.save(data);
      return true;
    },
    recordCampaign(id, primary, bonus) {
      if (!id) return 0;
      const data = this.load();
      const rec = data.campaigns[id] || { primary: false, bonus: false };
      let gained = 0;
      if (primary && !rec.primary) { rec.primary = true; gained += 1; }
      if (bonus && !rec.bonus) { rec.bonus = true; gained += 2; }
      data.campaigns[id] = rec;
      this.save(data);
      return gained;
    },
    earnedCount() {
      const data = this.load();
      let n = data.tutorial ? 1 : 0;
      CAMPAIGNS.forEach(c => {
        const rec = data.campaigns[c.id] || {};
        if (rec.primary) n += 1;
        if (rec.bonus) n += 2;
      });
      return n;
    },
    totalCount() {
      return 1 + CAMPAIGNS.length * 3;
    }
  };

  /* ---------------- 阵营士兵多语种配音（缺失语音包时平滑回退步话机电码） ---------------- */
  const VOICE = {
    enabled: true,
    volume: 0.72,
    lastAt: 0,
    lines: {
      eagle: { lang: 'de-DE', prefix: 'de', list: ['Jawohl, Herr Kommandant!', 'Bereit zum Einsatz!', 'Befehl verstanden!'] },
      lion: { lang: 'en-GB', prefix: 'en', list: ['Ready for orders, sir!', 'Standing by, commander!', 'Right away, sir!'] },
      sakura: { lang: 'ja-JP', prefix: 'ja', list: ['了解、直ちに出撃します！', '戦闘準備完了！', '命令を待つ！'] },
      white_eagle: { lang: 'en-US', prefix: 'en', list: ['Moving out, sir!', 'Locked and loaded!', 'Copy that, commander!'] },
      bear: { lang: 'ru-RU', prefix: 'ru', list: ['Так точно, товарищ командир!', 'Готовы к бою!', 'Приказ понят!'] },
      dragon: { lang: 'zh-CN', prefix: 'zh', list: ['明白，随时准备战斗！', '报告长官，准备就绪！', '坚决完成任务！'] },
      italy: { lang: 'it-IT', prefix: 'it', list: ['Agli ordini, comandante!', 'Pronti al combattimento!', 'Ordine ricevuto!'] },
      france: { lang: 'fr-FR', prefix: 'fr', list: ['Aux ordres, mon commandant !', 'Prêts au combat !', 'Ordre reçu !'] },
      romania: { lang: 'ro-RO', prefix: 'ro', list: ['La ordin, comandante!', 'Gata de luptă!', 'Ordin primit!'] },
      finland: { lang: 'fi-FI', prefix: 'fi', list: ['Käskystä, komentaja!', 'Valmiina taisteluun!', 'Käsky vastaanotettu!'] }
    },
    speak(factionId) {
      if (!this.enabled) return;
      const now = Date.now();
      if (now - this.lastAt < 900) return;
      this.lastAt = now;
      const cfg = this.lines[factionId];
      if (!cfg) return;
      if (typeof window.speechSynthesis === 'undefined') { SFX.radioAck(); return; }
      try {
        const voices = window.speechSynthesis.getVoices() || [];
        const voice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(cfg.prefix));
        if (!voice) {
          SFX.radioAck();
          return;
        }
        window.speechSynthesis.cancel();
        const text = cfg.list[Math.floor(Math.random() * cfg.list.length)];
        const u = new SpeechSynthesisUtterance(text);
        u.lang = cfg.lang;
        u.rate = 1.08;
        u.pitch = 0.92;
        u.volume = this.volume;
        if (voice) u.voice = voice;
        window.speechSynthesis.speak(u);
      } catch (e) { SFX.radioAck(); }
    }
  };

  /* ---------------- 十国进行曲 BGM（菜单默认美国 / 战斗中切换为玩家阵营） ---------------- */
  const BGM = {
    enabled: true,
    volume: 0.5,
    audio: null,
    faction: null,
    mode: 'menu',
    menuFaction: 'white_eagle',
    blocked: false,
    fadeTimer: null,
    files: {
      eagle: 'assets/bgm/eagle.mp3',
      lion: 'assets/bgm/lion.mp3',
      sakura: 'assets/bgm/sakura.mp3',
      white_eagle: 'assets/bgm/white_eagle.mp3',
      bear: 'assets/bgm/bear.mp3',
      dragon: 'assets/bgm/dragon.mp3',
      italy: 'assets/bgm/italy.mp3',
      france: 'assets/bgm/france.mp3',
      romania: 'assets/bgm/romania.mp3',
      finland: 'assets/bgm/finland.mp3'
    },
    start(factionId, mode) {
      this.stop();
      this.faction = factionId || 'eagle';
      this.mode = mode || this.mode || 'menu';
      if (!this.enabled) return;
      const src = this.files[this.faction] || this.files.eagle;
      try {
        const a = new Audio(src);
        a.loop = true;
        a.volume = 0;
        this.audio = a;
        this.blocked = false;
        const target = Math.max(0, Math.min(1, this.volume * 0.85));
        const p = a.play();
        if (p && typeof p.catch === 'function') p.catch(() => { this.blocked = true; });
        // 平滑淡入
        let step = 0;
        this.fadeTimer = setInterval(() => {
          if (!this.audio || this.audio !== a) { clearInterval(this.fadeTimer); return; }
          step++;
          a.volume = Math.min(target, target * (step / 12));
          if (step >= 12) { clearInterval(this.fadeTimer); this.fadeTimer = null; }
        }, 60);
      } catch (e) { }
    },
    startMenu() {
      this.start(this.menuFaction, 'menu');
    },
    startBattle(factionId) {
      this.start(factionId, 'battle');
    },
    /** 接管开场播放器正在播放的音频，实现开场音乐到主菜单的无缝延续 */
    adopt(audio, factionId, mode) {
      if (this.fadeTimer) { clearInterval(this.fadeTimer); this.fadeTimer = null; }
      this.stop();
      this.faction = this.files[factionId] ? factionId : (this.faction || this.menuFaction || 'eagle');
      this.mode = mode || 'menu';
      if (this.mode === 'menu') this.menuFaction = this.faction;
      if (!audio) { this.startMenu(); return; }
      if (!this.enabled) {
        try { audio.pause(); } catch (e) { }
        return;
      }
      this.audio = audio;
      this.blocked = false;
      audio.loop = true;
      audio.volume = Math.max(0, Math.min(1, this.volume * 0.85));
      if (audio.paused) {
        const p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(() => { this.blocked = true; });
      }
    },
    setMenuFaction(factionId) {
      if (!this.files[factionId]) return;
      this.menuFaction = factionId;
      if (this.mode === 'menu') this.startMenu();
    },
    resume() {
      if (!this.enabled || !this.audio) return;
      if (this.audio.paused) {
        const p = this.audio.play();
        if (p && typeof p.catch === 'function') p.catch(() => { });
      }
    },
    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.audio) this.audio.volume = this.volume * 0.85;
      ['bgmVol', 'menuBgmVol'].forEach(id => {
        const el = $(id);
        if (el) el.value = Math.round(this.volume * 100);
      });
    },
    stop() {
      if (this.fadeTimer) { clearInterval(this.fadeTimer); this.fadeTimer = null; }
      if (this.audio) {
        try { this.audio.pause(); this.audio.currentTime = 0; } catch (e) { }
        this.audio = null;
      }
    },
    toggle() {
      this.enabled = !this.enabled;
      const btn = $('btnBgm');
      if (btn) btn.classList.toggle('off', !this.enabled);
      const menuBtn = $('btnMenuBgm');
      if (menuBtn) menuBtn.classList.toggle('off', !this.enabled);
      if (this.enabled) {
        if (this.mode === 'menu') this.startMenu();
        else if (this.faction) this.startBattle(this.faction);
      }
      else this.stop();
    }
  };
  /* ---------------- 开场轮播与开场音乐 ---------------- */
  const FACTION_EN = {
    eagle: 'GERMANY', italy: 'ITALY', sakura: 'JAPAN', romania: 'ROMANIA', finland: 'FINLAND',
    dragon: 'CHINA', white_eagle: 'UNITED STATES', bear: 'SOVIET UNION', lion: 'UNITED KINGDOM', france: 'FRANCE'
  };
  /* 十国阵营军乐（正式版 1.7）：阵营音乐介绍曲目表与音乐盒名称同步 */
  const FACTION_MUSIC = {
    eagle: { title: '前进', original: 'Vorwärts', desc: '德国军乐进行曲，节奏昂扬有力。' },
    italy: { title: '姑娘再见吧', original: 'Bella ciao', desc: '意大利反战歌曲，旋律在世界范围内广为流传。' },
    sakura: { title: '雪中进军', original: '雪の進軍', desc: '日本陆军军歌，1937 年发表。' },
    romania: { title: '战斗之歌', original: 'Cântec de luptă', desc: '罗马尼亚军队进行曲，常用于行军与阅兵。' },
    finland: { title: '萨基雅尔维的波尔卡', original: 'Säkkijärven polkka', desc: '芬兰著名波尔卡，因继续战争中的电台干扰行动而闻名。' },
    dragon: { title: '长城谣', original: '长城谣', desc: '中国抗战时期歌曲，1937 年创作。' },
    white_eagle: { title: '共和国战歌', original: 'Battle Hymn of the Republic', desc: '美国爱国歌曲，南北战争时期广为流传。' },
    bear: { title: '喀秋莎', original: 'Katyusha', desc: '苏联经典歌曲，1938 年创作。' },
    lion: { title: '统治吧！不列颠尼亚！', original: 'Rule, Britannia!', desc: '英国爱国歌曲，源自 1740 年同名 masque。' },
    france: { title: '马赛曲', original: 'La Marseillaise', desc: '法国国歌，1792 年创作。' }
  };
  const SPLASH_BACKGROUNDS = {
    eagle: 'assets/bg/eagle.png', italy: 'assets/bg/italy.png', sakura: 'assets/bg/sakura.jpg',
    romania: 'assets/bg/romania.png', finland: 'assets/bg/finland.png', dragon: 'assets/bg/dragon.png',
    white_eagle: 'assets/bg/white_eagle.png', bear: 'assets/bg/bear.png', lion: 'assets/bg/lion.png',
    france: 'assets/bg/france.jpg'
  };
  const SPLASH_BGM = {
    audio: null,
    playing: false,
    volume: 0.5,
    faction: 'italy',
    start(factionId) {
      this.stop();
      if (factionId && BGM.files[factionId]) this.faction = factionId;
      updateSplashMusicButton();
      try {
        const src = BGM.files[this.faction] || BGM.files.italy;
        const a = new Audio(src);
        a.loop = true;
        a.volume = this.volume * 0.85;
        this.audio = a;
        const p = a.play();
        if (p && typeof p.then === 'function') {
          p.then(() => { this.playing = true; updateSplashMusicButton(); })
            .catch(() => { this.playing = false; updateSplashMusicButton(); });
        } else {
          this.playing = true;
          updateSplashMusicButton();
        }
      } catch (e) {
        this.playing = false;
        updateSplashMusicButton();
      }
    },
    setFaction(factionId) {
      if (!BGM.files[factionId]) return;
      this.faction = factionId;
      updateSplashMusicButton();
      this.start();
    },
    toggle() {
      if (!this.audio) { this.start(); return; }
      if (this.audio.paused) {
        const p = this.audio.play();
        if (p && typeof p.catch === 'function') p.catch(() => { });
      } else {
        this.audio.pause();
      }
      this.playing = !this.audio.paused;
      updateSplashMusicButton();
    },
    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.audio) this.audio.volume = this.volume * 0.85;
    },
    stop() {
      if (this.audio) {
        try { this.audio.pause(); this.audio.currentTime = 0; } catch (e) { }
        this.audio = null;
      }
      this.playing = false;
      updateSplashMusicButton();
    },
    /** 交出正在播放的音频对象（不暂停），供主菜单 BGM 无缝接管 */
    detach() {
      const a = this.audio;
      this.audio = null;
      this.playing = false;
      return a;
    }
  };
  function updateSplashMusicButton() {
    const btn = $('btnSplashMusic');
    if (btn) {
      btn.textContent = SPLASH_BGM.playing ? '❚❚' : '▶';
      btn.title = SPLASH_BGM.playing ? '暂停开场音乐' : '播放开场音乐';
    }
    const vol = $('splashMusicVol');
    if (vol) vol.value = Math.round(SPLASH_BGM.volume * 100);
    const sel = $('splashMusicSelect');
    if (sel) sel.value = SPLASH_BGM.faction;
    const name = $('splashMusicName');
    if (name) name.textContent = FACTION_EN[SPLASH_BGM.faction] || String(SPLASH_BGM.faction).toUpperCase();
  }

  let lastActiveId = null;
  function flashTurn() {
    if (!UI.game) return;
    const a = UI.game.state.active;
    if (a === lastActiveId) return;
    lastActiveId = a;
    const b = $('turnBanner');
    b.textContent = a === 'player' ? '你的回合' : '敌方回合';
    b.className = 'turn-banner show ' + (a === 'player' ? 'p' : 'e');
    clearTimeout(UI.bannerTimer);
    UI.bannerTimer = setTimeout(() => b.classList.remove('show'), 1250);
    SFX.turn();
  }

  /* ============================================================
   *  UI 状态
   * ============================================================ */
  const UI = {
    game: null,
    faction: null,
    enemyPick: 'random',
    diff: 'normal',
    sel: null,
    aiBusy: false,
    aiDelay: 2000,
    speedIdx: 0,
    topbarScaleIdx: 1,
    spaceHeld: false,
    logOpen: true,
    discardMode: false,
    autoMode: false,
    forceFirstSide: null,
    hintTimer: 0,
    targets: { deploy: new Set(), moves: new Set(), attacks: new Set(), swaps: new Map(), hq: false },
    pendingTargets: new Set(),
    engineerSubOpt: null,
    tutStats: { deployRifle: 0, swap: 0, selTypes: {}, research: 0, airsup: 0, sluggish: 0, snipe: 0, suppress: 0, undo: 0, tactic: 0, discard: 0, strive: 0, reload: 0, atgun: 0 },
    tutCleared: false,
    isMobile: false,
    intelCollapsed: false,
    splashActive: false,
    activeCampaign: null,
    rects: {},
    lastRender: 0
  };
  window.UI = UI;
  UI.I18N = I18N;
  UI.BGM = BGM;
  UI.SPLASH_BGM = SPLASH_BGM;
  UI.FACTION_MUSIC = FACTION_MUSIC;
  UI.MEDALS = MEDALS;
  UI.render = render;
  UI.setSel = setSel;

  const SPEED_PRESETS = [
    { label: '2.0s', delay: 2000 },
    { label: '1.2s', delay: 1200 },
    { label: '0.4s', delay: 400 }
  ];
  const TOPBAR_SCALES = [0.9, 1, 1.1];

  function applyTopbarScale() {
    const scale = TOPBAR_SCALES[UI.topbarScaleIdx] || 1;
    const game = $('game');
    if (game) game.style.setProperty('--tb-scale', scale);
    const btn = $('btnTopFont');
    if (btn) {
      btn.textContent = 'A';
      btn.title = '顶部字号：' + Math.round(scale * 100) + '%（点击切换 90% / 100% / 110%）';
    }
  }

  /* 开始界面：十阵营轮播 + 意大利开场音乐 + 任意键 / 点击进入 */
  function initSplash() {
    const el = $('splash');
    if (!el) return;
    const q = new URLSearchParams(location.search);
    const resEl = $('splashResolution');
    const slidesBox = $('splashSlides');
    const tagEl = $('splashFactionTag');
    const factionOrder = D.FACTION_ORDER.slice();
    let dismissed = false;
    let hideTimer = null;
    let carouselTimer = null;
    let slideIndex = Math.max(0, factionOrder.indexOf('italy'));
    // 首次启动默认意大利；之后沿用本地记录的主菜单军乐选择
    const savedPrefs = PREFS.load();
    if (savedPrefs.menuBgmFaction && BGM.files[savedPrefs.menuBgmFaction]) {
      SPLASH_BGM.faction = savedPrefs.menuBgmFaction;
    }

    if (slidesBox && !slidesBox.children.length) {
      slidesBox.innerHTML = factionOrder.map(id =>
        `<div class="splash-slide" data-splash-faction="${id}" style="background-image:url('${SPLASH_BACKGROUNDS[id] || SPLASH_BACKGROUNDS.italy}')"></div>`
      ).join('');
    }
    const slideEls = slidesBox ? Array.from(slidesBox.querySelectorAll('.splash-slide')) : [];

    const updateResolution = () => {
      if (!resEl) return;
      resEl.textContent = '当前屏幕 ' + (screen.width || '—') + ' × ' + (screen.height || '—') +
        ' · 窗口 ' + innerWidth + ' × ' + innerHeight;
    };
    const setSlide = index => {
      if (!factionOrder.length) return;
      slideIndex = ((index % factionOrder.length) + factionOrder.length) % factionOrder.length;
      slideEls.forEach((node, i) => node.classList.toggle('active', i === slideIndex));
      if (tagEl) tagEl.textContent = (FACTION_EN[factionOrder[slideIndex]] || factionOrder[slideIndex].toUpperCase()) + ' · 1939—1945';
    };
    const startCarousel = () => {
      clearInterval(carouselTimer);
      carouselTimer = setInterval(() => setSlide(slideIndex + 1), 5000);
    };
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      clearInterval(carouselTimer);
      clearTimeout(hideTimer);
      document.removeEventListener('keydown', onKey, true);
      el.removeEventListener('pointerdown', onPointer);
      el.classList.add('splash-out');
      hideTimer = setTimeout(() => el.classList.add('hidden'), 380);
      UI.splashActive = false;
      // 开场音乐延续到主菜单：正在播放的音频直接交给 BGM 接管，避免重新起播
      const chosen = SPLASH_BGM.faction;
      const liveAudio = SPLASH_BGM.detach();
      if (BGM) {
        BGM.menuFaction = chosen;
        const menuSel = $('menuBgmSelect');
        if (menuSel) menuSel.value = chosen;
        PREFS.save({ menuBgmFaction: chosen });
        if (liveAudio && !liveAudio.paused) {
          BGM.adopt(liveAudio, chosen, 'menu');
        } else {
          if (liveAudio) { try { liveAudio.pause(); liveAudio.currentTime = 0; } catch (e) { } }
          BGM.startMenu();
        }
      }
    };
    const onKey = e => {
      if (e.repeat) return;
      if (e.target && e.target.closest && e.target.closest('.splash-music')) return;
      dismiss();
    };
    const onPointer = e => {
      if (e.target && e.target.closest && e.target.closest('.splash-music')) return;
      dismiss();
    };
    const show = () => {
      if (!el) return;
      dismissed = false;
      clearTimeout(hideTimer);
      UI.splashActive = true;
      el.classList.remove('hidden', 'splash-out');
      setSlide(slideIndex);
      startCarousel();
      document.addEventListener('keydown', onKey, true);
      el.addEventListener('pointerdown', onPointer);
      // 从主菜单返回标题页时沿用当前主菜单军乐，首次进入则保持默认意大利曲目
      if (BGM && BGM.audio && BGM.menuFaction && BGM.files[BGM.menuFaction]) {
        SPLASH_BGM.faction = BGM.menuFaction;
      }
      updateSplashMusicButton();
      if (BGM && BGM.stop) BGM.stop();
      SPLASH_BGM.start();
    };

    updateResolution();
    window.addEventListener('resize', updateResolution);
    UI.dismissSplash = dismiss;
    UI.showSplash = show;

    const musicBtn = $('btnSplashMusic');
    if (musicBtn) {
      musicBtn.addEventListener('pointerdown', e => e.stopPropagation());
      musicBtn.addEventListener('click', e => { e.stopPropagation(); SPLASH_BGM.toggle(); });
    }
    const musicVol = $('splashMusicVol');
    if (musicVol) {
      musicVol.addEventListener('pointerdown', e => e.stopPropagation());
      musicVol.addEventListener('input', () => SPLASH_BGM.setVolume(Number(musicVol.value) / 100));
    }
    const musicSel = $('splashMusicSelect');
    if (musicSel) {
      musicSel.addEventListener('pointerdown', e => e.stopPropagation());
      musicSel.addEventListener('change', () => {
        SPLASH_BGM.setFaction(musicSel.value);
        BGM.menuFaction = SPLASH_BGM.faction;
        const menuSel = $('menuBgmSelect');
        if (menuSel) menuSel.value = BGM.menuFaction;
        PREFS.save({ menuBgmFaction: BGM.menuFaction });
      });
    }
    const musicPanel = $('splashMusic');
    if (musicPanel) musicPanel.addEventListener('pointerdown', e => e.stopPropagation());
    updateSplashMusicButton();

    if (q.get('auto') || q.get('nosplash') === '1') {
      dismissed = true;
      el.classList.add('hidden');
      UI.splashActive = false;
      return;
    }
    show();
  }

  /* ============================================================
   *  移动端检测（正式版 1.8）
   *  桌面端与移动端为两套 UI：移动端仅支持横屏，使用 body.mobile-ui 隔离样式
   * ============================================================ */
  function detectMobile() {
    try {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const narrow = window.matchMedia('(max-width: 1100px)').matches;
      const veryNarrow = window.matchMedia('(max-width: 760px)').matches;
      return (coarse && narrow) || veryNarrow;
    } catch (e) {
      return false;
    }
  }

  function updateMobileMode() {
    const was = UI.isMobile;
    UI.isMobile = detectMobile();
    if (document.body) document.body.classList.toggle('mobile-ui', UI.isMobile);
    if (UI.isMobile !== was) {
      // 移动端：左侧情报栏默认收起；切回桌面端则恢复展开
      UI.intelCollapsed = UI.isMobile;
      if (UI.game) {
        applyIntelCollapse();
        renderHand();
        renderInspector();
      }
    }
  }

  function applyIntelCollapse() {
    const game = $('game');
    const side = $('sideIntel');
    const btn = $('btnIntelToggle');
    if (game) game.classList.toggle('intel-collapsed', UI.intelCollapsed);
    if (side) side.classList.toggle('is-collapsed', UI.intelCollapsed);
    if (btn) {
      btn.textContent = UI.intelCollapsed ? '▶' : '◀';
      btn.title = UI.intelCollapsed ? '展开左侧信息框' : '收起左侧信息框';
    }
    requestAnimationFrame(updateBoardCell);
  }

  function sleep(ms) {
    return new Promise(resolve => {
      const start = Date.now();
      const tick = () => {
        if (Date.now() - start >= Math.min(ms, UI.spaceHeld ? 180 : UI.aiDelay)) { resolve(); return; }
        if (Date.now() - start >= ms) { resolve(); return; }
        setTimeout(tick, 30);
      };
      tick();
    });
  }

  function applySpeedLabel() {
    const p = SPEED_PRESETS[UI.speedIdx] || SPEED_PRESETS[0];
    UI.aiDelay = p.delay;
    const btn = $('btnSpeed');
    if (btn) btn.textContent = p.label;
  }

  function loadPrefs() {
    const p = PREFS.load();
    BGM.menuFaction = (p.menuBgmFaction && BGM.files[p.menuBgmFaction]) ? p.menuBgmFaction : 'white_eagle';
    const menuSel = $('menuBgmSelect');
    if (menuSel) menuSel.value = BGM.menuFaction;
    if (p.bgmEnabled === false) { BGM.enabled = false; const b = $('btnBgm'); if (b) b.classList.add('off'); }
    const menuBgmBtn = $('btnMenuBgm');
    if (menuBgmBtn && !BGM.enabled) menuBgmBtn.classList.add('off');
    if (typeof p.bgmVol === 'number') {
      BGM.setVolume(p.bgmVol);
    }
    if (p.sfxEnabled === false) {
      SFX.enabled = false;
      const b = $('btnSound'); if (b) { b.textContent = '✕'; b.classList.add('off'); }
    }
    if (typeof p.sfxVol === 'number') {
      SFX.setVolume(p.sfxVol);
      const el = $('sfxVol'); if (el) el.value = Math.round(p.sfxVol * 100);
    }
    if (p.voiceEnabled === false) {
      VOICE.enabled = false;
      const b = $('btnVoice'); if (b) b.classList.add('off');
    }
    if (typeof p.speedIdx === 'number' && SPEED_PRESETS[p.speedIdx]) UI.speedIdx = p.speedIdx;
    if (typeof p.topbarScaleIdx === 'number' && TOPBAR_SCALES[p.topbarScaleIdx]) UI.topbarScaleIdx = p.topbarScaleIdx;
    applySpeedLabel();
    applyTopbarScale();
    I18N.apply(p.lang === 'zh-TW' ? 'zh-TW' : 'zh-CN');
    if (UI.splashActive) {
      SPLASH_BGM.setVolume(BGM.volume);
      updateSplashMusicButton();
    } else {
      BGM.startMenu();
    }
  }

  /* ============================================================
   *  主菜单 · 实时阵营简报
   * ============================================================ */
  function renderFactionPreview(id) {
    const box = $('factionPreview');
    if (!box || !D.FACTIONS[id]) return;
    const f = D.FACTIONS[id];
    const rifle = D.buildCard(id, 'rifle');
    const projs = D.getResearchProjects(id);
    const rifleTags = (rifle.tags || []).filter(t => KEY[t]).map(t => '【' + KEY[t].n + '】').join(' ');
    box.innerHTML = `
      <div class="dos-head" style="--fc:${f.accent}">
        <div class="dos-hq-art">${hqArt(id)}</div>
        <div>
          <div class="dos-title" style="color:${f.accent}">${f.name} · ${f.country}</div>
          <div class="dos-sub">${blocName(id)} · 专属总部：${f.hqName}（耐久 ${Engine.HQ_HP}）</div>
        </div>
      </div>
      <div>
        <div class="dos-sec">开局 0F 填线步兵</div>
        <div class="dos-rifle">${KW(`<b>${rifle.name}</b> · 0F · 攻 ${rifle.atk} / 防 ${rifle.def} / 油 ${rifle.fuel}${rifleTags ? ' · ' + rifleTags : ''}<br>${f.passive.name}：${f.passive.desc}`)}</div>
        ${f.aid ? `<div class="dos-aid">【盟友援助】开局可从${blocName(id)}其他国家中选择 1 个援助国（敌方会获知该情报）；拥有【租借】的单位部署时，从援助国同类兵种中随机征调 3 张，选择 1 张加入手牌。</div>` : ''}
      </div>
      <div>
        <div class="dos-sec">牌局科技研发树（4P / 8P / 12P / 16P）</div>
        <div class="dos-rd-list">
          ${projs.map(c => {
            const st = c.cat === 'navy' ? `${c.cost}F 海军支援` : `${c.cost}F · 攻${c.atk} 防${c.def} 油${c.fuel}`;
            const tgs = (c.tags || []).filter(t => KEY[t]).map(t => '【' + KEY[t].n + '】').join(' ');
            return `<div class="dos-rd-item">
              <div class="dos-rd-p">${c.pCost}P</div>
              <div class="dos-rd-info">
                <b>${c.name}</b>
                <span>${st}${tgs ? ' · ' + tgs : ''}${c.desc ? '<br>' + KW(c.desc) : ''}</span>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div>
        <div class="dos-sec">开局战术卡 · 三选一（每局发动 1 次）</div>
        <div class="dos-rd-list">
          ${(D.TACTICS[id] || []).map(t => `<div class="dos-rd-item">
            <div class="dos-rd-p">${t.icon}</div>
            <div class="dos-rd-info"><b>${t.name}</b><span>${KW(t.desc)}</span></div>
          </div>`).join('')}
        </div>
        <div class="dos-sec" style="margin-top:8px">开局将领卡 · 三选一（全局持续生效）</div>
        <div class="dos-rd-list">
          ${(D.GENERALS[id] || []).map(t => `<div class="dos-rd-item">
            <div class="dos-rd-p">${t.icon}</div>
            <div class="dos-rd-info"><b>${t.name} · ${t.title}</b><span>${KW(t.desc)}</span></div>
          </div>`).join('')}
        </div>
      </div>`;
  }

  /* ============================================================
   *  阵营选择 · 牌库阅览
   * ============================================================ */
  function deckCardTile(card, countText) {
    const tags = (card.tags || []).filter(t => KEY[t]).map(t => '【' + KEY[t].n + '】');
    const stat = card.cat === 'navy'
      ? `${card.cost}F · 海军`
      : `${card.cost}F · ${card.atk}-${card.def}-${card.fuel}`;
    const desc = card.cat === 'navy' && card.desc ? card.desc : '';
    return `<div class="deck-tile-wrap">
      <div class="deck-tile-frame">
        ${cardHTML(card, { hand: true, extra: 'deck-tile' })}
        <span class="deck-count">${countText}</span>
      </div>
      <div class="deck-tile-kw"><b>${stat}</b><span>${tags.length ? KW(tags.join(' · ')) : '无特殊词条'}${desc ? (tags.length ? ' · ' : '') + KW(desc) : ''}</span></div>
    </div>`;
  }

  function deckViewHTML(fid, kwFilter) {
    const f = D.FACTIONS[fid];
    const deck = D.buildDeck(fid);
    const groups = new Map();
    deck.forEach(card => {
      const key = card.typeId + (card.tags.indexOf('ambush') >= 0 ? '|ambush' : '|base');
      if (!groups.has(key)) groups.set(key, { card, count: 0 });
      groups.get(key).count++;
    });
    const catOrder = ['infantry', 'armor', 'mobinf', 'artillery', 'air', 'navy'];
    const deckGroups = [...groups.values()].sort((a, b) => {
      const ca = catOrder.indexOf(a.card.cat), cb = catOrder.indexOf(b.card.cat);
      return ca - cb || a.card.cost - b.card.cost || a.card.name.localeCompare(b.card.name, 'zh') ||
        (a.card.tags.indexOf('ambush') >= 0 ? 1 : 0) - (b.card.tags.indexOf('ambush') >= 0 ? 1 : 0);
    });
    // 按词条筛选：统计牌库中出现的全部词条张数
    const kwCounts = new Map();
    deckGroups.forEach(g => {
      (g.card.tags || []).forEach(t => {
        if (KEY[t]) kwCounts.set(t, (kwCounts.get(t) || 0) + g.count);
      });
    });
    const kwList = [...kwCounts.keys()].sort((a, b) => kwCounts.get(b) - kwCounts.get(a));
    const activeKw = kwFilter && kwCounts.has(kwFilter) ? kwFilter : '';
    const shownGroups = activeKw ? deckGroups.filter(g => (g.card.tags || []).indexOf(activeKw) >= 0) : deckGroups;
    const shownTotal = shownGroups.reduce((s, g) => s + g.count, 0);
    const kwChips = `<div class="deck-kw-filter">
      <span class="dkf-label">按词条筛选</span>
      <button class="deck-kw-chip ${activeKw ? '' : 'active'}" data-deck-kw="">全部<em>${D.DECK_SIZE}</em></button>
      ${kwList.map(k => `<button class="deck-kw-chip ${activeKw === k ? 'active' : ''}" data-deck-kw="${k}">${KEY[k].n}<em>${kwCounts.get(k)}</em></button>`).join('')}
    </div>`;
    const rifle = D.buildCard(fid, 'rifle');
    const strike = D.buildCard(fid, 'navystrike');
    const engineer = D.buildCard(fid, 'engineer');
    const research = D.getResearchProjects(fid);
    const tactics = D.TACTICS[fid] || [];
    const generals = D.GENERALS[fid] || [];
    const tabs = D.FACTION_ORDER.map(id => {
      const ff = D.FACTIONS[id];
      return `<button data-deck-faction="${id}" class="${id === fid ? 'active' : ''}" style="--fc:${ff.accent}">${ff.name}<span>${ff.code}</span></button>`;
    }).join('');
    return `<div class="deck-view">
      <div class="deck-tabs">${tabs}</div>
      <div class="deck-summary" style="--fc:${f.accent}">
        <div class="deck-summary-main">
          <b>${f.name} · ${f.country}${blocName(fid) ? ' · ' + blocName(fid) : ''}</b>
          <span>${f.passive.name}：${KW(f.passive.desc)}</span>
          ${f.aid ? '<span>【盟友援助】开局选定同阵营别援助国；【租借】单位部署时征调其同类兵种 3 选 1。</span>' : ''}
        </div>
        <div class="deck-summary-stats">
          <span>特色牌库 <b>${D.DECK_SIZE}</b> 张</span>
          <span>0F 填线 <b>上限6</b></span>
          <span>研发王牌 <b>${research.length}</b> 张</span>
          <span>战术 / 将领 <b>各3</b> 张</span>
        </div>
      </div>
      ${kwChips}
      <p class="deck-note">牌库按「兵种 × 是否拥有伏击」汇总（数字为张数），各阵营已按短板定向补牌并固定为 ${D.DECK_SIZE} 张。点击上方词条可只看拥有该词条的卡牌。<b>狙击小组必定拥有【伏击】</b>；突击步兵与精锐步兵约半数卡牌拥有【伏击】（每名单位仅首次被攻击时触发一次）。0F 填线步兵每回合补充，不计入 ${D.DECK_SIZE} 张特色牌库；每 3 个己方回合额外配发 1 张工程兵。重型坦克与研发装甲单位必定携带【伪装迷彩】。</p>
      <h3 class="deck-sec-title">开局 0F 填线步兵</h3>
      <div class="deck-grid">${deckCardTile(rifle, '补给')}</div>
      <h3 class="deck-sec-title">工程兵 · 每 3 个己方回合配发</h3>
      <div class="deck-grid">${deckCardTile(engineer, '周期')}</div>
      <h3 class="deck-sec-title">海军歼灭指令 · 每 4 个己方回合配发</h3>
      <div class="deck-grid">${deckCardTile(strike, '周期')}</div>
      <h3 class="deck-sec-title">特色牌库 · ${D.DECK_SIZE} 张${activeKw ? ` · 已筛选「${KEY[activeKw].n}」${shownTotal} 张` : ''}</h3>
      ${shownGroups.length ? `<div class="deck-grid">${shownGroups.map(g => deckCardTile(g.card, '×' + g.count)).join('')}</div>`
        : '<p class="deck-note">该阵营牌库中没有拥有此词条的卡牌。</p>'}
      <h3 class="deck-sec-title">阵营研发王牌 · ${research.length} 张（4P / 8P / 12P / 16P）</h3>
      <div class="deck-grid">${research.map(c => deckCardTile(c, '×1')).join('')}</div>
      <h3 class="deck-sec-title">开局战术卡 · 三选一（不占手牌 / 每局 1 次）</h3>
      <div class="tactic-deck-list">${tactics.map(t => `
        <div class="tactic-deck-item">
          <span class="tdi-icon">${t.icon}</span>
          <div><b>${t.name}</b><span>${KW(t.desc)}</span></div>
        </div>`).join('')}</div>
      <h3 class="deck-sec-title">开局将领卡 · 三选一（不占手牌 / 全局持续生效）</h3>
      <div class="tactic-deck-list">${generals.map(t => `
        <div class="tactic-deck-item">
          <span class="tdi-icon">${t.icon}</span>
          <div><b>${t.name} · ${t.title}</b><span>${t.tag}：${KW(t.desc)}</span></div>
        </div>`).join('')}</div>
    </div>`;
  }

  function openDeckModal(fid) {
    let cur = D.FACTIONS[fid] ? fid : (UI.faction || 'eagle');
    let kwFilter = '';
    const rerender = () => { $('modalBody').innerHTML = deckViewHTML(cur, kwFilter); };
    openModal({
      title: '牌 库 阅 览 · DECK INSPECTOR',
      body: deckViewHTML(cur, kwFilter),
      foot: '<button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onBodyClick: (e) => {
        const kwBtn = e.target.closest('[data-deck-kw]');
        if (kwBtn) {
          kwFilter = kwBtn.dataset.deckKw || '';
          rerender();
          // 筛选后直接滚动到牌库列表，避免结果落在首屏之外
          const mb = $('modalBody');
          const title = [...mb.querySelectorAll('.deck-sec-title')].find(x => x.textContent.startsWith('特色牌库'));
          if (title) {
            mb.scrollTop = title.getBoundingClientRect().top - mb.getBoundingClientRect().top + mb.scrollTop - 8;
          }
          return;
        }
        const tab = e.target.closest('[data-deck-faction]');
        if (!tab) return;
        cur = tab.dataset.deckFaction;
        kwFilter = '';
        rerender();
        $('modalBody').scrollTop = 0;
      },
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }

  function buildMenu() {
    const grid = $('factionGrid');
    const factionCardHTML = id => {
      const f = D.FACTIONS[id];
      const bloc = blocName(id);
      return `<div class="faction-card" role="button" tabindex="0" data-faction="${id}" style="--fc:${f.accent}">
        <div class="fc-top">
          <span class="fc-emblem">${factionEmblem(id)}</span>
          <div>
            <div class="fc-name" style="color:${f.accent}">${f.name}</div>
            <div class="fc-country">${bloc ? bloc + ' · ' : ''}${f.country} · ${f.hqName}</div>
          </div>
          <span class="fc-style">${f.style}</span>
        </div>
        <div class="fc-desc">${KW(f.desc)}</div>
        ${f.aid ? '<div class="fc-aid">盟友援助：开局选定同阵营别援助国，【租借】单位可征调其装备</div>' : ''}
        <div class="fc-bottom">
          <div class="fc-passive"><b>${f.passive.name}</b>${KW(f.passive.desc)}</div>
          <button class="fc-deck-btn" data-deck="${id}" title="查阅${f.name}全部卡牌">牌库阅览</button>
        </div>
      </div>`;
    };
    // 阵营选择：轴心国、同盟国各占一列，按阵营别分组排布
    grid.innerHTML = Object.keys(D.BLOCS).map(key => {
      const bloc = D.BLOCS[key];
      return `<div class="bloc-col bloc-${key}">
        <div class="bloc-head">
          <b class="bloc-name">${bloc.name}</b>
          <span class="bloc-sub">${key === 'axis' ? 'AXIS' : 'ALLIES'} · ${bloc.factions.length} 国</span>
        </div>
        <div class="bloc-list">${bloc.factions.map(factionCardHTML).join('')}</div>
      </div>`;
    }).join('');

    // 移动端阵营下拉框：按轴心国 / 同盟国分组
    const mobileSelect = $('mobileFactionSelect');
    if (mobileSelect) {
      const groups = Object.keys(D.BLOCS).map(key => {
        const bloc = D.BLOCS[key];
        return `<optgroup label="${bloc.name} · ${key === 'axis' ? 'AXIS' : 'ALLIES'}">${bloc.factions.map(fid => {
          const f = D.FACTIONS[fid];
          return `<option value="${fid}">${f.name} · ${f.country}</option>`;
        }).join('')}</optgroup>`;
      }).join('');
      mobileSelect.innerHTML = '<option value="">选择阵营 · FACTION</option>' + groups;
      mobileSelect.addEventListener('change', () => {
        const fid = mobileSelect.value;
        if (!D.FACTIONS[fid]) return;
        selectFaction(fid);
        mobileSelect.blur();
      });
    }

    function selectFaction(fid) {
      if (!D.FACTIONS[fid]) return;
      UI.faction = fid;
      grid.querySelectorAll('.faction-card').forEach(b => b.classList.toggle('selected', b.dataset.faction === fid));
      $('menu').setAttribute('data-preview-faction', fid);
      renderFactionPreview(fid);
      const startBtn = $('btnStart');
      startBtn.disabled = false;
      startBtn.textContent = '以 ' + D.FACTIONS[fid].name + ' 部署开战';
      if (mobileSelect) mobileSelect.value = fid;
    }

    grid.querySelectorAll('.faction-card').forEach(card => {
      const select = () => selectFaction(card.dataset.faction);
      card.addEventListener('click', (e) => {
        const deckBtn = e.target.closest('[data-deck]');
        if (deckBtn) { openDeckModal(deckBtn.dataset.deck); return; }
        select();
      });
      card.addEventListener('keydown', (e) => {
        if (e.target !== card) return;
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        select();
      });
    });

    document.querySelectorAll('#diffGroup button').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('#diffGroup button').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        UI.diff = b.dataset.diff;
      });
    });

    $('btnStart').addEventListener('click', () => {
      if (!UI.autoMode && D.hasAidMechanic(UI.faction)) {
        openAidSelect((aid) => startGame(null, aid));
      } else {
        startGame();
      }
    });
    $('btnRulesMenu').addEventListener('click', () => openRules());
    const musicIntroBtn = $('btnMusicIntro');
    if (musicIntroBtn) musicIntroBtn.addEventListener('click', openMusicIntroModal);
    const deckViewBtn = $('btnDeckView');
    if (deckViewBtn) deckViewBtn.addEventListener('click', () => openDeckModal(UI.faction || 'eagle'));
    const tutBtn = $('btnTutorial');
    if (tutBtn) tutBtn.addEventListener('click', startTutorial);
    const campBtn = $('btnCampaigns');
    if (campBtn) campBtn.addEventListener('click', openCampaignPage);
    const campBack = $('btnCampaignBack');
    if (campBack) campBack.addEventListener('click', closeCampaignPage);
    const campStart = $('btnCampaignStart');
    if (campStart) campStart.addEventListener('click', startSelectedCampaign);
    const statsBtn = $('btnStats');
    if (statsBtn) statsBtn.addEventListener('click', openStatsModal);
    const titleBtn = $('btnTitlePage');
    if (titleBtn) titleBtn.addEventListener('click', () => {
      if (UI.showSplash) UI.showSplash();
    });
    // 移动端主菜单功能按钮组（与桌面端顶部按钮一一对应）
    document.querySelectorAll('[data-mobile-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        switch (btn.dataset.mobileAction) {
          case 'tutorial': startTutorial(); break;
          case 'campaigns': openCampaignPage(); break;
          case 'stats': openStatsModal(); break;
          case 'rules': openRules(); break;
          case 'music': openMusicIntroModal(); break;
          case 'title': if (UI.showSplash) UI.showSplash(); break;
          case 'deck': openDeckModal(UI.faction || 'eagle'); break;
          default: break;
        }
      });
    });
    const enemySel = $('enemySelect');
    if (enemySel) enemySel.addEventListener('change', () => { UI.enemyPick = enemySel.value; });
    document.querySelectorAll('#langGroup [data-lang]').forEach(btn => {
      btn.addEventListener('click', () => {
        const lang = btn.dataset.lang === 'zh-TW' ? 'zh-TW' : 'zh-CN';
        if (lang === I18N.lang) return;
        PREFS.save({ lang });
        if (lang === 'zh-CN') { location.reload(); return; }
        I18N.apply('zh-TW');
      });
    });
  }

  /* ============================================================
   *  四大历史经典战役剧本 & 本地战绩面板
   * ============================================================ */
  /* 剧本初始化辅助：生成指定名称/属性的战场单位与整备手牌 */
  function campSpawn(g, side, typeId, row, idx, opts) {
    opts = opts || {};
    const card = D.buildCard(g.S(side).faction, typeId);
    if (opts.name) card.name = opts.name;
    if (opts.atk != null) card.atk = opts.atk;
    if (opts.def != null) { card.def = opts.def; card.maxDef = opts.def; }
    if (opts.tags) card.tags = opts.tags.slice();
    const u = g.makeUnit(side, card);
    u.ready = opts.ready !== false;
    if (opts.elite) { u.elite = true; u.name = '精锐·' + u.name; }
    if (opts.target) u.campaignTarget = true;
    if (opts.protect) u.campaignProtected = true;
    g.placeUnit(u, side, row, idx);
    return u;
  }

  function campHand(g, side, entries) {
    const S = g.S(side);
    S.hand = [];
    // 重置为完整 60 张牌库，再从牌库中移除剧本精选手牌，保证手牌 + 牌库仍为 60 张
    S.deck = D.buildDeck(S.faction);
    S.deck.forEach(c => g.prepareCard(side, c));
    entries.forEach(entry => {
      const typeId = entry[0], count = entry[1] || 1;
      for (let i = 0; i < count; i++) {
        const card = D.buildCard(S.faction, typeId);
        card.uid = g.newUid();
        g.prepareCard(side, card);
        S.hand.push(card);
        const di = S.deck.findIndex(c => c.typeId === typeId);
        if (di >= 0) S.deck.splice(di, 1);
      }
    });
  }

  const CAMPAIGNS = [
    {
      id: 'france', title: '法兰西战役', era: '1940 · 西欧',
      subtitle: '镰刀闪击',
      playerFaction: 'eagle', enemyFaction: 'lion',
      desc: '装甲集群穿越阿登，撕开盟军防线。你必须在英法联军完成重整前击穿魏刚防线，并保住装甲矛头的后勤枢纽。',
      brief: '开局拥有 6 张精选手牌、10F 与 4P；敌军防线由 4 个标记守备单位构成。',
      maxTurns: 8,
      objectives: [
        { type: 'destroy_targets', label: '消灭 4 个盟军防线守备单位' },
        { type: 'hold', turns: 6, label: '坚守至第 6 个己方回合' },
        { type: 'survive_hq', amount: 20, label: '结束时我方总部耐久 ≥ 20' }
      ],
      bonus: [{ type: 'hq_damage', amount: 12, label: '额外：对敌方总部造成 12 点伤害' }],
      setup(g) {
        g.S('player').f = 10; g.S('player').p = 4;
        campHand(g, 'player', [['mtank', 2], ['ltank', 1], ['bomber', 1], ['commando', 1], ['atgun', 1]]);
        campSpawn(g, 'player', 'mtank', 'front', 1, { ready: false });
        campSpawn(g, 'player', 'ltank', 'front', 2, { ready: false });
        campSpawn(g, 'player', 'atgun', 'hq', 1);
        campSpawn(g, 'enemy', 'rifle', 'front', 1, { name: '魏刚防线守备队', def: 5, target: true });
        campSpawn(g, 'enemy', 'rifle', 'front', 2, { name: '魏刚防线守备队', def: 5, target: true });
        campSpawn(g, 'enemy', 'atgun', 'hq', 2, { name: '盟军反坦克炮阵地', target: true });
        campSpawn(g, 'enemy', 'aagun', 'hq', 5, { name: '盟军高炮阵地', target: true });
        campSpawn(g, 'enemy', 'mech', 'reserve', 3, { name: '英军装甲预备队', def: 7 });
        campHand(g, 'enemy', [['rifle', 2], ['mech', 2], ['atgun', 1], ['aagun', 1]]);
      }
    },
    {
      id: 'britain', title: '不列颠空战', era: '1940 · 英吉利海峡',
      subtitle: '鹰日行动',
      playerFaction: 'lion', enemyFaction: 'eagle',
      desc: '德国空军大举来袭，雷达站与伦敦防空网是最后屏障。击落德军轰炸机群，并保护雷达站不被摧毁。',
      brief: '开局拥有 6 张精选手牌、8F 与 5P；雷达站（防空炮）被标记为保护目标。',
      maxTurns: 8,
      objectives: [
        { type: 'destroy_targets', label: '击落 3 个德军空袭编队' },
        { type: 'protect', label: '保护雷达站存活至第 6 个己方回合' },
        { type: 'hold', turns: 6, label: '坚守至第 6 个己方回合' }
      ],
      bonus: [{ type: 'kill_count', count: 6, label: '额外：本局累计击毁 6 个敌方单位' }],
      setup(g) {
        g.S('player').f = 8; g.S('player').p = 5;
        campHand(g, 'player', [['fighter', 2], ['interceptor', 1], ['support', 1], ['aagun', 1], ['engineer', 1]]);
        campSpawn(g, 'player', 'fighter', 'hq', 0, { ready: false });
        campSpawn(g, 'player', 'interceptor', 'hq', 1, { ready: false });
        campSpawn(g, 'player', 'aagun', 'hq', 2, { name: '伦敦雷达站', protect: true });
        campSpawn(g, 'enemy', 'bomber', 'hq', 0, { name: 'KG 55 轰炸机编队', target: true });
        campSpawn(g, 'enemy', 'bomber', 'hq', 1, { name: 'KG 2 轰炸机编队', def: 6, target: true });
        campSpawn(g, 'enemy', 'hunter', 'hq', 2, { name: 'StG 77 俯冲编队', target: true });
        campSpawn(g, 'enemy', 'fighter', 'hq', 3, { name: 'JG 26 护航机群', def: 5 });
        campHand(g, 'enemy', [['fighter', 2], ['bomber', 1], ['hunter', 1], ['aagun', 1]]);
      }
    },
    {
      id: 'barbarossa', title: '巴巴罗萨行动', era: '1941 · 东线',
      subtitle: '向莫斯科推进',
      playerFaction: 'eagle', enemyFaction: 'bear',
      desc: '中央集团军群必须在冬季到来前突破斯摩棱斯克。苏军纵深防线层层设防，你的补给线正在拉长。',
      brief: '开局拥有 7 张精选手牌、9F 与 3P；需要以装甲楔入敌军预备线。',
      maxTurns: 9,
      objectives: [
        { type: 'breakthrough', count: 1, label: '将至少 1 个我方单位突入敌方预备线' },
        { type: 'destroy_targets', label: '消灭 3 个苏军阻击阵地' },
        { type: 'hold', turns: 7, label: '在第 7 个己方回合前完成突破' }
      ],
      bonus: [{ type: 'kill_count', count: 8, label: '额外：累计消灭 8 个苏军单位' }],
      setup(g) {
        g.S('player').f = 9; g.S('player').p = 3;
        campHand(g, 'player', [['mtank', 2], ['mob', 2], ['elite', 1], ['bomber', 1], ['engineer', 1]]);
        campSpawn(g, 'player', 'mtank', 'front', 0, { ready: false });
        campSpawn(g, 'player', 'mob', 'front', 1, { ready: false });
        campSpawn(g, 'player', 'elite', 'reserve', 2, { ready: false });
        campSpawn(g, 'enemy', 'rifle', 'front', 0, { name: '苏军第 13 集团军阻击阵地', def: 4, target: true });
        campSpawn(g, 'enemy', 'hmg', 'front', 1, { name: '苏军机枪堡', def: 6, target: true });
        campSpawn(g, 'enemy', 'atgun', 'hq', 2, { name: '苏军反坦克炮群', target: true });
        campSpawn(g, 'enemy', 'mtank', 'reserve', 2, { name: '苏军 T-34 预备队' });
        campSpawn(g, 'enemy', 'rifle', 'reserve', 3);
        campHand(g, 'enemy', [['rifle', 2], ['mtank', 1], ['atgun', 1], ['hmg', 1]]);
      }
    },
    {
      id: 'midway', title: '中途岛海战', era: '1942 · 太平洋',
      subtitle: '决定太平洋命运的五分钟',
      playerFaction: 'white_eagle', enemyFaction: 'sakura',
      desc: '美军航母编队伏击南云机动部队。击沉日军航母，同时确保我方舰队旗舰不被击沉。',
      brief: '开局拥有 6 张精选手牌、10F 与 6P；敌方 3 艘航母为标记目标。',
      maxTurns: 7,
      objectives: [
        { type: 'destroy_targets', label: '击沉 3 艘日军航母' },
        { type: 'protect', label: '保护企业号航母存活' },
        { type: 'hold', turns: 5, label: '坚守至第 5 个己方回合' }
      ],
      bonus: [{ type: 'kill_count', count: 7, label: '额外：累计击毁 7 个敌方单位' }],
      setup(g) {
        g.S('player').f = 10; g.S('player').p = 6;
        campHand(g, 'player', [['hunter', 2], ['fighter', 1], ['bomber', 1], ['navy4', 1], ['navyaa', 1]]);
        const cv = campSpawn(g, 'player', 'navyshell', 'navy', 0, { name: '企业号航母', protect: true });
        cv.def = 9; cv.maxDef = 9;
        campSpawn(g, 'player', 'fighter', 'hq', 0, { ready: false });
        campSpawn(g, 'player', 'fighter', 'hq', 1, { ready: false });
        campSpawn(g, 'enemy', 'navyshell', 'navy', 0, { name: '赤城号航母', target: true });
        campSpawn(g, 'enemy', 'navyshell', 'navy', 1, { name: '加贺号航母', target: true });
        campSpawn(g, 'enemy', 'navyshell', 'navy', 2, { name: '苍龙号航母', def: 6, target: true });
        campSpawn(g, 'enemy', 'fighter', 'hq', 0, { name: '零式直掩队' });
        campHand(g, 'enemy', [['fighter', 2], ['hunter', 1], ['navyaa', 1]]);
      }
    },
    {
      id: 'stalingrad', title: '斯大林格勒保卫战', era: '1942 · 东线',
      subtitle: '伏尔加河畔的钢铁意志',
      playerFaction: 'bear', enemyFaction: 'eagle',
      desc: '巷战已持续数月，崔可夫的第 62 集团军退无可退。守住城市、消耗德军突击群，等待天王星行动。',
      brief: '开局拥有 6 张精选手牌、7F 与 4P；指挥部为保护目标，总部耐久不得低于 18。',
      maxTurns: 9,
      objectives: [
        { type: 'hold', turns: 8, label: '坚守至第 8 个己方回合' },
        { type: 'survive_hq', amount: 18, label: '结束时我方总部耐久 ≥ 18' },
        { type: 'kill_count', count: 6, label: '累计消灭 6 个德军单位' }
      ],
      bonus: [{ type: 'protect', label: '额外：保护第 62 集团军指挥部' }],
      setup(g) {
        g.S('player').f = 7; g.S('player').p = 4;
        campHand(g, 'player', [['rifle', 2], ['hmg', 1], ['atinf', 1], ['engineer', 1], ['mtank', 1]]);
        campSpawn(g, 'player', 'hmg', 'front', 1, { name: '巴甫洛夫大楼守备队', def: 6, ready: false });
        campSpawn(g, 'player', 'rifle', 'front', 2, { name: '第 62 集团军步兵', ready: false });
        campSpawn(g, 'player', 'rifle', 'reserve', 3, { name: '第 62 集团军指挥部', protect: true });
        campSpawn(g, 'player', 'atgun', 'hq', 1);
        campSpawn(g, 'enemy', 'elite', 'front', 1, { name: '德军第 6 集团军突击队', target: false });
        campSpawn(g, 'enemy', 'mtank', 'front', 2, { name: '德军第 14 装甲师' });
        campSpawn(g, 'enemy', 'flame', 'reserve', 1, { name: '德军喷火突击组' });
        campSpawn(g, 'enemy', 'elite', 'reserve', 2);
        campHand(g, 'enemy', [['elite', 2], ['mtank', 1], ['flame', 1], ['engineer', 1]]);
      }
    },
    {
      id: 'kursk', title: '库尔斯克会战', era: '1943 · 东线',
      subtitle: '钢铁与钢铁的碰撞',
      playerFaction: 'bear', enemyFaction: 'eagle',
      desc: '苏军已构筑八道防御带，德军装甲矛头即将撞上雷区与反坦克炮。耗尽其装甲预备队，然后转入反攻。',
      brief: '开局拥有 6 张精选手牌、9F 与 5P；敌军 4 个装甲突击群为标记目标。',
      maxTurns: 8,
      objectives: [
        { type: 'destroy_targets', label: '消灭 4 个德军装甲突击群' },
        { type: 'hold', turns: 6, label: '坚守至第 6 个己方回合' }
      ],
      bonus: [{ type: 'survive_hq', amount: 24, label: '额外：结束时总部耐久 ≥ 24' }],
      setup(g) {
        g.S('player').f = 9; g.S('player').p = 5;
        campHand(g, 'player', [['htank', 1], ['mtank', 1], ['td', 1], ['atgun', 1], ['engineer', 1], ['rocket', 1]]);
        campSpawn(g, 'player', 'mtank', 'front', 1, { name: '近卫第 5 坦克军', ready: false });
        campSpawn(g, 'player', 'td', 'hq', 1, { name: '反坦克预备队' });
        campSpawn(g, 'player', 'atgun', 'hq', 2);
        campSpawn(g, 'player', 'hmg', 'front', 3, { name: '反坦克支撑点', def: 6, ready: false });
        campSpawn(g, 'enemy', 'mtank', 'front', 1, { name: '党卫军第 2 装甲军', target: true });
        campSpawn(g, 'enemy', 'mtank', 'front', 2, { name: '第 48 装甲军', target: true });
        campSpawn(g, 'enemy', 'flame', 'front', 3, { name: '大德意志装甲掷弹兵师', target: true });
        campSpawn(g, 'enemy', 'htank', 'reserve', 2, { name: '第 503 重装甲营', target: true });
        campHand(g, 'enemy', [['mtank', 2], ['elite', 1], ['flame', 1], ['engineer', 1]]);
      }
    },
    {
      id: 'normandy', title: '诺曼底登陆', era: '1944 · 西欧',
      subtitle: '霸王行动',
      playerFaction: 'white_eagle', enemyFaction: 'eagle',
      desc: '盟军抢滩奥马哈与犹他海滩。舰炮火力已经就位，空降兵深入敌后；你必须在大西洋壁垒上打开缺口。',
      brief: '开局拥有 6 张精选手牌、11F 与 5P；控制敌方前线 3 列即可达成主要突破。',
      maxTurns: 8,
      objectives: [
        { type: 'control', row: 'front', count: 3, label: '占领敌方前线至少 3 列' },
        { type: 'hold', turns: 6, label: '坚守至第 6 个己方回合' }
      ],
      bonus: [{ type: 'destroy_targets', label: '额外：摧毁大西洋壁垒全部 4 个火力点' }],
      setup(g) {
        g.S('player').f = 11; g.S('player').p = 5;
        campHand(g, 'player', [['commando', 2], ['mtank', 1], ['mob', 1], ['fighter', 1], ['navyshell', 1]]);
        campSpawn(g, 'player', 'navyshell', 'navy', 0, { name: '盟军炮击舰队' });
        campSpawn(g, 'player', 'commando', 'front', 1, { ready: false });
        campSpawn(g, 'player', 'mob', 'reserve', 2, { ready: false });
        campSpawn(g, 'player', 'fighter', 'hq', 0, { ready: false });
        [1, 2, 4, 5].forEach((idx, i) => {
          campSpawn(g, 'enemy', 'hmg', 'front', idx, { name: '大西洋壁垒火力点 ' + (i + 1), def: 5, target: true });
        });
        campSpawn(g, 'enemy', 'flak', 'hq', 1, { name: '隆美尔装甲预备队高炮' });
        campSpawn(g, 'enemy', 'mtank', 'reserve', 3);
        campHand(g, 'enemy', [['hmg', 2], ['mtank', 1], ['flak', 1], ['elite', 1]]);
      }
    },
    {
      id: 'hundred', title: '百团大战', era: '1940 · 华北敌后',
      subtitle: '破袭正太铁路',
      playerFaction: 'dragon', enemyFaction: 'sakura',
      desc: '八路军 105 个团在华北全线出击，破袭日军交通线与据点。以游击战消耗守备队，拔除日军据点。',
      brief: '开局拥有 7 张精选手牌、7F 与 5P；需消灭 5 个日军据点守备单位。',
      maxTurns: 8,
      objectives: [
        { type: 'destroy_targets', label: '消灭 5 个日军据点守备单位' },
        { type: 'hold', turns: 6, label: '坚守至第 6 个己方回合' }
      ],
      bonus: [{ type: 'kill_count', count: 8, label: '额外：累计消灭 8 个日军单位' }],
      setup(g) {
        g.S('player').f = 7; g.S('player').p = 5;
        campHand(g, 'player', [['rifle', 2], ['mob', 2], ['commando', 1], ['sniper', 1], ['engineer', 1]]);
        [0, 2, 4].forEach((idx, i) => {
          campSpawn(g, 'player', i === 1 ? 'mob' : 'rifle', 'front', idx, { name: '八路军破袭队', ready: false });
        });
        campSpawn(g, 'player', 'sniper', 'reserve', 3, { ready: false });
        [0, 2, 3, 4, 5].forEach((idx, i) => {
          campSpawn(g, 'enemy', i === 3 ? 'hmg' : 'rifle', 'front', idx, { name: '日军据点守备队 ' + (i + 1), def: 4, target: true });
        });
        campSpawn(g, 'enemy', 'aagun', 'hq', 1, { name: '日军据点高炮' });
        campHand(g, 'enemy', [['rifle', 2], ['hmg', 1], ['aagun', 1], ['elite', 1]]);
      }
    },
    {
      id: 'berlin', title: '柏林战役', era: '1945 · 东线',
      subtitle: '红旗插上国会大厦',
      playerFaction: 'bear', enemyFaction: 'eagle',
      desc: '苏军已兵临柏林城下。德军将最后的重装部队与国民突击队投入巷战。突破外围防线，炮击国会大厦。',
      brief: '开局拥有 6 张精选手牌、12F 与 8P；敌方总部仅剩 22 点耐久。',
      maxTurns: 7,
      objectives: [
        { type: 'destroy_targets', label: '消灭 2 个柏林外围防线核心' },
        { type: 'hq_damage', amount: 12, label: '对敌方总部造成 12 点伤害' }
      ],
      bonus: [{ type: 'kill_count', count: 7, label: '额外：累计消灭 7 个德军单位' }],
      setup(g) {
        g.S('player').f = 12; g.S('player').p = 8;
        g.S('enemy').hp = 22;
        campHand(g, 'player', [['htank', 1], ['mtank', 2], ['how', 1], ['engineer', 1], ['elite', 1]]);
        campSpawn(g, 'player', 'mtank', 'front', 1, { name: '近卫第 1 坦克集团军', ready: false });
        campSpawn(g, 'player', 'elite', 'front', 2, { name: '近卫第 8 集团军', ready: false });
        campSpawn(g, 'player', 'how', 'hq', 1);
        campSpawn(g, 'enemy', 'htank', 'front', 1, { name: '柏林外围重装甲营', target: true });
        campSpawn(g, 'enemy', 'flak', 'hq', 2, { name: '国会大厦防空塔', target: true });
        campSpawn(g, 'enemy', 'hmg', 'front', 3, { name: '国民突击队街垒', def: 5 });
        campSpawn(g, 'enemy', 'elite', 'reserve', 2);
        campHand(g, 'enemy', [['elite', 2], ['htank', 1], ['flak', 1], ['hmg', 1]]);
      }
    },
    {
      id: 'north_africa', title: '北非战役', era: '1940 · 北非沙漠',
      subtitle: '昔兰尼加的铁与沙',
      playerFaction: 'italy', enemyFaction: 'lion',
      desc: '意大利第10集团军沿沿海公路推进，英军西部沙漠部队在托布鲁克外围设防。以轻装甲与机动步兵切断英军补给线，守住利比亚门户。',
      brief: '开局拥有 6 张精选手牌、9F 与 5P；英军 4 个沙漠据点被标记为目标。',
      maxTurns: 8,
      objectives: [
        { type: 'destroy_targets', label: '消灭 4 个英军沙漠据点' },
        { type: 'hold', turns: 6, label: '坚守至第 6 个己方回合' },
        { type: 'survive_hq', amount: 18, label: '结束时我方总部耐久 ≥ 18' }
      ],
      bonus: [{ type: 'control', row: 'front', count: 3, label: '额外：占领敌方前线至少 3 列' }],
      setup(g) {
        g.S('player').f = 9; g.S('player').p = 5;
        campHand(g, 'player', [['ltank', 2], ['recon_armor', 1], ['mtank', 1], ['mob', 1], ['commando', 1]]);
        campSpawn(g, 'player', 'ltank', 'front', 1, { name: '公羊装甲师', ready: false });
        campSpawn(g, 'player', 'mob', 'reserve', 2, { name: '的黎波里机动纵队', ready: false });
        campSpawn(g, 'player', 'atgun', 'hq', 1);
        [1, 2, 4, 5].forEach((idx, i) => {
          campSpawn(g, 'enemy', 'rifle', 'front', idx, { name: '英军沙漠据点 ' + (i + 1), def: 4, target: true });
        });
        campSpawn(g, 'enemy', 'recon_armor', 'reserve', 3, { name: '第7装甲师巡逻队' });
        campHand(g, 'enemy', [['rifle', 2], ['recon_armor', 1], ['atgun', 1], ['fighter', 1]]);
      }
    },
    {
      id: 'malaya', title: '马来亚战役', era: '1941 · 东南亚',
      subtitle: '自行车闪击与狮城陷落',
      playerFaction: 'sakura', enemyFaction: 'lion',
      desc: '日军第25军穿越马来半岛丛林，英联邦守军依托公路与港口节节抵抗。以机动与突击部队抢占前线，控制通往新加坡的交通线。',
      brief: '开局拥有 6 张精选手牌、8F 与 4P；需要占领敌方前线 3 列并拔除 3 个英军据点。',
      maxTurns: 8,
      objectives: [
        { type: 'control', row: 'front', count: 3, label: '占领敌方前线至少 3 列' },
        { type: 'destroy_targets', label: '消灭 3 个英联邦守备据点' },
        { type: 'hold', turns: 6, label: '坚守至第 6 个己方回合' }
      ],
      bonus: [{ type: 'kill_count', count: 8, label: '额外：累计消灭 8 个英联邦单位' }],
      setup(g) {
        g.S('player').f = 8; g.S('player').p = 4;
        campHand(g, 'player', [['commando', 2], ['mob', 2], ['elite', 1], ['fighter', 1]]);
        campSpawn(g, 'player', 'commando', 'front', 1, { name: '近卫第5师团突击队', ready: false });
        campSpawn(g, 'player', 'mob', 'front', 2, { name: '银轮部队自行车队', ready: false });
        campSpawn(g, 'player', 'fighter', 'hq', 0, { ready: false });
        [1, 3, 4].forEach((idx, i) => {
          campSpawn(g, 'enemy', 'hmg', 'front', idx, { name: '英联邦丛林据点 ' + (i + 1), def: 5, target: true });
        });
        campSpawn(g, 'enemy', 'rifle', 'reserve', 2);
        campSpawn(g, 'enemy', 'atgun', 'hq', 2, { name: '新加坡要塞炮台' });
        campHand(g, 'enemy', [['rifle', 2], ['hmg', 1], ['atgun', 1], ['fighter', 1]]);
      }
    },
    {
      id: 'odessa', title: '敖德萨战役', era: '1941 · 东线',
      subtitle: '黑海门户的围攻',
      playerFaction: 'romania', enemyFaction: 'bear',
      desc: '罗马尼亚第4集团军围攻敖德萨，苏军黑海舰队与滨海集团军依托工事死守。以步兵人海与山地部队逐点拔除外围防线。',
      brief: '开局拥有 7 张精选手牌、8F 与 5P；苏军 4 个外围防御阵地为标记目标。',
      maxTurns: 9,
      objectives: [
        { type: 'destroy_targets', label: '消灭 4 个苏军外围防御阵地' },
        { type: 'hold', turns: 6, label: '坚守至第 6 个己方回合' },
        { type: 'survive_hq', amount: 18, label: '结束时我方总部耐久 ≥ 18' }
      ],
      bonus: [{ type: 'kill_count', count: 8, label: '额外：累计消灭 8 个苏军单位' }],
      setup(g) {
        g.S('player').f = 8; g.S('player').p = 5;
        campHand(g, 'player', [['elite', 2], ['atinf', 1], ['hmg', 1], ['mtank', 1], ['engineer', 1]]);
        campSpawn(g, 'player', 'elite', 'front', 1, { name: '山地猎兵第1旅', ready: false });
        campSpawn(g, 'player', 'hmg', 'front', 2, { name: '边防重机枪营', ready: false });
        campSpawn(g, 'player', 'atgun', 'hq', 1);
        [1, 2, 4, 5].forEach((idx, i) => {
          campSpawn(g, 'enemy', 'rifle', 'front', idx, { name: '苏军外围阵地 ' + (i + 1), def: 5, target: true });
        });
        campSpawn(g, 'enemy', 'navyshell', 'navy', 0, { name: '黑海舰队炮击舰' });
        campSpawn(g, 'enemy', 'hmg', 'reserve', 3);
        campHand(g, 'enemy', [['rifle', 2], ['hmg', 2], ['atgun', 1], ['navyshell', 1]]);
      }
    },
    {
      id: 'winter_war', title: '冬季战争', era: '1939 · 卡累利阿地峡',
      subtitle: '雪林中的白色死神',
      playerFaction: 'finland', enemyFaction: 'bear',
      desc: '苏军以优势兵力越过边境，芬兰滑雪部队利用雪林与湖泊分割包围敌军。以狙击与伏击消耗苏军纵队，守住曼纳海姆防线。',
      brief: '开局拥有 7 张精选手牌、7F 与 4P；苏军 4 个纵队先头部队为标记目标。',
      maxTurns: 9,
      objectives: [
        { type: 'destroy_targets', label: '消灭 4 个苏军纵队先头部队' },
        { type: 'hold', turns: 7, label: '坚守至第 7 个己方回合' },
        { type: 'survive_hq', amount: 20, label: '结束时我方总部耐久 ≥ 20' }
      ],
      bonus: [{ type: 'kill_count', count: 9, label: '额外：累计消灭 9 个苏军单位' }],
      setup(g) {
        g.S('player').f = 7; g.S('player').p = 4;
        campHand(g, 'player', [['sniper', 2], ['commando', 2], ['elite', 1], ['atinf', 1], ['engineer', 1]]);
        campSpawn(g, 'player', 'sniper', 'front', 1, { name: '西蒙·海耶狙击组', ready: false });
        campSpawn(g, 'player', 'commando', 'reserve', 2, { name: '滑雪游击分队', ready: false });
        campSpawn(g, 'player', 'atgun', 'hq', 1);
        [1, 2, 4, 5].forEach((idx, i) => {
          campSpawn(g, 'enemy', 'rifle', 'front', idx, { name: '苏军纵队先头部队 ' + (i + 1), def: 4, target: true });
        });
        campSpawn(g, 'enemy', 'mtank', 'reserve', 2, { name: '苏军第20重型坦克旅' });
        campHand(g, 'enemy', [['rifle', 2], ['mtank', 1], ['atgun', 1], ['fighter', 1]]);
      }
    },
    {
      id: 'dunkirk', title: '敦刻尔克撤退', era: '1940 · 英吉利海峡',
      subtitle: '发电机行动',
      playerFaction: 'france', enemyFaction: 'eagle',
      desc: '德军装甲部队切断盟军退路，法国第1集团军与英军残部被压缩在敦刻尔克滩头。以工事与后卫部队拖住德军，掩护港口撤离。',
      brief: '开局拥有 6 张精选手牌、9F 与 5P；滩头阵地与港口指挥部为保护目标。',
      maxTurns: 8,
      objectives: [
        { type: 'protect', label: '保护滩头阵地与港口指挥部存活' },
        { type: 'hold', turns: 6, label: '坚守至第 6 个己方回合' },
        { type: 'survive_hq', amount: 18, label: '结束时我方总部耐久 ≥ 18' }
      ],
      bonus: [{ type: 'kill_count', count: 7, label: '额外：累计消灭 7 个德军单位' }],
      setup(g) {
        g.S('player').f = 9; g.S('player').p = 5;
        campHand(g, 'player', [['elite', 2], ['hmg', 1], ['atinf', 1], ['engineer', 1], ['fighter', 1]]);
        campSpawn(g, 'player', 'hmg', 'front', 1, { name: '敦刻尔克滩头阵地', def: 6, protect: true });
        campSpawn(g, 'player', 'elite', 'front', 2, { name: '法国第1集团军后卫', ready: false });
        campSpawn(g, 'player', 'rifle', 'reserve', 3, { name: '港口指挥部', protect: true });
        campSpawn(g, 'player', 'atgun', 'hq', 1);
        campSpawn(g, 'enemy', 'mtank', 'front', 2, { name: '古德里安装甲军前锋' });
        campSpawn(g, 'enemy', 'elite', 'front', 4, { name: '党卫军警卫旗队' });
        campSpawn(g, 'enemy', 'fighter', 'hq', 0, { name: '第2航空队' });
        campSpawn(g, 'enemy', 'mtank', 'reserve', 3);
        campHand(g, 'enemy', [['mtank', 2], ['elite', 1], ['fighter', 1], ['atgun', 1]]);
      }
    }
  ];
  UI.CAMPAIGNS = CAMPAIGNS;

  /* 历史战役独立页面：选择战役 -> 预览档案 -> 跳转对战 */
  function campaignCardHTML(c) {
    const pf = D.FACTIONS[c.playerFaction], ef = D.FACTIONS[c.enemyFaction];
    const goals = (c.objectives || []).slice(0, 2);
    return `<button type="button" class="campaign-card" data-camp="${c.id}" style="--cc:${pf.accent}">
      <div class="cc-top">
        <div>
          <div class="cc-title">${c.title}</div>
          <div class="cc-subtitle">${c.subtitle || ''}</div>
        </div>
        <span class="cc-era">${c.era}</span>
      </div>
      <div class="cc-match">
        <b style="color:${pf.accent}">${pf.name}</b><span>（你）</span>
        <span class="cc-vs">VS</span>
        <b style="color:${ef.accent}">${ef.name}</b><span>（敌军）</span>
      </div>
      <div class="cc-desc">${c.desc}</div>
      <div class="cc-goals">${goals.map(o => `<span>${o.label}</span>`).join('')}</div>
      <div class="cc-foot"><span>时限：第 ${c.maxTurns || '—'} 回合前</span><span>${(c.bonus || []).length} 项功勋目标</span></div>
    </button>`;
  }

  function campaignPreviewHTML(c) {
    const pf = D.FACTIONS[c.playerFaction], ef = D.FACTIONS[c.enemyFaction];
    return `<div style="--cc:${pf.accent}">
      <div class="cp-hero">
        <div class="cp-emblem">${factionEmblem(c.playerFaction)}</div>
        <div>
          <div class="cp-kicker">OPERATION DOSSIER · ${c.era}</div>
          <div class="cp-title">${c.title}</div>
          <div class="cp-era">${c.subtitle || ''} · ${pf.name} 对阵 ${ef.name}</div>
        </div>
      </div>
      <div class="cp-story" style="margin-top:10px">${c.desc}</div>
      <div class="cp-brief" style="margin-top:9px">${c.brief}</div>
      <div style="margin-top:10px">
        <div class="cp-section-title">主胜利条件 · 全部达成或摧毁敌方总部</div>
        <ul class="cp-list">${(c.objectives || []).map(o => `<li>${o.label}</li>`).join('')}</ul>
      </div>
      <div>
        <div class="cp-section-title bonus">额外功勋目标</div>
        <ul class="cp-list bonus">${(c.bonus || []).map(o => `<li>${o.label}</li>`).join('') || '<li>无</li>'}</ul>
      </div>
      <div class="cp-meta">
        <span>作战时限：第 ${c.maxTurns || '—'} 个己方回合前</span>
        <span>预设战场</span>
        <span>精选开局手牌</span>
        <span>${blocName(c.playerFaction)} · ${pf.country}</span>
      </div>
      <div class="cp-start-note">点击右下「部署开战」进入该战役。若该国拥有【盟友援助】，开战前仍需选择援助国。</div>
    </div>`;
  }

  function buildCampaignPage() {
    const grid = $('campaignGrid');
    if (!grid) return;
    grid.innerHTML = CAMPAIGNS.map(campaignCardHTML).join('');
    grid.querySelectorAll('[data-camp]').forEach(card => {
      card.addEventListener('click', () => selectCampaign(card.dataset.camp));
    });
  }

  function selectCampaign(id) {
    const camp = CAMPAIGNS.find(x => x.id === id);
    if (!camp) return;
    UI.selectedCampaign = camp.id;
    $('campaignPage').setAttribute('data-preview-faction', camp.playerFaction);
    document.querySelectorAll('#campaignGrid [data-camp]').forEach(card => {
      card.classList.toggle('selected', card.dataset.camp === camp.id);
    });
    const preview = $('campaignPreview');
    if (preview) preview.innerHTML = campaignPreviewHTML(camp);
    const footInfo = $('campaignFootInfo');
    if (footInfo) {
      const pf = D.FACTIONS[camp.playerFaction];
      footInfo.innerHTML = '<b style="color:' + pf.accent + '">' + camp.title + '</b> · 以 ' + pf.name +
        ' 身份作战 · ' + camp.era + ' · ' + (camp.objectives || []).length + ' 项主目标';
    }
    const startBtn = $('btnCampaignStart');
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.textContent = '以 ' + D.FACTIONS[camp.playerFaction].name + ' 部署开战';
    }
  }

  function openCampaignPage() {
    buildCampaignPage();
    $('menu').classList.add('hidden');
    $('campaignPage').classList.remove('hidden');
    const fallback = CAMPAIGNS[0] && CAMPAIGNS[0].id;
    selectCampaign(UI.selectedCampaign || fallback);
    window.scrollTo(0, 0);
  }

  function closeCampaignPage() {
    $('campaignPage').classList.add('hidden');
    $('menu').classList.remove('hidden');
  }

  function startSelectedCampaign() {
    const camp = CAMPAIGNS.find(x => x.id === UI.selectedCampaign);
    if (!camp) return;
    UI.faction = camp.playerFaction;
    const go = aidId => {
      closeCampaignPage();
      startGame(camp, aidId);
    };
    if (D.hasAidMechanic(camp.playerFaction)) openAidSelect(go);
    else go();
  }

  function openMusicIntroModal() {
    const rows = D.FACTION_ORDER.map(fid => {
      const f = D.FACTIONS[fid];
      const m = FACTION_MUSIC[fid];
      if (!f || !m) return '';
      return `<tr>
        <td><b style="color:${f.accent}">${f.name}</b></td>
        <td>${f.code || FACTION_EN[fid]}</td>
        <td class="music-title">${m.title}<em>${m.original}</em></td>
        <td class="music-desc">${m.desc}</td>
        <td><button class="btn tiny ghost" data-music-pick="${fid}" title="切换主菜单军乐并试听">试听</button></td>
      </tr>`;
    }).join('');
    openModal({
      title: '阵 营 音 乐 介 绍 · FACTION MUSIC',
      body: `<div class="music-intro">
        <p class="music-intro-lead">十国阵营各自选用一首具有时代印记的军乐作为开场与主菜单 BGM。点击「试听」可立即切换主菜单曲目，并与底部「阵营军乐」下拉及本地偏好同步。</p>
        <table class="stats-table music-table">
          <tr><th>阵营</th><th>代号</th><th>军乐名称</th><th>曲目简介</th><th>试听</th></tr>
          ${rows}
        </table>
        <div class="music-intro-note">开场界面左下角播放器与主菜单底部「阵营军乐」下拉均已同步上述曲目名称；进入战斗后会自动切换为玩家阵营军乐。</div>
      </div>`,
      foot: '<button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onBodyClick: (e) => {
        const pick = e.target.closest('[data-music-pick]');
        if (!pick) return;
        const fid = pick.dataset.musicPick;
        if (!BGM.files[fid]) return;
        BGM.menuFaction = fid;
        BGM.setMenuFaction(fid);
        const menuSel = $('menuBgmSelect');
        if (menuSel) menuSel.value = fid;
        PREFS.save({ menuBgmFaction: fid });
        toast('已切换主菜单军乐：' + FACTION_MUSIC[fid].title);
      },
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }

  function openStatsModal() {
    const data = STATS.load();
    const rows = D.FACTION_ORDER.map(fid => {
      const f = D.FACTIONS[fid];
      const r = data[fid] || { games: 0, wins: 0, fastest: 0, researched: 0 };
      const wr = r.games ? (r.wins / r.games * 100).toFixed(1) + '%' : '—';
      return `<tr>
        <td><b style="color:${f.accent}">${f.name}</b>（${f.code}）</td>
        <td>${r.games}</td>
        <td>${r.wins}</td>
        <td>${wr}</td>
        <td>${r.fastest ? r.fastest + ' 轮' : '—'}</td>
        <td>${r.maxResearch || 0}</td>
      </tr>`;
    }).join('');
    openModal({
      title: '指 挥 官 战 绩 统 计',
      body: `<table class="stats-table">
        <tr><th>国家</th><th>总场次</th><th>胜场</th><th>胜率</th><th>最快胜利</th><th>最高单局研发</th></tr>
        ${rows}
      </table>`,
      foot: '<button class="btn danger" data-reset="1">清空战绩</button><button class="btn ghost" data-medals="1">勋章墙</button><button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onFootClick: (e, close) => {
        if (e.target.closest('[data-reset]')) {
          try { localStorage.removeItem(STATS.key); } catch (err) { }
          close();
          openStatsModal();
          return;
        }
        if (e.target.closest('[data-medals]')) { close(); openMedalWall(); return; }
        if (e.target.closest('[data-close]')) close();
      }
    });
  }

  function openMedalWall() {
    const data = MEDALS.load();
    const tutorial = !!data.tutorial;
    const total = MEDALS.totalCount();
    const earned = MEDALS.earnedCount();
    const cards = CAMPAIGNS.map(c => {
      const f = D.FACTIONS[c.playerFaction] || {};
      const rec = data.campaigns[c.id] || {};
      const count = (rec.primary ? 1 : 0) + (rec.bonus ? 2 : 0);
      return `<div class="medal-card ${count ? 'earned' : 'locked'}" style="--mc:${f.accent || '#cfa556'}">
        <div class="medal-card-head">
          <div class="medal-icon">${count ? '🎖' : '☆'}</div>
          <div class="medal-card-title"><b>${c.title}</b><span>${c.era} · ${f.name || ''}</span></div>
          <strong class="medal-count">${count}/3</strong>
        </div>
        <div class="medal-tasks">
          <span class="${rec.primary ? 'done' : ''}">${rec.primary ? '✓' : '○'} 主胜利条件 <em>+1</em></span>
          <span class="${rec.bonus ? 'done' : ''}">${rec.bonus ? '✓' : '○'} 额外功勋目标 <em>+2</em></span>
        </div>
        <div class="medal-desc">${c.bonus && c.bonus[0] ? c.bonus[0].label.replace(/^额外：/, '') : '无额外功勋目标'}</div>
      </div>`;
    }).join('');
    openModal({
      title: '勋 章 墙 · MEDAL WALL',
      body: `<div class="medal-summary">
          <div><b>${earned}</b><span> / ${total} 枚勋章</span></div>
          <em>新手教程 +1 · 历史战役主胜利条件 +1 · 额外功勋目标 +2</em>
        </div>
        <div class="medal-legend">完成新手教程获得 1 枚；历史战役主胜利条件获得 1 枚；完成额外功勋目标获得 2 枚。勋章记录会保存在本地。</div>
        <div class="medal-grid">
          <div class="medal-card tutorial ${tutorial ? 'earned' : 'locked'}" style="--mc:#e5c378">
            <div class="medal-card-head">
              <div class="medal-icon">${tutorial ? '🎖' : '☆'}</div>
              <div class="medal-card-title"><b>指挥官训练</b><span>新手教程 · 12 课</span></div>
              <strong class="medal-count">${tutorial ? '1/1' : '0/1'}</strong>
            </div>
            <div class="medal-tasks"><span class="${tutorial ? 'done' : ''}">${tutorial ? '✓' : '○'} 完成全部教程课程 <em>+1</em></span></div>
            <div class="medal-desc">完成十二课实战教程后获得战术指挥官通关勋章。</div>
          </div>
          ${cards}
        </div>`,
      foot: '<button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }


  /* ============================================================
   *  开始游戏（支持自选敌方阵营 & 历史战役剧本）
   * ============================================================ */
  function randomSeed() { return (Math.random() * 1e9) | 0; }

  function startGame(campaign, aidId) {
    if (campaign) UI.faction = campaign.playerFaction;
    if (!UI.faction) return;
    UI.tutorialMode = false;
    $('tutorialBar').classList.add('hidden');
    UI.activeCampaign = campaign || null;
    const others = D.FACTION_ORDER.filter(f => f !== UI.faction);
    let enemyFaction;
    if (campaign) {
      enemyFaction = campaign.enemyFaction;
    } else if (UI.enemyPick && UI.enemyPick !== 'random' && D.FACTIONS[UI.enemyPick]) {
      enemyFaction = UI.enemyPick;
    } else {
      enemyFaction = others[Math.floor(Math.random() * others.length)];
    }
    UI.game = new Engine.Game({
      playerFaction: UI.faction,
      enemyFaction: enemyFaction,
      playerAid: aidId || undefined,
      seed: randomSeed(),
      playerName: '你',
      enemyName: D.FACTIONS[enemyFaction].name,
      firstSide: campaign ? 'player' : (UI.forceFirstSide || undefined),
      deferPlayerTactic: !UI.autoMode
    });
    // 对手将领：AI 按牌库与难度自动评估选择；信息会同步显示在左侧情报栏
    if (!UI.game.S('enemy').general) {
      const aiGeneral = AI.chooseGeneral(UI.game, 'enemy', UI.diff);
      if (aiGeneral) UI.game.setGeneral('enemy', aiGeneral, true);
    }
    if (UI.autoMode && !UI.game.S('player').tactic) UI.game.autoAssignTactic('player', true);
    if (UI.autoMode && !UI.game.S('player').general) {
      const pg = AI.chooseGeneral(UI.game, 'player', UI.diff);
      if (pg) UI.game.setGeneral('player', pg, true);
    }
    if (campaign && typeof campaign.setup === 'function') {
      campaign.setup(UI.game);
      UI.game.campaignState = {
        targets: UI.game.unitsOf('enemy').filter(u => u.campaignTarget).map(u => u.uid),
        protected: UI.game.unitsOf('player').filter(u => u.campaignProtected).map(u => u.uid),
        maxTurns: campaign.maxTurns || null,
        wonByObjective: false
      };
      UI.game.campaignObjective = (campaign.objectives || []).map(o => o.label).join('；');
      UI.game.campaignBonus = (campaign.bonus || []).map(o => o.label).join('；');
      UI.game.log(null, '【历史战役】' + campaign.title + '（' + campaign.era + '）· ' + (campaign.subtitle || '') + ' 打响！', 'sys');
      UI.game.log(null, '【主胜利条件】' + UI.game.campaignObjective, 'sys');
    }
    UI.sel = null;
    UI.aiBusy = false;
    UI.discardMode = false;
    lastActiveId = null;
    $('menu').classList.add('hidden');
    const campaignPageEl = $('campaignPage');
    if (campaignPageEl) campaignPageEl.classList.add('hidden');
    $('game').classList.remove('hidden');
    $('game').setAttribute('data-player-faction', UI.faction);
    const rulesPageEl = $('rulesPage');
    if (rulesPageEl) rulesPageEl.classList.add('hidden');
    // 移动端：进入牌局时左侧情报栏默认收起，把牌桌空间让给战场
    if (UI.isMobile) {
      UI.intelCollapsed = true;
      applyIntelCollapse();
    }
    // 进入牌局时默认尝试全屏（浏览器要求由点击/按键手势触发）
    if (window.GameFullscreen && window.GameFullscreen.enter) {
      try { window.GameFullscreen.enter(); } catch (e) { /* 浏览器拒绝时不阻断开局 */ }
    }
    $('playerName').textContent = D.FACTIONS[UI.faction].name + ' · 你';
    $('enemyName').textContent = D.FACTIONS[enemyFaction].name + ' · 敌方';
    $('playerFlag').innerHTML = factionEmblem(UI.faction);
    $('playerFlag').style.color = D.FACTIONS[UI.faction].accent;
    $('enemyFlag').innerHTML = factionEmblem(enemyFaction);
    $('enemyFlag').style.color = D.FACTIONS[enemyFaction].accent;
    $('passiveName').textContent = D.FACTIONS[UI.faction].passive.name;
    $('passiveBox').title = D.FACTIONS[UI.faction].passive.desc + (UI.game.campaignObjective ? '\n剧本目标：' + UI.game.campaignObjective : '');
    $('passiveBox').style.setProperty('--fc', D.FACTIONS[UI.faction].color);
    $('logList').innerHTML = '';
    UI.tutorialMode = false;
    UI.discardMode = false;
    const tb = $('tutorialBar');
    if (tb) tb.classList.add('hidden');
    const campBar = $('campaignBar');
    if (campBar) campBar.classList.add('hidden');
    BGM.startBattle(UI.faction);
    renderCampaignBar();
    render();
    resize();
    if (!UI.autoMode) openOpeningChoices();
  }

  /* ============================================================
   *  战术卡：开局三选一 / 左侧独立面板 / 发动确认
   * ============================================================ */
  function tacticListForPlayer() {
    const g = UI.game;
    if (!g) return [];
    return D.TACTICS[g.S('player').faction] || [];
  }

  function generalListForPlayer() {
    const g = UI.game;
    if (!g) return [];
    return D.GENERALS[g.S('player').faction] || [];
  }

  function openOpeningChoices() {
    const g = UI.game;
    if (!g) return;
    if (!g.S('player').general) openGeneralSelect();
    else openTacticSelect();
  }

  /** 盟友援助：意大利 / 法国 / 罗马尼亚 / 芬兰 开局选择同阵营别的援助国 */
  function openAidSelect(callback) {
    const cands = D.aidCandidates(UI.faction);
    if (!cands.length) { callback && callback(null); return; }
    const body = `<div class="tactic-select-note">你的阵营属于 <b>${blocName(UI.faction)}</b>，拥有<b>【盟友援助】</b>：请从同阵营别的国家中选择 1 个援助国。<br>
      拥有<b>【租借】</b>的单位部署时，将从援助国的同类兵种中随机征调 3 张，再由你选择 1 张加入特色手牌。<br>
      <b>敌方会获知你的援助国情报。</b></div>
      <div class="tactic-choice-grid aid-choice-grid">${cands.map(id => {
        const f = D.FACTIONS[id];
        return `<button class="tactic-choice" data-aid="${id}">
          <span class="tc-icon">${factionEmblem(id)}</span>
          <span class="tc-tag">${blocName(id)} · ${f.country}</span>
          <b>${f.name}</b>
          <span class="tc-desc">${KW(f.passive.name + '：' + f.passive.desc)}</span>
          <span class="tc-hint">【租借】单位将从该阵营征调装备</span>
        </button>`;
      }).join('')}</div>`;
    openModal({
      title: '盟 友 援 助 · 选 择 援 助 国',
      body,
      foot: '<button class="btn ghost" data-skip-aid="1">跳过 · 随机选择</button>',
      wide: true,
      closable: false,
      onBodyClick: (e, close) => {
        const btn = e.target.closest('[data-aid]');
        if (!btn) return;
        close();
        if (callback) callback(btn.dataset.aid);
      },
      onFootClick: (e, close) => {
        if (!e.target.closest('[data-skip-aid]')) return;
        const pick = cands[Math.floor(Math.random() * cands.length)];
        close();
        if (callback) callback(pick);
      }
    });
  }

  function openGeneralSelect() {
    const g = UI.game;
    if (!g) return;
    const list = generalListForPlayer();
    if (!list.length) { openTacticSelect(); return; }
    const finish = (id, label) => {
      const def = list.find(x => x.id === id);
      try { g.setGeneral('player', id); } catch (err) { toast(err.message, true); return; }
      closeModal();
      render();
      toast('已选择将领：' + (def ? def.name : label));
      openTacticSelect();
    };
    const body = `<div class="tactic-select-note">选择一位将领，其效果<b>全局持续生效</b>，不占手牌、无需费用，也不会被消耗。<br>随后再从三张战术卡中选择一张。</div>
      <div class="tactic-choice-grid general-choice-grid">${list.map(t => `
        <button class="tactic-choice general-choice" data-general="${t.id}">
          <span class="tc-icon">${t.icon}</span>
          <span class="tc-tag">${t.title} · ${t.tag}</span>
          <b>${t.name}</b>
          <span class="tc-desc">${KW(t.desc)}</span>
          <span class="tc-hint">选择后显示在战场左侧</span>
        </button>`).join('')}</div>`;
    openModal({
      title: '将 领 卡 · 三 选 一',
      body,
      foot: '<button class="btn ghost" data-skip-general="1">跳过 · 随机选择</button>',
      wide: true,
      generalTheme: true,
      closable: false,
      onBodyClick: (e) => {
        const btn = e.target.closest('[data-general]');
        if (!btn) return;
        finish(btn.dataset.general, '随机将领');
      },
      onFootClick: (e) => {
        if (!e.target.closest('[data-skip-general]')) return;
        const pick = list[Math.floor(Math.random() * list.length)];
        finish(pick.id, pick.name);
      }
    });
  }

  function openTacticSelect() {
    const g = UI.game;
    if (!g) return;
    const S = g.S('player');
    const list = tacticListForPlayer();
    if (!list.length) return;
    const first = g.state.startingSide;
    const comp = first === 'player'
      ? '随机先后手：<b>你获得先手</b>。'
      : '随机先后手：<b>敌方先手</b>。你的首个回合获得 <b>+2F</b> 并额外抽 <b>1 张特色牌</b>。';
    const body = `<div class="tactic-select-note">${comp}<br>选择一张战术卡，它将<b>跟随整局</b>；不占手牌、无需费用，每局可发动 <b>1 次</b>，效果持续当前回合。</div>
      <div class="tactic-choice-grid">${list.map(t => `
        <button class="tactic-choice" data-tactic="${t.id}">
          <span class="tc-icon">${t.icon}</span>
          <span class="tc-tag">${t.tag}</span>
          <b>${t.name}</b>
          <span class="tc-desc">${KW(t.desc)}</span>
          <span class="tc-hint">选择后显示在战场左侧</span>
        </button>`).join('')}</div>`;
    openModal({
      title: '战 术 卡 · 三 选 一',
      body,
      foot: '<button class="btn ghost" data-skip-tactic="1">跳过 · 随机选择</button>',
      wide: true,
      closable: false,
      onBodyClick: (e, close) => {
        const btn = e.target.closest('[data-tactic]');
        if (!btn) return;
        const id = btn.dataset.tactic;
        try { g.setTactic('player', id); } catch (err) { toast(err.message, true); return; }
        close();
        render();
        toast('已选择战术卡：' + g.S('player').tactic.name);
        if (g.state.active === 'enemy' && !g.state.over) runAI();
      },
      onFootClick: (e, close) => {
        if (!e.target.closest('[data-skip-tactic]')) return;
        const pick = list[Math.floor(Math.random() * list.length)];
        try { g.setTactic('player', pick.id); } catch (err) { toast(err.message, true); return; }
        close();
        render();
        toast('已随机选择战术卡：' + g.S('player').tactic.name);
        if (g.state.active === 'enemy' && !g.state.over) runAI();
      }
    });
  }

  function renderTacticPanel() {
    const panel = $('tacticPanel');
    const g = UI.game;
    if (!panel || !g) return;
    const S = g.S('player');
    const t = S.tactic;
    if (!t) {
      panel.className = 'tactic-panel is-empty';
      panel.innerHTML = `<div class="tp-kicker">战术卡 · TACTIC</div>
        <div class="tp-icon">★</div><div class="tp-name">待选择</div>
        <div class="tp-desc">开局从三张阵营战术卡中选择一张。</div>
        <div class="tp-state">未选择</div>`;
      return;
    }
    const active = g.tacticActive('player');
    const used = S.tacticUsed;
    panel.className = 'tactic-panel' + (active ? ' is-active' : '') + (used && !active ? ' is-used' : '');
    panel.innerHTML = `<div class="tp-kicker">战术卡 · TACTIC</div>
      <div class="tp-icon">${t.icon}</div>
      <div class="tp-name">${t.name}</div>
      <div class="tp-desc">${KW(t.desc)}</div>
      <div class="tp-state">${active ? '本回合生效' : used ? '本局已发动' : '未发动 · 点击查看'}</div>`;
    panel.title = t.name + '：' + t.desc + '（每局一次）';
  }

  function renderGeneralPanel() {
    const panel = $('generalPanel');
    const g = UI.game;
    if (!panel || !g) return;
    const gen = g.S('player').general;
    if (!gen) {
      panel.className = 'general-panel is-empty';
      panel.innerHTML = `<div class="tp-kicker">将领卡 · GENERAL</div>
        <div class="tp-icon">✦</div><div class="tp-name">待选择</div>
        <div class="tp-desc">开局从三张阵营将领卡中选择一张。</div>
        <div class="tp-state">未选择</div>`;
      panel.title = '尚未选择将领卡';
      return;
    }
    panel.className = 'general-panel';
    panel.innerHTML = `<div class="tp-kicker">将领卡 · GENERAL</div>
      <div class="tp-icon">${gen.icon || '✦'}</div>
      <div class="tp-name">${gen.name}</div>
      <div class="tp-desc">${KW(gen.desc)}</div>
      <div class="tp-state">${gen.title || ''} · 全局生效</div>`;
    panel.title = gen.name + '（' + gen.title + '）：' + gen.desc;
  }

  function renderEnemyIntel() {
    const g = UI.game;
    if (!g) return;
    const E = g.S('enemy');
    const tn = $('enemyTacticName'), td = $('enemyTacticDesc');
    const gn = $('enemyGeneralName'), gd = $('enemyGeneralDesc');
    if (tn) tn.textContent = E.tactic ? E.tactic.name : '待选择';
    if (td) {
      td.textContent = E.tactic
        ? (E.tacticUsed ? (g.tacticActive('enemy') ? '本回合已发动 · ' : '本局已发动 · ') : '尚未发动 · ') + E.tactic.desc
        : '对手尚未选择战术卡';
    }
    if (gn) gn.textContent = E.general ? E.general.name : '待选择';
    if (gd) gd.textContent = E.general ? E.general.title + ' · ' + E.general.desc : '对手尚未选择将领卡';
    const aidItem = $('enemyAidItem');
    if (aidItem) {
      const on = !!E.aid;
      aidItem.style.display = on ? '' : 'none';
      if (on) {
        const aidFac = D.FACTIONS[E.aid];
        if ($('enemyAidName')) $('enemyAidName').textContent = aidFac.name;
        if ($('enemyAidDesc')) $('enemyAidDesc').textContent = '盟友援助国 · ' + blocName(E.aid) + ' · 已公开';
      }
    }
    const chip = $('playerAidChip');
    if (chip) {
      const P = g.S('player');
      const on = !!P.aid;
      chip.classList.toggle('hidden', !on);
      if (on) {
        if ($('playerAidName')) $('playerAidName').textContent = D.FACTIONS[P.aid].name + ' · ' + blocName(P.aid);
        chip.title = '我方援助国：' + D.FACTIONS[P.aid].name + '。拥有【租借】的单位部署时，可从其同类兵种中随机征调 3 张并选择 1 张加入手牌。';
      }
    }
  }

  function openGeneralInfo() {
    const g = UI.game;
    if (!g) return;
    const gen = g.S('player').general;
    if (!gen) { showHint('本局尚未选择将领卡'); return; }
    openModal({
      title: '将 领 卡 · ' + gen.name,
      body: `<div class="tactic-confirm">
        <div class="tactic-confirm-icon">${gen.icon || '✦'}</div>
        <div class="tactic-confirm-tag">${gen.title} · ${gen.tag}</div>
        <div class="tactic-confirm-desc">${KW(gen.desc)}</div>
        <div class="tactic-confirm-note">将领效果从选择时起全局生效，不占手牌、无需费用、不会被消耗。</div>
      </div>`,
      foot: '<button class="btn" data-close="1">关闭</button>',
      closable: true,
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }

  function openEnemyIntel() {
    const g = UI.game;
    if (!g) return;
    const E = g.S('enemy');
    const t = E.tactic, gen = E.general;
    openModal({
      title: '敌 方 情 报 · ' + D.FACTIONS[E.faction].name,
      body: `<div class="intel-modal-grid">
        <div class="intel-modal-block">
          <span class="im-kicker">敌方战术卡</span>
          <b>${t ? t.name : '尚未选择'}</b>
          <p>${t ? t.desc : '对手尚未选择战术卡。'}</p>
          <em>${t ? (E.tacticUsed ? '本局已发动' : '尚未发动') : ''}</em>
        </div>
        <div class="intel-modal-block">
          <span class="im-kicker">敌方将领卡</span>
          <b>${gen ? gen.name : '尚未选择'}</b>
          <p>${gen ? gen.title + '：' + gen.desc : '对手尚未选择将领卡。'}</p>
          <em>${gen ? '全局生效中' : ''}</em>
        </div>
        ${E.aid ? `<div class="intel-modal-block" style="border-left-color:#6b8f5a">
          <span class="im-kicker">敌方援助国 · AID</span>
          <b>${D.FACTIONS[E.aid].name}</b>
          <p>${blocName(E.aid)} · 拥有【租借】的单位将从该国同类兵种中征调装备。</p>
          <em>盟友援助已公开</em>
        </div>` : ''}
      </div>`,
      foot: '<button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }

  function openTacticConfirm() {
    const g = UI.game;
    if (!g || g.state.over) return;
    const S = g.S('player');
    const t = S.tactic;
    if (!t) { showHint('请先在开局弹窗中选择战术卡'); return; }
    if (g.tacticActive('player')) { showHint('「' + t.name + '」本回合已经生效'); return; }
    if (S.tacticUsed) { showHint('「' + t.name + '」本局已经发动过'); return; }
    if (g.state.active !== 'player') { showHint('只能在己方回合发动战术卡'); return; }
    if (g.state.pending) { showPending(); return; }
    openModal({
      title: '发 动 战 术 · ' + t.name,
      body: `<div class="tactic-confirm">
        <div class="tactic-confirm-icon">${t.icon}</div>
        <div class="tactic-confirm-tag">${t.tag}</div>
        <div class="tactic-confirm-desc">${KW(t.desc)}</div>
        <div class="tactic-confirm-note">每局仅可发动一次，效果持续到本回合结束；不会消耗手牌或 F 经费。</div>
      </div>`,
      foot: '<button class="btn" data-close="1">取消</button><button class="btn primary" data-tactic-go="1">确认发动</button>',
      wide: false,
      closable: true,
      onFootClick: (e, close) => {
        if (e.target.closest('[data-close]')) { close(); return; }
        if (e.target.closest('[data-tactic-go]')) {
          close();
          actPlayer(() => g.activateTactic('player'), { keepSel: true, undoLabel: '发动战术' });
        }
      }
    });
  }

  /* ============================================================
   *  渲染：棋盘
   * ============================================================ */
  function cardHTML(u, opts) {
    opts = opts || {};
    const isHand = !!opts.hand;
    const fac = u.faction || (u.side && UI.game ? UI.game.S(u.side).faction : 'eagle');
    const facDef = D.FACTIONS[fac] || {};
    const cls = ['card', 'cat-' + u.cat, 'fac-' + fac];
    if (u.cat === 'air') cls.push('air-card');
    if (u.cat === 'navy') cls.push('navy-card');
    if (u.isResearch) cls.push('research-card');
    if (isHand) cls.push('hand-card');
    else cls.push('board-card');
    if (u.reloading) cls.push('reloading');
    if (opts.extra) cls.push(opts.extra);

    const defPct = Math.max(0, Math.min(100, Math.round(u.def / u.maxDef * 100)));
    // 战场单位只显示 2 个词条（含【重甲】），其余以 +N 折叠；手牌保留 3 个
    const kwTagIds = (u.tags || []).filter(t => KEY[t]);
    const heavyShown = u.heavyArmor > 0;
    const maxTags = isHand ? (heavyShown ? 2 : 3) : 2;
    let slots = Math.max(0, maxTags - (heavyShown ? 1 : 0));
    // 奋战为轻/中型坦克固有词条：被截断时优先替换显示，保证这些装甲卡牌都能看到
    let shown = kwTagIds.slice();
    if (u.cat === 'armor' && shown.indexOf('strive') >= slots) {
      shown = slots > 0 ? shown.slice(0, slots - 1).concat('strive') : [];
    } else {
      shown = shown.slice(0, slots);
    }
    const hideN = kwTagIds.length - shown.length;
    let tags = '';
    if (heavyShown) tags += `<span class="c-tag kw-heavy">【重甲${u.heavyArmor}】</span>`;
    tags += shown.map(t => `<span class="c-tag kw-${t}">【${KEY[t].n}】</span>`).join('');
    if (hideN > 0) tags += `<span class="c-tag">+${hideN}</span>`;
    if (u.cat === 'navy') tags += `<span class="c-tag">${u.navy === 'support' ? '支援' : u.navy === 'shell' ? '炮击' : '制空'}</span>`;
    const cost = u.cost != null ? u.cost : (u.card && u.card.cost) || 0;
    const uidAttr = u.uid != null ? ` data-uid="${u.uid}"` : '';
    const sideAttr = u.side ? ` data-side="${u.side}"` : '';
    const handAttr = opts.handUid != null ? ` data-hand-uid="${opts.handUid}"` : '';

    // 部署后的战场单位：左上角行动花费、右上角阵营图标、左下角ATK、右下角DEF
    if (!isHand) {
      const atkDisp = u.atkZeroBy ? 0 : u.atk;
      const fuelDisp = u.side && UI.game ? UI.game.fuelCost(u.side, u) : (u.fuel || 0);
      return `<div class="${cls.join(' ')}" data-faction="${fac}"${uidAttr}${sideAttr} draggable="${u.side === 'player'}">
        <div class="c-cat-strip"></div>
        <div class="c-fuel-corner" title="行动花费（油费）">${fuelDisp}</div>
        <div class="c-fac-corner" title="${facDef.name || ''}">${factionEmblem(fac)}</div>
        ${u.reloading ? `<div class="reload-badge" title="${u.cat === 'air' ? '装弹中：无法攻击/扫射，也无法触发护航' : '装弹中：本回合无法攻击，总部线不拦截'}">装</div>` : ''}
        ${(() => {
          const st = UI.game && UI.game.interceptStatus(u);
          if (st === 'ready') return '<div class="intercept-badge ready" title="警戒就绪：可拦截">警戒</div>';
          if (st === 'fired') return '<div class="intercept-badge fired" title="本回合已拦截">已拦</div>';
          return '';
        })()}
        ${opts.covered ? '<div class="cover-shield-badge" title="受相邻友军【掩护】保护">🛡掩护</div>' : ''}
        ${(u.tags || []).indexOf('ambush') >= 0 ? `<div class="ambush-badge${u.ambushUsed ? ' used' : ''}" title="${u.ambushUsed ? '伏击已触发（每单位限一次）' : '伏击：第一次被敌方攻击时先手反击，击杀则攻击无效（每单位限一次）'}">伏</div>` : ''}
        <div class="c-name">${u.name || ''}</div>
        <div class="c-art">${unitArt(u)}</div>
        <div class="c-atk-corner${u.atkZeroBy ? ' atk-zero' : ''}" title="攻击力 ATK">${atkDisp}</div>
        <div class="c-def-corner${u.def < u.maxDef ? ' damaged' : ''}" title="防御力 DEF">${u.def}</div>
        <div class="c-hp"><i class="${defPct <= 40 ? 'low' : ''}" style="width:${defPct}%"></i></div>
      </div>`;
    }

    const rightBadge = u.isResearch
      ? '<div class="rd-tag-badge" title="阵营研发专属单位">研</div>'
      : `<div class="c-fac-mark">${factionEmblem(fac)}</div>`;
    return `<div class="${cls.join(' ')}" data-faction="${fac}"${uidAttr}${sideAttr}${handAttr} draggable="${opts.handUid != null}">
      <div class="c-cat-strip"></div>
      <div class="c-cost">${cost}</div>
      ${rightBadge}
      <div class="c-name">${u.name || ''}</div>
      <div class="c-art">${unitArt(u)}</div>
      <div class="c-tags">${tags}</div>
      <div class="c-stats"><span class="st atk">${u.atk}</span><span class="st def">${u.def}</span><span class="st fuel">${u.fuel || 0}</span></div>
      <div class="c-hp"><i class="${defPct <= 40 ? 'low' : ''}" style="width:${defPct}%"></i></div>
    </div>`;
  }

  function slotHTML(owner, row, idx, content) {
    const key = owner + '|' + row + '|' + idx;
    const cls = ['slot'];
    if (row === 'front' || row === 'reserve') cls.push('ground-slot');
    if (UI.targets.deploy.has(key)) cls.push('deployable');
    if (UI.targets.moves.has(key)) cls.push('moveable');
    if (UI.targets.attacks.has(key)) cls.push('attackable');
    if (UI.targets.swaps && UI.targets.swaps.has(key)) {
      cls.push('swappable');
      const u = UI.sel && UI.sel.kind === 'unit' && UI.game ? UI.game.findUnit('player', UI.sel.uid) : null;
      if (u && u.pos && u.pos.row !== row) cls.push('swap-v');
      else cls.push('swap-h');
    }
    return `<div class="${cls.join(' ')}" data-owner="${owner}" data-row="${row}" data-idx="${idx}">${content || ''}</div>`;
  }

  function trapTagHTML() {
    return '';
  }

  function trapStripHTML() {
    const traps = UI.game.state.traps.player;
    if (!traps.length) return '';
    return `<div class="trap-strip">${traps.map(t =>
      `<span class="trap-chip" title="${t.name}：${t.desc}\n（覆盖整条战线，任一格触发后其余失效）">${t.name}</span>`).join('')}</div>`;
  }

  function unitCellHTML(u) {
    if (!u) return '';
    let extra = '';
    if (!u.ready || u.acted) extra += ' exhausted';
    if (u.suppressed) extra += ' suppressed-card';
    if (u.sluggish) extra += ' sluggish-card';
    if (UI.game && UI.game.isSmokeActive(u)) extra += ' smoke-card';
    if (UI.sel && UI.sel.kind === 'unit' && UI.sel.uid === u.uid && u.side === 'player') extra += ' selected';
    if (u.pos && UI.targets.attacks.has(u.pos.owner + '|' + u.pos.row + '|' + u.pos.idx)) extra += ' attackable-target';
    if (UI.pendingTargets && UI.pendingTargets.has(u.uid)) extra += ' pending-target';
    const covered = UI.game && UI.game.isProtected(u);
    if (covered) extra += ' is-covered';
    return cardHTML(u, { extra: extra.trim(), covered });
  }

  function lineHTML(owner, row) {
    const cls = ['line'];
    if (row === 'navy') cls.push('navy-line');
    if (row === 'hq') cls.push('hq-line');
    if (row === 'front') cls.push('front-line');

    if (row === 'hq') {
      const half = Math.floor(Engine.HQ_SLOTS / 2);
      let slots = '';
      for (let i = 0; i < half; i++) {
        const u = UI.game.unitAt(owner, 'hq', i);
        slots += slotHTML(owner, 'hq', i, unitCellHTML(u));
      }
      let right = '';
      for (let i = half; i < Engine.HQ_SLOTS; i++) {
        const u = UI.game.unitAt(owner, 'hq', i);
        right += slotHTML(owner, 'hq', i, unitCellHTML(u));
      }
      const S = UI.game.S(owner);
      const fac = S.faction;
      const fDef = D.FACTIONS[fac] || {};
      const hpPct = Math.max(0, S.hp / S.maxHp * 100);
      const hqCls = 'hq-card fac-' + fac + (owner === 'enemy' ? ' enemy-hq' : '') + (UI.targets.hq && owner === 'enemy' ? ' attackable' : '');
      return `<div class="${cls.join(' ')}">
        <div class="line-label"><span>总部线</span><em>HQ LINE</em></div>
        <div class="slots hq-slots">${slots}
          <div class="${hqCls}" data-owner="${owner}" data-faction="${fac}" data-hq="1" title="${fDef.name} · ${fDef.hqName || '总部'} · 耐久 ${S.hp}/${S.maxHp}">
            <div class="hq-top-bar">${fDef.hqName || (owner === 'enemy' ? '敌总部' : '总部')}</div>
            <div class="hq-art">${hqArt(fac)}</div>
            <div class="hq-hp-row"><span class="hq-hp">${Math.max(0, S.hp)}</span><span class="hq-hp-max">/${S.maxHp}</span></div>
            <div class="hq-fill"><i style="width:${hpPct}%"></i></div>
          </div>
          ${right}
        </div>
      </div>`;
    }

    const n = row === 'navy' ? Engine.NAVY_SLOTS : Engine.COLS;
    let slots = '';
    for (let i = 0; i < n; i++) {
      const u = UI.game.unitAt(owner, row, i);
      slots += slotHTML(owner, row, i, unitCellHTML(u));
    }
    return `<div class="${cls.join(' ')}">
      <div class="line-label"><span>${ROW_CN[row]}</span><em>${ROW_EN[row]}</em></div>
      <div class="slots ${row === 'navy' ? 'navy-slots' : 'ground-slots'}">${slots}</div>
    </div>`;
  }

  const COL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  /* 按可用高度/宽度计算战场正方形格尺寸，保证六列格子紧密相邻 */
  function updateBoardCell() {
    const game = $('game');
    const board = $('enemyBoard');
    if (!game || !board || !board.clientWidth) return;
    if (UI.isMobile) {
      // 移动端横屏：压缩行标签、海军线与行距，把高度让给陆军格
      const labelW = 30, lineGap = 3, cellGap = 1;
      const availW = board.clientWidth - labelW - lineGap;
      const navyRow = 14;
      // 总部格同时受宽度与高度约束：低高度小屏优先保证 6 列陆军格不溢出
      const hqByH = board.clientHeight - navyRow - 8 - 2 * 30;
      const hqCell = Math.max(20, Math.min(34, Math.floor((availW - 12) / 9), hqByH));
      const hqRow = hqCell + 2;
      const availH = board.clientHeight - navyRow - hqRow - 6;
      const byW = Math.floor((availW - cellGap * 5) / 6);
      const byH = Math.floor(availH / 2);
      const cell = Math.max(30, Math.min(104, byW, byH));
      game.style.setProperty('--ground-cell', cell + 'px');
      game.style.setProperty('--hq-cell', hqCell + 'px');
      game.style.setProperty('--hq-row', hqRow + 'px');
      return;
    }
    const labelW = 72, lineGap = 10, cellGap = 2;
    const availW = board.clientWidth - labelW - lineGap;
    // 1080p 宽屏下限制陆军格最大值，避免单位格过大；总部格随之放大。
    const hqCell = Math.max(52, Math.min(84, Math.floor((availW - 16) / 9)));
    const hqRow = hqCell + 6;
    const availH = board.clientHeight - 42 - hqRow - 18; // 海军线 + 总部线 + 3 处行距
    const byW = Math.floor((availW - cellGap * 5) / 6);
    const byH = Math.floor(availH / 2);
    const cell = Math.max(44, Math.min(112, byW, byH));
    game.style.setProperty('--ground-cell', cell + 'px');
    game.style.setProperty('--hq-cell', hqCell + 'px');
    game.style.setProperty('--hq-row', hqRow + 'px');
  }

  function renderBoards() {
    // 敌方：自上而下 海军线 / 总部线 / 预备线 / 前线
    $('enemyBoard').innerHTML = ['navy', 'hq', 'reserve', 'front'].map(r => lineHTML('enemy', r)).join('');
    // 我方：自上而下 前线 / 预备线 / 总部线 / 海军线
    $('playerBoard').innerHTML = ['front', 'reserve', 'hq', 'navy'].map(r => lineHTML('player', r)).join('');
    // 中央交火带：A-F 列坐标标尺 + 整线陷阱条
    const cl = $('centerline');
    if (cl) {
      let colsHTML = '';
      for (let i = 0; i < Engine.COLS; i++) colsHTML += `<span class="col-badge">COL ${COL_LETTERS[i]}</span>`;
      cl.innerHTML = `<div class="cl-tag">交火线</div><div class="cl-cols">${colsHTML}${trapStripHTML()}</div>`;
    }
    requestAnimationFrame(updateBoardCell);
  }

  /* ============================================================
   *  渲染：五分区手牌（填线步兵 / 特色陆军 / 特色空军 / 特色海军 / 研发单位）
   * ============================================================ */
  function layoutHand() {
    document.querySelectorAll('.hz-cards').forEach(box => {
      const n = box.querySelectorAll('.card').length;
      if (n <= 1) { box.style.setProperty('--z-overlap', '0px'); return; }
      const sample = box.querySelector('.card');
      const cw = sample ? Math.round(sample.getBoundingClientRect().width) || 68 : 68;
      const W = Math.max(cw, box.clientWidth - 4);
      const needed = Math.ceil((n * cw - W) / (n - 1));
      const overlap = Math.max(4, Math.min(cw - 8, needed));
      box.style.setProperty('--z-overlap', '-' + overlap + 'px');
    });
  }

  function renderHand() {
    const g = UI.game;
    const S = g.S('player');
    const wrap = $('hand');
    const canAct = g.state.active === 'player' && !UI.aiBusy && !g.state.pending && !g.state.over;

    const handCardsHTML = cards => cards.length
      ? cards.map(card => {
          const ok = canAct && g.canDeploy('player', card, null);
          const sel = UI.sel && UI.sel.kind === 'hand' && UI.sel.uid === card.uid;
          let extra = (ok ? '' : ' cant-play') + (sel ? ' selected' : '') +
            (UI.discardMode && card.typeId !== 'rifle' ? ' discardable' : '');
          return cardHTML(card, { hand: true, extra: extra, handUid: card.uid });
        }).join('')
      : '<span class="hz-empty">空</span>';

    if (UI.isMobile) {
      // 正式版 1.8 移动端：手牌不再分区，按抽取顺序从左到右排列（新牌在最右侧）
      wrap.classList.add('is-flat');
      wrap.innerHTML = `<div class="h-zone z-all">
        <div class="hz-cards">${handCardsHTML(S.hand)}</div>
      </div>`;
    } else {
      wrap.classList.remove('is-flat');
      const zones = [
        { id: 'z-rifle', label: '填线步兵', cards: S.hand.filter(c => c.typeId === 'rifle' && !c.isResearch) },
        { id: 'z-army', label: '特色陆军', cards: S.hand.filter(c => !c.isResearch && c.typeId !== 'rifle' && c.cat !== 'air' && c.cat !== 'navy') },
        { id: 'z-air', label: '特色空军', cards: S.hand.filter(c => !c.isResearch && c.cat === 'air') },
        { id: 'z-navy', label: '特色海军', cards: S.hand.filter(c => !c.isResearch && c.cat === 'navy') },
        { id: 'z-rd', label: '研发单位', cards: S.hand.filter(c => c.isResearch) }
      ];

      wrap.innerHTML = zones.map(z => {
        return `<div class="h-zone ${z.id}">
          <div class="hz-head"><span>${z.label}</span><b>${z.cards.length}</b></div>
          <div class="hz-cards">${handCardsHTML(z.cards)}</div>
        </div>`;
      }).join('');
    }
    $('handEmpty').classList.toggle('hidden', true);
    layoutHand();
  }

  /* ============================================================
   *  正式版 1.8 移动端：手牌排序与单位详情弹窗
   * ============================================================ */
  function handZoneRank(card) {
    if (card.isResearch) return 4;
    if (card.typeId === 'rifle') return 0;
    if (card.cat === 'air') return 2;
    if (card.cat === 'navy') return 3;
    return 1;
  }

  function sortHandByZone() {
    const g = UI.game;
    if (!g || g.state.over) return;
    const S = g.S('player');
    // 稳定排序：按 填线步兵 → 特色陆军 → 特色空军 → 特色海军 → 研发单位，
    // 同区内保持原有抽取顺序；排序后各区之间不留空隙。
    const indexed = S.hand.map((card, i) => ({ card, i, rank: handZoneRank(card) }));
    indexed.sort((a, b) => a.rank - b.rank || a.i - b.i);
    const sorted = indexed.map(x => x.card);
    S.hand.length = 0;
    Array.prototype.push.apply(S.hand, sorted);
    renderHand();
    showHint('手牌已按分区顺序整理（填线步兵 → 特色陆军 → 特色空军 → 特色海军 → 研发单位）', 2600);
  }

  function currentInspectTarget() {
    const g = UI.game;
    if (!g || !UI.sel) return null;
    if (UI.sel.kind === 'unit') {
      const u = g.findUnit('player', UI.sel.uid) || g.findUnit('enemy', UI.sel.uid);
      return u ? { unit: u, label: u.side === 'enemy' ? '敌方单位档案' : '我方单位档案' } : null;
    }
    if (UI.sel.kind === 'hand') {
      const c = g.S('player').hand.find(x => x.uid === UI.sel.uid);
      return c ? { unit: c, label: '手牌预览' } : null;
    }
    return null;
  }

  function openMobileUnitDetail(u, label) {
    if (!u || !UI.game) return;
    renderInspector(u, label || '单位详情');
    const html = $('inspectorBody') ? $('inspectorBody').innerHTML : '';
    openModal({
      title: '单 位 详 情 · UNIT DOSSIER',
      body: `<div class="inspector-body modal-inspector">${html}</div>`,
      foot: '<button class="btn primary" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }

  function openMobileInspectConfirm(uid) {
    const g = UI.game;
    if (!g) return;
    let u = null;
    let lbl = '单位详情';
    if (uid != null) {
      u = g.findUnit('player', uid) || g.findUnit('enemy', uid);
      lbl = u && u.side === 'enemy' ? '敌方单位档案' : '我方单位档案';
    } else {
      const target = currentInspectTarget();
      if (target) { u = target.unit; lbl = target.label; }
    }
    if (!u) { toast('请先点选一个单位或手牌', true); return; }
    openModal({
      title: '查 看 单 位 详 情',
      body: `<div class="pending-desc">是否查看 <b>${u.name}</b> 的完整属性、词条与当前状态？</div>`,
      foot: '<button class="btn" data-close="1">取消</button><button class="btn primary" data-inspect-go="1">查看详情</button>',
      closable: true,
      onFootClick: (e, close) => {
        if (e.target.closest('[data-close]')) { close(); return; }
        if (e.target.closest('[data-inspect-go]')) {
          close();
          openMobileUnitDetail(u, lbl);
        }
      }
    });
  }

  function updateHUD() {
    const g = UI.game;
    const P = g.S('player'), E = g.S('enemy');
    const cap = g.fCap('player');
    const shownCap = Math.max(cap, P.f);

    $('fValue').textContent = P.f;
    $('fCap').textContent = '/' + shownCap;
    const fGrowth = $('fGrowth');
    if (fGrowth) fGrowth.textContent = '上限 ' + (Engine.MAX_F + P.fCapBonus);
    const pips = shownCap;
    let pipHTML = '';
    for (let i = 0; i < Math.min(pips, 20); i++) pipHTML += `<i class="${i < P.f ? 'on' : ''}"></i>`;
    $('fPips').innerHTML = pipHTML;
    $('handCount').textContent = g.nonRifleHandCount('player');
    const handLimit = $('handLimit');
    if (handLimit) handLimit.textContent = ' / ' + Engine.HAND_MAX;
    $('deckCount').textContent = ' · ' + P.deck.length;
    const handBox = $('handCount').closest('.mini-stat');
    if (handBox) handBox.title = '特色+研发手牌 ' + g.nonRifleHandCount('player') + '/' + Engine.HAND_MAX +
      '；0F 填线步兵 ' + g.rifleHandCount('player') + '/' + Engine.RIFLE_HAND_MAX + '（另计）';

    // 研发点（P）与可研发提示
    $('pValue').textContent = P.p;
    const projects = D.getResearchProjects(P.faction);
    const affordableCount = projects.filter(pr => g.canResearch('player', pr.typeId)).length;
    const rdBtn = $('btnResearch');
    const rdBadge = $('researchBadge');
    if (rdBtn && rdBadge) {
      rdBtn.classList.toggle('can-rd', affordableCount > 0 && !UI.aiBusy);
      rdBadge.classList.toggle('hidden', affordableCount === 0);
      if (affordableCount > 0) rdBadge.textContent = '可研发 ' + affordableCount;
    }

    // 敌方资源（含研发点 P）
    $('enemyName').textContent = D.FACTIONS[E.faction].name + ' · 敌方';
    const enemyRes = $('enemyRes');
    if (enemyRes) enemyRes.textContent = '手牌 ' + E.hand.length + ' · F ' + E.f + ' · P ' + E.p;

    const setHp = (side, elFill, elText) => {
      const S = g.S(side);
      const pct = Math.max(0, S.hp / S.maxHp * 100);
      $(elFill).style.width = pct + '%';
      $(elText).textContent = Math.max(0, S.hp) + ' / ' + S.maxHp;
    };
    setHp('player', 'playerHpFill', 'playerHpText');
    setHp('enemy', 'enemyHpFill', 'enemyHpText');

    $('turnBadge').textContent = '第 ' + Math.max(g.state.turnOf.player, g.state.turnOf.enemy) + ' 回合';
    const ts = $('turnSide');
    if (g.state.over) {
      ts.textContent = g.state.winner === 'player' ? '胜利' : g.state.winner === 'enemy' ? '失败' : '平局';
      ts.classList.remove('enemy-turn');
    } else if (g.state.active === 'player') {
      ts.textContent = '你的回合';
      ts.classList.remove('enemy-turn');
    } else {
      ts.textContent = '敌方回合';
      ts.classList.add('enemy-turn');
    }

    $('btnEndTurn').disabled = !g.canEndTurn('player') || UI.aiBusy;

    const undoBtn = $('btnUndo');
    if (undoBtn) {
      undoBtn.disabled = !g.canUndo() || UI.aiBusy;
      undoBtn.title = g.canUndo() ? '撤销最近一次玩家行动：' + g.undoLabel() + '（Ctrl+Z）' : '当前没有可撤销的行动';
    }
    const discardBtn = $('btnDiscard');
    const canDiscard = g.state.active === 'player' && !UI.aiBusy && !g.state.pending &&
      !g.state.over && g.nonRifleHandCount('player') >= Engine.HAND_MAX;
    if (discardBtn) {
      discardBtn.disabled = !canDiscard;
      discardBtn.classList.toggle('armed', UI.discardMode);
      discardBtn.title = canDiscard
        ? '手动弃牌模式：点击一张特色/研发手牌弃置，获得 2F'
        : '仅在手牌已满（' + Engine.HAND_MAX + '）时可手动弃牌';
    }
    if (!canDiscard) UI.discardMode = false;

    // 移动端：选中单位 / 手牌后可查看详情；可随时整理手牌
    const mobileInspect = $('btnMobileInspect');
    if (mobileInspect) {
      mobileInspect.disabled = !UI.sel || !!g.state.over;
      mobileInspect.title = UI.sel ? '查看当前选中单位 / 手牌的完整属性与词条' : '请先点选一个单位或手牌';
    }
    const sortBtn = $('btnSortHand');
    if (sortBtn) sortBtn.disabled = !!g.state.over;
  }

  function renderInspector(overrideUnit, label) {
    const g = UI.game;
    const box = $('inspectorBody');
    const tagEl = $('inspTag');
    if (!box || !g) return;

    let u = overrideUnit || null;
    let tagText = label || '待命';

    if (!u && UI.sel) {
      if (UI.sel.kind === 'unit') {
        u = g.findUnit('player', UI.sel.uid);
        if (u) tagText = '已选中单位';
      } else if (UI.sel.kind === 'hand') {
        u = g.S('player').hand.find(c => c.uid === UI.sel.uid);
        if (u) tagText = '已选中手牌';
      }
    }

    if (tagEl) tagEl.textContent = tagText;
    if (!u) {
      box.innerHTML = '<div class="insp-empty">悬停或点击任意卡牌/单位<br>查看完整属性、词条与技能说明</div>';
      return;
    }

    const fac = D.FACTIONS[u.faction || (u.side ? g.S(u.side).faction : 'eagle')] || {};
    const cat = D.CATS[u.cat] || { name: '', color: '#cfa556' };
    const posStr = u.pos ? (ROW_CN[u.pos.row] + ' · COL ' + (COL_LETTERS[u.pos.idx] || (u.pos.idx + 1))) : '手牌';
    const fuelNow = u.side ? g.fuelCost(u.side, u) : (u.fuel || 0);
    const statusParts = [];
    if (u.isResearch) statusParts.push('阵营研发专属');
    if (u.heavyArmor > 0) statusParts.push('【重甲】' + u.heavyArmor + '（减免等量【反坦】/【防空】伤害，含【空军反坦】【空军防空】）');
    if (u.selfDef > 0) statusParts.push('【自卫】' + u.selfDef + '（被战斗机攻击时按此数值反击）');
    if (u.striveBonus > 0) statusParts.push('奋战次数 +' + u.striveBonus + '（将领加成）');
    if (u.sluggish) statusParts.push('【迟滞】（本回合无法移动）');
    if (u.atkZeroBy) statusParts.push('受【空优】压制（攻击力归零）');
    if (u.reloading) {
      statusParts.push(u.cat === 'air'
        ? '【装弹】中（本回合无法攻击、【扫射】，且无法触发【护航】）'
        : '【装弹】中（本回合无法攻击；总部线不拦截）');
    }
    if (u.suppressed) statusParts.push('被【压制】（无法行动）');

    const kws = (u.tags || []).filter(t => KEY[t]).map(t =>
      `<div class="insp-kw-item"><b class="kw-solid">【${KEY[t].n}】</b>${KW(KEY[t].d)}</div>`).join('');

    box.innerHTML = `
      <div class="insp-top" style="--cc:${cat.color}">
        <div class="insp-art">${unitArt(u)}</div>
        <div>
          <div class="insp-title">${u.name}</div>
          <div class="insp-sub">${fac.name || ''} · <b class="unit-type">${unitTypeLabel(u)}</b> · ${cat.name}${u.mech ? ' · 机械化' : ''} · ${posStr}</div>
        </div>
      </div>
      <div class="insp-stats">
        <div class="insp-stat"><span>费用</span><b>${u.cost != null ? u.cost + 'F' : '-'}</b></div>
        <div class="insp-stat"><span>攻击</span><b>${u.atkZeroBy ? 0 : u.atk}</b></div>
        <div class="insp-stat"><span>防御</span><b>${u.def}/${u.maxDef}</b></div>
        <div class="insp-stat"><span>油费</span><b>${fuelNow}${fuelNow !== (u.fuel || 0) ? '（战术）' : ''}</b></div>
      </div>
      ${statusParts.length ? `<div class="insp-kw-item" style="border-left-color:#e85d54"><b>状态</b>${KW(statusParts.join(' · '))}</div>` : ''}
      ${u.desc ? `<div class="insp-kw-item"><b>效果</b>${KW(u.desc)}</div>` : ''}
      <div class="insp-kws">${kws || (u.desc ? '' : '<div class="insp-kw-item">无特殊词条</div>')}</div>`;
  }

  /* ============================================================
   *  左侧技能操作悬浮框（仅显示当前选中我方单位的主动技能）
   * ============================================================ */
  function renderSkillActions() {
    const box = $('skillActions');
    const list = $('skillButtons');
    const nameEl = $('skillUnit');
    if (!box || !list) return;
    const g = UI.game;
    let u = null;
    if (g && UI.sel && UI.sel.kind === 'unit') u = g.findUnit('player', UI.sel.uid);
    const abilities = u && !g.state.over ? g.abilitiesOf(u) : [];
    if (!abilities.length) {
      box.classList.add('hidden');
      list.innerHTML = '';
      if (nameEl) nameEl.textContent = '';
      return;
    }
    box.classList.remove('hidden');
    if (nameEl) nameEl.textContent = u.name || '';
    list.innerHTML = abilities.map(ab => {
      const can = g.canUseAbility('player', u, ab.id);
      let why = ab.desc || '';
      if (!can) {
        if (!u.ready || u.acted) why = '该单位本回合已行动完毕';
        else if (u.moved) why = '换位后无法使用技能';
        else if (u.suppressed) why = '该单位被【压制】，无法使用技能';
        else if (u.reloading) why = '该单位正在【装弹】，无法使用技能';
        else why = '当前经费不足，或技能暂时不可用';
      }
      return `<button class="btn tiny ba-btn sa-btn" data-skill="${ab.id}" data-unit="${u.uid}" title="${why}" ${can ? '' : 'disabled'}>
        【${ab.name}】<small>${ab.cost}F</small>
      </button>`;
    }).join('');
  }

  function updateLog() {
    const list = $('logList');
    const entries = UI.game.state.log.slice(-80);
    list.innerHTML = entries.map(l => `<div class="log-item t-${l.cls || 'sys'}">${l.text}</div>`).join('');
  }

  /* ============================================================
   *  历史战役目标追踪
   * ============================================================ */
  function evalCampaignObjective(camp, g, obj) {
    const st = g.campaignState || { targets: [], protected: [] };
    const own = g.unitsOf('player');
    const enemy = g.unitsOf('enemy');
    switch (obj.type) {
      case 'destroy_targets': {
        const total = (st.targets || []).length;
        const alive = (st.targets || []).filter(uid => g.findUnit('enemy', uid)).length;
        return { done: total > 0 && alive === 0, progress: (total - alive) + '/' + total };
      }
      case 'protect': {
        const total = (st.protected || []).length;
        const alive = (st.protected || []).filter(uid => g.findUnit('player', uid)).length;
        return { done: total > 0 && alive === total, progress: alive + '/' + total };
      }
      case 'hold':
        return { done: g.state.turnOf.player >= obj.turns, progress: Math.min(g.state.turnOf.player, obj.turns) + '/' + obj.turns };
      case 'breakthrough': {
        const n = own.filter(u => u.pos && u.pos.owner === 'enemy' && u.pos.row === 'reserve').length;
        return { done: n >= (obj.count || 1), progress: n + '/' + (obj.count || 1) };
      }
      case 'control': {
        const n = own.filter(u => u.pos && u.pos.owner === 'enemy' && u.pos.row === (obj.row || 'front')).length;
        return { done: n >= (obj.count || 1), progress: n + '/' + (obj.count || 1) };
      }
      case 'kill_count': {
        const n = g.state.kills.player || 0;
        return { done: n >= obj.count, progress: n + '/' + obj.count };
      }
      case 'hq_damage': {
        const E = g.S('enemy');
        const n = Math.max(0, E.maxHp - Math.max(0, E.hp));
        return { done: n >= obj.amount, progress: n + '/' + obj.amount };
      }
      case 'survive_hq':
        return { done: g.S('player').hp >= obj.amount, progress: Math.max(0, g.S('player').hp) + '/' + obj.amount };
      case 'destroy_hq':
        return { done: g.S('enemy').hp <= 0, progress: Math.max(0, g.S('enemy').hp) + ' HP' };
      default:
        return { done: false, progress: '—' };
    }
  }

  function campaignObjectiveStates(camp, g) {
    return (camp.objectives || []).map(o => Object.assign({ obj: o }, evalCampaignObjective(camp, g, o)));
  }

  function checkCampaignOutcome(g) {
    const camp = UI.activeCampaign;
    if (!camp || !g || UI.tutorialMode || g.state.over) return;
    const states = campaignObjectiveStates(camp, g);
    const st = g.campaignState || {};
    if (states.length && states.every(x => x.done)) {
      g.state.over = true;
      g.state.winner = 'player';
      g.state.campaignResult = '所有主胜利条件达成';
      st.wonByObjective = true;
      g.log('player', '【战役胜利】' + camp.title + '：所有主目标达成！', 'sys');
      g.ev({ t: 'over', winner: 'player' });
      setTimeout(showResult, 420);
      return;
    }
    if (st.maxTurns && g.state.turnOf.player > st.maxTurns) {
      g.state.over = true;
      g.state.winner = 'enemy';
      g.state.campaignResult = '超过作战时限，未能完成主目标';
      g.log('player', '【战役失败】超过第 ' + st.maxTurns + ' 个己方回合的作战时限。', 'sys');
      g.ev({ t: 'over', winner: 'enemy' });
      setTimeout(showResult, 420);
    }
  }

  function renderCampaignBar() {
    const bar = $('campaignBar');
    const g = UI.game;
    const camp = UI.activeCampaign;
    if (!bar) return;
    if (!camp || !g || UI.tutorialMode) {
      bar.classList.add('hidden');
      return;
    }
    const states = campaignObjectiveStates(camp, g);
    const st = g.campaignState || {};
    bar.classList.remove('hidden');
    bar.innerHTML = `<div class="camp-bar-head"><b>⚑ ${camp.title}</b><span>${camp.era} · ${camp.subtitle || ''}${st.maxTurns ? ' · 第 ' + Math.min(g.state.turnOf.player, st.maxTurns + 1) + '/' + st.maxTurns + ' 回合' : ''}</span></div>
      <div class="camp-bar-goals">${states.map(x => `<span class="${x.done ? 'done' : ''}">${x.done ? '✓' : '○'} ${x.obj.label}（${x.progress}）</span>`).join('')}</div>
      ${camp.bonus && camp.bonus.length ? `<div class="camp-bar-bonus">功勋：${camp.bonus.map(b => b.label.replace(/^额外：/, '')).join(' · ')}</div>` : ''}`;
  }

  /* ============================================================
   *  渲染：总入口
   * ============================================================ */
  function render() {
    const cg = UI.game;
    if (!UI.game) return;
    checkCampaignOutcome(cg);
    renderBoards();
    renderHand();
    renderTacticPanel();
    renderGeneralPanel();
    renderEnemyIntel();
    renderCampaignBar();
    updateHUD();
    renderInspector();
    renderSkillActions();
    updateLog();
    $('logList').scrollTop = $('logList').scrollHeight;
    flashTurn();
    drawPersistentFx();
    checkTutorialProgress();
  }

  /* ============================================================
   *  选中与高亮（含换位高亮 + 战场直接目标高亮）
   * ============================================================ */
  function clearTargets() {
    UI.targets = { deploy: new Set(), moves: new Set(), attacks: new Set(), swaps: new Map(), hq: false };
    UI.pendingTargets = new Set();
  }

  function renderTargetBanner() {
    const g = UI.game;
    const banner = $('targetBanner');
    const txt = $('targetBannerText');
    const skipBtn = $('btnTargetSkip');
    if (!banner || !g) return;
    const p = g.state.pending;
    if (p && p.side === 'player') {
      banner.classList.remove('hidden');
      txt.textContent = UI.engineerSubOpt ? UI.engineerSubOpt.label : (p.label || '请直接点击战场上高亮的目标单位');
      skipBtn.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function computeTargets() {
    clearTargets();
    const g = UI.game;
    if (!g || UI.aiBusy || g.state.over) { renderTargetBanner(); return; }

    // 战场直接选目标模式（不再弹窗）
    const p = g.state.pending;
    if (p && p.side === 'player') {
      if (UI.engineerSubOpt) {
        UI.engineerSubOpt.targets.forEach(uid => UI.pendingTargets.add(uid));
      } else if (p.targets && p.targets.length) {
        p.targets.forEach(uid => UI.pendingTargets.add(uid));
      }
      renderTargetBanner();
      return;
    }
    UI.engineerSubOpt = null;
    renderTargetBanner();

    if (!UI.sel) return;
    if (UI.sel.kind === 'hand') {
      const card = g.S('player').hand.find(c => c.uid === UI.sel.uid);
      if (!card) return;
      if (g.S('player').f < card.cost) return;
      g.deployRows('player', card).forEach(c => UI.targets.deploy.add('player|' + c.row + '|' + c.idx));
    } else if (UI.sel.kind === 'unit') {
      const u = g.findUnit('player', UI.sel.uid);
      if (!u) return;
      if (g.state.active === 'player' && g.S('player').f >= g.fuelCost('player', u)) {
        g.legalMoves('player', u).forEach(m => UI.targets.moves.add(m.owner + '|' + m.row + '|' + m.idx));
        g.legalSwaps('player', u).forEach(s => UI.targets.swaps.set(s.owner + '|' + s.row + '|' + s.idx, s.uid));
        const t = g.legalTargets('player', u);
        t.units.forEach(d => UI.targets.attacks.add(d.pos.owner + '|' + d.pos.row + '|' + d.pos.idx));
        UI.targets.hq = t.hq;
      }
    }
  }

  function setSel(sel) {
    hideCombatPreview();
    UI.sel = sel;
    computeTargets();
    render();
    if (sel && sel.kind === 'unit') {
      const u = UI.game.findUnit('player', sel.uid);
      if (u) {
        VOICE.speak(u.faction || UI.game.S('player').faction);
        if (UI.tutorialMode) {
          UI.tutStats.selTypes = UI.tutStats.selTypes || {};
          UI.tutStats.selTypes[u.typeId] = true;
        }
      }
      if (u && (!u.ready || u.acted)) showHint('该单位本回合已行动完毕');
      else if (u && u.suppressed) showHint('该单位被压制，无法行动');
      else if (u && u.sluggish) showHint('该单位处于【迟滞】状态，本回合无法移动，但仍可攻击');
      else if (u && UI.targets.swaps && UI.targets.swaps.size) showHint('可点击 ⇄ / ⇅ 相邻友军换位；换位算作移动，之后仅可攻击');
      else if (u && UI.isMobile) showHint('已选中单位；点击左侧「查看详情」可查看属性与词条', 2600);
    } else if (sel && sel.kind === 'hand') {
      showHint(UI.isMobile
        ? '点击绿色高亮格子部署；手牌可左右滑动查看'
        : '点击绿色高亮格子部署，或拖拽手牌放到高亮格子');
    }
    checkTutorialProgress();
  }

  function showHint(text, ms) {
    const bar = $('hintBar');
    bar.textContent = text;
    bar.classList.add('show');
    clearTimeout(UI.hintTimer);
    UI.hintTimer = setTimeout(() => bar.classList.remove('show'), ms || 2000);
  }

  function toast(text, bad) {
    const t = $('toast');
    t.textContent = text;
    t.classList.toggle('bad', !!bad);
    t.classList.add('show');
    clearTimeout(UI.toastTimer);
    UI.toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  /* ============================================================
   *  动作执行
   * ============================================================ */
  function applyAction(side, fn) {
    const g = UI.game;
    g.clearEvents();
    try {
      fn();
    } catch (e) {
      toast(e.message || '操作失败', true);
      g.clearEvents();
      return false;
    }
    return true;
  }

  function actPlayer(fn, opts) {
    opts = opts || {};
    const g = UI.game;
    if (g.state.over || UI.aiBusy) return false;
    if (g.state.pending) { showPending(); return false; }
    if (g.state.active !== 'player') { toast('现在是敌方回合', true); return false; }
    if (!opts.noUndo) g.pushUndo(opts.undoLabel || '行动');
    const ok = applyAction('player', fn);
    if (!ok) { g.clearUndo(); render(); return false; }
    const evs = g.state.events.slice();
    noteTutorialEvents(evs);
    const rects = captureRects(evs);
    if (!opts.keepSel) UI.sel = null;
    computeTargets();
    render();
    animate(evs, rects);
    if (g.state.pending) {
      if (g.state.pending.targets && g.state.pending.targets.length) {
        // 直接高亮战场目标，不弹窗
        computeTargets();
        render();
      } else {
        renderPendingModal();
      }
      return true;
    }
    if (g.state.over) { setTimeout(showResult, 420); return true; }
    // 海军支援等效果会直接结束我方回合
    if (g.state.active === 'enemy') { runAI(); return true; }
    return true;
  }

  function captureRects(evs) {
    const out = {};
    evs.forEach(e => {
      [e.unit, e.from, e.to, e.target].forEach(id => {
        if (id == null || out[id]) return;
        const n = document.querySelector(`[data-uid="${id}"]`);
        if (n) out[id] = n.getBoundingClientRect();
      });
    });
    return out;
  }

  function doDeploy(cardUid, target) {
    const g = UI.game;
    actPlayer(() => g.deploy('player', cardUid, target), { undoLabel: '部署' });
  }

  function doMove(unitUid, target) {
    const g = UI.game;
    const keep = { keepSel: true, undoLabel: '移动' };
    actPlayer(() => g.move('player', unitUid, target), keep);
  }

  function doSwap(unitUid, targetUid) {
    const g = UI.game;
    actPlayer(() => g.swap('player', unitUid, targetUid), { keepSel: true, undoLabel: '换位' });
  }

  function doAttack(unitUid, target) {
    const g = UI.game;
    const ok = actPlayer(() => g.attack('player', unitUid, target), { undoLabel: '攻击' });
    if (!ok) return;
    // 护航由防守方选择；当防守方是 AI 时立即自动选出护航战斗机
    if (g.state.pending && g.state.pending.side === 'enemy') {
      const ch = AI.resolvePending(g, 'enemy', UI.diff);
      if (ch && ch.type === 'choose') {
        try { g.choose('enemy', ch.optionId, ch.targetUid); } catch (e) { console.warn('护航结算失败', e); }
      }
      const evs = g.state.events.slice();
      const rects = captureRects(evs);
      computeTargets();
      render();
      animate(evs, rects);
      if (g.state.over) setTimeout(showResult, 500);
    }
  }

  function doAbility(unitUid, abilityId) {
    const g = UI.game;
    actPlayer(() => g.useAbility('player', unitUid, abilityId), { undoLabel: '技能' });
  }

  function doDiscard(cardUid) {
    const g = UI.game;
    UI.discardMode = false;
    actPlayer(() => g.discardCard('player', cardUid), { undoLabel: '弃牌' });
    render();
  }

  function doUndo() {
    const g = UI.game;
    if (!g || !g.canUndo() || UI.aiBusy) return;
    const label = g.undoLabel();
    closeModal();
    UI.discardMode = false;
    UI.sel = null;
    try { g.undoLast(); } catch (e) { toast(e.message, true); return; }
    noteTutorialEvents(g.state.events.slice());
    computeTargets();
    render();
    toast('已撤销：' + label);
    showCenterFx('【撤销】' + label, 'fx-good');
  }

  /* ============================================================
   *  点击处理
   * ============================================================ */
  function onBoardClick(e) {
    const g = UI.game;
    if (!g || g.state.over) return;
    if (UI.aiBusy) { showHint('敌方正在行动……'); return; }

    const cardEl = e.target.closest('.card');
    const hqEl = e.target.closest('.hq-card');
    const slotEl = e.target.closest('.slot');

    // 战场直接点击目标模式（不再弹窗选择单位）
    if (g.state.pending) {
      if (UI.pendingTargets && UI.pendingTargets.size > 0) {
        if (cardEl) {
          const uid = +cardEl.dataset.uid;
          if (UI.pendingTargets.has(uid)) {
            if (UI.engineerSubOpt) {
              const optId = UI.engineerSubOpt.id;
              UI.engineerSubOpt = null;
              doChoose(optId, uid);
            } else {
              doChoose(uid);
            }
            return;
          }
        }
        showHint('请直接点击战场上金色高亮的目标单位');
        return;
      }
      showPending();
      return;
    }

    // 点击敌方总部
    if (hqEl && hqEl.dataset.owner === 'enemy') {
      if (UI.sel && UI.sel.kind === 'unit' && UI.targets.hq) {
        requestAttack(UI.sel.uid, { kind: 'hq' });
        return;
      }
      if (UI.sel && UI.sel.kind === 'unit') {
        hintCannotTarget(g.findUnit('player', UI.sel.uid), null, true);
        return;
      }
      showHint('需要我方单位突入敌方预备线（或由战斗机配合突入部队空袭）才能攻击总部');
      return;
    }

    // 点击手牌选择
    if (UI.sel && UI.sel.kind === 'hand') {
      if (slotEl && UI.targets.deploy.has(slotEl.dataset.owner + '|' + slotEl.dataset.row + '|' + slotEl.dataset.idx)) {
        doDeploy(UI.sel.uid, { owner: slotEl.dataset.owner, row: slotEl.dataset.row, idx: +slotEl.dataset.idx });
        return;
      }
      // 点到自己的单位则改为选中
      if (cardEl && cardEl.dataset.side === 'player') { setSel({ kind: 'unit', uid: +cardEl.dataset.uid }); return; }
      setSel(null);
      return;
    }

    // 点击目标格子（攻击/移动）
    if (slotEl) {
      const key = slotEl.dataset.owner + '|' + slotEl.dataset.row + '|' + slotEl.dataset.idx;
      if (UI.sel && UI.sel.kind === 'unit') {
        if (UI.targets.attacks.has(key)) {
          const d = g.unitAt(slotEl.dataset.owner, slotEl.dataset.row, +slotEl.dataset.idx);
          const a = g.findUnit('player', UI.sel.uid);
          if (d && a) {
            const legal = g.legalTargets('player', a);
            if (legal.units.some(x => x.uid === d.uid)) { requestAttack(UI.sel.uid, { kind: 'unit', uid: d.uid }); return; }
          }
          setSel(null);
          showHint('该单位当前无法攻击此目标');
          return;
        }
        if (UI.targets.moves.has(key)) {
          doMove(UI.sel.uid, { owner: slotEl.dataset.owner, row: slotEl.dataset.row, idx: +slotEl.dataset.idx });
          return;
        }
        if (UI.targets.swaps && UI.targets.swaps.has(key)) {
          doSwap(UI.sel.uid, UI.targets.swaps.get(key));
          return;
        }
      }
    }

    // 选中单位
    if (cardEl) {
      const side = cardEl.dataset.side;
      const uid = +cardEl.dataset.uid;
      if (side === 'player') {
        setSel({ kind: 'unit', uid });
        return;
      }
      if (UI.sel && UI.sel.kind === 'unit') {
        const a = g.findUnit('player', UI.sel.uid);
        const d = g.findUnit('enemy', uid);
        hintCannotTarget(a, d, false);
        return;
      }
      // 移动端：未选中我方单位时，点选敌方单位询问是否查看单位详情
      if (UI.isMobile) { openMobileInspectConfirm(uid); return; }
      showHint('先选择一个我方单位');
      return;
    }

    if (UI.sel) { setSel(null); return; }
  }

  function bindBattleInteractions() {
    let dragging = null;
    const boards = [$('playerBoard'), $('enemyBoard')];
    const clearDrag = () => {
      dragging = null;
      document.body.classList.remove('is-dragging');
      document.querySelectorAll('.drop-ok,.dragging').forEach(n => n.classList.remove('drop-ok', 'dragging'));
    };
    [$('hand'), ...boards].forEach(root => root.addEventListener('dragstart', e => {
      const card = e.target.closest('.card');
      const g = UI.game;
      if (!card || !g || g.state.over || UI.aiBusy || g.state.pending || g.state.active !== 'player') { e.preventDefault(); return; }
      const hand = card.dataset.handUid != null;
      if (!hand && card.dataset.side !== 'player') { e.preventDefault(); return; }
      if (hand && card.classList.contains('cant-play')) { e.preventDefault(); return; }
      dragging = { kind: hand ? 'hand' : 'unit', uid: +(hand ? card.dataset.handUid : card.dataset.uid) };
      UI.sel = dragging;
      computeTargets();
      e.dataTransfer.setData('text/plain', String(dragging.uid));
      e.dataTransfer.effectAllowed = 'move';
      card.classList.add('dragging');
      document.body.classList.add('is-dragging');
      document.querySelectorAll('.slot').forEach(slot => {
        const key = slot.dataset.owner + '|' + slot.dataset.row + '|' + slot.dataset.idx;
        if (UI.targets.deploy.has(key) || UI.targets.moves.has(key) || UI.targets.attacks.has(key) || UI.targets.swaps.has(key)) slot.classList.add('drop-ok');
      });
      const hq = document.querySelector('.enemy-board .hq-card');
      if (hq && UI.targets.hq) hq.classList.add('drop-ok');
    }));
    boards.forEach(root => {
      root.addEventListener('dragover', e => { if (dragging && e.target.closest('.drop-ok')) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } });
      root.addEventListener('drop', e => {
        if (!dragging) return;
        e.preventDefault();
        const legal = e.target.closest('.drop-ok');
        const sel = dragging;
        clearDrag();
        UI.sel = sel;
        if (legal) onBoardClick(e);
        else showHint('请拖到高亮格子或目标，拖到其他位置不会执行操作');
        render();
      });
      root.addEventListener('mouseover', e => {
        const g = UI.game;
        if (!g || UI.aiBusy || g.state.pending || !UI.sel || UI.sel.kind !== 'unit') return;
        const a = g.findUnit('player', UI.sel.uid);
        const card = e.target.closest('.card[data-side="enemy"]');
        const hq = e.target.closest('.hq-card[data-owner="enemy"]');
        if (card) {
          const d = g.findUnit('enemy', +card.dataset.uid);
          if (d && !g.whyCannotTarget(a, d)) showCombatPreview(a, { kind: 'unit', uid: d.uid }, card);
          else { hideCombatPreview(); hintCannotTarget(a, d, false); }
        } else if (hq) {
          if (UI.targets.hq) showCombatPreview(a, { kind: 'hq' }, hq);
          else { hideCombatPreview(); hintCannotTarget(a, null, true); }
        }
      });
      root.addEventListener('mouseout', e => { const n = e.target.closest('.card,.hq-card'); if (n && !n.contains(e.relatedTarget)) hideCombatPreview(); });
    });
    document.addEventListener('dragend', () => { if (dragging) { clearDrag(); render(); } });
    $('hand').addEventListener('transitionend', layoutHand);
  }

  function onHandClick(e) {
    const g = UI.game;
    if (!g || g.state.over) return;
    const cardEl = e.target.closest('[data-hand-uid]');
    if (!cardEl) return;
    if (UI.aiBusy) { showHint('敌方正在行动……'); return; }
    if (g.state.pending) { showPending(); return; }
    if (g.state.active !== 'player') { showHint('现在是敌方回合'); return; }
    const uid = +cardEl.dataset.handUid;
    const card = g.S('player').hand.find(c => c.uid === uid);
    if (!card) return;
    if (UI.discardMode) {
      if (card.typeId === 'rifle') { toast('填线步兵不计入手牌上限，不能手动弃置', true); return; }
      if (g.nonRifleHandCount('player') < Engine.HAND_MAX) {
        UI.discardMode = false;
        render();
        toast('手牌已不满 ' + Engine.HAND_MAX + ' 张，无法继续弃牌', true);
        return;
      }
      doDiscard(uid);
      return;
    }
    if (UI.sel && UI.sel.kind === 'hand' && UI.sel.uid === uid) { setSel(null); return; }
    if (card.cost > g.S('player').f) { toast('F 经费不足（需要 ' + card.cost + 'F）', true); return; }
    if (!g.deployRows('player', card).length) { toast('没有可用的部署位置', true); return; }
    if (g.S('player').flags.noDeploy) { toast('本回合无法部署单位', true); return; }
    setSel({ kind: 'hand', uid });
  }

  /* ============================================================
   *  动画与特效
   * ============================================================ */
  function sx(rect) { return rect.left + rect.width / 2; }
  function sy(rect) { return rect.top + rect.height / 2; }

  function svgPt(el) {
    const svg = $('fxSvg');
    if (!svg || !el) return null;
    const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : el;
    const s = svg.getBoundingClientRect();
    return { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top };
  }

  function drawShot(fromEl, toEl, kind) {
    const svg = $('fxSvg');
    const a = svgPt(fromEl), b = svgPt(toEl);
    if (!svg || !a || !b) return;
    const ns = 'http://www.w3.org/2000/svg';
    const path = document.createElementNS(ns, 'path');
    const midX = (a.x + b.x) / 2;
    const arc = kind === 'shell' ? -46 : kind === 'air' ? -28 : kind === 'intercept' ? 8 : -16;
    const midY = (a.y + b.y) / 2 + arc;
    path.setAttribute('d', 'M' + a.x + ' ' + a.y + ' Q ' + midX + ' ' + midY + ' ' + b.x + ' ' + b.y);
    path.setAttribute('class', 'fx-beam');
    if (kind === 'intercept') {
      path.setAttribute('stroke', '#ff4d42');
      path.setAttribute('stroke-width', '3.2');
    } else if (kind === 'air') {
      path.setAttribute('stroke', '#7ecbff');
      path.setAttribute('stroke-width', '2.2');
    } else if (kind === 'shell') {
      path.setAttribute('stroke', '#f0c36a');
      path.setAttribute('stroke-width', '2.8');
    } else if (kind === 'mg') {
      path.setAttribute('stroke', '#ffe08a');
      path.setAttribute('stroke-width', '1.8');
    } else {
      path.setAttribute('stroke', '#e8d2a0');
      path.setAttribute('stroke-width', '2');
    }
    svg.appendChild(path);
    const ring = document.createElementNS(ns, 'circle');
    ring.setAttribute('cx', b.x); ring.setAttribute('cy', b.y);
    ring.setAttribute('r', '7');
    ring.setAttribute('class', 'fx-ring');
    ring.setAttribute('stroke', kind === 'intercept' ? '#ff6d61' : '#ffe7a3');
    svg.appendChild(ring);
    setTimeout(() => { path.remove(); ring.remove(); }, 380);
  }

  function drawPersistentFx() {
    const svg = $('fxSvg');
    const g = UI.game;
    if (!svg || !g) return;
    Array.from(svg.querySelectorAll('.fx-cover, .fx-watch')).forEach(n => n.remove());
    const ns = 'http://www.w3.org/2000/svg';
    const addLine = (fromEl, toEl, cls) => {
      const a = svgPt(fromEl), b = svgPt(toEl);
      if (!a || !b) return;
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M' + a.x + ' ' + a.y + ' L ' + b.x + ' ' + b.y);
      p.setAttribute('class', cls);
      svg.appendChild(p);
    };
    ['player', 'enemy'].forEach(side => {
      g.unitsOf(side).forEach(u => {
        if (!u.pos || u.pos.row === 'hq' || u.pos.row === 'navy') return;
        if (!g.hasTag(u, 'cover') || g.isSmokeActive(u)) return;
        const fromEl = document.querySelector('[data-uid="' + u.uid + '"]');
        const arr = g.B(u.pos.owner, u.pos.row);
        [arr[u.pos.idx - 1], arr[u.pos.idx + 1]].forEach(nb => {
          if (!nb || nb.side !== u.side) return;
          const toEl = document.querySelector('[data-uid="' + nb.uid + '"]');
          addLine(fromEl, toEl, 'fx-cover');
        });
      });
      g.unitsOf(side).forEach(u => {
        if (g.interceptStatus(u) !== 'ready' || !u.pos || u.pos.row !== 'hq') return;
        const fromEl = document.querySelector('[data-uid="' + u.uid + '"]');
        const hq = document.querySelector((side === 'player' ? '.player-board' : '.enemy-board') + ' .hq-card');
        addLine(fromEl, hq, 'fx-watch');
      });
    });
  }

  function hideCombatPreview() {
    const box = $('combatPreview');
    if (box) box.classList.add('hidden');
  }

  function previewPillsHTML(pv) {
    const pills = [];
    if (pv.randomDodge) pills.push('<span class="cp-pill warn">⚠ 游击闪避：伤害及击毁结果为命中时预估</span>');
    if (pv.prevented) pills.push('<span class="cp-pill warn">⚠ 行动前被击毁，攻击无法执行</span>');
    pills.push(`<span class="cp-pill dmg">预计伤害 ${pv.dmg}${pv.heavyReduced ? '（重甲-' + pv.heavyReduced + '）' : ''}</span>`);
    if (pv.kills) pills.push('<span class="cp-pill kill">可击毁</span>');
    if (pv.aaRisk) pills.push('<span class="cp-pill warn">⚠ 敌防空拦截 -' + pv.aaRisk + '</span>');
    if (pv.atIntercept) pills.push('<span class="cp-pill warn">⚠ 敌反坦拦截 -' + pv.atIntercept + '</span>');
    if (pv.ambushFirst) pills.push('<span class="cp-pill warn">⚠ 敌伏击先手 -' + pv.ambushFirst + '</span>');
    if (pv.atFirst) pills.push('<span class="cp-pill warn">⚠ 敌反坦先手 -' + pv.atFirst + '</span>');
    if (pv.escort) pills.push('<span class="cp-pill warn">⚠ 敌方战斗机可【护航】拦截</span>');
    if (pv.selfDef) pills.push('<span class="cp-pill warn">自卫反击 -' + pv.selfDef + '</span>');
    if (pv.mutual50) pills.push('<span class="cp-pill warn">⚠ 50% 同归于尽</span>');
    if (pv.willSluggish) pills.push('<span class="cp-pill warn">⚡ 触发迟滞</span>');
    if (pv.blockAirSuicide) pills.push('<span class="cp-pill warn">⚠ 制空反杀</span>');
    if (pv.counterDmg) pills.push('<span class="cp-pill warn">反击 -' + pv.counterDmg + '</span>');
    if (pv.stealthSafe) pills.push('<span class="cp-pill safe">隐蔽狙击（不受反击）</span>');
    if (pv.willDie) pills.push('<span class="cp-pill warn">⚠ 我方可能阵亡</span>');
    return pills.join('');
  }

  function showCombatPreview(a, target, anchorEl) {
    const g = UI.game;
    const box = $('combatPreview');
    if (!g || !box || !a || !target) return;
    const pv = g.previewAttack('player', a, target);
    if (!pv) { hideCombatPreview(); return; }
    const pills = previewPillsHTML(pv);
    box.innerHTML = `<div class="cp-head"><span>战前预判</span><span>${a.name}</span></div><div class="cp-row">${pills}</div>`;
    box.classList.remove('hidden');
    const r = anchorEl ? anchorEl.getBoundingClientRect() : { left: 200, top: 200, width: 80, height: 40 };
    let left = r.left + r.width / 2 - 120;
    let top = r.top - 8 - 72;
    if (top < 8) top = r.bottom + 8;
    left = Math.max(8, Math.min(left, window.innerWidth - 288));
    box.style.left = left + 'px';
    box.style.top = top + 'px';
  }

  function requestAttack(unitUid, target) {
    const g = UI.game;
    if (!g.findUnit('player', unitUid)) return;
    doAttack(unitUid, target);
  }

  function hintCannotTarget(a, d, hq) {
    const g = UI.game;
    if (!g || !a) return;
    const reason = hq ? g.whyCannotAttackHQ(a) : g.whyCannotTarget(a, d);
    showHint('无法攻击：' + (reason || '该目标当前不可选'), 3200);
  }

  function spawnFloat(rect, text, cls) {
    if (!rect) return;
    const n = document.createElement('div');
    n.className = 'float-num ' + (cls || '');
    n.textContent = text;
    n.style.left = sx(rect) + 'px';
    n.style.top = sy(rect) + 'px';
    n.style.transform = 'translate(-50%, -50%)';
    $('fx').appendChild(n);
    setTimeout(() => n.remove(), 950);
  }

  /* 页面正中间醒目浮动交互播报 */
  function showCenterFx(text, cls) {
    const stack = $('centerFx');
    if (!stack || !text) return;
    const item = document.createElement('div');
    item.className = 'center-fx-item ' + (cls || '');
    item.textContent = text;
    stack.appendChild(item);
    while (stack.children.length > 3) stack.firstChild.remove();
    setTimeout(() => item.remove(), 1950);
  }

  function animate(evs, rects) {
    if (!evs || !evs.length) return;
    const g = UI.game;
    let hitSounds = 0;
    evs.forEach(e => {
      if (e.t === 'damage') {
        const r = rects[e.unit] || rectOf(e.unit);
        spawnFloat(r, '-' + e.amount, '');
        const node = document.querySelector(`[data-uid="${e.unit}"]`);
        if (node) { node.classList.add('anim-hit'); setTimeout(() => node.classList.remove('anim-hit'), 320); }
        if (hitSounds++ < 2) SFX.hit();
      } else if (e.t === 'heal') {
        spawnFloat(rectOf(e.unit), '+', 'heal');
        if (e.text) showCenterFx(e.text, 'fx-good');
      } else if (e.t === 'dodge') {
        spawnFloat(rectOf(e.unit), 'MISS', 'miss');
      } else if (e.t === 'block') {
        spawnFloat(rectOf(e.unit), '重甲0伤', 'miss');
        if (e.text) showCenterFx(e.text, 'fx-good');
      } else if (e.t === 'burn') {
        if (e.source === 'strike') showCenterFx('特色手牌已满，海军歼灭指令自动失效', 'fx-bad');
        else if (e.source === 'engineer') showCenterFx('特色手牌已满，工程兵自动失效', 'fx-bad');
        else showCenterFx('手牌已满，自动弃牌（' + (e.names || []).join('、') + ' · 牌库 -' + e.count + '）', 'fx-bad');
      } else if (e.t === 'drawStrike') {
        showCenterFx((e.side === 'player' ? '【海军指令】获得「' : '【敌方海军指令】获得「') + e.card.name + '」', e.side === 'player' ? 'fx-good' : 'fx-ai');
      } else if (e.t === 'drawEngineer') {
        showCenterFx((e.side === 'player' ? '【工程兵】获得「' : '【敌方工程兵】获得「') + e.card.name + '」', e.side === 'player' ? 'fx-good' : 'fx-ai');
      } else if (e.t === 'tactic') {
        SFX.research();
        showCenterFx((e.side === 'player' ? '【战术卡】' : '【敌方战术卡】') + e.tactic.name + ' 发动！', e.side === 'player' ? 'fx-good' : 'fx-ai');
      } else if (e.t === 'discard') {
        showCenterFx('【手动弃牌】' + e.card.name + ' 已弃置 · +' + e.gain + 'F', 'fx-good');
      } else if (e.t === 'undo') {
        showCenterFx('【撤销】' + e.label, 'fx-good');
      } else if (e.t === 'compensation') {
        showCenterFx('【后手补偿】+' + e.f + 'F · 额外抽 ' + e.draw + ' 张特色牌', 'fx-good');
      } else if (e.t === 'hqhit') {
        const hqNode = document.querySelector(e.side === 'player' ? '.board-side.player-board .hq-card' : '.board-side.enemy-board .hq-card');
        drawShot(document.querySelector('[data-uid="' + e.from + '"]') || rects[e.from], hqNode, 'shell');
        spawnFloat(hqNode ? hqNode.getBoundingClientRect() : null, '-' + e.amount, 'big');
        if (hqNode) { hqNode.classList.add('anim-hq'); setTimeout(() => hqNode.classList.remove('anim-hq'), 520); }
        showCenterFx((e.fromName ? e.fromName + ' ' : '') + '重创' + (e.side === 'player' ? '我方' : '敌方') + '总部（-' + e.amount + '）', 'fx-bad');
        SFX.hit();
      } else if (e.t === 'attack') {
        const from = document.querySelector(`[data-uid="${e.from}"]`);
        const to = document.querySelector(`[data-uid="${e.to}"]`);
        if (from) {
          from.classList.add(from.dataset.side === 'player' ? 'anim-attack-up' : 'anim-attack-down');
          setTimeout(() => from.classList.remove('anim-attack-up', 'anim-attack-down'), 300);
        }
        let shot = 'small';
        if (e.aa || e.at || e.intercept) shot = 'intercept';
        else if (e.unitCat === 'air') shot = 'air';
        else if (e.unitCat === 'artillery' || e.unitCat === 'navy') shot = 'shell';
        else if (e.unitType === 'hmg') shot = 'mg';
        drawShot(from || rects[e.from], to || rects[e.to], shot);
        SFX.unitAttack(e.unitCat || 'infantry', e.unitType || 'rifle');
        if (e.text) showCenterFx(e.text, e.counter || e.aa || e.at ? 'fx-bad' : '');
      } else if (e.t === 'move') {
        SFX.unitMove(e.unitCat || (e.unit && e.unit.cat) || 'infantry', e.unitType || (e.unit && e.unit.typeId));
      } else if (e.t === 'swap') {
        SFX.unitMove('infantry', 'rifle');
        showCenterFx('【' + (e.dir || '') + '换位】' + (e.name || '友方单位交换位置'), 'fx-good');
      } else if (e.t === 'ability') {
        if (e.target != null) drawShot(document.querySelector('[data-uid="' + e.unit + '"]') || rects[e.unit], document.querySelector('[data-uid="' + e.target + '"]') || rects[e.target], 'air');
        if (e.text) showCenterFx(e.text, 'fx-good');
      } else if (e.t === 'deploy') {
        const node = document.querySelector(`[data-uid="${e.unit.uid}"]`);
        if (node) { node.classList.add('anim-deploy'); setTimeout(() => node.classList.remove('anim-deploy'), 280); }
        if (e.unit.side === 'player') SFX.deploy();
      } else if (e.t === 'death') {
        const r = rects[e.unit];
        if (r) spawnFloat(r, '✖', 'miss');
        SFX.death();
      } else if (e.t === 'trap') {
        showCenterFx('【陷阱触发】' + e.trap.name, 'fx-bad');
        toast('陷阱触发：' + e.trap.name, true);
      } else if (e.t === 'research') {
        SFX.research();
        showCenterFx((e.side === 'player' ? '【科技研发】' : '【敌方研发】') + e.card.name + ' 加入手牌！', e.side === 'player' ? 'fx-good' : 'fx-ai');
      } else if (e.t === 'over') {
        setTimeout(showResult, 500);
      }
    });
  }

  function rectOf(uid) {
    const n = document.querySelector(`[data-uid="${uid}"]`);
    return n ? n.getBoundingClientRect() : null;
  }

  /* ============================================================
   *  待选弹窗
   * ============================================================ */
  function showPending() {
    const g = UI.game;
    const p = g.pending();
    if (!p) return;
    if (p.side !== 'player') return;
    renderPendingModal();
  }

  function unitPickHTML(units, side) {
    if (!units.length) return '<div class="pending-desc">没有可选目标。</div>';
    return '<div class="unit-pick">' + units.map(u => `
      <button class="pick" data-pick="${u.uid}">
        <span class="pick-ic" style="color:${D.CATS[u.cat].color}">${icon(u.cat)}</span>
        <span class="pick-info"><b>${u.name}</b><span>攻${u.atk} 防${u.def} · ${ROW_CN[u.pos.row]}[${u.pos.idx + 1}]</span></span>
      </button>`).join('') + '</div>';
  }

  /** 工程兵效果的可选友方目标；needTag 用于排除已拥有该词条的单位 */
  function engineerTargets(g, need, needTag) {
    let list;
    if (need === 'repairable') {
      list = g.unitsOf('player').filter(u => u.cat === 'armor' || (u.cat === 'mobinf' && u.mech));
    } else if (need === 'tank') {
      list = g.battlefieldUnits('player').filter(u => u.cat === 'armor');
    } else if (need === 'infantry') {
      list = g.battlefieldUnits('player').filter(u => u.cat === 'infantry');
    } else {
      list = g.battlefieldUnits('player');
    }
    if (needTag) list = list.filter(u => !g.hasTag(u, needTag));
    return list;
  }

  function renderPendingModal() {
    const g = UI.game;
    const p = g.pending();
    if (!p) return;
    let title = '请选择';
    let body = `<div class="pending-desc">${p.label || ''}</div>`;
    let foot = '<button class="btn ghost" data-skip="1">跳过</button>';

    if (p.kind === 'engineer') {
      title = '工程兵 · 部署效果';
      const anyTank = g.battlefieldUnits('player').some(u => u.cat === 'armor');
      const anyInfantry = g.battlefieldUnits('player').some(u => u.cat === 'infantry');
      body += `<div class="option-grid">${(p.options || []).map(o => {
        let dis;
        if (o.need === 'fortify') dis = !anyTank && !anyInfantry;
        else dis = o.need ? !engineerTargets(g, o.need, o.needTag).length : false;
        return `<button class="option-btn ${dis ? 'disabled' : ''}" data-opt="${o.id}" ${dis ? 'disabled' : ''}>
          <b>${o.label}</b><span>${o.desc}</span></button>`;
      }).join('')}</div>`;
    } else if (p.kind === 'engineer_fortify') {
      title = '工程兵 · 增固单位';
      body += `<div class="pending-desc">选择一个友方坦克或步兵，应用一项增固效果。</div>
        <div class="option-grid">${(p.options || []).map(o => {
          const dis = !engineerTargets(g, o.need, o.needTag).length;
          return `<button class="option-btn ${dis ? 'disabled' : ''}" data-opt="${o.id}" ${dis ? 'disabled' : ''}>
            <b>${o.label}</b><span>${o.desc}</span></button>`;
        }).join('')}</div>`;
    } else if (p.kind === 'engineer_trap') {
      title = '选择陷阱';
      body += '<div class="option-grid">' + p.picks.map(k => {
        const t = D.TRAPS[k];
        return `<button class="option-btn" data-opt="${k}"><b>${t.name}</b><span>${t.desc}</span></button>`;
      }).join('') + '</div>';
    } else if (p.kind === 'aoe' || p.kind === 'sweep') {
      title = p.kind === 'aoe' ? '群伤 · 选择炮击战线' : '饱和炮击 · 选择覆盖战线';
      const ef = g.unitsOnBoardArea('enemy', 'front').filter(u => u.side === 'enemy');
      const er = g.unitsOnBoardArea('enemy', 'reserve').filter(u => u.side === 'enemy');
      const pf = g.unitsOnBoardArea('player', 'front').filter(u => u.side === 'player');
      const pr = g.unitsOnBoardArea('player', 'reserve').filter(u => u.side === 'player');
      const lineHTML = (opt, label, units, friendly) =>
        `<button class="option-btn" data-opt="${opt}"><b>${label}（${units.length}）</b><span>${units.map(u => u.name).join('、') || '空'}${friendly && units.length ? '（友军伤害）' : ''}</span></button>`;
      if (p.kind === 'aoe') {
        body += '<div class="pending-desc">⚠ 【群伤】只覆盖所选的一条战线，可选择敌方或我方的前线 / 预备线；选择我方战线会造成友军伤害。</div>';
        body += `<div class="option-grid">
          ${lineHTML('enemy_front', '敌方前线', ef)}
          ${lineHTML('enemy_reserve', '敌方预备线', er)}
          ${lineHTML('own_front', '我方前线', pf, true)}
          ${lineHTML('own_reserve', '我方预备线', pr, true)}
        </div>`;
      } else {
        body += `<div class="option-grid">
          ${lineHTML('front', '敌方前线', ef)}
          ${lineHTML('reserve', '敌方预备线', er)}
        </div>`;
      }
    } else if (p.kind === 'lease') {
      title = '租借 · 选择援助国装备';
      body += `<div class="pending-desc">援助国：<b>${D.FACTIONS[p.fromFaction].name}</b> · ${blocName(p.fromFaction)}。以下 3 张同兵种装备中选择 1 张加入特色手牌。</div>
        <div class="lease-grid">${(p.cards || []).map((c, i) => `
          <button class="lease-card" data-lease="${i}">
            <span class="lease-card-art">${cardHTML(c, { hand: true })}</span>
            <b>${c.name}</b>
            <span class="lease-meta">${c.cost}F · 攻${c.atk} 防${c.def} 油${c.fuel}<br>${(c.tags || []).filter(t => KEY[t]).map(t => '【' + KEY[t].n + '】').join(' ') || '无特殊词条'}</span>
          </button>`).join('')}</div>`;
    } else if (p.kind === 'snipe') {
      title = p.navyCard && p.navyCard.effect === 'annihilate' ? '歼灭指令 · 选择目标' : '精确打击 · 选择目标';
      const units = (p.targets || []).map(id => g.findUnit('enemy', id)).filter(Boolean);
      body += unitPickHTML(units, 'enemy');
    } else if (p.kind === 'escort') {
      title = '护航 · 选择战斗机';
      const cands = (p.candidates || []).map(id => g.findUnit('player', id)).filter(Boolean);
      body += unitPickHTML(cands, 'player');
    } else if (p.targets) {
      title = p.kind === 'tankhunt' ? '坦猎 · 选择装甲目标'
        : p.kind === 'supply' ? '补给 · 选择友方陆军'
          : p.kind === 'repair' ? '维修 · 选择目标'
            : p.kind === 'at_inf' ? '反装甲步兵 · 选择目标'
              : p.kind === 'at_gun' ? '反坦克炮 · 选择目标'
                : p.kind === 'suppress_inf' ? '反人员 · 选择压制的敌方步兵'
                  : p.kind === 'strafe' ? '扫射 · 选择压制/迟滞目标' : '选择目标';
      const side = p.kind === 'tankhunt' || p.kind === 'at_inf' || p.kind === 'at_gun' ||
        p.kind === 'suppress_inf' || p.kind === 'strafe' ? 'enemy' : 'player';
      const units = (p.targets || []).map(id => g.findUnit(side, id)).filter(Boolean);
      body += unitPickHTML(units, side);
    }

    openModal({
      title, body, foot,
      wide: false,
      closable: false,
      onBodyClick: (e, close) => {
        const leaseBtn = e.target.closest('[data-lease]');
        if (leaseBtn) { close(); doChoose(leaseBtn.dataset.lease); return; }
        const opt = e.target.closest('[data-opt]');
        if (opt && !opt.disabled) {
          const id = opt.dataset.opt;
          const optDef = (p.options || []).find(o => o.id === id);
          if ((p.kind === 'engineer' || p.kind === 'engineer_fortify') && optDef && optDef.need) {
            if (optDef.need === 'fortify') {
              close();
              doChoose(id);
              return;
            }
            const list = engineerTargets(g, optDef.need, optDef.needTag);
            close();
            // 直接在战场上高亮友方目标，不再弹出第二层弹窗
            UI.engineerSubOpt = {
              id,
              targets: list.map(u => u.uid),
              label: '工程兵 · ' + optDef.label + '：请直接点击战场上高亮的友方目标'
            };
            computeTargets();
            render();
            return;
          }
          close();
          doChoose(id);
          return;
        }
        const pick = e.target.closest('[data-pick]');
        if (pick) { close(); doChoose(pick.dataset.pick); }
      },
      onFootClick: (e, close) => {
        if (e.target.closest('[data-skip]')) { close(); doChoose('skip'); }
      }
    });
  }

  function doChoose(optionId, targetUid) {
    const g = UI.game;
    UI.engineerSubOpt = null;
    const ok = applyAction('player', () => g.choose('player', optionId, targetUid));
    if (!ok) { showPending(); return; }
    const evs = g.state.events.slice();
    const rects = captureRects(evs);
    UI.sel = null;
    computeTargets();
    noteTutorialEvents(evs);
    render();
    animate(evs, rects);
    if (g.state.pending) {
      if (g.state.pending.targets && g.state.pending.targets.length) {
        computeTargets();
        render();
      } else {
        renderPendingModal();
      }
      return;
    }
    if (g.state.over) { setTimeout(showResult, 500); return; }
    if (g.state.active === 'enemy') runAI();
  }

  /* ============================================================
   *  AI 回合（严格体现先后顺序，每步操作至少 2 秒间隔；部署不出现浮窗）
   * ============================================================ */
  function describeAIAction(g, act, stepNum) {
    const tag = '敌方行动 #' + stepNum + ' · ';
    // 部署单位不出现浮窗，仅交互动作（攻击/技能等）出现浮窗
    if (act.type === 'deploy' || act.type === 'move') return '';
    if (act.type === 'attack') {
      const u = g.findUnit('enemy', act.unitUid);
      if (act.target.kind === 'hq') return tag + '「' + (u ? u.name : '单位') + '」攻击我方总部！';
      const d = g.findUnit('player', act.target.uid);
      return tag + '「' + (u ? u.name : '单位') + '」攻击「' + (d ? d.name : '目标') + '」';
    }
    if (act.type === 'ability') {
      const u = g.findUnit('enemy', act.unitUid);
      return tag + '「' + (u ? u.name : '单位') + '」发动技能';
    }
    if (act.type === 'tactic') {
      const t = g.S('enemy').tactic;
      return tag + (t ? '发动战术卡「' + t.name + '」' : '发动战术卡');
    }
    return '';
  }

  async function runAI() {
    const g = UI.game;
    if (!g || UI.aiBusy) return;
    UI.aiBusy = true;
    UI.sel = null;
    computeTargets();
    render();
    await sleep(1000);

    let guard = 0;
    let stepNum = 0;
    const stepWait = () => sleep(UI.aiDelay);
    while (g === UI.game && !g.state.over && g.state.active === 'enemy' && guard++ < 200) {
      const act = AI.next(g, 'enemy', UI.diff);
      if (!act) break;
      if (act.type === 'end') {
        await stepWait();
        g.clearEvents();
        try { g.endTurn('enemy'); } catch (e) { console.warn(e); break; }
        const evs = g.state.events.slice();
        const rects = captureRects(evs);
        render();
        animate(evs, rects);
        break;
      }
      if (act.type !== 'choose') {
        stepNum++;
        const desc = describeAIAction(g, act, stepNum);
        if (desc) showCenterFx(desc, 'fx-ai');
        await stepWait();
      } else {
        await sleep(600);
      }
      if (g !== UI.game || $('game').classList.contains('hidden')) return;
      g.clearEvents();
      try {
        applyEnemyAction(act);
      } catch (e) {
        UI.lastAIError = String((e && e.stack) || e);
        console.warn('AI 动作失败', act, e);
        break;
      }
      const evs = g.state.events.slice();
      const rects = captureRects(evs);
      render();
      animate(evs, rects);
      // 敌机来袭触发护航：由玩家选择战斗机，暂停 AI 回合等待选择
      if (g.state.pending && g.state.pending.side === 'player') {
        UI.aiBusy = false;
        computeTargets();
        render();
        if (g.state.pending.targets && g.state.pending.targets.length) {
          // 直接点选战场高亮目标
        } else {
          renderPendingModal();
        }
        return;
      }
      if (g.state.pending && g.state.pending.side === 'enemy') {
        const sub = AI.next(g, 'enemy', UI.diff);
        if (sub && sub.type === 'choose') {
          try { g.choose('enemy', sub.optionId, sub.targetUid); } catch (e) { }
          render();
        } else {
          try { g.choose('enemy', (g.state.pending.targets || [])[0] || 'skip'); } catch (e) { }
          render();
        }
      }
    }
    UI.aiBusy = false;
    if (!g.state.over && g.state.active === 'enemy') {
      try { g.endTurn('enemy'); } catch (e) { UI.lastAIError = (UI.lastAIError || '') + ' | endTurn: ' + e.message; }
    }
    render();
    if (g.state.over) setTimeout(showResult, 500);
  }

  function applyEnemyAction(act, side) {
    const g = UI.game;
    side = side || 'enemy';
    switch (act.type) {
      case 'deploy': return g.deploy(side, act.cardUid, act.target);
      case 'move': return g.move(side, act.unitUid, act.target);
      case 'swap': return g.swap(side, act.unitUid, act.targetUid);
      case 'attack': return g.attack(side, act.unitUid, act.target);
      case 'ability': return g.useAbility(side, act.unitUid, act.abilityId);
      case 'tactic': return g.activateTactic(side);
      case 'choose': return g.choose(side, act.optionId, act.targetUid);
      case 'research': return g.research(side, act.typeId);
      default: return null;
    }
  }

  /* ============================================================
   *  牌局内科技研发弹窗
   * ============================================================ */
  function openResearchModal() {
    const g = UI.game;
    if (!g || g.state.over) return;
    const P = g.S('player');
    const fac = D.FACTIONS[P.faction];
    const projects = D.getResearchProjects(P.faction);
    const canAct = g.state.active === 'player' && !UI.aiBusy && !g.state.pending;
    const handFull = g.nonRifleHandCount('player') >= Engine.HAND_MAX;

    const itemsHTML = projects.map(card => {
      const ok = canAct && g.canResearch('player', card.typeId);
      const tagsHTML = (card.tags || []).filter(t => KEY[t]).map(t => `<span class="rd-kw">${KEY[t].n}</span>`).join('');
      const statsStr = card.cat === 'navy'
        ? `${card.cost}F · 海军支援`
        : `${card.cost}F · 攻 ${card.atk} / 防 ${card.def} / 油 ${card.fuel}`;
      let btnText = `消耗 ${card.pCost}P 立即研发`;
      if (!canAct) btnText = '仅限己方回合研发';
      else if (handFull) btnText = '手牌已满（' + Engine.HAND_MAX + '/' + Engine.HAND_MAX + '）';
      else if (P.p < card.pCost) btnText = `还差 ${card.pCost - P.p}P`;

      return `<div class="rd-item ${ok ? 'affordable' : ''}">
        <div class="rd-cost-pill">${card.pCost} P</div>
        <div class="rd-card-wrap">${cardHTML(card, { hand: true })}</div>
        <div class="rd-meta">
          <div class="rd-stats-line">${statsStr}</div>
          ${tagsHTML ? `<div class="rd-tags-line">${tagsHTML}</div>` : ''}
          <div>${card.desc || (card.tags || []).filter(t => KEY[t]).map(t => KEY[t].n + '：' + KEY[t].d).slice(0, 2).join('<br>')}</div>
        </div>
        <button class="btn ${ok ? 'primary' : ''} rd-btn" data-rd="${card.typeId}" ${ok ? '' : 'disabled'}>${btnText}</button>
      </div>`;
    }).join('');

    const body = `
      <div class="rd-header">
        <div class="rd-header-stat">${fac.name}（${fac.country}）专属科技树 · 仅【主动攻击】【技能】【反击】击杀获得 1P，研发后立刻加入手牌</div>
        <div class="rd-header-stat">当前 <b>${P.p}</b>P · 手牌 ${g.nonRifleHandCount('player')}/${Engine.HAND_MAX}（填线步兵另计）</div>
      </div>
      <div class="rd-grid">${itemsHTML}</div>`;

    openModal({
      title: '科 技 研 发 · ' + fac.name,
      body,
      foot: '<button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onBodyClick: (e, close) => {
        const btn = e.target.closest('[data-rd]');
        if (!btn || btn.disabled) return;
        const typeId = btn.dataset.rd;
        close();
        actPlayer(() => g.research('player', typeId), { undoLabel: '研发' });
      },
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }

  /* 测试/演示：让双方自动对战若干轮 */
  function simulate(rounds) {
    const g = UI.game;
    let guard = 0;
    while (!g.state.over && Math.max(g.state.turnOf.player, g.state.turnOf.enemy) < rounds && guard++ < 1200) {
      const side = g.state.active;
      const act = AI.next(g, side, UI.diff);
      if (!act) break;
      if (act.type === 'end') {
        try { g.endTurn(side); } catch (e) { break; }
        continue;
      }
      try { applyEnemyAction(act, side); } catch (e) { console.warn('sim', act, e); break; }
    }
    UI.sel = null;
    computeTargets();
    render();
    if (UI.game.state.over) setTimeout(showResult, 200);
  }

  /* ============================================================
   *  结束回合
   * ============================================================ */
  function endTurn() {
    const g = UI.game;
    if (!g || g.state.over || UI.aiBusy) return;
    if (g.state.pending) { showPending(); return; }
    if (g.state.active !== 'player') return;
    UI.sel = null;
    g.clearEvents();
    try { g.endTurn('player'); } catch (e) { toast(e.message, true); return; }
    computeTargets();
    render();
    if (g.state.over) { setTimeout(showResult, 500); return; }
    if (g.state.active === 'enemy') runAI();
  }

  /* ============================================================
   *  结算
   * ============================================================ */
  function showResult() {
    const g = UI.game;
    if (!g || !g.state.over || g.resultShown) return;
    g.resultShown = true;
    const won = g.state.winner === 'player';
    const draw = g.state.winner === 'draw';
    if (won) SFX.win(); else if (!draw) SFX.lose();
    const P = g.S('player'), E = g.S('enemy');
    let medalGain = 0;
    if (!UI.tutorialMode) {
      STATS.record(P.faction, won, Math.ceil(g.state.turn / 2), P.researched, draw);
      const camp = UI.activeCampaign;
      if (camp) {
        const mains = campaignObjectiveStates(camp, g);
        const bonusStates = camp.bonus && camp.bonus.length
          ? campaignObjectiveStates({ objectives: camp.bonus }, g)
          : [];
        const primaryDone = mains.length > 0 && mains.every(x => x.done);
        const bonusDone = bonusStates.length > 0 && bonusStates.every(x => x.done);
        medalGain = MEDALS.recordCampaign(camp.id, primaryDone, bonusDone);
      }
    }
    const body = `
      <div class="result-emblem">${draw ? '⚖' : won ? '★' : '✖'}</div>
      <div class="result-title ${won ? 'win' : 'lose'}">${draw ? '平 局' : won ? '胜 利' : '失 败'}</div>
      <div class="result-sub">${g.state.campaignResult ? g.state.campaignResult : (draw ? '双方总部同时被摧毁' : won ? '敌方总部已被摧毁' : '你的总部已被摧毁')}${g.state.timeout ? '（战争结束判定）' : ''}</div>
      <div class="result-stats">
        <div><b>${Math.round(g.state.turn / 2)}</b><span>回合数</span></div>
        <div><b>${Math.max(0, P.hp)}</b><span>我方总部</span></div>
        <div><b>${Math.max(0, E.hp)}</b><span>敌方总部</span></div>
      </div>
      ${medalGain ? `<div class="result-medal">🎖 获得勋章 +${medalGain}</div>` : ''}
      <div class="result-sub" style="margin-top:16px">${D.FACTIONS[P.faction].name} 对阵 ${D.FACTIONS[E.faction].name}</div>`;

    openModal({
      title: draw ? '战局结束' : won ? '战斗胜利' : '战斗失败',
      body,
      foot: '<button class="btn" data-act="menu">返回主菜单</button><button class="btn primary" data-act="again">再来一局</button>',
      closable: false,
      onFootClick: (e, close) => {
        if (e.target.closest('[data-act="menu"]')) { close(); backToMenu(); }
        if (e.target.closest('[data-act="again"]')) { close(); startGame(UI.activeCampaign); }
      }
    });
  }

  function backToMenu() {
    BGM.startMenu();
    UI.game = null;
    UI.aiBusy = false;
    UI.spaceHeld = false;
    hideCombatPreview();
    UI.tutorialMode = false;
    const tb = $('tutorialBar');
    if (tb) tb.classList.add('hidden');
    const campBar = $('campaignBar');
    if (campBar) campBar.classList.add('hidden');
    $('game').classList.add('hidden');
    const campaignPageEl = $('campaignPage');
    if (campaignPageEl) campaignPageEl.classList.add('hidden');
    const rulesPageEl = $('rulesPage');
    if (rulesPageEl) rulesPageEl.classList.add('hidden');
    $('menu').classList.remove('hidden');
    const startBtn = $('btnStart');
    startBtn.disabled = !UI.faction;
    startBtn.textContent = UI.faction ? '以 ' + D.FACTIONS[UI.faction].name + ' 部署开战' : '选择阵营后部署开战';
  }

  /* ============================================================
   *  交互式 12 课实战教程关卡（含将领 / 预判 / 撤销 / 战术卡 / 弃牌 / 空军与海军）
   * ============================================================ */
  const TUTORIAL_LESSONS = [
    {
      title: '战场格局、五分区手牌与换位',
      body: `<b>战场</b> = 前线 + 预备线（COL A–F 六列）；<b>战场外</b> = 总部线（8格）+ 海军线（4格）。<br>
        我方单位统一为<b>醒目蓝</b>，敌方为<b>醒目红</b>；左上角为行动油费、左下角 <b>ATK</b>、右下角 <b>DEF</b>、右上角阵营徽章。<br>
        每个己方回合开始自动获得 <b>2 张 0F 钢盔填线步兵</b>（不占手牌上限）并从 ${D.DECK_SIZE} 张特色牌库抽 1 张牌；每 3 个己方回合额外获得 1 张工程兵，每 4 个己方回合额外获得 1 张海军歼灭指令。
        <div class="tut-try">实战演练：点击左下「填线步兵」部署 2 名德国掷弹兵到预备线相邻格；点选其中一名，点击相邻友军上的 <b>⇄</b> 或同列前后友军上的 <b>⇅</b> 体验【换位】（换位后仅可攻击）！</div>`,
      setup(g) {
        g.S('player').f = 8;
        g.S('player').hand = [D.buildCard('eagle', 'rifle'), D.buildCard('eagle', 'rifle')].map(c => (c.uid = g.newUid(), c));
      }
    },
    {
      title: '随机先后手、战前预判与撤销',
      body: `每局开始<b>随机决定先后手</b>；后手方在首个己方回合获得 <b>+2F</b> 并额外抽 <b>1 张特色牌</b>。<br>
        悬停可攻击的敌方单位时会显示<b>战前预判</b>浮条，列出预计伤害、反击、伏击、重甲减伤与阵亡风险。<br>
        每次玩家行动都会记录最近一步；点击顶栏<b>撤销</b>或按 <b>Ctrl+Z</b> 可回退刚才的移动/换位/部署/攻击。
        <div class="tut-try">实战演练：点选前线「掷弹兵」，再悬停正前方敌军查看战前预判；随后把预备线的「III号坦克」移动到任意高亮格，点击顶栏「撤销」把它移回原位。</div>`,
      setup(g) {
        g.S('player').f = 12;
        const a = g.makeUnit('player', D.buildCard('eagle', 'rifle')); a.ready = true; g.placeUnit(a, 'player', 'front', 0);
        const tank = g.makeUnit('player', D.buildCard('eagle', 'ltank')); tank.ready = true; g.placeUnit(tank, 'player', 'reserve', 1);
        const e = g.makeUnit('enemy', D.buildCard('bear', 'rifle')); e.def = 4; e.maxDef = 4; g.placeUnit(e, 'enemy', 'front', 0);
      }
    },
    {
      title: '战术卡、手牌上限与手动弃牌',
      body: `<b>战术卡</b>在开局三选一，不占手牌、无需费用，每局可发动一次；发动后效果持续当前回合。点击战场左侧的战术卡即可查看并确认发动。<br>
        特色+研发手牌上限为 <b>12 张</b>；<b>手牌已满</b>时，顶栏「弃牌 +2F」会启用。进入弃牌模式后点击一张特色/研发手牌，即可弃置并获得 <b>2F</b>；填线步兵不能手动弃置。
        <div class="tut-try">实战演练：点击左侧「闪电战」并确认发动；然后点击顶栏「弃牌 +2F」，弃置一张特色手牌，观察 F 经费增加。</div>`,
      setup(g) {
        g.S('player').f = 12;
        g.S('player').hand = [];
        ['ltank', 'mtank', 'elite', 'sniper', 'hmg', 'commando', 'fighter', 'support', 'navy1', 'navyshell', 'how', 'atinf'].forEach(t => {
          const c = D.buildCard('eagle', t);
          c.uid = g.newUid();
          g.S('player').hand.push(c);
        });
      }
    },
    {
      title: '将领卡、全局加成与【奋战】次数',
      body: `<b>将领卡</b>与战术卡一样在开局三选一，但效果<b>全局持续生效</b>，不占手牌、不消耗费用。点击战场左侧「将领卡」可随时查看。<br>
        本课已选择<b>隆美尔</b>：所有友方轻型装甲【奋战】次数 +1。普通轻型坦克每回合可因击杀再行动 1 次，隆美尔使其可连续再行动 2 次。<br>
        左侧情报栏同时公开对手已选择的战术卡与将领卡，双方信息对等。
        <div class="tut-try">实战演练：点选前线「III号坦克」，攻击正前方只有 1 点防御的敌军。击杀后触发【奋战】，观察装弹图标在最终攻击结束后立即出现。</div>`,
      general: 'eagle_rommel',
      setup(g) {
        g.S('player').f = 12;
        const tank = g.makeUnit('player', D.buildCard('eagle', 'ltank'));
        tank.ready = true;
        g.placeUnit(tank, 'player', 'front', 1);
        const e1 = g.makeUnit('enemy', D.buildCard('bear', 'rifle'));
        e1.def = 1; e1.maxDef = 1;
        g.placeUnit(e1, 'enemy', 'front', 1);
        const e2 = g.makeUnit('enemy', D.buildCard('bear', 'rifle'));
        e2.def = 1; e2.maxDef = 1;
        g.placeUnit(e2, 'enemy', 'front', 2);
      }
    },
    {
      title: '隐蔽狙击、反人员压制与掩护',
      body: `<b>隐蔽</b>：无法被压制；在己方预备线可直接狙击正前方战场（前线/预备线）同列步兵且<b>不受反击</b>。<br>
        <b>伏击</b>：每名单位限一次——第一次被敌方单位攻击时先对其造成等同于自身攻击力的伤害；若击杀，则该次攻击无效。狙击小组必定拥有，突击步兵与精锐步兵约半数卡牌拥有。<br>
        <b>反人员</b>（重机枪/喷火坦克/精锐步兵）：攻击后<b>直接在战场上点击高亮的敌方步兵/机动步兵</b>将其压制！<br>
        <b>掩护</b>保护相邻非掩护友军；但互相掩护的单位都可以被攻击（避免苏联步兵墙死锁）。
        <div class="tut-try">实战演练：点选预备线 COL A 的「毛瑟狙击组」，直接无伤狙击正前方敌军步兵；再点选前线 COL C「MG42重机枪班」攻击敌军，然后在战场上直接点击高亮敌军步兵触发【反人员】压制！</div>`,
      setup(g) {
        g.S('player').f = 10;
        const snp = g.makeUnit('player', D.buildCard('eagle', 'sniper')); snp.ready = true; g.placeUnit(snp, 'player', 'reserve', 0);
        const hmg = g.makeUnit('player', D.buildCard('eagle', 'hmg')); hmg.ready = true; g.placeUnit(hmg, 'player', 'front', 2);
        const e1 = g.makeUnit('enemy', D.buildCard('bear', 'rifle')); e1.def = 4; e1.maxDef = 4; g.placeUnit(e1, 'enemy', 'reserve', 0);
        const e2 = g.makeUnit('enemy', D.buildCard('bear', 'rifle')); e2.def = 5; e2.maxDef = 5; g.placeUnit(e2, 'enemy', 'front', 2);
        const e3 = g.makeUnit('enemy', D.buildCard('bear', 'rifle')); g.placeUnit(e3, 'enemy', 'front', 3);
      }
    },
    {
      title: '重甲减伤与【迟滞】状态',
      body: `<b>重甲（1/2/3）</b>：减免等同于重甲数值的<b>反坦 / 防空伤害</b>（中坦一般重甲1，重坦重甲2，虎王/IS-3为罕见重甲3）。<br>
        <b>迟滞</b>：当拥有重甲的装甲单位被反坦单位主动攻击且<b>未受到伤害（0伤）</b>时，触发【迟滞】，下个回合无法移动！<br>
         <b>奋战</b>：轻型与中型坦克固有——若攻击<b>击杀</b>敌方单位，可<b>再次移动并攻击</b>（通常每回合限一次，隆美尔可使轻型装甲 +1 次）；防空坦克、坦克歼击车与重型坦克不拥有。<br>
         <b>装弹</b>：装甲、炮兵与所有空军在行动结束后<b>立即显示【装】图标</b>；奋战连击期间暂时隐藏，最终攻击结束后再次显示。
        <div class="tut-try">实战演练：点选前线「铁拳反坦克兵」（2攻反坦）攻击敌方「丘吉尔坦克」（重甲2）——伤害被重甲2完全格挡为 0，同时触发【迟滞】！</div>`,
      setup(g) {
        g.S('player').f = 10;
        const at = g.makeUnit('player', D.buildCard('eagle', 'atinf')); at.ready = true; g.placeUnit(at, 'player', 'front', 1);
        const ht = g.makeUnit('enemy', D.buildCard('lion', 'htank')); g.placeUnit(ht, 'enemy', 'front', 1);
      }
    },
    {
      title: '部署区域、防空/反坦拦截与三类炮兵',
      body: `不具有<b>【反坦】【防空】【突击】</b>的步兵只能部署在<b>预备线</b>；拥有【突击】的步兵可直接部署到<b>我方前线</b>。<br>
        带<b>防空 / 反坦 / 群伤 / 固定</b>的单位只能先部署在<b>总部线</b>（步兵/装甲可再移入战场，火炮固定在总部线）。<br>
        <b>防空炮</b>仅可主动攻击敌方空军；<b>反坦克炮</b>可主动攻击任意位置的装甲/机械化步兵；<b>重型高射反坦克炮</b>仅可主动攻击<b>重甲单位</b>！<br>
        陆军【防空】会在敌方空军行动时被动拦截，陆军【反坦】会在敌方装甲行动时被动拦截；空军的【空军防空】【空军反坦】没有被动拦截。
        <div class="tut-try">实战演练：分别点选总部线左侧的「37毫米高射炮」「PaK 40反坦克炮」「88毫米重型高炮」，观察战场与总部线上各自高亮的可攻击目标！</div>`,
      setup(g) {
        g.S('player').f = 14;
        const aa = g.makeUnit('player', D.buildCard('eagle', 'aagun')); aa.ready = true; g.placeUnit(aa, 'player', 'hq', 0);
        const at = g.makeUnit('player', D.buildCard('eagle', 'atgun')); at.ready = true; g.placeUnit(at, 'player', 'hq', 1);
        const fl = g.makeUnit('player', D.buildCard('eagle', 'flak')); fl.ready = true; g.placeUnit(fl, 'player', 'hq', 2);
        const einf = g.makeUnit('enemy', D.buildCard('lion', 'rifle')); g.placeUnit(einf, 'enemy', 'front', 1);
        const emt = g.makeUnit('enemy', D.buildCard('lion', 'mtank')); g.placeUnit(emt, 'enemy', 'front', 3);
        const eair = g.makeUnit('enemy', D.buildCard('lion', 'hunter_heavy')); g.placeUnit(eair, 'enemy', 'hq', 0);
      }
    },
    {
      title: '空军分工（扫射/护航/自卫）与炮击海军',
      body: `<b>扫射</b>（战斗机）：花费油费，每回合一次——选择一个敌方步兵/机动步兵将其压制，或选择一个敌方轻型/中型装甲将其迟滞。<br>
        <b>战斗机</b>不能攻击战场单位：只能扫射、在我方突入敌方预备线时空袭总部（半伤），或攻击敌方总部线/海军线单位。所有战斗机拥有<b>护航</b>：敌方空军攻击我方总部线非战斗机单位时，可强制交战并使该次攻击无效（互相击毁则直接同归于尽）。<br>
        <b>反坦克功能机</b>只打装甲；<b>近距支援机</b>可打所有陆军与敌方海军、不能打敌方空军；两者拥有<b>自卫</b>（被战斗机攻击时按自卫数值反击，支援机固定自卫1）。<br>
        <b>所有空军行动后立即装弹</b>，装弹期间无法扫射，也无法触发护航；<b>战术轰炸机</b>可攻击前线、预备线、总部线与海军线单位。<br>
        <b>炮击型海军</b>（8F）：每个敌方回合开始对敌方全体造成 1 点伤害，只能由敌方炮击海军或空军消灭；<b>制空海军</b>被空军攻击时直接击落该空军！
        <div class="tut-try">实战演练：点选总部线「Hs 129支援机」，在右侧战术档案点击【空优】，再直接点击敌方「IS-2重型坦克」使其攻击力归零！</div>`,
      setup(g) {
        g.S('player').f = 12;
        const sup = g.makeUnit('player', D.buildCard('eagle', 'support')); sup.ready = true; g.placeUnit(sup, 'player', 'hq', 0);
        const sh = g.makeUnit('player', D.buildCard('eagle', 'navyshell')); sh.ready = true; g.placeUnit(sh, 'player', 'navy', 0);
        const ht = g.makeUnit('enemy', D.buildCard('bear', 'htank')); g.placeUnit(ht, 'enemy', 'front', 2);
      }
    },
    {
      title: '研发点（P）与牌局内科技研发',
      body: `仅通过<b>主动攻击 / 技能 / 反击</b>消灭敌方单位才获得 <b>1P 研发点</b>（玩家与 AI 均有效）。<br>
        消耗 <b>4P / 8P / 12P / 16P</b> 即可在牌局内立刻研发本国专属王牌单位加入「研发单位」手牌区！<br>
        例如德国可研发 4P 精锐装甲掷弹兵、8P 豹式坦克G型（重甲2）、12P 虎王重型坦克（重甲3）、16P 鼠式超重型坦克。
        <div class="tut-try">毕业演练：已为你发放 <b>4P</b>，点击左下角发光的「科技研发 [R]」按钮，研发「精锐装甲掷弹兵」加入手牌并部署上场！</div>`,
      setup(g) {
        g.S('player').f = 12;
        g.S('player').p = 4;
        g.S('player').hand = [];
      }
    },
    {
      title: '反坦克炮：主动攻击与总部线被动拦截',
      body: `<b>反坦克炮</b>（PaK 40）可主动攻击任意位置的敌方<b>装甲 / 机械化步兵</b>，包括敌方前线、预备线与总部线；攻击后同样需要装弹。<br>
        部署在总部线时还拥有<b>被动反坦拦截</b>：敌方装甲或机械化步兵行动前，先受到等同于反坦克炮攻击力的伤害；若击杀则行动无效。每门炮每回合最多拦截 1 次，装弹期间不拦截。<br>
        <b>【反坦】是陆军词条</b>，只有陆军具备被动拦截；空军【空军反坦】只能主动攻击装甲，不会自动拦截。
        <div class="tut-try">实战演练：点选总部线「PaK 40反坦克炮」，直接点击敌方总部线上的机械化步兵或前线坦克发动主动攻击，观察高亮范围与装弹图标。</div>`,
      setup(g) {
        g.S('player').f = 12;
        const at = g.makeUnit('player', D.buildCard('eagle', 'atgun')); at.ready = true; g.placeUnit(at, 'player', 'hq', 1);
        const emt = g.makeUnit('enemy', D.buildCard('bear', 'mtank')); g.placeUnit(emt, 'enemy', 'front', 1);
        const emech = g.makeUnit('enemy', D.buildCard('bear', 'mech')); g.placeUnit(emech, 'enemy', 'hq', 2);
        const einf = g.makeUnit('enemy', D.buildCard('bear', 'rifle')); g.placeUnit(einf, 'enemy', 'front', 3);
      }
    },
    {
      title: '海军线、制空封锁与炮击型海军',
      body: `<b>海军线</b>独立于陆战：战场支援型发动后弃置，且<b>不结束回合</b>；<b>防空制空型</b>封锁敌方空军对地行动，被空军攻击时直接击落该空军；<b>炮击型海军</b>每个敌方回合开始对敌方全体单位造成 1 点伤害，只能由敌方炮击海军或空军消灭。<br>
        空军攻击海军时不受地面掩护影响；但攻击敌方总部线非战斗机单位时，会被敌方战斗机【护航】强制拦截。
        <div class="tut-try">实战演练：点选我方海军线「俾斯麦炮击舰」，查看其【炮击】【固定】词条与右侧战术档案；再点选总部线「Hs 129支援机」查看它对海军线的可攻击目标。</div>`,
      setup(g) {
        g.S('player').f = 12;
        const sh = g.makeUnit('player', D.buildCard('eagle', 'navyshell')); sh.ready = true; g.placeUnit(sh, 'player', 'navy', 0);
        const sup = g.makeUnit('player', D.buildCard('eagle', 'support')); sup.ready = true; g.placeUnit(sup, 'player', 'hq', 0);
        const esh = g.makeUnit('enemy', D.buildCard('bear', 'navyshell')); g.placeUnit(esh, 'enemy', 'navy', 0);
        const einf = g.makeUnit('enemy', D.buildCard('bear', 'rifle')); g.placeUnit(einf, 'enemy', 'front', 1);
      }
    },
    {
      title: '综合演练：将领、空军技能与反坦克协同',
      body: `本课把将领加成、空军【装弹】【空优】与反坦克炮主动攻击串联起来。<br>
        <b>所有空军</b>攻击或使用技能后立即显示【装】图标，装弹期间无法扫射，也无法触发【护航】。反坦克炮可主动轰击装甲，但在装弹期间同样不能拦截。<br>
        <b>跳过按钮</b>：所有选择单位/战线的弹窗与横幅都带有「跳过」，即使选错或目标消失也不会卡死牌局。
        <div class="tut-try">综合演练：用总部线「Hs 129支援机」对敌方重型坦克发动【空优】；再用「PaK 40反坦克炮」攻击任意敌方装甲单位。完成后即可获得指挥官徽章。</div>`,
      setup(g) {
        g.S('player').f = 16;
        g.S('player').p = 4;
        const sup = g.makeUnit('player', D.buildCard('eagle', 'support')); sup.ready = true; g.placeUnit(sup, 'player', 'hq', 0);
        const at = g.makeUnit('player', D.buildCard('eagle', 'atgun')); at.ready = true; g.placeUnit(at, 'player', 'hq', 1);
        const tank = g.makeUnit('enemy', D.buildCard('bear', 'htank')); g.placeUnit(tank, 'enemy', 'front', 2);
        const mt = g.makeUnit('enemy', D.buildCard('bear', 'mtank')); g.placeUnit(mt, 'enemy', 'front', 4);
      }
    }
  ];

  function noteTutorialEvents(evs) {
    if (!UI.tutorialMode) return;
    const s = UI.tutStats;
    (evs || []).forEach(e => {
      if (e.t === 'deploy' && e.unit.side === 'player') {
        if (e.unit.typeId === 'rifle') {
          s.deployRifle++;
          // 第一课允许刚部署的演习步兵立即换位，无需结束回合。
          if (UI.tutorialIdx === 0) e.unit.ready = true;
        }
        if (e.unit.isResearch || (e.unit.card && e.unit.card.isResearch)) s.deployResearch = true;
      }
      if (e.t === 'swap') s.swap++;
      if (e.t === 'research' && e.side === 'player') s.research++;
      if (e.t === 'suppress') s.suppress++;
      if (e.t === 'ability' && e.name === '迟滞') s.sluggish++;
      if (e.t === 'ability' && e.name === '空优') s.airsup++;
      if (e.t === 'ability' && e.name === '奋战') s.strive++;
      if (e.t === 'reload' && e.air) s.reload++;
      if (e.t === 'attack' && e.unitType === 'atgun' && !e.counter) s.atgun++;
      if (e.t === 'attack' && e.unitType === 'sniper' && !e.counter) s.snipe++;
      if (e.t === 'tactic' && e.side === 'player') s.tactic++;
      if (e.t === 'discard' && e.side === 'player') s.discard++;
      if (e.t === 'undo') s.undo++;
    });
  }

  function checkTutorialProgress() {
    if (!UI.tutorialMode || !UI.game) return;
    const s = UI.tutStats;
    const goals = [
      () => s.deployRifle >= 2 && s.swap >= 1,
      () => s.undo >= 1,
      () => s.tactic >= 1 && s.discard >= 1,
      () => s.strive >= 1,
      () => s.snipe >= 1 && s.suppress >= 1,
      () => s.sluggish >= 1,
      () => ['aagun', 'atgun', 'flak'].every(k => s.selTypes[k]),
      () => s.airsup >= 1 && s.reload >= 1,
      () => s.research >= 1 && !!s.deployResearch,
      () => s.atgun >= 1,
      () => !!s.selTypes.navyshell,
      () => s.airsup >= 1 && s.atgun >= 1
    ];
    const done = !!goals[UI.tutorialIdx]();
    $('tutDone').classList.toggle('hidden', !done);
    $('btnTutNext').disabled = !done;
    $('btnTutNext').classList.toggle('primary', done);
    if (done && !UI.tutCleared) {
      UI.tutCleared = true;
      toast('✓ 演练完成！' + (UI.tutorialIdx === TUTORIAL_LESSONS.length - 1 ? '已获得指挥官通关徽章' : '可以进入下一课'));
    }
  }

  function startTutorial() {
    UI.tutorialMode = true;
    UI.tutorialIdx = 0;
    UI.activeCampaign = null;
    UI.faction = 'eagle';
    $('menu').classList.add('hidden');
    $('game').classList.remove('hidden');
    $('game').setAttribute('data-player-faction', 'eagle');
    $('tutorialBar').classList.remove('hidden');
    BGM.startBattle('eagle');
    loadTutorialLesson(0);
  }

  function loadTutorialLesson(idx) {
    UI.tutStats = { deployRifle: 0, swap: 0, selTypes: {}, research: 0, airsup: 0, sluggish: 0, snipe: 0, suppress: 0, preview: 0, undo: 0, tactic: 0, discard: 0, strive: 0, reload: 0, atgun: 0 };
    UI.tutCleared = false;
    UI.tutorialIdx = Math.max(0, Math.min(TUTORIAL_LESSONS.length - 1, idx));
    const lesson = TUTORIAL_LESSONS[UI.tutorialIdx];
    const enemyFac = UI.tutorialIdx === 5 || UI.tutorialIdx === 6 ? 'lion' : 'bear';
    UI.game = new Engine.Game({
      playerFaction: 'eagle',
      enemyFaction: enemyFac,
      seed: 100 + UI.tutorialIdx,
      playerName: '指挥官',
      enemyName: D.FACTIONS[enemyFac].name,
      firstSide: 'player'
    });
    // 教程固定使用隆美尔，便于演示将领全局加成；将领在布置演习单位前生效
    try { UI.game.setGeneral('player', lesson.general || 'eagle_rommel', true); } catch (e) { }
    try {
      const eg = AI.chooseGeneral(UI.game, 'enemy', UI.diff);
      if (eg) UI.game.setGeneral('enemy', eg, true);
    } catch (e) { }
    UI.sel = null;
    UI.aiBusy = false;
    UI.engineerSubOpt = null;
    UI.discardMode = false;
    lastActiveId = 'player';
    UI.game.S('player').hand = [];
    UI.game.S('enemy').hand = [];
    lesson.setup(UI.game);
    try { UI.game.setTactic('player', 'eagle_blitz'); } catch (e) { }
    UI.activeCampaign = null;
    const campBar = $('campaignBar');
    if (campBar) campBar.classList.add('hidden');

    $('playerName').textContent = '德国（黑鹰） · 教程';
    $('enemyName').textContent = D.FACTIONS[enemyFac].name + ' · 演习靶标';
    $('playerFlag').innerHTML = factionEmblem('eagle');
    $('playerFlag').style.color = D.FACTIONS.eagle.accent;
    $('enemyFlag').innerHTML = factionEmblem(enemyFac);
    $('enemyFlag').style.color = D.FACTIONS[enemyFac].accent;
    $('passiveName').textContent = D.FACTIONS.eagle.passive.name;
    $('passiveBox').title = D.FACTIONS.eagle.passive.desc;
    $('logList').innerHTML = '';

    $('tutStep').textContent = '第 ' + (UI.tutorialIdx + 1) + ' / ' + TUTORIAL_LESSONS.length + ' 课';
    $('tutTitle').textContent = lesson.title;
    $('tutBody').innerHTML = lesson.body;
    $('btnTutPrev').disabled = UI.tutorialIdx === 0;
    $('btnTutNext').textContent = UI.tutorialIdx === TUTORIAL_LESSONS.length - 1 ? '完成教程' : '下一课 →';

    computeTargets();
    render();
    resize();
  }

  /* ============================================================
   *  弹窗系统
   * ============================================================ */
  let modalHandlers = null;
  function openModal(opts) {
    const root = $('modalRoot');
    const modal = $('modal');
    $('modalTitle').textContent = opts.title || '';
    $('modalBody').innerHTML = opts.body || '';
    $('modalFoot').innerHTML = opts.foot || '';
    $('modalClose').style.display = opts.closable === false ? 'none' : '';
    const modalSkip = $('modalSkip');
    if (modalSkip) {
      modalSkip.style.display = opts.closable === false ? 'none' : '';
      modalSkip.onclick = () => {
        if (opts.onSkip) opts.onSkip();
        closeModal();
      };
    }
    modal.classList.toggle('wide', !!opts.wide);
    modal.classList.toggle('general-theme', !!opts.generalTheme);
    root.classList.remove('hidden');

    const close = () => closeModal();
    modalHandlers = { opts, close };
    // 绑定
    $('modalClose').onclick = close;
    const backdrop = root.querySelector('.modal-backdrop');
    backdrop.onclick = opts.closable === false ? null : close;
    $('modalBody').onclick = (e) => { if (opts.onBodyClick) opts.onBodyClick(e, close); };
    $('modalFoot').onclick = (e) => { if (opts.onFootClick) opts.onFootClick(e, close); };
    if (opts.onMount) opts.onMount(close);
  }

  function closeModal() {
    $('modalRoot').classList.add('hidden');
    modalHandlers = null;
  }

  /* ============================================================
   *  规则手册
   * ============================================================ */
  const RULES_TABS = [
    ['basic', '基础流程'], ['actions', '行动'], ['tactics', '战术卡'], ['generals', '将领卡'], ['research', '科技研发'],
    ['board', '战线机制'], ['factions', '阵营体系'], ['army', '陆军兵种'], ['air', '空军与海军'],
    ['kw-unit', '单位词条'], ['kw-status', '状态词条'], ['kw-skill', '技能词条'], ['fortify', '增固单位'], ['traps', '陷阱']
  ];

  /* 移动端规则手册：独立整屏页面（不使用弹窗） */
  function renderRulesPage(cur) {
    const tabs = $('rulesPageTabs');
    const body = $('rulesPageBody');
    if (!tabs || !body) return;
    tabs.innerHTML = RULES_TABS.map(t =>
      `<button data-rules-tab="${t[0]}" class="${t[0] === cur ? 'active' : ''}">${t[1]}</button>`).join('');
    body.innerHTML = `<div class="rules">${rulesHTML(cur)}</div>`;
    body.scrollTop = 0;
  }

  function openRulesPage(tab) {
    const cur = tab || 'basic';
    renderRulesPage(cur);
    $('rulesPage').classList.remove('hidden');
  }

  function closeRulesPage() {
    $('rulesPage').classList.add('hidden');
  }

  function openRules(tab) {
    if (UI.isMobile) { openRulesPage(tab); return; }
    let cur = tab || 'basic';
    const body = `<div class="rules">
      <div class="rules-tabs">${RULES_TABS.map(t => `<button data-tab="${t[0]}" class="${t[0] === cur ? 'active' : ''}">${t[1]}</button>`).join('')}</div>
      <div id="rulesBody">${rulesHTML(cur)}</div>
    </div>`;
    openModal({
      title: '规 则 手 册',
      body,
      foot: '<button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onBodyClick: (e, close) => {
        const t = e.target.closest('[data-tab]');
        if (!t) return;
        cur = t.dataset.tab;
        document.querySelectorAll('.rules-tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === cur));
        $('rulesBody').innerHTML = rulesHTML(cur);
      },
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }

  function rulesHTML(tab) {
    const g = UI.game;
    if (tab === 'basic') {
      return `
        <h3>胜利条件</h3>
        <p>摧毁敌方总部（耐久 <b>35</b>）即获胜；40 个己方回合后仍未分出胜负，则比较双方总部耐久。</p>
        <h3>回合流程与 F 经费重构</h3>
        <p>1. <b>F 增长曲线</b>：第 1 回合 <b>4F</b>；第 2~5 回合每回合 <b>+2F</b>（6 / 8 / 10 / 12F）；第 6 回合起每回合 <b>+1F</b> 直至基础上限 <b>16F</b>（船坞扩建可突破至 20F）。<br>
        2. <b>战线格局</b>：前线 / 预备线为 <b>6 列（COL A—F）</b>；总部线左右各 4 格共 <b>8 格</b>；海军线 <b>4 格</b>。<br>
        3. <b>随机先后手</b>：每局随机决定先手；后手方在首个己方回合额外获得 <b>+2F</b> 并额外抽 <b>1 张特色牌</b>。<br>
        4. 行动阶段可任意顺序部署、移动、攻击、发动战术/技能、手动弃牌或消耗 P 点科技研发。</p>
        <h3>费用</h3>
        <p><b>F（经费）</b>用于部署单位；<b>油费</b>（卡面第三个数字）是单位移动或攻击一次的花费。两者共用同一个 F 池。</p>
        <h3>行动与战斗</h3>
        <p>部署、移动、换位、突进、主动攻击、被动拦截、反击、伏击、反坦先手与【装弹】的完整规则见 <b>「行动」</b> 栏目；<br>
        状态类词条见 <b>「状态词条」</b>，技能类词条见 <b>「技能词条」</b>，单位固有词条见 <b>「单位词条」</b>。</p>
        <h3>五分区手牌与抽牌规则</h3>
        <p>特色牌库 <b>${D.DECK_SIZE} 张</b>（不含 0F 填线步兵）。手牌区分为<b>填线步兵 / 特色陆军 / 特色空军 / 特色海军 / 研发单位</b>五区。开局获得 <b>2 张 0F 填线步兵 + 2 张特色牌</b>；每个己方回合开始自动获得 <b>2 张 0F 填线步兵</b>（不占手牌上限）并从牌库<b>抽 1 张特色牌</b>（正式版 1.3 起）。<br>
        <b>工程兵补给</b>：每 3 个己方回合（第 3、6、9…个己方回合）额外将 <b>1 张工程兵</b>加入特色陆军手牌。<br>
        <b>海军歼灭指令</b>：每 4 个己方回合（第 4、8、12…个己方回合）额外配发 <b>1 张</b>。<br>
        特色+研发手牌上限 <b>${Engine.HAND_MAX} 张</b>，手牌已满时抽牌自动弃置并扣减牌库；周期配发的海军歼灭指令与工程兵则直接失效（不进入牌库）。<br>
        <b>手动弃牌</b>：仅在手牌已满时可用。点击顶栏「弃牌 +2F」进入弃牌模式，再点击一张特色/研发手牌弃置，立即获得 <b>2F</b>；填线步兵不能手动弃置。</p>
        <h3>战前预判、战术卡与将领卡</h3>
        <p><b>战前预判</b>：悬停可攻击目标时显示浮条，列出预计伤害、重甲减伤、反击、伏击、拦截与阵亡风险；点击目标直接执行攻击。<br>
        <b>战术卡</b>：开局从本阵营 3 张战术卡中选择 1 张，不占手牌、无需费用，每局可发动 1 次，效果持续当前回合；点击战场左侧战术卡确认发动。<br>
        <b>将领卡</b>：开局另从本阵营 3 张将领卡中选择 1 张，效果<b>全局持续生效</b>，不占手牌、无需费用、不会被消耗。左侧情报栏同时公开对手已选择的战术卡与将领卡。</p>
        <h3>科技研发（P）</h3>
        <p><b>只有</b>通过【主动攻击】【使用技能】【反击】消灭敌方单位，才获得 <b>1P</b> 研发点（玩家与 AI 均有效）；陷阱、【炮击】、毒气、被动拦截等造成的击杀<b>不获得</b>研发点。<br>
        消耗 <b>4P / 8P / 12P / 16P</b> 可立即研发本国专属王牌加入「研发单位」手牌区（快捷键 <code>R</code>）。</p>
        <h3>盟友援助与租借</h3>
        <p>意大利、法国、罗马尼亚、芬兰属于<b>拥有盟友援助机制</b>的阵营：开局从同阵营别（轴心国 / 同盟国）中选定 1 个援助国（不能是自己），<b>敌方会获知该情报</b>。<br>
        拥有【租借】的单位部署时，从援助国的<b>同兵种</b>单位中随机征调 3 张，由你选择 1 张加入特色手牌。援助国情报显示在战场左侧情报栏。</p>
        <h3>操作与交互提示</h3>
        <p>所有选择场上单位的效果均取消弹窗，直接点击战场上金色高亮的目标即可；目标横幅、待选弹窗以及开局战术/将领选择均提供<b>跳过</b>按钮。强制型效果会由系统自动选择合法目标，可选效果则取消本次附加效果，即使目标失效也不会卡死。快捷键：<code>R</code> 打开研发，<code>空格</code> 结束回合，<code>Ctrl+Z</code> 撤销，<code>Esc</code> / 右键取消选择或退出弃牌模式。</p>`;
    }
    if (tab === 'tactics') {
      return `
        <h3>战术卡规则</h3>
        <p>开局时从本阵营 <b>3 张战术卡</b> 中选择 1 张。战术卡<b>不进入手牌</b>、不消耗 F 经费，显示在战场左侧；每局仅可发动 <b>1 次</b>，点击后需再次确认。</p>
        <p>发动后效果持续 <b>当前回合</b>，主要形式为降低或免除符合条件的友方单位油费，部分战术额外提供攻击力或【奋战】。战术卡不进入 ${D.DECK_SIZE} 张特色牌库。</p>
        <table>
          <tr><th>阵营</th><th>战术卡</th><th>效果</th></tr>
          ${D.FACTION_ORDER.map(fid => {
            const f = D.FACTIONS[fid];
            return (D.TACTICS[fid] || []).map((t, i) => `<tr>
              ${i === 0 ? `<td rowspan="3"><b style="color:${f.accent}">${f.name}</b><br><span style="font-size:10px">${f.code}</span></td>` : ''}
              <td><b>${t.icon} ${t.name}</b><br><span style="font-size:10px">${t.tag}</span></td>
              <td>${t.desc}</td>
            </tr>`).join('');
          }).join('')}
        </table>`;
    }
    if (tab === 'generals') {
      return `
        <h3>将领卡规则</h3>
        <p>开局先选择 1 张将领卡，再选择 1 张战术卡。将领卡<b>不进入手牌</b>、不消耗 F 经费、无需发动，效果从选择时起<b>全局持续生效</b>。</p>
        <p>将领卡与战术卡均不进入 ${D.DECK_SIZE} 张特色牌库。左侧情报栏会同时显示<b>我方与敌方</b>已选择的战术卡、将领卡，确保信息对等。</p>
        <table>
          <tr><th>阵营</th><th>将领</th><th>全局效果</th></tr>
          ${D.FACTION_ORDER.map(fid => {
            const f = D.FACTIONS[fid];
            return (D.GENERALS[fid] || []).map((t, i) => `<tr>
              ${i === 0 ? `<td rowspan="3"><b style="color:${f.accent}">${f.name}</b><br><span style="font-size:10px">${f.code}</span></td>` : ''}
              <td><b>${t.icon} ${t.name}</b><br><span style="font-size:10px">${t.title} · ${t.tag}</span></td>
              <td>${t.desc}</td>
            </tr>`).join('');
          }).join('')}
        </table>`;
    }
    if (tab === 'research') {
      return `
        <h3>牌局内科技研发体系</h3>
        <p><b>研发点来源</b>：只有通过【主动攻击】【使用技能】【反击】消灭敌方单位才获得 <b>1P</b>（对玩家与 AI 均有效）；陷阱、【炮击】、毒气与被动拦截的击杀不获得研发点。<br>
        在己方回合内点击左下角「科技研发 [R]」仪表（或按 <code>R</code>），消耗对应 P 点即可立刻将专属单位加入手牌。全部阵营均为 <b>4P / 8P / 12P / 16P</b> 四档研发。</p>
        <table>
          <tr><th>阵营</th><th>4P 研发</th><th>8P 研发</th><th>12P 研发</th><th>16P 研发</th></tr>
          ${D.FACTION_ORDER.map(fid => {
            const f = D.FACTIONS[fid];
            const projs = D.getResearchProjects(fid);
            const fmt = c => {
              const st = c.cat === 'navy' ? `${c.cost}F 海军支援` : `${c.cost}F ${c.atk}-${c.def}-${c.fuel}`;
              const tgs = (c.tags || []).filter(t => KEY[t]).map(t => '【' + KEY[t].n + '】').join(' ');
              return `<b>${c.name}</b><br><span style="font-size:10px">${st}${tgs ? ' · ' + tgs : ''}${c.desc ? '<br>' + KW(c.desc) : ''}</span>`;
            };
            return `<tr><td><b style="color:${f.accent}">${f.name}</b><br><span style="font-size:10px">${blocName(fid)}</span></td>${projs.map(c => `<td>${fmt(c)}</td>`).join('')}</tr>`;
          }).join('')}
        </table>`;
    }
    if (tab === 'board') {
      return `
        <h3>战场与战场外（四条战线）</h3>
        <table>
          <tr><th>区域</th><th>战线</th><th>说明</th></tr>
          <tr><td><b>战场外</b></td><td><b>海军线（4格）</b></td><td>放置海军卡（战场支援型 / 防空制空型 / 炮击型），不受地面战斗影响。</td></tr>
          <tr><td><b>战场外</b></td><td><b>总部线（8格）</b></td><td>总部独占中央（耐久35），两侧各4格。带<b>防空 / 反坦 / 群伤 / 固定</b>的单位与空军必须先部署在此；非固定步兵/装甲可移入战场，火炮固定在此。</td></tr>
          <tr><td><b>战场</b></td><td><b>预备线（6列）</b></td><td>COL A–F 六列陆军部署区；<span class="kw">隐蔽</span>单位可在此直接狙击正前方敌方战场步兵且不受反击。</td></tr>
          <tr><td><b>战场</b></td><td><b>前线（6列）</b></td><td>COL A–F 交火前线；进入敌方前线触发整线陷阱。</td></tr>
        </table>
        <h3>炮兵专属主动攻击规则</h3>
        <p><b>防空炮</b>：仅可主动攻击敌方空军（同时被动防空拦截）；<br>
        <b>反坦克炮</b>：可主动攻击任意位置的敌方装甲/机械化步兵（前线、预备线、总部线），同时保留总部线被动反坦拦截；<br>
        <b>重型高射反坦克炮</b>：仅可主动攻击拥有<span class="kw">重甲</span>的单位（同时被动防空+反坦拦截）。</p>
        <p><b>炮兵主动攻击时敌方无法反击</b>（含临死反击）。<br>
        <b>陆军与空军的防空/反坦区分</b>：陆军的【防空】【反坦】拥有被动拦截能力；空军的【空军防空】【空军反坦】只能主动攻击对应目标，<b>不会自动拦截</b>。所有空军行动后都需要【装弹】。<br>
        <b>【群伤】</b>发动时从<b>敌方前线、敌方预备线、我方前线、我方预备线</b>四条战线中选择一条，对该战线上的所有单位造成等同于攻击力的伤害；选择我方战线会造成友军伤害。</p>
        <h3>预备线突入限制</h3>
        <p>敌军突入我方预备线后，我方<b>前线与总部线单位无法攻击它</b>，但<b>预备线同行单位</b>可以正常攻击；空军与海军指令不受此限制。</p>
        <h3>掩护与烟幕</h3>
        <p><span class="kw">掩护</span>保护左右相邻的非掩护友军；互相掩护的单位都可以被攻击。<br>
        <span class="kw">烟幕</span>单位防御力低于一半时无法被敌方陆军攻击且无法移动，若具有掩护则掩护失效。<br>
        <span class="kw">突击</span>单位可直接部署至我方前线，无需先经过预备线。不具有【反坦】【防空】【突击】的步兵只能部署在预备线。</p>`;
    }
    if (tab === 'factions') {
      return `
        <h3>十大阵营 · 两大阵营别</h3>
        <p><b>轴心国</b>：德国、意大利、日本、罗马尼亚、芬兰。<b>同盟国</b>：中国、美国、苏联、英国、法国。<br>
        意大利、法国、罗马尼亚、芬兰拥有<b>盟友援助</b>机制：开局选定同阵营别援助国，敌方获知该情报；【租借】单位从其同类兵种中征调 3 选 1。</p>
        <table>
          <tr><th>阵营</th><th>阵营别</th><th>特征</th><th>阵营特性</th></tr>
          ${D.FACTION_ORDER.map(id => {
            const f = D.FACTIONS[id];
            return `<tr><td><b style="color:${f.accent}">${f.name}</b><br><span style="font-size:10px">${f.country}</span></td>
              <td>${blocName(id)}</td><td>${KW(f.desc)}</td><td><b>${f.passive.name}</b><br>${KW(f.passive.desc)}</td></tr>`;
          }).join('')}
        </table>`;
    }
    if (tab === 'army') {
      const cats = [['infantry', '步兵'], ['armor', '装甲'], ['mobinf', '机动步兵'], ['artillery', '炮兵']];
      return cats.map(c => {
        const rows = Object.keys(D.UNIT_TYPES).filter(k => D.UNIT_TYPES[k].cat === c[0] && !D.UNIT_TYPES[k].isResearch);
        return `<h3>${c[1]}</h3><table>
          <tr><th>兵种</th><th>部署费用</th><th>攻 / 防 / 油</th><th>词条与说明</th></tr>
          ${rows.map(k => {
            const u = D.UNIT_TYPES[k];
            const tags = (u.tags || []).map(t => `<span class="kw">${KEY[t].n}</span>`).join(' ');
            return `<tr><td><b>${baseName(c[0], k)}</b></td><td>${u.cost}F</td><td>${u.atk} / ${u.def} / ${u.fuel}</td>
              <td>${tags}${u.noattack ? ' <span class="kw">无法主动攻击</span>' : ''}</td></tr>`;
          }).join('')}
        </table>`;
      }).join('') + `<p class="note">装甲、炮兵与所有空军行动后进入【装弹】，下一个己方回合无法攻击；空军【装弹】期间无法【扫射】或触发【护航】。轻型与中型坦克（含装甲侦察车、喷火坦克与研发中型坦克）拥有【奋战】：攻击击杀敌方单位后可再次移动并攻击，隆美尔可使轻型装甲的【奋战】次数 +1。狙击小组必定拥有【伏击】；突击步兵与精锐步兵约半数卡牌拥有【伏击】。伏击每名单位限一次，仅在第一次被敌方单位攻击时触发。<br>
        <b>【收缴】</b>：芬兰等阵营的特殊步兵词条——可攻击装甲与机械化步兵，消灭敌方单位时将该单位复制并转为己方阵营加入特色手牌。<br>
        <b>【租借】</b>：拥有该词条的步兵部署时，从援助国同类兵种中随机征调 3 张并选择 1 张加入手牌。<br>
        <b>【工程】</b>：工程兵部署时可选择布置陷阱 / 维修装甲 / 为战场上的任意友方单位赋予【反坦】【机动】或【防空】/ 增固单位（重甲、伪装迷彩、隐蔽、强化）；若我方前线被敌军占据，仍会正常触发，但无法布置陷阱（改为总部恢复 3 点生命）。<br>
         <b>突击步兵</b>拥有【突击】，可直接部署至我方前线（不再拥有【隐蔽】）。步兵与机动步兵的标准油费统一为 <b>1</b>。<br>
        同一兵种在不同阵营拥有不同名称与数值修正，详见各阵营；全部阵营均有 4P / 8P / 12P / 16P 四档研发王牌。<br>
        正式版 1.2 标准模板：精锐步兵 <b>4F</b>；防空坦克 <b>4F 4-3-2</b>；防空炮 / 反坦克炮油费 <b>3</b>；半履带装甲车 <b>4F</b>。<br>
        <b>【伏击】</b>每名单位限一次——第一次被敌方单位攻击时先手造成等同自身攻击力的伤害，若击杀则此次攻击无效。狙击小组必定拥有；突击步兵与精锐步兵约半数卡牌拥有。</p>`;
    }
    if (tab === 'air') {
      return `
        <h3>空军（总部线）</h3>
        <table><tr><th>类型</th><th>模板</th><th>词条</th><th>说明</th></tr>
          <tr><td><b>战斗机</b></td><td>截击/常规/王牌(机动)</td><td><span class="kw">空军防空</span> <span class="kw">扫射</span> <span class="kw">护航</span> <span class="kw">装弹</span></td>
            <td><b>不能攻击战场（前线/预备线）单位</b>，只能：① 发动【扫射】；② 我方突入敌方预备线时半伤空袭敌方总部；③ 攻击敌方<b>总部线 / 海军线</b>单位。<br>
            <span class="kw">扫射</span>：花费油费，每回合一次——选择一个敌方步兵/机动步兵将其<span class="kw">压制</span>，或选择一个敌方轻型/中型装甲单位（含防空坦克、坦克歼击车与研发中型坦克，重型坦克除外）将其<span class="kw">迟滞</span>。<br>
            <span class="kw">护航</span>：敌方空军攻击我方总部线非战斗机单位时，可选择一架我方战斗机强制交战；双方互相击毁时直接同归于尽（不做 50% 判定），且该次来袭攻击一律无效。装弹中的战斗机无法触发护航。<br>
            所有空军行动或使用技能后立即显示【装】图标并进入装弹，下个己方回合无法攻击、扫射或护航。空军【空军防空】只能主动攻击，不具备陆军式被动拦截。</td></tr>
          <tr><td><b>反坦克功能机</b></td><td>轻(4F)/中(6F)/重(9F)</td><td><span class="kw">坦猎</span> <span class="kw">空军反坦</span> <span class="kw">自卫</span> <span class="kw">重甲1~2</span> <span class="kw">装弹</span></td>
            <td><b>仅且仅能攻击敌方装甲单位</b>（含敌方总部线与突入我方预备线的装甲），不能攻击敌方空军与海军，不能空袭总部。自带重甲减免防空伤害，中重型拥有【坦猎】。<br>
            <span class="kw">自卫</span>：被敌方战斗机攻击时，反击伤害按自卫数值结算（轻1 / 中2 / 重3），而非攻击力。空军反坦只主动攻击，不自动拦截。</td></tr>
          <tr><td><b>近距支援机</b></td><td>4F 2-3-2</td><td><span class="kw">补给</span> <span class="kw">空优</span> <span class="kw">自卫1</span> <span class="kw">重甲1</span> <span class="kw">装弹</span></td>
            <td>可攻击<b>场上所有陆军单位</b>（含敌方总部线与突入我方预备线的敌军）与<b>敌方海军</b>；<b>不能攻击敌方空军</b>。我方突入敌方预备线时可空袭敌方总部。<br>
            固定拥有【自卫1】；补给修复友方陆军并重置行动，空优使任意敌方单位攻击力归零直到友方回合结束。</td></tr>
          <tr><td><b>战术轰炸机</b></td><td>6F / 研发 B-29</td><td><span class="kw">空军反坦</span> <span class="kw">群伤</span> <span class="kw">装弹</span></td><td>可攻击敌方<b>前线、预备线、总部线与海军线</b>单位，但不能直接攻击总部，也不能攻击敌方空军。</td></tr>
        </table>
        <h3>海军（海军线）</h3>
        <table><tr><th>类型</th><th>费用</th><th>效果</th></tr>
          <tr><td><b>战场支援型</b></td><td>2—10F</td><td>一次性支援效果，发动后弃置，且不结束回合；玩家可以继续部署、行动或结束回合。</td></tr>
          <tr><td><b>防空制空型</b></td><td>4F</td><td>持续在场，封锁敌方空军对地行动；若被敌方空军攻击，直接消灭该空军。</td></tr>
          <tr><td><b>炮击型海军</b></td><td><b>8F</b></td><td>持续在场，每个敌方回合开始对敌方全体单位造成 1 点伤害；只能由敌方炮击型海军或空军消灭。</td></tr>
        </table>`;
    }
    if (tab === 'actions') {
      return `
        <h3>主动攻击</h3>
        <p>单位需满足：已就绪、本回合未行动、未被【压制】、未处于【装弹】、未被【烟幕】限制且油费足够。支付油费后发起一次攻击，攻击造成等同于攻击力的伤害，防御力降到 0 即被消灭。<br>
        防守方存活时通常进行<b>反击</b>；<b>炮兵主动发起攻击时，敌方无法反击</b>（含临死反击）。<br>
        <b>突击</b>单位可直接部署至我方前线；不具有【反坦】【防空】【突击】的步兵只能部署在预备线；<b>隐蔽</b>单位在预备线可对正前方敌方步兵进行不受反击的远射。</p>
        <h3>被动攻击（拦截）</h3>
        <p>只有陆军的【防空】【反坦】具备被动拦截：<br>
        · 【防空】：敌方空军行动时（无视距离）先造成等同于攻击力的伤害，击杀则行动无效；<br>
        · 【反坦】：敌方装甲/机械化步兵<b>行动</b>时，总部线【反坦】单位先造成伤害，击杀则行动无效。<b>【伪装迷彩】</b>单位不会被该拦截命中。<br>
        每个拦截单位每回合最多开火 1 次；【装弹】或被【压制】期间不拦截；炮兵/装甲拦截后进入【装弹】。空军的【空军防空】【空军反坦】<b>不会自动拦截</b>。<br>
        被动拦截属于<b>被动攻击</b>，击杀不获得研发点（P）。</p>
        <h3>反击</h3>
        <p>被攻击单位存活且具备反击能力时，按自身攻击力对攻击方造成伤害；若被击杀，但反击伤害足以击杀攻击方，则有 <b>50% 几率同归于尽</b>（【护航】交战除外，直接同归于尽）。<br>
        【自卫】单位被敌方战斗机攻击时，按【自卫】数值而非攻击力反击；炮兵、海军与无攻击能力的单位无法反击；【隐蔽】远射不受反击。<br>
        <b>迟滞</b>：拥有【重甲】的装甲单位被【反坦】来源（主动攻击 / 被动拦截 / 反击 / 反坦先手）造成 0 伤时，下个回合无法移动。</p>
        <h3>伏击与反坦先手</h3>
        <p>【伏击】与【反坦】先手在敌方攻击命中前抢先造成伤害；若击杀攻击方，则该次攻击无效。二者都属于防守方的抢先反击。<br>
        【伏击】为<b>每名单位限一次</b>：只在<b>第一次被敌方单位攻击</b>时触发，触发后该单位不再抢先反击，但仍可正常反击。</p>
        <h3>移动、换位与突击</h3>
        <p>每个单位每回合可移动一次、攻击一次；攻击后不能再移动。新部署单位当回合无法行动，除非拥有【机动】。<br>
        <b>换位操作</b>：同排左右相邻或同列前线/预备线相邻的两个友方非固定单位可互换位置，支付发起者油费并算作移动行动（换位后仅可攻击，被换位单位同样消耗移动机会）。<br>
        <b>突进</b>：己方前线单位在对应列敌方前线为空时可突入敌方前线，触发整线陷阱；突入敌方预备线的单位使战斗机/近距支援机可空袭敌方总部。</p>
        <h3>装弹与战前预判</h3>
        <p>装甲、炮兵与全部空军行动或使用技能后立即进入【装弹】，下一个己方回合无法攻击（装甲仍可移动）；空军【装弹】期间无法【扫射】、无法触发【护航】。<br>
        悬停可攻击目标会显示<b>战前预判</b>：预计伤害、重甲减伤、反击、伏击、拦截与阵亡风险；点击目标直接执行。<br>
        <b>撤销</b>：每次玩家行动都会记录最近一步，可用顶栏「撤销」或 <code>Ctrl+Z</code> 回退；结束回合后清空。</p>`;
    }
    if (tab === 'kw-unit') {
      return `<h3>单位词条</h3>
        <p>单位词条随卡牌固有，写在卡面词条区；状态与技能类词条请见「状态词条」「技能词条」栏目。</p>
        <table>
          <tr><th style="width:110px">词条</th><th>效果</th></tr>
          ${(D.KEYWORD_GROUPS.unit || []).map(k => `<tr><td><span class="kw-solid">【${KEY[k].n}】</span></td><td>${KW(KEY[k].d)}</td></tr>`).join('')}
        </table>`;
    }
    if (tab === 'kw-status') {
      return `<h3>状态词条</h3>
        <p>状态由行动或技能施加，独立于单位固有词条。</p>
        <table>
          <tr><th style="width:110px">状态</th><th>效果</th></tr>
          ${(D.KEYWORD_GROUPS.status || []).map(k => `<tr><td><span class="kw-solid">【${KEY[k].n}】</span></td><td>${KW(KEY[k].d)}</td></tr>`).join('')}
        </table>`;
    }
    if (tab === 'kw-skill') {
      return `<h3>技能词条</h3>
        <p>技能需要支付油费（或部署时触发），每回合使用次数受词条限制；技能造成的击杀可获得研发点。</p>
        <table>
          <tr><th style="width:110px">技能</th><th>效果</th></tr>
          ${(D.KEYWORD_GROUPS.skill || []).map(k => `<tr><td><span class="kw-solid">【${KEY[k].n}】</span></td><td>${KW(KEY[k].d)}</td></tr>`).join('')}
        </table>`;
    }
    if (tab === 'fortify') {
      return `<h3>增固单位（工程兵部署效果）</h3>
        <p>工程兵部署时可选择<b>「增固单位」</b>，随后从下列 4 项效果中选择 1 项，并直接点击战场上高亮的友方目标。增固效果<b>不消耗额外油费</b>，也不结束当前行动阶段。</p>
        <table>
          <tr><th style="width:110px">效果</th><th style="width:120px">目标</th><th>说明</th></tr>
          ${(D.ENGINEER_FORTIFY || []).map(o => `<tr><td><b>${o.label}</b></td><td>${o.need === 'tank' ? '友方坦克' : '友方步兵'}</td><td>${KW(o.desc)}</td></tr>`).join('')}
        </table>
        <p><b>【伪装迷彩】</b>：无法被敌方总部线的【反坦】陆军被动拦截；所有重型坦克与研发装甲单位必定携带。工程兵也可为任意友方坦克临时赋予该词条。<br>
        <b>赋予词条</b>类效果（【反坦】【机动】【防空】）与增固效果均只能选择<b>战场（前线 / 预备线）上的友方单位</b>，总部线与海军线单位不在选择范围内。</p>`;
    }
    if (tab === 'traps') {
      return `<h3>陷阱卡（共 5 种）</h3>
        <p>陷阱由工程兵部署在己方前线，对敌方隐藏，并以<b>整条战线</b>为作用范围：任意一格触发后，该条战线上其余陷阱全部失效。</p>
        <p>工程兵部署时可以从下列全部 5 种陷阱中任选一张。</p>
        <table><tr><th>名称</th><th>效果</th></tr>
        ${Object.keys(D.TRAPS).map(k => `<tr><td><b>${D.TRAPS[k].name}</b></td><td>${D.TRAPS[k].desc}</td></tr>`).join('')}
        </table>`;
    }
    return '';
  }

  function baseName(cat, key) {
    const map = {
      rifle: '普通步兵', atinf: '反装甲步兵', aainf: '防空步兵', engineer: '工程兵', elite: '精锐步兵',
      sniper: '狙击小组', hmg: '重机枪班', commando: '突击步兵', lend_inf: '租借志愿兵',
      ltank: '轻型装甲', recon_armor: '装甲侦察车', aatank: '防空坦克', mtank: '中型装甲', flame: '喷火坦克', td: '坦克歼击车', htank: '重型装甲',
      mob: '普通机动步兵', mech: '机械化步兵', armored_eng: '装甲工程车', halftrack: '半履带装甲车',
      aagun: '防空炮', atgun: '反坦克炮', flak: '重型高射反坦炮', rocket: '火箭炮连', how: '榴弹炮',
      interceptor: '截击机', fighter: '战斗机', support: '近距支援机', hunter_light: '轻型反坦攻击机', ace_fighter: '王牌战斗机', bomber: '战术轰炸机', hunter: '中型反坦俯冲机', hunter_heavy: '重型装甲强击机',
      navyaa: '防空型海军'
    };
    if (map[key]) return map[key];
    if (/^navy[1-8]$/.test(key)) {
      const eff = D.UNIT_TYPES[key].effect;
      return '战场支援型 · ' + D.NAVY_EFFECTS[eff].name;
    }
    return key;
  }

  function showUnitInfo(u) {
    const tags = u.tags.filter(t => KEY[t]).map(t => `${KEY[t].n}：${KEY[t].d}`).join('<br>') || '无特殊词条。';
    openModal({
      title: u.name,
      body: `<div class="pending-desc">攻 ${u.atk} · 防 ${u.def}/${u.maxDef} · 油费 ${u.fuel} · ${ROW_CN[u.pos.row] || ''}</div>
        <div class="rules">${u.desc ? '<p>' + u.desc + '</p>' : ''}<p>${tags}</p></div>`,
      foot: '<button class="btn" data-close="1">关闭</button>',
      closable: true,
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }

  /* ============================================================
   *  尺寸自适应
   * ============================================================ */
  function resize() {
    updateMobileMode();
    layoutHand();
    updateBoardCell();
    drawPersistentFx();
    hideCombatPreview();
  }

  /* ============================================================
   *  事件绑定
   * ============================================================ */
  function bind() {
    $('playerBoard').addEventListener('click', onBoardClick);
    $('enemyBoard').addEventListener('click', onBoardClick);
    $('hand').addEventListener('click', onHandClick);
    $('btnEndTurn').addEventListener('click', endTurn);
    $('btnUndo').addEventListener('click', doUndo);
    const skillPanel = $('skillActions');
    if (skillPanel) skillPanel.addEventListener('click', e => {
      const btn = e.target.closest('[data-skill]');
      if (!btn || btn.disabled) return;
      doAbility(+btn.dataset.unit, btn.dataset.skill);
    });
    const discardBtn = $('btnDiscard');
    if (discardBtn) discardBtn.addEventListener('click', () => {
      const g = UI.game;
      if (!g || g.state.active !== 'player' || UI.aiBusy || g.state.pending) return;
      if (g.nonRifleHandCount('player') < Engine.HAND_MAX) {
        toast('仅在手牌已满（' + Engine.HAND_MAX + ' 张）时可手动弃牌', true);
        return;
      }
      UI.discardMode = !UI.discardMode;
      if (UI.discardMode) {
        UI.sel = null;
        computeTargets();
        render();
        showHint('弃牌模式：点击一张特色/研发手牌弃置，获得 2F；Esc 取消', 3200);
      } else {
        render();
        showHint('已退出弃牌模式');
      }
    });
    const tacticPanel = $('tacticPanel');
    if (tacticPanel) tacticPanel.addEventListener('click', openTacticConfirm);
    const generalPanel = $('generalPanel');
    if (generalPanel) generalPanel.addEventListener('click', openGeneralInfo);
    const enemyIntel = $('enemyIntelPanel');
    if (enemyIntel) enemyIntel.addEventListener('click', openEnemyIntel);
    $('btnResearch').addEventListener('click', openResearchModal);
    const skipBtn = $('btnTargetSkip');
    if (skipBtn) skipBtn.addEventListener('click', () => { UI.engineerSubOpt = null; doChoose('skip'); });
    $('btnRules').addEventListener('click', () => openRules());
    // 移动端整屏规则页
    const rulesPage = $('rulesPage');
    if (rulesPage) {
      rulesPage.addEventListener('click', e => {
        const tab = e.target.closest('[data-rules-tab]');
        if (tab) {
          renderRulesPage(tab.dataset.rulesTab);
          return;
        }
        if (e.target.closest('#btnRulesClose') || e.target.closest('#btnRulesCloseFoot')) closeRulesPage();
      });
    }
    // 移动端：整理手牌 / 查看选中单位详情
    const sortBtn = $('btnSortHand');
    if (sortBtn) sortBtn.addEventListener('click', sortHandByZone);
    const inspectBtn = $('btnMobileInspect');
    if (inspectBtn) inspectBtn.addEventListener('click', () => openMobileInspectConfirm());
    $('btnQuit').addEventListener('click', () => {
      if (!UI.game) return;
      openModal({
        title: '撤出战区',
        body: '<div class="pending-desc">确定要撤退并返回指挥简报室吗？</div>',
        foot: '<button class="btn" data-close="1">继续战斗</button><button class="btn danger" data-act="quit">撤退</button>',
        closable: true,
        onFootClick: (e, close) => {
          if (e.target.closest('[data-close]')) close();
          if (e.target.closest('[data-act="quit"]')) { close(); backToMenu(); }
        }
      });
    });
    $('btnSpeed').addEventListener('click', () => {
      UI.speedIdx = (UI.speedIdx + 1) % SPEED_PRESETS.length;
      applySpeedLabel();
      PREFS.save({ speedIdx: UI.speedIdx });
    });
    const topFontBtn = $('btnTopFont');
    if (topFontBtn) topFontBtn.addEventListener('click', () => {
      UI.topbarScaleIdx = (UI.topbarScaleIdx + 1) % TOPBAR_SCALES.length;
      applyTopbarScale();
      PREFS.save({ topbarScaleIdx: UI.topbarScaleIdx });
    });
    const intelToggle = $('btnIntelToggle');
    if (intelToggle) intelToggle.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      UI.intelCollapsed = !UI.intelCollapsed;
      applyIntelCollapse();
    });
    $('btnBgm').addEventListener('click', () => { BGM.toggle(); PREFS.save({ bgmEnabled: BGM.enabled }); });
    const menuBgmBtn = $('btnMenuBgm');
    if (menuBgmBtn) menuBgmBtn.addEventListener('click', () => { BGM.toggle(); PREFS.save({ bgmEnabled: BGM.enabled }); });
    const menuBgmSel = $('menuBgmSelect');
    if (menuBgmSel) menuBgmSel.addEventListener('change', () => {
      BGM.setMenuFaction(menuBgmSel.value);
      PREFS.save({ menuBgmFaction: BGM.menuFaction });
    });
    const bgmVol = $('bgmVol');
    if (bgmVol) bgmVol.addEventListener('input', () => {
      BGM.setVolume(Number(bgmVol.value) / 100);
      PREFS.save({ bgmVol: BGM.volume });
    });
    const menuBgmVol = $('menuBgmVol');
    if (menuBgmVol) menuBgmVol.addEventListener('input', () => {
      BGM.setVolume(Number(menuBgmVol.value) / 100);
      PREFS.save({ bgmVol: BGM.volume });
    });
    $('btnSound').addEventListener('click', () => {
      SFX.enabled = !SFX.enabled;
      $('btnSound').textContent = SFX.enabled ? '♪' : '✕';
      $('btnSound').classList.toggle('off', !SFX.enabled);
      PREFS.save({ sfxEnabled: SFX.enabled });
      if (SFX.enabled) SFX.turn();
    });
    $('sfxVol').addEventListener('input', e => { SFX.setVolume(+e.target.value / 100); PREFS.save({ sfxVol: SFX.volume }); });
    $('btnVoice').addEventListener('click', () => {
      VOICE.enabled = !VOICE.enabled;
      $('btnVoice').classList.toggle('off', !VOICE.enabled);
      if (!VOICE.enabled && window.speechSynthesis) window.speechSynthesis.cancel();
      PREFS.save({ voiceEnabled: VOICE.enabled });
    });
    bindBattleInteractions();
    const tutPrev = $('btnTutPrev');
    const tutNext = $('btnTutNext');
    const tutExit = $('btnTutExit');
    if (tutPrev) tutPrev.addEventListener('click', () => loadTutorialLesson(UI.tutorialIdx - 1));
    if (tutNext) tutNext.addEventListener('click', () => {
      if (!UI.tutCleared) return;
      if (UI.tutorialIdx >= TUTORIAL_LESSONS.length - 1) {
        backToMenu();
        MEDALS.awardTutorial();
        openModal({ title: '★ 指挥官训练通关', body: '<div class="result-emblem">🎖</div><div class="pending-desc">十二课演练全部完成，获得战术指挥官通关勋章（+1）！</div>', foot: '<button class="btn primary" data-close="1">领取勋章</button>', closable: true, onFootClick: (e, close) => close() });
        PREFS.save({ tutorialCompleted: true });
      }
      else loadTutorialLesson(UI.tutorialIdx + 1);
    });
    if (tutExit) tutExit.addEventListener('click', backToMenu);
    const logBtn = $('btnLogClear');
    if (logBtn) logBtn.addEventListener('click', () => { $('logList').scrollTop = $('logList').scrollHeight; });
    window.addEventListener('resize', resize);
    // 浏览器自动播放限制：首次触摸 / 按键后恢复当前菜单或战斗 BGM
    const unlockBgm = () => { if (BGM.enabled) BGM.resume(); };
    document.addEventListener('pointerdown', unlockBgm);
    document.addEventListener('keydown', unlockBgm);
    document.addEventListener('keyup', e => { if (e.code === 'Space') UI.spaceHeld = false; });
    window.addEventListener('blur', () => { UI.spaceHeld = false; });
    document.addEventListener('keydown', e => {
      if ((e.target.closest && e.target.closest('input, select, textarea, button')) || !$('modalRoot').classList.contains('hidden')) return;
      const rulesPg = $('rulesPage');
      if (rulesPg && !rulesPg.classList.contains('hidden')) {
        if (e.key === 'Escape') closeRulesPage();
        return;
      }
      if (e.code === 'Space' && UI.aiBusy) { e.preventDefault(); UI.spaceHeld = true; return; }
      if (e.repeat) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        doUndo();
        return;
      }
      if (e.key === 'Escape') {
        if (!$('modalRoot').classList.contains('hidden')) return;
        if (UI.discardMode) { UI.discardMode = false; render(); showHint('已退出弃牌模式'); return; }
        if (UI.sel) setSel(null);
      }
      if ((e.key === 'r' || e.key === 'R') && UI.game && !UI.game.state.over && $('modalRoot').classList.contains('hidden')) {
        openResearchModal();
      }
      if (e.key === ' ' && UI.game && !UI.aiBusy && !UI.game.state.pending && $('modalRoot').classList.contains('hidden')) {
        e.preventDefault();
        endTurn();
      }
    });
    document.addEventListener('contextmenu', e => {
      if (e.target.closest && e.target.closest('#game')) {
        e.preventDefault();
        if (UI.sel) setSel(null);
      }
    });
    // 右侧战术档案检视器：悬停任意手牌或场上单位即时显示
    document.addEventListener('mouseover', e => {
      const card = e.target.closest('.card');
      if (!card || !UI.game) return;
      const uid = +card.dataset.uid;
      let u = null;
      let lbl = '档案预览';
      if (card.closest('.hand')) {
        u = UI.game.S('player').hand.find(c => c.uid === uid);
        lbl = '手牌预览';
      } else if (!isNaN(uid)) {
        u = UI.game.findUnit('player', uid) || UI.game.findUnit('enemy', uid);
        lbl = u && u.side === 'enemy' ? '敌方单位档案' : '我方单位档案';
      }
      if (u) renderInspector(u, lbl);
    });
    document.addEventListener('mouseout', e => {
      const card = e.target.closest('.card');
      if (card && UI.game) renderInspector();
    });
  }

  /* ============================================================
   *  启动
   * ============================================================ */
  function init() {
    updateMobileMode();
    initSplash();
    buildMenu();
    loadPrefs();
    bind();
    resize();

    // 调试/演示：?auto=阵营&sim=轮数
    const q = new URLSearchParams(location.search);
    UI.forceFirstSide = q.get('first') === 'player' || q.get('first') === 'enemy' ? q.get('first') : null;
    if (q.get('auto')) {
      UI.autoMode = true;
      UI.faction = q.get('auto');
      if (q.get('diff')) UI.diff = q.get('diff');
      if (D.FACTIONS[UI.faction]) {
        startGame();
        const n = +(q.get('sim') || 0);
        if (n) simulate(n);
        if (q.get('sel') === 'hand' && UI.game.S('player').hand.length) {
          setSel({ kind: 'hand', uid: UI.game.S('player').hand[0].uid });
        }
        if (q.get('sel') === 'unit') {
          const u = UI.game.unitsOf('player').find(x => x.ready && !x.acted) || UI.game.unitsOf('player')[0];
          if (u) setSel({ kind: 'unit', uid: u.uid });
        }
        if (q.get('rules')) openRules(q.get('rules') === '1' ? 'basic' : q.get('rules'));
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
