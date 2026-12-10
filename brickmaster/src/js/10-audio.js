// Chiptune blips synthesized with WebAudio. Audio starts on the first tap.
let AC = null, master = null, noiseBuf = null, muted = false;
// Volume (v3.14): the settings slider (0-1, 5% steps) sets the master gain on a perceptual curve (gain ∝ v²).
// The default 0.8 gives the old fixed gain of 0.7; 1 is a little louder.
const VOL_MAX = 1.1, VOL_DEFAULT = 0.8;
const volGain = () => VOL_MAX * Math.pow(SAVE.settings && SAVE.settings.vol != null ? SAVE.settings.vol : VOL_DEFAULT, 2);
function applyVolume() { if (AC && master) master.gain.setTargetAtTime(volGain(), AC.currentTime, 0.03); }
const lastSfx = {};
function ensureAudio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      const comp = AC.createDynamicsCompressor();
      master = AC.createGain(); master.gain.value = volGain();
      master.connect(comp).connect(AC.destination);
      noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.4, AC.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    } catch (e) { AC = null; }
    musicInit(); // v3.32: the zone music starts with the first tap
  }
  if (AC && (AC.state === 'suspended' || AC.state === 'interrupted') && !document.hidden) quietly(AC.resume());
}
const quietly = p => { if (p && p.catch) p.catch(() => {}); }; // old WebKit returns no promise
// v3.32: leaving the app or the tab stops all sound (the music would play on in the background); it comes back on
// return, or with the next tap where the browser wants a gesture first.
function audioSleep() { if (AC && AC.state === 'running') quietly(AC.suspend()); }
function audioWake() { if (AC && AC.state !== 'running' && AC.state !== 'closed' && !document.hidden) quietly(AC.resume()); }
function gate(key, ms) {
  if (!AC || muted) return false;
  const t = AC.currentTime * 1000;
  if (lastSfx[key] && t - lastSfx[key] < ms) return false;
  lastSfx[key] = t; return true;
}
function tone(f, dur, type = 'square', vol = 0.05, slide = 0, delay = 0) {
  if (!AC || muted) return;
  const t = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq = 900) {
  if (!AC || muted) return;
  const t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur);
}
const sfx = {
  // v3.32: the pitched ones are in the music's key (see 12-music.js): hits on a note of the chord now, ladders up the scale
  shoot() { if (gate('shoot', 45)) tone(keyNear(880), 0.025, 'square', 0.018); },
  hit() { if (gate('hit', 28)) tone(chordNear(260 + rnd() * 80), 0.03, 'square', 0.03); },
  steel() { if (gate('steel', 40)) tone(keyNear(1800 + rnd() * 300), 0.04, 'triangle', 0.03); },
  wall() { if (gate('wall', 60)) tone(180, 0.02, 'triangle', 0.02); },
  vault(k) { if (gate('vault', 30)) { const f = keyLadder(Math.min(k - 1, 12), 520); tone(f, 0.12, 'triangle', 0.07); tone(f * 2, 0.08, 'sine', 0.025, 0, 0.02); } },
  tink() { if (gate('tink', 55)) { const f = keyNear(2500 + rnd() * 500); tone(f, 0.06, 'triangle', 0.022); tone(f * 2, 0.03, 'sine', 0.008); } }, // a ball off a trick-level wall
  brk(c) { if (!gate('brk', 32)) return; const f = keyLadder(Math.min(c, 11), 330); tone(f, 0.09, 'triangle', 0.09); tone(f * 2, 0.05, 'square', 0.02); }, // combos climb the scale
  boom() { if (!gate('boom', 70)) return; noise(0.28, 0.22, 800); tone(120, 0.22, 'sine', 0.2, 0.35); },
  fire() { if (!gate('fire', 70)) return; noise(0.18, 0.08, 1100); tone(150, 0.16, 'sine', 0.07, 0.5); }, // 화염탄: a soft whoomp
  clang() { if (!gate('clang', 45)) return; tone(68, 0.22, 'sine', 0.26, 0.55); noise(0.07, 0.12, 2600); const f = keyNear(1180 + rnd() * 160); tone(f, 0.28, 'triangle', 0.045, 0.85); tone(f * 2, 0.12, 'square', 0.012, 0.9); }, // 철구: a thud and a ring of metal
  zap() { if (gate('zap', 60)) tone(1500, 0.09, 'sawtooth', 0.03, 0.25); },
  laser() { if (gate('laser', 50)) { tone(2200, 0.12, 'sawtooth', 0.035, 0.2); noise(0.08, 0.05, 4000); } },
  slime() { if (gate('slime', 60)) tone(200, 0.12, 'sine', 0.1, 2.2); },
  sizzle(i) { if (!gate('sizzle', 26)) return; noise(0.08, 0.045, 5200); tone(keyLadder(Math.min(i, 24) >> 1, 300), 0.07, 'sine', 0.05, 1.7); }, // acid bursts climb the scale
  orb() { if (!gate('orb', 50)) return; const k = keyShift(); tone(988 * k, 0.05, 'square', 0.04); tone(1318 * k, 0.08, 'square', 0.04, 0, 0.05); },
  lvl() { const k = keyShift(); [523, 659, 784, 1046].forEach((f, i) => tone(f * k, 0.1, 'square', 0.05, 0, i * 0.07)); },
  pick() { const k = keyShift(); tone(784 * k, 0.06, 'square', 0.05); tone(1175 * k, 0.1, 'square', 0.05, 0, 0.06); },
  crunch(n) { if (!gate('crunch', 40)) return; noise(0.12, 0.07 + Math.min(n, 10) * 0.012, 5200); tone(95, 0.12, 'sine', 0.1, 0.5); },
  slam(lv) {
    noise(0.4 + lv * 0.1, 0.22 + lv * 0.04, 1600); tone(80 - lv * 8, 0.45, 'sine', 0.3, 0.35); if (lv >= 2) tone(1400, 0.3, 'sawtooth', 0.03, 0.3, 0.05);
    if (lv >= 1) for (let i = 0; i < 2 + lv; i++) tone(keyLadder(2 * i, 659), 0.16 + lv * 0.03, 'triangle', 0.035, 0, 0.06 + i * 0.055); // a rising chime up the key, longer each tier
  },
  whoosh() { noise(0.5, 0.1, 700); tone(500, 0.5, 'sine', 0.04, 0.3); },
  hud(lv) { tone(160 + lv * 40, 0.28 + lv * 0.06, 'sawtooth', 0.02 + lv * 0.004, 5, 0); for (let i = 0; i < 3 + lv * 2; i++) tone(keyLadder((i * 7) % 5, 1700), 0.025, 'square', 0.016, 0, 0.04 + i * 0.038); }, // multi-break: a rising synth sweep and data blips
  beat() { if (!gate('beat', 300)) return; tone(62, 0.12, 'sine', 0.28); tone(55, 0.14, 'sine', 0.22, 0, 0.17); },
  tick() { if (gate('tick', 45)) tone(keyNear(1760 + rnd() * 400), 0.03, 'square', 0.02); },
  coin() { const k = keyShift(); tone(1318 * k, 0.06, 'square', 0.04); tone(1760 * k, 0.14, 'square', 0.04, 0, 0.06); },
  hurt() { tone(170, 0.35, 'sawtooth', 0.12, 0.45); noise(0.2, 0.15, 400); },
  boss() { [196, 185, 175].forEach((f, i) => tone(f, 0.18, 'sawtooth', 0.08, 0, i * 0.2)); },
  clear() { const k = keyShift(); [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f * k, 0.12, 'square', 0.05, 0, i * 0.08)); },
  spin(d) { if (!AC || muted) return; for (let t = 0, gap = 0.04; t < d; t += gap, gap *= 1.13) tone(keyNear(1400 + 700 * (t / d)), 0.022, 'square', 0.022, 0, t); }, // gamble: a ticking wheel that slows down
  jackpot() { const k = keyShift(); [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f * k, 0.14, 'square', 0.05, 0, i * 0.065)); tone(2637 * k, 0.45, 'triangle', 0.045, 0, 0.33); noise(0.25, 0.04, 7000); },
  miss() { const k = keyShift(); tone(392 * k, 0.2, 'triangle', 0.09, 0.94); tone(370 * k, 0.24, 'triangle', 0.09, 0.9, 0.2); tone(330 * k, 0.5, 'triangle', 0.1, 0.75, 0.44); }, // wah-wah-waah
  over() { const k = keyShift(); [392, 330, 262, 196].forEach((f, i) => tone(f * k, 0.22, 'triangle', 0.1, 0, i * 0.18)); },
};
let lastBuzz = 0;
function buzz(ms) {
  if (SAVE.settings && SAVE.settings.vibe === false) return;
  const t = performance.now(); if (t - lastBuzz < 70) return; lastBuzz = t;
  try {
    // inside the Expo app, native haptics (iOS has no navigator.vibrate)
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'haptic', s: ms >= 60 ? 'heavy' : ms >= 25 ? 'medium' : 'light' }));
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch (e) {}
}
