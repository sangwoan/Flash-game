// Damage attribution meter (benches only): every dealDamage call carries who caused it (__attr = { base:
// [[src, amount]], mul: [[src, multiplier]] }). Ball hits: the ball's base goes to whatever made the ball
// (split kid, twin, encore volley, a pad bounce, else 'ball'), and the extra from skill multipliers (iron,
// rush, headshot, crit, frost) is shared by log weight. Units: damage / S.dmg (x공격력), raw and effective
// (capped at the brick's remaining HP). window.__dm.on turns it on.
const A = s => { const [src, amt] = s.split(/,(.+)/); return `__attr = __src1(${src}, ${amt}); `; };
module.exports = [
  ['50-combat.js', "function dealDamage(br, d, crit) {\n  if (br.dead", "function dealDamage(br, d, crit) {\n  const __a = __attr; __attr = null;\n  if (br.dead"],
  ['50-combat.js', '  if (br.frostUntil >= S.turn) d *= 1 + BAL.frostK * S.lv.frost * S.mf.frost;', '  const __din = d; let __fm = 1; if (br.frostUntil >= S.turn) { __fm = 1 + BAL.frostK * S.lv.frost * S.mf.frost; d *= __fm; }'],
  ['50-combat.js', '  if (S.meter) { S.meter.raw += d; S.meter.eff += Math.min(d, br.hp); } // balance benches only', '  if (S.meter) { S.meter.raw += d; S.meter.eff += Math.min(d, br.hp); } // balance benches only\n  if (window.__dm && window.__dm.on) __dmLog(br, __a, __din, __fm, d);'],
  ['50-combat.js', '  let d = S.dmg, crit = false;\n', '  let d = S.dmg, crit = false; const __m = [];\n'],
  ['50-combat.js', '  if (b.iron) d *= ironMul(S.lv.iron) * S.mf.iron;', "  if (b.iron) { d *= ironMul(S.lv.iron) * S.mf.iron; __m.push(['iron', ironMul(S.lv.iron) * S.mf.iron]); }"],
  ['50-combat.js', '    d *= 1 + b.rush * BAL.rushK * S.lv.rush * S.mf.rush;', "    { const __r = 1 + b.rush * BAL.rushK * S.lv.rush * S.mf.rush; d *= __r; if (__r > 1) __m.push(['rush', __r]); }"],
  ['50-combat.js', '  if (head) { const m = topMul(); d *= m; headFx(br, b, m); }', "  if (head) { const m = topMul(); d *= m; if (m > 1) __m.push(['headshot', m]); headFx(br, b, m); }"],
  ['50-combat.js', '  if (S.crit && rnd() < S.crit) { d *= 4; crit = true; critFx(b.x, b.y); }', "  if (S.crit && rnd() < S.crit) { d *= 4; crit = true; __m.push([S.lv.crit ? 'crit' : 'snipeSpec', 4]); critFx(b.x, b.y); }"],
  ['50-combat.js', '  dealDamage(br, d, crit);\n  if (head && br.dead', '  __attr = __ballAttr(b, d, __m); dealDamage(br, d, crit);\n  if (head && br.dead'],
  ['50-combat.js', 'dealDamage(o, d * IRON_SPLASH, false); }', A("'iron', d * IRON_SPLASH") + 'dealDamage(o, d * IRON_SPLASH, false); }'],
  ['50-combat.js', 'o.kdx = 0; o.kdy = 1; dealDamage(o, left, false); n++;', 'o.kdx = 0; o.kdy = 1; ' + A("'headshot', left") + 'dealDamage(o, left, false); n++;'],
  ['50-combat.js', "    dealDamage(b, (S.dmg * BAL.zapK + hpOf(b) * BAL.zapHp) * S.mf.chain, false);", "    { const __z = (S.dmg * BAL.zapK + hpOf(b) * BAL.zapHp) * S.mf.chain; " + A("'chain', __z") + 'dealDamage(b, __z, false); }'],
  ['50-combat.js', "        dealDamage(br, (b.dmg + (b.hp ? b.hp * hpOf(br) : 0)) * S.blastMul, false);", "        { const __bd = (b.dmg + (b.hp ? b.hp * hpOf(br) : 0)) * S.blastMul; " + A('b.kind, __bd') + 'dealDamage(br, __bd, false); }'],
  ['50-combat.js', '    sfx.sizzle(q.i);\n    dealDamage(br, d, false);', '    sfx.sizzle(q.i);\n    ' + A("'acid', d") + 'dealDamage(br, d, false);'],
  ['50-combat.js', 'br.r === item.r) dealDamage(br, S.dmg, false);', 'br.r === item.r) { ' + A("'laser', S.dmg") + 'dealDamage(br, S.dmg, false); }'],
  ['50-combat.js', 'item.c < br.c + br.span) dealDamage(br, S.dmg, false);', 'item.c < br.c + br.span) { ' + A("'laser', S.dmg") + 'dealDamage(br, S.dmg, false); }'],
  ['70-flow.js', 'CW * 1.6) dealDamage(o, S.dmg * 3, false);', 'CW * 1.6) { ' + A("'shield', S.dmg * 3") + 'dealDamage(o, S.dmg * 3, false); }'],
  ['20-data.js', 'apply() { S.balls += multiN(); } },', 'apply() { const __n = multiN(); S.balls += __n; S.__mb = (S.__mb || 0) + __n; } },'],
  ['70-flow.js', 'function fire() {\n', 'function fire() {\n  if (window.__dm && window.__dm.on) __dmTurn();\n'],
  ['+99z-dmgmeter.js', '', `
var __attr = null;
function __src1(src, amt) { return __CARD[src] ? { own: [src], src, base: amt, mul: [] } : { own: [], src, base: amt, mul: [] }; }
const __CARD = { crit: 'crit', headshot: 'headshot', rush: 'rush', iron: 'iron', frost: 'frost', split: 'split', twin: 'twin', encore: 'encore', bounce: 'bounce', chain: 'chain', fire: 'fire', meteor: 'meteor', void: 'void', acid: 'acid' };
function __ballAttr(b, d, m) {
  let k = 1; for (const x of m) k *= x[1];
  const own = []; if (b.splitKid) own.push('split'); if (b.twin) own.push('twin'); if (S.encoreVolley) own.push('encore'); if (b.fb > 0) own.push('bounce');
  return { own, src: 'ball', base: d / k, mul: m };
}
function __dmKey(s) { const c = __CARD[s]; return c ? s + '@' + S.lv[c] : s; }
function __dmAdd(o, k, v) { o[k] = (o[k] || 0) + v; }
const __FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
function __dmLog(br, a, din, fm, d) {
  const D = window.__dm, u = 1 / S.dmg, effR = d > 0 ? Math.max(0, Math.min(d, br.hp)) / d : 0;
  if (!a) a = { own: [], src: 'other', base: din, mul: [] };
  const mul = fm > 1 ? a.mul.concat([['frost', fm]]) : a.mul;
  let km = 1; for (const x of mul) km *= x[1];
  const base = d / km, own = a.own, no = own.length, n = no + mul.length, full = (1 << n) - 1, ownMask = (1 << no) - 1;
  const v = mask => { if ((mask & ownMask) !== ownMask) return 0; let r = base; for (let j = 0; j < mul.length; j++) if (mask & (1 << (no + j))) r *= mul[j][1]; return r; };
  const put = (s, val) => { const k = __dmKey(s); __dmAdd(D.raw, k, val * u); __dmAdd(D.eff, k, val * effR * u); };
  if (!no) put(a.src, base); // nothing skill-made about the hit itself: the plain part is the source's
  if (n) {
    const bits = m => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
    for (let i = 0; i < n; i++) {
      let phi = 0; const bi = 1 << i;
      for (let m = 0; m <= full; m++) { if (m & bi) continue; const s = bits(m); phi += __FACT[s] * __FACT[n - s - 1] / __FACT[n] * (v(m | bi) - v(m)); }
      put(i < no ? own[i] : mul[i - no][0], phi);
    }
  }
  D.totRaw += d * u; D.totEff += d * effR * u;
  for (const k in __CARD) if (S.lv[k]) { const key = k + '@' + S.lv[k]; __dmAdd(D.ownRaw, key, d * u); __dmAdd(D.ownEff, key, d * effR * u); }
  if (br.type === 'boss') { D.bossRaw += d * u; D.bossEff += d * effR * u; }
}
function __dmTurn() {
  const D = window.__dm; D.turns++;
  for (const k in S.lv) if (S.lv[k]) __dmAdd(D.turnsAt, k + '@' + S.lv[k], 1);
  D.ballsSum += S.balls; D.dmgSum += S.dmg / S.unit;
  D.powFrac += S.lv.power * S.unit * POWER_STEP() * S.mf.power / S.dmg; D.multiFrac += (S.__mb || 0) / S.balls;
}
window.__dmReset = () => { window.__dm = { on: true, raw: {}, eff: {}, ownRaw: {}, ownEff: {}, turnsAt: {}, totRaw: 0, totEff: 0, bossRaw: 0, bossEff: 0, turns: 0, ballsSum: 0, dmgSum: 0, powFrac: 0, multiFrac: 0 }; };
`],
];
