// Trick-shot levels: every layout still opens with its known solution angle, and the aim guide is short on every
// trick level but the first (3-5), without a bounce. Usage: node tools/qa/tricktest.js tools/qa/out/game.html
// (a plain build: node tools/qa/custombuild.js tools/qa/out/game.html <empty patch file>)
const { chromium } = require('playwright'), path = require('path');
const PAGE = process.argv[2];
// stage (1-based) of each trick level and the solution angle noted next to its layout in 35-stages.js
const T = [[3, -79.6], [7, -121.6], [10, -39.2], [14, -65.9], [18, -117.4], [21, -96.3], [25, -57.4], [28, -139.7], [32, -115.3], [35, -64.0], [39, -129.1]];
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('brickmaster.save.v1', JSON.stringify({ layout: 2, gold: 0, unlocked: 200, tips: { line: 5 }, settings: { sound: false, vibe: false, lang: 'ko' } })); });
  await p.goto('file://' + path.resolve(PAGE)); await p.waitForTimeout(700);
  let fails = 0;
  for (const [st, deg] of T) {
    const g = (st - 1) * 5 + 4;
    const r = await p.evaluate(([g, deg]) => {
      const B = window.__bm; B.start(g); const S = B.state, a = deg * Math.PI / 180;
      if (!S.trick) return { err: 'not a trick level' };
      S.aim = { x: Math.cos(a), y: Math.sin(a) };
      // guide length: dots are every 16 px of travel; the hit ring and bounce trail only on the full guide
      const P = B.aimPath ? B.aimPath() : null;
      B.shoot(a); for (let i = 0; i < 2400 && !S.cleared && S.phase !== 'aim'; i++) B.tick(1);
      return { id: B.stg.id, cleared: S.cleared, got: S.trick.got, need: S.trick.need, guide: P && { pre: P.pre.length / 2, post: P.post.length / 2, hit: !!P.hit } };
    }, [g, deg]);
    const short = st !== 3, ok = r.cleared && (!r.guide || (short ? !r.guide.hit && r.guide.post === 0 && r.guide.pre <= 14 : r.guide.hit));
    if (!ok) fails++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.id || st + '-5'} ${deg}°  ${JSON.stringify(r)}`);
  }
  console.log(`${T.length} trick levels, ${fails} failed, page errors ${errs.length}`); if (errs.length) console.log(errs.slice(0, 5));
  await b.close();
})();
