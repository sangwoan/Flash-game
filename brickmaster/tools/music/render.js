// node render.js [ids] [--wav] [--boss] [--bars N]: render tracks offline in Chromium, print stats, save WAVs
require('./engine').write();
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const args = process.argv.slice(2), wav = args.includes('--wav'), boss = args.includes('--boss');
const bi = args.indexOf('--bars'), bars = bi >= 0 ? +args[bi + 1] : 32;
const ids = (args.find(a => !a.startsWith('--') && isNaN(+a)) || 'dawn,blue,inferno,aurora,cosmos,jungle,city,legends').split(',');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.resolve(__dirname, 'render.html'));
  for (const id of ids) {
    const r = await p.evaluate(([id, o]) => window.renderTrack(id, o), [id, { wav, boss, bars }]);
    if (r.wav) { fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', `${id}${boss ? '-boss' : ''}.wav`), Buffer.from(r.wav, 'base64')); delete r.wav; }
    console.log(JSON.stringify(r));
  }
  console.log('errors', errs.slice(0, 5)); await b.close();
})();
