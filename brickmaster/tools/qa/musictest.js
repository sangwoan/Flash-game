// v3.32 zone music: which track plays where (home, levels, zones, endless), no restart between levels of one zone,
// boss mode while a boss is out, the dips (pause, home, results), sound off and the music slider (silence stops the
// synthesis), leaving the app (suspend, resume), main-thread stalls (a short one leaves no gap, a long one skips
// quietly without a burst), sound effects in the key, lite mode on low graphics, the two sliders, and no page errors.
// Runs in real time with sound (autoplay allowed), about a minute.
// Usage: node tools/qa/musictest.js tools/qa/out/game.html
const { chromium } = require('playwright'), path = require('path');
const PAGE = process.argv[2];
const SAVE0 = { layout: 2, gold: 0, unlocked: 30, tips: { line: 5 }, settings: { sound: true, vibe: false, lang: 'ko' } };
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } else if (process.env.V) console.log('ok  ', msg); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errs = [];
  const open = async (save, vp = { width: 390, height: 844 }) => {
    const p = await b.newPage({ viewport: vp }); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('brickmaster.save.v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(save));
    await p.goto('file://' + path.resolve(PAGE)); await p.waitForTimeout(600); return p;
  };
  let p = await open(SAVE0);
  const M = () => p.evaluate(() => window.__bm.music());
  const wait = ms => p.waitForTimeout(ms);
  // ---- nothing before the first tap; the home screen's track (the next level's zone) after it ----
  let m = await M();
  ok(m.id === null && m.ac === null, `silent before the first tap (${m.id}, ${m.ac})`);
  ok(await p.evaluate(() => window.__bm.save.settings.music) === 0.6, 'music volume defaults to 60%');
  await p.mouse.click(195, 700); await wait(700);
  m = await M();
  ok(m.ac === 'running' && m.id === 'blue' && m.track === 'blue', `first tap starts the next level's zone track: blue for 7-1 (${m.ac}, ${m.id})`);
  ok(m.duck === 0.7, `home screen dips the music to 0.7 (${m.duck})`);
  ok(Math.abs(m.gain - 0.4 * 0.36) < 1e-6, `music gain = 0.4 x 0.6^2 (${m.gain})`);
  const starts0 = m.starts;
  // ---- levels of one zone carry on; a new zone fades over ----
  await p.evaluate(() => window.__bm.start(30)); await wait(900);
  m = await M(); ok(m.id === 'blue' && m.starts === starts0, `starting 7-1 keeps the home track playing, no restart (starts ${starts0} -> ${m.starts})`);
  ok(m.duck === 1, `in play the music is at full level (${m.duck}, phase ${await p.evaluate(() => window.__bm.state.phase)})`);
  await p.evaluate(() => window.__bm.start(31)); await wait(500);
  await p.evaluate(() => window.__bm.start(31)); await wait(500); // restart the same level
  m = await M(); ok(m.id === 'blue' && m.starts === starts0, `next level and a restart in the same zone: still no restart (${m.starts})`);
  ok(m.sec !== 'I' || m.bar > 0, `the song has moved on past the intro (${m.sec} bar ${m.bar})`);
  await p.evaluate(() => window.__bm.start(60)); await wait(900);
  m = await M(); ok(m.id === 'inferno' && m.starts === starts0 + 1, `13-1 is zone 3: inferno, one new start (${m.id}, ${m.starts})`);
  // ---- pause dips, resume restores ----
  await p.evaluate(() => { const S = window.__bm.state; S.phase = 'aim'; }); await wait(100);
  await p.evaluate(() => document.getElementById('pauseBtn').click()); await wait(300);
  m = await M(); ok(m.duck === 0.4, `pause menu dips the music to 0.4 (${m.duck})`);
  await p.evaluate(() => document.getElementById('resume').click()); await wait(300);
  m = await M(); ok(m.duck === 1, `resume brings it back (${m.duck})`);
  // ---- boss mode while a boss is out ----
  const bossOn = await p.evaluate(() => {
    const B = window.__bm, S = () => B.state; B.newRun(null, 60); const st = S();
    st.pendingLevels = 0; st.phase = 'aim'; st.bossIdx = 0; st.nextBossTurn = st.turn + 1;
    let t = 0; B.shoot(-2.2); while (S().phase !== 'aim' && S().phase !== 'over' && S().phase !== 'dying' && t++ < 200000) { if (S().phase === 'levelup') B.pick(0); else B.tick(2, 1 / 30); }
    return !!S().bricks.find(x => !x.dead && x.type === 'boss');
  });
  await wait(2800); // the switch lands on the next bar
  m = await M(); ok(bossOn && m.boss === true && m.boss === true && (await p.evaluate(() => window.__bm.BGM.stats().boss)), `a boss on the field turns on boss mode (spawned ${bossOn}, glue ${m.boss})`);
  await p.evaluate(() => { const B = window.__bm; for (const x of B.state.bricks) if (!x.dead && x.type === 'boss') B.hit(x, 1e300); });
  await wait(2800);
  m = await M(); ok(m.boss === false && !(await p.evaluate(() => window.__bm.BGM.stats().boss)), `the boss gone, boss mode ends at the next bar (${m.boss})`);
  // ---- leaving the app: suspend; coming back: resume ----
  await p.evaluate(() => window.__bmPause()); await wait(300);
  m = await M(); ok(m.ac === 'suspended' && (await p.evaluate(() => window.__bm.state.phase)) === 'paused', `the app's pause hook pauses the run and suspends all sound (${m.ac})`);
  await p.mouse.click(30, 30); await wait(300);
  m = await M(); ok(m.ac === 'running', `the next tap resumes the sound (${m.ac})`);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(300);
  m = await M(); ok(m.ac === 'suspended', `a hidden tab suspends the sound (${m.ac})`);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(300);
  m = await M(); ok(m.ac === 'running', `visible again: resumed without a tap (${m.ac})`);
  await p.evaluate(() => document.getElementById('resume').click()); await wait(200);
  // ---- sound off, the music slider ----
  await p.evaluate(() => window.__bm.toggleOption('sound')); await wait(300);
  m = await M(); ok(m.id === null && !(await p.evaluate(() => window.__bm.BGM.playing)) && m.gain === 0, `sound off stops the music (${m.id}, ${m.gain})`);
  await p.evaluate(() => window.__bm.toggleOption('sound')); await wait(300);
  m = await M(); ok(m.id === 'inferno' && (await p.evaluate(() => window.__bm.BGM.playing)), `sound on: back (${m.id})`);
  await p.evaluate(() => window.__bm.setVolume(0, 'music')); await wait(300);
  m = await M(); ok(m.id === null && !(await p.evaluate(() => window.__bm.BGM.playing)), `music at 0% stops the synthesis (${m.id})`);
  await p.evaluate(() => window.__bm.setVolume(0.6, 'music')); await p.evaluate(() => window.__bm.setVolume(0, 'vol')); await wait(300);
  m = await M(); ok(m.id === 'inferno' && m.gain > 0, `music back at 60%; effects at 0 leave it alone (${m.id}, ${m.gain})`);
  await p.evaluate(() => window.__bm.setVolume(0.8, 'vol'));
  // ---- main-thread stalls: 250 ms leaves no gap; 900 ms skips quietly (no burst of late notes) ----
  const stall = async ms => p.evaluate(async ms => {
    const B = window.__bm, ac = B.BGM.ctx, an = ac.createAnalyser(); an.fftSize = 32768; B.musicNode().connect(an);
    await new Promise(r => setTimeout(r, 900)); // fill the window with normal music first
    const peak0 = (() => { const d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d); let pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x)); return pk; })();
    const sk0 = B.BGM.stats().skipped, t0 = performance.now(); while (performance.now() - t0 < ms) { /* a frozen main thread */ }
    await new Promise(r => setTimeout(r, 120));
    const d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d);
    let run = 0, worst = 0, pk = 0; for (const x of d) { pk = Math.max(pk, Math.abs(x)); if (Math.abs(x) < 1e-4) { run++; worst = Math.max(worst, run); } else run = 0; }
    an.disconnect(); return { gapMs: Math.round(worst / ac.sampleRate * 1000), skipped: B.BGM.stats().skipped - sk0, peak0: +peak0.toFixed(3), peak: +pk.toFixed(3), ahead: B.BGM.stats().ahead };
  }, ms);
  let st = await stall(250);
  ok(st.gapMs < 15 && st.skipped === 0, `a 250 ms stall: no gap, nothing skipped (${JSON.stringify(st)})`);
  st = await stall(900);
  ok(st.skipped === 1 && st.peak < st.peak0 * 1.6 + 0.02 && st.ahead > 0.1, `a 900 ms stall: skipped quietly once, no burst, queue refilled (${JSON.stringify(st)})`);
  // ---- endless: the zone of the level reached ----
  await p.evaluate(() => { document.getElementById('pause').hidden = true; window.__bm.state.phase = 'title'; document.getElementById('endless').click(); }); await wait(700);
  m = await M(); ok(m.id === 'dawn', `endless level 1 plays zone 1 (${m.id})`);
  await p.evaluate(() => { window.__bm.state.world = 5; }); await wait(400);
  m = await M(); ok(m.id === 'blue', `endless level 6 moves to zone 2 (${m.id})`);
  // ---- sound effects in the key of the zone's track ----
  const key = await p.evaluate(async () => {
    const B = window.__bm, out = [], PEN = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10]], MAJ = [0, 2, 4, 5, 7, 9, 11];
    const pc = f => ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12;
    for (let z = 0; z < 8; z++) {
      B.newRun(null, z * 25); const T = B.musicTrack(), sc = PEN[T.minor ? 1 : 0].map(i => (i + T.tonic) % 12);
      let inKey = true, up = true, last = 0;
      for (let i = 0; i < 60; i++) if (!sc.includes(pc(B.keyNear(150 + Math.random() * 4000)))) inKey = false;
      for (let i = 0; i < 12; i++) { const f = B.keyLadder(i, 330); if (!(f > last) || !sc.includes(pc(f))) up = false; last = f; }
      const rel = (T.tonic + (T.minor ? 3 : 0)) % 12, fan = [523, 659, 784, 1046, 1318, 1568, 988, 1175, 1760, 392, 330, 262].every(f => MAJ.map(i => (i + rel) % 12).includes(pc(f * B.keyShift())));
      out.push({ id: T.id, inKey, up, fan });
    }
    return out;
  });
  ok(key.length === 8 && key.every(k => k.inKey), 'keyNear: every pitch lands on the zone key\'s pentatonic scale ' + key.filter(k => !k.inKey).map(k => k.id));
  ok(key.every(k => k.up), 'keyLadder climbs the scale step by step ' + key.filter(k => !k.up).map(k => k.id));
  ok(key.every(k => k.fan), 'fanfares move into the key (its major or relative major) ' + key.filter(k => !k.fan).map(k => k.id));
  await p.evaluate(() => { const B = window.__bm; B.newRun(null, 30); B.state.phase = 'aim'; }); await wait(1200);
  const chord = await p.evaluate(() => {
    const B = window.__bm, ch = B.BGM.chord(); if (!ch) return null; const pcs = ch.iv.map(i => (ch.root + i) % 12), pc = f => ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12;
    let all = true; for (let i = 0; i < 40; i++) if (!pcs.includes(pc(B.chordNear(260 + Math.random() * 80)))) all = false;
    return { sym: ch.sym, all };
  });
  ok(chord && chord.all, `hits play a note of the chord sounding now (${chord && chord.sym})`);
  // ---- lite mode with the low graphics level ----
  await p.evaluate(() => { const B = window.__bm; B.save.settings.gfx = 'low'; B.applyGfx(); }); await wait(300);
  ok(await p.evaluate(() => window.__bm.BGM.lite), 'low graphics: the music goes lite');
  await p.evaluate(() => { const B = window.__bm; B.save.settings.gfx = 'high'; B.applyGfx(); }); await wait(300);
  ok(!(await p.evaluate(() => window.__bm.BGM.lite)), 'high graphics: full voices');
  // ---- the two sliders (settings): labels, values, dragging the music one saves it ----
  await p.evaluate(() => { const B = window.__bm; B.state.phase = 'title'; document.getElementById('titleSettings').click(); }); await wait(400);
  const ui = await p.evaluate(() => [...document.querySelectorAll('#settings .vol')].map(el => ({ k: el.dataset.k || 'vol', label: el.querySelector('.volL').textContent, v: el.querySelector('.volV').textContent, aria: el.getAttribute('aria-label') })));
  ok(ui.length === 2 && ui[0].label === '효과음' && ui[1].label === '음악' && ui[0].v === '80%' && ui[1].v === '60%', 'settings: effects 80% and music 60% sliders ' + JSON.stringify(ui));
  const box = await p.evaluate(() => { const r = document.querySelector('#settings .vol[data-k="music"] .volT').getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width }; });
  await p.mouse.move(box.x + box.w * 0.5, box.y); await p.mouse.down(); await p.mouse.move(box.x + box.w * 0.3, box.y, { steps: 4 }); await p.mouse.up(); await wait(200);
  const dragged = await p.evaluate(() => [window.__bm.save.settings.music, JSON.parse(localStorage.getItem('brickmaster.save.v1')).settings.music, window.__bm.save.settings.vol]);
  ok(dragged[0] === 0.3 && dragged[1] === 0.3 && dragged[2] === 0.8, `dragging the music slider to 30% sets and saves it, effects untouched (${dragged})`);
  const aligned = await p.evaluate(() => { const t = [...document.querySelectorAll('#settings .vol .volT')].map(x => x.getBoundingClientRect()); return Math.abs(t[0].left - t[1].left) < 1 && Math.abs(t[0].width - t[1].width) < 1; });
  ok(aligned, 'the two bars line up');
  await p.evaluate(() => document.querySelector('#settings .optLang').click()); await wait(200);
  const en = await p.evaluate(() => [...document.querySelectorAll('#settings .vol .volL')].map(x => x.textContent));
  ok(en.join() === 'Effects,Music', 'English labels: ' + en);
  await p.close();
  // ---- an old save without a music setting gets the default; sound off saved: no music at all ----
  p = await open({ ...SAVE0, settings: { sound: false, vibe: false, lang: 'ko', vol: 0.5 } });
  await p.mouse.click(195, 700); await wait(500);
  m = await M(); ok(m.id === null && (await p.evaluate(() => window.__bm.save.settings.music)) === 0.6, `old save: music 60% by default; sound off: nothing plays (${m.id})`);
  await p.close();
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`musictest: ${n - fails}/${n} passed`); await b.close(); process.exit(fails ? 1 : 0);
})();
