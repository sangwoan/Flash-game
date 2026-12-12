// Google Play store graphics from the real game (v3.36): phone screenshots 1080x1920 (KO and EN),
// the 512x512 icon and the 1024x500 feature graphic, into ../play/graphics/.
//   node brickmaster/tools/qa/custombuild.js brickmaster/tools/qa/out/game.html brickmaster/tools/qa/patch-none.js
//   node brickmaster-android/tools/store-shots.js
// Uses the test page (it needs the test hooks to set up scenes). Each run looks a little different.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const PAGE = path.join(__dirname, '..', '..', 'brickmaster', 'tools', 'qa', 'out', 'game.html');
const OUT = path.join(__dirname, '..', 'play', 'graphics');
fs.mkdirSync(path.join(OUT, 'screenshots'), { recursive: true });

const stars = {}; for (let g = 0; g < 88; g++) stars[g] = g % 7 === 3 ? 2 : 3;
const SAVE = lang => ({
  layout: 2, unlocked: 88, gold: 4.2e9, stars, runs: 140, bestScore: 182400, skin: 'neon', aura: 'stage',
  cards: { meteor: true, frost: true, twin: true, void: true }, spec: 'balance',
  meta: { balls: 24, power: 40, crit: 8, speed: 6, gold: 10, start: 5, reroll: 3, bossGold: 3, amp: 2, wide: 1 },
  settings: { sound: false, vibe: false, lang, musicOn: false }, tips: { all: true },
});

(async () => {
  const b = await chromium.launch();
  for (const lang of ['ko', 'en']) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, locale: lang === 'ko' ? 'ko-KR' : 'en-US' });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(s => localStorage.setItem('brickmaster.save.v1', s), JSON.stringify(SAVE(lang)));
    await p.goto('file://' + PAGE); await p.waitForTimeout(1500);
    const shot = async name => { await p.screenshot({ path: path.join(OUT, 'screenshots', `${lang}-${name}.jpg`), type: 'jpeg', quality: 92 }); console.log(lang, name); };
    await shot('1-title');
    // a volley in full flight: many balls, skill effects on a themed stage
    for (const [g, name, k] of [[61, '2-volley', ['fire', 'chain', 'split', 'acid']], [86, '3-volley', ['meteor', 'iron', 'pierce', 'bounce']]]) {
      await p.evaluate(g => window.__bm.start(g), g); // the real level start (title hidden, banners)
      for (let i = 0; i < 12 && await p.evaluate(() => window.__bm.state.phase !== 'aim'); i++) {
        await p.evaluate(() => window.__bm.pick(0)); await p.waitForTimeout(500);
      }
      await p.evaluate(k => { for (let i = 0; i < 3; i++) for (const c of k) window.__bm.give(c); }, k);
      await p.waitForTimeout(2600); // let the stage banner go
      await p.evaluate(() => window.__bm.shoot(-Math.PI / 2 + 0.35));
      await p.waitForTimeout(1700);
      await shot(name);
      await p.evaluate(() => { window.__bm.state.balls = []; });
    }
    // the level-up card choice
    await p.evaluate(() => { window.__bm.newRun(null, 40); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const S = window.__bm.state; S.pendingLevels = 1; S.phase = 'levelup'; });
    await p.evaluate(() => { const lv = document.getElementById('lvl'); if (lv.hidden) window.__bm.pick && 0; });
    if (await p.evaluate(() => document.getElementById('lvl').hidden)) await p.evaluate(() => window.__bm.newRun(null, 40));
    await p.waitForTimeout(900);
    if (!(await p.evaluate(() => document.getElementById('lvl').hidden))) await shot('4-cards');
    // world map and workshop, from the home screen
    await p.reload(); await p.waitForTimeout(1300);
    await p.click('#titleMap', { force: true }); await p.waitForTimeout(1400);
    await shot('5-map');
    await p.reload(); await p.waitForTimeout(1300);
    await p.click('#titleShop', { force: true }); await p.waitForTimeout(800);
    await shot('6-workshop');
    console.log(lang, 'page errors', errs.length ? errs.slice(0, 3) : 'none');
    await ctx.close();
  }

  // the store icon: the app's launcher art at 512x512, full square (Google Play rounds it)
  const icon = await b.newPage({ viewport: { width: 512, height: 512 } });
  const fg = fs.readFileSync(path.join(__dirname, '..', 'res', 'drawable-xxxhdpi', 'ic_launcher_fg.png')).toString('base64');
  const bg = fs.readFileSync(path.join(__dirname, '..', 'res', 'drawable-xxxhdpi', 'ic_launcher_bg.png')).toString('base64');
  // adaptive icon layers are 108dp with the visible part the middle 72dp: crop to that, as launchers do
  await icon.setContent(`<body style="margin:0;width:512px;height:512px;overflow:hidden;position:relative">
    <img src="data:image/png;base64,${bg}" style="position:absolute;width:768px;height:768px;left:-128px;top:-128px">
    <img src="data:image/png;base64,${fg}" style="position:absolute;width:768px;height:768px;left:-128px;top:-128px"></body>`);
  await icon.waitForTimeout(200);
  await icon.screenshot({ path: path.join(OUT, 'icon-512.png') });

  // the feature graphic: the logo and a real game frame
  const ft = await b.newPage({ viewport: { width: 1024, height: 500 } });
  const frame = fs.readFileSync(path.join(OUT, 'screenshots', 'en-2-volley.jpg')).toString('base64');
  const logo = fs.readFileSync(path.join(__dirname, '..', 'res', 'drawable-nodpi', 'splash_logo.png')).toString('base64');
  await ft.setContent(`<body style="margin:0;width:1024px;height:500px;overflow:hidden;background:#04050a;font-family:'Chakra Petch',sans-serif;position:relative">
    <link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@700&display=swap" rel="stylesheet">
    <div style="position:absolute;inset:0;background:radial-gradient(60% 90% at 75% 50%,rgba(56,242,255,.22),transparent 70%),radial-gradient(50% 70% at 15% 80%,rgba(255,61,170,.18),transparent 70%)"></div>
    <img src="data:image/jpeg;base64,${frame}" style="position:absolute;right:70px;top:-30px;width:320px;border-radius:26px;box-shadow:0 0 60px rgba(56,242,255,.45);transform:rotate(4deg)">
    <img src="data:image/png;base64,${logo}" style="position:absolute;left:70px;top:70px;width:170px">
    <div style="position:absolute;left:66px;top:262px;color:#38f2ff;font-size:62px;font-weight:700;letter-spacing:.12em;text-shadow:0 0 24px #38f2ff">BRICKMASTER</div>
    <div style="position:absolute;left:70px;top:350px;color:#c9cff0;font-size:26px;letter-spacing:.06em">Aim · Bounce · Break the neon wall</div></body>`);
  await ft.waitForTimeout(1500);
  await ft.screenshot({ path: path.join(OUT, 'feature-1024x500.png') });
  await b.close();
})();
