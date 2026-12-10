// node cost.js [ids] [total] [jam]: offline render time per part (16 bars of A, 3 runs, best), to see what the music costs the
// audio thread. total: the whole track, full and lite. jam (v3.33): the version without the melody, 52 bars (several scenes)
require('./engine').write();
const { chromium } = require('playwright'), path = require('path');
const ids = (process.argv[2] || 'inferno,dawn,aurora,city').split(',');
const JAM = process.argv[4] === 'jam', BARS = JAM ? 52 : 20;
const SETS = process.argv[3] === 'total' ? { all: null, lite: 'lite' } : { none: [], drums: ['drums'], bass: ['bass'], arp: ['arp'], lead: ['lead'], harm: ['harm'], pad: ['pad'], stab: ['stab'], fx: ['fx'], all: null };
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + path.resolve(__dirname, 'audit.html'));
  for (const id of ids) {
    const row = {};
    for (const [k, solo] of Object.entries(SETS)) {
      let best = 1e9;
      for (let r = 0; r < 3; r++) best = Math.min(best, await p.evaluate(async ([id, solo, jam, bars]) => {
        const T = BGM.TRACKS.find(t => t.id === id), sr = 44100, sd0 = 60 / T.bpm / 4, dur = bars * 16 * sd0, ctx = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
        BGM.init(ctx, ctx.destination); BGM.setLite(solo === 'lite'); BGM.setSolo(solo === 'lite' ? null : solo); BGM.setMelody(!jam); BGM.play(id, 0); const end = dur - 0.1, CH = 0.25; BGM.renderUntil(CH + 0.15);
        for (let t = CH; t < end; t += CH) ctx.suspend(t).then(() => { BGM.renderUntil(Math.min(end, t + CH + 0.15)); ctx.resume(); });
        const t0 = performance.now(); await ctx.startRendering(); BGM.setSolo(null); BGM.setLite(false); return (performance.now() - t0) / 1000 / dur; // seconds of work per second of music
      }, [id, solo, JAM, BARS]));
      row[k] = +(best * 100).toFixed(1);
    }
    if (row.none == null) { console.log(id, JSON.stringify(row)); continue; }
    const base = row.none; const parts = Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'none' && k !== 'all').map(([k, v]) => [k, +(v - base).toFixed(1)]));
    console.log(id, 'all', row.all + '%', 'base', base + '%', JSON.stringify(parts));
  }
  await b.close();
})();
