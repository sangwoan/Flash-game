// node musiccost.js out/game.html: what the music costs the game (v3.32). 20 s of bot play on 13-2 (inferno, the heaviest track),
// music at 60% and off, twice each. ThreadTime is the main thread's CPU; ProcessTime adds the audio thread. v3.32 here: main thread
// +25-30 ms/s, process +140-150 ms/s (the audio rendering), no steps skipped.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const music of [0.6, 0, 0.6, 0]) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }), cdp = await p.context().newCDPSession(p); await cdp.send('Performance.enable');
    await p.addInitScript(m => localStorage.setItem('brickmaster.save.v1', JSON.stringify({ layout: 2, gold: 0, unlocked: 120, tips: { line: 5 }, meta: { power: 40, balls: 20 }, settings: { sound: true, vibe: false, lang: 'ko', music: m } })), music);
    await p.goto('file://' + path.resolve(process.argv[2])); await p.waitForTimeout(500); await p.mouse.click(195, 700); await p.waitForTimeout(300);
    await p.evaluate(() => window.__bm.start(61)); await p.waitForTimeout(1000);
    const get = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
    const m0 = await get(), t0 = Date.now();
    await p.evaluate(async () => { const B = window.__bm, S = B.state; let i = 0; const t0 = performance.now();
      while (performance.now() - t0 < 20000) { if (S.phase === 'levelup') B.pick(0); if (S.phase === 'aim') B.shoot(-Math.PI / 2 + Math.sin(i++ * 1.7) * 1.1); await new Promise(r => setTimeout(r, 200)); } });
    const m1 = await get(), sec = (Date.now() - t0) / 1000;
    const st = await p.evaluate(() => window.__bm.music());
    console.log(`music ${music}: thread ${((m1.ThreadTime - m0.ThreadTime) / sec * 1000).toFixed(1)} ms/s, process ${((m1.ProcessTime - m0.ProcessTime) / sec * 1000).toFixed(1)} ms/s, task ${((m1.TaskDuration - m0.TaskDuration) / sec * 1000).toFixed(1)} ms/s, script ${((m1.ScriptDuration - m0.ScriptDuration) / sec * 1000).toFixed(1)} ms/s, playing ${st.id}, skipped ${st.skipped}`);
    await p.close();
  }
  await b.close();
})();
