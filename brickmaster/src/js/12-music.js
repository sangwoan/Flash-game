// v3.32: zone music. Eight looping tracks (one per 5-stage zone), synthesized live with WebAudio: no audio files.
// The engine (BGM) is generic; the game's part (which track, boss mode, ducking, volume, effects in key) is at the end.
// tools/music has a listening page built from this file and the offline render/audit tools.

// Zone music: every 5 stages a theme, synthesized live with WebAudio (no audio files).
// A track is data: chords per bar, a lead melody (A and B), bass and arp patterns, drum lanes.
// trim sets a track's level. Without the melody (v3.33) the arp and the pad come forward (jamMix) and the track rises a little
// (jamTrim): in earphones as loud as the song, on a phone speaker 1-4 dB softer (the lead was most of what it plays; making
// that up would take a far louder pad and arp). Measured with tools/music/jamcheck.py.
// Song order: intro (4 bars), then two laps that loop: A (8) B (8) A' (8, lead + harmony, busier drums) break (4),
// G (8: A's chords, only the call phrases of the melody, the arp to the front) B A' break, and A again. About 2 minutes
// before anything repeats exactly; the G lap rests the ear from the full melody.
// Boss mode (setBoss) takes effect at the next bar: +6% tempo, 16th hats, a rolling bass, a ticking pulse, a crash.
// v3.33: a second version without the melody (setMelody(false)): the same intro, then the intro's groove in 8-bar phrases
// that keep changing (scene, chords, arp pattern), rising and falling in energy. The switch lands on the next bar.
const BGM = (() => {
  // ---------- notes and chords ----------
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('note ' + s); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], sus4: [0, 5, 7], sus2: [0, 2, 7], add9: [0, 4, 7, 14] };
  const chordOf = sym => { const m = /^([A-G][#b]?)(.*)$/.exec(sym), iv = QUAL[m[2]]; if (!iv) throw new Error('chord ' + sym); return { sym, root: midi(m[1] + '0') % 12, iv }; };
  // melody text: bars split by '|', tokens 'F#5/3' (note / length in 16ths), '-/4' rest, '~/4' holds the note before
  function parseMelody(txt) {
    return txt.split('|').map(bar => {
      const out = []; let s = 0;
      for (const tok of bar.trim().split(/\s+/)) {
        const [n, l] = tok.split('/'), len = +l;
        if (n === '~') { if (out.length) out[out.length - 1].l += len; } else if (n !== '-') out.push({ s, m: midi(n), l: len });
        s += len;
      }
      if (s !== 16) throw new Error('bar of ' + s + ' steps: ' + bar);
      return out;
    });
  }

  // ---------- the tracks ----------
  const TRACKS = [
    { id: 'dawn', trim: 0.465, jamTrim: 1.33, jamMix: { arp: 1.26, pad: 2.0 }, name: 'NEON DAWN', ko: '네온 새벽', stages: '1~5', bpm: 112, swing: 0, key: 'D major', genre: ['신스팝', '밝은 아침'],
      places: '모레인 호수 · 교토 벚꽃 · 프로방스 · 발리 · 뉴질랜드', pal: ['#00e5ff', '#ff2bd6'],
      chords: { I: 'D A Bm G', A: 'D A Bm G D A Bm G', B: 'Em G D A Em G A A', R: 'Bm G D A' },
      lead: {
        A: 'F#5/3 E5/1 F#5/2 A5/2 F#5/2 E5/2 D5/4 | E5/3 D5/1 C#5/4 A4/4 -/4 | F#5/3 E5/1 F#5/2 B5/2 A5/2 F#5/2 D5/4 | D5/2 B4/2 G4/4 A4/2 B4/2 D5/4 |'
          + 'F#5/3 E5/1 F#5/2 A5/2 F#5/2 E5/2 D5/4 | E5/3 D5/1 C#5/4 E5/2 F#5/2 E5/4 | D5/2 F#5/2 B5/4 A5/2 F#5/2 D5/4 | B4/2 D5/2 G5/4 F#5/2 E5/2 D5/2 E5/2',
        B: 'G5/3 F#5/1 E5/4 B4/4 E5/4 | D5/3 E5/1 D5/4 B4/4 G4/4 | F#5/3 G5/1 A5/4 F#5/4 D5/4 | E5/6 C#5/2 E5/8 |'
          + 'G5/3 F#5/1 E5/4 B5/4 G5/4 | B5/3 A5/1 G5/4 D5/4 B4/4 | C#5/4 E5/4 A5/4 G5/2 E5/2 | E5/8 C#5/2 D5/2 E5/4',
      },
      inst: { lead: { v: 'lead', osc: ['sawtooth', 'square'], det: 8, cut: 3100, vib: 12, g: 0.15 }, arp: { v: 'pluck', wave: 'sawtooth', cut: 3200, cut2: 500, dec: 0.2, g: 0.055 },
        bass: { wave: 'sawtooth', cut: 460, g: 0.26 }, pad: { cut: 1500, g: 0.035 } },
      bass: [[0, 0, 2], [2, 0, 2], [4, 0, 2], [6, 12, 2], [8, 0, 2], [10, 0, 2], [12, 0, 2], [14, 12, 2]],
      arp: { oct: 4, seq: [0, 1, 2, 3, 1, 2, 3, 4, 2, 3, 4, 5, 3, 2, 1, 2] },
      drums: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' },
      drumsB: { o: '......x.......x.', c: '....x.......x...' }, drumsA2: { h: 'g.x.g.x.g.x.g.x.', o: '..............x.' } },

    { id: 'blue', trim: 0.403, jamTrim: 1.28, jamMix: { arp: 1.58, pad: 2.24 }, name: 'DEEP BLUE', ko: '딥 블루', stages: '6~10', bpm: 100, swing: 0.12, key: 'F major', genre: ['트로피컬 하우스', '바다'],
      places: '몰디브 · 하롱베이 · 보라카이 · 우유니 · 노르웨이 피오르', pal: ['#00d9ff', '#7c4dff'],
      chords: { I: 'Bbmaj7 Am7 Gm7 Fmaj7', A: 'Bbmaj7 Am7 Gm7 Fmaj7 Bbmaj7 Am7 Gm7 C', B: 'Dm7 Bbmaj7 F C Dm7 Bbmaj7 Gm7 Csus4', R: 'Bbmaj7 Am7 Gm7 Csus4' },
      lead: {
        A: '-/2 D5/2 F5/2 A5/4 G5/2 F5/4 | E5/6 C5/2 E5/2 G5/2 E5/4 | -/2 D5/2 F5/2 Bb5/4 A5/2 G5/4 | A5/6 F5/2 E5/4 C5/4 |'
          + '-/2 D5/2 F5/2 A5/4 C6/2 A5/4 | G5/6 E5/2 C5/2 D5/2 E5/4 | F5/4 D5/4 Bb4/2 C5/2 D5/4 | E5/6 G5/2 C6/4 Bb5/2 A5/2',
        B: 'A5/3 A5/3 G5/2 F5/4 D5/4 | F5/3 F5/3 G5/2 A5/4 F5/4 | C6/3 A5/3 F5/2 A5/4 C6/4 | G5/6 E5/2 G5/8 |'
          + 'A5/3 A5/3 G5/2 F5/4 A5/4 | D6/3 C6/3 Bb5/2 A5/4 F5/4 | G5/3 Bb5/3 D6/2 C6/4 Bb5/4 | F5/4 G5/4 C6/8',
      },
      inst: { lead: { v: 'flute', g: 0.2 }, arp: { v: 'fm', ratio: 4, index: 1.6, mdec: 0.05, dec: 0.45, g: 0.13 },
        bass: { wave: 'triangle', cut: 900, g: 0.34, sub: 0.9 }, pad: { cut: 1100, g: 0.032 } },
      bass: [[0, 0, 3], [3, 0, 2], [6, 12, 2], [8, 0, 3], [11, 7, 2], [14, 12, 2]],
      arp: { oct: 5, steps: [0, 3, 6, 8, 11, 14], seq: [2, 1, 0, 2, 1, 3], len: 2 },
      drums: { k: 'x...x...x...x...', c: '....g.......g...', h: 'g.x.g.x.g.x.g.x.', p: '...x..x....x..x.', pt: 'rim' },
      drumsB: { o: '..x...x...x...x.', h: 'gxgxgxgxgxgxgxgx' }, drumsA2: { h: 'gxgxgxgxgxgxgxgx' } },

    { id: 'inferno', trim: 0.506, jamTrim: 1.24, jamMix: { arp: 1.26, pad: 2.0 }, name: 'INFERNO', ko: '인페르노', stages: '11~15', bpm: 128, swing: 0, key: 'A minor', genre: ['다크신스', '사막의 열기'],
      places: '사하라 · 그랜드 캐니언 · 바오밥 길 · 할레아칼라 · 에게해', pal: ['#ff6a3d', '#ffd000'],
      chords: { I: 'Am G F E', A: 'Am G F E Am G F E', B: 'F G Am Am Dm F E E', R: 'Am F E E' },
      lead: {
        A: 'A5/2 A5/1 A5/1 C6/2 B5/2 A5/2 E5/2 A5/4 | G5/2 G5/1 G5/1 B5/2 A5/2 G5/2 D5/2 G5/4 | F5/2 F5/1 F5/1 A5/2 G5/2 F5/2 C5/2 F5/4 | E5/2 F5/2 G#5/4 B5/4 G#5/4 |'
          + 'A5/2 A5/1 A5/1 C6/2 B5/2 A5/2 E5/2 A5/4 | G5/2 G5/1 G5/1 B5/2 A5/2 G5/2 D5/2 G5/4 | F5/2 A5/2 C6/2 A5/2 D6/2 C6/2 A5/2 F5/2 | G#5/4 F5/2 E5/2 D5/2 C5/2 B4/4',
        B: 'C6/4 A5/4 F5/4 A5/4 | D6/4 B5/4 G5/4 B5/4 | C6/6 B5/2 A5/4 E5/4 | A5/12 -/4 |'
          + 'D6/4 A5/2 C6/2 A5/4 F5/4 | C6/4 A5/2 C6/2 F6/4 C6/4 | B5/4 G#5/2 B5/2 E6/4 D6/4 | E5/2 F5/2 G#5/2 A5/2 B5/2 C6/2 D6/2 E6/2',
      },
      inst: { lead: { v: 'lead', osc: ['sawtooth', 'sawtooth'], det: 14, cut: 2300, vib: 8, drive: 1, g: 0.13 }, arp: { v: 'pluck', wave: 'square', cut: 2000, cut2: 400, dec: 0.12, g: 0.05 },
        bass: { wave: 'sawtooth', cut: 380, drive: 1, g: 0.24 }, pad: { cut: 900, g: 0.03 } },
      bass: [[1, 0, 1], [2, 0, 1], [3, 0, 1], [5, 0, 1], [6, 0, 1], [7, 12, 1], [9, 0, 1], [10, 0, 1], [11, 0, 1], [13, 0, 1], [14, 0, 1], [15, 12, 1]],
      arp: { oct: 4, seq: [0, 2, 3, 2, 0, 2, 3, 4, 0, 2, 3, 2, 4, 3, 2, 1], skip: ['A', 'A2'] },
      drums: { k: 'x...x...x...x...', s: '....x.......x...', h: 'xgxgxgxgxgxgxgxg', p: 'x.......x.x.....', pt: 'tom' },
      drumsB: { c: '....x.......x...', o: '..x...x...x...x.' }, drumsA2: { k: 'x...x...x...x.x.' } },

    { id: 'aurora', trim: 0.597, jamTrim: 1.08, jamMix: { arp: 1.26, pad: 1.78 }, name: 'AURORA', ko: '오로라', stages: '16~20', bpm: 120, swing: 0, key: 'E minor', genre: ['크리스털 벨', '하프타임'],
      places: '아이슬란드 오로라 · 남극 빙산 · 파타고니아 · 장가계 · 계림', pal: ['#39ff88', '#b14dff'],
      chords: { I: 'Em9 Cmaj7 G D', A: 'Em9 Cmaj7 G D Em9 Cmaj7 G D', B: 'Am7 Em7 Cmaj7 G Am7 Em7 Cmaj7 Dsus4', R: 'Cmaj7 G D Dsus4' },
      lead: {
        A: 'B5/6 A5/2 G5/4 F#5/4 | E5/8 G5/4 B5/4 | D6/6 C6/2 B5/4 G5/4 | A5/8 F#5/4 D5/4 |'
          + 'B5/6 A5/2 G5/4 B5/4 | E6/8 D6/4 B5/4 | D6/4 B5/4 G5/4 B5/4 | A5/12 F#5/4',
        B: 'C6/6 B5/2 A5/4 E5/4 | G5/6 F#5/2 E5/4 B4/4 | E5/4 G5/4 B5/4 E6/4 | D6/12 B5/4 |'
          + 'C6/6 B5/2 A5/4 C6/4 | B5/6 A5/2 G5/4 E5/4 | G5/4 E5/4 G5/4 B5/4 | A5/8 G5/4 A5/4',
      },
      inst: { lead: { v: 'fm', ratio: 3.5, index: 2.6, mdec: 0.8, dec: 1.4, g: 0.17 }, lead2: { v: 'lead', osc: ['triangle'], cut: 2400, vib: 10, g: 0.09 },
        arp: { v: 'fm', ratio: 7, index: 1.1, mdec: 0.15, dec: 0.5, g: 0.045 }, bass: { wave: 'triangle', cut: 900, g: 0.34, sub: 0 }, pad: { cut: 1800, g: 0.05 } },
      bass: [[0, 0, 10], [10, 0, 2], [12, 7, 4]],
      arp: { oct: 5, seq: [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5, 4, 3] },
      drums: { k: 'x.........x.....', s: '........x.......', h: 'x.x.x.x.x.x.xgxg', p: '..............x.', pt: 'shaker' },
      drumsB: { o: '......x.........', h: 'x.x.x.x.x.x.x.x.' }, drumsA2: { h: 'xgx.xgx.xgx.xgxg', k: 'x.........x...x.' } },

    { id: 'cosmos', trim: 0.586, jamTrim: 1.22, jamMix: { arp: 1.26, pad: 1.78 }, name: 'COSMOS', ko: '코스모스', stages: '21~25', bpm: 118, swing: 0, key: 'F minor', genre: ['신스웨이브', '우주 시퀀서'],
      places: '몽골 은하수 · 아타카마 · 와디럼 · 울루루 · 나미브', pal: ['#b14dff', '#ffd000'],
      chords: { I: 'Fm Fm Db Eb', A: 'Fm Fm Db Eb Fm Fm Db C', B: 'Bbm Fm Bbm Fm Db Eb C C', R: 'Db Eb Fm C' },
      lead: {
        A: 'C6/6 Ab5/2 F5/4 C6/4 | Eb6/6 Db6/2 C6/8 | Ab5/6 F5/2 Db5/4 F5/4 | G5/6 Bb5/2 Eb6/8 |'
          + 'C6/6 Ab5/2 F5/4 C6/4 | F6/6 Eb6/2 C6/8 | Db6/6 C6/2 Ab5/4 F5/4 | E5/6 G5/2 C6/8',
        B: 'F5/4 Db6/4 Bb5/4 F5/4 | Ab5/4 C6/4 Ab5/2 G5/2 F5/4 | Bb5/4 Db6/4 F6/4 Db6/4 | C6/12 -/4 |'
          + 'Ab5/4 F5/4 Ab5/4 Db6/4 | Bb5/4 G5/4 Bb5/4 Eb6/4 | G5/4 C6/4 E6/8 | E6/4 D6/4 C6/4 Bb5/2 G5/2',
      },
      inst: { lead: { v: 'lead', osc: ['sawtooth', 'sawtooth'], det: 10, cut: 3000, vib: 14, g: 0.14 }, arp: { v: 'pluck', wave: 'sawtooth', cut: 2600, cut2: 380, dec: 0.16, q: 7, g: 0.075 },
        bass: { wave: 'sawtooth', cut: 520, g: 0.24 }, pad: { cut: 1300, g: 0.04 } },
      bass: [[0, 0, 2], [2, 12, 2], [4, 0, 2], [6, 12, 2], [8, 0, 2], [10, 12, 2], [12, 0, 2], [14, 12, 2]],
      arp: { oct: 3, seq: [0, 3, 2, 4, 0, 3, 5, 4, 0, 3, 2, 4, 6, 5, 4, 3] },
      drums: { k: 'x.......x.....x.', s: '....x.......x...', h: 'gggxgggxgggxgggx' },
      drumsB: { k: 'x...x...x...x...' }, drumsA2: { h: 'gxgxgxgxgxgxgxgx', o: '..............x.' } },

    { id: 'jungle', trim: 0.379, jamTrim: 1.33, jamMix: { arp: 1.58, pad: 1.78 }, name: 'VERDANT', ko: '정글', stages: '26~30', bpm: 108, swing: 0.16, key: 'B minor', genre: ['트라이벌 그루브', '마림바'],
      places: '아마존 · 이구아수 폭포 · 앙코르와트 · 아레날 화산 · 케랄라', pal: ['#39ff88', '#ffd000'],
      chords: { I: 'Bm7 A Gmaj7 A', A: 'Bm7 A Gmaj7 A Bm7 A Gmaj7 F#m7', B: 'Em7 F#m7 Gmaj7 A Em7 F#m7 G A', R: 'Gmaj7 A Bm7 Bm7' },
      lead: {
        A: 'F#5/3 D5/3 B4/2 D5/3 E5/3 F#5/2 | E5/3 C#5/3 A4/2 C#5/3 D5/3 E5/2 | D5/3 B4/3 G4/2 B4/3 D5/3 F#5/2 | E5/6 F#5/2 E5/4 C#5/4 |'
          + 'F#5/3 D5/3 B4/2 D5/3 E5/3 F#5/2 | A5/3 E5/3 C#5/2 E5/3 F#5/3 A5/2 | B5/3 A5/3 F#5/2 D5/3 E5/3 F#5/2 | E5/6 C#5/2 F#5/8',
        B: 'B5/3 B5/3 A5/2 G5/3 E5/3 D5/2 | A5/3 A5/3 F#5/2 E5/3 C#5/3 E5/2 | B5/3 D6/3 B5/2 A5/3 F#5/3 D5/2 | E5/8 -/4 C#5/2 D5/2 |'
          + 'B5/3 B5/3 A5/2 G5/3 E5/3 D5/2 | C#6/3 C#6/3 A5/2 F#5/3 E5/3 C#5/2 | D6/4 B5/4 G5/4 B5/4 | C#6/4 E6/4 A5/8',
      },
      inst: { lead: { v: 'flute', g: 0.2, breath: 0.5 }, arp: { v: 'fm', ratio: 3, index: 1.3, mdec: 0.07, dec: 0.55, g: 0.12 },
        bass: { wave: 'square', cut: 520, g: 0.24 }, pad: { cut: 1000, g: 0.028 } },
      bass: [[0, 0, 3], [3, 0, 2], [6, 12, 2], [8, 0, 2], [10, 7, 2], [12, 0, 2], [14, 7, 2]],
      arp: { oct: 4, steps: [0, 2, 4, 6, 8, 10, 12, 14], seq: [0, 2, 1, 3, 2, 4, 3, 2], len: 2 },
      drums: { k: 'x.....x...x.....', s: '....x.......x...', h: 'gxggxgggxgggxggx', p: 'x..x..x...x.x...', pt: 'conga' },
      drumsB: { p: 'x..x..x.x..x.xx.' }, drumsA2: { k: 'x.....x...x...x.', o: '..............x.' } },

    { id: 'city', trim: 0.568, jamTrim: 1.33, jamMix: { arp: 1.58, pad: 1.78 }, name: 'CITY LIGHTS', ko: '시티 라이트', stages: '31~35', bpm: 116, swing: 0, key: 'Eb major', genre: ['시티팝', '퓨처 펑크'],
      places: '서울 남산 · 도쿄 타워 · 홍콩 · 뉴욕 · 두바이', pal: ['#ff2bd6', '#00e5ff'],
      chords: { I: 'Abmaj7 Bb7 Gm7 Cm7', A: 'Abmaj7 Bb7 Gm7 Cm7 Fm7 Bb7 Ebmaj7 Ebmaj7', B: 'Abmaj7 Bb7 Gm7 C7 Fm7 Gm7 Abmaj7 Bb7', R: 'Abmaj7 Gm7 Fm7 Bb7' },
      lead: {
        A: 'Eb5/2 G5/2 C6/3 Bb5/1 C6/2 Eb6/2 C6/4 | D6/3 C6/1 Bb5/4 Ab5/2 F5/2 D5/4 | F5/2 G5/2 Bb5/3 G5/1 Bb5/2 D6/2 Bb5/4 | C6/6 Bb5/2 G5/4 Eb5/4 |'
          + 'Eb5/2 F5/2 Ab5/3 F5/1 Ab5/2 C6/2 Ab5/4 | D6/3 C6/1 Bb5/4 F5/4 Ab5/4 | G5/8 Bb5/4 D6/4 | Eb6/12 -/4',
        B: 'C6/2 C6/2 -/2 C6/2 Eb6/4 C6/4 | D6/2 D6/2 -/2 D6/2 F6/4 D6/4 | Bb5/2 Bb5/2 -/2 Bb5/2 D6/4 Bb5/4 | E5/4 G5/4 Bb5/4 C6/4 |'
          + 'Ab5/2 Ab5/2 -/2 Ab5/2 C6/4 Ab5/4 | Bb5/2 Bb5/2 -/2 Bb5/2 D6/4 F6/4 | Eb6/4 C6/4 Ab5/4 G5/4 | Ab5/4 F5/4 D5/4 F5/4',
      },
      inst: { lead: { v: 'lead', osc: ['square', 'sawtooth'], det: 6, cut: 2900, vib: 10, g: 0.12 }, stab: { cut: 2200, g: 0.045 },
        arp: { v: 'fm', ratio: 1, index: 1.4, mdec: 0.35, dec: 0.6, g: 0.16 }, bass: { wave: 'square', cut: 700, pluck: 1, g: 0.22 }, pad: { cut: 1600, g: 0.03, ep: 1 } },
      bass: [[0, 0, 2], [3, 12, 1], [4, 0, 2], [6, 12, 1], [7, 0, 1], [8, 0, 2], [10, 12, 2], [12, 0, 1], [13, 0, 1], [14, 12, 2]],
      stab: [2, 6, 10, 14], arp: { oct: 4, steps: [0, 3, 6, 8, 10, 13], seq: [0, 2, 3, 1, 2, 4], len: 2, skip: ['A', 'B', 'A2'] },
      drums: { k: 'x...x...x...x...', c: '....x.......x...', h: 'gxggg.ggxgggg.gg', o: '..x...x...x...x.' },
      drumsB: { s: '....x.......x...' }, drumsA2: { h: 'gxgxgxgxgxgxgxgx' } },

    { id: 'legends', trim: 0.417, jamTrim: 1.28, jamMix: { arp: 1.26, pad: 2.24 }, name: 'LEGENDS', ko: '전설의 유산', stages: '36~40', bpm: 132, swing: 0, key: 'D minor', genre: ['에픽 오케스트라', '최종 존'],
      places: '기자 피라미드 · 페트라 · 마추픽추 · 타지마할 · 만리장성', pal: ['#ffd000', '#ff6a3d'],
      chords: { I: 'Dm Bb C A', A: 'Dm Bb C A Dm Bb Gm A', B: 'Gm Bb C Dm Gm Bb Asus4 A', R: 'Bb C Dm A' },
      lead: {
        A: 'D5/3 D5/1 A5/4 F5/3 E5/1 D5/4 | F5/3 F5/1 D6/4 Bb5/3 A5/1 Bb5/4 | E5/3 E5/1 C6/4 G5/3 F5/1 E5/4 | A5/8 C#6/4 E6/4 |'
          + 'D6/3 D6/1 A5/4 F5/3 E5/1 D5/4 | F5/3 F5/1 Bb5/4 D6/3 C6/1 Bb5/4 | G5/3 A5/1 Bb5/4 D6/4 G6/4 | E6/6 D6/2 C#6/4 A5/4',
        B: 'D6/8 Bb5/4 G5/4 | F6/8 D6/4 Bb5/4 | E6/8 G6/4 E6/4 | F6/12 E6/2 D6/2 |'
          + 'D6/8 Bb5/4 D6/4 | F6/8 Bb6/4 F6/4 | E6/8 D6/8 | C#6/8 E6/4 A6/4',
      },
      inst: { lead: { v: 'brass', g: 0.15 }, arp: { v: 'pluck', wave: 'sawtooth', cut: 1800, cut2: 420, dec: 0.14, g: 0.06 },
        bass: { wave: 'sawtooth', cut: 420, g: 0.26 }, pad: { cut: 1200, g: 0.04 } },
      bass: [[0, 0, 2], [2, 0, 2], [4, 0, 2], [6, 0, 2], [8, 0, 2], [10, 0, 2], [12, 7, 2], [14, 0, 2]],
      arp: { oct: 4, seq: [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 3, 2, 1, 2, 1] },
      drums: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', p: 'x..x..x...x.x.x.', pt: 'taiko' },
      drumsB: { c: '....x.......x...' }, drumsA2: { h: 'gxgxgxgxgxgxgxgx', k: 'x...x...x...x.xx' } },
  ];
  const SONG = [['I', 4], ['A', 8], ['B', 8], ['A2', 8], ['R', 4], ['G', 8], ['B', 8], ['A2', 8], ['R', 4]], LOOP_FROM = 1;
  for (const T of TRACKS) {
    T.ch = {}; for (const k in T.chords) T.ch[k] = T.chords[k].split(/\s+/).map(chordOf);
    T.ch.A2 = T.ch.G = T.ch.A; T.mel = { A: parseMelody(T.lead.A), B: parseMelody(T.lead.B) };
    const km = /^([A-G][#b]?) (major|minor)$/.exec(T.key); T.tonic = midi(km[1] + '0') % 12; T.minor = km[2] === 'minor';
    for (const [sec, n] of SONG) if (T.ch[sec].length !== n) throw new Error(T.id + ' ' + sec + ' has ' + T.ch[sec].length + ' bars');
  }

  // ---------- engine ----------
  let ac = null, out = null, duckG = null, an = null, noiseBuf = null, irBuf = null, ses = null, timer = 0;
  let ahead = 0.14, every = 25, skipped = 0, starts = 0, lite = false; // lite: about half the voices (slow phones) // scheduling: how far ahead notes are queued, how often the queue is topped up
  let T = null, pos = null, boss = false, bossWant = false, vol = 0.8, seed = 1, jseed = 1;
  let form = 'song', formWant = 'song'; // 'song' (with the melody) or 'jam' (without, v3.33)
  const views = []; // the bars scheduled ahead, for the page's step grid
  let solo = null; const on = k => !solo || solo.has(k); // debug: render only some parts (tests)
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const jrnd = () => ((jseed = (jseed * 48271) % 2147483647) / 2147483647); // the jam's choices (apart from the hats' rnd)
  function init(ctx, dest, opts = {}) {
    ac = ctx; out = ac.createGain(); out.gain.value = vol; duckG = ac.createGain();
    ahead = opts.ahead || 0.14; every = opts.every || 25;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.003; comp.release.value = 0.2;
    const shelf = ac.createBiquadFilter(), air = ac.createBiquadFilter(); // long listening: the top end a little softer
    shelf.type = 'highshelf'; shelf.frequency.value = 6500; shelf.gain.value = -2.5; air.type = 'lowpass'; air.frequency.value = 14000; air.Q.value = 0.5;
    let tail = out.connect(duckG).connect(shelf).connect(air).connect(comp);
    if (opts.analyser) { an = ac.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.78; tail = tail.connect(an); }
    tail.connect(dest || ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); { const d = noiseBuf.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } }
    const len = Math.floor(ac.sampleRate * 1.8); irBuf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = irBuf.getChannelData(c); let s = 11 + c * 97; for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823.5 - 1) * Math.pow(1 - i / len, 3.2) * 0.6; } }
  }
  // a session: one track's mix (parts, sidechain pump, delay, reverb) faded as a whole when the track changes
  function session() {
    const S = { gain: ac.createGain(), trim: ac.createGain() }; S.trim.gain.value = T.trim; S.gain.connect(S.trim).connect(out);
    const g = v => { const n = ac.createGain(); n.gain.value = v; return n; };
    const step = 60 / T.bpm / 4;
    S.delay = ac.createDelay(1.5); S.delay.delayTime.value = step * 3; const fb = g(0.33), dl = ac.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2600;
    S.delay.connect(dl).connect(fb).connect(S.delay); dl.connect(g(0.8)).connect(S.gain);
    S.verb = ac.createConvolver(); S.verb.buffer = irBuf; S.verb.connect(g(0.9)).connect(S.gain);
    S.pump = g(1); S.pump.connect(S.gain);
    S.part = (dry, dly, rev, pump) => { const n = g(1); n.connect(pump ? S.pump : S.gain); if (dly) n.connect(g(dly)).connect(S.delay); if (rev) n.connect(g(rev)).connect(S.verb); return n; };
    S.lead = S.part(1, 0.22, 0.18); S.harm = S.part(0.6, 0.2, 0.2); S.arp = S.part(1, 0.3, 0.15); S.pad = S.part(1, 0, 0.35, true); S.bass = S.part(1, 0, 0, true);
    S.drum = S.part(1, 0, 0.05); S.snare = S.part(1, 0, 0.22); S.fx = S.part(1, 0.2, 0.5); S.stab = S.part(1, 0.18, 0.2, true);
    return S;
  }
  // ---------- voices ----------
  const osc = (type, f, t) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; };
  const env = (g, t, a, v, d, rel) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); if (d != null) g.gain.setTargetAtTime(0, t + d, rel); };
  let curve = null; // soft clipping for the hot leads and basses; one shaper per note, the curve shared
  const drive = () => { if (!curve) { curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6); } } const w = ac.createWaveShaper(); w.curve = curve; w.oversample = lite ? 'none' : '2x'; return w; };
  function vLead(t, m, d, v, o, dest) {
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(o.cut * 0.55, t); f.frequency.linearRampToValueAtTime(o.cut, t + 0.04); f.frequency.setTargetAtTime(o.cut * 0.7, t + 0.05, 0.25);
    const os = (lite ? [(o.osc || ['sawtooth'])[0]] : o.osc || ['sawtooth']).map((tp, i) => { const x = osc(tp, hz(m), t); x.detune.value = lite ? 0 : (o.det || 0) * (i ? 1 : -1); x.connect(f); return x; });
    if (o.vib && !lite) { const l = osc('sine', 5.6, t), lg = ac.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(0, t + 0.18); lg.gain.linearRampToValueAtTime(o.vib, t + 0.45); l.connect(lg); os.forEach(x => lg.connect(x.detune)); l.start(t); l.stop(t + d + 0.32); }
    env(g, t, 0.012, v, d, 0.06);
    if (o.drive) { const pre = ac.createGain(); pre.gain.value = 1.6; f.connect(pre).connect(drive()).connect(g); } else f.connect(g);
    g.connect(dest);
    os.forEach(x => { x.start(t); x.stop(t + d + 0.34); });
  }
  function vFm(t, m, d, v, o, dest) {
    const f0 = hz(m), c = osc('sine', f0, t), md = osc('sine', f0 * o.ratio, t), mg = ac.createGain(), g = ac.createGain(), dec = Math.max(o.dec, d * 0.6);
    const kt = Math.min(1, Math.pow(900 / f0, 1.2)); // key tracking: less brightness on high notes
    mg.gain.setValueAtTime(f0 * o.index * kt, t); mg.gain.exponentialRampToValueAtTime(f0 * 0.02 * kt, t + o.mdec + 0.01);
    md.connect(mg).connect(c.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0006, t + dec);
    c.connect(g).connect(dest); c.start(t); md.start(t); c.stop(t + dec + 0.05); md.stop(t + dec + 0.05);
  }
  function vFlute(t, m, d, v, o, dest) {
    const f0 = hz(m), a = osc('sine', f0, t), b = osc('triangle', f0, t), bg = ac.createGain(), g = ac.createGain(); bg.gain.value = 0.35;
    const end = t + d + 0.38, srcs = [a, b];
    if (!lite) { // vibrato and breath noise
      const l = osc('sine', 5.2, t), lg = ac.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(9, t + 0.4); l.connect(lg); lg.connect(a.detune); lg.connect(b.detune);
      const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = f0 * 2; nf.Q.value = 3;
      ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(v * (o.breath || 0.35), t + 0.02); ng.gain.setTargetAtTime(v * 0.08, t + 0.04, 0.08); ng.gain.setTargetAtTime(0, t + d, 0.05);
      n.connect(nf).connect(ng).connect(dest); srcs.push(l, n);
    }
    a.connect(g); b.connect(bg).connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.035); g.gain.setTargetAtTime(0, t + d, 0.07); g.connect(dest);
    srcs.forEach(x => { x.start(t); x.stop(end); });
  }
  function vBrass(t, m, d, v, o, dest) {
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(2600, t + 0.07); f.frequency.setTargetAtTime(1500, t + 0.08, 0.3);
    const os = (lite ? [0, 2] : [-9, 9, 0]).map((dt, i, a) => { const sub = i === a.length - 1; const x = osc(sub ? 'square' : 'sawtooth', hz(m) / (sub ? 2 : 1), t); x.detune.value = sub ? 0 : dt; x.connect(f); return x; });
    if (!lite) { const l = osc('sine', 5, t), lg = ac.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(0, t + 0.25); lg.gain.linearRampToValueAtTime(14, t + 0.6); l.connect(lg); os.forEach(x => lg.connect(x.detune)); os.push(l); }
    env(g, t, 0.03, v, d, 0.08); f.connect(g).connect(dest);
    os.forEach(x => { x.start(t); x.stop(t + d + 0.44); });
  }
  function vPluck(t, m, d, v, o, dest) {
    const x = osc(o.wave || 'sawtooth', hz(m), t), f = ac.createBiquadFilter(), g = ac.createGain(), dec = o.dec || 0.2;
    f.type = 'lowpass'; f.Q.value = o.q || 4; f.frequency.setValueAtTime(o.cut || 3000, t); f.frequency.exponentialRampToValueAtTime(o.cut2 || 500, t + dec * 0.8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t + dec);
    x.connect(f).connect(g).connect(dest); x.start(t); x.stop(t + dec + 0.05);
  }
  const VOICE = { lead: vLead, fm: vFm, flute: vFlute, brass: vBrass, pluck: vPluck };
  const play = (o, t, m, d, v, dest) => VOICE[o.v](t, m, d, v * o.g, o, dest);
  function vBass(t, m, d, v, o, dest) {
    const f = ac.createBiquadFilter(), g = ac.createGain(), x = osc(o.wave, hz(m), t);
    f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(o.cut * (o.pluck ? 5 : 3), t); f.frequency.setTargetAtTime(o.cut, t + 0.005, o.pluck ? 0.05 : 0.09);
    x.connect(f);
    if (o.sub !== 0) { const s = osc('sine', hz(m - 12), t), sg = ac.createGain(); sg.gain.value = o.sub || 0.6; s.connect(sg).connect(g); s.start(t); s.stop(t + d + 0.3); }
    if (o.drive) { const pre = ac.createGain(); pre.gain.value = 1.4; f.connect(pre).connect(drive()).connect(g); } else f.connect(g);
    if (o.pluck) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * o.g, t + 0.004); g.gain.setTargetAtTime(v * o.g * 0.35, t + 0.01, 0.07); g.gain.setTargetAtTime(0, t + d, 0.03); }
    else env(g, t, 0.006, v * o.g, d, 0.035);
    g.connect(dest); x.start(t); x.stop(t + d + 0.3);
  }
  function vPad(t, ch, d, o, dest) {
    const rootM = 48 + ch.root, f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.value = o.cut; f.Q.value = 0.7;
    for (const i of ch.iv) {
      const n = rootM + i > 69 ? rootM + i - 12 : rootM + i;
      for (const dt of o.ep || lite ? [0] : [-9, 9]) { const x = osc(o.ep ? 'triangle' : 'sawtooth', hz(n), t); x.detune.value = dt; x.connect(f); x.start(t); x.stop(t + d + 0.9); }
    }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.ep ? 0.01 : 0.25)); if (o.ep) g.gain.setTargetAtTime(o.g * 0.4, t + 0.02, 0.4); g.gain.setTargetAtTime(0, t + d, 0.2);
    f.connect(g).connect(dest);
  }
  function vStab(t, ch, o, dest) {
    const rootM = 60 + ch.root > 66 ? 48 + ch.root : 60 + ch.root, f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(o.cut, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.16);
    for (const i of ch.iv) { if (i > 11) continue; const x = osc('sawtooth', hz(rootM + i), t); x.connect(f); x.start(t); x.stop(t + 0.25); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.2); f.connect(g).connect(dest);
  }
  function noiseHit(t, dec, v, type, freq, q, dest, start = 0) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf;
    f.type = type; f.frequency.value = freq; f.Q.value = q || 0.8;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0008, t + dec);
    s.connect(f).connect(g).connect(dest); s.start(t, start); s.stop(t + dec + 0.02);
  }
  function kick(t, v, dest) {
    const o = osc('sine', 150, t), g = ac.createGain(); o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.95, t + 0.003); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    o.connect(g).connect(dest); o.start(t); o.stop(t + 0.4); noiseHit(t, 0.012, v * 0.18, 'highpass', 2500, 0.7, dest);
    ses.pump.gain.setTargetAtTime(0.32, t, 0.004); ses.pump.gain.setTargetAtTime(1, t + 0.03, 0.09); // sidechain: pads and bass duck under the kick (no step: a step clicks)
  }
  function snare(t, v, dest) {
    noiseHit(t, 0.17, v * 0.42, 'bandpass', 1900, 0.75, dest);
    const o = osc('triangle', 200, t), g = ac.createGain(); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.3, t + 0.002); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(g).connect(dest); o.start(t); o.stop(t + 0.12);
  }
  function clap(t, v, dest) { for (let i = 0; i < 3; i++) noiseHit(t + i * 0.011, i < 2 ? 0.02 : 0.16, v * 0.32, 'bandpass', 1250, 1.1, dest, i * 0.05); }
  const hat = (t, v, open, dest) => noiseHit(t, open ? 0.24 : 0.038, v * (open ? 0.11 : 0.13), 'highpass', 7600, 0.6, dest);
  function perc(t, v, type, dest) {
    if (type === 'rim') { noiseHit(t, 0.03, v * 0.25, 'bandpass', 3200, 2, dest); const o = osc('triangle', 820, t), g = ac.createGain(); g.gain.setValueAtTime(v * 0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04); o.connect(g).connect(dest); o.start(t); o.stop(t + 0.05); return; }
    if (type === 'shaker') { noiseHit(t, 0.06, v * 0.12, 'bandpass', 6200, 2.2, dest); return; }
    const f0 = type === 'conga' ? 260 : type === 'taiko' ? 95 : 120, dec = type === 'taiko' ? 0.5 : type === 'conga' ? 0.18 : 0.3;
    const o = osc('sine', f0 * 1.5, t), g = ac.createGain(); o.frequency.exponentialRampToValueAtTime(f0, t + 0.04);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (type === 'taiko' ? 0.6 : 0.35), t + 0.003); g.gain.exponentialRampToValueAtTime(0.001, t + dec);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dec + 0.02); if (type === 'taiko') noiseHit(t, 0.08, v * 0.2, 'lowpass', 900, 0.7, dest);
  }
  const crash = (t, v, dest) => { noiseHit(t, 1.6, v * 0.16, 'highpass', 4200, 0.5, dest); noiseHit(t, 0.5, v * 0.08, 'bandpass', 2800, 0.6, dest); };
  function riser(t, dur, dest) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 2.5;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6500, t + dur);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.11, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
    s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + dur + 0.05);
  }

  // ---------- what plays in one bar ----------
  const LANES = ['k', 's', 'c', 'h', 'o', 'p'];
  const hitsOf = str => { const r = []; if (str) for (let i = 0; i < 16; i++) { const c = str[i]; if (c === 'x' || c === 'X') r.push([i, c === 'X' ? 1.15 : 1]); else if (c === 'g') r.push([i, 0.45]); } return r; };
  function drumsFor(sec, bar, n) {
    let d = { ...T.drums };
    if (sec === 'B') d = { ...d, ...T.drumsB }; else if (sec === 'A2') d = { ...d, ...T.drumsA2 }; // G keeps A's drums
    if (sec === 'I') { if (bar < 2) d = { h: d.h, p: d.p }; else if (bar === 2) d = { k: d.k, h: d.h, p: d.p }; }
    if (sec === 'R') d = { h: bar < 2 ? 'x.x.x.x.x.x.x.x.' : d.h, p: d.p, k: bar < n - 1 ? 'x...............' : 'x...x...x...x...' }; // a heartbeat kick, then four on the floor into A
    if (boss) d = { ...d, h: 'gxgxgxgxgxgxgxgx', k: (d.k || 'x...x...x...x...').slice(0, 14) + 'x.' };
    const L = {}; for (const k of LANES) L[k] = hitsOf(d[k]);
    if (bar === n - 1 && sec !== 'R') { // the last bar of a section: a snare fill over the last beat, hats out of its way
      L.h = L.h.filter(([s]) => s < 12); L.o = L.o.filter(([s]) => s < 12); L.s = L.s.filter(([s]) => s < 12).concat([[12, 0.55], [13, 0.65], [14, 0.8], [15, 0.95]]);
    }
    if (sec === 'R' && bar === n - 1) L.s = [[8, 0.35], [10, 0.45], [12, 0.55], [13, 0.65], [14, 0.8], [15, 0.95]]; // build back into A
    return L;
  }
  // cur: the section playing, { sec, n } (+ si in the song, + scene, av in a jam phrase)
  function barEvents(cur, bar) {
    if (cur.jam) return jamEvents(cur, bar);
    const sec = cur.sec, n = cur.n, ch = T.ch[sec][bar], I = T.inst, E = { sec, n, bar, ch, lead: [], harm: [], arp: [], bass: [], stab: [], tick: [] };
    Object.assign(E, drumsFor(sec, bar, n));
    const mel = sec === 'A' || sec === 'A2' ? T.mel.A[bar] : sec === 'B' ? T.mel.B[bar] : sec === 'G' && bar % 2 === 0 ? T.mel.A[bar] : null;
    if (mel) E.lead = sec === 'G' ? mel.map(e => ({ ...e, v: 0.8 })) : mel;
    if (mel && sec === 'A2') { // harmony: the nearest chord tone a third or more below each note
      const pcs = ch.iv.map(i => (ch.root + i) % 12);
      E.harm = mel.map(e => { for (let d = 3; d <= 9; d++) if (pcs.includes((e.m - d + 120) % 12)) return { ...e, m: e.m - d }; return null; }).filter(Boolean);
    }
    const bRoot = 36 + ch.root;
    if (sec === 'R') E.bass = [{ s: 0, m: bRoot, l: 8 }, { s: 8, m: bRoot + (bar % 2 ? 7 : 0), l: 8 }];
    else if (boss) E.bass = [...Array(16)].map((_, s) => ({ s, m: bRoot + (s % 4 === 2 ? 12 : 0), l: 1 }));
    else if (!(sec === 'I' && bar < 1)) E.bass = T.bass.map(([s, iv, l]) => ({ s, m: bRoot + iv, l }));
    if (T.arp && (sec === 'G' || !(T.arp.skip || []).includes(sec))) {
      const A = T.arp, base = 12 * (A.oct + 1) + ch.root, tri = ch.iv.slice(0, 3), steps = A.steps || [...Array(16).keys()];
      steps.forEach((s, i) => { const k = A.seq[i % A.seq.length], o = Math.floor(k / 3), j = ((k % 3) + 3) % 3; E.arp.push({ s, m: base + tri[j] + 12 * o, l: A.len || 1 }); });
    }
    if (T.stab && sec !== 'I') E.stab = T.stab.map(s => ({ s }));
    if (boss) E.tick = [0, 4, 8, 12].map(s => ({ s, m: 84 + ch.root }));
    return E;
  }

  // ---------- the version without the melody (v3.33) ----------
  // After the intro, 8-bar phrases. A phrase has a scene (which drums, how the bass and arp play: energy 1 to 5), a chord
  // progression of the track (A or B, or the intro's or the break's four bars twice) and one of five arp patterns. Scenes
  // follow energy waves (ARCS) picked at random one after another, so the groove keeps rising and falling; a phrase is never
  // the same as the one before. A crash marks a rise in energy, a riser leads into a jump of two levels or more.
  const SCENE = {
    float: { e: 1, ko: '잔잔', pad: 1.3, padCut: 1.2, arpEvery: 2, arpV: 0.8 }, // hats and percussion, long bass notes, arp in 8ths
    pulse: { e: 2, ko: '펄스', pad: 1.15 },                                     // kick comes in, no snare yet
    groove: { e: 3, ko: '그루브' },                                             // the A drums
    lift: { e: 4, ko: '상승' },                                                 // the B drums
    drive: { e: 5, ko: '질주', pad: 0.9 },                                      // the A' drums
  };
  const ARCS = [
    ['groove', 'lift', 'groove', 'drive', 'float'], ['pulse', 'groove', 'drive', 'lift', 'float'], ['groove', 'drive', 'lift', 'groove', 'pulse'],
    ['float', 'groove', 'lift', 'drive', 'groove', 'pulse'], ['pulse', 'lift', 'groove', 'drive', 'float'],
  ];
  const PROG = { float: ['I', 'R', 'I'], pulse: ['I', 'A', 'I'], groove: ['A', 'I', 'A'], lift: ['B', 'B', 'A'], drive: ['A', 'B', 'I'] }; // picks, weighted by repeats
  const arpVar = (seq, v) => {
    if (v === 1) return seq.slice().reverse();
    if (v === 2) { const h = seq.length >> 1; return seq.slice(h).concat(seq.slice(0, h)); }
    if (v === 3) return seq.map((k, i) => (i % 2 ? k : 0)); // a pedal on the root between the notes
    if (v === 4) { const u = [...new Set(seq)].sort((a, b) => a - b), w = u.concat(u.slice(1, -1).reverse()); return seq.map((_, i) => w[i % w.length]); } // up and down
    return seq;
  };
  const jamStart = () => ({ k: -1, arc: [], i: 0, last: null }); // the first wave is drawn too: each start opens another way
  function jamGen() { // the next phrase of the jam
    const J = pos.jam;
    if (J.i >= J.arc.length) { let k; do k = Math.floor(jrnd() * ARCS.length); while (k === J.k); J.k = k; J.arc = ARCS[k]; J.i = 0; }
    const scene = J.arc[J.i++], pr = PROG[scene], last = J.last;
    let sec = pr[Math.floor(jrnd() * pr.length)], av = Math.floor(jrnd() * 5);
    if (last && av === last.av) av = (av + 1) % 5;
    if (last && sec === last.sec && scene === last.scene) sec = sec === 'A' ? 'I' : 'A';
    return (J.last = { sec, n: 8, scene, av, jam: true });
  }
  function jamDrums(P, bar) {
    let d = { ...T.drums };
    if (P.scene === 'float') d = { h: d.h, p: d.p }; else if (P.scene === 'pulse') d = { k: d.k, h: d.h, p: d.p };
    else if (P.scene === 'lift') d = { ...d, ...T.drumsB }; else if (P.scene === 'drive') d = { ...d, ...T.drumsA2 };
    if (boss) d = { ...d, h: 'gxgxgxgxgxgxgxgx', k: (d.k || 'x...x...x...x...').slice(0, 14) + 'x.' };
    const L = {}; for (const k of LANES) L[k] = hitsOf(d[k]);
    const nx = pos && pos.jam && pos.jam.ahead;
    if (bar === P.n - 1 && nx && SCENE[nx.scene].e >= 2) { // a snare fill into the next phrase
      L.h = L.h.filter(([s]) => s < 12); L.o = L.o.filter(([s]) => s < 12); L.s = L.s.filter(([s]) => s < 12).concat([[12, 0.55], [13, 0.65], [14, 0.8], [15, 0.95]]);
    }
    return L;
  }
  function jamEvents(P, bar) {
    const sc = SCENE[P.scene], chs = T.ch[P.sec], ch = chs[bar % chs.length];
    const E = { sec: P.sec, n: P.n, bar, ch, jam: true, scene: P.scene, lead: [], harm: [], arp: [], bass: [], stab: [], tick: [] };
    Object.assign(E, jamDrums(P, bar));
    const bRoot = 36 + ch.root;
    if (boss) E.bass = [...Array(16)].map((_, s) => ({ s, m: bRoot + (s % 4 === 2 ? 12 : 0), l: 1 }));
    else if (P.scene === 'float') E.bass = [{ s: 0, m: bRoot, l: 8 }, { s: 8, m: bRoot + (bar % 2 ? 7 : 0), l: 8 }];
    else E.bass = T.bass.map(([s, iv, l]) => ({ s, m: bRoot + iv, l }));
    const A = T.arp; // the arp plays all through: without the lead it carries the tune
    if (A) {
      const base = 12 * (A.oct + 1) + ch.root, tri = ch.iv.slice(0, 3), steps = A.steps || [...Array(16).keys()], seq = arpVar(A.seq, P.av), ev = A.steps ? 1 : sc.arpEvery || 1; // an arp already sparse (steps) keeps its notes
      steps.forEach((s, i) => { if (i % ev) return; const k = seq[(i / ev) % seq.length], o = Math.floor(k / 3), j = ((k % 3) + 3) % 3; E.arp.push({ s, m: base + tri[j] + 12 * o, l: (A.len || 1) * ev, v: sc.arpV || 1 }); }); // in 8ths it walks the whole pattern at half speed
    }
    if (T.stab && sc.e >= 3) E.stab = T.stab.map(s => ({ s }));
    if (boss) E.tick = [0, 4, 8, 12].map(s => ({ s, m: 84 + ch.root }));
    return E;
  }
  // the next section in the form playing
  const songSec = si => ({ sec: SONG[si][0], n: SONG[si][1], si });
  function nextSection() {
    if (form === 'jam') { const ph = pos.jam.ahead || jamGen(); pos.jam.ahead = jamGen(); return ph; }
    const si = (pos.cur.si ?? 0) + 1; return songSec(si === SONG.length ? LOOP_FROM : si);
  }
  // the level of the form playing: without the lead the arp and the pad come forward (jamMix), the track a little (jamTrim)
  function formLevel(t) {
    if (!ses) return; const jam = form === 'jam', m = (jam && T.jamMix) || {};
    const set = (p, v) => t == null ? (p.gain.value = v) : p.gain.setTargetAtTime(v, t, 0.4);
    set(ses.trim, T.trim * (jam ? T.jamTrim || 1 : 1)); set(ses.arp, m.arp || 1); set(ses.pad, m.pad || 1);
  }
  // melody on or off asked for: at the next bar. The intro is the same in both, so it just carries on; otherwise the song
  // comes back at A, the jam starts a new wave.
  function switchForm(t) {
    form = formWant; formLevel(t);
    if (pos.cur.sec === 'I' && !pos.cur.jam) return;
    pos.bar = 0; pos.prevE = 2;
    if (form === 'jam') { pos.jam = jamStart(); pos.cur = jamGen(); pos.jam.ahead = jamGen(); } else pos.cur = songSec(LOOP_FROM);
  }

  // ---------- scheduler ----------
  const stepDur = () => 60 / (T.bpm * (boss ? 1.06 : 1)) / 4;
  function startBar(t, quiet) {
    if (bossWant !== boss) { boss = bossWant; if (ses && !quiet) crash(t, 1, ses.drum); }
    if (formWant !== form) switchForm(t);
    const cur = pos.cur, sec = cur.sec, n = cur.n;
    pos.E = barEvents(cur, pos.bar);
    const sd = stepDur(), I = T.inst;
    views.push({ t, sd, swing: T.swing, E: pos.E, boss });
    while (views.length > 6) views.shift();
    if (cur.jam && pos.bar === 0) { const e = SCENE[cur.scene].e; pos.rise = e >= 3 && e > (pos.prevE ?? 2); pos.prevE = e; }
    if (quiet) return;
    const sc = cur.jam && SCENE[cur.scene];
    if (on('pad')) vPad(t, pos.E.ch, sd * 16, sc && sc.pad ? { ...I.pad, g: I.pad.g * sc.pad, cut: I.pad.cut * (sc.padCut || 1) } : I.pad, ses.pad);
    if (cur.jam) {
      const nx = pos.jam.ahead;
      if (on('fx') && pos.bar === 0 && pos.rise) crash(t, 0.9, ses.drum);
      if (on('fx') && pos.bar === n - 1 && nx && SCENE[nx.scene].e - sc.e >= 2) riser(t, sd * 16, ses.fx);
      return;
    }
    if (on('fx') && pos.bar === 0 && (sec === 'A' || sec === 'B' || sec === 'A2' || sec === 'G')) crash(t, 0.9, ses.drum);
    if (on('fx') && sec === 'R' && pos.bar === n - 1) riser(t, sd * 16, ses.fx);
  }
  function scheduleStep(t, quiet) {
    const s = pos.step;
    if (s === 0) startBar(t, quiet);
    if (quiet) return advance();
    const E = pos.E, sd = stepDur(), tt = t + (s % 2 ? T.swing * sd : 0), I = T.inst, hv = () => 0.92 + rnd() * 0.12;
    if (on('drums')) {
      for (const [i, v] of E.k) if (i === s) kick(tt, v, ses.drum);
      for (const [i, v] of E.s) if (i === s) snare(tt, v * hv(), ses.snare);
      for (const [i, v] of E.c) if (i === s) clap(tt, v * hv(), ses.snare);
      for (const [i, v] of E.h) if (i === s) hat(tt, v * hv(), false, ses.drum);
      for (const [i, v] of E.o) if (i === s) hat(tt, v, true, ses.drum);
      for (const [i, v] of E.p) if (i === s) perc(tt, v * hv(), T.drums.pt || 'tom', ses.drum);
    }
    if (on('bass')) for (const e of E.bass) if (e.s === s) vBass(tt, e.m, e.l * sd * 0.85, 1, I.bass, ses.bass);
    if (on('arp')) for (const e of E.arp) if (e.s === s) play(I.arp, tt, e.m, e.l * sd * 0.9, (0.85 + 0.15 * (s % 4 === 0)) * (e.v || 1), ses.arp);
    if (on('lead')) for (const e of E.lead) if (e.s === s) { play(I.lead, tt, e.m, e.l * sd * 0.94, e.v || 1, ses.lead); if (I.lead2) play(I.lead2, tt, e.m, e.l * sd * 0.94, e.v || 1, ses.lead); }
    if (on('harm') && !lite) for (const e of E.harm) if (e.s === s) play(I.lead, tt, e.m, e.l * sd * 0.94, 0.55, ses.harm);
    if (on('stab')) for (const e of E.stab) if (e.s === s) vStab(tt, E.ch, I.stab, ses.stab);
    if (on('tick')) for (const e of E.tick) if (e.s === s) vPluck(tt, e.m, sd, 0.05, { wave: 'square', cut: 5000, cut2: 1500, dec: 0.07 }, ses.arp);
    return advance();
  }
  function advance() {
    const sd = stepDur(); pos.step++;
    if (pos.step === 16) { pos.step = 0; pos.bar++; if (pos.bar === pos.cur.n) { pos.bar = 0; pos.cur = nextSection(); } }
    return sd;
  }
  // Top up the queue. After a stall longer than the lookahead (a frozen main thread), the steps already late are
  // passed over quietly so the beat goes on in time instead of every missed note sounding at once.
  function pump() {
    if (!T || !pos || !ses) return;
    const now = ac.currentTime;
    if (pos.next < now - 0.02) { while (pos.next < now + 0.01) pos.next += scheduleStep(pos.next, true); skipped++; }
    while (pos.next < now + ahead) pos.next += scheduleStep(pos.next);
  }
  function stopSession(fade = 0.35) {
    if (!ses) return; const S = ses, t = ac.currentTime;
    S.gain.gain.cancelScheduledValues(t); S.gain.gain.setValueAtTime(S.gain.gain.value, t); S.gain.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => { try { S.gain.disconnect(); } catch (e) {} }, (fade + 3) * 1000);
    ses = null;
  }
  return {
    TRACKS, SONG,
    get ctx() { return ac; }, get analyser() { return an; }, get track() { return T; }, get boss() { return bossWant; }, get playing() { return !!ses; },
    init,
    // play(id): the same track already playing carries on (no restart between levels of a zone). Another track: the old one
    // fades out over o.fade s and the new one starts halfway through that fade. play(id, t) is for offline renders (no timer).
    play(id, o = {}) {
      if (typeof o === 'number') o = { at: o };
      const nt = TRACKS.find(x => x.id === id); if (!nt || !ac) return;
      if (T === nt && ses && o.at == null && !o.restart) return;
      const fade = o.fade ?? 0.35, now = ac.currentTime, t0 = o.at ?? now + (ses ? fade * 0.5 : 0);
      stopSession(fade); clearInterval(timer); timer = 0; T = nt; seed = 1; boss = bossWant; views.length = 0; starts++;
      form = formWant; jseed = 1 + ((starts * 7919) % 100000); // each start of a track takes another path through the jam
      ses = session(); ses.gain.gain.setValueAtTime(0, now); ses.gain.gain.setValueAtTime(0, t0); ses.gain.gain.linearRampToValueAtTime(1, t0 + (o.fadeIn ?? 0.05));
      formLevel();
      pos = { cur: songSec(0), bar: 0, step: 0, next: t0 + 0.06, E: null, prevE: 2, jam: jamStart() };
      if (o.at == null) { pump(); timer = setInterval(pump, every); }
    },
    // one bar's notes without playing (the page draws the chosen track while stopped)
    peek(id, sec = 'A', bar = 0, asBoss = false) { const t0 = T, b0 = boss; T = TRACKS.find(x => x.id === id); boss = asBoss; try { return barEvents({ sec, n: SONG.find(x => x[0] === sec)[1] }, bar); } finally { T = t0; boss = b0; } },
    // the jam's next phrases from a seed, without playing (tests, the page)
    jamPlan(id, count = 40, sd = 1) { const p0 = pos, j0 = jseed, t0 = T; T = TRACKS.find(x => x.id === id); jseed = sd; pos = { jam: jamStart() }; try { return [...Array(count)].map(() => ({ ...jamGen() })); } finally { pos = p0; jseed = j0; T = t0; } },
    jamEvents(id, phrase, bar = 0) { const t0 = T, b0 = boss; T = TRACKS.find(x => x.id === id); boss = false; try { return jamEvents(phrase, bar); } finally { T = t0; boss = b0; } },
    SCENE, ARCS,
    renderUntil(t) { while (pos.next < t) pos.next += scheduleStep(pos.next); }, // offline rendering
    stop(fade) { clearInterval(timer); timer = 0; stopSession(fade); T = null; pos = null; },
    setDuck(v, tc = 0.12) { if (duckG) duckG.gain.setTargetAtTime(v, ac.currentTime, tc); }, // pause menu, results
    stats() { return { skipped, starts, ahead: pos ? +(pos.next - ac.currentTime).toFixed(3) : 0, track: T && T.id, boss, form, sec: pos && pos.cur.sec, scene: pos && pos.cur.scene, bar: pos && pos.bar,
      mix: ses ? [ses.trim.gain.value, ses.arp.gain.value, ses.pad.gain.value].map(v => +v.toFixed(3)) : null }; }, // mix: the level of the form (trim, arp, pad)
    // the key of the track playing and the chord sounding now (for sound effects in tune with the music)
    key() { return T ? { tonic: T.tonic, minor: T.minor } : null; },
    chord() { if (!ac || !T) return null; const t = ac.currentTime; let c = null; for (const x of views) if (x.t <= t) c = x.E.ch; return c || (views[0] && views[0].E.ch) || null; },
    setBoss(on) { bossWant = !!on; },
    setMelody(on) { formWant = on ? 'song' : 'jam'; if (!pos) form = formWant; }, get melody() { return formWant === 'song'; }, get form() { return form; },
    setSolo(parts) { solo = parts ? new Set(parts) : null; },
    setLite(v) { lite = !!v; }, get lite() { return lite; },
    setVolume(v) { vol = v; if (out) out.gain.setTargetAtTime(v, ac.currentTime, 0.03); },
    // the bar now sounding: its events, the step under the playhead (swing ignored), its chord
    now() {
      if (!ac || !T) return null; const t = ac.currentTime; let v = null;
      for (const x of views) if (x.t <= t) v = x;
      if (!v) return null; const st = Math.min(15, Math.floor((t - v.t) / v.sd));
      return { ...v, step: st, track: T };
    },
  };
})();

// ---------- in the game (v3.32) ----------
// The zone's track starts with the first tap: the zone of the level on screen (on the home screen the next level's,
// in endless the level reached). Levels of one zone carry the music on with no restart; a new zone fades over to its
// track. Boss mode while a boss is on the field; the pause menu dips the music, home, results and a lost run a little.
// The music has its own volume (설정 · 음악). Sound off or music at 0 stops it (no synthesis while silent).
// v3.33: its own on/off (음악 ON/OFF) and the melody's (멜로디 ON/OFF: off plays the version without the melody).
// Queued 0.35 s ahead (topped up every 50 ms), so a frame that stalls the game for up to ~0.3 s does not reach the music.
const MUSIC_DEFAULT = 0.6, MUSIC_MAX = 0.4; // at 60% the music sits 3-8 dB under the effects' loud moments (their 90th percentile, measured in play)
let musicBus = null, musicId = null, musicDuck = 0, musicBossT = 0, musicBoss = false;
const musicGain = () => muted || SAVE.settings.musicOn === false ? 0 : MUSIC_MAX * Math.pow(SAVE.settings.music, 2);
// the track of the zone on screen (classic: the level's stage; endless: the level reached)
function musicTrack() {
  const s = !STG ? 0 : STG.endless ? S.world : STG.s;
  return BGM.TRACKS[Math.floor(Math.max(0, s || 0) / STAGES_PER_ZONE) % BGM.TRACKS.length];
}
function musicInit() {
  if (musicBus || !AC) return;
  try {
    musicBus = AC.createGain(); musicBus.gain.value = musicGain(); musicBus.connect(AC.destination);
    BGM.init(AC, musicBus, { ahead: 0.35, every: 50 });
  } catch (e) { musicBus = null; }
}
function applyMusicVolume() { if (musicBus) musicBus.gain.setTargetAtTime(musicGain(), AC.currentTime, 0.06); }
const MUSIC_RUN = { aim: 1, fire: 1, levelup: 1, paused: 1 };
function musicUpdate(dt) {
  if (!musicBus) return;
  if (musicGain() === 0) { if (musicId) { BGM.stop(0.25); musicId = null; } return; }
  const lite = gfxLevel >= 2; if (lite !== BGM.lite) BGM.setLite(lite); // slow phones: about half the voices
  const mel = SAVE.settings.melody !== false; if (mel !== BGM.melody) BGM.setMelody(mel); // at the next bar
  const T = musicTrack();
  if (T.id !== musicId) { BGM.play(T.id, musicId ? { fade: 1.4, fadeIn: 0.5 } : { fadeIn: 1.2 }); musicId = T.id; }
  if ((musicBossT -= dt) <= 0) { // boss mode while a boss is out (looked at 4 times a second)
    musicBossT = 0.25;
    let b = false; if (MUSIC_RUN[S.phase]) for (const x of S.bricks) if (x.type === 'boss' && !x.dead) { b = true; break; }
    if (b !== musicBoss) { musicBoss = b; BGM.setBoss(b); }
  }
  const duck = S.phase === 'paused' ? 0.4 : S.phase === 'dying' ? 0.55 : S.phase === 'title' || S.phase === 'over' ? 0.7 : 1;
  if (duck !== musicDuck) { musicDuck = duck; BGM.setDuck(duck, 0.15); }
}
// Pitched sound effects in the music's key (v3.32): the key of the zone's track, even with the music off.
// keyNear moves a pitch to the nearest note of the key's pentatonic scale; keyLadder climbs that scale (combos, acid,
// the trick vault); chordNear picks the nearest note of the chord sounding now (hits); keyShift moves a C-major fanfare
// to the key (a minor key: its relative major, the same notes).
const PENTA = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10]];
const mHz = m => 440 * Math.pow(2, (m - 69) / 12), hzM = f => 69 + 12 * Math.log2(f / 440);
let keyFor = null, keyNotes = [];
function keyScale() {
  const T = musicTrack(); if (T === keyFor) return keyNotes;
  keyFor = T; keyNotes = []; const sc = PENTA[T.minor ? 1 : 0];
  for (let m = 24; m <= 120; m++) if (sc.includes(((m - T.tonic) % 12 + 12) % 12)) keyNotes.push(m);
  return keyNotes;
}
function nearIdx(ns, m) { let j = 0; for (let i = 1; i < ns.length; i++) if (Math.abs(ns[i] - m) < Math.abs(ns[j] - m)) j = i; return j; }
const keyNear = f => { const ns = keyScale(); return mHz(ns[nearIdx(ns, hzM(f))]); };
const keyLadder = (i, f0) => { const ns = keyScale(); return mHz(ns[Math.min(ns.length - 1, nearIdx(ns, hzM(f0)) + Math.max(0, i))]); };
function chordNear(f) {
  const ch = musicId && BGM.playing ? BGM.chord() : null; if (!ch) return keyNear(f);
  const m = Math.round(hzM(f)); let best = 99;
  for (const iv of ch.iv) { let d = ((ch.root + iv - m) % 12 + 12) % 12; if (d > 6) d -= 12; if (Math.abs(d) < Math.abs(best)) best = d; }
  return mHz(m + best);
}
function keyShift() { const T = musicTrack(); let d = (T.tonic + (T.minor ? 3 : 0)) % 12; if (d > 6) d -= 12; return Math.pow(2, d / 12); }
