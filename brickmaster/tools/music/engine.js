// The music engine on its own: the BGM part of src/js/12-music.js (everything above the game's part).
//   node engine.js              writes out/bgm.js, which the pages here load
//   require('./engine').write()  the same, from the other scripts (they call it first, so out/bgm.js is never stale)
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', '..', 'src', 'js', '12-music.js'), MARK = '// ---------- in the game (v3.32)';
function source() {
  const s = fs.readFileSync(SRC, 'utf8'), i = s.indexOf(MARK);
  if (i < 0) throw new Error('12-music.js: the line "' + MARK + '" that ends the engine is missing');
  return s.slice(0, i);
}
function write() { // only when changed, and whole (renamed into place): several renders may start side by side
  const out = path.join(__dirname, 'out'), f = path.join(out, 'bgm.js'), s = source(); fs.mkdirSync(out, { recursive: true });
  if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== s) { const tmp = f + '.' + process.pid; fs.writeFileSync(tmp, s); fs.renameSync(tmp, f); }
  return s.length;
}
module.exports = { source, write };
if (require.main === module) console.log('out/bgm.js', write(), 'bytes');
