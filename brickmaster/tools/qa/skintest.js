// v3.31 perfect skins: one ball skin per 10-stage block, open once every level of the block has 3 stars.
// Checks the unlock rule (49/50 locked, 50/50 open, blocks independent, stars past stage 40 ignored), the fallback when the
// chosen skin is locked, that the choice survives a reload, the settings section (progress, previews that stop when it
// closes, scrolling on a 16:9 phone), the clear-screen notes, and that every skin draws a big volley without errors
// (no new sparkles while paused).
// Usage: node tools/qa/skintest.js tools/qa/out/game.html
const { chromium } = require('playwright'), path = require('path');
const PAGE = process.argv[2];
const SAVE0 = { layout: 2, gold: 0, unlocked: 200, tips: { line: 5 }, settings: { sound: false, vibe: false, lang: 'ko' } };
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (save, vp = { width: 390, height: 844 }) => {
    const p = await b.newPage({ viewport: vp }); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('brickmaster.save.v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(save));
    await p.goto('file://' + path.resolve(PAGE)); await p.waitForTimeout(600); return p;
  };
  // ---- unlock rule ----
  let p = await open(SAVE0);
  const rule = await p.evaluate(() => {
    const B = window.__bm, S = B.save, sk = id => B.SKINS.find(s => s.id === id), out = {};
    const fill = (a, z, v) => { for (let g = a; g < z; g++) S.stars[g] = v; };
    S.stars = {}; out.none = ['starlight', 'comet', 'galaxy', 'nova'].map(id => sk(id).open());
    fill(0, 50, 3); S.stars[37] = 2; out.c49 = B.perfectCount(0); out.o49 = sk('starlight').open();
    S.stars[37] = 3; out.c50 = B.perfectCount(0); out.o50 = sk('starlight').open();
    S.stars[37] = 2; fill(50, 100, 3); out.indep = [sk('starlight').open(), sk('comet').open()];
    S.stars = {}; fill(200, 260, 3); out.past = ['starlight', 'comet', 'galaxy', 'nova'].map(id => sk(id).open()); out.pastCount = B.perfectCount(0) + B.perfectCount(3);
    out.req = ['starlight', 'comet', 'galaxy', 'nova'].map(id => sk(id).req);
    out.blocks = ['starlight', 'comet', 'galaxy', 'nova'].map(id => sk(id).perfect);
    // a locked skin falls back to the plain ball; open, it draws as its effect
    S.stars = {}; S.skin = 'galaxy'; out.fxLocked = B.skinFx(); fill(100, 150, 3); out.fxOpen = B.skinFx();
    return out;
  });
  ok(rule.none.every(x => !x), 'no stars: every perfect skin locked');
  ok(rule.c49 === 49 && !rule.o49, `49/50 at 3 stars stays locked (count ${rule.c49})`);
  ok(rule.c50 === 50 && rule.o50, '50/50 opens starlight');
  ok(!rule.indep[0] && rule.indep[1], 'blocks are separate: 11-20 complete opens comet while 1-10 is 49/50');
  ok(rule.past.every(x => !x) && rule.pastCount === 0, 'stars past stage 40 count for no block');
  ok(['1~10', '11~20', '21~30', '31~40'].every((r, i) => rule.req[i].includes(r)), 'requirement names the stages: ' + rule.req.join(' | '));
  ok(rule.blocks.join() === '0,1,2,3', 'blocks 0-3');
  ok(rule.fxLocked === null && rule.fxOpen === 'galaxy', `locked choice falls back (${rule.fxLocked}), open choice draws its effect (${rule.fxOpen})`);
  await p.close();
  // ---- the choice survives a reload ----
  const stars2 = {}; for (let g = 100; g < 150; g++) stars2[g] = 3;
  p = await open({ ...SAVE0, skin: 'galaxy', stars: stars2 });
  const kept = await p.evaluate(() => [window.__bm.save.skin, window.__bm.skinFx()]);
  ok(kept[0] === 'galaxy' && kept[1] === 'galaxy', 'saved perfect skin loads and draws: ' + kept);
  await p.close();
  // ---- settings: progress, choosing, previews, scrolling on a 16:9 phone ----
  const stars3 = {}; for (let g = 0; g < 100; g++) stars3[g] = g < 50 || g % 7 ? 3 : 2; // block 0 done, block 1 at 43/50
  p = await open({ ...SAVE0, stars: stars3 }, { width: 360, height: 640 });
  await p.evaluate(() => document.getElementById('titleSettings').click()); await p.waitForTimeout(500);
  const ui = await p.evaluate(() => {
    const bs = [...document.querySelectorAll('#perfList .pskin')];
    return { n: bs.length, dis: bs.map(x => x.disabled), txt: bs.map(x => x.textContent), bar: bs.map(x => { const i = x.querySelector('.pbar i'); return i ? parseFloat(i.style.width) : null; }),
      plain: document.querySelectorAll('#skinList .skin').length, running: window.__bm.skinPreviewOn() };
  });
  ok(ui.n === 4 && ui.plain === 12, `4 perfect skins in their own section, 12 plain (${ui.n}, ${ui.plain})`);
  ok(!ui.dis[0] && ui.dis[1] && ui.dis[2] && ui.dis[3], 'only the finished block is selectable: ' + ui.dis);
  ok(ui.txt[1].includes('43/50') && Math.abs(ui.bar[1] - 86) < 0.5 && ui.bar[0] === null, `locked shows progress (${ui.txt[1]}, bar ${ui.bar[1]}%)`);
  ok(ui.running, 'previews run while settings is open');
  const lit = await p.evaluate(() => [...document.querySelectorAll('#perfList canvas')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) k++; return k; }));
  ok(lit.every(k => k > 30), 'every preview draws its ball: ' + lit);
  await p.evaluate(() => document.querySelector('#perfList .pskin').click()); await p.waitForTimeout(100);
  const chosen = await p.evaluate(() => [window.__bm.save.skin, document.querySelector('#perfList .pskin').classList.contains('on')]);
  ok(chosen[0] === 'starlight' && chosen[1], 'tapping starlight chooses it');
  const scroll = await p.evaluate(() => { const s = document.getElementById('settings'); s.scrollTop = 1e5; const r = document.getElementById('settingsClose').getBoundingClientRect();
    return { sh: s.scrollHeight, ch: s.clientHeight, top: r.top, bot: r.bottom, vh: innerHeight }; });
  ok(scroll.sh > scroll.ch && scroll.bot <= scroll.vh && scroll.top >= 0, `16:9: settings scrolls and Close comes into view (${JSON.stringify(scroll)})`);
  await p.evaluate(() => document.getElementById('settingsClose').click()); await p.waitForTimeout(200);
  ok(!(await p.evaluate(() => window.__bm.skinPreviewOn())), 'previews stop when settings closes');
  await p.close();
  // ---- clear notes ----
  p = await open(SAVE0);
  const notes = await p.evaluate(() => {
    const B = window.__bm, S = B.save, out = {};
    const clear = g => { B.newRun(null, g); const st = B.state; st.deepest = 0; st.shieldUsed = false; B.results(true); return document.getElementById('overNote').textContent; };
    S.stars = { 150: 3, 151: 3, 152: 3 }; for (let g = 50; g < 100; g++) if (g !== 60 && g !== 61) S.stars[g] = 3; // past 150 stars already: no star reward on the way
    out.prog = clear(60); out.again = clear(60); out.last = clear(61); out.comet = B.SKINS.find(s => s.id === 'comet').open();
    S.stars = {}; for (let g = 0; g < 50; g++) if (g !== 11) S.stars[g] = 2; out.two = clear(11);

    S.stars = {}; out.late = clear(205);
    return out;
  });
  ok(notes.prog.includes("완벽 스킨 '혜성' 49/50"), 'first 3 stars in a block: progress note: ' + notes.prog);
  ok(!notes.again.includes('완벽'), 'replaying a 3-star level adds no note: ' + notes.again);
  ok(notes.last.includes('완벽! 11~20스테이지') && notes.last.includes('혜성') && notes.comet, 'last level of the block: unlock note: ' + notes.last);
  ok(!notes.last.includes('새 공 스킨'), 'the plain new-skin note does not double it');
  ok(notes.two.includes("'별빛' 1/50"), 'a block with no 3-star levels yet counts from 1: ' + notes.two);
  ok(!notes.late.includes('완벽'), 'past stage 40: no perfect-skin note: ' + notes.late);
  await p.close();
  // ---- every skin draws a big volley; nothing new sparkles while paused ----
  // (the copies are plain balls: a random start card can make the first ball iron, which draws as steel whatever the skin)
  p = await open({ ...SAVE0, stars: Object.fromEntries([...Array(200)].map((_, g) => [g, 3])) });
  for (const sk of ['starlight', 'comet', 'galaxy', 'nova']) {
    const r = await p.evaluate(sk => {
      const B = window.__bm, G = B.geo; B.save.skin = sk; B.newRun(null, 120); const st = B.state; while (st.phase === 'levelup') B.pick(0);
      B.shoot(-Math.PI / 2 + 0.3); B.tick(3, 1 / 60); const m0 = st.movers[0], sp = Math.hypot(m0.vx, m0.vy);
      for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        st.movers.push(Object.assign({}, m0, { x: 30 + Math.random() * (G.W - 60), y: G.LY - 40 - Math.random() * 300, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, trail: [], ghost: new Set(), touched: new Set(), iron: false, temp: false, splitKid: false })); }
      let now = performance.now() + 1e4;
      const log = [];
      for (let f = 0; f < 90; f++) { B.tick(1, 1 / 60); now += 16.7; B.draw(now); if (f % 15 === 0) log.push(`${f}:${st.phase}:${st.movers.length}:${B.skinParts()}`); }
      const parts = B.skinParts(), from = st.phase; st.pausedFrom = st.phase; st.phase = 'paused';
      const p0 = B.skinParts(); let grew = false;
      for (let f = 0; f < 30; f++) { now += 16.7; B.draw(now); if (B.skinParts() > p0) grew = true; }
      st.phase = from;
      return { fx: B.skinFx(), parts, grew, movers: st.movers.length, log: log.join(' ') };
    }, sk);
    const wantParts = sk === 'starlight' || sk === 'galaxy';
    ok(r.fx && (!wantParts || r.parts > 10) && !r.grew, `${sk}: draws ${r.movers} balls (fx ${r.fx}, sparkles ${r.parts}, none new while paused: ${!r.grew}) ${r.log}`);
  }
  await p.close();
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`${n - fails}/${n} skin checks passed`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
