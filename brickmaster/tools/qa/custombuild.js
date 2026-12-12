// Build a test page from brickmaster/src with text patches (never touches the repo).
// Usage: node custombuild.js out.html patches.js [srcDir]   (srcDir defaults to brickmaster/src)
// patches.js exports [[file, from, to], ...]; every `from` must occur exactly once.
const fs = require('fs'), path = require('path');
const [OUT, PATCH, SRC] = [process.argv[2], process.argv[3], process.argv[4] || path.join(__dirname, '..', '..', 'src')];
const patches = PATCH ? require(path.resolve(PATCH)) : [];
const files = {};
for (const f of fs.readdirSync(path.join(SRC, 'js')).filter(f => f.endsWith('.js')).sort()) files[f] = fs.readFileSync(path.join(SRC, 'js', f), 'utf8');
for (const [f, from, to] of patches) {
  if (f.startsWith('+')) { files[f.slice(1)] = to; continue; } // a new file
  const s = files[f]; if (s == null) throw new Error('no file ' + f);
  const n = s.split(from).length - 1; if (n !== 1) throw new Error(`patch for ${f} matched ${n} times: ${from.slice(0, 80)}`);
  files[f] = s.replace(from, () => to);
}
const raw = Object.keys(files).sort().map(f => `// ---- ${f} ----\n` + files[f]).join('\n');
// BM_MIN=1: minified like a release build (see ../../release.js) but with the test hooks kept, so every
// suite can run against the minified code too (v3.36)
(async () => {
const js = process.env.BM_MIN === '1' ? await require('../../release').minify(raw) : raw;
const out = fs.readFileSync(path.join(SRC, 'shell.html'), 'utf8').replace('/*__JS__*/', () => js);
const head = '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>html,body{margin:0}[hidden]{display:none!important}</style></head><body>';
fs.writeFileSync(OUT, head + out + '</body></html>');
console.log('built', OUT, patches.length, 'patches');
})().catch(e => { console.error(e); process.exit(1); });
