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
    dragon: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 3h18v18H3zm2 2v14h14V5zm2.5 3h9v2.2h-6.8v2.6h5.6v2.2H9.7v1.8h6.8V19h-9zm2.2 4.5h3.2v1.6H9.7z"/></svg>'
  };
  function factionEmblem(fac) { return FACTION_EMBLEM_SVG[fac] || FACTION_EMBLEM_SVG.eagle; }

  /* ---------------- 六大阵营专属总部建筑 SVG ---------------- */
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
    dragon: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M24 5l16 7-3 3H11l-3-3zm-11 11h22v5H13zm-7 6h36l-3 4H9zm2 5h32v17H8zm11 6v11h10V33c0-3-2-5-5-5s-5 2-5 5z"/></svg>'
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
    fighter: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1.6l1.9 7.7 7.5 3.4v1.9l-7.4-1.4-.9 4.5 3 2v1.5L12 20.5l-4.1.7v-1.5l3-2-.9-4.5-7.4 1.4v-1.9l7.5-3.4z"/></svg>',
    ace_fighter: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1l2 7.2 8.2 3.5v2l-8.2-1.4-1 5 3.4 2.2v1.7L12 20l-4.4 1.2v-1.7l3.4-2.2-1-5-8.2 1.4v-2l8.2-3.5zM12 9.2l1.2 2.5-1.2 1-1.2-1z"/></svg>',
    jet: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1l1.8 6.5 8.7 6.5v1.8l-8.5-3-.6 4.8 3.6 2.6v1.6L12 20.5l-5 1.3v-1.6l3.6-2.6-.6-4.8-8.5 3V14l8.7-6.5z"/></svg>',
    bomber: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2.2 6.5h7.8v2.6l-7.6.8-.9 5.5 3.5 1.8v1.8l-5-.8-5 .8v-1.8l3.5-1.8-.9-5.5-7.6-.8V8.5h7.8z"/></svg>',
    hunter: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2 6.2 7.5 1.5-1 2.4-6.7-.2-.8 5.4 3 2v1.6l-4-.9-4 .9v-1.6l3-2-.8-5.4-6.7.2-1-2.4L10 8.2z"/></svg>',
    support: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2 6h8v2.5l-8 1-.8 5.2 3.3 1.8V20l-4.5-.7-4.5.7v-1.5l3.3-1.8-.8-5.2-8-1V8h8zm-1 7v4h2V9z"/></svg>',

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
      dragon: { lang: 'zh-CN', prefix: 'zh', list: ['明白，随时准备战斗！', '报告长官，准备就绪！', '坚决完成任务！'] }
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

  /* ---------------- 六国真实历史进行曲 BGM（菜单默认美国 / 战斗中切换为玩家阵营） ---------------- */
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
      dragon: 'assets/bgm/dragon.mp3'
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
    spaceHeld: false,
    logOpen: true,
    touchMode: false,
    discardMode: false,
    pendingAttack: null,
    autoMode: false,
    forceFirstSide: null,
    hintTimer: 0,
    targets: { deploy: new Set(), moves: new Set(), attacks: new Set(), swaps: new Map(), hq: false },
    pendingTargets: new Set(),
    engineerSubOpt: null,
    tutStats: { deployRifle: 0, swap: 0, selTypes: {}, research: 0, airsup: 0, sluggish: 0, snipe: 0, suppress: 0, preview: 0, undo: 0, tactic: 0, discard: 0 },
    tutCleared: false,
    activeCampaign: null,
    rects: {},
    lastRender: 0
  };
  window.UI = UI;
  UI.BGM = BGM;
  UI.render = render;
  UI.setSel = setSel;

  const SPEED_PRESETS = [
    { label: '2.0s', delay: 2000 },
    { label: '1.2s', delay: 1200 },
    { label: '0.4s', delay: 400 }
  ];

  function detectTouchMode() {
    UI.touchMode = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      (navigator.maxTouchPoints || 0) > 0;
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
    applySpeedLabel();
    BGM.startMenu();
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
    const rifleTags = (rifle.tags || []).filter(t => KEY[t]).map(t => KEY[t].n).join('、');
    box.innerHTML = `
      <div class="dos-head" style="--fc:${f.accent}">
        <div class="dos-hq-art">${hqArt(id)}</div>
        <div>
          <div class="dos-title" style="color:${f.accent}">${f.name} · ${f.country}</div>
          <div class="dos-sub">专属总部：${f.hqName}（耐久 ${Engine.HQ_HP}）</div>
        </div>
      </div>
      <div>
        <div class="dos-sec">开局 0F 填线步兵</div>
        <div class="dos-rifle"><b>${rifle.name}</b> · 0F · 攻 ${rifle.atk} / 防 ${rifle.def} / 油 ${rifle.fuel}${rifleTags ? ' · 词条：' + rifleTags : ''}<br>${f.passive.name}：${f.passive.desc}</div>
      </div>
      <div>
        <div class="dos-sec">牌局科技研发树（消灭敌军获得 P）</div>
        <div class="dos-rd-list">
          ${projs.map(c => {
            const st = c.cat === 'navy' ? `${c.cost}F 海军支援` : `${c.cost}F · 攻${c.atk} 防${c.def} 油${c.fuel}`;
            const tgs = (c.tags || []).filter(t => KEY[t]).map(t => KEY[t].n).join(' / ');
            return `<div class="dos-rd-item">
              <div class="dos-rd-p">${c.pCost}P</div>
              <div class="dos-rd-info">
                <b>${c.name}</b>
                <span>${st}${tgs ? ' · ' + tgs : ''}${c.desc ? '<br>' + c.desc : ''}</span>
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
            <div class="dos-rd-info"><b>${t.name}</b><span>${t.desc}</span></div>
          </div>`).join('')}
        </div>
      </div>`;
  }

  /* ============================================================
   *  阵营选择 · 牌库阅览
   * ============================================================ */
  function deckCardTile(card, countText) {
    const tags = (card.tags || []).filter(t => KEY[t]).map(t => KEY[t].n);
    const stat = card.cat === 'navy'
      ? `${card.cost}F · 海军`
      : `${card.cost}F · ${card.atk}-${card.def}-${card.fuel}`;
    const desc = card.cat === 'navy' && card.desc ? card.desc : '';
    return `<div class="deck-tile-wrap">
      <div class="deck-tile-frame">
        ${cardHTML(card, { hand: true, extra: 'deck-tile' })}
        <span class="deck-count">${countText}</span>
      </div>
      <div class="deck-tile-kw"><b>${stat}</b><span>${tags.length ? tags.join(' · ') : '无特殊词条'}${desc ? (tags.length ? ' · ' : '') + desc : ''}</span></div>
    </div>`;
  }

  function deckViewHTML(fid) {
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
    const rifle = D.buildCard(fid, 'rifle');
    const strike = D.buildCard(fid, 'navystrike');
    const research = D.getResearchProjects(fid);
    const tactics = D.TACTICS[fid] || [];
    const tabs = D.FACTION_ORDER.map(id => {
      const ff = D.FACTIONS[id];
      return `<button data-deck-faction="${id}" class="${id === fid ? 'active' : ''}" style="--fc:${ff.accent}">${ff.name}<span>${ff.code}</span></button>`;
    }).join('');
    return `<div class="deck-view">
      <div class="deck-tabs">${tabs}</div>
      <div class="deck-summary" style="--fc:${f.accent}">
        <div class="deck-summary-main">
          <b>${f.name} · ${f.country}</b>
          <span>${f.passive.name}：${f.passive.desc}</span>
        </div>
        <div class="deck-summary-stats">
          <span>特色牌库 <b>${D.DECK_SIZE}</b> 张</span>
          <span>0F 填线 <b>上限6</b></span>
          <span>研发王牌 <b>3</b> 张</span>
        </div>
      </div>
      <p class="deck-note">牌库按「兵种 × 是否拥有伏击」汇总（数字为张数），各阵营已按短板定向补牌并固定为 ${D.DECK_SIZE} 张。<b>狙击小组必定拥有【伏击】</b>；突击步兵与精锐步兵约半数卡牌拥有【伏击】。0F 填线步兵每回合补充，不计入 ${D.DECK_SIZE} 张特色牌库。</p>
      <h3 class="deck-sec-title">开局 0F 填线步兵</h3>
      <div class="deck-grid">${deckCardTile(rifle, '补给')}</div>
      <h3 class="deck-sec-title">海军歼灭指令 · 每 2 个己方回合配发</h3>
      <div class="deck-grid">${deckCardTile(strike, '周期')}</div>
      <h3 class="deck-sec-title">特色牌库 · ${D.DECK_SIZE} 张</h3>
      <div class="deck-grid">${deckGroups.map(g => deckCardTile(g.card, '×' + g.count)).join('')}</div>
      <h3 class="deck-sec-title">阵营研发王牌 · 3 张</h3>
      <div class="deck-grid">${research.map(c => deckCardTile(c, '×1')).join('')}</div>
      <h3 class="deck-sec-title">开局战术卡 · 三选一（不占手牌 / 每局 1 次）</h3>
      <div class="tactic-deck-list">${tactics.map(t => `
        <div class="tactic-deck-item">
          <span class="tdi-icon">${t.icon}</span>
          <div><b>${t.name}</b><span>${t.desc}</span></div>
        </div>`).join('')}</div>
    </div>`;
  }

  function openDeckModal(fid) {
    let cur = D.FACTIONS[fid] ? fid : (UI.faction || 'eagle');
    openModal({
      title: '牌 库 阅 览 · DECK INSPECTOR',
      body: deckViewHTML(cur),
      foot: '<button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onBodyClick: (e) => {
        const tab = e.target.closest('[data-deck-faction]');
        if (!tab) return;
        cur = tab.dataset.deckFaction;
        $('modalBody').innerHTML = deckViewHTML(cur);
        $('modalBody').scrollTop = 0;
      },
      onFootClick: (e, close) => { if (e.target.closest('[data-close]')) close(); }
    });
  }

  function buildMenu() {
    const grid = $('factionGrid');
    grid.innerHTML = D.FACTION_ORDER.map(id => {
      const f = D.FACTIONS[id];
      return `<div class="faction-card" role="button" tabindex="0" data-faction="${id}" style="--fc:${f.accent}">
        <div class="fc-top">
          <span class="fc-emblem">${factionEmblem(id)}</span>
          <div>
            <div class="fc-name" style="color:${f.accent}">${f.name}</div>
            <div class="fc-country">${f.country} · ${f.hqName}</div>
          </div>
          <span class="fc-style">${f.style}</span>
        </div>
        <div class="fc-desc">${f.desc}</div>
        <div class="fc-bottom">
          <div class="fc-passive"><b>${f.passive.name}</b>${f.passive.desc}</div>
          <button class="fc-deck-btn" data-deck="${id}" title="查阅${f.name}全部卡牌">牌库阅览</button>
        </div>
      </div>`;
    }).join('');

    grid.querySelectorAll('.faction-card').forEach(card => {
      const select = () => {
        grid.querySelectorAll('.faction-card').forEach(b => b.classList.remove('selected'));
        card.classList.add('selected');
        UI.faction = card.dataset.faction;
        $('menu').setAttribute('data-preview-faction', UI.faction);
        renderFactionPreview(UI.faction);
        const startBtn = $('btnStart');
        startBtn.disabled = false;
        startBtn.textContent = '以 ' + D.FACTIONS[UI.faction].name + ' 部署开战';
      };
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

    $('btnStart').addEventListener('click', () => startGame());
    $('btnRulesMenu').addEventListener('click', () => openRules());
    const deckViewBtn = $('btnDeckView');
    if (deckViewBtn) deckViewBtn.addEventListener('click', () => openDeckModal(UI.faction || 'eagle'));
    const tutBtn = $('btnTutorial');
    if (tutBtn) tutBtn.addEventListener('click', startTutorial);
    const campBtn = $('btnCampaigns');
    if (campBtn) campBtn.addEventListener('click', openCampaignsModal);
    const statsBtn = $('btnStats');
    if (statsBtn) statsBtn.addEventListener('click', openStatsModal);
    const enemySel = $('enemySelect');
    if (enemySel) enemySel.addEventListener('change', () => { UI.enemyPick = enemySel.value; });
  }

  /* ============================================================
   *  四大历史经典战役剧本 & 本地战绩面板
   * ============================================================ */
  const CAMPAIGNS = [
    {
      id: 'kursk', title: '库尔斯克钢铁会战', era: '1943 · 东线',
      playerFaction: 'eagle', enemyFaction: 'bear',
      desc: '人类史上最大规模坦克决战！双方前线已部署中重型坦克对峙，开局即拥有 8F 经费与 4P 研发点。',
      setup(g) {
        g.S('player').f = 8; g.S('player').p = 4;
        g.S('enemy').f = 8; g.S('enemy').p = 4;
        const p1 = g.makeUnit('player', D.buildCard('eagle', 'mtank')); p1.ready = true; g.placeUnit(p1, 'player', 'front', 1);
        const p2 = g.makeUnit('player', D.buildCard('eagle', 'htank')); p2.ready = true; g.placeUnit(p2, 'player', 'front', 2);
        const p3 = g.makeUnit('player', D.buildCard('eagle', 'td')); g.placeUnit(p3, 'player', 'hq', 1);
        const e1 = g.makeUnit('enemy', D.buildCard('bear', 'mtank')); g.placeUnit(e1, 'enemy', 'front', 1);
        const e2 = g.makeUnit('enemy', D.buildCard('bear', 'htank')); g.placeUnit(e2, 'enemy', 'front', 2);
        const e3 = g.makeUnit('enemy', D.buildCard('bear', 'mtank')); g.placeUnit(e3, 'enemy', 'front', 3);
      }
    },
    {
      id: 'britain', title: '不列颠空战', era: '1940 · 英吉利海峡',
      playerFaction: 'lion', enemyFaction: 'eagle',
      desc: '保卫伦敦领空！英军总部线严阵以待的战机与防空炮迎击德军俯冲轰炸机群。',
      setup(g) {
        g.S('player').f = 8; g.S('player').p = 4;
        const f1 = g.makeUnit('player', D.buildCard('lion', 'fighter')); f1.ready = true; g.placeUnit(f1, 'player', 'hq', 0);
        const f2 = g.makeUnit('player', D.buildCard('lion', 'interceptor')); f2.ready = true; g.placeUnit(f2, 'player', 'hq', 1);
        const aa = g.makeUnit('player', D.buildCard('lion', 'aagun')); g.placeUnit(aa, 'player', 'hq', 2);
        const ef1 = g.makeUnit('enemy', D.buildCard('eagle', 'bomber')); g.placeUnit(ef1, 'enemy', 'hq', 0);
        const ef2 = g.makeUnit('enemy', D.buildCard('eagle', 'hunter')); g.placeUnit(ef2, 'enemy', 'hq', 1);
        const ef3 = g.makeUnit('enemy', D.buildCard('eagle', 'fighter')); g.placeUnit(ef3, 'enemy', 'hq', 2);
      }
    },
    {
      id: 'hundred', title: '百团大战', era: '1940 · 华北敌后',
      playerFaction: 'dragon', enemyFaction: 'sakura',
      desc: '华北抗日游击纵队全线出击！开局拥有 4P 研发点与游击前锋，迎战日军精锐突击阵线。',
      setup(g) {
        g.S('player').f = 6; g.S('player').p = 4;
        [0, 1, 2, 3].forEach(i => {
          const u = g.makeUnit('player', D.buildCard('dragon', i === 1 ? 'sniper' : 'rifle'));
          u.ready = true; g.placeUnit(u, 'player', i === 1 ? 'reserve' : 'front', i);
        });
        [0, 1, 2, 3].forEach(i => {
          const e = g.makeUnit('enemy', D.buildCard('sakura', i === 2 ? 'hmg' : 'rifle'));
          g.placeUnit(e, 'enemy', 'front', i);
        });
      }
    },
    {
      id: 'normandy', title: '诺曼底登陆', era: '1944 · 西欧海滩',
      playerFaction: 'white_eagle', enemyFaction: 'eagle',
      desc: '盟军抢滩登陆！开局即有炮击战列舰火力掩护与空降兵突袭，迎击德军大西洋壁垒！',
      setup(g) {
        g.S('player').f = 10; g.S('player').p = 4;
        const sh = g.makeUnit('player', D.buildCard('white_eagle', 'navyshell')); g.placeUnit(sh, 'player', 'navy', 0);
        const c1 = g.makeUnit('player', D.buildCard('white_eagle', 'commando')); c1.ready = true; g.placeUnit(c1, 'player', 'front', 1);
        const m1 = g.makeUnit('player', D.buildCard('white_eagle', 'mtank')); m1.ready = true; g.placeUnit(m1, 'player', 'reserve', 2);
        const e1 = g.makeUnit('enemy', D.buildCard('eagle', 'hmg')); g.placeUnit(e1, 'enemy', 'front', 1);
        const e2 = g.makeUnit('enemy', D.buildCard('eagle', 'hmg')); g.placeUnit(e2, 'enemy', 'front', 2);
        const e3 = g.makeUnit('enemy', D.buildCard('eagle', 'flak')); g.placeUnit(e3, 'enemy', 'hq', 1);
      }
    }
  ];

  function openCampaignsModal() {
    const body = `<div class="pending-desc">选择一场二战历史经典战役剧本，以预设战局直接投入战斗：</div>
      <div class="camp-grid">${CAMPAIGNS.map(c => {
        const pf = D.FACTIONS[c.playerFaction], ef = D.FACTIONS[c.enemyFaction];
        return `<button class="camp-card" data-camp="${c.id}">
          <div class="camp-top"><b>${c.title}</b><span>${c.era}</span></div>
          <div style="font-size:11px;color:${pf.accent}">${pf.name}（你） vs ${ef.name}（敌军）</div>
          <div class="camp-desc">${c.desc}<br><b>胜利目标：</b>${c.id === 'britain' ? '击毁开局机群或坚守8回合' : '清除敌方开局守备部队'}（亦可摧毁总部）</div>
        </button>`;
      }).join('')}</div>`;
    openModal({
      title: '历 史 战 役 剧 本',
      body,
      foot: '<button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onBodyClick: (e, close) => {
        const btn = e.target.closest('[data-camp]');
        if (!btn) return;
        const camp = CAMPAIGNS.find(x => x.id === btn.dataset.camp);
        if (!camp) return;
        close();
        UI.faction = camp.playerFaction;
        startGame(camp);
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
      foot: '<button class="btn danger" data-reset="1">清空战绩</button><button class="btn" data-close="1">关闭</button>',
      wide: true,
      closable: true,
      onFootClick: (e, close) => {
        if (e.target.closest('[data-reset]')) {
          try { localStorage.removeItem(STATS.key); } catch (err) { }
          close();
          openStatsModal();
          return;
        }
        if (e.target.closest('[data-close]')) close();
      }
    });
  }

  /* ============================================================
   *  开始游戏（支持自选敌方阵营 & 历史战役剧本）
   * ============================================================ */
  function randomSeed() { return (Math.random() * 1e9) | 0; }

  function startGame(campaign) {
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
      seed: randomSeed(),
      playerName: '你',
      enemyName: D.FACTIONS[enemyFaction].name,
      firstSide: campaign ? 'player' : (UI.forceFirstSide || undefined),
      deferPlayerTactic: !UI.autoMode
    });
    if (UI.autoMode && !UI.game.S('player').tactic) UI.game.autoAssignTactic('player', true);
    if (campaign && typeof campaign.setup === 'function') {
      campaign.setup(UI.game);
      UI.game.campaignTargets = UI.game.unitsOf('enemy').map(u => u.uid);
      UI.game.campaignObjective = campaign.id === 'britain' ? '击毁开局三架敌机，或坚守至己方第8回合（总部未失守）' : campaign.id === 'kursk' ? '击毁开局三辆苏军坦克' : campaign.id === 'hundred' ? '消灭开局四支日军守备部队' : '清除开局两支机枪班与重型高炮';
      UI.game.log(null, '【历史战役】' + campaign.title + '（' + campaign.era + '）打响！', 'sys');
    }
    UI.sel = null;
    UI.aiBusy = false;
    UI.discardMode = false;
    UI.pendingAttack = null;
    lastActiveId = null;
    $('menu').classList.add('hidden');
    $('game').classList.remove('hidden');
    $('game').setAttribute('data-player-faction', UI.faction);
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
    UI.pendingAttack = null;
    const tb = $('tutorialBar');
    if (tb) tb.classList.add('hidden');
    const sb = $('sidebar');
    if (sb) sb.classList.remove('mobile-open');
    const sbBtn = $('btnSidebar');
    if (sbBtn) sbBtn.textContent = '档案';
    BGM.startBattle(UI.faction);
    render();
    resize();
    if (!UI.autoMode) openTacticSelect();
  }

  /* ============================================================
   *  战术卡：开局三选一 / 左侧独立面板 / 发动确认
   * ============================================================ */
  function tacticListForPlayer() {
    const g = UI.game;
    if (!g) return [];
    return D.TACTICS[g.S('player').faction] || [];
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
          <span class="tc-desc">${t.desc}</span>
          <span class="tc-hint">选择后显示在战场左侧</span>
        </button>`).join('')}</div>`;
    openModal({
      title: '战 术 卡 · 三 选 一',
      body,
      foot: '',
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
      <div class="tp-desc">${t.desc}</div>
      <div class="tp-state">${active ? '本回合生效' : used ? '本局已发动' : '未发动 · 点击查看'}</div>`;
    panel.title = t.name + '：' + t.desc + '（每局一次）';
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
        <div class="tactic-confirm-desc">${t.desc}</div>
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
    let tags = '';
    if (u.heavyArmor > 0) tags += `<span class="c-tag kw-heavy">重甲${u.heavyArmor}</span>`;
    const maxTags = u.heavyArmor > 0 ? 2 : 3;
    // 奋战为轻/中型坦克固有词条：被截断时优先替换显示，保证这些装甲卡牌都能看到
    let shown = (u.tags || []).filter(t => KEY[t]);
    if (u.cat === 'armor' && shown.indexOf('strive') >= maxTags) {
      shown = shown.slice(0, maxTags - 1).concat('strive');
    } else {
      shown = shown.slice(0, maxTags);
    }
    const hideN = (u.tags || []).filter(t => KEY[t]).length - shown.length;
    tags += shown.map(t => `<span class="c-tag kw-${t}">${KEY[t].n}</span>`).join('');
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
        ${u.reloading ? '<div class="reload-badge" title="装弹中：本回合无法攻击，总部线不拦截">装</div>' : ''}
        ${(() => {
          const st = UI.game && UI.game.interceptStatus(u);
          if (st === 'ready') return '<div class="intercept-badge ready" title="警戒就绪：可拦截">警戒</div>';
          if (st === 'fired') return '<div class="intercept-badge fired" title="本回合已拦截">已拦</div>';
          return '';
        })()}
        ${u.sluggish ? '<div class="sluggish-badge" title="迟滞：本回合无法移动">迟滞</div>' : ''}
        ${opts.covered ? '<div class="cover-shield-badge" title="受相邻友军【掩护】保护">🛡掩护</div>' : ''}
        ${(u.tags || []).indexOf('ambush') >= 0 ? '<div class="ambush-badge" title="伏击：敌方攻击时先手反击，击杀则攻击无效">伏</div>' : ''}
        <div class="c-name">${u.name || ''}</div>
        <div class="c-art">${unitArt(u)}</div>
        <div class="c-tags">${tags}</div>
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

    const zones = [
      { id: 'z-rifle', label: '填线步兵', cards: S.hand.filter(c => c.typeId === 'rifle' && !c.isResearch) },
      { id: 'z-army', label: '特色陆军', cards: S.hand.filter(c => !c.isResearch && c.typeId !== 'rifle' && c.cat !== 'air' && c.cat !== 'navy') },
      { id: 'z-air', label: '特色空军', cards: S.hand.filter(c => !c.isResearch && c.cat === 'air') },
      { id: 'z-navy', label: '特色海军', cards: S.hand.filter(c => !c.isResearch && c.cat === 'navy') },
      { id: 'z-rd', label: '研发单位', cards: S.hand.filter(c => c.isResearch) }
    ];

    wrap.innerHTML = zones.map(z => {
      const cardsHTML = z.cards.length
        ? z.cards.map(card => {
            const ok = canAct && g.canDeploy('player', card, null);
            const sel = UI.sel && UI.sel.kind === 'hand' && UI.sel.uid === card.uid;
            let extra = (ok ? '' : ' cant-play') + (sel ? ' selected' : '') +
              (UI.discardMode && card.typeId !== 'rifle' ? ' discardable' : '');
            return cardHTML(card, { hand: true, extra: extra, handUid: card.uid });
          }).join('')
        : '<span class="hz-empty">空</span>';
      return `<div class="h-zone ${z.id}">
        <div class="hz-head"><span>${z.label}</span><b>${z.cards.length}</b></div>
        <div class="hz-cards">${cardsHTML}</div>
      </div>`;
    }).join('');
    $('handEmpty').classList.toggle('hidden', true);
    layoutHand();
  }

  function updateHUD() {
    const g = UI.game;
    const P = g.S('player'), E = g.S('enemy');
    const cap = g.fCap('player');

    $('fValue').textContent = P.f;
    $('fCap').textContent = '/' + cap;
    const fGrowth = $('fGrowth');
    if (fGrowth) fGrowth.textContent = '上限 ' + (Engine.MAX_F + P.fCapBonus);
    const pips = Math.max(cap, P.f);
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
  }

  function renderInspector(overrideUnit, label) {
    const g = UI.game;
    const box = $('inspectorBody');
    const tagEl = $('inspTag');
    if (!box || !g) return;

    let u = overrideUnit || null;
    let isSelectedPlayerUnit = false;
    let tagText = label || '待命';

    if (!u && UI.sel) {
      if (UI.sel.kind === 'unit') {
        u = g.findUnit('player', UI.sel.uid);
        if (u) { isSelectedPlayerUnit = true; tagText = '已选中单位'; }
      } else if (UI.sel.kind === 'hand') {
        u = g.S('player').hand.find(c => c.uid === UI.sel.uid);
        if (u) tagText = '已选中手牌';
      }
    }

    if (tagEl) tagEl.textContent = tagText;
    if (!u) {
      box.innerHTML = '<div class="insp-empty">悬停或点击任意卡牌/单位<br>查看完整属性、词条与主动技能</div>';
      return;
    }

    const fac = D.FACTIONS[u.faction || (u.side ? g.S(u.side).faction : 'eagle')] || {};
    const cat = D.CATS[u.cat] || { name: '', color: '#cfa556' };
    const posStr = u.pos ? (ROW_CN[u.pos.row] + ' · COL ' + (COL_LETTERS[u.pos.idx] || (u.pos.idx + 1))) : '手牌';
    const abilities = isSelectedPlayerUnit ? g.abilitiesOf(u) : [];
    const fuelNow = u.side ? g.fuelCost(u.side, u) : (u.fuel || 0);
    const statusParts = [];
    if (u.isResearch) statusParts.push('阵营研发专属');
    if (u.heavyArmor > 0) statusParts.push('重甲 ' + u.heavyArmor + '（减免等量反坦/防空伤害）');
    if (u.sluggish) statusParts.push('迟滞（本回合无法移动）');
    if (u.atkZeroBy) statusParts.push('受【空优】压制（攻击力归零）');
    if (u.reloading) statusParts.push('装弹中（本回合无法攻击）');
    if (u.suppressed) statusParts.push('被压制（无法行动）');

    const kws = (u.tags || []).filter(t => KEY[t]).map(t =>
      `<div class="insp-kw-item"><b>${KEY[t].n}</b>${KEY[t].d}</div>`).join('');

    box.innerHTML = `
      <div class="insp-top" style="--cc:${cat.color}">
        <div class="insp-art">${unitArt(u)}</div>
        <div>
          <div class="insp-title">${u.name}</div>
          <div class="insp-sub">${fac.name || ''} · ${cat.name} · ${posStr}</div>
        </div>
      </div>
      <div class="insp-stats">
        <div class="insp-stat"><span>费用</span><b>${u.cost != null ? u.cost + 'F' : '-'}</b></div>
        <div class="insp-stat"><span>攻击</span><b>${u.atkZeroBy ? 0 : u.atk}</b></div>
        <div class="insp-stat"><span>防御</span><b>${u.def}/${u.maxDef}</b></div>
        <div class="insp-stat"><span>油费</span><b>${fuelNow}${fuelNow !== (u.fuel || 0) ? '（战术）' : ''}</b></div>
      </div>
      ${statusParts.length ? `<div class="insp-kw-item" style="border-left-color:#e85d54"><b>状态</b>${statusParts.join(' · ')}</div>` : ''}
      ${u.desc ? `<div class="insp-kw-item"><b>效果</b>${u.desc}</div>` : ''}
      <div class="insp-kws">${kws || (u.desc ? '' : '<div class="insp-kw-item">无特殊词条</div>')}</div>
      ${abilities.length ? `<div class="insp-actions">${abilities.map(ab => {
        const can = g.canUseAbility('player', u, ab.id);
        return `<button class="btn primary" data-act="ability" data-ab="${ab.id}" ${can ? '' : 'disabled'}>【${ab.name}】(${ab.cost}F)</button>`;
      }).join('')}</div>` : ''}`;

    box.querySelectorAll('[data-act="ability"]').forEach(btn => {
      btn.addEventListener('click', () => doAbility(u.uid, btn.dataset.ab));
    });
  }

  function updateLog() {
    const list = $('logList');
    const entries = UI.game.state.log.slice(-80);
    list.innerHTML = entries.map(l => `<div class="log-item t-${l.cls || 'sys'}">${l.text}</div>`).join('');
  }

  /* ============================================================
   *  渲染：总入口
   * ============================================================ */
  function render() {
    const cg = UI.game;
    if (cg && UI.activeCampaign && !UI.tutorialMode && !cg.state.over && cg.campaignTargets) {
      const cleared = cg.campaignTargets.every(uid => !cg.findUnit('enemy', uid));
      const held = UI.activeCampaign.id === 'britain' && cg.state.turnOf.player >= 8 && cg.S('player').hp > 0;
      if (cleared || held) {
        cg.state.over = true; cg.state.winner = 'player';
        cg.log('player', '【剧本目标达成】' + cg.campaignObjective, 'sys');
        setTimeout(showResult, 450);
      }
    }
    if (!UI.game) return;
    renderBoards();
    renderHand();
    renderTacticPanel();
    updateHUD();
    renderInspector();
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
    if (p && p.side === 'player' && (p.targets || UI.engineerSubOpt)) {
      banner.classList.remove('hidden');
      txt.textContent = UI.engineerSubOpt ? UI.engineerSubOpt.label : (p.label || '请直接点击战场上高亮的目标单位');
      const skippable = !UI.engineerSubOpt && ['at_inf', 'at_gun', 'supply', 'repair', 'suppress_inf', 'airsup', 'tankhunt', 'snipe'].includes(p.kind);
      skipBtn.classList.toggle('hidden', !skippable);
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
    } else if (sel && sel.kind === 'hand') {
      showHint('点击绿色高亮格子部署，或拖拽手牌放到高亮格子');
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
    actPlayer(() => g.attack('player', unitUid, target), { undoLabel: '攻击' });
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
    UI.pendingAttack = null;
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

  /** 手机端攻击前预判：先展示伤害/反击/风险，确认后才执行攻击 */
  function openAttackConfirm(a, target) {
    const g = UI.game;
    if (!a || !target) return;
    const pv = g.previewAttack('player', a, target);
    if (!pv) { showHint('无法预判该目标'); return; }
    UI.pendingAttack = { unitUid: a.uid, target: { kind: target.kind, uid: target.uid } };
    if (UI.tutorialMode) UI.tutStats.preview++;
    const targetName = target.kind === 'hq' ? '敌方总部' : (g.findUnit('enemy', target.uid) || {}).name || '目标';
    const targetStats = target.kind === 'hq'
      ? `耐久 ${Math.max(0, g.S('enemy').hp)}/${g.S('enemy').maxHp}`
      : (() => {
        const d = g.findUnit('enemy', target.uid);
        if (!d) return '';
        return `攻 ${d.atk} · 防 ${d.def}/${d.maxDef} · ${ROW_CN[d.pos.row]}`;
      })();
    const pills = previewPillsHTML(pv);
    openModal({
      title: '攻 击 预 判',
      body: `<div class="attack-confirm">
        <div class="ac-side ac-attacker"><span>我方</span><b>${a.name}</b><em>攻 ${g.attackPower(a, null)} · 油费 ${g.fuelCost('player', a)}</em></div>
        <div class="ac-arrow">➜</div>
        <div class="ac-side ac-target"><span>目标</span><b>${targetName}</b><em>${targetStats}</em></div>
      </div>
      <div class="cp-row attack-confirm-pills">${pills}</div>
      <div class="attack-confirm-note">以上为按当前结算顺序的预估；游击闪避与 50% 同归于尽仍存在随机结果。</div>`,
      foot: '<button class="btn" data-close="1">取消</button><button class="btn primary" data-confirm-attack="1">确认攻击</button>',
      wide: false,
      closable: true,
      onFootClick: (e, close) => {
        if (e.target.closest('[data-close]')) { close(); UI.pendingAttack = null; return; }
        if (e.target.closest('[data-confirm-attack]')) {
          const pa = UI.pendingAttack;
          close();
          UI.pendingAttack = null;
          if (!pa) return;
          if (pa.target.kind === 'hq') doAttack(pa.unitUid, { kind: 'hq' });
          else doAttack(pa.unitUid, { kind: 'unit', uid: pa.target.uid });
        }
      }
    });
    checkTutorialProgress();
  }

  function requestAttack(unitUid, target) {
    const g = UI.game;
    const a = g.findUnit('player', unitUid);
    if (!a) return;
    if (UI.touchMode) {
      openAttackConfirm(a, target);
      return;
    }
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
        else showCenterFx('手牌已满，自动弃牌（' + (e.names || []).join('、') + ' · 牌库 -' + e.count + '）', 'fx-bad');
      } else if (e.t === 'drawStrike') {
        showCenterFx((e.side === 'player' ? '【海军指令】获得「' : '【敌方海军指令】获得「') + e.card.name + '」', e.side === 'player' ? 'fx-good' : 'fx-ai');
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

  function renderPendingModal() {
    const g = UI.game;
    const p = g.pending();
    if (!p) return;
    let title = '请选择';
    let body = `<div class="pending-desc">${p.label || ''}</div>`;
    let foot = '';

    if (p.kind === 'engineer') {
      title = '工程兵 · 部署效果';
      const S = g.S('player');
      const repairable = g.unitsOf('player').filter(u => u.cat === 'armor' || (u.cat === 'mobinf' && u.mech));
      const rifles = g.unitsOf('player').filter(u => u.typeId === 'rifle');
      body += `<div class="option-grid">${(p.options || []).map(o => {
        let dis = false;
        if (o.need === 'repairable' && !repairable.length) dis = true;
        if (o.need === 'rifle' && !rifles.length) dis = true;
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
      title = p.kind === 'aoe' ? '榴弹炮 · 选择炮击战线' : '饱和炮击 · 选择覆盖战线';
      const f = g.unitsOnBoardArea('enemy', 'front').filter(u => u.side === 'enemy');
      const r = g.unitsOnBoardArea('enemy', 'reserve').filter(u => u.side === 'enemy');
      body += `<div class="option-grid">
        <button class="option-btn" data-opt="front"><b>敌方前线（${f.length}个单位）</b><span>${f.map(u => u.name).join('、') || '空'}</span></button>
        <button class="option-btn" data-opt="reserve"><b>敌方预备线（${r.length}个单位）</b><span>${r.map(u => u.name).join('、') || '空'}</span></button>
      </div>`;
    } else if (p.kind === 'snipe') {
      title = p.navyCard && p.navyCard.effect === 'annihilate' ? '歼灭指令 · 选择目标' : '精确打击 · 选择目标';
      const units = (p.targets || []).map(id => g.findUnit('enemy', id)).filter(Boolean);
      body += unitPickHTML(units, 'enemy');
      foot = '<button class="btn ghost" data-skip="1">跳过</button>';
    } else if (p.targets) {
      title = p.kind === 'tankhunt' ? '坦猎 · 选择装甲目标'
        : p.kind === 'supply' ? '补给 · 选择友方陆军'
          : p.kind === 'repair' ? '维修 · 选择目标'
            : p.kind === 'at_inf' ? '反装甲步兵 · 选择目标'
              : p.kind === 'at_gun' ? '反坦克炮 · 选择目标'
                : p.kind === 'suppress_inf' ? '反人员 · 选择压制的敌方步兵' : '选择目标';
      const side = p.kind === 'tankhunt' || p.kind === 'at_inf' || p.kind === 'at_gun' || p.kind === 'suppress_inf' ? 'enemy' : 'player';
      const units = (p.targets || []).map(id => g.findUnit(side, id)).filter(Boolean);
      body += unitPickHTML(units, side);
      if (p.kind === 'at_inf' || p.kind === 'at_gun' || p.kind === 'supply' || p.kind === 'repair' || p.kind === 'suppress_inf') {
        foot = '<button class="btn ghost" data-skip="1">跳过</button>';
      }
    }

    openModal({
      title, body, foot,
      wide: false,
      closable: false,
      onBodyClick: (e, close) => {
        const opt = e.target.closest('[data-opt]');
        if (opt && !opt.disabled) {
          const id = opt.dataset.opt;
          const optDef = (p.options || []).find(o => o.id === id);
          if (p.kind === 'engineer' && optDef && optDef.need) {
            const list = optDef.need === 'repairable'
              ? g.unitsOf('player').filter(u => u.cat === 'armor' || (u.cat === 'mobinf' && u.mech))
              : g.unitsOf('player').filter(u => u.typeId === 'rifle');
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
        <div class="rd-header-stat">${fac.name}（${fac.country}）专属科技树 · 每消灭 1 个敌方单位获得 1P，研发后立刻加入手牌</div>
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
    if (!UI.tutorialMode) STATS.record(P.faction, won, Math.ceil(g.state.turn / 2), P.researched, draw);
    const body = `
      <div class="result-emblem">${draw ? '⚖' : won ? '★' : '✖'}</div>
      <div class="result-title ${won ? 'win' : 'lose'}">${draw ? '平 局' : won ? '胜 利' : '失 败'}</div>
      <div class="result-sub">${draw ? '双方总部同时被摧毁' : won ? '敌方总部已被摧毁' : '你的总部已被摧毁'}${g.state.timeout ? '（战争结束判定）' : ''}</div>
      <div class="result-stats">
        <div><b>${Math.round(g.state.turn / 2)}</b><span>回合数</span></div>
        <div><b>${Math.max(0, P.hp)}</b><span>我方总部</span></div>
        <div><b>${Math.max(0, E.hp)}</b><span>敌方总部</span></div>
      </div>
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
    const sb = $('sidebar');
    if (sb) sb.classList.remove('mobile-open');
    const sbBtn = $('btnSidebar');
    if (sbBtn) sbBtn.textContent = '档案';
    $('game').classList.add('hidden');
    $('menu').classList.remove('hidden');
    const startBtn = $('btnStart');
    startBtn.disabled = !UI.faction;
    startBtn.textContent = UI.faction ? '以 ' + D.FACTIONS[UI.faction].name + ' 部署开战' : '选择阵营后部署开战';
  }

  /* ============================================================
   *  交互式 8 课实战教程关卡（含预判 / 撤销 / 战术卡 / 弃牌）
   * ============================================================ */
  const TUTORIAL_LESSONS = [
    {
      title: '战场格局、五分区手牌与换位',
      body: `<b>战场</b> = 前线 + 预备线（COL A–F 六列）；<b>战场外</b> = 总部线（8格）+ 海军线（4格）。<br>
        我方单位统一为<b>醒目蓝</b>，敌方为<b>醒目红</b>；左上角为行动油费、左下角 <b>ATK</b>、右下角 <b>DEF</b>、右上角阵营徽章。<br>
        每个己方回合开始自动获得 <b>2 张 0F 钢盔填线步兵</b>（不占手牌上限）并从 80 张特色牌库抽 2 张牌；每 2 个己方回合额外获得 1 张海军歼灭指令。
        <div class="tut-try">实战演练：点击左下「填线步兵」部署 2 名德国掷弹兵到预备线相邻格；点选其中一名，点击相邻友军上的 <b>⇄</b> 或同列前后友军上的 <b>⇅</b> 体验【换位】（换位后仅可攻击）！</div>`,
      setup(g) {
        g.S('player').f = 8;
        g.S('player').hand = [D.buildCard('eagle', 'rifle'), D.buildCard('eagle', 'rifle')].map(c => (c.uid = g.newUid(), c));
      }
    },
    {
      title: '随机先后手、攻击预判与撤销',
      body: `每局开始<b>随机决定先后手</b>；后手方在首个己方回合获得 <b>+2F</b> 并额外抽 <b>1 张特色牌</b>。<br>
        手机端点按可攻击的敌方单位时，会先弹出<b>攻击预判</b>，显示预计伤害、反击、伏击、重甲减伤与阵亡风险；确认后才会攻击。<br>
        每次玩家行动都会记录最近一步；点击顶栏<b>撤销</b>或按 <b>Ctrl+Z</b> 可回退刚才的移动/换位/部署/攻击。
        <div class="tut-try">实战演练：点选前线「掷弹兵」，再点按正前方敌军查看攻击预判后取消；随后把预备线的「III号坦克」移动到任意高亮格，点击顶栏「撤销」把它移回原位。</div>`,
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
      title: '隐蔽狙击、反人员压制与掩护',
      body: `<b>隐蔽</b>：无法被压制；在己方预备线可直接狙击正前方战场（前线/预备线）同列步兵且<b>不受反击</b>。<br>
        <b>伏击</b>：敌方单位攻击时先对其造成等同于自身攻击力的伤害；若击杀，则该次攻击无效。狙击小组必定拥有，突击步兵与精锐步兵约半数卡牌拥有。<br>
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
         <b>奋战</b>：轻型与中型坦克固有——若攻击<b>击杀</b>敌方单位，可<b>再次移动并攻击</b>（每回合限一次）；防空坦克、坦克歼击车与重型坦克不拥有。
        <div class="tut-try">实战演练：点选前线「铁拳反坦克兵」（2攻反坦）攻击敌方「丘吉尔坦克」（重甲2）——伤害被重甲2完全格挡为 0，同时触发【迟滞】！</div>`,
      setup(g) {
        g.S('player').f = 10;
        const at = g.makeUnit('player', D.buildCard('eagle', 'atinf')); at.ready = true; g.placeUnit(at, 'player', 'front', 1);
        const ht = g.makeUnit('enemy', D.buildCard('lion', 'htank')); g.placeUnit(ht, 'enemy', 'front', 1);
      }
    },
    {
      title: '总部线部署、防空/反坦拦截与三类炮兵',
      body: `带<b>防空 / 反坦 / 群伤 / 固定</b>的单位只能先部署在<b>总部线</b>（步兵/装甲可再移入战场，火炮固定在总部线）。<br>
        <b>防空炮</b>仅可主动攻击战场步兵/机动步兵；<b>反坦克炮</b>仅可主动攻击战场装甲/机械化步兵；<b>重型高射反坦克炮</b>仅可主动攻击<b>重甲单位</b>！<br>
        敌方空军行动时先受防空伤害，装甲行动时先受敌总部线反坦伤害，击杀则行动无效。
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
      title: '空军（扫射/空优/多模板反坦机）与炮击海军',
      body: `<b>扫射</b>：压制敌方前线全部步兵与机动步兵；<b>空优</b>（近距支援机）：使任意敌方单位攻击力归零直到友方回合结束。<br>
        <b>反坦克功能机</b>现有轻/中/重三档模板并带重甲1~2。<br>
        <b>炮击型海军</b>（4F）：每个敌方回合开始对敌方全体造成 1 点伤害，只能由敌方炮击海军或空军消灭；<b>制空海军</b>被空军攻击时直接击落该空军！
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
      body: `每消灭 1 个敌方单位获得 <b>1P 研发点</b>（玩家与 AI 均有效）。<br>
        消耗 <b>4P / 8P / 12P</b> 即可在牌局内立刻研发本国专属王牌单位加入「研发单位」手牌区！<br>
        例如德国可研发 4P 精锐装甲掷弹兵、8P 豹式坦克G型（重甲2）、12P 虎王重型坦克（重甲3）。
        <div class="tut-try">毕业演练：已为你发放 <b>4P</b>，点击左下角发光的「科技研发 [R]」按钮，研发「精锐装甲掷弹兵」加入手牌并部署上场！</div>`,
      setup(g) {
        g.S('player').f = 12;
        g.S('player').p = 4;
        g.S('player').hand = [];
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
      () => s.undo >= 1 && (!UI.touchMode || s.preview >= 1),
      () => s.tactic >= 1 && s.discard >= 1,
      () => s.snipe >= 1 && s.suppress >= 1,
      () => s.sluggish >= 1,
      () => ['aagun', 'atgun', 'flak'].every(k => s.selTypes[k]),
      () => s.airsup >= 1,
      () => s.research >= 1 && !!s.deployResearch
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
    UI.faction = 'eagle';
    $('menu').classList.add('hidden');
    $('game').classList.remove('hidden');
    $('game').setAttribute('data-player-faction', 'eagle');
    $('tutorialBar').classList.remove('hidden');
    BGM.startBattle('eagle');
    loadTutorialLesson(0);
  }

  function loadTutorialLesson(idx) {
    UI.tutStats = { deployRifle: 0, swap: 0, selTypes: {}, research: 0, airsup: 0, sluggish: 0, snipe: 0, suppress: 0, preview: 0, undo: 0, tactic: 0, discard: 0 };
    UI.tutCleared = false;
    UI.tutorialIdx = Math.max(0, Math.min(TUTORIAL_LESSONS.length - 1, idx));
    const lesson = TUTORIAL_LESSONS[UI.tutorialIdx];
    const enemyFac = UI.tutorialIdx === 4 || UI.tutorialIdx === 5 ? 'lion' : 'bear';
    UI.game = new Engine.Game({
      playerFaction: 'eagle',
      enemyFaction: enemyFac,
      seed: 100 + UI.tutorialIdx,
      playerName: '指挥官',
      enemyName: D.FACTIONS[enemyFac].name,
      firstSide: 'player'
    });
    UI.sel = null;
    UI.aiBusy = false;
    UI.engineerSubOpt = null;
    UI.discardMode = false;
    UI.pendingAttack = null;
    lastActiveId = 'player';
    UI.game.S('player').hand = [];
    UI.game.S('enemy').hand = [];
    lesson.setup(UI.game);
    try { UI.game.setTactic('player', 'eagle_blitz'); } catch (e) { }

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
    modal.classList.toggle('wide', !!opts.wide);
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
    ['basic', '基础流程'], ['tactics', '战术卡'], ['research', '科技研发'], ['board', '战线机制'], ['factions', '阵营体系'],
    ['army', '陆军兵种'], ['air', '空军与海军'], ['kw', '词条'], ['traps', '陷阱']
  ];

  function openRules(tab) {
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
        <h3>行动、换位与装弹</h3>
        <p>每个单位每回合可移动一次、攻击一次，攻击后不能再移动。新部署的单位当回合无法行动，除非拥有<span class="kw">机动</span>。<br>
        <b>换位</b>：同排左右相邻或同列前线/预备线相邻的两个友方非固定单位可互换位置，支付发起者油费并算作移动行动（换位后仅可攻击）。<br>
        <b>装弹</b>：装甲与炮兵攻击一次后进入装弹状态，下一个己方回合无法攻击（仍可移动）。<br>
        <b>撤销</b>：每次玩家行动都会记录最近一步；点击顶栏「撤销」或按 <code>Ctrl+Z</code> 可回退本回合最近一次部署/移动/换位/攻击/研发/战术/弃牌。结束回合后清空撤销记录。</p>
        <h3>战斗、重甲、迟滞与 50% 同归于尽</h3>
        <p>攻击造成等同于攻击力的伤害，防御力降到 0 即被消灭；<b>反击</b>：被攻击单位存活时反击；若被击杀但反击足以消灭攻击方，有 <b>50% 几率同归于尽</b>。炮兵无法反击。<br>
        <b>重甲（1/2/3）</b>：减免等同于重甲数值的<span class="kw">反坦</span>/<span class="kw">防空</span>伤害。当拥有重甲的装甲单位被反坦单位主动攻击且未受伤害（0伤）时，触发<span class="kw">迟滞</span>（下回合无法移动）。<br>
        <b>伏击</b>：敌方单位攻击时，先对其造成等同于自身攻击力的伤害；若击杀，则该次攻击无效。狙击小组必定拥有，突击步兵与精锐步兵约半数卡牌拥有。<br>
        <b>奋战</b>：轻型与中型坦克固有词条——若攻击击杀敌方单位，可再次移动并攻击（每回合限一次）。防空坦克、坦克歼击车与重型坦克不拥有。</p>
        <h3>五分区手牌与抽牌规则</h3>
        <p>特色牌库 <b>${D.DECK_SIZE} 张</b>（不含 0F 填线步兵）。手牌区分为<b>填线步兵 / 特色陆军 / 特色空军 / 特色海军 / 研发单位</b>五区。开局获得 <b>2 张 0F 填线步兵 + 2 张特色牌</b>；每个己方回合开始自动获得 <b>2 张 0F 填线步兵</b>（不占手牌上限）并从牌库<b>抽 2 张特色牌</b>。<br>
        <b>海军歼灭指令</b>：每 2 个己方回合（第 2、4、6…个己方回合）额外配发 <b>1 张</b>。<br>
        特色+研发手牌上限 <b>${Engine.HAND_MAX} 张</b>，手牌已满时抽牌自动弃置并扣减牌库；周期配发的海军歼灭指令则直接失效（不进入牌库）。<br>
        <b>手动弃牌</b>：仅在手牌已满时可用。点击顶栏「弃牌 +2F」进入弃牌模式，再点击一张特色/研发手牌弃置，立即获得 <b>2F</b>；填线步兵不能手动弃置。</p>
        <h3>攻击预判与战术卡</h3>
        <p><b>攻击预判</b>：手机端点按可攻击目标时先弹出预判面板，列出预计伤害、重甲减伤、反击、伏击、拦截与阵亡风险；点击「确认攻击」后执行。<br>
        <b>战术卡</b>：开局从本阵营 3 张战术卡中选择 1 张，不占手牌、无需费用，每局可发动 1 次，效果持续当前回合；点击战场左侧战术卡确认发动。</p>
        <h3>科技研发（P）</h3>
        <p>牌局内每消灭 1 个敌方单位获得 <b>1P</b> 研发点（玩家与 AI 均有效）。消耗 4P / 8P / 12P 可立即研发本国专属王牌加入「研发单位」手牌区（快捷键 <code>R</code>）。</p>
        <h3>操作与交互提示</h3>
        <p>所有选择场上单位的效果均取消弹窗，直接点击战场上金色高亮的目标即可。快捷键：<code>R</code> 打开研发，<code>空格</code> 结束回合，<code>Ctrl+Z</code> 撤销，<code>Esc</code> / 右键取消选择或退出弃牌模式。</p>`;
    }
    if (tab === 'tactics') {
      return `
        <h3>战术卡规则</h3>
        <p>开局时从本阵营 <b>3 张战术卡</b> 中选择 1 张。战术卡<b>不进入手牌</b>、不消耗 F 经费，显示在战场左侧；每局仅可发动 <b>1 次</b>，点击后需再次确认。</p>
        <p>发动后效果持续 <b>当前回合</b>，主要形式为降低或免除符合条件的友方单位油费，部分战术额外提供攻击力或【奋战】。战术卡不进入 80 张特色牌库。</p>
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
    if (tab === 'research') {
      return `
        <h3>牌局内科技研发体系</h3>
        <p>每消灭 1 个敌方单位获得 <b>1P</b> 研发点（对玩家与 AI 均有效）。在己方回合内点击左下角「科技研发 [R]」仪表（或按 <code>R</code>），消耗对应 P 点即可立刻将专属单位加入手牌。</p>
        <table>
          <tr><th>阵营</th><th>4P 研发</th><th>8P 研发</th><th>12P 研发</th></tr>
          ${D.FACTION_ORDER.map(fid => {
            const f = D.FACTIONS[fid];
            const projs = D.getResearchProjects(fid);
            const fmt = c => {
              const st = c.cat === 'navy' ? `${c.cost}F 海军支援` : `${c.cost}F ${c.atk}-${c.def}-${c.fuel}`;
              const tgs = (c.tags || []).filter(t => KEY[t]).map(t => KEY[t].n).join('、');
              return `<b>${c.name}</b><br><span style="font-size:10px">${st}${tgs ? ' · ' + tgs : ''}${c.desc ? '<br>' + c.desc : ''}</span>`;
            };
            return `<tr><td><b style="color:${f.accent}">${f.name}</b></td>${projs.map(c => `<td>${fmt(c)}</td>`).join('')}</tr>`;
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
        <p><b>防空炮</b>：仅可主动攻击战场上的步兵/机动步兵（同时被动防空拦截）；<br>
        <b>反坦克炮</b>：仅可主动攻击战场上的装甲/机械化步兵（同时总部线被动反坦拦截）；<br>
        <b>重型高射反坦克炮</b>：仅可主动攻击拥有<span class="kw">重甲</span>的单位（同时被动防空+反坦拦截）。</p>
        <h3>掩护与烟幕</h3>
        <p><span class="kw">掩护</span>保护左右相邻的非掩护友军；互相掩护的单位都可以被攻击。<br>
        <span class="kw">烟幕</span>单位防御力低于一半时无法被敌方陆军攻击且无法移动，若具有掩护则掩护失效。</p>`;
    }
    if (tab === 'factions') {
      return `
        <h3>六大阵营</h3>
        <table>
          <tr><th>阵营</th><th>特征</th><th>阵营特性</th></tr>
          ${D.FACTION_ORDER.map(id => {
            const f = D.FACTIONS[id];
            return `<tr><td><b style="color:${f.accent}">${f.name}</b><br><span style="font-size:10px">${f.country}</span></td>
              <td>${f.desc}</td><td><b>${f.passive.name}</b><br>${f.passive.desc}</td></tr>`;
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
      }).join('') + `<p class="note">装甲与炮兵攻击后需要装弹，下一个己方回合无法攻击。轻型与中型坦克（含装甲侦察车、喷火坦克与研发中型坦克）拥有【奋战】词条：攻击击杀敌方单位后可再次移动并攻击。狙击小组必定拥有【伏击】；突击步兵与精锐步兵约半数卡牌拥有【伏击】。同一兵种在不同阵营拥有不同名称与数值修正，详见各阵营。</p>`;
    }
    if (tab === 'air') {
      return `
        <h3>空军（总部线）</h3>
        <table><tr><th>类型</th><th>模板</th><th>词条</th><th>说明</th></tr>
          <tr><td><b>战斗机</b></td><td>截击/常规/王牌(机动)</td><td><span class="kw">防空</span> <span class="kw">扫射</span></td><td>扫射：压制敌方前线所有步兵与机动步兵；敌方预备线有我方单位时可半伤空袭总部。</td></tr>
          <tr><td><b>反坦克功能机</b></td><td>轻(4F)/中(6F)/重(9F)</td><td><span class="kw">坦猎</span> <span class="kw">反坦</span> <span class="kw">重甲1~2</span></td><td>多种梯度模板，自带重甲减免防空伤害，中重型拥有坦猎。</td></tr>
          <tr><td><b>近距支援机</b></td><td>4F 2-3-2</td><td><span class="kw">补给</span> <span class="kw">空优</span> <span class="kw">重甲1</span></td><td>补给修复友方陆军并重置行动；空优使任意敌方单位攻击力归零直到友方回合结束。</td></tr>
        </table>
        <h3>海军（海军线）</h3>
        <table><tr><th>类型</th><th>费用</th><th>效果</th></tr>
          <tr><td><b>战场支援型</b></td><td>2—10F</td><td>一次性支援效果，发动后弃置并结束回合（歼灭指令、百团总攻除外）。</td></tr>
          <tr><td><b>防空制空型</b></td><td>4F</td><td>持续在场，封锁敌方空军对地行动；若被敌方空军攻击，直接消灭该空军。</td></tr>
          <tr><td><b>炮击型海军</b></td><td>4F</td><td>持续在场，每个敌方回合开始对敌方全体单位造成 1 点伤害；只能由敌方炮击型海军或空军消灭。</td></tr>
        </table>`;
    }
    if (tab === 'kw') {
      return `<h3>词条一览</h3><table>
        <tr><th style="width:90px">词条</th><th>效果</th></tr>
        ${Object.keys(KEY).map(k => `<tr><td><span class="kw">${KEY[k].n}</span></td><td>${KEY[k].d}</td></tr>`).join('')}
      </table>`;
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
      sniper: '狙击小组', hmg: '重机枪班', commando: '突击步兵',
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
    detectTouchMode();
    layoutHand();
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
    $('btnResearch').addEventListener('click', openResearchModal);
    const skipBtn = $('btnTargetSkip');
    if (skipBtn) skipBtn.addEventListener('click', () => { UI.engineerSubOpt = null; doChoose('skip'); });
    $('btnRules').addEventListener('click', () => openRules());
    const sidebarBtn = $('btnSidebar');
    if (sidebarBtn) sidebarBtn.addEventListener('click', () => {
      const sb = $('sidebar');
      const open = sb.classList.toggle('mobile-open');
      sidebarBtn.textContent = open ? '收起' : '档案';
    });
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
        openModal({ title: '★ 指挥官训练通关', body: '<div class="result-emblem">🎖</div><div class="pending-desc">八课演练全部完成，获得战术指挥官通关徽章！</div>', foot: '<button class="btn primary" data-close="1">领取徽章</button>', closable: true, onFootClick: (e, close) => close() });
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
      if (e.target.closest('input, select, textarea, button') || !$('modalRoot').classList.contains('hidden')) return;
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
      if (e.target.closest('#game')) {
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
    detectTouchMode();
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
