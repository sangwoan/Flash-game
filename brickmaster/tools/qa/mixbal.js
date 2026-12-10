// node mixbal.js out/game.html [levels]: music against effects in real play (v3.32). A bot fires volleys on each level for 25 s;
// both buses are measured in 0.4 s windows while the balls fly. Prints the music's average and the effects' average, median and
// 90th percentile in dB. v3.32 at the default 60%: music -33..-34, effects' p90 -26..-32 (music 3-8 dB under them).
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('brickmaster.save.v1', JSON.stringify({ layout: 2, gold: 0, unlocked: 120, tips: { line: 5 }, meta: { power: 40, balls: 20 }, settings: { sound: true, vibe: false, lang: 'ko' } })));
  await p.goto('file://' + path.resolve(process.argv[2])); await p.waitForTimeout(500); await p.mouse.click(195, 700); await p.waitForTimeout(300);
  for (const g of (process.argv[3] || '22,61,103').split(',').map(Number)) {
    const r = await p.evaluate(async g => {
      const B = window.__bm, ac = B.BGM.ctx; B.start(g); const S = B.state;
      const mk = node => { const a = ac.createAnalyser(); a.fftSize = 16384; node.connect(a); return a; };
      const am = mk(B.musicNode()), as = mk(B.sfxNode()), buf = new Float32Array(16384), win = [];
      const rms = a => { a.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return 10 * Math.log10(s / buf.length + 1e-12); };
      const t0 = performance.now(); let shots = 0;
      while (performance.now() - t0 < 25000) {
        if (S.phase === 'levelup') B.pick(0);
        if (S.phase === 'aim') { B.shoot(-Math.PI / 2 + (Math.random() - 0.5) * 2.2); shots++; }
        if (S.phase === 'over' || S.phase === 'dying' || S.cleared) break;
        await new Promise(r => setTimeout(r, 371));
        win.push([rms(am), rms(as), S.phase]);
      }
      am.disconnect(); as.disconnect();
      const fire = win.filter(w => w[2] === 'fire'), pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.floor(q * (s.length - 1))].toFixed(1); };
      const m = fire.map(w => w[0]), e = fire.map(w => w[1]).filter(v => v > -80);
      const avg = a => +(10 * Math.log10(a.reduce((s, v) => s + Math.pow(10, v / 10), 0) / a.length)).toFixed(1);
      return { g, track: B.music().id, shots, windows: fire.length, music: { avg: avg(m), p50: pct(m, .5) }, sfx: { n: e.length, avg: avg(e), p50: pct(e, .5), p90: pct(e, .9) } };
    }, g);
    console.log(JSON.stringify(r));
  }
  console.log('errors', errs); await b.close();
})();
