// node audit.js [ids] [--stems] [--bars N] [--boss]: long renders for the listening audit, raw 16-bit stereo PCM in out/audit/
require('./engine').write();
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const args = process.argv.slice(2), stems = args.includes('--stems'), boss = args.includes('--boss');
const bi = args.indexOf('--bars'), bars = bi >= 0 ? +args[bi + 1] : (stems ? 32 : 60);
const ids = (args.find(a => !a.startsWith('--') && isNaN(+a)) || 'dawn,blue,inferno,aurora,cosmos,jungle,city,legends').split(',');
const DIR = path.join(__dirname, 'out', 'audit'); fs.mkdirSync(DIR, { recursive: true });
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('saveChunk', (name, b64, first) => { const f = path.join(DIR, name + '.pcm'); (first ? fs.writeFileSync : fs.appendFileSync)(f, Buffer.from(b64, 'base64')); });
  await p.goto('file://' + path.resolve(__dirname, 'audit.html'));
  const meta = {};
  for (const id of ids) {
    const name = id + (stems ? '-tonal' : '') + (boss ? '-boss' : '');
    const r = await p.evaluate(([id, o]) => window.renderLong(id, o), [id, { bars, boss, name, solo: stems ? ['lead', 'harm', 'arp', 'bass', 'pad', 'stab', 'tick'] : null }]);
    meta[name] = { ...r, bars }; console.log(JSON.stringify(meta[name]));
  }
  const mf = path.join(DIR, 'meta.json'), old = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf)) : {};
  fs.writeFileSync(mf, JSON.stringify({ ...old, ...meta }, null, 1));
  console.log('errors', errs); await b.close();
})();
