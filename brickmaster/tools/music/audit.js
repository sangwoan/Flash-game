// node audit.js [ids] [--stems] [--bars N] [--boss] [--jam] [--solo parts --tag name] [--vol v] [--set json] [--toggle bars]: renders for the
// listening audit, raw 16-bit stereo PCM in out/audit/ (--vol 0.2 keeps the master compressor out of the way: levels add up
// linearly; --set '{"blue":{"jamTrim":2}}' tries track values without editing the engine)
require('./engine').write();
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const args = process.argv.slice(2), stems = args.includes('--stems'), boss = args.includes('--boss'), jam = args.includes('--jam'); // --jam: the version without the melody (v3.33)
const bi = args.indexOf('--bars'), bars = bi >= 0 ? +args[bi + 1] : (stems ? 32 : 60);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const solo = opt('--solo'), tag = opt('--tag') || '', vol = +(opt('--vol') || 0.8), set = JSON.parse(opt('--set') || '{}');
const toggle = (opt('--toggle') || '').split(',').filter(Boolean).map(Number); // --toggle 14,30: melody on/off asked for at these bars
const VAL = ['--bars', '--solo', '--tag', '--vol', '--set', '--toggle']; // flags that take a value
const ids = (args.find((a, i) => !a.startsWith('--') && !VAL.includes(args[i - 1]) && isNaN(+a)) || 'dawn,blue,inferno,aurora,cosmos,jungle,city,legends').split(',');
const DIR = path.join(__dirname, 'out', 'audit'); fs.mkdirSync(DIR, { recursive: true });
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('saveChunk', (name, b64, first) => { const f = path.join(DIR, name + '.pcm'); (first ? fs.writeFileSync : fs.appendFileSync)(f, Buffer.from(b64, 'base64')); });
  await p.goto('file://' + path.resolve(__dirname, 'audit.html'));
  const meta = {};
  for (const id of ids) {
    const name = id + (jam ? '-jam' : '') + (stems ? '-tonal' : '') + (boss ? '-boss' : '') + (tag ? '-' + tag : '');
    const r = await p.evaluate(([id, o]) => window.renderLong(id, o), [id, { bars, boss, jam, name, vol, toggle, set: set[id] || null, solo: stems ? ['lead', 'harm', 'arp', 'bass', 'pad', 'stab', 'tick'] : solo ? solo.split(',') : null }]);
    meta[name] = { ...r, bars }; console.log(JSON.stringify(meta[name]));
  }
  const mf = path.join(DIR, 'meta.json'), old = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf)) : {}; // read late: renders run side by side
  fs.writeFileSync(mf, JSON.stringify({ ...old, ...meta }, null, 1));
  console.log('errors', errs); await b.close();
})();
