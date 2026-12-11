// The damage meter page (patch-dmg.js) with the game's own random numbers following Math.random, so a bench that
// seeds Math.random replays the same level, rows and effects for every card it compares (solobench.js). With
// window.__noBreach set, bricks that reach the bottom just go away: every run lasts the same number of turns. With
// window.__noChestPick set, a treasure chest still counts its level (boss gates) but gives no card pick, so no run
// gains cards the others do not have.
module.exports = require('./patch-dmg.js').concat([
  ['00-config.js', 'const rnd = Math.random;', 'const rnd = () => Math.random();'],
  ['70-flow.js', '  if (hurt) {\n    S.hp = 0;', '  if (hurt) S.__breach = (S.__breach || 0) + hurt; // how many bricks got through (the bench reports it)\n  if (hurt && !window.__noBreach) {\n    S.hp = 0;'],
  ['50-combat.js', "if (br.type === 'chest') { S.level++; S.pendingLevels++;", "if (br.type === 'chest') { S.level++; if (!window.__noChestPick) S.pendingLevels++;"],
]);
