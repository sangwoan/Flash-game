// node musicsoak.js out/game.html [minutes=6] [jam|flip]: long listening in play (v3.32). The bot plays with the music on and the level
// moves to another zone every 75 s (crossfades). Every 15 s: live audio nodes (Chrome's AudioHandlers counter), JS heap,
// skipped steps, how far ahead the queue is. Fails if audio nodes or the heap keep growing, if a step is skipped, or if the
// queue runs short. v3.33: jam = the melody off all along (the version without it), flip = melody on/off every 40 s.
const { chromium } = require('playwright'), path = require('path');
const MIN = +(process.argv[3] || 6), MODE = process.argv[4] || 'song';
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }), cdp = await p.context().newCDPSession(p), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await cdp.send('Performance.enable');
  await p.addInitScript(mel => localStorage.setItem('brickmaster.save.v1', JSON.stringify({ layout: 2, gold: 0, unlocked: 200, tips: { line: 5 }, meta: { power: 40, balls: 20 }, settings: { sound: true, vibe: false, lang: 'ko', music: 0.6, melody: mel } })), MODE !== 'jam');
  await p.goto('file://' + path.resolve(process.argv[2])); await p.waitForTimeout(500); await p.mouse.click(195, 700); await p.waitForTimeout(300);
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const levels = [2, 31, 61, 81, 106, 131, 156, 181, 12, 46], rows = [];
  let li = 0, minAhead = 9, bossSeen = 0, flips = 0, t0 = Date.now(); const forms = {};
  // every run (and every restart) brings its first boss out on turn 3, so boss mode switches on and off during the soak
  await p.evaluate(() => { window.__go = g => { const B = window.__bm; B.start(g); const S = B.state; S.nextBossTurn = S.turn + 2; }; });
  await p.evaluate(g => window.__go(g), levels[0]);
  // the bot: shoot when aiming, pick a card on level-up, restart the same level when a run ends
  await p.evaluate(() => { const B = window.__bm; let i = 0; window.__bot = setInterval(() => { try {
    const S = B.state; // every tick: start() makes a new state object
    if (S.phase === 'levelup') B.pick(0); else if (S.phase === 'aim') { B.shoot(-Math.PI / 2 + Math.sin(i++ * 1.7) * 1.1); window.__shots = (window.__shots || 0) + 1; }
    else if (S.phase === 'over') window.__go(window.__lvl); } catch (e) {} }, 250); }, null);
  await p.evaluate(g => { window.__lvl = g; }, levels[0]);
  for (let s = 15; s <= MIN * 60; s += 15) {
    // check the queue several times between samples
    for (let k = 0; k < 15; k++) { await p.waitForTimeout(1000); const q = await p.evaluate(() => window.__bm.music()); if (q.ahead < minAhead) minAhead = q.ahead; if (q.boss) bossSeen++; forms[q.form] = (forms[q.form] || 0) + 1; }
    if (MODE === 'flip' && s % 45 === 0) { await p.evaluate(() => window.__bm.toggleOption('melody')); flips++; }
    if (s % 75 === 0) { li = (li + 1) % levels.length; await p.evaluate(g => { window.__lvl = g; window.__go(g); }, levels[li]); }
    await p.evaluate(() => window.gc && window.gc());
    const m = await metrics(), mu = await p.evaluate(() => window.__bm.music());
    rows.push({ s, shots: await p.evaluate(() => window.__shots || 0), audio: m.AudioHandlers, heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), track: mu.id, form: mu.form, scene: mu.scene, boss: mu.boss, starts: mu.starts, skipped: mu.skipped, ahead: mu.ahead, phase: await p.evaluate(() => window.__bm.state.phase) });
    console.log(JSON.stringify(rows[rows.length - 1]));
  }
  await p.evaluate(() => clearInterval(window.__bot));
  // growth: the last third against the first third (after the first minute)
  // medians: a sample can land on a burst of effects (a multi-break, the end of a run: hundreds of short-lived nodes)
  const late = rows.filter(r => r.s > MIN * 40), early = rows.filter(r => r.s > 60 && r.s <= MIN * 20), avg = (a, k) => { const v = a.map(r => r[k]).sort((x, y) => x - y), h = v.length >> 1; return v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2; };
  const fails = [];
  if (avg(late, 'audio') > avg(early, 'audio') * 1.5 + 30) fails.push(`audio nodes grow: ${avg(early, 'audio').toFixed(0)} -> ${avg(late, 'audio').toFixed(0)}`);
  if (avg(late, 'heapMB') > avg(early, 'heapMB') * 1.5 + 10) fails.push(`heap grows: ${avg(early, 'heapMB').toFixed(1)} -> ${avg(late, 'heapMB').toFixed(1)} MB`);
  const sk = rows[rows.length - 1].skipped; if (sk) fails.push(`${sk} stalls skipped steps`);
  if (minAhead < 0.1) fails.push(`queue ran short: ${minAhead.toFixed(3)} s ahead`);
  const shots = rows[rows.length - 1].shots; if (shots < MIN * 20) fails.push(`the bot barely played: ${shots} volleys`);
  if (!bossSeen) fails.push('no boss came out (boss mode untested)');
  const tracks = new Set(rows.map(r => r.track)); if (tracks.size < Math.min(4, Math.floor(MIN * 60 / 75))) fails.push('zones did not change: ' + [...tracks]);
  if (MODE === 'jam' && forms.song) fails.push(`the song played ${forms.song} s with the melody off`);
  if (MODE === 'song' && forms.jam) fails.push(`the jam played ${forms.jam} s with the melody on`);
  if (MODE === 'flip' && !(forms.song > 30 && forms.jam > 30)) fails.push('flipping the melody did not play both versions: ' + JSON.stringify(forms));
  console.log(`soak ${MIN} min (${MODE}): tracks ${[...tracks].join(',')}, audio nodes max ${Math.max(...rows.map(r => r.audio))}, min queue ${minAhead.toFixed(3)} s, boss mode on ${bossSeen} of ${rows.length * 15} s, seconds per form ${JSON.stringify(forms)}${MODE === 'flip' ? ', melody flipped ' + flips + ' times' : ''}, page errors ${errs.length}`);
  console.log(fails.length || errs.length ? 'FAIL ' + fails.concat(errs).join('; ') : 'musicsoak: passed');
  await b.close();
})();
