// Solo bench (v3.34): every skill card on its own, under the same settings, early, mid and late in the game.
// A point is a saved progress point and the levels played from it (first tries). Each run plays the first T turns
// with the aiming bot and no level-ups, holding one card at level L. Every card gets the same runs: the same seeds
// (patch-solo.js makes the game's random numbers follow them, so the rows, aims and effects are the same until the
// card changes something), the same card level, the same card multiplier (mastery and enhancement set to the point's
// average over the cards, for every card) and no specialisation. Output: effective damage per turn (capped at what
// the bricks had left, in units of the run's attack) and the change against no card on the same runs. Bricks that
// reach the bottom do not end the run (BREACH=1 puts the game over back), so a card is not judged by how long it lasts.
// Treasure chests give no card pick either (CHEST=1 gives it back): otherwise a run gains random cards the run it is
// compared with does not have.
// Build the page first:  node custombuild.js out/solo.html patch-solo.js
// Usage: NW=4 N=12 T=15 L=3 node solobench.js out/solo.html out/solo.json [cards] [points]
//   points: name:snapfile:snapG:level+level...:card2+card1...  (levels are 0-based like dmgbench, 20 = 5-1; the last
//   field is the base build every run holds besides the card, e.g. power2+multi2)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const POINTS = 'early:ref/snaps.json:20:15+20+25:power2+multi2,mid:ref/ws-new.json:100:95+100+105:power2+multi2,late:ref/ws-new.json:180:175+180+185:power2+multi2';
const CARDS = 'none,power,multi,crit,fire,chain,pierce,split,rush,iron,encore,bounce,acid,headshot,meteor,frost,twin,void';
const TRIALS = ([snap, levels, n, seed, card, L, T, balj, breach, base, chest]) => {
  const B = window.__bm, SV = B.save, BL = B.BAL, Gm = B.geo, COLS = 7, CW = 60, ITEM = { orb: 1, lzh: 1, lzv: 1 };
  const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const S0 = JSON.parse(snap);
  if (!window.__bal0) window.__bal0 = Object.assign({}, BL); Object.assign(BL, window.__bal0, balj ? JSON.parse(balj) : {});
  function aim(S) { // the benches' aiming bot (dmgbench.js): the angle whose path hits the most, weighing faces
    const tm = B.topMul ? B.topMul() : 1;
    const N = COLS * Gm.ROWS, occ = new Uint8Array(N), wB = new Float32Array(N), wT = new Float32Array(N), wS = new Float32Array(N);
    for (const br of S.bricks) if (!br.dead && !br.faded && !ITEM[br.type] && br.r >= 0 && br.r < Gm.ROWS) for (let k = 0; k < br.span; k++) {
      const i = br.r * COLS + br.c + k; occ[i] = 1;
      if (br.type === 'boss' && B.stg.faces) { const F = B.bossFace; wB[i] = F(br, 2); wT[i] = F(br, 1) * tm; wS[i] = F(br, 0); }
      else { wB[i] = br.armor ? BL.shieldBelow : 1; wT[i] = tm; wS[i] = 1; }
    }
    const cell = (x, y) => { const c = Math.floor(x / CW), r = Math.floor((y - Gm.GY) / Gm.RH); return r >= 0 && r < Gm.ROWS && c >= 0 && c < COLS && occ[r * COLS + c] ? r * COLS + c : -1; };
    let best = -Math.PI / 2, bestN = -1;
    for (let i = 0; i < 41; i++) {
      const a = -Math.PI + 0.12 + (Math.PI - 0.24) * i / 40;
      let x = S.launchX, y = Gm.LY - 1, vx = Math.cos(a) * 4, vy = Math.sin(a) * 4, sc = 0, hits = 0;
      for (let s = 0; s < 3000 && hits < 80; s++) {
        let nx = x + vx, ny = y + vy;
        if (nx < 6) { vx = Math.abs(vx); nx = x + vx; } else if (nx > Gm.W - 6) { vx = -Math.abs(vx); nx = x + vx; }
        if (ny < Gm.TOP + 6) { vy = Math.abs(vy); ny = y + vy; }
        if (ny > Gm.LY) break;
        const ci = cell(nx, ny);
        if (ci >= 0) {
          hits++;
          const hx = cell(nx, y) >= 0, hy = cell(x, ny) >= 0;
          sc += hy || !hx ? (vy < 0 ? wB[ci] : wT[ci]) : wS[ci];
          if (hx) vx = -vx; if (hy) vy = -vy; if (!hx && !hy) { vx = -vx; vy = -vy; }
          continue;
        }
        x = nx; y = ny;
      }
      if (sc > bestN) { bestN = sc; best = a; }
    }
    return best;
  }
  const SKILL = Object.keys(B.UPG).filter(k => k !== 'multi' && k !== 'power' && k !== 'xp');
  const per = [], src = {}; let mf = 0;
  window.__noBreach = !breach; // bricks at the bottom just go away (no game over), so every run plays T turns
  window.__noChestPick = !chest; // a chest counts its level but gives no pick
  for (let i = 0; i < n; i++) {
    for (const k in S0) if (k !== 'settings') SV[k] = JSON.parse(JSON.stringify(S0[k]));
    SV.meta.start = 0; SV.spec = 'balance';
    Math.random = mul(seed + i * 104729);
    B.newRun(null, levels[i % levels.length]); const S = B.state; S.xpNeed = 1e18; S.pendingLevels = 0;
    mf = SKILL.reduce((a, k) => a + S.mf[k], 0) / SKILL.length; for (const k in S.mf) S.mf[k] = mf; // one multiplier for every card
    for (const [k, m] of base) for (let j = 0; j < m; j++) B.give(k); // the point's base build, the same for every card
    if (card !== 'none') for (let j = 0; j < Math.min(L, B.UPG[card].max); j++) B.give(card);
    S.meter = { raw: 0, eff: 0 }; window.__dmReset(); let t = 0;
    while (t++ < 900000 && S.turn <= T) {
      if (S.phase === 'aim') B.shoot(aim(S));
      else if (S.phase === 'levelup') B.pick(0);
      else if (S.phase === 'over' || S.cleared || S.phase === 'dying') break;
      else B.tick(2, 1 / 30);
    }
    const nt = Math.max(1, Math.min(S.turn, T + 1) - 1);
    per.push({ eff: S.meter.eff / S.unit / nt, raw: S.meter.raw / S.unit / nt, turns: nt, cleared: !!S.cleared, over: S.phase === 'over' || S.phase === 'dying', breach: S.__breach || 0 });
    for (const k in window.__dm.eff) src[k] = (src[k] || 0) + window.__dm.eff[k] / nt / n;
  }
  return { per, src, mf, cards: card === 'none' ? 0 : Math.min(L, B.UPG[card].max) };
};
(async () => {
  const [PAGE, OUT, CL, PL] = process.argv.slice(2);
  const NW = +(process.env.NW || 4), N = +(process.env.N || 12), T = +(process.env.T || 15), L = +(process.env.L || 3);
  const cards = (CL || CARDS).split(','), points = (PL || POINTS).split(',').map(p => { const [name, file, g, lv, bs] = p.split(':'); return { name, file, g, levels: (lv || g).split('+').map(Number), base: (bs || '').split('+').filter(Boolean).map(x => [x.replace(/\d+$/, ''), +x.match(/\d+$/)[0]]) }; });
  const b = await chromium.launch(); const url = 'file://' + path.resolve(PAGE);
  const W = []; for (let i = 0; i < NW; i++) { const ctx = await b.newContext(); const w = await ctx.newPage(); const errs = []; w.on('pageerror', e => errs.push(e.message)); await w.goto(url); W.push({ w, errs }); }
  await W[0].w.waitForTimeout(300);
  const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  for (const P of points) {
    const snap = JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, P.file), 'utf8'))[P.g]);
    for (const card of cards) {
      const t0 = Date.now();
      const rs = await Promise.all(W.map(({ w }, i) => w.evaluate(TRIALS, [snap, P.levels, N, 7 + i * 7919 * N, card, L, T, process.env.BALJ || '', process.env.BREACH === '1', P.base, process.env.CHEST === '1'])));
      const per = rs.flatMap(r => r.per), src = {};
      for (const r of rs) for (const k in r.src) src[k] = (src[k] || 0) + r.src[k] / rs.length;
      const mean = k => per.reduce((a, r) => a + r[k], 0) / per.length;
      const r = { point: P.name, card, L: rs[0].cards, mf: rs[0].mf, runs: per.length, eff: mean('eff'), raw: mean('raw'), turns: mean('turns'), cleared: mean('cleared'), over: mean('over'), breach: mean('breach'), per: per.map(x => +x.eff.toFixed(3)), src, sec: Math.round((Date.now() - t0) / 1000) };
      const base = out[P.name + ':none'];
      let vs = '';
      if (base && card !== 'none') { // paired: the same runs with and without the card; the mean of log ratios gives a spread
        const lr = r.per.map((e, i) => Math.log(Math.max(e, 1e-9) / Math.max(base.per[i], 1e-9))), m = lr.reduce((a, x) => a + x, 0) / lr.length;
        const sd = Math.sqrt(lr.reduce((a, x) => a + (x - m) ** 2, 0) / (lr.length - 1) / lr.length);
        r.vs = r.eff / base.eff - 1; r.geo = Math.exp(m) - 1; r.geoSe = sd;
        vs = `  vs none ${(r.vs * 100).toFixed(1)}%  (paired ${(r.geo * 100).toFixed(1)}% ±${(sd * 100).toFixed(1)})`;
      }
      out[P.name + ':' + card] = r;
      console.log(`${P.name.padEnd(5)} ${card.padEnd(8)} Lv${r.L} mf ${r.mf.toFixed(2)} eff/turn ${r.eff.toFixed(1)}${vs}  turns ${r.turns.toFixed(1)} breach ${r.breach.toFixed(1)} clear ${(r.cleared * 100).toFixed(0)}%  ${r.sec}s  err ${W.map(x => x.errs.length).join(',')}`);
      fs.writeFileSync(OUT, JSON.stringify(out));
    }
  }
  await b.close();
})();
