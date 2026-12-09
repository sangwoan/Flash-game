// v3.30 boss checks: which skills each boss of a level gets (the plan), each skill doing what its tip says on a live boss
// (armour faces, regrowth, second wind, phantom, drift, nest, steel, blast), and no BRICK RUSH or DOUBLE ROW once the final
// boss is out (finalCalm), while the first boss still allows them.
// Usage: node tools/qa/bosstest.js tools/qa/out/game.html   (build it with custombuild.js ... patch-none.js)
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('brickmaster.save.v1', JSON.stringify({ layout: 2, gold: 0, unlocked: 400, tips: { line: 5 }, settings: { sound: false, vibe: false, lang: 'ko' } })); });
  await p.goto('file://' + path.resolve(process.argv[2])); await p.waitForTimeout(600);
  const R = await p.evaluate(() => {
    const B = window.__bm, BL = B.BAL, out = [], ok = (name, cond, info) => out.push([!!cond, name, info === undefined ? '' : JSON.stringify(info)]);
    const bal0 = Object.assign({}, BL);
    const reset = o => { Object.assign(BL, bal0, o || {}); };
    // 1. the plan
    reset();
    const plan = { 0: [[], []], 15: [['bomb'], ['bomb']], 19: [['bomb'], ['bomb'], ['bomb']], 50: [['regen'], ['regen']], 74: [['bomb'], ['bomb'], ['bomb', 'armor']],
      99: [['slime'], ['regen'], ['slime', 'regen', 'drift']], 120: [['nest'], ['phase']], 121: [['phase'], ['nest']], 14: [[]], 45: [['steel'], ['steel']],
      149: [['slime'], ['drift'], ['slime', 'drift', 'nest']], 199: [['armor'], ['steel'], ['armor', 'steel', 'regen']], 200: [['bomb'], ['drift']], 35: [[], []], 24: [[], [], []] };
    for (const g in plan) { const got = B.levelInfo(+g).bossSkills; ok('plan g' + g, JSON.stringify(got) === JSON.stringify(plan[g]), got); }
    reset({ bossSkill: 'off' }); ok('plan off', JSON.stringify(B.levelInfo(99).bossSkills) === '[[],[],[]]');
    reset({ bossSkill: 'regen+nest' }); ok('plan forced', JSON.stringify(B.levelInfo(3).bossSkills) === '[["regen","nest"],["regen","nest"]]');
    // a turn: shoot straight up-left and run until the next aim (cards: the first)
    const S = () => B.state;
    const turn = (a = -2.2) => { let t = 0; B.shoot(a); while (S().phase !== 'aim' && S().phase !== 'over' && S().phase !== 'dying' && !S().cleared && t++ < 200000) { if (S().phase === 'levelup') B.pick(0); else B.tick(2, 1 / 30); } while (S().phase === 'levelup') B.pick(0); };
    // a level with this boss skill and the boss of rank idx (0 boss, 1 main) brought in on the next turn
    const withBoss = (sk, g = 60, idx = 0, o = {}) => {
      reset(Object.assign({ bossSkill: sk, theme: 'plain' }, o)); B.newRun(null, g); const st = S();
      st.pendingLevels = 0; st.phase = 'aim'; st.bossIdx = idx; st.nextBossTurn = st.turn + 1;
      turn();
      return st.bricks.find(x => !x.dead && x.type === 'boss');
    };
    const grid = () => { const st = S(), seen = new Map(), bad = []; for (const x of st.bricks) { if (x.dead || x.r < 0 || x.r >= B.geo.ROWS) continue;
      if (x.c < 0 || x.c + x.span > 7) bad.push('outside ' + x.id);
      for (let k = 0; k < x.span; k++) { const key = x.r * 7 + x.c + k; if (seen.has(key)) bad.push('overlap ' + x.id + '/' + seen.get(key)); seen.set(key, x.id); } } return bad; };
    // 2. skills
    let bo = withBoss('armor');
    ok('armor spawned', bo && bo.sk && bo.sk.join() === 'armor', bo && bo.sk);
    ok('armor faces', bo && B.bossFace(bo, 2) === BL.armorBelow && B.bossFace(bo, 0) === BL.armorSide && B.bossFace(bo, 1) === BL.bossTop, bo && [B.bossFace(bo, 2), B.bossFace(bo, 0), B.bossFace(bo, 1)]);
    bo = withBoss('off');
    ok('plain boss faces', bo && !bo.sk && B.bossFace(bo, 2) === BL.bossBelow && B.bossFace(bo, 0) === BL.bossSide, bo && [B.bossFace(bo, 2), B.bossFace(bo, 0)]);
    const hpOff = bo && bo.maxHp;
    bo = withBoss('regen'); bo.born = 0;
    bo.hp = bo.maxHp * 0.5; bo.hitTurn = -5; B.bossTurn(); const h1 = bo.hp / bo.maxHp;
    bo.hp = bo.maxHp * 0.5; bo.hitTurn = S().turn - 1; B.bossTurn(); const h2 = bo.hp / bo.maxHp;
    bo.hp = bo.maxHp * 0.95; bo.hitTurn = -5; B.bossTurn(); const h3 = bo.hp / bo.maxHp;
    ok('regen heals', Math.abs(h1 - 0.5 - BL.bossRegen[1]) < 1e-6 && Math.abs(h2 - 0.5 - BL.bossRegen[0]) < 1e-6 && Math.abs(h3 - 1) < 1e-9, [h1, h2, h3]);
    bo = withBoss('slime'); const m0 = bo.maxHp; B.hit(bo, m0 * 2);
    ok('slime gets up once', !bo.dead && bo.shrunk && Math.abs(bo.hp - Math.ceil(m0 * BL.bossSlime)) < 1e-6 && S().bosses === 0, [bo.dead, bo.hp / m0, S().bosses]);
    B.hit(bo, bo.hp * 2); ok('slime then goes down', bo.dead && S().bosses === 1, [bo.dead, S().bosses]);
    bo = withBoss('phase'); ok('phase arrives solid', bo && !bo.faded); bo.born = 0;
    B.bossTurn(); const f1 = bo.faded, hp1 = bo.hp; B.hit(bo, bo.hp * 0.5); const hp2 = bo.hp; B.bossTurn(); const f2 = bo.faded; B.hit(bo, bo.hp * 0.25);
    ok('phase fades and takes nothing faded', f1 === true && hp2 === hp1 && f2 === false && bo.hp < hp2, [f1, hp1, hp2, f2, bo.hp]);
    bo = withBoss('drift'); bo.born = 0;
    { const st = S(); let moves = 0, stuck = 0, bad = [];
      for (let i = 0; i < 12; i++) { const c0 = bo.c, d0 = bo.dir; // clear the row beside it now and then so it can move
        if (i % 3 === 0) for (const x of st.bricks) if (!x.dead && x !== bo && x.r === bo.r) { B.hit(x, x.hp * 10); if (!x.dead) B.hit(x, x.hp * 10); } // (a slime gets up once)
        B.rebuild(); B.bossTurn(); if (bo.c !== c0) { moves++; if (bo.c - c0 !== (d0 === 1 ? 1 : -1)) bad.push('wrong way'); } else stuck++; bad.push(...grid()); }
      ok('drift slides sideways, in bounds, no overlaps', moves >= 4 && !bad.length && [1, 3].includes(bo.dir), { moves, stuck, bad: bad.slice(0, 3) });
      // an item beside it: the boss slides over and the item ends up in the cell it left
      for (const x of st.bricks) if (!x.dead && x !== bo && x.r === bo.r) x.dead = true; st.bricks = st.bricks.filter(x => !x.dead);
      bo.c = 2; bo.dir = 1; B.rebuild(); const orb = { c: bo.c + bo.span, r: bo.r, span: 1, type: 'orb', hp: 1, maxHp: 1, dead: false, oy: 0, id: 99999 };
      st.bricks.push(orb); orb.X = orb.c * 60 + 2; B.rebuild(); B.bossTurn();
      ok('drift: an item slips round it', bo.c === 3 && orb.c === 2 && !grid().length, { boss: bo.c, orb: orb.c, bad: grid() }); }
    bo = withBoss('nest'); bo.born = 0;
    { const st = S(), n0 = st.bricks.filter(x => !x.dead && x.chick).length; for (const x of st.bricks) if (!x.dead && x !== bo && Math.abs(x.r - bo.r) <= 1) B.hit(x, x.hp * 10); B.rebuild();
      B.bossTurn(); const ch = st.bricks.filter(x => !x.dead && x.chick), near = ch.every(x => (x.r === bo.r && (x.c === bo.c - 1 || x.c === bo.c + bo.span)) || (Math.abs(x.r - bo.r) === 1 && x.c >= bo.c && x.c < bo.c + bo.span));
      ok('nest lays 2 next to it', ch.length - n0 === BL.bossNest && near && ch.every(x => x.r < B.geo.ROWS - 3) && !grid().length, { laid: ch.length - n0, near }); }
    bo = withBoss('steel');
    ok('steel HP x1.5', bo && Math.abs(bo.maxHp / hpOff - BL.bossSkillHp.steel[0]) < 0.02, bo && bo.maxHp / hpOff);
    { const g0 = S().gold; B.hit(bo, bo.hp * 2); const gS = S().gold - g0; bo = withBoss('off'); const g1 = S().gold; B.hit(bo, bo.hp * 2); const gO = S().gold - g1;
      ok('steel gold x2', gO > 0 && Math.abs(gS / gO - BL.bossSteelGold) < 0.05, [gS, gO]); }
    bo = withBoss('bomb');
    { const st = S(), near = st.bricks.filter(x => !x.dead && x !== bo && !['boss', 'orb', 'lzh', 'lzv'].includes(x.type) && Math.abs(x.r - bo.r) <= 1 && x.c >= bo.c - 1 && x.c <= bo.c + bo.span);
      const hp0 = near.map(x => x.hp); B.hit(bo, bo.hp * 2); const bl = st.blasts.length;
      st.phase = 'fire'; st.toFire = 0; st.twinLeft = 0; for (let t = 0; t < 400 && st.phase === 'fire'; t++) B.tick(1, 1 / 30); // blasts go off in a volley
      const hurt = near.filter((x, i) => x.dead || x.hp < hp0[i]).length;
      ok('bomb blows up round it', bl >= 1 && (near.length === 0 || hurt === near.length), { blasts: bl, near: near.length, hurt }); }
    // 3. one row a turn while the final boss is out
    const rushTest = (idx, calm) => {
      bo = withBoss('off', 40, idx, { finalCalm: calm }); const st = S();
      for (const x of st.bricks) if (!x.dead && x.type !== 'boss') x.dead = true; st.bricks = st.bricks.filter(x => !x.dead); B.rebuild();
      st.turn = 12; st.lastDouble = 0; const r0 = st.rushes, d0 = st.doubles;
      turn(-0.3); // shoot low to the right, past the boss
      const rows = new Set(st.bricks.filter(x => !x.dead && x.type !== 'boss').map(x => x.r)).size;
      return { rushes: st.rushes - r0, doubles: st.doubles - d0, rows };
    };
    let r = rushTest(1, 1); ok('main boss out: one row, no rush', r.rushes === 0 && r.doubles === 0 && r.rows <= 1, r);
    r = rushTest(1, 0); ok('main boss out, finalCalm 0: rush as before', r.rushes === 1, r);
    r = rushTest(0, 1); ok('first boss out: rush as before', r.rushes === 1, r);
    reset({ bossSkill: 'off', theme: 'plain' }); B.newRun(null, 44); { const st = S(); st.pendingLevels = 0; st.phase = 'aim'; st.bossIdx = 2; st.nextBossTurn = st.turn + 1; turn();
      const sb = st.bricks.find(x => !x.dead && x.type === 'boss'); for (const x of st.bricks) if (!x.dead && x.type !== 'boss') x.dead = true; st.bricks = st.bricks.filter(x => !x.dead); B.rebuild();
      st.turn = 12; const r0 = st.rushes; turn(-0.3); ok('stage boss out: no rush', sb && sb.rank === 'stage' && st.rushes === r0, { rank: sb && sb.rank, rushes: st.rushes - r0 }); }
    // 4. a shield that stops a boss at the red line pushes it back: the same boss comes again and the level can still be won
    for (const [g, idx] of [[60, 1], [99, 2]]) {
      bo = withBoss('', g, idx); const st = S(), rank = bo && bo.rank, sk = bo && JSON.stringify(bo.sk), i0 = st.bossIdx; st.bosses = idx; // the earlier ones beaten
      for (const x of st.bricks) if (!x.dead && x.type !== 'boss') x.dead = true; st.bricks = st.bricks.filter(x => !x.dead);
      bo.r = B.geo.ROWS - 1; B.rebuild(); st.shield = 1; const t0 = st.turn; st.dmg = 1e-9;
      turn(-0.3);
      const gone = !st.bricks.some(x => !x.dead && x.type === 'boss');
      ok(`shield stops the ${rank} boss (g${g}): pushed back, not counted`, gone && st.hp > 0 && st.shield === 0 && st.bosses === idx && st.bossIdx === i0 - 1 && st.nextBossTurn === t0 + BL.bossRest,
        { gone, hp: st.hp, shield: st.shield, bosses: st.bosses, idx: [i0, st.bossIdx], next: st.nextBossTurn - t0 });
      let back = null; for (let k = 0; k < 4 && !back; k++) { turn(-0.3); back = st.bricks.find(x => !x.dead && x.type === 'boss'); }
      ok(`shield stops the ${rank} boss (g${g}): the same boss comes back`, back && back.rank === rank && JSON.stringify(back.sk) === sk && back.hp === back.maxHp && st.bossIdx === i0,
        back && { rank: back.rank, sk: back.sk, idx: st.bossIdx, turns: st.turn - t0 });
      if (back) { B.hit(back, back.hp * 10); if (!back.dead) B.hit(back, back.hp * 10); }
      ok(`shield stops the ${rank} boss (g${g}): beating it clears the level`, back && back.dead && st.bosses === idx + 1 && st.cleared, { bosses: st.bosses, cleared: st.cleared });
    }
    reset();
    return out;
  });
  let fails = 0; for (const [good, name, info] of R) { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name} ${info}`); }
  console.log(`${R.length} checks, ${fails} failed, page errors ${errs.length}`); if (errs.length) console.log(errs.slice(0, 5));
  await b.close();
})();
