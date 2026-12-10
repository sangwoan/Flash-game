// harmony lint: lead notes on a beat that are not chord tones, and lead/bass semitone clashes
const src = require('./engine').source();
const BGM = new Function(src + '; return BGM;')();
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
for (const T of BGM.TRACKS) {
  const rows = [];
  for (const sec of ['A', 'B']) T.mel[sec].forEach((bar, bi) => {
    const ch = T.ch[sec][bi], pcs = ch.iv.map(i => (ch.root + i) % 12);
    for (const e of bar) {
      const pc = e.m % 12, rel = (pc - ch.root + 12) % 12;
      if (e.s % 4 === 0 && !pcs.includes(pc)) rows.push(`${sec}${bi + 1} ${ch.sym} step ${e.s}: ${NAMES[pc]} (${rel} st above root)`);
      // the bass sounding under this note (pattern relative to root, intervals 0/7/12): a semitone against it is a clash
      for (const [s, iv] of T.bass) if (s >= e.s && s < e.s + e.l) { const bpc = (ch.root + iv) % 12, d = (pc - bpc + 12) % 12; if (d === 1 || d === 11) rows.push(`${sec}${bi + 1} ${ch.sym}: lead ${NAMES[pc]} vs bass ${NAMES[bpc]} (semitone)`); }
    }
  });
  const range = []; for (const sec of ['A', 'B']) for (const bar of T.mel[sec]) for (const e of bar) range.push(e.m);
  console.log(`${T.id.padEnd(8)} lead range ${Math.min(...range)}-${Math.max(...range)}  off-chord beats: ${rows.filter(r => r.includes('step')).length}, clashes: ${rows.filter(r => r.includes('semitone')).length}`);
  for (const r of rows) console.log('   ', r);
}
