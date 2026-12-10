// node medley.js: one MP3 with each zone's A section (with its last intro bar as lead-in), then NEON DAWN switching into boss mode
require('./engine').write();
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, 'render.html'));
  const ids = await p.evaluate(() => BGM.TRACKS.map(t => [t.id, t.name, t.bpm]));
  const segs = [];
  for (const [id, name, bpm] of ids) {
    const r = await p.evaluate(([id]) => window.renderTrack(id, { wav: true, bars: 13, tail: 1 }), [id]);
    const f = path.join(OUT, `m-${id}.wav`); fs.writeFileSync(f, Buffer.from(r.wav, 'base64'));
    const bar = 16 * 60 / bpm / 4; segs.push({ f, name, from: 0.06 + 3 * bar, to: 0.06 + 12 * bar + 1.2, peak: r.peak });
  }
  // boss demo: NEON DAWN, A bars 1-4 normal, boss from A bar 5 (song bar 8) for six bars
  const [, dname, dbpm] = ids[0], r = await p.evaluate(() => window.renderTrack('dawn', { wav: true, bars: 16, tail: 1, bossAtBar: 8 }));
  const f = path.join(OUT, 'm-dawn-boss.wav'); fs.writeFileSync(f, Buffer.from(r.wav, 'base64'));
  const bar = 16 * 60 / dbpm / 4; segs.push({ f, name: dname + ' → BOSS', from: 0.06 + 3 * bar, to: 0.06 + 8 * bar + 6 * bar / 1.06 + 1.2, peak: r.peak, bossAt: 5 * bar });
  await b.close();
  // trim, fade each tail, crossfade 0.6 s
  const X = 0.6, inArgs = [], parts = []; let fl = '', t = 0; const marks = [];
  segs.forEach((s, i) => { inArgs.push('-i', s.f); parts.push(`[${i}:a]atrim=${s.from.toFixed(3)}:${s.to.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=out:st=${(s.to - s.from - 1.4).toFixed(3)}:d=1.4[s${i}]`);
    marks.push([s.name, t, s.bossAt != null ? t + s.bossAt : null]); t += s.to - s.from - X; });
  let prev = 's0'; for (let i = 1; i < segs.length; i++) { const o = i === segs.length - 1 ? 'mix' : `x${i}`; parts.push(`[${prev}][s${i}]acrossfade=d=${X}:c1=tri:c2=tri[${o}]`); prev = o; }
  const mp3 = path.join(OUT, 'brickmaster-zone-music-medley.mp3');
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...inArgs, '-filter_complex', parts.join(';'), '-map', '[mix]', '-c:a', 'libmp3lame', '-b:a', '192k', mp3]);
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  marks.forEach(([n, a, bo]) => console.log(fmt(a), n, bo != null ? `(boss on at ${fmt(bo)})` : ''));
  console.log('peaks', segs.map(s => s.peak).join(' '), 'errors', errs, 'size', fs.statSync(mp3).size);
})();
