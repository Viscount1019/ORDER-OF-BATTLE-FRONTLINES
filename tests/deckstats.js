/* 牌库强度分析 */
require('../js/data.js');
const D = globalThis.CardData;
D.FACTION_ORDER.forEach(fid => {
  const deck = D.buildDeck(fid);
  let cost = 0, atk = 0, def = 0, air = 0, armor = 0, inf = 0, art = 0, navy = 0, n = deck.length;
  let at = 0, key = 0;
  deck.forEach(c => {
    cost += c.cost; atk += c.atk; def += c.def;
    if (c.cat === 'air') air++;
    if (c.cat === 'armor') armor++;
    if (c.cat === 'infantry') inf++;
    if (c.cat === 'artillery') art++;
    if (c.cat === 'navy') navy++;
    if (c.tags.includes('at')) at++;
    if (c.tags.includes('aoe') || c.tags.includes('tankhunt') || c.tags.includes('strafe')) key++;
  });
  console.log(
    D.FACTIONS[fid].name.padEnd(4), '牌数', n,
    ' 均费', (cost / n).toFixed(2),
    ' 均攻', (atk / n).toFixed(2),
    ' 均防', (def / n).toFixed(2),
    ' 空', air, ' 装', armor, ' 步', inf, ' 炮', art, ' 海', navy, ' 反坦', at, ' 关键', key
  );
});
