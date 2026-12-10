// screenshots of the preview page: at rest and playing (wide and phone), checks page errors
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errs = [];
  for (const [name, vp] of [['wide', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp }); p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(name + ' console: ' + m.text()); });
    await p.goto('file://' + path.resolve(__dirname, 'out', 'zone-music.html')); await p.waitForTimeout(900);
    await p.screenshot({ path: path.join(__dirname, 'out', `shot-${name}-rest.png`), fullPage: name === 'phone' });
    await p.click(name === 'wide' ? '.zone[data-i="6"]' : '#bigPlay'); await p.waitForTimeout(3500);
    if (name === 'wide') { await p.click('#boss'); await p.waitForTimeout(2600); }
    const st = await p.evaluate(() => ({ playing: !!BGM.track, t: BGM.ctx && BGM.ctx.currentTime, state: BGM.ctx && BGM.ctx.state, now: (() => { const v = BGM.now(); return v && { sec: v.E.sec, bar: v.E.bar, step: v.step, boss: v.boss }; })() }));
    console.log(name, JSON.stringify(st));
    await p.screenshot({ path: path.join(__dirname, 'out', `shot-${name}-play.png`) });
    await p.close();
  }
  console.log('errors', errs); await b.close();
})();
