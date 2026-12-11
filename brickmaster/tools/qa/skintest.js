// v3.31 perfect skins: one ball skin per 10-stage block, open once every level of the block has 3 stars.
// Checks the unlock rule (49/50 locked, 50/50 open, blocks independent, stars past stage 40 ignored), the fallback when the
// chosen skin is locked, that the choice survives a reload, the workshop's Skins tab (v3.35: progress, choosing a skin and an
// aura, NEW marks and the tab dot, previews that stop off the tab, scrolling on a 16:9 phone; nothing left in settings), the
// auras (unlocks, colours, fallback, reload, that they light the balls and Default is the old look), the clear-screen
// notes, and that every skin draws a big volley without errors (no new sparkles while paused), with a flowing aura too.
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
  // ---- v3.35 workshop skins tab: progress, choosing, previews, new marks, scrolling on a 16:9 phone ----
  const stars3 = {}; for (let g = 0; g < 100; g++) stars3[g] = g < 50 || g % 7 ? 3 : 2; // block 0 done, block 1 at 43/50
  p = await open({ ...SAVE0, stars: stars3 }, { width: 360, height: 640 }); // no skinSeen: a save from before v3.35
  const mig = await p.evaluate(() => { const B = window.__bm, S = B.save; return { seen: S.skinSeen.slice(), open: B.lookOpen() }; });
  ok(mig.seen.includes('s:neon') && mig.seen.includes('s:legend') && mig.seen.includes('a:stage') && !mig.seen.includes('a:snow'),
    'old save: its open ball skins count as seen, the auras do not: ' + mig.seen.join(','));
  await p.evaluate(() => document.getElementById('titleSettings').click()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.querySelector('#settings .skin, #settings .pskin, #settings canvas')), 'settings no longer lists skins');
  await p.evaluate(() => document.getElementById('settingsClose').click()); await p.waitForTimeout(150);
  await p.evaluate(() => document.getElementById('titleShop').click()); await p.waitForTimeout(300);
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#shopTabs .stab')].map(t => ({ k: t.dataset.tab, dot: !!t.querySelector('i.dot'), w: t.scrollWidth <= t.clientWidth + 1 })));
  ok(tabs.length === 5 && tabs[4].k === 'skin', 'workshop has a fifth tab, Skins: ' + tabs.map(t => t.k));
  ok(tabs[4].dot, 'the Skins tab shows a dot while there are new looks');
  ok(tabs.every(t => t.w), '5 tabs fit at 360 px (no clipped label)');
  await p.evaluate(() => document.querySelector('#shopTabs .stab[data-tab="skin"]').click()); await p.waitForTimeout(500);
  const ui = await p.evaluate(() => {
    const L = document.getElementById('metaList'), grids = [...L.querySelectorAll('.skinGrid')], bs = [...grids[1].querySelectorAll('.pskin')];
    return { grids: grids.length, n: bs.length, dis: bs.map(x => x.disabled), txt: bs.map(x => x.textContent), bar: bs.map(x => { const i = x.querySelector('.pbar i'); return i ? parseFloat(i.style.width) : null; }),
      plain: grids[0].querySelectorAll('.skin').length, auras: grids[2].querySelectorAll('.skin.aura').length, prev: !!L.querySelector('.ballPrev canvas[data-ball]'),
      on: [...L.querySelectorAll('.on')].map(x => x.dataset.skin || x.dataset.aura), news: [...L.querySelectorAll('em.new')].map(e => (e.parentNode.dataset.aura ? 'a:' : 's:') + (e.parentNode.dataset.aura || e.parentNode.dataset.skin)),
      dot: !!document.querySelector('#shopTabs .stab[data-tab="skin"] i.dot'), seen: window.__bm.save.skinSeen.length, running: window.__bm.skinPreviewOn(),
      lockedAura: [...grids[2].querySelectorAll('.skin.aura')].filter(x => x.disabled).map(x => x.dataset.aura) };
  });
  ok(ui.grids === 3 && ui.n === 4 && ui.plain === 12 && ui.auras === 11 && ui.prev, `skins tab: preview, 12 plain, 4 perfect, 11 auras (${ui.plain}, ${ui.n}, ${ui.auras}, ${ui.prev})`);
  ok(!ui.dis[0] && ui.dis[1] && ui.dis[2] && ui.dis[3], 'only the finished block is selectable: ' + ui.dis);
  ok(ui.txt[1].includes('43/50') && Math.abs(ui.bar[1] - 86) < 0.5 && ui.bar[0] === null, `locked shows progress (${ui.txt[1]}, bar ${ui.bar[1]}%)`);
  ok(ui.on.join() === 'neon,stage', 'neon and the default aura are chosen: ' + ui.on);
  ok(ui.news.join() === 'a:snow,a:ice,a:blossom,a:flame,a:forest,a:violet,a:aurora,a:crimson,a:gold', 'the open auras carry NEW, skins open before do not: ' + ui.news);
  ok(!ui.dot && ui.seen > mig.seen.length, 'opening the tab marks them seen (no dot)');
  ok(ui.lockedAura.join() === 'rainbow', 'auras past this save are locked (293 stars: Rainbow): ' + ui.lockedAura);
  ok(ui.running, 'previews run while the skins tab is open');
  const lit = await p.evaluate(() => [...document.querySelectorAll('#metaList canvas')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) k++; return k; }));
  ok(lit.length === 16 && lit.every(k => k > 30), 'every preview and aura chip draws its ball: ' + lit);
  await p.evaluate(() => document.querySelector('#metaList .pskin').click()); await p.waitForTimeout(100);
  await p.evaluate(() => document.querySelector('#metaList .aura[data-aura="flame"]').click()); await p.waitForTimeout(100);
  const chosen = await p.evaluate(() => ({ skin: window.__bm.save.skin, aura: window.__bm.save.aura, on: [...document.querySelectorAll('#metaList .on')].map(x => x.dataset.skin || x.dataset.aura),
    label: document.querySelector('.ballPrev').textContent, news: document.querySelectorAll('#metaList em.new').length }));
  ok(chosen.skin === 'starlight' && chosen.aura === 'flame' && chosen.on.join() === 'starlight,flame', 'tapping starlight, then flame, chooses both: ' + JSON.stringify(chosen));
  ok(chosen.label.includes('별빛') && chosen.label.includes('불꽃'), 'the preview names them: ' + chosen.label);
  ok(chosen.news > 0, 'NEW marks stay for this visit');
  const scroll = await p.evaluate(() => { const s = document.getElementById('metaList'); s.scrollTop = 1e5; const r = s.lastElementChild.getBoundingClientRect(), c = document.getElementById('shopClose').getBoundingClientRect();
    return { sh: s.scrollHeight, ch: s.clientHeight, bot: r.bottom, close: c.bottom, vh: innerHeight }; });
  ok(scroll.sh > scroll.ch && scroll.bot <= scroll.close && scroll.close <= scroll.vh, `16:9: the tab scrolls to its last line, Close in view (${JSON.stringify(scroll)})`);
  await p.evaluate(() => document.querySelector('#shopTabs .stab[data-tab="meta"]').click()); await p.waitForTimeout(150);
  ok(!(await p.evaluate(() => window.__bm.skinPreviewOn())), 'previews stop on another tab');
  await p.evaluate(() => document.querySelector('#shopTabs .stab[data-tab="skin"]').click()); await p.waitForTimeout(150);
  ok(await p.evaluate(() => window.__bm.skinPreviewOn()), 'back on Skins: previews run again');
  await p.evaluate(() => document.getElementById('shopClose').click()); await p.waitForTimeout(150);
  ok(!(await p.evaluate(() => window.__bm.skinPreviewOn())), 'previews stop when the workshop closes');
  await p.evaluate(() => document.getElementById('titleShop').click()); await p.waitForTimeout(200);
  const again = await p.evaluate(() => ({ news: document.querySelectorAll('#metaList em.new').length, dot: !!document.querySelector('#shopTabs .stab[data-tab="skin"] i.dot') }));
  ok(again.news === 0 && !again.dot, 'next visit: nothing new, no dot: ' + JSON.stringify(again));
  await p.close();
  // ---- auras: unlock rule, colours, fallback, kept on reload and reset ----
  p = await open({ ...SAVE0, unlocked: 0, aura: 'ice', skinSeen: ['s:neon'] });
  const au = await p.evaluate(() => {
    const B = window.__bm, S = B.save, A = id => B.AURAS.find(a => a.id === id), out = {};
    out.fresh = B.AURAS.filter(a => a.open()).map(a => a.id); out.lockedFalls = B.aura();
    S.unlocked = 14; out.u14 = A('ice').open(); S.unlocked = 15; out.u15 = A('ice').open(); out.iceOn = B.aura();
    S.unlocked = 164; out.u164 = A('crimson').open(); S.unlocked = 165; out.u165 = A('crimson').open();
    const st = n => { S.stars = {}; for (let g = 0; g < n; g++) S.stars[g] = 1; };
    st(199); out.s199 = A('gold').open(); st(200); out.s200 = A('gold').open(); st(399); out.s399 = A('rainbow').open(); st(400); out.s400 = A('rainbow').open();
    out.solid = B.auraCol(A('crimson'), 1234, 3, 0.7);
    const hex = c => /^#[0-9a-f]{6}$/.test(c), fl = A('flame'), ra = A('rainbow'), ao = A('aurora');
    const near = [], far = [], rc = new Set(), ac = new Set();
    for (let t = 0; t < 3000; t += 17) { near.push(B.auraCol(fl, t, 0, 0)); far.push(B.auraCol(fl, t, 0, 1)); rc.add(B.auraCol(ra, t)); ac.add(B.auraCol(ao, t)); }
    out.flameNear = [...new Set(near)]; out.flameFar = [...new Set(far)]; out.rain = rc.size; out.aur = ac.size;
    out.allHex = [...near, ...far, ...rc, ...ac].every(hex);
    out.trailShift = B.auraCol(ao, 500, 0, 0) !== B.auraCol(ao, 500, 0, 1);
    S.aura = 'nope'; out.badId = B.aura();
    S.aura = 'stage'; out.stage = B.aura();
    return out;
  });
  ok(au.fresh.join() === 'stage,snow', 'a new save has the default and Snow: ' + au.fresh);
  ok(au.lockedFalls === 'stage', 'a locked aura falls back to the stage light');
  ok(!au.u14 && au.u15 && au.iceOn === 'ice', 'Ice opens with 3-5 cleared (unlocked 15) and is then used');
  ok(!au.u164 && au.u165, 'Crimson opens with 33-5');
  ok(!au.s199 && au.s200 && !au.s399 && au.s400, 'Gold at 200 stars, Rainbow at 400');
  ok(au.solid === '#ff3355', 'a solid aura is one colour along the trail: ' + au.solid);
  ok(au.flameNear.every(c => ['#fff0a0', '#ffb02a'].includes(c)) && au.flameNear.length === 2 && au.flameFar.every(c => c === '#ff3b1a'),
    `flame flickers hot by the ball (${au.flameNear}) and is red down the trail (${au.flameFar})`);
  ok(au.rain >= 40 && au.aur >= 30 && au.allHex && au.trailShift, `flowing auras flow (${au.rain} rainbow, ${au.aur} aurora colours; all #rrggbb; trail shifted)`);
  ok(au.badId === 'stage' && au.stage === 'stage', 'an unknown aura id draws the stage light');
  await p.close();
  p = await open({ ...SAVE0, aura: 'violet', skin: 'jade' });
  const kept2 = await p.evaluate(async () => { const B = window.__bm, out = [B.save.aura, B.aura()]; return out; });
  ok(kept2[0] === 'violet' && kept2[1] === 'violet', 'the aura survives a reload: ' + kept2);
  await p.close();
  p = await open({ ...SAVE0, aura: 42, skinSeen: 'x' });
  const dmg = await p.evaluate(() => [window.__bm.save.aura, Array.isArray(window.__bm.save.skinSeen)]);
  ok(dmg[0] === 'stage' && dmg[1], 'a damaged aura value and seen list load as the defaults: ' + dmg);
  await p.close();
  // ---- the aura lights the balls: the same frame drawn in Crimson and in the stage light differs mostly in red ----
  p = await open({ ...SAVE0, unlocked: 200 });
  const lightDiff = await p.evaluate(() => {
    const B = window.__bm, S = B.save, cv = document.getElementById('cv'), g = cv.getContext('2d');
    B.newRun(null, 0); const st = B.state; while (st.phase === 'levelup') B.pick(0);
    B.shoot(-Math.PI / 2 + 0.2); B.tick(4, 1 / 60); st.fever = 0;
    const shot = a => { S.aura = a; B.draw(5000); return g.getImageData(0, 0, cv.width, cv.height).data; };
    const s0 = shot('stage'), s1 = shot('crimson'), s2 = shot('stage'); let r = 0, gg = 0, bb = 0, same = 0;
    for (let i = 0; i < s0.length; i += 4) { r += Math.abs(s1[i] - s0[i]); gg += Math.abs(s1[i + 1] - s0[i + 1]); bb += Math.abs(s1[i + 2] - s0[i + 2]); same += Math.abs(s2[i] - s0[i]); }
    return { r, g: gg, b: bb, same, movers: st.movers.length };
  });
  ok(lightDiff.same === 0 && lightDiff.r > 0 && lightDiff.r > lightDiff.g, 'Crimson changes the balls\' light (red most), and back to Default it is pixel-identical: ' + JSON.stringify(lightDiff));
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
    S.unlocked = 14; S.stars = {}; out.aura = clear(14); // 3-5 opens Ice
    return out;
  });
  ok(notes.prog.includes("완벽 스킨 '혜성' 49/50"), 'first 3 stars in a block: progress note: ' + notes.prog);
  ok(!notes.again.includes('완벽'), 'replaying a 3-star level adds no note: ' + notes.again);
  ok(notes.last.includes('완벽! 11~20스테이지') && notes.last.includes('혜성') && notes.comet, 'last level of the block: unlock note: ' + notes.last);
  ok(!notes.last.includes('새 공 스킨'), 'the plain new-skin note does not double it');
  ok(notes.two.includes("'별빛' 1/50"), 'a block with no 3-star levels yet counts from 1: ' + notes.two);
  ok(!notes.late.includes('완벽'), 'past stage 40: no perfect-skin note: ' + notes.late);
  ok(notes.last.includes('(작업실)') && !JSON.stringify(notes).includes('설정'), 'notes point to the workshop, not settings');
  ok(notes.aura.includes('새 공 오라 (작업실 · 스킨)'), 'a cleared level that opens an aura says so: ' + notes.aura);
  await p.close();
  // ---- every skin draws a big volley; nothing new sparkles while paused ----
  // (the copies are plain balls: a random start card can make the first ball iron, which draws as steel whatever the skin)
  p = await open({ ...SAVE0, stars: Object.fromEntries([...Array(200)].map((_, g) => [g, 3])) });
  for (const sk of ['starlight', 'comet', 'galaxy', 'nova']) {
    const r = await p.evaluate(sk => {
      const B = window.__bm, G = B.geo; B.save.skin = sk; B.save.aura = { starlight: 'rainbow', comet: 'flame', galaxy: 'aurora', nova: 'stage' }[sk]; B.newRun(null, 120); const st = B.state; while (st.phase === 'levelup') B.pick(0);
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
    ok(r.fx && (!wantParts || r.parts > 10) && !r.grew, `${sk} (+ ${{ starlight: 'rainbow', comet: 'flame', galaxy: 'aurora', nova: 'stage' }[sk]} aura): draws ${r.movers} balls (fx ${r.fx}, sparkles ${r.parts}, none new while paused: ${!r.grew}) ${r.log}`);
  }
  await p.close();
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`${n - fails}/${n} skin checks passed`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
