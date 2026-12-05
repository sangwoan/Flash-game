// Bench-only trial of BAL.pierceMax: a ball passes through at most this many bricks a volley (unset/0 = no limit, as now).
// Usage: PMAX_BASE=patch-dmg.js node custombuild.js out/dmg-pmax.html patch-pmax.js
const base = require('./' + (process.env.PMAX_BASE || 'patch-dmg.js'));
module.exports = [...base, ['60-physics.js',
  "    if (S.pierce && !b.iron && br.type !== 'wall' && !br.vault && rnd() < S.pierce) {",
  "    if (S.pierce && !b.iron && br.type !== 'wall' && !br.vault && !(BAL.pierceMax && b.pz >= BAL.pierceMax) && rnd() < S.pierce) {\n      b.pz = (b.pz || 0) + 1;"]];
