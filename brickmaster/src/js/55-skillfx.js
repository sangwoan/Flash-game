// Skill effects (v3.17): the cards' own light, richer than a ring and a burst. One list of timed effects
// (skfx, drawn by drawSkillFx after the particles) and particle kinds of their own (ember, smoke, drop,
// chip, ice; drawn in drawParticles). Everything is capped so a busy volley stays cheap.
let skfx = [];
const FX_KEEP = { meteor: 1, vortex: 1, impact: 1 }; // the big ones get room past the cap, so a busy volley never drops them
// v3.19: each kind has its own cap too (half on lighter graphics); past it the light is skipped, never the damage
const FX_CAP = { fire: 8, zap: 10, hiss: 10, crit: 6, freeze: 8, pierce: 8, plume: 24 };
function addFx(o) {
  const cap = FX_CAP[o.k]; if (cap && fxCount(o.k) >= (bgLite ? Math.ceil(cap / 2) : cap)) return o;
  if (skfx.length < (FX_KEEP[o.k] ? 90 : 70)) skfx.push(Object.assign({ t: 0 }, o)); return o;
}
const fxCount = k => { let n = 0; for (let i = 0; i < skfx.length; i++) { const f = skfx[i]; if (f.k === k) n++; } return n; };
// the particle budget (v3.19: 480, 260 on lighter graphics; it was 700)
function partCap() { return bgLite ? 260 : 480; }
function addPart(p) { if (parts.length < partCap()) parts.push(mkPart(p)); }
const FIRE_PAL = { fire: ['#fff3c4', '#ffd166', '#ff8a3d', '#ff3d2e'], bomb: ['#fff0e0', '#ffb36b', '#ff5a3d', '#c0213a'], meteor: ['#fff6d6', '#ffcf5a', '#ff9a3d', '#ff5a2a'] };

// 화염탄, bombs, meteors: a fireball. A white-hot flash, a fireball that swells and cools through
// yellow, orange and red, flame tongues licking out, a thin shock ring; embers fly and a little smoke rises.
function fireBlastFx(x, y, rad, kind = 'fire') {
  const big = kind !== 'fire', r = rad * (big ? 0.8 : 0.7);
  addFx({ k: 'fire', x, y, r, max: big ? 0.8 : 0.6, pal: FIRE_PAL[kind], seed: rnd() * 6.283 });
  const pal = FIRE_PAL[kind], ne = big ? 14 : 6;
  for (let i = 0; i < ne; i++) { const a = rnd() * 6.283, v = 90 + rnd() * (big ? 260 : 160); addPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.4 + rnd() * 0.5, max: 0.9, size: 1.6 + rnd() * 1.8, col: pal[1 + Math.floor(rnd() * 3)], kind: 'ember', g: 220 }); }
  if (big && !bgLite && parts.length < partCap() / 2 && fxCount('fire') < 8) for (let i = 0; i < 2; i++) addPart({ x: x + (rnd() - 0.5) * r, y: y + (rnd() - 0.5) * r * 0.6, vx: (rnd() - 0.5) * 20, vy: -30 - rnd() * 30, life: 0.8 + rnd() * 0.5, max: 1.3, size: r * (0.3 + rnd() * 0.2), col: '#2a2630', kind: 'smoke', g: -10 });
}
// 철구: a heavy hit. A white-hot flash, a thick shock ring and a slower ring of dust, cracks out of the
// point of impact, hot metal sparks and chips of brick; the camera thumps and the ball glows hot.
function ironImpactFx(x, y, nx, ny) {
  addFx({ k: 'impact', x, y, max: 0.42, a: Math.atan2(ny, nx), seed: rnd() * 6.283 });
  for (let i = 0; i < 9; i++) { const a = Math.atan2(-ny, -nx) + (rnd() - 0.5) * 2.4, v = 220 + rnd() * 320; addPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + rnd() * 0.3, max: 0.55, size: 1.6 + rnd() * 1.4, col: rnd() < 0.4 ? '#ffffff' : '#ffc46b', kind: 'spark', g: 700 }); }
  for (let i = 0; i < 5; i++) { const a = rnd() * 6.283, v = 60 + rnd() * 140; addPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.5 + rnd() * 0.4, max: 0.9, size: 2 + rnd() * 2.5, col: rnd() < 0.5 ? '#9aa3b8' : '#5d6478', kind: 'chip', rot: rnd() * 6, vr: (rnd() - 0.5) * 20, g: 900 }); }
  shake(1);
}
// 부식: acid spatters where a ball hits: a green hiss flash with a ragged ring, drops and a wisp of vapour
function acidSplashFx(x, y) {
  if (fxCount('hiss') < 10) addFx({ k: 'hiss', x, y, max: 0.32, seed: rnd() * 6.283 });
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (rnd() - 0.5) * 2.8, v = 70 + rnd() * 140; addPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + rnd() * 0.35, max: 0.7, size: 1.6 + rnd() * 1.8, col: rnd() < 0.3 ? '#e4ff9a' : UPG.acid.col, kind: 'drop', g: 520 }); }
  addPart({ x, y, vx: (rnd() - 0.5) * 16, vy: -30 - rnd() * 20, life: 0.6, max: 0.6, size: 6 + rnd() * 3, col: UPG.acid.col, kind: 'fume', g: -20 });
}
// 부식 at the end of the turn: a plume of green fire rises off the brick as its acid bursts
function acidPlumeFx(x, y, w) { addFx({ k: 'plume', x, y, w, max: 0.75, seed: rnd() * 6.283, lite: bgLite || fxCount('plume') > 14 }); }
// 연쇄 번개: where a bolt lands, an electric burst
function zapHitFx(x, y) {
  addFx({ k: 'zap', x, y, max: 0.28, seed: rnd() * 6.283 });
  for (let i = 0; i < 6; i++) { const a = rnd() * 6.283, v = 160 + rnd() * 220; addPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.16 + rnd() * 0.18, max: 0.34, size: 1.4 + rnd(), col: rnd() < 0.5 ? '#ffffff' : '#a5e9ff', kind: 'spark', g: 0 }); }
}
// 운석: a burning rock streaks down to its brick (the blast itself is the fireball above)
function meteorFx(x0, y0, x1, y1, delay) { addFx({ k: 'meteor', x0, y0, x1, y1, delay, max: delay + 0.05 }); }
// 블랙홀: a vortex opens (spiral arms, a dark core, an accretion ring, debris sucked in), then implodes
function vortexFx(x, y, r, delay) { addFx({ k: 'vortex', x, y, r, delay, max: delay + 0.45, seed: rnd() * 6.283 }); }
// 치명타: a gold star flare with two crossing slashes
function critFx(x, y) { if (fxCount('crit') < 6) addFx({ k: 'crit', x, y, max: 0.3, a: rnd() * 3.14 }); }
// 서리: a snowflake blooms on a brick as it freezes; a frozen brick shatters into ice
function freezeFx(x, y) { if (fxCount('freeze') < 8) addFx({ k: 'freeze', x, y, max: 0.45, a: rnd() * 1.05 }); }
function iceShatterFx(br) {
  for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, v = 90 + rnd() * 200; addPart({ x: br.X + br.Wd / 2 + (rnd() - 0.5) * br.Wd * 0.6, y: br.Y + br.Ht / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, life: 0.5 + rnd() * 0.4, max: 0.9, size: 2.5 + rnd() * 3, col: rnd() < 0.5 ? '#dff8ff' : '#8fe3ff', kind: 'ice', rot: rnd() * 6, vr: (rnd() - 0.5) * 16, g: 800 }); }
}
// 관통: a violet streak through the brick a ball passes
function pierceFx(x, y, vx, vy) { if (fxCount('pierce') < 8) { const l = Math.hypot(vx, vy) || 1; addFx({ k: 'pierce', x, y, ux: vx / l, uy: vy / l, max: 0.22 }); } }

// Nine flame tongues round a centre (alternate ones shorter), drawn once per palette: 128 px, tongue length 64.
const flameSprites = new Map();
// The fireball's three glows (two on lighter graphics) baked into one sprite: one draw instead of three
// (v3.19; they always grew and faded together).
const fireGlows = new Map();
function fireGlowSprite(pal) {
  const key = pal.join() + (bgLite ? 'L' : ''); let c = fireGlows.get(key); if (c) return c;
  const L = bgLite ? [[pal[1], 0.7, 1], [pal[3], 1.2, 0.6]] : [[pal[1], 0.6, 1], [pal[2], 0.9, 0.85], [pal[3], 1.25, 0.55]], top = L[L.length - 1][1];
  c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.globalCompositeOperation = 'lighter';
  for (const [col, s, al] of L) { const rr = 64 * s / top; g.globalAlpha = al; g.drawImage(glow(col), 64 - rr, 64 - rr, rr * 2, rr * 2); }
  fireGlows.set(key, c); return c;
}
function flameSprite(pal) {
  let c = flameSprites.get(pal); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), n = 9;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283, L = 64 * (i % 2 ? 0.75 : 1), w = 64 * 0.13;
    const gr = g.createLinearGradient(64, 64, 64 + Math.cos(a) * L, 64 + Math.sin(a) * L); gr.addColorStop(0, pal[1]); gr.addColorStop(0.6, pal[2]); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(64 - Math.sin(a) * w, 64 + Math.cos(a) * w); g.lineTo(64 + Math.cos(a) * L, 64 + Math.sin(a) * L); g.lineTo(64 + Math.sin(a) * w, 64 - Math.cos(a) * w); g.closePath(); g.fill();
  }
  flameSprites.set(pal, c); return c;
}
// One green flame tongue (acid plumes): 24 x 64, the base at the bottom.
let acidTongue = null;
function acidTongueSprite() {
  if (acidTongue) return acidTongue;
  const c = document.createElement('canvas'); c.width = 24; c.height = 64; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, '#eaffc0'); gr.addColorStop(0.45, '#7dff4a'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 64); g.quadraticCurveTo(4.8, 32, 12, 0); g.quadraticCurveTo(19.2, 32, 24, 64); g.closePath(); g.fill();
  return acidTongue = c;
}

function drawSkillFx() {
  if (!skfx.length) return;
  ctx.save(); const gco = TH.light ? 'source-over' : 'lighter'; ctx.globalCompositeOperation = gco; ctx.lineCap = 'round';
  // turned or skewed sprites set one matrix on top of this one, not a save/restore each (v3.20: every save()
  // is an object on the browser's garbage-collected heap)
  const M = ctx.getTransform(), mA = M.a, mB = M.b, mC = M.c, mD = M.d, mE = M.e, mF = M.f;
  for (let m = 0; m < skfx.length; m++) { const f = skfx[m];
    const k = f.t / f.max, x = f.x, y = f.y;
    if (f.k === 'fire') {
      const [c0, c1, c2, c3] = f.pal, r = f.r;
      if (f.t < 0.14) { const q = f.t / 0.14, rf = r * (0.55 + 0.4 * q); ctx.globalAlpha = (1 - q) * 0.95; ctx.drawImage(glow(c0), x - rf, y - rf, rf * 2, rf * 2); }
      { const rr = r * (bgLite ? 1.2 : 1.25) * (0.45 + 0.55 * easeOut(Math.min(1, k * 1.6))); ctx.globalAlpha = (1 - k) * (1 - k * 0.2); ctx.drawImage(fireGlowSprite(f.pal), x - rr, y - rr, rr * 2, rr * 2); } // the fireball's layers, one sprite
      if (k < 0.5 && !bgLite) { const rr = r * 0.32 * (1 - k); ctx.globalAlpha = (1 - k * 2) * 0.9; ctx.drawImage(glow(c0), x - rr, y - rr, rr * 2, rr * 2); } // the white-hot heart
      if (k < 0.6) { // flame tongues (a sprite, turned a little as they lick out)
        const q = k / 0.6, L = r * (0.5 + 0.55 * easeOut(q)), sp = flameSprite(f.pal);
        const ro = f.seed + Math.sin(f.t * 9) * 0.12, co = Math.cos(ro), si = Math.sin(ro);
        ctx.setTransform(mA * co + mC * si, mB * co + mD * si, mC * co - mA * si, mD * co - mB * si, mA * x + mC * y + mE, mB * x + mD * y + mF);
        ctx.globalAlpha = (1 - q) * 0.8; ctx.drawImage(sp, -L, -L, L * 2, L * 2); ctx.setTransform(mA, mB, mC, mD, mE, mF);
      }
      const rs = r * (0.4 + 1.0 * easeOut(k)); ctx.globalAlpha = (1 - k) * 0.7; ctx.strokeStyle = c1; ctx.lineWidth = 2 * (1 - k) + 0.5; ctx.beginPath(); ctx.arc(x, y, rs, 0, 6.283); ctx.stroke();
    } else if (f.k === 'impact') {
      if (f.t < 0.12) { const q = f.t / 0.12, rf = 34 * (0.5 + 0.5 * q); ctx.globalAlpha = (1 - q); ctx.drawImage(glow('#ffffff'), x - rf, y - rf, rf * 2, rf * 2); ctx.globalAlpha = (1 - q) * 0.7; ctx.drawImage(glow('#ffb35a'), x - rf * 1.6, y - rf * 1.6, rf * 3.2, rf * 3.2); }
      if (k < 0.4) { const q = k / 0.4; ctx.globalAlpha = (1 - q) * 0.9; ctx.strokeStyle = '#fff2d8'; ctx.lineWidth = 1.8; ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = f.seed + i * 0.5236 + (i % 2) * 0.2, r0 = 12 + 34 * easeOut(q), r1 = r0 + (i % 2 ? 9 : 16) * (1 - q); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); } ctx.stroke(); } // speed lines
      const r1 = 8 + 56 * easeOut(Math.min(1, k * 1.5)); ctx.globalAlpha = Math.max(0, 1 - k * 1.5) * 0.95; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * (1 - k) + 0.8; ctx.beginPath(); ctx.arc(x, y, r1, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = '#ffc46b'; ctx.lineWidth = 1.4; ctx.globalAlpha *= 0.8; ctx.beginPath(); ctx.arc(x, y, r1 * 0.72, 0, 6.283); ctx.stroke();
      if (!bgLite) { ctx.globalCompositeOperation = 'source-over'; const rd = 10 + 40 * easeOut(k); ctx.globalAlpha = (1 - k) * 0.35; ctx.strokeStyle = '#8a90a0'; ctx.lineWidth = 6 * (1 - k) + 1; ctx.beginPath(); ctx.arc(x, y, rd, 0, 6.283); ctx.stroke(); ctx.globalCompositeOperation = gco; } // dust
      if (k < 0.55) { ctx.globalAlpha = (1 - k / 0.55) * 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = f.a + Math.PI + (i - 2) * 0.55 + Math.sin(f.seed + i) * 0.2, l = 10 + 9 * ((i * 7) % 3); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l * 0.55 + Math.sin(f.seed * i) * 2, y + Math.sin(a) * l * 0.55); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); } ctx.stroke(); } // cracks
    } else if (f.k === 'plume') {
      const w = f.w, n = f.lite ? 4 : 8;
      if (k < 0.25) { const q = k / 0.25, rr = w * (0.45 + 0.4 * q); ctx.globalAlpha = (1 - q) * 0.85; ctx.drawImage(glow('#eaffc0'), x - rr, y - rr * 0.7, rr * 2, rr * 1.4); } // the toxic flash
      for (let i = 0; i < n; i++) { // a column of green fire curling up
        const q = clamp(k * 1.25 - i * 0.05, 0, 1); if (q <= 0 || q >= 1) continue;
        const py = y - 4 - (50 + i * 9) * easeOut(q), px = x + Math.sin(f.seed + q * 6 + i * 1.3) * (4 + q * 8), rr = w * 0.3 * (1 - q * 0.55) * (1 - i * 0.06);
        ctx.globalAlpha = (1 - q) * 0.8; ctx.drawImage(glow(i % 3 === 0 ? '#e4ff9a' : i % 3 === 1 ? '#7dff4a' : '#3dff8a'), px - rr, py - rr, rr * 2, rr * 2);
      }
      if (k < 0.55 && !f.lite) { // green flame tongues licking up
        const q = k / 0.55;
        const sp = acidTongueSprite(); ctx.globalAlpha = (1 - q) * 0.85;
        for (let i = 0; i < 3; i++) {
          const bx = x + (i - 1) * w * 0.25, h = (24 + 16 * ((i + 1) % 2)) * easeOut(Math.min(1, q * 2)) * (1 - q * 0.4), hw = w * 0.1, sway = Math.sin(f.t * 16 + i * 2 + f.seed) * 4;
          if (h < 1) continue;
          const kx = -sway * 1.6 / h; ctx.setTransform(mA, mB, mA * kx + mC, mB * kx + mD, mA * bx + mC * y + mE, mB * bx + mD * y + mF); ctx.drawImage(sp, -hw, -h, hw * 2, h); // skewed so the tip sways
          ctx.setTransform(mA, mB, mC, mD, mE, mF);
        }
      }
      const rs = w * (0.3 + 0.5 * easeOut(k)); ctx.globalAlpha = (1 - k) * 0.7; ctx.strokeStyle = '#9dff5a'; ctx.lineWidth = 2 * (1 - k) + 0.4; ctx.beginPath(); ctx.ellipse(x, y + 2, rs, rs * 0.4, 0, 0, 6.283); ctx.stroke(); // spatter ring
    } else if (f.k === 'hiss') {
      const rr = 6 + 20 * easeOut(k); ctx.globalAlpha = (1 - k) * 0.8; ctx.drawImage(glow('#9dff5a'), x - rr, y - rr, rr * 2, rr * 2);
      ctx.strokeStyle = '#c8ff6a'; ctx.lineWidth = 1.6 * (1 - k) + 0.4; ctx.globalAlpha = 1 - k; ctx.beginPath();
      for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283, j = 0.75 + 0.35 * Math.sin(f.seed * 3 + (i % 12) * 2.1), px = x + Math.cos(a) * rr * j, py = y + Math.sin(a) * rr * j; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
    } else if (f.k === 'zap') {
      const rr = 10 + 26 * easeOut(k); ctx.globalAlpha = (1 - k) * 0.8; ctx.drawImage(glow('#a5e9ff'), x - rr, y - rr, rr * 2, rr * 2);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.globalAlpha = (1 - k);
      ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = f.seed + i * 1.57 + k * 3, l = 8 + 14 * k; ctx.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); ctx.lineTo(x + Math.cos(a + 0.35) * l * 0.6, y + Math.sin(a + 0.35) * l * 0.6); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); } ctx.stroke();
    } else if (f.k === 'meteor') {
      const q = clamp(f.t / f.delay, 0, 1), e = q * q, mx = f.x0 + (f.x1 - f.x0) * e, my = f.y0 + (f.y1 - f.y0) * e;
      const dx = f.x1 - f.x0, dy = f.y1 - f.y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, tail = 60 + 110 * q;
      ctx.globalAlpha = 0.4 * q; ctx.drawImage(glow('#ff8a3d'), f.x1 - 20, f.y1 - 20, 40, 40); // the landing spot warms up
      const g = ctx.createLinearGradient(mx, my, mx - ux * tail, my - uy * tail); g.addColorStop(0, '#fff3c4'); g.addColorStop(0.25, '#ffb13b'); g.addColorStop(0.6, '#ff5a2a'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - ux * tail, my - uy * tail);
      if (!bgLite) { ctx.globalAlpha = 0.35; ctx.lineWidth = 16; ctx.stroke(); }
      ctx.globalAlpha = 0.95; ctx.lineWidth = 8; ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - ux * tail * 0.4, my - uy * tail * 0.4); ctx.stroke();
      ctx.globalAlpha = 1; ctx.drawImage(glow('#ff8a3d'), mx - 26, my - 26, 52, 52); ctx.drawImage(glow('#fff3c4'), mx - 12, my - 12, 24, 24);
      if (rnd() < 0.9) addPart({ x: mx, y: my, vx: -ux * 60 + (rnd() - 0.5) * 50, vy: -uy * 60 + (rnd() - 0.5) * 50, life: 0.3 + rnd() * 0.3, max: 0.6, size: 1.5 + rnd() * 1.5, col: rnd() < 0.5 ? '#ffb13b' : '#ff6a3d', kind: 'ember', g: 120 });
    } else if (f.k === 'vortex') {
      const open = clamp(f.t / f.delay, 0, 1), post = clamp((f.t - f.delay) / 0.45, 0, 1), R = f.r * (0.35 + 0.65 * easeOut(open)) * (1 - easeOut(post) * 0.9), spin = f.seed + f.t * 9;
      ctx.globalCompositeOperation = 'source-over'; const gc = ctx.createRadialGradient(x, y, 0, x, y, R * 0.55); gc.addColorStop(0, 'rgba(2,0,8,.95)'); gc.addColorStop(0.7, 'rgba(20,6,40,.75)'); gc.addColorStop(1, 'rgba(20,6,40,0)'); ctx.globalAlpha = 1 - post; ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(x, y, R * 0.55, 0, 6.283); ctx.fill(); ctx.globalCompositeOperation = gco;
      ctx.globalAlpha = (1 - post) * 0.55; ctx.drawImage(glow('#7c4dff'), x - R * 1.2, y - R * 1.2, R * 2.4, R * 2.4); // a violet halo
      ctx.globalAlpha = (1 - post) * 0.9;
      for (let arm = 0; arm < 4; arm++) { // spiral arms: a soft wide stroke under a bright one
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) { const u = s / 18, a = spin + arm * 1.5708 + u * 3.2, rr = R * (0.18 + 0.82 * u); s ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); }
        if (!bgLite) { ctx.strokeStyle = arm % 2 ? '#7c4dff' : '#ff4dc4'; ctx.lineWidth = 7; ctx.globalAlpha = (1 - post) * 0.3; ctx.stroke(); } ctx.globalAlpha = (1 - post) * 0.9;
        ctx.strokeStyle = arm % 2 ? '#a98bff' : '#ff7ae0'; ctx.lineWidth = 2.2; ctx.beginPath();
        for (let s = 0; s <= 18; s++) { const u = s / 18, a = spin + arm * 1.5708 + u * 3.2, rr = R * (0.18 + 0.82 * u); s ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); }
        ctx.stroke();
      }
      ctx.strokeStyle = '#e6d8ff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(x, y, R * 0.6, R * 0.22, -0.25, 0, 6.283); ctx.stroke(); // accretion ring
      for (let i = 0; i < 14; i++) { const u = ((f.t * 1.4 + i / 14) % 1), a = spin * 0.6 + i * 0.9, rr = R * 1.1 * (1 - u); ctx.globalAlpha = (1 - post) * u * 0.9; ctx.fillStyle = i % 2 ? '#ffffff' : '#c8b4ff'; ctx.fillRect(x + Math.cos(a) * rr - 1, y + Math.sin(a) * rr * 0.8 - 1, 2, 2); } // debris drawn in
      if (post > 0 && post < 0.5) { const q = post / 0.5, rf = f.r * (0.3 + 0.9 * q); ctx.globalAlpha = (1 - q) * 0.9; ctx.drawImage(glow('#e6d8ff'), x - rf, y - rf, rf * 2, rf * 2); } // the implosion flash
    } else if (f.k === 'crit') {
      const s = 1 + 0.6 * easeOut(Math.min(1, k * 2)), L = 22 * s; ctx.globalAlpha = (1 - k);
      ctx.drawImage(glow('#ffd23f'), x - 18 * s, y - 18 * s, 36 * s, 36 * s);
      ctx.fillStyle = '#fff6d0'; ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = f.a + i * 1.5708; ctx.moveTo(x + Math.cos(a + 0.12) * 3, y + Math.sin(a + 0.12) * 3); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.lineTo(x + Math.cos(a - 0.12) * 3, y + Math.sin(a - 0.12) * 3); } ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * (1 - k) + 0.5; ctx.beginPath(); for (const d of [-1, 1]) { const a = f.a + 0.785 * d; ctx.moveTo(x - Math.cos(a) * L * 1.2, y - Math.sin(a) * L * 1.2); ctx.lineTo(x + Math.cos(a) * L * 1.2, y + Math.sin(a) * L * 1.2); } ctx.stroke();
    } else if (f.k === 'freeze') {
      const s = 4 + 14 * easeOut(Math.min(1, k * 2)); ctx.globalAlpha = (1 - k) * 0.95; ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 1.3; ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = f.a + i * 1.047, ex = x + Math.cos(a) * s, ey = y + Math.sin(a) * s; ctx.moveTo(x, y); ctx.lineTo(ex, ey); const bx = x + Math.cos(a) * s * 0.6, by = y + Math.sin(a) * s * 0.6; ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + 0.6) * s * 0.3, by + Math.sin(a + 0.6) * s * 0.3); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.6) * s * 0.3, by + Math.sin(a - 0.6) * s * 0.3); }
      ctx.stroke(); ctx.globalAlpha = (1 - k) * 0.5; ctx.drawImage(glow('#8fe3ff'), x - s * 1.4, y - s * 1.4, s * 2.8, s * 2.8);
    } else if (f.k === 'pierce') {
      const L = 62, g = ctx.createLinearGradient(x - f.ux * L, y - f.uy * L, x + f.ux * L, y + f.uy * L); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, '#e7d6ff'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(x - f.ux * L, y - f.uy * L); ctx.lineTo(x + f.ux * L, y + f.uy * L);
      ctx.globalAlpha = (1 - k) * 0.4; ctx.lineWidth = 8 * (1 - k) + 1; ctx.stroke(); ctx.globalAlpha = 1 - k; ctx.lineWidth = 2.6 * (1 - k) + 0.6; ctx.stroke();
      ctx.globalAlpha = (1 - k) * 0.8; ctx.drawImage(glow('#b48cff'), x - 16, y - 16, 32, 32);
    }
  }
  ctx.restore();
}
