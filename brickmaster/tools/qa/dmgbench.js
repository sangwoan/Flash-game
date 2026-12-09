// Per-skill damage in natural play: first tries of classic levels from saved progress points (p325/snaps.json),
// the aiming bot (or random aim), random card picks, damage attributed by source on the p327/dmg.html page.
// Usage: NW=4 N=12 AIM=smart node p327/dmgbench.js p327/dmg.html 20,40,80 out.json
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const TRIALS = ([snap, G, n, aimMode, seed, balj, pref]) => {
  const B = window.__bm, SV = B.save, BL = B.BAL, Gm = B.geo, COLS = 7, CW = 60, ITEM = { orb: 1, lzh: 1, lzv: 1 }, notm = '', bp = 1;
  const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const S0 = JSON.parse(snap);
  if (!window.__bal0) window.__bal0 = Object.assign({}, BL); Object.assign(BL, window.__bal0, balj ? JSON.parse(balj) : {});
  function aim(S) {
    if (aimMode !== 'smart') return -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
    const tm = B.topMul && notm !== '1' ? B.topMul() : 1, tmR = notm === 'b' ? 1 : tm;
    const N = COLS * Gm.ROWS, occ = new Uint8Array(N), wB = new Float32Array(N), wT = new Float32Array(N), wS = new Float32Array(N);
    for (const br of S.bricks) if (!br.dead && !br.faded && !ITEM[br.type] && br.r >= 0 && br.r < Gm.ROWS) for (let k = 0; k < br.span; k++) {
      const i = br.r * COLS + br.c + k; occ[i] = 1;
      if (br.type === 'boss' && B.stg.faces) { const F = B.bossFace || ((b, f) => f === 1 ? BL.bossTop : f === 2 ? BL.bossBelow : BL.bossSide); wB[i] = F(br, 2) * bp; wT[i] = F(br, 1) * tm * bp; wS[i] = F(br, 0) * bp; } // (v3.30: an armoured boss's faces)
      else { wB[i] = br.armor ? BL.shieldBelow : 1; wT[i] = tmR; wS[i] = 1; }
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
  const acc = { raw: {}, eff: {}, ownRaw: {}, ownEff: {}, turnsAt: {}, totRaw: 0, totEff: 0, bossRaw: 0, bossEff: 0, turns: 0, ballsSum: 0, dmgSum: 0, powFrac: 0, multiFrac: 0, runs: 0, clears: 0, endLv: {}, picks: {}, runLog: [] };
  const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  for (let i = 0; i < n; i++) {
    for (const k in S0) if (k !== 'settings') SV[k] = JSON.parse(JSON.stringify(S0[k]));
    Math.random = mul(seed * 7919 + i * 104729 + 1);
    B.newRun(null, G); const S = B.state; let t = 0; window.__dmReset();
    while (t++ < 900000) {
      if (S.phase === 'aim') B.shoot(aim(S));
      else if (S.phase === 'levelup') { const c = B.choices, pj = pref ? c.indexOf(pref) : -1, j = pj >= 0 ? pj : Math.floor(Math.random() * c.length); add(acc.picks, c[j], 1); B.pick(j); }
      else if (S.phase === 'over' || S.cleared || S.phase === 'dying') break;
      else B.tick(2, 1 / 30);
    }
    const D = window.__dm; acc.runs++; if (S.cleared) acc.clears++;
    for (const f of ['raw', 'eff', 'ownRaw', 'ownEff', 'turnsAt']) for (const k in D[f]) add(acc[f], k, D[f][k]);
    for (const f of ['totRaw', 'totEff', 'bossRaw', 'bossEff', 'turns', 'ballsSum', 'dmgSum', 'powFrac', 'multiFrac']) acc[f] += D[f] || 0;
    for (const k in S.lv) if (S.lv[k]) add(acc.endLv, k + '@' + S.lv[k], 1);
    { const bo = S.bricks.filter(x => x.type === 'boss' && !x.dead), low = S.bricks.filter(x => !x.dead && !ITEM[x.type] && x.type !== 'wall').reduce((m, x) => Math.max(m, x.r), -1);
      const lowBoss = bo.some(x => x.r >= low - 0);
      acc.runLog.push([S.cleared ? 1 : 0, Object.keys(S.lv).filter(k => S.lv[k]).map(k => k + S.lv[k]).join(' '), S.cleared ? '' : (bo.length ? (lowBoss ? 'boss-at-bottom' : 'boss-alive') : 'no-boss'), bo.length ? +(bo[0].hp / bo[0].maxHp).toFixed(3) : -1, S.bosses || 0, S.turn]); }
  }
  return acc;
};
(async () => {
  const [PAGE, GS, OUT] = process.argv.slice(2); const NW = +(process.env.NW || 4), N = +(process.env.N || 8), AIM = process.env.AIM || 'smart';
  const snaps = JSON.parse(fs.readFileSync(process.env.SNAPS || path.join(__dirname, 'ref', 'snaps.json'), 'utf8')); // SNAPS: another snapshot file (stagecmp.sh); SEED: another set of runs
  const b = await chromium.launch(); const url = 'file://' + path.resolve(PAGE);
  const W = []; for (let i = 0; i < NW; i++) { const ctx = await b.newContext(); const w = await ctx.newPage(); const errs = []; w.on('pageerror', e => errs.push(e.message)); await w.goto(url); W.push({ ctx, w, errs }); }
  await W[0].w.waitForTimeout(300);
  const all = {};
  for (const G of GS.split(',').map(Number)) {
    const t0 = Date.now();
    const rs = await Promise.all(W.map(({ w }, i) => w.evaluate(TRIALS, [JSON.stringify(snaps[G]), G, N, AIM, G * 31 + i * 1000 + 7 + (+process.env.SEED || 0), process.env.BALJ || '', process.env.PREF || ''])));
    const acc = rs[0]; const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
    for (const r of rs.slice(1)) {
      for (const f of ['raw', 'eff', 'ownRaw', 'ownEff', 'turnsAt', 'endLv', 'picks']) for (const k in r[f]) add(acc[f], k, r[f][k]); acc.runLog.push(...r.runLog);
      for (const f of ['totRaw', 'totEff', 'bossRaw', 'bossEff', 'turns', 'ballsSum', 'dmgSum', 'powFrac', 'multiFrac', 'runs', 'clears']) acc[f] += r[f];
    }
    acc.sec = Math.round((Date.now() - t0) / 1000); all[G] = acc;
    console.log(`G ${G}: runs ${acc.runs} clears ${acc.clears} turns ${acc.turns} (${(acc.turns / acc.runs).toFixed(1)}/run) balls ${(acc.ballsSum / acc.turns).toFixed(1)} power x${(acc.dmgSum / acc.turns).toFixed(2)} eff/turn ${(acc.totEff / acc.turns).toFixed(1)} other ${((acc.eff.other || 0) / acc.totEff * 100).toFixed(2)}% ${acc.sec}s errors ${W.map(x => x.errs.length).join(',')}`);
    fs.writeFileSync(OUT, JSON.stringify(all));
  }
  await b.close();
})();
