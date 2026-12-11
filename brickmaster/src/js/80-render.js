// Canvas drawing. Everything is drawn in logical units (420x780) and styled by the active theme TH.
const glowCache = {};
// a bolt's strokes, wide to thin: [white?, width, alpha] (연쇄 번개 and the plain beam)
const BOLT_ZAP = [[0, 10, 0.18], [0, 3.4, 0.9], [1, 1.4, 1]], BOLT_LINE = [[0, 3, 1], [1, 1.2, 1]];
const RAINBOW = ['#ff3b3b', '#ff8c1a', '#ffd400', '#7dff4d', '#3ee6ff', '#4d7cff', '#b44dff', '#ff4fa3'];
// Any colour string -> #rrggbb (glow sprites append alpha digits to it).
function hexOf(col) {
  if (col[0] === '#') return col.length === 7 ? col : '#ffffff';
  const m = col.match(/\d+/g); if (!m) return '#ffffff';
  return '#' + m.slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join('');
}
function glow(col) {
  col = hexOf(col);
  if (glowCache[col]) return glowCache[col];
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, col); gr.addColorStop(0.35, col + '88'); gr.addColorStop(1, col + '00');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return glowCache[col] = c;
}
const HEART = ['01010', '11111', '11111', '01110', '00100'];
function heart(x, y, on) {
  ctx.fillStyle = on ? TH.hud.heart : TH.hud.heartOff;
  if (TH.heartStyle === 'vector') {
    const cx = x + 7.5, cy = y + 4;
    ctx.beginPath(); ctx.moveTo(cx, cy + 11);
    ctx.bezierCurveTo(cx - 9, cy + 5, cx - 8, cy - 4, cx - 3.6, cy - 4); ctx.bezierCurveTo(cx - 1.6, cy - 4, cx, cy - 2.6, cx, cy - 1);
    ctx.bezierCurveTo(cx, cy - 2.6, cx + 1.6, cy - 4, cx + 3.6, cy - 4); ctx.bezierCurveTo(cx + 8, cy - 4, cx + 9, cy + 5, cx, cy + 11);
    ctx.fill();
    if (on) { ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(cx - 3.5, cy, 1.6, 0, Math.PI * 2); ctx.fill(); }
    return;
  }
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (HEART[r][c] === '1') ctx.fillRect(x + c * 3, y + r * 3, 3, 3);
}
const DISP = s => `${TH.dw || ''} ${Math.round(s * TH.dsz)}px ${TH.disp}`;
const KO = s => `${s}px ${TH.ko}`;
function fmt(n) { n = Math.ceil(n - 1e-6); return n < 1000 ? String(n) : fmtBig(n); }
function outlined(s, x, y, col, size, font = DISP) {
  ctx.font = font(size); ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 2.6); ctx.strokeStyle = TH.outline;
  ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function rr(x, y, w, h, r, g = ctx) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function brickColor(br) {
  const sp = TH.special[br.type];
  if (sp) return Array.isArray(sp) ? sp[0] : sp;
  return TH.ramp(Math.round(br.hp / (brickHp(S.turn) * 2.2) * 40) / 40); // in 40 steps, so drawn bricks can be reused (brickSprite)
}
// Ball colour: the chosen skin, else the default neon tinted by fire / chain.
function ballColor() {
  const sk = SKINS.find(s => s.id === SAVE.skin);
  if (sk && sk.col && sk.open()) return sk.col === 'rainbow' ? RAINBOW[Math.floor(performance.now() / 110) % RAINBOW.length] : sk.col;
  return S.lv.fire ? '#ffb36b' : S.lv.chain ? '#bfefff' : TH.ball.core;
}

// ---------- perfect skins (v3.31) ----------
// A perfect skin (SKINS fx) draws each ball as a shaded sprite with its own glow and trail colours (near, mid, far), plus:
// star: twinkling sparkles left along the path; comet: a tapered tail; galaxy: a turning swirl and drifting specks;
// nova: a pulsing corona ring. Sprites are drawn once and copied, so a ball costs a few image copies; with a busy field
// or lighter graphics the sparkles and specks come at half the rate.
const SKIN_FX = {
  star:   { body: ['#ffffff', '#fff3c4', '#ffd25e', '#c98a12'], glow: '#ffd76a', trail: ['#fff0b8', '#ffd76a', '#ffae3d'], part: '#ffe39a' },
  comet:  { body: ['#ffffff', '#dcfbff', '#6fd6ff', '#2478c8'], glow: '#5fd8ff', trail: ['#c8f6ff', '#5fd8ff', '#3a7cff'] },
  galaxy: { body: ['#f6eaff', '#c39bff', '#6a3dd6', '#24104f'], glow: '#a070ff', trail: ['#e070ff', '#8a6bff', '#4d7cff'], part: '#ffffff' },
  nova:   { body: ['#ffffff', '#fff1c9', '#ffb46b', '#ff4a3d'], glow: '#ff9a4d', trail: ['#fff1c9', '#ff9a4d', '#ff4f8a'] },
};
const skinSprites = {}, skinParts = [];
const skinFxOn = () => { const sk = SKINS.find(s => s.id === SAVE.skin); return sk && sk.fx && sk.open() ? sk.fx : null; };
// v3.35 auras (20-data.js AURAS): the chosen aura when it is a custom one and open, else null (the stage's light)
const auraOn = () => { const a = AURAS.find(x => x.id === SAVE.aura); return a && a.col && a.open() ? a : null; };
// a flowing aura's colours, 16 steps between each of its colours (kept, so the glow sprites stay few)
const auraPal = a => a.pal || (a.pal = a.col.flatMap((c, i) => Array.from({ length: 16 }, (_, k) => hexOf(lerpHex(c, a.col[(i + 1) % a.col.length], k / 16)))));
// The aura's colour now for ball j, d of the way down its trail (0 = the ball, 1 = the trail's far end).
function auraCol(a, now, j = 0, d = 0) {
  const C = a.col; if (typeof C === 'string') return C;
  if (a.flame) { const h = ((Math.floor(now / 70) * 7 + j * 3 + Math.round(d * 5) * 5) % 11) / 11; return C[Math.min(C.length - 1, Math.floor((0.12 + d * 0.72 + h * 0.3) * C.length))]; }
  const P = auraPal(a); return P[Math.floor((now / a.period + j * 0.13 + d * 0.4) * P.length) % P.length];
}
const skinSprite = (key, w, h, paint) => skinSprites[key] || (skinSprites[key] = (c => { c.width = w; c.height = h; paint(c.getContext('2d')); return c; })(document.createElement('canvas')));
// the ball: shaded sphere and a highlight; galaxy adds a two-armed swirl and specks, turned by frame (8 frames a turn)
const skinBody = (fx, frame = 0) => skinSprite('b' + fx + frame, 64, 64, g => {
  const B = SKIN_FX[fx].body, gr = g.createRadialGradient(26, 24, 2, 32, 32, 31);
  gr.addColorStop(0, B[0]); gr.addColorStop(0.35, B[1]); gr.addColorStop(0.75, B[2]); gr.addColorStop(1, B[3]);
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 31, 0, Math.PI * 2); g.fill();
  if (fx === 'galaxy') {
    g.save(); g.clip(); g.translate(32, 32); g.rotate(frame * Math.PI / 4); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (let a = 0; a < 2; a++) {
      g.rotate(Math.PI); g.strokeStyle = 'rgba(255,160,250,.6)'; g.lineWidth = 5; g.beginPath();
      for (let t = 0; t <= 1.001; t += 0.05) { const rr = 3 + t * 25, an = t * 3.4; g[t ? 'lineTo' : 'moveTo'](Math.cos(an) * rr, Math.sin(an) * rr); }
      g.stroke();
    }
    g.fillStyle = '#ffffff';
    for (const [x, y, r] of [[-15, -7, 2.4], [11, -16, 1.8], [17, 9, 2.2], [-7, 17, 1.7], [4, -3, 3]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(23, 21, 7, 4.5, -0.6, 0, Math.PI * 2); g.fill();
});
// a four-point sparkle with a soft halo
const skinSpark = col => skinSprite('s' + col, 32, 32, g => {
  g.drawImage(glow(col), 4, 4, 24, 24); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(16, 1);
  g.quadraticCurveTo(17.3, 14.7, 31, 16); g.quadraticCurveTo(17.3, 17.3, 16, 31); g.quadraticCurveTo(14.7, 17.3, 1, 16); g.quadraticCurveTo(14.7, 14.7, 16, 1); g.fill();
});
// the comet's tail, pointing left from the head (the head's centre at x 116, y 16; half height 12 there)
const skinTail = col => skinSprite('t' + col, 128, 32, g => {
  const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, col + '00'); gr.addColorStop(0.5, col + '44'); gr.addColorStop(0.88, col + 'cc'); gr.addColorStop(1, '#ffffffee');
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 16); g.quadraticCurveTo(70, 6, 116, 4); g.arc(116, 16, 12, -Math.PI / 2, Math.PI / 2); g.quadraticCurveTo(70, 26, 0, 16); g.fill();
});
// the nova's corona: a bright ring, orange inside and pink outside
const skinRing = () => skinSprite('ring', 64, 64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0.5, '#ff9a4d00'); gr.addColorStop(0.68, '#ffd08acc'); gr.addColorStop(0.8, '#ff6a4dbb'); gr.addColorStop(0.9, '#ff4f8a66'); gr.addColorStop(1, '#ff4f8a00');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
// Under the balls (additive): comet tails, nova rings, and the sparkles or specks (spawned while the balls move).
// balls: [{x, y, vx, vy, r}] (spk is kept on each: when it last left a sparkle); live: false while paused (no new
// sparkles); parts: the sparkle pool (the settings previews keep their own). The comet tails are drawn turned along
// each ball's flight on top of the context's own transform.
function skinUnder(g, fx, balls, now, busy, live = true, parts = skinParts) {
  const F = SKIN_FX[fx];
  if (fx === 'comet') {
    const tail = skinTail(F.glow), m = g.getTransform();
    for (const b of balls) {
      const sp = Math.hypot(b.vx, b.vy); if (sp < 1) continue;
      const c = b.vx / sp, s = b.vy / sp, k = b.r / 12;
      g.setTransform(m.a * c + m.c * s, m.b * c + m.d * s, m.c * c - m.a * s, m.d * c - m.b * s, m.a * b.x + m.c * b.y + m.e, m.b * b.x + m.d * b.y + m.f);
      g.drawImage(tail, -116 * k * 0.8, -16 * k, 128 * k * 0.8, 32 * k);
    }
    g.setTransform(m);
  } else if (fx === 'nova') {
    const ring = skinRing();
    for (let j = 0; j < balls.length; j++) { const b = balls[j], z = b.r * (1.75 + 0.35 * Math.sin(now / 115 + j * 1.7));
      g.globalAlpha = 0.45 + 0.25 * Math.sin(now / 115 + j * 1.7 + 1); g.drawImage(ring, b.x - z, b.y - z, z * 2, z * 2); }
    g.globalAlpha = 1;
  } else if (F.part) { // star: sparkles; galaxy: specks drifting off
    const star = fx === 'star', every = (star ? 70 : 150) * (busy || bgLite ? 2 : 1), cap = bgLite ? 50 : busy ? 80 : 140;
    if (live) for (const b of balls) if (now - (b.spk || 0) > every && parts.length < cap) {
      b.spk = now - Math.random() * 20;
      parts.push({ x: b.x + (Math.random() - 0.5) * b.r * 2, y: b.y + (Math.random() - 0.5) * b.r * 2, t0: now, life: star ? 450 : 700, s: b.r * (star ? 1.3 + Math.random() * 0.8 : 0.5 + Math.random() * 0.5), vx: star ? 0 : (Math.random() - 0.5) * 0.02, vy: star ? 0 : (Math.random() - 0.5) * 0.02 });
    }
    const img = star ? skinSpark(F.part) : glow(F.part);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i], a = (now - p.t0) / p.life;
      if (a >= 1 || a < 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      const z = p.s * (star ? (a < 0.25 ? a / 0.25 : 1 - (a - 0.25) / 0.75 * 0.7) : 1), x = p.x + p.vx * (now - p.t0), y = p.y + p.vy * (now - p.t0);
      g.globalAlpha = (1 - a) * (TH.light ? 0.6 : 0.95); g.drawImage(img, x - z, y - z, z * 2, z * 2);
    }
    g.globalAlpha = 1;
  }
}
// Workshop skins tab (v3.35; settings before): each perfect skin's preview, a ball looping a figure eight with its trail
// and effects; the aura chips, a ball in each aura's light; and the big preview of the ball as it is now (skin and aura).
// Runs while that tab is open.
const skinPrev = new Map(); let skinPrevOn = false;
function skinPreviews() {
  skinPrev.clear(); if (skinPrevOn) return; skinPrevOn = true;
  const step = now => {
    const box = $('metaList');
    if (shopEl.hidden || shopTab !== 'skin' || !box) { skinPrevOn = false; skinPrev.clear(); return; }
    requestAnimationFrame(step); // first: one bad draw must not leave the loop marked as running
    for (const c of box.querySelectorAll('canvas[data-fx]')) drawSkinPreview(c, c.dataset.fx, now);
    for (const c of box.querySelectorAll('canvas[data-aura]')) drawAuraChip(c, AURAS.find(a => a.id === c.dataset.aura), now);
    for (const c of box.querySelectorAll('canvas[data-ball]')) drawSkinPreview(c, null, now, true);
  };
  requestAnimationFrame(step);
}
// a preview canvas sized to its box, drawn in game units; returns [context, width, height] or null while it has no size
function prevCanvas(c) {
  const cw = c.clientWidth, chh = c.clientHeight, d = Math.min(2, window.devicePixelRatio || 1); if (!cw || !chh) return null;
  if (c.width !== Math.round(cw * d) || c.height !== Math.round(chh * d)) { c.width = Math.round(cw * d); c.height = Math.round(chh * d); }
  const g = c.getContext('2d'), sc = scale || 1; g.setTransform(d * sc, 0, 0, d * sc, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  return [g, cw / sc, chh / sc];
}
// the chosen ball's flat colour (no fire/chain tint here: that is a run's), and the skin the preview draws
function lookNow(now) {
  const sk = SKINS.find(s => s.id === SAVE.skin && s.open());
  return { fx: sk && sk.fx ? sk.fx : null, col: !sk || !sk.col ? TH.ball.core : sk.col === 'rainbow' ? RAINBOW[Math.floor(now / 110) % RAINBOW.length] : sk.col };
}
// fx: a perfect skin's own look (its card); mine: the ball as chosen now (skin and aura; the big preview)
function drawSkinPreview(c, fx, now, mine = false) {
  if (!mine && !SKIN_FX[fx]) return;
  const pc = prevCanvas(c); if (!pc) return;
  const [g, w, h] = pc, look = mine ? lookNow(now) : null; if (mine) fx = look.fx;
  let st = skinPrev.get(c); if (!st) skinPrev.set(c, st = { list: [{ x: 0, y: 0, vx: 0, vy: 0, r: mine ? 9 : 6 }], parts: [], ph: mine ? 0 : Object.keys(SKIN_FX).indexOf(fx) * 1.3 });
  const F = fx ? SKIN_FX[fx] : null, au = mine ? auraOn() : null, b = st.list[0];
  const at = T => [w / 2 + w * 0.3 * Math.sin(T), h / 2 + h * 0.24 * Math.sin(2 * T)], T = now / 1000 * (mine ? 1.8 : 2.4) + st.ph; // inside the canvas's faded rim
  [b.x, b.y] = at(T); b.vx = w * 0.3 * Math.cos(T); b.vy = h * 0.48 * Math.cos(2 * T);
  g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
  const n = mine ? 7 : 5;
  for (let i = 0; i < n; i++) { // the trail, oldest first, as in the game
    const [x, y] = at(T - (n - i) * (mine ? 0.12 : 0.16)), fi = i * 2 * 5 / n, s = b.r * (1.4 + fi * 0.12), dd = (n - i) / n;
    g.globalAlpha = 0.07 + 0.05 * fi;
    g.drawImage(glow(au ? auraCol(au, now, 0, dd) : F ? F.trail[clamp(Math.floor((8 - fi) * 0.3), 0, 2)] : TH.ball.glow), x - s, y - s, s * 2, s * 2);
  }
  g.globalAlpha = 0.9; g.drawImage(glow(au ? auraCol(au, now) : F ? F.glow : TH.ball.glow), b.x - b.r * 2.6, b.y - b.r * 2.6, b.r * 5.2, b.r * 5.2);
  g.globalAlpha = 1;
  if (fx) { skinUnder(g, fx, st.list, now, false, true, st.parts); g.globalCompositeOperation = 'source-over'; skinBodies(g, fx, st.list, now); }
  else { g.globalCompositeOperation = 'source-over'; g.fillStyle = look.col; g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill(); }
}
// an aura chip: the chosen ball sitting in that aura's light, breathing; 'stage' shows today's stage light
function drawAuraChip(c, a, now) {
  if (!a) return; const pc = prevCanvas(c); if (!pc) return;
  const [g, w, h] = pc, look = lookNow(now), r = Math.min(w, h) * 0.15, x = w / 2, y = h / 2;
  const k = 1 + 0.08 * Math.sin(now / 420 + AURAS.indexOf(a)), col = a.col ? auraCol(a, now) : look.fx ? SKIN_FX[look.fx].glow : TH.ball.glow;
  g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
  if (a.col && typeof a.col !== 'string') for (let i = 1; i <= 3; i++) { // a flowing aura shows its trail colours too, drifting left
    const s = r * (1.3 + i * 0.08); g.globalAlpha = 0.28 - i * 0.06;
    g.drawImage(glow(auraCol(a, now, 0, i / 3)), x - r * 1.5 * i - s, y - s, s * 2, s * 2);
  }
  g.globalAlpha = 1; g.drawImage(glow(col), x - r * 3.2 * k, y - r * 3.2 * k, r * 6.4 * k, r * 6.4 * k);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (look.fx) g.drawImage(skinBody(look.fx, look.fx === 'galaxy' ? Math.floor(now / 90) & 7 : 0), x - r, y - r, r * 2, r * 2);
  else { g.fillStyle = look.col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
}
// the balls' bodies (normal blending)
function skinBodies(g, fx, balls, now) {
  const one = fx === 'galaxy' ? null : skinBody(fx), f0 = Math.floor(now / 90);
  for (let j = 0; j < balls.length; j++) { const b = balls[j]; g.drawImage(one || skinBody(fx, (f0 + j) & 7), b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); }
}

// ---------- bricks ----------
// Brick outline for the current zone: round (dawn), pill (deep blue), chamfered (inferno),
// faceted gem (aurora), soft orb (cosmos).
function brickPath(x, y, w, h, g = ctx) {
  const sh = TH.zone ? TH.zone.shape : 'round';
  if (sh === 'pill') { rr(x, y, w, h, Math.min(h / 2 - 1, 14), g); return; }
  if (sh === 'orb') { rr(x, y, w, h, 10, g); return; }
  if (sh === 'chamfer' || sh === 'facet') {
    const c = sh === 'chamfer' ? 7 : 10, a = sh === 'facet' ? 0 : c; // facet: cut top-left and bottom-right only
    g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w - a, y); g.lineTo(x + w, y + a); g.lineTo(x + w, y + h - c);
    g.lineTo(x + w - c, y + h); g.lineTo(x + a, y + h); g.lineTo(x, y + h - a); g.lineTo(x, y + c); g.closePath(); return;
  }
  rr(x, y, w, h, 6, g);
}
// Bricks were the costliest thing in a frame: every one filled its outline three times (one fill a
// gradient made on the spot) and stroked two glow lines, 60-odd bricks a frame. Since v3.19 each look is
// drawn once into a small canvas at screen resolution and copied after that: the neon body per colour
// and size (colours come in 40 steps, see brickColor), and per size the white hit flash, the red/cyan
// hit edge, the frost sheet and the bomb stripes. Least recently used looks are dropped past 120.
const brickSprites = new Map(), BRICK_PAD = 4; // the pad leaves room for the glow round the edge
// Looked up kind -> colour -> zone shape -> size, with no key strings built (this runs for every brick every
// frame; v3.20), and each look stamped when used, so the least recently used one goes once there are 120.
let spriteRes = 0, spriteN = 0, spriteClock = 0;
function brickSprite(kind, col, w, h) {
  const res = Math.min(3, scale * dpr);
  if (res !== spriteRes) { brickSprites.clear(); spriteRes = res; spriteN = 0; }
  const shape = TH.zone ? TH.zone.shape : '', size = w * 4096 + h;
  let m = brickSprites.get(kind); if (!m) brickSprites.set(kind, m = new Map());
  let m2 = m.get(col); if (!m2) m.set(col, m2 = new Map());
  let m3 = m2.get(shape); if (!m3) m2.set(shape, m3 = new Map());
  let c = m3.get(size);
  if (c) { c._t = ++spriteClock; return c; }
  c = document.createElement('canvas'); c.width = Math.ceil((w + BRICK_PAD * 2) * res); c.height = Math.ceil((h + BRICK_PAD * 2) * res);
  const g = c.getContext('2d'); g.setTransform(res, 0, 0, res, BRICK_PAD * res, BRICK_PAD * res);
  if (kind === 'body') neonBody(g, col, w, h);
  else if (kind === 'fill') { brickPath(0, 0, w, h, g); g.fillStyle = col; g.fill(); }
  else if (kind === 'edge') { brickPath(0, 0, w, h, g); g.strokeStyle = col; g.lineWidth = 1.6; g.stroke(); }
  else if (kind === 'frost') {
    brickPath(0, 0, w, h, g); g.clip(); g.fillStyle = 'rgba(150,225,255,.22)'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(220,248,255,.7)'; for (let i = 4; i < w - 4; i += 9) g.fillRect(i, 2, 4, 2);
  } else if (kind === 'wall') wallBody(g, w, h);
  else if (kind === 'armor') armorPlate(g, w, h);
  else if (kind === 'stripes') {
    g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 5; g.beginPath();
    for (let i = -h; i < w + h; i += 12) { g.moveTo(i, h); g.lineTo(i + h, 0); }
    g.stroke();
  }
  c._t = ++spriteClock; m3.set(size, c);
  if (++spriteN > 120) { // drop the least recently used look
    let old = null, oldMap = null, oldKey = 0;
    for (const a of brickSprites.values()) for (const b of a.values()) for (const d of b.values()) for (const [k, s] of d) if (!old || s._t < old._t) { old = s; oldMap = d; oldKey = k; }
    if (oldMap) { oldMap.delete(oldKey); spriteN--; }
  }
  return c;
}
// Trick-level wall (v3.21): a riveted steel plate with dark diagonal grooves, the same in every theme.
function wallBody(g, w, h) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#4a5570'); gr.addColorStop(0.5, '#2b3346'); gr.addColorStop(1, '#191e2a');
  rr(0, 0, w, h, 3, g); g.fillStyle = gr; g.fill();
  g.save(); g.clip(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 3; g.beginPath();
  for (let i = -h; i < w + h; i += 9) { g.moveTo(i, h); g.lineTo(i + h, 0); }
  g.stroke(); g.restore();
  rr(0.75, 0.75, w - 1.5, h - 1.5, 2.5, g); g.strokeStyle = '#8390ad'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(4, 1.6, w - 8, 1);
  for (const [x, y] of [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]]) {
    g.fillStyle = '#0d1018'; g.beginPath(); g.arc(x + 0.6, y + 0.7, 2.1, 0, 6.283); g.fill();
    g.fillStyle = '#c3cce0'; g.beginPath(); g.arc(x, y, 1.7, 0, 6.283); g.fill();
  }
}
// Shield plate (v3.23): a riveted steel band along a shield brick's or a boss's underside, the same in
// every theme. A ball from below glances off it (BAL.shieldBelow, BAL.bossBelow).
function armorPlate(g, w, h) {
  const ph = 7, y0 = h - ph;
  g.save(); brickPath(0, 0, w, h, g); g.clip();
  const gr = g.createLinearGradient(0, y0, 0, h);
  gr.addColorStop(0, '#e4ebf7'); gr.addColorStop(0.3, '#97a3bb'); gr.addColorStop(1, '#3b4458');
  g.fillStyle = gr; g.fillRect(-1, y0, w + 2, ph + 1);
  g.fillStyle = 'rgba(8,10,18,.6)'; g.fillRect(-1, y0 - 1, w + 2, 1);
  const n = Math.max(3, Math.round(w / 40));
  for (let i = 0; i < n; i++) {
    const x = 6 + (w - 12) * i / (n - 1);
    g.fillStyle = '#1c2233'; g.beginPath(); g.arc(x + 0.4, y0 + 4.1, 1.5, 0, 6.283); g.fill();
    g.fillStyle = '#eef3ff'; g.beginPath(); g.arc(x, y0 + 3.7, 1.15, 0, 6.283); g.fill();
  }
  g.restore();
}
// A boss's top with 헤드샷 (v3.25; v3.23-v3.24 it was a x3 weak spot for everyone): a pulsing seam in the
// card's colour with arrows bobbing above it; bricks drawn later cover the arrows, so they show where the
// top can be reached
function weakTop(w, now) {
  const a = 0.7 + 0.3 * Math.sin(now / 140), n = Math.max(2, Math.round(w / 58)), bob = 1.5 * Math.sin(now / 200), col = UPG.headshot.col;
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = col;
  ctx.globalAlpha = a * 0.35; ctx.fillRect(0, -5, w, 11);
  ctx.globalAlpha = a * 0.6; ctx.fillRect(2, -2.5, w - 4, 6);
  ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; ctx.fillRect(5, -0.5, w - 10, 2);
  ctx.fillStyle = col; ctx.globalAlpha = a; ctx.beginPath(); // arrows bobbing down at the seam: hit here
  for (let i = 0; i < n; i++) { const cx = w * (i + 0.5) / n, y = -15 + bob; ctx.moveTo(cx - 6, y); ctx.lineTo(cx + 6, y); ctx.lineTo(cx, y + 7); ctx.closePath(); }
  ctx.fill();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
// a brick look at the brick's origin, dx along x (the hit edge splits sideways)
function drawSprite(c, w, h, dx = 0) { ctx.drawImage(c, dx - BRICK_PAD, -BRICK_PAD, w + BRICK_PAD * 2, h + BRICK_PAD * 2); }
// sleek neon: dark glass core, a crisp lit edge and a soft bloom around it
function neonBody(g, col, w, h) {
  brickPath(0, 0, w, h, g);
  g.fillStyle = 'rgba(7,9,18,.86)'; g.fill();
  g.fillStyle = col; g.globalAlpha = 0.14; g.fill(); g.globalAlpha = 1;
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fill();
  g.globalCompositeOperation = 'lighter'; g.strokeStyle = col;
  g.globalAlpha = 0.3; g.lineWidth = 6; g.stroke();
  g.globalAlpha = 1; g.lineWidth = 1.8; g.stroke();
  const sh = TH.zone ? TH.zone.shape : 'round';
  if (sh === 'facet') { g.globalAlpha = 0.45; g.lineWidth = 1; g.beginPath(); g.moveTo(10, 0); g.lineTo(w * 0.42, h); g.stroke(); }
  else if (sh === 'pill') { g.globalAlpha = 0.35; g.lineWidth = 1; brickPath(3, 3, w - 6, h - 6, g); g.stroke(); }
  else if (sh === 'chamfer') { g.globalAlpha = 0.55; g.fillStyle = col; g.fillRect(9, h - 3, w - 18, 1.5); }
  else if (sh === 'orb') { g.globalAlpha = 0.9; g.drawImage(glow(typeof col === 'string' ? col : TH.accent), 3, h / 2 - 7, 14, 14); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
function brickBody(br, w, h, col, now) {
  const st = TH.brick;
  if (st === 'jelly') {
    rr(0, 0, w, h, 10); ctx.fillStyle = col; ctx.fill();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(60,0,60,.22)');
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; rr(6, 3, w * 0.45, 6, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(w - 9, 7, 2, 0, Math.PI * 2); ctx.fill();
  } else if (st === 'neon') {
    ctx.fillStyle = col; ctx.globalAlpha = 0.2; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.globalAlpha = 0.35; ctx.lineWidth = 6; ctx.strokeRect(0, 0, w, h);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.lineWidth = 2; ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 6, 2); ctx.fillRect(0, 0, 2, 6); ctx.fillRect(w - 6, h - 2, 6, 2); ctx.fillRect(w - 2, h - 6, 2, 6);
  } else if (st === 'gem') {
    ctx.fillStyle = col; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w - 6, 6); ctx.lineTo(6, 6); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, h); ctx.lineTo(w - 6, h - 6); ctx.lineTo(6, h - 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6, 6); ctx.lineTo(6, h - 6); ctx.lineTo(0, h); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w - 6, 6); ctx.lineTo(w - 6, h - 6); ctx.lineTo(w, h); ctx.fill();
    const gp = ((now / 1000 + br.id * 0.37) % 3) / 3 * (w + h * 2) - h;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(gp, h); ctx.lineTo(gp + h, 0); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = 'rgba(255,213,74,.85)'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  } else if (st === 'comic') {
    ctx.fillStyle = '#111'; ctx.fillRect(3, 3, w, h);
    ctx.fillStyle = col; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    for (let y = h / 2; y < h; y += 5) for (let x = (y % 10 ? 2.5 : 0); x < w; x += 5) { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(4, 4, w * 0.3, 3);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.strokeRect(0, 0, w, h);
  } else if (st === 'neonx') {
    if (typeof col === 'string') drawSprite(brickSprite('body', col, w, h), w, h); else neonBody(ctx, col, w, h); // a boss's gradient is drawn live
  } else if (st === 'frost') {
    // soft glass: tinted translucent slab, frosted highlight, soft shadow
    ctx.fillStyle = 'rgba(40,30,90,.14)'; rr(1, 4, w, h, 9); ctx.fill();
    rr(0, 0, w, h, 9); ctx.fillStyle = col; ctx.globalAlpha = 0.78; ctx.fill(); ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2; rr(0.6, 0.6, w - 1.2, h - 1.2, 8.5); ctx.stroke();
  } else if (st === 'clay') {
    // soft clay: rounded matte block with inner light and a soft drop shadow
    ctx.fillStyle = 'rgba(60,30,90,.18)'; rr(0, 5, w, h, 13); ctx.fill();
    rr(0, 0, w, h, 13); ctx.fillStyle = col; ctx.fill();
    const g = ctx.createRadialGradient(w * 0.35, h * 0.2, 2, w * 0.4, h * 0.3, w * 0.8);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.45, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(60,20,80,.18)');
    ctx.fillStyle = g; ctx.fill();
  } else if (st === 'flat') {
    // minimal flat: crisp block with a darker lip
    rr(0, 0, w, h, 5); ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(20,10,40,.22)'; ctx.fillRect(0, h - 4, w, 4); ctx.restore();
  } else if (st === 'glass') {
    rr(0, 0, w, h, 7); ctx.fillStyle = col; ctx.fill();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.30)'); g.addColorStop(0.45, 'rgba(255,255,255,.04)'); g.addColorStop(1, 'rgba(0,0,20,.32)');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = 1; rr(0.5, 0.5, w - 1, h - 1, 6.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(8, 2, w - 16, 1);
  } else {
    ctx.fillStyle = col; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(0, 0, w, 3);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, h - 3, w, 3);
  }
}
function drawItem(br, now) {
  const cx = br.X + br.Wd / 2, cy = br.Y + br.oy + br.Ht / 2, p = 1 + Math.sin(now / 160 + br.id) * 0.12;
  if (br.type === 'orb') {
    ctx.drawImage(glow(TH.accent), cx - 16, cy - 16, 32, 32);
    ctx.strokeStyle = TH.accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 9 * p, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; outlined('+1', cx, cy + 1, TH.accent, 6);
    return;
  }
  const hz = br.type === 'lzh', L = 13 * p, f = br.flash;
  ctx.save(); ctx.translate(cx, cy); if (!hz) ctx.rotate(Math.PI / 2);
  ctx.drawImage(glow(TH.css.gold), -20, -20, 40, 40);
  ctx.fillStyle = f > 0.2 ? '#ffffff' : TH.css.gold;
  ctx.fillRect(-L, -2, L * 2, 4);
  ctx.beginPath(); ctx.moveTo(-L - 6, 0); ctx.lineTo(-L, -6); ctx.lineTo(-L, 6); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(L + 6, 0); ctx.lineTo(L, -6); ctx.lineTo(L, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
const BOSS_LABEL = { boss: 'BOSS', main: 'MAIN BOSS', stage: 'STAGE BOSS' };
const rgbaOf = (col, a) => { const h = hexOf(col); return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`; };
// A point d along the outline of a w x h rectangle, clockwise from its top-left corner.
function framePoint(d, w, h) {
  if (d < w) return [d, 0]; d -= w;
  if (d < h) return [w, d]; d -= h;
  if (d < w) return [w - d, h]; d -= w;
  return [0, h - d];
}
function sparkle(x, y, r) {
  ctx.drawImage(glow(TH.css.gold), x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
  ctx.fillStyle = '#fff6cc'; ctx.beginPath(); ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill();
}
// Behind the main boss: slowly turning light rays and a breathing aura.
function bossUnder(br, w, h, now) {
  const stage = br.rank === 'stage', R = w * 0.56;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.translate(w / 2, h / 2); ctx.rotate(now / 3200 * (stage ? -1 : 1));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, rgbaOf(TH.css.gold, 0.26)); g.addColorStop(0.55, rgbaOf(stage ? TH.css.hot : TH.css.gold, 0.1)); g.addColorStop(1, rgbaOf(TH.css.gold, 0));
  ctx.fillStyle = g;
  for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, -R); ctx.lineTo(8, -R); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45 + 0.2 * Math.sin(now / 260);
  ctx.drawImage(glow(stage ? TH.css.hot : TH.special.boss[0]), -34, -30, w + 68, h + 60); ctx.restore();
}
// A light sweep crossing the main boss's body every 2.6 s (drawn inside its outline).
function bossSheen(br, w, h, now) {
  const p = ((now / 2600 + br.id * 0.13) % 1) * (w + 120) - 60;
  ctx.save(); brickPath(0, 0, w, h); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(p - 34, 0, p + 34, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,250,220,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(p - 34, h); ctx.lineTo(p - 8, 0); ctx.lineTo(p + 34, 0); ctx.lineTo(p + 8, h); ctx.closePath(); ctx.fill();
  ctx.restore();
}
// The big crown that sits on the main boss's top edge.
function bigCrown(cx, by, stage, a = 1) { // a: 0.35 on a faded phantom boss (v3.30)
  ctx.save(); ctx.translate(cx, by); if (stage) ctx.scale(1.18, 1.18);
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8 * a; ctx.drawImage(glow(TH.css.gold), -30, -34, 60, 52);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(0, -17, 0, 3); g.addColorStop(0, '#fff6c2'); g.addColorStop(1, '#ffae00');
  ctx.fillStyle = g; ctx.strokeStyle = 'rgba(90,45,0,.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-15, 3); ctx.lineTo(-16, -10); ctx.lineTo(-8, -3); ctx.lineTo(0, -15); ctx.lineTo(8, -3); ctx.lineTo(16, -10); ctx.lineTo(15, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (const [px, py] of [[-16, -11], [0, -16.5], [16, -11]]) { ctx.beginPath(); ctx.arc(px, py, 2.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = stage ? '#3ee6ff' : '#ff2b6a';
  ctx.beginPath(); ctx.moveTo(0, -5.5); ctx.lineTo(3.4, -1.5); ctx.lineTo(0, 2.5); ctx.lineTo(-3.4, -1.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(-1, -4, 1.4, 1.4);
  ctx.restore();
}
// On top of the other bricks: a double gold frame with corner ornaments and sparks running around
// it. Drawn after all bricks so neighbours never cover it.
function drawBossDecor(br, now) {
  if (br.faded) return; // (v3.30: a phantom boss's frame fades with it)
  const x = br.X + (br.kx || 0) + (br.ox || 0), y = br.Y + br.oy + (br.ky || 0), w = br.Wd, h = br.Ht, gold = TH.css.gold;
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = gold;
  ctx.globalAlpha = 0.6 + 0.35 * Math.sin(now / 180); ctx.lineWidth = 1.6; brickPath(-3.5, -3.5, w + 7, h + 7); ctx.stroke();
  ctx.globalAlpha = 0.4; ctx.lineWidth = 1; brickPath(-7, -7, w + 14, h + 14); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = 2.2; ctx.fillStyle = gold;
  for (const [cx, cy, sx, sy] of [[-7, -7, 1, 1], [w + 7, -7, -1, 1], [-7, h + 7, 1, -1], [w + 7, h + 7, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx, cy + sy * 13); ctx.lineTo(cx, cy); ctx.lineTo(cx + sx * 13, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx + 4, cy); ctx.lineTo(cx, cy + 4); ctx.lineTo(cx - 4, cy); ctx.closePath(); ctx.fill();
  }
  const per = 2 * (w + h + 28);
  for (let i = 0; i < 4; i++) {
    const [px, py] = framePoint((now / 1000 * 110 + i * per / 4) % per, w + 14, h + 14);
    sparkle(px - 7, py - 7, 3.5 + 1.8 * Math.sin(now / 110 + i * 1.7));
  }
  ctx.restore();
}
function crown(x, y) {
  ctx.beginPath(); ctx.moveTo(x, y + 11); ctx.lineTo(x, y + 2); ctx.lineTo(x + 4, y + 6); ctx.lineTo(x + 7.5, y);
  ctx.lineTo(x + 11, y + 6); ctx.lineTo(x + 15, y + 2); ctx.lineTo(x + 15, y + 11); ctx.closePath(); ctx.fill();
}
// Bricks are drawn without a save()/restore() each (v3.20). Every save() makes a state object on the
// browser's own garbage-collected heap (some 850 bytes); forty bricks a frame made most of what set off a
// full collection every two seconds, a short hitch on a phone. brickBase() reads the field's transform and
// the few settings a brick changes once, before the bricks; each brick builds its transform on that and
// puts the settings back when it is done.
let bA = 1, bB = 0, bC = 0, bD = 1, bE = 0, bF = 0, bJoin = 'miter', bAlign = 'start', bBase = 'alphabetic';
function brickBase() {
  const m = ctx.getTransform(); bA = m.a; bB = m.b; bC = m.c; bD = m.d; bE = m.e; bF = m.f;
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; bJoin = ctx.lineJoin; bAlign = ctx.textAlign; bBase = ctx.textBaseline;
}
function brickDone() {
  ctx.setTransform(bA, bB, bC, bD, bE, bF); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = bJoin; ctx.textAlign = bAlign; ctx.textBaseline = bBase;
}
// v3.28 theme bricks. A faded phantom brick: a dashed outline and a dim number, nothing to hit.
// (v3.30: a faded phantom boss too, with its name and skill badges)
function drawFaded(br, now) {
  const x = br.X + (br.kx || 0) + (br.ox || 0), y = br.Y + br.oy + (br.ky || 0), w = br.Wd, h = br.Ht, t = br.fadeT || 0, boss = br.type === 'boss';
  ctx.setTransform(bA, bB, bC, bD, bA * x + bC * y + bE, bB * x + bD * y + bF);
  ctx.globalAlpha = 0.14 + 0.5 * t; ctx.fillStyle = THEME_COL.phase; brickPath(0, 0, w, h); ctx.fill();
  ctx.globalAlpha = 0.7; ctx.strokeStyle = THEME_COL.phase; ctx.lineWidth = boss ? 2 : 1.5; ctx.setLineDash([4, 4]); brickPath(1, 1, w - 2, h - 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.globalAlpha = 0.55; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = boss ? br._font || `${TH.numWeight || ''} ${TH.numSize}px ${TH.num}` : `${TH.numWeight || ''} ${TH.numSize - 1}px ${TH.num}`;
  ctx.fillStyle = THEME_COL.phase; ctx.fillText(boss ? BOSS_LABEL[br.rank || 'boss'] + ' ' + fmt(br.hp) : fmt(br.hp), w / 2, h / 2 + 1);
  brickDone();
}
// v3.30 boss skills, drawn on the boss: armour plates down its sides (lit when a ball glances off), a heal glow and a green rim
// (regen), slime drips, a dashed rim on a solid phantom (it fades next turn), steel rivets (the rest: bossOverlay).
function bossMarks(br, w, h, now) {
  const sk = br.sk;
  if (sk.includes('armor')) {
    ctx.save(); brickPath(0, 0, w, h); ctx.clip();
    for (const x0 of [0, w - 7]) {
      const gr = ctx.createLinearGradient(x0, 0, x0 + 7, 0);
      gr.addColorStop(0, x0 ? '#3b4458' : '#e4ebf7'); gr.addColorStop(0.5, '#97a3bb'); gr.addColorStop(1, x0 ? '#e4ebf7' : '#3b4458');
      ctx.fillStyle = gr; ctx.fillRect(x0, -1, 7, h + 2);
      ctx.fillStyle = '#eef3ff'; for (const yy of [6, h - 11]) { ctx.beginPath(); ctx.arc(x0 + 3.5, yy, 1.2, 0, 6.283); ctx.fill(); }
    }
    if (br.plateSide > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = br.plateSide * 0.75; ctx.fillStyle = '#9fc2ff'; ctx.fillRect(0, 0, 7, h); ctx.fillRect(w - 7, 0, 7, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore();
  }
  if (sk.includes('regen')) {
    if (br.heal > 0) { ctx.globalAlpha = br.heal * 0.5; ctx.fillStyle = BOSS_SKILLS.regen.col; brickPath(0, 0, w, h); ctx.fill(); }
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(now / 300); ctx.strokeStyle = BOSS_SKILLS.regen.col; ctx.lineWidth = 2.4; brickPath(1.2, 1.2, w - 2.4, h - 2.4); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (sk.includes('slime')) {
    const wob = Math.sin(now / 220) * 2; ctx.fillStyle = BOSS_SKILLS.slime.col; ctx.globalAlpha = 0.85;
    for (const [fx, len] of [[0.22, 5 + wob], [0.5, 7 - wob], [0.78, 4 + wob]]) { rr(w * fx - 3, h - 2, 6, len, 3); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  if (sk.includes('phase')) {
    ctx.globalAlpha = 0.6 + 0.35 * Math.sin(now / 260); ctx.strokeStyle = BOSS_SKILLS.phase.col; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
    brickPath(1.2, 1.2, w - 2.4, h - 2.4); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  if (sk.includes('steel')) {
    ctx.fillStyle = 'rgba(30,34,48,.8)'; const i = sk.includes('armor') ? 9 : 4;
    for (const [rx, ry] of [[i, 5], [w - i - 3, 5], [i, h - 11], [w - i - 3, h - 11]]) ctx.fillRect(rx, ry, 3, 3);
  }
}
// Drawn after all the bricks, so nothing covers them: the drift arrow just outside the side the boss moves to next, a bomb
// boss's lit fuse and the skill badges.
function bossOverlay(br, now) {
  const sk = br.sk, w = br.Wd, h = br.Ht;
  ctx.save(); ctx.translate(br.X + (br.kx || 0) + (br.ox || 0), br.Y + br.oy + (br.ky || 0));
  if (br.faded) ctx.globalAlpha = 0.6;
  if (sk.includes('drift')) {
    const r = br.dir === 1, bob = Math.sin(now / 200) * 2, cx = r ? w + 9 + bob : -9 - bob, cy = h / 2, ux = r ? 1 : -1;
    ctx.fillStyle = BOSS_SKILLS.drift.col; ctx.beginPath(); ctx.moveTo(cx + ux * 6, cy); ctx.lineTo(cx - ux * 4, cy - 7); ctx.lineTo(cx - ux * 4, cy + 7); ctx.closePath(); ctx.fill();
  }
  if (sk.includes('bomb') && !br.faded) { // a fuse out of the top right corner, burning
    ctx.strokeStyle = '#e8c79a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(w - 12, 2); ctx.quadraticCurveTo(w - 5, -9, w + 3, -8); ctx.stroke(); ctx.lineCap = 'butt';
    const fl = 0.7 + 0.3 * Math.sin(now / 45) * Math.sin(now / 71);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl; ctx.drawImage(glow(BOSS_SKILLS.bomb.col), w + 3 - 11, -8 - 11, 22, 22);
    ctx.globalAlpha = 1; ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.arc(w + 3, -8, 1.8 + fl, 0, 6.283); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
  }
  skillBadges(br, w, now);
  ctx.restore();
}
// A round badge per skill on the boss's top edge, from the left: the skill's colour and a small sign.
function skillBadges(br, w, now) {
  const sk = br.sk, R = 7.5, a0 = ctx.globalAlpha;
  for (let i = 0; i < sk.length; i++) {
    const k = sk[i], col = BOSS_SKILLS[k].col, x = 11 + i * 18, y = -1;
    ctx.fillStyle = 'rgba(10,12,24,.92)'; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath();
    if (k === 'armor') { ctx.moveTo(x - 3.6, y - 3.6); ctx.lineTo(x + 3.6, y - 3.6); ctx.lineTo(x + 3.6, y); ctx.quadraticCurveTo(x + 3.4, y + 3.4, x, y + 4.4); ctx.quadraticCurveTo(x - 3.4, y + 3.4, x - 3.6, y); ctx.closePath(); ctx.fill(); }
    else if (k === 'regen') { ctx.fillRect(x - 4, y - 1.2, 8, 2.4); ctx.fillRect(x - 1.2, y - 4, 2.4, 8); }
    else if (k === 'slime') { ctx.moveTo(x, y - 4.5); ctx.quadraticCurveTo(x + 4.2, y + 0.5, x, y + 4); ctx.quadraticCurveTo(x - 4.2, y + 0.5, x, y - 4.5); ctx.fill(); }
    else if (k === 'phase') { ctx.arc(x, y - 0.5, 3.4, Math.PI, 0); ctx.lineTo(x + 3.4, y + 4); ctx.lineTo(x + 1.7, y + 2.8); ctx.lineTo(x, y + 4); ctx.lineTo(x - 1.7, y + 2.8); ctx.lineTo(x - 3.4, y + 4); ctx.closePath(); ctx.globalAlpha = a0 * (0.6 + 0.4 * Math.sin(now / 260)); ctx.fill(); ctx.globalAlpha = a0; }
    else if (k === 'drift') { ctx.moveTo(x - 4.5, y); ctx.lineTo(x - 1.5, y - 3); ctx.lineTo(x - 1.5, y + 3); ctx.closePath(); ctx.moveTo(x + 4.5, y); ctx.lineTo(x + 1.5, y - 3); ctx.lineTo(x + 1.5, y + 3); ctx.closePath(); ctx.fill(); }
    else if (k === 'nest') { ctx.ellipse(x, y + 0.4, 2.9, 3.8, 0, 0, 6.283); ctx.fill(); }
    else if (k === 'steel') { for (let a = 0; a < 6; a++) { const an = a * Math.PI / 3 + Math.PI / 6; ctx.lineTo(x + Math.cos(an) * 4, y + Math.sin(an) * 4); } ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(10,12,24,.92)'; ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 6.283); ctx.fill(); }
    else if (k === 'bomb') { ctx.arc(x - 0.6, y + 0.8, 3.2, 0, 6.283); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 1.6, y - 1.6); ctx.lineTo(x + 3.6, y - 3.8); ctx.stroke(); }
  }
}
// The marks on the other theme bricks: an arrow for the next move (drift), a plus that glows when it heals
// (regen), a dashed rim on a solid phantom brick (it fades next turn), an egg (nest), a ring round a chick.
function themeMarks(br, w, h, now) {
  const rim = (col, a) => { ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 2.2; brickPath(1.2, 1.2, w - 2.4, h - 2.4); ctx.stroke(); ctx.globalAlpha = 1; };
  if (br.drift) {
    rim(THEME_COL.drift, 0.85);
    const d = br.dir, bob = Math.sin(now / 200 + br.id) * 1.5, a = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][d], ux = Math.cos(a), uy = Math.sin(a);
    const cx = d === 1 ? w - 9 : d === 3 ? 9 : w / 2 + 16, cy = d === 0 ? 9 : d === 2 ? h - 9 : h / 2; // up/down: right of the number
    ctx.fillStyle = THEME_COL.drift; ctx.beginPath();
    ctx.moveTo(cx + ux * (6 + bob), cy + uy * (6 + bob)); ctx.lineTo(cx - ux * 3 - uy * 6, cy - uy * 3 + ux * 6); ctx.lineTo(cx - ux * 3 + uy * 6, cy - uy * 3 - ux * 6);
    ctx.closePath(); ctx.fill();
  }
  if (br.regen) {
    if (br.heal > 0) { ctx.globalAlpha = br.heal * 0.5; ctx.fillStyle = THEME_COL.regen; brickPath(0, 0, w, h); ctx.fill(); ctx.globalAlpha = 1; }
    rim(THEME_COL.regen, 0.6 + 0.3 * Math.sin(now / 300 + br.id));
    ctx.fillStyle = THEME_COL.regen; ctx.fillRect(4, 8, 11, 3); ctx.fillRect(8, 4, 3, 11);
  }
  if (br.phase) { // solid this turn: a dashed rim that pulses, it fades next turn
    ctx.globalAlpha = 0.6 + 0.35 * Math.sin(now / 260 + br.id); ctx.strokeStyle = THEME_COL.phase; ctx.lineWidth = 2.4; ctx.setLineDash([5, 3]);
    brickPath(1.2, 1.2, w - 2.4, h - 2.4); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  if (br.nest) {
    rim(THEME_COL.nest, 0.85);
    ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.ellipse(w - 11, 11, 4.2, 5.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = THEME_COL.nest; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(w - 11, 10, 7.5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  }
  if (br.chick) rim(THEME_COL.nest, 0.9);
}
function drawBrick(br, now) {
  if (isItem(br)) { drawItem(br, now); return; }
  if (br.type === 'wall') { // trick-level walls never squash or get shoved; a hit flashes them a little
    const x = br.X, y = br.Y + br.oy;
    ctx.setTransform(bA, bB, bC, bD, bA * x + bC * y + bE, bB * x + bD * y + bF);
    drawSprite(brickSprite('wall', '', br.Wd, br.Ht), br.Wd, br.Ht);
    if (br.flash > 0) { ctx.globalAlpha = br.flash * 0.45; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, br.Wd, br.Ht); ctx.globalAlpha = 1; }
    ctx.setTransform(bA, bB, bC, bD, bE, bF); return;
  }
  if (br.faded) { drawFaded(br, now); return; }
  const x = br.X + (br.kx || 0) + (br.ox || 0), y = br.Y + br.oy + (br.ky || 0), w = br.Wd, h = br.Ht, f = br.flash;
  // a shrunk slime is drawn smaller (squashing down when it shrinks); a nest's chick (v3.28) smaller still, growing as it hatches
  const sk = br.shrunk ? 0.85 + 0.15 * (br.pop || 0) : br.chick ? 0.74 * (1 - 0.45 * (br.pop || 0)) : 1;
  { // translate to the centre, squash (a hit), translate back: one matrix on top of the field's
    const kx = (1 + f * 0.1) * sk, ky = (1 - f * 0.06) * sk, tx = x + w / 2 - kx * w / 2, ty = y + h / 2 - ky * h / 2;
    ctx.setTransform(bA * kx, bB * kx, bC * ky, bD * ky, bA * tx + bC * ty + bE, bB * tx + bD * ty + bF);
  }
  let col = brickColor(br);
  const big = br.type === 'boss' && isBigBoss(br);
  if (br.type === 'boss') {
    const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, TH.special.boss[0]); g.addColorStop(1, TH.special.boss[1]); col = g;
  }
  if (big) bossUnder(br, w, h, now); // rays and aura behind the main boss
  brickBody(br, w, h, col, now);
  if (big) bossSheen(br, w, h, now);
  if (br.type === 'bomb') drawSprite(brickSprite('stripes', '', w, h), w, h);
  else if (br.type === 'steel') {
    ctx.fillStyle = 'rgba(30,34,48,.75)'; for (const [rx, ry] of [[4, 5], [w - 7, 5], [4, h - 8], [w - 7, h - 8]]) ctx.fillRect(rx, ry, 3, 3);
  } else if (br.type === 'slime') { // drips (the shortest stops at the edge, so no clip is needed)
    const wob = Math.sin(now / 200 + br.id) * 2; ctx.fillStyle = 'rgba(0,90,40,.35)';
    ctx.fillRect(7, h - 6, 6, Math.min(6, 6 + wob)); ctx.fillRect(w - 16, h - 6, 6, 4 - wob); ctx.fillRect(w / 2, h - 6, 5, 6);
  } else if (br.type === 'chest') {
    if ((now / 400 + br.id) % 3 < 1) { ctx.fillStyle = '#fff'; ctx.fillRect(6, 6, 3, 3); ctx.fillRect(5, 7, 5, 1); ctx.fillRect(7, 5, 1, 5); }
  }
  if (br.drift || br.regen || br.phase || br.nest || br.chick) themeMarks(br, w, h, now);
  if (br.armor || (br.type === 'boss' && STG.faces && !br.vault)) { // v3.23: the plate underneath, lit for a moment when a ball glances off
    drawSprite(brickSprite('armor', '', w, h), w, h);
    if (br.plate > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = br.plate * 0.75; ctx.fillStyle = '#9fc2ff'; ctx.fillRect(2, h - 7, w - 4, 7); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    if (br.type === 'boss' && S.lv.headshot) weakTop(w, now);
  }
  if (br.sk) bossMarks(br, w, h, now);
  drawCracks(br, w, h);
  const spr = TH.brick === 'neonx'; // the neon bricks' overlays come from brickSprite too
  if (spr && f > 0.25) { // hit: the edge splits into red/cyan for a moment
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f * 0.9;
    drawSprite(brickSprite('edge', '#ff2b6a', w, h), w, h, 2.5 * f); drawSprite(brickSprite('edge', '#00e5ff', w, h), w, h, -2.5 * f);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  if (br.frostUntil >= S.turn) { // 서리: an icy sheet and a frost line along the top
    if (spr) drawSprite(brickSprite('frost', '', w, h), w, h);
    else { ctx.save(); brickPath(0, 0, w, h); ctx.clip(); ctx.fillStyle = 'rgba(150,225,255,.22)'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(220,248,255,.7)'; for (let i = 4; i < w - 4; i += 9) ctx.fillRect(i, 2, 4, 2); ctx.restore(); }
  }
  if (br.acid || br.acidVis > 0.02) drawAcid(br, w, h, now);
  if (br.r >= ROWS - 2) {
    ctx.strokeStyle = `rgba(255,60,90,${0.5 + 0.5 * Math.sin(now / 120)})`; ctx.lineWidth = 3; ctx.strokeRect(-1, -1, w + 2, h + 2);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const label = br.vault ? 'NEED ' + Math.ceil(br.hp) : br.type === 'boss' ? BOSS_LABEL[br.rank || 'boss'] + ' ' + fmt(br.hp) : br.type === 'chest' ? 'XP ' + fmt(br.hp) : fmt(br.hp);
  if (br._lab !== label || br._labTh !== TH.id || br._labW !== w) { // long numbers (XP 15.6M) shrink to fit the brick; measured once per label
    let fs = br.type === 'boss' ? TH.numSize + (big ? 4 : 2) : TH.numSize;
    ctx.font = `${TH.numWeight || ''} ${fs}px ${TH.num}`;
    const lw = ctx.measureText(label).width;
    if (lw > w - 8) fs = Math.max(8, Math.floor(fs * (w - 8) / lw));
    br._lab = label; br._labTh = TH.id; br._labW = w; br._font = `${TH.numWeight || ''} ${fs}px ${TH.num}`;
  }
  ctx.font = br._font;
  if (TH.brick === 'glass') { ctx.fillStyle = 'rgba(0,0,30,.35)'; ctx.fillText(label, w / 2, h / 2 + 2.5); }
  const ink = TH.numInk === 'auto' ? inkFor(typeof col === 'string' ? col : TH.special.boss[0]) : TH.numInk;
  if (TH.numInk === 'auto' && ink === '#ffffff') { ctx.fillStyle = 'rgba(30,20,60,.25)'; ctx.fillText(label, w / 2, h / 2 + 2.5); }
  if (TH.numStroke) { ctx.strokeStyle = TH.numStroke; ctx.lineWidth = 3; ctx.strokeText(label, w / 2, h / 2 + 1); }
  ctx.fillStyle = ink; ctx.fillText(label, w / 2, h / 2 + 1);
  if (big && ctx.measureText(label).width + 52 <= w) { // a gold crown on each side of the name, when there is room (v3.24 classic bosses are 3 cells)
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = TH.css.gold;
    for (const x0 of [w / 2 - tw / 2 - 22, w / 2 + tw / 2 + 7]) crown(x0, h / 2 - 6);
  }
  if (f > 0 && spr) { ctx.globalAlpha = f * 0.85; drawSprite(brickSprite('fill', '#ffffff', w, h), w, h); ctx.globalAlpha = 1; }
  else if (f > 0) { ctx.fillStyle = `rgba(255,255,255,${f * 0.85})`; if (TH.brick === 'neonx') { brickPath(0, 0, w, h); ctx.fill(); } else if ({ jelly: 10, glass: 7, frost: 9, clay: 13, flat: 5 }[TH.brick]) { rr(0, 0, w, h, { jelly: 10, glass: 7, frost: 9, clay: 13, flat: 5 }[TH.brick]); ctx.fill(); } else ctx.fillRect(0, 0, w, h); }
  brickDone();
}

// Cracks spread as a brick loses HP: one set below 70%, a second below 40%.
function crackSet(br, w, h) {
  let seed = br.id * 9301 + 49297;
  const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const lines = [];
  for (let n = 0; n < 4; n++) {
    const side = Math.floor(r() * 4);
    let px = side === 0 ? 4 + r() * (w - 8) : side === 1 ? w - 1.5 : side === 2 ? 4 + r() * (w - 8) : 1.5;
    let py = side === 0 ? 1.5 : side === 1 ? 4 + r() * (h - 8) : side === 2 ? h - 2.5 : 4 + r() * (h - 8);
    const pts = [[px, py]], tx = w * (0.3 + r() * 0.4), ty = h * (0.3 + r() * 0.4);
    for (let k = 1; k <= 3; k++) { px += (tx - px) * 0.5 + (r() - 0.5) * 8; py += (ty - py) * 0.5 + (r() - 0.5) * 6; pts.push([px, py]); }
    lines.push(pts);
  }
  return lines;
}
function drawCracks(br, w, h) {
  const f = br.hp / br.maxHp;
  if (f > 0.7 || br.hp <= 0) return;
  const cr = br.cracks || (br.cracks = crackSet(br, w, h)), n = f > 0.4 ? 2 : 4, comic = TH.brick === 'comic';
  ctx.lineJoin = 'round'; // no clip: the lines start just inside the edge and run inward (crackSet)
  for (let pass = 0; pass < 2; pass++) { // a light edge, then the dark crack (plain loops: no arrays made every frame, v3.20)
    const off = pass ? 0 : 0.8;
    ctx.strokeStyle = pass ? (comic ? '#111' : 'rgba(0,0,20,.5)') : 'rgba(255,255,255,.45)'; ctx.lineWidth = pass ? (comic ? 2 : 1.4) : 1; ctx.beginPath();
    for (let i = 0; i < n; i++) { const L = cr[i]; for (let j = 0; j < L.length; j++) { const q = L[j]; if (j) ctx.lineTo(q[0] + off, q[1] + off); else ctx.moveTo(q[0] + off, q[1] + off); } }
    ctx.stroke();
  }
}
function drawShards() {
  if (TH.brick === 'neonx') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
    for (let i = 0; i < shards.length; i++) { const h = shards[i];
      const a = Math.min(1, h.life / 0.45);
      ctx.strokeStyle = h.col; ctx.globalAlpha = a * 0.45; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(h.x - h.vx * 0.03, h.y - h.vy * 0.03); ctx.lineTo(h.x, h.y); ctx.stroke();
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot);
      ctx.beginPath(); ctx.moveTo(h.pts[0][0], h.pts[0][1]); ctx.lineTo(h.pts[1][0], h.pts[1][1]); ctx.lineTo(h.pts[2][0], h.pts[2][1]); ctx.closePath();
      ctx.fillStyle = h.col; ctx.globalAlpha = a * 0.28; ctx.fill();
      ctx.globalAlpha = a; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return;
  }
  const edge = TH.brick === 'comic' ? '#111' : ['glass', 'neon', 'frost'].includes(TH.brick) ? 'rgba(255,255,255,.7)' : null;
  for (let i = 0; i < shards.length; i++) { const h = shards[i];
    ctx.globalAlpha = Math.min(1, h.life / 0.4);
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot);
    ctx.beginPath(); ctx.moveTo(h.pts[0][0], h.pts[0][1]); ctx.lineTo(h.pts[1][0], h.pts[1][1]); ctx.lineTo(h.pts[2][0], h.pts[2][1]); ctx.closePath();
    ctx.fillStyle = h.col; ctx.fill();
    ctx.fillStyle = h.shade > 0 ? `rgba(255,255,255,${h.shade})` : `rgba(0,0,0,${-h.shade})`; ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = TH.brick === 'comic' ? 1.6 : 0.8; ctx.stroke(); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------- particles ----------
// 부식 (v3.16): acid eats the brick instead of filling it. Blotches of corroded sludge with burning
// toxic-green rims spread in from its edges as the stacks build (eating into its neon outline), pitted
// with holes; bubbles fizz and pop on them, a drop of acid swells under the brick and falls, and a wisp
// of vapour rises. Stacks set how much is eaten (1: one small blotch, 7: most of the edges, 14+: nearly
// all); a brick the stacks will dissolve this turn is almost covered and its outline pulses. When the
// acid bursts at the end of the turn the blotches flare. The blotches are drawn once per brick and level
// into a small canvas (acidLayer); bubbles, drops and vapour are drawn live.
const ACID_SPOTS = 7;
function acidSpots(br) { // where a brick's blotches go (fixed per brick): five from its edges, two inside
  if (br._aS && br._aS.w === br.Wd && br._aS.h === br.Ht) return br._aS;
  const r = seeded((br.id * 7919) % 233280), w = br.Wd, h = br.Ht, spots = [];
  for (let i = 0; i < ACID_SPOTS; i++) {
    let x, y;
    if (i < 5) { const side = Math.floor(r() * 4); x = side < 2 ? 4 + r() * (w - 8) : side === 2 ? 1 : w - 1; y = side < 2 ? (side ? h - 1 : 1) : 4 + r() * (h - 8); }
    else { x = w * (0.22 + 0.56 * r()); y = h * (0.3 + 0.4 * r()); }
    const k = []; for (let j = 0; j < 13; j++) k.push(j % 2 ? 0.48 + 0.3 * r() : 0.75 + 0.25 * r()); // ragged, eaten edge
    const cracks = []; for (let j = 0; j < 3; j++) cracks.push([r() * Math.PI * 2, 0.5 + r() * 0.6, (r() - 0.5) * 0.9]); // hairline cracks out of the hole
    spots.push({ x, y, r0: 4 + r() * 3, grow: 7 + r() * 8, k, cracks, pits: [[r() - 0.5, r() - 0.5, 0.8 + r() * 0.9], [r() - 0.5, r() - 0.5, 0.5 + r() * 0.8]] });
  }
  spots.w = w; spots.h = h;
  return (br._aS = spots);
}
function blobPath(g, x, y, R, k) { // a lumpy closed curve through len(k) points round (x, y)
  const n = k.length, P = k.map((kk, i) => [x + Math.cos(i / n * Math.PI * 2) * R * kk, y + Math.sin(i / n * Math.PI * 2) * R * kk]);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m0 = mid(P[n - 1], P[0]);
  g.beginPath(); g.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const m = mid(P[i], P[(i + 1) % n]); g.quadraticCurveTo(P[i][0], P[i][1], m[0], m[1]); }
  g.closePath();
}
const acidCount = (sev) => Math.max(1, Math.ceil(sev * ACID_SPOTS));
const acidR = (s, i, n, sev) => s.r0 + s.grow * sev * (i < n - 1 ? 1 : Math.max(0.25, sev * ACID_SPOTS - (n - 1))); // the newest blotch grows in
function acidLayer(br, sev, ripe) {
  const f = Math.min(3, scale * dpr), key = Math.round(sev * 14) + (ripe ? 'r' : '') + '@' + f.toFixed(2);
  if (br._aL && br._aL.key === key) return br._aL.c;
  const w = br.Wd, h = br.Ht, c = (br._aL && br._aL.c) || document.createElement('canvas');
  c.width = Math.ceil(w * f); c.height = Math.ceil(h * f);
  const g = c.getContext('2d'); g.setTransform(f, 0, 0, f, 0, 0); g.clearRect(0, 0, w, h); g.lineJoin = 'round';
  const sp = acidSpots(br), n = acidCount(sev);
  for (let i = 0; i < n; i++) {
    const s = sp[i], R = acidR(s, i, n, sev);
    const sc = g.createRadialGradient(s.x, s.y, R * 0.8, s.x, s.y, R * 1.45); // scorched, weakened material round the hole
    sc.addColorStop(0, 'rgba(10,20,4,.55)'); sc.addColorStop(1, 'rgba(10,20,4,0)'); g.fillStyle = sc; g.beginPath(); g.arc(s.x, s.y, R * 1.45, 0, Math.PI * 2); g.fill();
    const gr = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, R); // the hole: black, a sickly green at its lip
    gr.addColorStop(0, 'rgba(1,4,1,.97)'); gr.addColorStop(0.72, 'rgba(6,18,3,.95)'); gr.addColorStop(1, 'rgba(40,95,10,.85)');
    blobPath(g, s.x, s.y, R, s.k); g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(166,255,61,.38)'; g.lineWidth = 2.6; g.stroke(); // the burning edge: a glow and a hot line
    g.strokeStyle = 'rgba(236,255,150,.95)'; g.lineWidth = 0.7; g.stroke();
    g.strokeStyle = 'rgba(150,230,60,.55)'; g.lineWidth = 0.6; g.beginPath(); // hairline cracks spreading from it
    for (const [a, l, bend] of s.cracks) { const x0 = s.x + Math.cos(a) * R * 0.95, y0 = s.y + Math.sin(a) * R * 0.95, L = R * l * (0.6 + sev); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a + bend) * L * 0.55, y0 + Math.sin(a + bend) * L * 0.55); g.lineTo(x0 + Math.cos(a - bend * 0.6) * L, y0 + Math.sin(a - bend * 0.6) * L); }
    g.stroke();
    for (const [px, py, pr] of s.pits) { // pits eaten into the sludge
      const x = s.x + px * R, y = s.y + py * R; g.beginPath(); g.arc(x, y, pr * (0.6 + sev * 0.6), 0, Math.PI * 2);
      g.fillStyle = 'rgba(0,0,0,.8)'; g.fill(); g.strokeStyle = 'rgba(190,255,90,.75)'; g.lineWidth = 0.5; g.stroke();
    }
  }
  g.globalCompositeOperation = 'destination-in'; brickPath(0, 0, w, h, g); g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over'; // cut to the outline once (no clip per frame)
  br._aL = { key, c }; return c;
}
function drawAcid(br, w, h, now) {
  const ripe = br.acid && acidDmg(br) >= br.hp, target = !br.acid ? 0 : ripe ? 1 : 0.2 + 0.7 * (1 - Math.exp(-br.acid / 7)), cur = br.acidVis || 0;
  br.acidVis = cur + (target - cur) * (target > cur ? 0.12 : 0.03); // eats in quickly, recedes slowly
  const sev = br.acidVis; if (sev < 0.03) return;
  const t = now / 1000 + br.id * 0.13, sp = acidSpots(br), n = acidCount(sev), layer = acidLayer(br, sev, ripe);
  ctx.drawImage(layer, 0, 0, w, h); // (no save/restore here: the settings are put back by hand, v3.20)
  if (br.acidFlash > 0.02) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = br.acidFlash; ctx.drawImage(layer, 0, 0, w, h); ctx.globalCompositeOperation = 'source-over'; br.acidFlash *= 0.9; } // it bursts: the burns flare
  ctx.lineWidth = 0.7; // fizz: bubbles swell on the blotches and pop
  for (let i = 0; i < n; i++) {
    const s = sp[i], R = acidR(s, i, n, sev);
    for (let j = 0; j < 2; j++) {
      const ph = (t * (0.85 + j * 0.37 + i * 0.09) + i * 0.29 + j * 0.5) % 1, an = (i * 3 + j * 5) * 0.9 + Math.floor(t * 0.85 + i * 0.4 + j * 0.6) * 2.1;
      const bx = s.x + Math.cos(an) * R * 0.45, by = s.y + Math.sin(an) * R * 0.45;
      if (bx < 2 || by < 2 || bx > w - 2 || by > h - 2) continue; // off the brick (there is no clip)
      if (ph < 0.82) { ctx.globalAlpha = 0.8; ctx.strokeStyle = '#d8ff9a'; ctx.beginPath(); ctx.arc(bx, by, 0.5 + ph * 2, 0, Math.PI * 2); ctx.stroke(); }
      else { ctx.globalAlpha = (1 - ph) * 3.2; ctx.strokeStyle = '#a6ff3d'; ctx.beginPath(); ctx.arc(bx, by, 2.2 + (ph - 0.82) * 14, 0, Math.PI * 2); ctx.stroke(); }
    }
  }
  ctx.globalAlpha = 1;
  if (ripe) { ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now / 90 + br.id); ctx.strokeStyle = '#c8ff6a'; ctx.lineWidth = 2; brickPath(0, 0, w, h); ctx.stroke(); ctx.globalAlpha = 1; }
  if (sev < 0.3) return;
  // a drop of acid swells under the brick, then falls
  const dp = 1.5 + (br.id % 5) * 0.21, ph = (t / dp) % 1, dx = 6 + (w - 12) * (((br.id * 7) % 10) / 10);
  ctx.fillStyle = '#a6ff3d';
  if (ph < 0.62) { const k = ph / 0.62, rr2 = 0.6 + 1.6 * k; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(dx, h + rr2 * 0.8, rr2, 0, Math.PI * 2); ctx.fill(); }
  else { const k = (ph - 0.62) / 0.38, dy = h + 2 + 70 * k * k, rr2 = 2.1; ctx.globalAlpha = 0.9 * (1 - k); ctx.beginPath(); ctx.arc(dx, dy, rr2, 0, Math.PI * 2); ctx.moveTo(dx - rr2 * 0.8, dy - rr2 * 0.5); ctx.lineTo(dx, dy - rr2 * 2.6); ctx.lineTo(dx + rr2 * 0.8, dy - rr2 * 0.5); ctx.fill(); }
  // and a wisp of vapour rises off the top
  const vq = (t / 1.9 + 0.5) % 1, vx = sp[0].x + Math.sin(t * 2 + br.id) * 3, vr = 5 + 10 * vq;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - vq) * 0.32 * sev; ctx.drawImage(glow('#a6ff3d'), vx - vr, -4 - 20 * vq - vr, vr * 2, vr * 2);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
// The ACID total over the field while the corroded bricks burst (counts up, pops on each one).
function drawAcidLabel() {
  const A = S.acidLabel; if (!A || !A.total) return;
  const a = Math.min(1, A.life / 0.35), sc = 1 + A.pop * 0.12, y = H * 0.22;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, y); ctx.scale(sc, sc); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = DISP(7); if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  ctx.fillStyle = UPG.acid.col; ctx.fillText('ACID', 2, -15);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.5; ctx.drawImage(glow(UPG.acid.col), -60, -22, 120, 52); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; // a glow sprite, not a blur
  ctx.font = DISP(17); ctx.fillStyle = '#efffd8'; ctx.fillText(fmtDmg(Math.round(A.total * 10) / 10), 0, 4);
  ctx.globalAlpha = a * 0.8; ctx.strokeStyle = UPG.acid.col; ctx.lineWidth = 1;
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 46, -15); ctx.lineTo(d * 74, -15); ctx.stroke(); }
  ctx.restore();
}
let smokeCv = null; // a soft grey puff, drawn over (not added to) what is behind it
function smokeSprite() {
  if (!smokeCv) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(120,112,130,1)'); gr.addColorStop(0.5, 'rgba(80,76,92,.55)'); gr.addColorStop(1, 'rgba(50,48,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); smokeCv = c; }
  return smokeCv;
}
// Particles (v3.20): drawn in batches. Each particle goes into a group by kind, colour and (for lines)
// width, and within it by fade step (alpha in sixths); each group and step is one path and one fill or
// stroke with the canvas state set once. A busy volley drew 100-400 particles one by one, each with
// 9-13 canvas calls (half of all the calls in a frame). The few kinds with their own turn (confetti,
// shards, chips, ice, coins) are still drawn one by one.
const PA = 6, pGroups = new Map(), pLive = [];
const P_SOLO = { confetti: 1, shard: 1, chip: 1, ice: 1 };
// the order the batched kinds are drawn in: the plain ones first, then the ones that add light
const P_ORDER = ['coin', 'smoke', 'drop', 'bubble', 'rect', 'fume', 'dust', 'bit', 'spark', 'ember', 'glint']; // (coins batched since v3.22)
function pGroupOf(p) {
  const kind = P_ORDER.includes(p.kind) ? p.kind : 'rect';
  const w = kind === 'spark' ? Math.max(0.5, Math.round(p.size * 1.2) / 2) : kind === 'ember' ? Math.max(1, Math.round(p.size * 2) / 2) : 0;
  const key = kind + p.col + w; let g = pGroups.get(key);
  if (!g) { if (pGroups.size > 800) pGroups.clear(); g = { kind, col: p.col, w, on: false, b: [], n: [] }; for (let i = 0; i <= PA; i++) { g.b.push([]); g.n.push(0); } pGroups.set(key, g); }
  return g;
}
// The few particles that turn (confetti, shards, chips, ice) set one matrix on top of the field's instead of
// save/translate/rotate/restore (v3.20: every save() is an object on the browser's garbage-collected heap).
let pA = 1, pB = 0, pC = 0, pD = 1, pE = 0, pF = 0;
function pTurn(x, y, rot, sx) {
  const c = Math.cos(rot), s = Math.sin(rot), l0 = c * sx, l1 = s * sx;
  ctx.setTransform(pA * l0 + pC * l1, pB * l0 + pD * l1, pC * c - pA * s, pD * c - pB * s, pA * x + pC * y + pE, pB * x + pD * y + pF);
}
function drawPartSolo(p) {
  const a = Math.min(1, p.life / p.max * 1.6), s = p.size;
  ctx.globalAlpha = a; ctx.fillStyle = p.col;
  if (p.kind === 'confetti') {
    pTurn(p.x, p.y, p.rot, Math.cos(p.rot * 2)); ctx.fillRect(-s / 2, -s / 4, s, s / 2);
  } else if (p.kind === 'shard') {
    pTurn(p.x, p.y, p.rot, 1);
    ctx.beginPath(); ctx.moveTo(-s, -s * 0.6); ctx.lineTo(s, -s * 0.2); ctx.lineTo(-s * 0.2, s); ctx.closePath();
    ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (p.kind === 'chip') { // a chip of brick knocked off by the iron ball
    pTurn(p.x, p.y, p.rot, 1); ctx.fillRect(-s / 2, -s * 0.35, s, s * 0.7);
  } else { // ice: a shard of ice from a frozen brick
    pTurn(p.x, p.y, p.rot, 1); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.55, s * 0.6); ctx.lineTo(-s * 0.5, s * 0.4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  ctx.setTransform(pA, pB, pC, pD, pE, pF);
}
// a circle as its own subpath of the current path (no line joining it to the one before)
function pDot(x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.283); }
function drawPartGroup(g, add) {
  const col = g.col, kind = g.kind;
  ctx.globalCompositeOperation = kind === 'smoke' || kind === 'drop' || kind === 'bubble' || kind === 'rect' || kind === 'coin' ? 'source-over' : add;
  ctx.fillStyle = col; ctx.strokeStyle = col;
  if (kind === 'spark' || kind === 'ember') { ctx.lineWidth = g.w; ctx.lineCap = kind === 'ember' ? 'round' : 'butt'; }
  else if (kind === 'bubble') ctx.lineWidth = 1;
  for (let q = 1; q <= PA; q++) {
    const L = g.b[q], n = g.n[q]; if (!n) continue;
    const a = q / PA; ctx.globalAlpha = a;
    if (kind === 'spark' || kind === 'ember') { // a short streak along the flight
      const k = kind === 'spark' ? 0.035 : 0.03; ctx.beginPath();
      for (let i = 0; i < n; i++) { const p = L[i]; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k); }
      ctx.stroke();
      if (kind === 'ember' && !bgLite) { // and a glow round each ember
        const gl = glow(col); ctx.globalAlpha = a * 0.45;
        for (let i = 0; i < n; i++) { const p = L[i], r = p.size * 2.6; ctx.drawImage(gl, p.x - r, p.y - r, r * 2, r * 2); }
      }
    } else if (kind === 'coin') { // a spinning gold coin
      ctx.beginPath(); for (let i = 0; i < n; i++) { const p = L[i], rx = Math.max(0.6, p.size * Math.abs(Math.cos(p.rot))); ctx.moveTo(p.x + rx, p.y); ctx.ellipse(p.x, p.y, rx, p.size, 0, 0, 6.283); }
      ctx.fillStyle = '#ffd54a'; ctx.fill(); ctx.strokeStyle = '#a8740a'; ctx.lineWidth = 1; ctx.stroke();
    } else if (kind === 'bit') { // a digital bit: a crisp square
      for (let i = 0; i < n; i++) { const p = L[i]; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); }
    } else if (kind === 'rect') {
      for (let i = 0; i < n; i++) { const p = L[i], s = p.size; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
    } else if (kind === 'dust') { // a soft dot with a faint halo
      ctx.beginPath(); for (let i = 0; i < n; i++) { const p = L[i]; pDot(p.x, p.y, p.size * 0.6); } ctx.fill();
      ctx.globalAlpha = a * 0.35; ctx.beginPath(); for (let i = 0; i < n; i++) { const p = L[i]; pDot(p.x, p.y, p.size * 1.6); } ctx.fill();
    } else if (kind === 'glint') { // a four-point twinkle (ANNIHILATION's gold rain)
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const p = L[i], r = p.size * 2.4 * (0.55 + 0.45 * Math.sin(p.rot * 2.2));
        ctx.moveTo(p.x, p.y - r); ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
        ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
      }
      ctx.fill();
    } else if (kind === 'drop' || kind === 'bubble') { // acid: a drop, or a hollow bubble, with a glint
      ctx.beginPath(); for (let i = 0; i < n; i++) { const p = L[i]; pDot(p.x, p.y, p.size); }
      if (kind === 'drop') ctx.fill(); else ctx.stroke();
      ctx.fillStyle = '#f2ffe0'; ctx.globalAlpha = a * 0.8; ctx.beginPath();
      for (let i = 0; i < n; i++) { const p = L[i], s = p.size; pDot(p.x - s * 0.35, p.y - s * 0.35, kind === 'drop' ? s * 0.35 : Math.max(0.5, s * 0.28)); }
      ctx.fill(); ctx.fillStyle = col;
    } else { // smoke and fume: a soft puff that swells as it rises
      const smoke = kind === 'smoke', img = smoke ? smokeSprite() : glow(col);
      ctx.globalAlpha = a * (smoke ? 0.38 : 0.3);
      for (let i = 0; i < n; i++) { const p = L[i], r = p.size * (1 + (1 - p.life / p.max) * (smoke ? 1.6 : 2.2)); ctx.drawImage(img, p.x - r, p.y - r, r * 2, r * 2); }
    }
  }
}
function drawParticles() {
  { const m = ctx.getTransform(); pA = m.a; pB = m.b; pC = m.c; pD = m.d; pE = m.e; pF = m.f; }
  let nLive = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (P_SOLO[p.kind]) { drawPartSolo(p); continue; }
    if (p.kind === 'bit' && p.life < 0.6 && Math.floor(p.life * 20) % 2) continue; // bits blink as they fade
    const q = Math.round(Math.min(1, p.life / p.max * 1.6) * PA); if (q <= 0) continue;
    const g = p._g || (p._g = pGroupOf(p));
    if (!g.on) { g.on = true; pLive[nLive++] = g; }
    g.b[q][g.n[q]++] = p;
  }
  if (nLive) {
    const add = TH.light ? 'source-over' : 'lighter';
    for (let k = 0; k < P_ORDER.length; k++) { const kind = P_ORDER[k]; for (let i = 0; i < nLive; i++) if (pLive[i].kind === kind) drawPartGroup(pLive[i], add); }
    for (let i = 0; i < nLive; i++) { const g = pLive[i]; g.on = false; for (let q = 0; q <= PA; q++) g.n[q] = 0; } // counts, not lengths: the arrays keep their room
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
  }
  ctx.globalAlpha = 1;
}

// ---------- multi-break light (v3.15 "holo"): a sci-fi HUD locks onto the bricks that broke ----------
// Every tier: the field's hidden hex grid lights up in a wave from the break, cells flickering afterwards
// (v3.18: the targeting reticle that locked onto the break is gone; it read as an aiming sight). Each tier
// adds to the one below:
// SMASH        a scan beam sweeps the screen
// DEVASTATION  laser lines shoot to the edges, data streams rise, the screen's corners get HUD brackets,
//              scanlines and a glitch on impact
// ANNIHILATION a turning wireframe globe with an orbit, a second hex wave, everything in gold and white
// The first second is the impact; the rest (about 3 s more) is a quiet holographic afterglow.
const easeOut = k => 1 - Math.pow(1 - k, 3);
const HEX_R = 15;
// hex cells (pointy-top, fixed to the field so the pattern doesn't move) within rMax of (cx, cy)
function hexCells(cx, cy, rMax, fn) { // only cells on screen
  const dx = Math.sqrt(3) * HEX_R, dy = 1.5 * HEX_R, y0 = Math.max(cy - rMax, -FOY - HEX_R), y1 = Math.min(cy + rMax, VH - FOY + HEX_R);
  for (let row = Math.floor(y0 / dy); row <= Math.ceil(y1 / dy); row++) {
    const y = row * dy, off = row & 1 ? dx / 2 : 0;
    for (let col = Math.floor((Math.max(cx - rMax, -HEX_R) - off) / dx); col <= Math.ceil((Math.min(cx + rMax, W + HEX_R) - off) / dx); col++) {
      const x = col * dx + off, d = Math.hypot(x - cx, y - cy);
      if (d <= rMax) fn(x, y, d, (row * 977 + col * 131) >>> 0);
    }
  }
}
function hexTo(P, x, y, r) { for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; i ? P.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : P.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)); } P.closePath(); }
// the hex wave: cells near the expanding front glow (three brightness buckets, one stroke each)
function hexWave(x, y, front, band, col, a) {
  if (a <= 0.01) return;
  const B = [new Path2D(), new Path2D(), new Path2D()]; let any = false;
  hexCells(x, y, front + band, (cx, cy, d) => { const k = 1 - Math.abs(d - front) / band; if (k > 0) { hexTo(B[k > 0.66 ? 2 : k > 0.33 ? 1 : 0], cx, cy, HEX_R - 1.5); any = true; } });
  if (!any) return;
  ctx.strokeStyle = col; ctx.lineWidth = 1.3;
  B.forEach((P, i) => { ctx.globalAlpha = a * [0.22, 0.5, 0.95][i]; ctx.stroke(P); }); // (v3.19: no faint fill of the bright cells)
}
// afterglow: a scatter of cells inside rMax blink on and off
function hexFlicker(x, y, rMax, t, col, a) {
  if (a <= 0.01) return;
  const P = new Path2D(), tick = Math.floor(t * 9);
  hexCells(x, y, rMax, (cx, cy, d, h) => { if ((h + tick * 7) % 11 === 0 && d > 18) hexTo(P, cx, cy, HEX_R - 1.5); });
  ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke(P);
}
// a turning wireframe globe (ANNIHILATION): tilted latitudes, meridians, an orbit with a satellite
function wireGlobe(x, y, R, t, c1, c2, a) {
  const tilt = 0.38;
  ctx.globalAlpha = a; ctx.lineWidth = 1; ctx.strokeStyle = c1;
  for (let k = -3; k <= 3; k++) { const ph = k * Math.PI / 8; ctx.beginPath(); ctx.ellipse(x, y + R * Math.sin(ph) * Math.cos(tilt), R * Math.cos(ph), Math.max(0.1, R * Math.cos(ph) * Math.sin(tilt)), 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = c2;
  for (let j = 0, nm = bgLite ? 3 : 6; j < nm; j++) { const th = t * 0.9 + j * Math.PI / nm; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, R * Math.abs(Math.cos(th))), R, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = a * 0.8; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(x, y, R * 1.55, R * 0.36, -0.32, 0, Math.PI * 2); ctx.stroke();
  const o = t * 1.7, sx = x + Math.cos(o) * R * 1.55, sy = y + Math.sin(o) * R * 0.36;
  const rx = sx - x, ry = sy - y, c = Math.cos(-0.32), sn = Math.sin(-0.32);
  ctx.globalAlpha = a; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + rx * c - ry * sn, y + rx * sn + ry * c, 2.6, 0, Math.PI * 2); ctx.fill();
}
// big L brackets in the screen's corners, with ticks along the edges
function screenBrackets(col, a, grow) {
  if (a <= 0.01) return;
  const top = -FOY + 6, bot = VH - FOY - 6, l = 34 * grow, lft = 6, rgt = W - 6;
  ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(lft, top + l); ctx.lineTo(lft, top); ctx.lineTo(lft + l, top); ctx.moveTo(rgt - l, top); ctx.lineTo(rgt, top); ctx.lineTo(rgt, top + l);
  ctx.moveTo(rgt, bot - l); ctx.lineTo(rgt, bot); ctx.lineTo(rgt - l, bot); ctx.moveTo(lft + l, bot); ctx.lineTo(lft, bot); ctx.lineTo(lft, bot - l);
  ctx.stroke(); ctx.lineWidth = 1; ctx.globalAlpha = a * 0.6; ctx.beginPath();
  for (let y = top + 60; y < bot - 50; y += 38) { ctx.moveTo(lft, y); ctx.lineTo(lft + 6, y); ctx.moveTo(rgt, y); ctx.lineTo(rgt - 6, y); }
  ctx.stroke();
}
const bitY = new Float32Array(96), bitQ = new Int8Array(96); // the data streams' bits, one fx at a time
function drawMultiFx() {
  if (!mbFx.length) return;
  ctx.save(); ctx.globalCompositeOperation = TH.light ? 'source-over' : 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let q = 0; q < mbFx.length; q++) { const f = mbFx[q];
    const lv = f.lv, x = f.x, y = f.y, t = f.t, gold = lv >= 3;
    const c1 = gold ? TH.css.gold : f.c1, c2 = gold ? '#ffffff' : f.c2;
    // fade: the afterglow eases out over the last 60%; a tier superseded by a higher one in the same chain goes in 0.25 s
    const tail = clamp(1 - (t / f.max - 0.4) / 0.6, 0, 1), cut = f.cutAt == null ? 1 : clamp(1 - (t - f.cutAt) / 0.25, 0, 1), A = tail * cut;
    if (A <= 0.005) continue;
    const imp = clamp(1 - t / 0.9, 0, 1); // 1 at impact, 0 after the first 0.9 s
    // impact flash: a small hot core
    if (t < 0.35) { const k = t / 0.35, rc = [40, 60, 80, 120][lv] * (0.5 + 0.5 * easeOut(k)); ctx.globalAlpha = (1 - k) * 0.7 * cut; ctx.drawImage(glow(gold ? '#fff2cc' : c1), x - rc, y - rc, rc * 2, rc * 2); }
    // hex wave from the break (ANNIHILATION sends a second, wider one), then flickering cells
    const W1 = [150, 210, 280, 360][lv], kw = Math.min(1, t / (0.75 + lv * 0.12));
    if (kw < 1 && f.cutAt == null) hexWave(x, y, W1 * easeOut(kw), 30, c1, 1 - kw); // a tier overtaken by the next one leaves the wave to it
    if (gold) { const k2 = Math.min(1, Math.max(0, t - 0.3) / 1.1); if (k2 > 0 && k2 < 1) hexWave(x, y, 520 * easeOut(k2), 34, c2, (1 - k2) * 0.45 * cut); }
    if (!bgLite && lv >= 1) hexFlicker(x, y, W1 * 0.8, t, c1, A * 0.32 * clamp(t / 0.6, 0, 1)); // lighter graphics and plain BREAKs skip the afterglow's flicker
    const R0 = [34, 44, 56, 70][lv]; // the laser lines start this far out
    if (lv >= 1) { // the scan beam: down the whole screen from the top, with a trail
      const ksb = Math.min(1, t / 1.0);
      if (ksb < 1) {
        const top = -FOY, bot = VH - FOY, sy = top + (bot - top) * easeOut(ksb), g = ctx.createLinearGradient(0, sy - 90, 0, sy);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, hexOf(c1) + '55');
        ctx.globalAlpha = (1 - ksb) * cut; ctx.fillStyle = g; ctx.fillRect(0, sy - 90, W, 90);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, sy - 1, W, 2);
      }
    }
    if (lv >= 2) {
      // laser lines to the edges: they shoot out, then thin into a faint fan
      const kl = Math.min(1, t / 0.22), n = gold ? 28 : 18, rot = f.seed * 0.5, la = (0.2 + 0.7 * imp) * clamp(1 - (t - 1.1) / 0.9, 0, 1) * cut; // gone by 2 s
      if (la > 0.01) {
        const G = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], r0 = R0 * 1.3; // by colour (white every 3rd) and brightness (every 2nd dimmer)
        for (let i = 0; i < n; i++) { const an = rot + i / n * Math.PI * 2, L = (380 + ((i * 53) % 7) * 30) * easeOut(kl), P = G[(i % 3 ? 0 : 2) + (i % 2)]; P.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); P.lineTo(x + Math.cos(an) * (r0 + L), y + Math.sin(an) * (r0 + L)); }
        ctx.lineWidth = 1; G.forEach((P, j) => { ctx.globalAlpha = la * (j % 2 ? 0.7 : 1); ctx.strokeStyle = j < 2 ? c1 : '#ffffff'; ctx.stroke(P); });
      }
      // data streams: columns of bits rising from the break, filled together by colour and one of six alpha
      // steps (v3.22: 96 fills a frame for each DEVASTATION or ANNIHILATION on screen)
      if (t < 2.4) {
        const base = (1 - t / 2.4) * 0.8 * cut;
        for (let c = 0, i = 0; c < 16; c++) {
          const sp = 120 + ((c * 37) % 5) * 30;
          for (let k = 0; k < 6; k++, i++) { const yy = y - ((t * sp + k * 26 + c * 13) % 220); bitY[i] = yy; bitQ[i] = Math.round((1 - Math.abs(yy - y) / 220) * base * PA); }
        }
        for (let white = 0; white < 2; white++) { ctx.fillStyle = white ? '#ffffff' : c1;
          for (let q = 1; q <= PA; q++) { let any = false;
            for (let c = 0, i = 0; c < 16; c++) for (let k = 0; k < 6; k++, i++) {
              if (bitQ[i] !== q || ((c + k) % 4 === 0) !== (white === 1)) continue;
              if (!any) { ctx.beginPath(); any = true; } const sq = (c + k) % 3; ctx.rect(x + (c - 7.5) * 15, bitY[i], sq ? 2 : 3, sq ? 4 : 2);
            }
            if (any) { ctx.globalAlpha = q / PA; ctx.fill(); }
          } }
      }
      // screen corners in HUD brackets (they spring out, then stay faintly for the afterglow)
      screenBrackets(gold ? TH.css.gold : c2, A * (0.45 + 0.55 * imp), 0.6 + 0.4 * easeOut(Math.min(1, t / 0.3)));
    }
    if (gold) wireGlobe(x, y, 62 + 10 * easeOut(Math.min(1, t / 0.5)), t + f.seed, c1, '#7ff6ff', A * (0.4 + 0.5 * imp));
  }
  // scanlines in a band round a DEVASTATION or ANNIHILATION for its first 2.5 s
  for (let i = 0; i < mbFx.length; i++) { const f = mbFx[i];
    if (f.lv < 2 || f.cutAt != null || f.t > 2.5) continue;
    const a = clamp(1 - (f.t - 1.5), 0, 1) * Math.min(1, f.t / 0.1), off = (performance.now() / 40) % 4, y0 = Math.max(-FOY, f.y - 150), y1 = Math.min(VH - FOY, f.y + 150);
    ctx.save(); ctx.translate(0, off); ctx.globalAlpha = a * 0.08; ctx.fillStyle = scanPattern(); ctx.fillRect(0, y0 - off, W, y1 - y0); ctx.restore();
  }
  ctx.restore();
}
let scanPat = null; // one 1-in-4 line, repeated: a single fill instead of hundreds
function scanPattern() {
  if (!scanPat) { const c = document.createElement('canvas'); c.width = 4; c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 4, 1); scanPat = ctx.createPattern(c, 'repeat'); }
  return scanPat;
}
// One copy of the finished frame for the post effects that redraw it offset (glitch bands, ghosting).
// Drawing the canvas onto itself makes the browser copy the whole frame for every call (two to eight a
// frame after a big break, a hitch on phones); this copies it once and draws from the copy (v3.18).
let snapCv = null;
function frameSnapshot() {
  if (!snapCv || snapCv.width !== cv.width || snapCv.height !== cv.height) { snapCv = document.createElement('canvas'); snapCv.width = cv.width; snapCv.height = cv.height; }
  const g = snapCv.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(cv, 0, 0); return snapCv;
}
// right after the impact of a DEVASTATION or ANNIHILATION, a few horizontal bands of the frame slip
// sideways (drawn over the finished frame, in device pixels). Each band is copied out on its own
// (v3.19: the whole frame was copied first, a full-screen copy on every one of those frames).
let bandCv = null;
function glitchBands() {
  let k = 0; for (let i = 0; i < mbFx.length; i++) { const f = mbFx[i]; if (f.lv >= 2 && f.t < 0.3) k = Math.max(k, 1 - f.t / 0.3); }
  if (k <= 0) return;
  const n = 3 + Math.floor(k * 3), w = cv.width, hMax = Math.ceil(28 * dpr * scale) + 1;
  if (!bandCv || bandCv.width !== w || bandCv.height < hMax) { bandCv = document.createElement('canvas'); bandCv.width = w; bandCv.height = hMax; }
  const bg = bandCv.getContext('2d'); bg.globalCompositeOperation = 'copy';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < n; i++) {
    const h = Math.round((6 + rnd() * 22) * dpr * scale), y = Math.floor(rnd() * (cv.height - h)), dx = Math.round((rnd() - 0.5) * 24 * k * dpr * scale);
    bg.drawImage(cv, 0, y, w, h, 0, 0, w, h); ctx.drawImage(bandCv, 0, 0, w, h, dx, y, w, h);
  }
  ctx.restore();
}

// ---------- callouts: one lane, thin type with a soft glow and hairlines that open out ----------
const CALLOUT_Y = H * 0.4;
function drawCallout(bw) {
  const age = bw.max - bw.life, e = 1 - Math.pow(1 - Math.min(1, age / 0.18), 3); // ease-out in
  const tier = bw.tier ?? -1; // multi-break tier 0-3 (BREAK ... ANNIHILATION), -1 for other callouts
  const out = Math.min(1, bw.life / 0.24), col = tier >= 0 ? TIER_COL()[tier][0] : bw.col || TH.accent;
  const size = Math.round(bw.size * 0.8), y = (S.banner ? H * 0.24 : CALLOUT_Y) - (1 - out) * 10; // above a banner
  ctx.save(); ctx.globalAlpha = e * out; ctx.translate(W / 2, y); const sc = 1 + (0.1 + Math.max(0, tier) * 0.06) * (1 - e); ctx.scale(sc, sc);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = DISP(size);
  const sp = (0.34 - 0.16 * e) * size;
  if ('letterSpacing' in ctx) ctx.letterSpacing = sp + 'px';
  const tw = ctx.measureText(bw.s).width, half = tw / 2 + 16, L = 26 + 44 * e;
  { // a soft dark band so the words read over bright explosions
    const bh = size * TH.dsz * (bw.sub ? 2.4 : 1.8), by = bw.sub ? size * TH.dsz * 0.3 : 0;
    const bg = ctx.createLinearGradient(-W / 2, 0, W / 2, 0);
    bg.addColorStop(0, 'rgba(3,4,9,0)'); bg.addColorStop(0.5, 'rgba(3,4,9,.5)'); bg.addColorStop(1, 'rgba(3,4,9,0)');
    ctx.fillStyle = bg; ctx.fillRect(-W / 2, by - bh / 2, W, bh);
  }
  // hairlines either side (from DEVASTATION a second, thinner pair and a diamond at the inner ends)
  for (const d of [-1, 1]) {
    const g = ctx.createLinearGradient(d * half, 0, d * (half + L), 0);
    g.addColorStop(0, hexOf(col) + 'ee'); g.addColorStop(1, hexOf(col) + '00');
    ctx.fillStyle = g; ctx.fillRect(d > 0 ? half : -half - L, -0.75, L, 1.5);
    if (tier >= 2) {
      ctx.globalAlpha = e * out * 0.6; ctx.fillRect(d > 0 ? half + 6 : -half - L * 0.7 - 6, -4.5, L * 0.7, 0.8); ctx.fillRect(d > 0 ? half + 6 : -half - L * 0.7 - 6, 3.7, L * 0.7, 0.8);
      ctx.globalAlpha = e * out; ctx.fillStyle = col; ctx.save(); ctx.translate(d * (half - 2), 0); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.2, -2.2, 4.4, 4.4); ctx.restore();
    }
  }
  let g = ctx.createLinearGradient(0, -size * 0.7, 0, size * 0.7);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#ffffff'); g.addColorStop(1, col);
  if (tier >= 3) { // ANNIHILATION: gold foil with a moving sheen
    const off = ((age * 260) % (tw * 2 + 120)) - tw - 60;
    g = ctx.createLinearGradient(off - 90, -size, off + 90, size);
    g.addColorStop(0, '#ffd23f'); g.addColorStop(0.45, '#fff6d0'); g.addColorStop(0.55, '#ffffff'); g.addColorStop(1, '#ff9f1a');
  }
  if (tier >= 3 && age < 0.5) { // ANNIHILATION: the word arrives split into red and cyan
    const k = 1 - age / 0.5; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e * out * 0.55 * k;
    ctx.fillStyle = '#ff2b6a'; ctx.fillText(bw.s, sp / 2 - 3 * k - 1, 0); ctx.fillStyle = '#00e5ff'; ctx.fillText(bw.s, sp / 2 + 3 * k + 1, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = e * out;
  }
  ctx.save();
  if (tier === 1) { // SMASH: leans forward, with a short motion trail
    ctx.transform(1, 0, -0.16, 1, 0, 0);
    if (age < 0.3) { const k = 1 - age / 0.3; ctx.fillStyle = col; for (let i = 3; i >= 1; i--) { ctx.globalAlpha = e * out * 0.18 * k * (4 - i) / 3; ctx.fillText(bw.s, sp / 2 - i * 11 * k, 0); } ctx.globalAlpha = e * out; }
  }
  { const a0 = ctx.globalAlpha; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a0 * (0.45 + Math.max(0, tier) * 0.06); ctx.drawImage(glow(col), sp / 2 - tw / 2 - 28, -size * 1.15, tw + 56, size * 2.3); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a0; } // a glow sprite behind the word, not a blur (v3.19)
  ctx.fillStyle = g;
  if (tier === 2 && age < 0.42) { // DEVASTATION: the word lands in three sliced bands that snap together
    const k = 1 - age / 0.42, hh = size * TH.dsz;
    [[-hh, -hh * 0.18, 7], [-hh * 0.18, hh * 0.22, -6], [hh * 0.22, hh, 5]].forEach(([y0, y1, dx], i) => {
      ctx.save(); ctx.beginPath(); ctx.rect(-W, y0, W * 2, y1 - y0); ctx.clip(); ctx.fillText(bw.s, sp / 2 + dx * k * (i === 1 && age < 0.1 ? 1.6 : 1), 0); ctx.restore(); });
  } else ctx.fillText(bw.s, sp / 2, 0);
  if (tier >= 3) { ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.strokeText(bw.s, sp / 2, 0); }
  ctx.restore();
  if (tier >= 0) { // a band of light sweeps across the word once
    const p = (age - 0.14) / (0.5 + tier * 0.08);
    if (p > 0 && p < 1) {
      const sx = -tw / 2 - 40 + (tw + 80) * p, sg = ctx.createLinearGradient(sx - 26, 0, sx + 26, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sg; ctx.fillText(bw.s, sp / 2, 0); ctx.globalCompositeOperation = 'source-over';
    }
  }
  if (bw.sub) {
    const sub = bw.n ? `${Math.max(1, Math.min(bw.n, Math.ceil(bw.n * Math.min(1, age / 0.35))))} BREAKS` : bw.sub; // the count runs up
    ctx.font = DISP(Math.max(6, Math.round(size * 0.4))); if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillStyle = col; ctx.globalAlpha = e * out * 0.9; ctx.fillText(sub, 1.5, size * TH.dsz * 0.72);
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
}
// ---------- multi-break callout (v3.15): a HUD panel ----------
// The word is revealed by a bright cursor sweeping left to right (letters flash white as it passes; v3.16,
// the scrambled glyphs of v3.15 read as typos) inside a dark panel with corner
// brackets, a CHAIN xN readout and four tier bars; it holds in the middle lane for about 1.5 s, then
// docks as a small chip in the empty top lane until the effect ends, and glitches out.
function drawTierCallout(bw) {
  const age = bw.max - bw.life, tier = bw.tier, gold = tier >= 3, col = gold ? TH.css.gold : TIER_COL()[tier][0], col2 = gold ? '#ffffff' : TIER_COL()[tier][1];
  const de = easeOut(clamp((age - 1.5) / 0.45, 0, 1)), out = clamp(bw.life / 0.3, 0, 1), inn = easeOut(clamp(age / 0.16, 0, 1));
  const size = [16, 19, 22, 25][tier], y = CALLOUT_Y + (GY - RH / 2 - CALLOUT_Y) * de, sc = 1 - 0.48 * de;
  const glitch = bw.life < 0.3 || age < 0.12, jx = glitch ? (rnd() - 0.5) * 6 : 0;
  ctx.save(); ctx.translate(W / 2 + jx, y); ctx.scale(sc, sc);
  ctx.globalAlpha = out * (glitch && rnd() < 0.3 ? 0.4 : 1) * (1 - 0.12 * de);
  ctx.font = DISP(size); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  const word = bw.s, sp = size * 0.32, ws = [...word].map(c => ctx.measureText(c).width), tw = ws.reduce((a, b) => a + b, 0) + sp * (word.length - 1);
  const hw = (tw / 2 + 26) * inn, hh = size * TH.dsz * 1.15 + 8;
  // panel and frame
  ctx.fillStyle = 'rgba(3,5,12,.62)'; ctx.beginPath();
  ctx.moveTo(-hw + 10, -hh); ctx.lineTo(hw, -hh); ctx.lineTo(hw, hh - 10); ctx.lineTo(hw - 10, hh); ctx.lineTo(-hw, hh); ctx.lineTo(-hw, -hh + 10); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip(); ctx.globalAlpha *= 0.5; ctx.fillStyle = hexOf(col) + '22'; for (let yy = -hh; yy < hh; yy += 3) ctx.fillRect(-hw, yy, hw * 2, 1); ctx.restore();
  ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath();
  const L = 14;
  ctx.moveTo(-hw, -hh + 10 + L); ctx.lineTo(-hw, -hh + 10); ctx.lineTo(-hw + 10, -hh); ctx.lineTo(-hw + 10 + L, -hh);
  ctx.moveTo(hw - L, -hh); ctx.lineTo(hw, -hh); ctx.lineTo(hw, -hh + L);
  ctx.moveTo(hw, hh - 10 - L); ctx.lineTo(hw, hh - 10); ctx.lineTo(hw - 10, hh); ctx.lineTo(hw - 10 - L, hh);
  ctx.moveTo(-hw + L, hh); ctx.lineTo(-hw, hh); ctx.lineTo(-hw, hh - L); ctx.stroke();
  // lines out to the screen's edges with ticks (gone once docked)
  if (de < 1) {
    ctx.globalAlpha *= 1 - de; ctx.lineWidth = 1; ctx.beginPath();
    for (const d of [-1, 1]) { ctx.moveTo(d * hw, 0); ctx.lineTo(d * (W / 2 + 10), 0); for (let k = 1; k < 5; k++) { const xx = d * (hw + k * (W / 2 - hw) / 5); ctx.moveTo(xx, -3); ctx.lineTo(xx, 3); } }
    ctx.stroke(); ctx.globalAlpha /= Math.max(0.001, 1 - de);
  }
  // header: CHAIN xN (counting up) and four tier bars
  const n = Math.max(1, Math.min(bw.n, Math.ceil(bw.n * Math.min(1, age / 0.35))));
  ctx.font = DISP(Math.max(5, size * 0.3)); if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(`CHAIN ×${n}`, -hw + 14, -hh + 9);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i <= tier ? (i === tier ? '#ffffff' : col) : 'rgba(255,255,255,.18)'; ctx.fillRect(hw - 14 - (4 - i) * 9, -hh + 6, 6, 6); }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  // the word: decrypting glyphs, a red/cyan split behind, a glow, a sheen passing once (gold foil at the top tier)
  ctx.font = DISP(size); ctx.textAlign = 'center';
  let gx = -tw / 2; const cy = size * TH.dsz * 0.12, xs = ws.map(w => { const c = gx + w / 2; gx += w + sp; return c; });
  const chars = [...word], cur = -tw / 2 - 8 + (tw + 16) * easeOut(clamp(age / 0.42, 0, 1));
  const vis = xs.map((x, i) => clamp((cur - (x + ws[i] / 2) - 2) / 5, 0, 1)), each = (a, f) => chars.forEach((c, i) => { if (vis[i] > 0) { ctx.globalAlpha = a * vis[i]; f(c, i); } }); // a letter shows once the cursor is past it, so the cursor never crosses a visible letter
  const ga = ctx.globalAlpha, docked = de > 0.6; // docked: no split or blur (cheap for the seconds it stays)
  if (!docked) {
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ff2b6a'; each(ga * 0.4, (c, i) => ctx.fillText(c, xs[i] - 1, cy));
    ctx.fillStyle = '#00e5ff'; each(ga * 0.4, (c, i) => ctx.fillText(c, xs[i] + 1, cy));
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ga;
  }
  let fill = '#ffffff';
  if (gold) { const off = ((age * 220) % (tw * 2 + 120)) - tw - 60, g = ctx.createLinearGradient(off - 80, -size, off + 80, size); g.addColorStop(0, '#ffd23f'); g.addColorStop(0.45, '#fff6d0'); g.addColorStop(0.55, '#ffffff'); g.addColorStop(1, '#ff9f1a'); fill = g; }
  if (!docked) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * 0.42 * clamp((cur + tw / 2) / tw, 0, 1); ctx.drawImage(glow(col), -tw / 2 - 24, cy - size * 1.05, tw + 48, size * 2.1); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ga; } // one glow behind the word (a blur on every letter was costly)
  ctx.fillStyle = fill; each(ga, (c, i) => ctx.fillText(c, xs[i], cy));
  if (age < 0.6) { // the cursor, and the letters it just passed flashing white
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffffff';
    each(ga, (c, i) => { const k = clamp(1 - (cur - xs[i]) / 40, 0, 1); if (k > 0) { ctx.globalAlpha *= k * 0.9; ctx.fillText(c, xs[i], cy); } });
    const ca = ga * clamp(1 - (age - 0.42) / 0.18, 0, 1), cx2 = Math.min(cur, tw / 2 + 8); ctx.globalAlpha = ca; ctx.fillRect(cx2 - 1, -size * 0.75, 2, size * 1.5);
    ctx.globalAlpha = ca * 0.3; ctx.fillStyle = col; ctx.fillRect(cx2 - 2, -size * 0.8, 6, size * 1.6);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ga;
  }
  const p = (age - 0.4) / 0.6;
  if (p > 0 && p < 1) { const sx = -tw / 2 - 30 + (tw + 60) * p, sg = ctx.createLinearGradient(sx - 22, 0, sx + 22, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.9)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sg; each(ga, (c, i) => ctx.fillText(c, xs[i], cy)); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ga; }
  // a timer line that drains along the bottom edge for the rest of the effect
  const left = clamp(bw.life / (bw.max - 0.2), 0, 1); ctx.fillStyle = col2; ctx.globalAlpha = ga * 0.8; ctx.fillRect(-hw + 12, hh - 4, (hw * 2 - 24) * left, 1.5);
  ctx.restore();
}
// Floating labels (gold, +1, damage): plain type with a thin dark edge instead of a thick outline.
function softText(s, x, y, col, size) {
  ctx.font = DISP(size); ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, size / 5); ctx.strokeStyle = 'rgba(4,5,10,.7)'; ctx.strokeText(s, x, y);
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}

// ---------- big combo words ----------
function drawBigWord(bw, now) {
  if (bw.tier != null && bw.tier >= 0) { drawTierCallout(bw); return; }
  if (TH.wordStyle === 'refined') { drawCallout(bw); return; }
  const k = 1 - bw.life / bw.max, pop = k < 0.12 ? 0.4 + (k / 0.12) * 0.9 : 1.3 - Math.min(0.3, (k - 0.12) * 1.2);
  const a = Math.min(1, bw.life / (bw.max * 0.3));
  const x = W / 2, y = bw.y, size = bw.size;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(pop, pop);
  const style = bw.style || TH.wordStyle;
  if (style === 'slam') {
    // multi-break callout: drops in from 3x, shakes, then settles
    const k2 = 1 - bw.life / bw.max, sc = k2 < 0.1 ? 3 - k2 * 20 : 1 + Math.max(0, 0.15 - (k2 - 0.1)) ;
    ctx.restore(); ctx.save(); ctx.globalAlpha = Math.min(1, bw.life / (bw.max * 0.25));
    ctx.translate(W / 2 + (k2 < 0.3 ? (rnd() - 0.5) * 6 : 0), bw.y); ctx.rotate(-0.06); ctx.scale(sc, sc);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.font = DISP(bw.size); ctx.fillText(bw.s, 4, 5);
    outlined(bw.s, 0, 0, TH.css.gold, bw.size);
    ctx.restore(); return;
  }
  if (style === 'burst') {
    ctx.rotate(-0.08);
    ctx.beginPath();
    for (let i = 0; i < 24; i++) { const r = i % 2 ? 58 : 92, an = i / 24 * Math.PI * 2 + now / 900; ctx.lineTo(Math.cos(an) * r * 1.5, Math.sin(an) * r * 0.75); }
    ctx.closePath(); ctx.fillStyle = '#ffd400'; ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.stroke();
  } else if (style === 'rays') {
    ctx.save(); ctx.rotate(now / 700); ctx.fillStyle = 'rgba(255,213,74,.22)';
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-24, -220); ctx.lineTo(24, -220); ctx.fill(); }
    ctx.restore();
  } else if (style === 'bubble') {
    ctx.font = DISP(size); const tw = ctx.measureText(bw.s).width;
    rr(-tw / 2 - 18, -size * TH.dsz * 0.75, tw + 36, size * TH.dsz * 1.5, size * TH.dsz * 0.75);
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = TH.accent; ctx.lineWidth = 4; ctx.stroke();
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (style === 'chrome' || style === 'rays') {
    ctx.font = DISP(size); ctx.lineJoin = 'round';
    const g = ctx.createLinearGradient(0, -size, 0, size);
    if (style === 'chrome') { g.addColorStop(0, '#39f3ff'); g.addColorStop(0.48, '#ffffff'); g.addColorStop(0.52, '#ff3ea5'); g.addColorStop(1, '#ffe14d'); }
    else { g.addColorStop(0, '#fff6b0'); g.addColorStop(0.5, '#ffd54a'); g.addColorStop(1, '#c47a00'); }
    ctx.lineWidth = size / 2; ctx.strokeStyle = TH.outline; ctx.strokeText(bw.s, 0, 0);
    ctx.fillStyle = g; ctx.fillText(bw.s, 0, 0);
  } else if (style === 'burst') {
    outlined(bw.s, 0, 0, '#ff2a3d', size);
  } else if (style === 'bubble') {
    ctx.font = DISP(size); ctx.fillStyle = TH.accent; ctx.fillText(bw.s, 0, 0);
  } else if (style === 'neon') {
    const col = bw.col || TH.accent;
    ctx.font = DISP(size); ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col;
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * 0.35; ctx.lineWidth = size * 0.55; ctx.strokeText(bw.s, 0, 0);
    ctx.globalAlpha = a0; ctx.lineWidth = size * 0.16; ctx.strokeText(bw.s, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#ffffff'; ctx.fillText(bw.s, 0, 0);
  } else if (style === 'clean') {
    ctx.font = DISP(size); const tw = ctx.measureText(bw.s).width;
    const g = ctx.createLinearGradient(-tw / 2, 0, tw / 2, 0);
    g.addColorStop(0, bw.col || TH.accent); g.addColorStop(0.5, TH.light ? (TH.ball.temp || '#9d8cff') : '#ffffff'); g.addColorStop(1, bw.col || (TH.light ? TH.accent : '#9d8cff'));
    ctx.shadowColor = bw.col || TH.accent; ctx.shadowBlur = 18;
    ctx.fillStyle = g; ctx.fillText(bw.s, 0, 0); ctx.shadowBlur = 0;
    const lw = tw * Math.min(1, k * 4);
    ctx.fillStyle = g; ctx.fillRect(-lw / 2, size * TH.dsz * 0.62, lw, 2);
  } else {
    const hue = (now / 4) % 360;
    outlined(bw.s, 0, 0, bw.col || `hsl(${hue},100%,65%)`, size);
  }
  ctx.restore();
}

// ---------- the stage: black until combos light it up ----------
// energy (0..1) follows the combo; pulse spikes on every break. Layers come in as it rises:
// ambient glow and the scene's line art, then floor grid, sweeping beams, sparkles, EQ bars.
function drawBackdrop(now) {
  const E = S.energy || 0, P = S.pulse || 0, A = TH.accent, B = TH.accent2;
  // the scene: sky, its centrepiece, solid silhouettes and the neon edges, lit by the combo energy, all
  // composed a few times a second into one image (drawSceneBack); then floor/reflections/mist. No fill
  // first: draw() has cleared the canvas and the scene covers the field.
  const Z = TH.zone || ZONES[0];
  drawSceneBack(ctx, TH.R, TH.pal, Z, TH.landKey, now, E);
  sceneFront(ctx, TH.R, TH.pal, Z, now, E); shootingStar(ctx, TH.R, now);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1; neonAnim(ctx, TH.R, TH.pal, now, E);
  const zs = TH.zone ? TH.zone.style : 'grid';
  (ZONE_SHOWS[zs] || ZONE_SHOWS.grid)(now, E, P, A, B);
  // every break throws light onto the black behind it
  for (let i = 0; i < bgFlashes.length; i++) { const f = bgFlashes[i]; const k = f.life / f.max, r = 84 * (1.3 - 0.3 * k); ctx.globalAlpha = k * 0.22; ctx.drawImage(glow(f.col), f.x - r, f.y - r, r * 2, r * 2); }
  ctx.restore();
}
// colour i of a light show: the zone's pair, or the rainbow during FEVER
const showCol = (i, now, A, B, speed = 220) => S.fever ? RAINBOW[(i + Math.floor(now / speed)) % RAINBOW.length] : i % 2 ? A : B;
function beamWedge(ox, oy, an, len, spread, col, alpha) {
  const gr = ctx.createLinearGradient(ox, oy, ox + Math.cos(an) * len, oy + Math.sin(an) * len);
  gr.addColorStop(0, hexOf(col) + '66'); gr.addColorStop(1, hexOf(col) + '00');
  ctx.globalAlpha = alpha; ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(ox, oy);
  ctx.lineTo(ox + Math.cos(an - spread) * len, oy + Math.sin(an - spread) * len); ctx.lineTo(ox + Math.cos(an + spread) * len, oy + Math.sin(an + spread) * len); ctx.fill();
}
// Each zone's light show, layered in as energy E (0..1) rises; P is the break pulse.
const STREAK_A = 6, STREAK_MAX = 96, streakBuf = new Float32Array(STREAK_MAX * 5); let streakN = 0; // warp's batched streaks
// COSMOS's nebula: three soft clouds of light, each nearly the screen's size, added to g (v3.19: smaller,
// v3.25: composed into the backdrop, so a quiet frame no longer pays 6 ms for three faint clouds)
function nebula(g, now, a, A, B, fever) {
  if (a < 0.012) return;
  g.globalAlpha = a;
  [[A, -0.2, 0.3], [B, 0.25, 0.6], ['#9b4dff', 0, 0.85]].forEach(([c, dx, dy], k) => {
    const r = 170 + 30 * Math.sin(now / 3000 + k);
    g.drawImage(glow(fever ? RAINBOW[(k * 3 + Math.floor(now / 300)) % 8] : c), W * (0.5 + dx) - r, H * dy - r, r * 2, r * 2);
  });
}
const ZONE_SHOWS = {
  // NEON DAWN: floor grid rushing in, spotlight beams from below, sparkles, equalizer
  grid(now, E, P, A, B) {
    if (E > 0.08) {
      const hz = H * 0.6, vx = W / 2, a = Math.min(1, (E - 0.08) * 1.4);
      ctx.strokeStyle = showCol(0, now, A, A, 180); ctx.lineWidth = 1; ctx.globalAlpha = 0.12 * a + 0.25 * P; ctx.beginPath();
      for (let i = -10; i <= 10; i++) { ctx.moveTo(vx + i * 10, hz); ctx.lineTo(vx + i * 70, LY); }
      const ph = (now / (700 - 400 * E)) % 1;
      for (let i = 0; i < 9; i++) { const k = (i + ph) / 9, y = hz + (LY - hz) * k * k; ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
    }
    const nb = E > 0.3 ? Math.min(bgLite ? 0 : 4, Math.round(2 + (E - 0.3) * 6)) : 0;
    for (let i = 0; i < nb; i++) beamWedge((i + 0.5) / nb * W, LY + 10, -Math.PI / 2 + Math.sin(now / (1300 - i * 90) + i * 1.9) * 0.55, H * 1.1, 0.07, showCol(i, now, A, B), Math.min(1, (E - 0.3) * 1.6) * (0.55 + 0.45 * P));
    for (let i = 0, nk = Math.round(E * (bgLite ? 14 : 28)); i < nk; i++) {
      const x = wrapN(i * 97 + Math.sin(now / 1700 + i) * 30, W), y = wrapN(i * 61 - now * 0.03 * (1 + i % 3), H), tw = Math.abs(Math.sin(now / 260 + i * 2.3)), sz = 5 + (i % 4) * 4;
      ctx.globalAlpha = 0.25 + 0.75 * tw; ctx.drawImage(glow(i % 3 === 0 ? '#ffffff' : i % 2 ? A : B), x - sz, y - sz, sz * 2, sz * 2);
    }
    if (E > 0.5) {
      const n = 28, bw = W / n, a = Math.min(1, (E - 0.5) * 2);
      for (let i = 0; i < n; i++) {
        const h = (0.25 + 0.75 * Math.abs(Math.sin(now / 150 + i * 1.3 + Math.sin(now / 900) * 2))) * 46 * a + P * 34;
        ctx.globalAlpha = 0.35 * a; ctx.fillStyle = showCol(i, now, A, B, 120); ctx.fillRect(i * bw + 1, H - h, bw - 2, h);
      }
    }
  },
  // DEEP BLUE: rolling neon waves, light shafts from above, glowing bubbles, ripples
  waves(now, E, P, A, B) {
    if (E > 0.06) {
      const a = Math.min(1, (E - 0.06) * 1.5);
      for (let i = 0; i < 7; i++) {
        const y0 = H * 0.62 + i * (LY - H * 0.62) / 7;
        ctx.strokeStyle = showCol(i, now, A, B); ctx.lineWidth = 1.2; ctx.globalAlpha = (0.12 + 0.05 * i) * a + 0.2 * P; ctx.beginPath();
        for (let x = 0; x <= W + 6; x += 12) ctx.lineTo(x, y0 + Math.sin(x * 0.02 + now / (700 - 350 * E) + i * 0.8) * (3 + 7 * E + 6 * P)); // (v3.20: every 12 px, was 8)
        ctx.stroke();
      }
    }
    const nb = E > 0.28 ? Math.min(bgLite ? 0 : 3, Math.round(2 + (E - 0.28) * 5)) : 0;
    for (let i = 0; i < nb; i++) beamWedge((i + 0.5) / nb * W + Math.sin(now / 1500 + i) * 30, -10, Math.PI / 2 + Math.sin(now / 2100 + i * 1.3) * 0.18, H * 1.05, 0.09, showCol(i, now, A, B), Math.min(1, (E - 0.28) * 1.6) * (0.5 + 0.5 * P));
    // glowing bubbles: the rims in two strokes (one per colour) and the glints in one fill (v3.22: 48 draws)
    const nk = Math.round(E * (bgLite ? 12 : 24));
    if (nk) {
      const by = i => H - wrapN(i * 71 + now * (0.03 + 0.04 * E) * (1 + i % 3), H), bx = i => wrapN(i * 53, W) + Math.sin(now / 600 + i) * 7;
      ctx.globalAlpha = 0.45 + 0.4 * E; ctx.lineWidth = 1.2;
      for (let odd = 0; odd < 2; odd++) { ctx.strokeStyle = odd ? A : B; ctx.beginPath(); for (let i = odd; i < nk; i += 2) { const x = bx(i), y = by(i), r = 2 + i % 5; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); } ctx.stroke(); }
      ctx.globalAlpha = 0.6; ctx.fillStyle = '#ffffff'; ctx.beginPath(); for (let i = 0; i < nk; i++) { const r = 2 + i % 5; ctx.rect(bx(i) - r * 0.4, by(i) - r * 0.5, 1.4, 1.4); } ctx.fill();
    }
    if (E > 0.5) {
      const a = Math.min(1, (E - 0.5) * 2);
      for (let i = 0; i < 5; i++) {
        const t = (now / 1400 + i * 0.27) % 1, cyc = Math.floor(now / 1400 + i * 0.27), x = wrapN(i * 131 + cyc * 97, W), y = H * 0.45 + wrapN(i * 71 + cyc * 53, H * 0.4);
        ctx.globalAlpha = (1 - t) * 0.5 * a; ctx.strokeStyle = showCol(i, now, A, B); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x, y, t * 120, t * 40, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
  },
  // INFERNO: heat glow from below, flame tongues, rising embers, flame bars
  embers(now, E, P, A, B) {
    if (E > 0.05) {
      const a = Math.min(1, (E - 0.05) * 1.4), gr = ctx.createLinearGradient(0, H, 0, H * 0.5);
      gr.addColorStop(0, hexOf(S.fever ? RAINBOW[Math.floor(now / 200) % 8] : A) + '88'); gr.addColorStop(1, '#00000000');
      ctx.globalAlpha = 0.35 * a + 0.25 * P; ctx.fillStyle = gr; ctx.fillRect(0, H * 0.5, W, H * 0.5);
      ctx.strokeStyle = B; ctx.lineWidth = 1; ctx.globalAlpha = 0.15 * a;
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const y = H * 0.66 + i * 18; for (let x = 0; x <= W; x += 6) { const yy = y + Math.sin(x * 0.05 + now / 120 + i) * 1.5 * (1 + E); if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); } } ctx.stroke(); // one stroke for the six heat lines
    }
    const nb = E > 0.3 ? Math.min(bgLite ? 3 : 6, Math.round(3 + (E - 0.3) * 7)) : 0;
    for (let i = 0; i < nb; i++) {
      const x = (i + 0.5) / nb * W, h = H * (0.22 + 0.33 * E) * (0.7 + 0.3 * Math.sin(now / 180 + i * 2.1)), sway = Math.sin(now / 260 + i) * 18;
      const gr = ctx.createLinearGradient(0, H, 0, H - h); gr.addColorStop(0, hexOf(showCol(i, now, A, B)) + 'aa'); gr.addColorStop(1, '#00000000');
      ctx.globalAlpha = Math.min(1, (E - 0.3) * 1.6) * (0.55 + 0.45 * P); ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(x - 26, H); ctx.quadraticCurveTo(x - 20 + sway, H - h * 0.55, x + sway * 1.4, H - h); ctx.quadraticCurveTo(x + 20 + sway, H - h * 0.55, x + 26, H); ctx.fill();
    }
    for (let i = 0, nk = Math.round(E * (bgLite ? 16 : 32)); i < nk; i++) {
      const y = H - wrapN(i * 71 + now * (0.05 + 0.06 * E) * (1 + i % 3), H), x = wrapN(i * 53 + Math.sin(now / 400 + i) * 14, W);
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(now / 90 + i)); ctx.fillStyle = i % 3 ? A : '#ffd000'; ctx.fillRect(x, y, 2, 2);
    }
  },
  // AURORA: crystal lattice floor, aurora curtains above, twinkling ice sparkles
  crystal(now, E, P, A, B) {
    if (E > 0.07) {
      const a = Math.min(1, (E - 0.07) * 1.4), top = H * 0.62, off = (now / 90) % 34;
      ctx.strokeStyle = A; ctx.lineWidth = 1; ctx.globalAlpha = 0.12 * a + 0.22 * P; ctx.beginPath();
      for (let x = -H; x < W + H; x += 34) { ctx.moveTo(x + off, top); ctx.lineTo(x + off + (LY - top) * 0.58, LY); ctx.moveTo(x - off, top); ctx.lineTo(x - off - (LY - top) * 0.58, LY); }
      ctx.stroke();
    }
    if (E > 0.25) {
      const a = Math.min(1, (E - 0.25) * 1.5);
      [A, B, '#39ff88'].forEach((c, k) => {
        const col = S.fever ? RAINBOW[(k * 2 + Math.floor(now / 260)) % 8] : c;
        const gr = ctx.createLinearGradient(0, 0, 0, 170); gr.addColorStop(0, hexOf(col) + 'aa'); gr.addColorStop(1, '#00000000'); ctx.fillStyle = gr;
        const st = bgLite ? 18 : 9; // strip width: fewer, wider strips (v3.19, was 6)
        for (let x = 0; x < W; x += st) {
          const y = H * 0.1 + Math.sin(x * 0.012 + now / 1500 + k * 1.7) * 32 + k * 22;
          ctx.globalAlpha = (0.12 + 0.1 * Math.sin(x * 0.04 + now / 700 + k)) * a * (1 + P); ctx.translate(x, y); ctx.fillRect(0, 0, st, 170); ctx.translate(-x, -y);
        }
      });
    }
    for (let i = 0, nk = Math.round(E * (bgLite ? 14 : 26)); i < nk; i++) {
      const x = wrapN(i * 89 + Math.sin(now / 2000 + i) * 20, W), y = wrapN(i * 67 + now * 0.012 * (1 + i % 3), H), tw = Math.abs(Math.sin(now / 300 + i * 1.9)), sz = 2 + (i % 3);
      ctx.globalAlpha = 0.3 + 0.7 * tw; ctx.fillStyle = i % 3 ? '#e6fbff' : A;
      ctx.beginPath(); ctx.moveTo(x, y - sz * 2); ctx.lineTo(x + sz, y); ctx.lineTo(x, y + sz * 2); ctx.lineTo(x - sz, y); ctx.fill();
    }
  },
  // COSMOS: stars warping out from the centre, nebula glow, orbit rings, twinkles
  warp(now, E, P, A, B) {
    const cx = W / 2, cy = H * 0.42, maxR = Math.hypot(W, H) * 0.6;
    // the nebula's resting light and the combo's share are in the composed backdrop (v3.25); a break's
    // pulse (and FEVER's rainbow) on top
    nebula(ctx, now, 0.12 * P + (S.fever ? 0.06 + 0.22 * E : 0), A, B, S.fever);
    // star streaks, stroked together by colour and by one of six alpha steps (v3.22: one stroke each was up
    // to 86 draws a frame, the biggest part of a busy frame here)
    const ns = Math.round(bgLite ? 30 + 30 * E : 36 + 50 * E), speed = 0.02 + 0.35 * E;
    ctx.lineWidth = 1.3; streakN = 0;
    for (let i = 0; i < ns && i < STREAK_MAX; i++) {
      const an = i * 2.399, r = wrapN(i * 37 + now * speed * (0.6 + (i % 5) * 0.2), maxR), len = 2 + r * (0.03 + 0.22 * E);
      const q = Math.round(Math.min(1, r / 120) * (0.35 + 0.5 * E) * STREAK_A); if (q <= 0) continue;
      const c = Math.cos(an), s = Math.sin(an), j = streakN++ * 5;
      streakBuf[j] = cx + c * r; streakBuf[j + 1] = cy + s * r; streakBuf[j + 2] = cx + c * (r + len); streakBuf[j + 3] = cy + s * (r + len);
      streakBuf[j + 4] = (i % 4 === 0 ? 0 : i % 4 === 1 ? 1 : 2) * 8 + q;
    }
    for (let col = 0; col < 3; col++) { ctx.strokeStyle = col === 0 ? A : col === 1 ? B : '#ffffff';
      for (let q = 1; q <= STREAK_A; q++) { const key = col * 8 + q; let any = false;
        for (let j = 0; j < streakN * 5; j += 5) if (streakBuf[j + 4] === key) { if (!any) { ctx.beginPath(); any = true; } ctx.moveTo(streakBuf[j], streakBuf[j + 1]); ctx.lineTo(streakBuf[j + 2], streakBuf[j + 3]); }
        if (any) { ctx.globalAlpha = q / STREAK_A; ctx.stroke(); }
      } }
    if (E > 0.3) {
      const a = Math.min(1, (E - 0.3) * 1.5);
      for (let k = 0; k < 3; k++) {
        const rot = now / (4000 + k * 1500) + k, rx = 120 + k * 60, ry = 34 + k * 14;
        ctx.globalAlpha = (0.25 + 0.2 * P) * a; ctx.strokeStyle = showCol(k, now, A, B); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot * 0.2, 0, Math.PI * 2); ctx.stroke();
        const t = now / (900 + k * 400);
        ctx.globalAlpha = a; ctx.drawImage(glow(showCol(k + 1, now, A, B)), cx + Math.cos(t) * rx * Math.cos(rot * 0.2) - Math.sin(t) * ry * Math.sin(rot * 0.2) - 8, cy + Math.cos(t) * rx * Math.sin(rot * 0.2) + Math.sin(t) * ry * Math.cos(rot * 0.2) - 8, 16, 16);
      }
    }
  },
};
function drawBreakLight() {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < pillars.length; i++) { const p = pillars[i]; // a short shaft of light rising from a broken brick
    if (p.y1 !== undefined) { // or 헤드샷's blow going down a column (v3.25), brightest where it lands
      const k = p.life / p.max, w = p.w * (0.5 + 0.5 * k), gr = ctx.createLinearGradient(0, p.y, 0, p.y1);
      gr.addColorStop(0, hexOf(p.col) + '00'); gr.addColorStop(1, hexOf(p.col) + 'dd');
      ctx.globalAlpha = k; ctx.fillStyle = gr; ctx.fillRect(p.x - w / 2, p.y, w, p.y1 - p.y); continue;
    }
    const k = p.life / p.max, w = p.w * 0.35 * (0.4 + 0.6 * k), top = Math.max(TOP, p.y - 150 * (1.2 - 0.4 * k));
    const gr = ctx.createLinearGradient(0, p.y, 0, top); gr.addColorStop(0, hexOf(p.col) + '99'); gr.addColorStop(1, hexOf(p.col) + '00');
    ctx.globalAlpha = k * 0.7; ctx.fillStyle = gr; ctx.fillRect(p.x - w / 2, top, w, p.y - top);
  }
  for (let i = 0; i < blooms.length; i++) { const b = blooms[i]; const k = b.life / b.max, r = b.r * 0.7 * (1.4 - 0.4 * k); ctx.globalAlpha = k * 0.4; ctx.drawImage(glow(b.col), b.x - r, b.y - r, r * 2, r * 2); ctx.globalAlpha = k * 0.2; ctx.drawImage(glow('#ffffff'), b.x - r * 0.3, b.y - r * 0.3, r * 0.6, r * 0.6); }
  ctx.restore();
}

function drawAim() {
  const { pre, post, hit } = aimPath(), r = ballR(), clear = PAD.r * 1.06 + 6; // dots start outside the launch pad
  ctx.fillStyle = TH.light ? TH.hud.ink : '#ffffff';
  for (let i = 0; i < pre.length; i += 2) { if (Math.hypot(pre[i] - S.launchX, pre[i + 1] - LY) < clear) continue; ctx.globalAlpha = 0.95 - (i / pre.length) * 0.45; ctx.beginPath(); ctx.arc(pre[i], pre[i + 1], 2.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = TH.accent;
  for (let i = 0; i < post.length; i += 2) { ctx.globalAlpha = 0.8 * (1 - i / post.length); ctx.beginPath(); ctx.arc(post[i], post[i + 1], 1.8, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (hit) { ctx.strokeStyle = TH.light ? TH.hud.ink : '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hit.x, hit.y, r, 0, Math.PI * 2); ctx.stroke(); }
}

// v3.24: the launch pad, a ring around the launcher ball to put a thumb on (PAD; input in 90-main.js).
// Waiting: a glass disc ringed in the stage's two colours, breathing, with a light running round it and
// ticks over the top half for the directions a shot can take. Held: it grows a little and brightens, and
// a knob with a short arc sits on the ring where the shot will go. It pops in when a turn starts and
// fades as the volley leaves.
let padK = 0, padHold = 0, padT = 0;
function padRadius() { return PAD.r * (0.82 + 0.18 * padK) * (1 + 0.06 * padHold); }
function drawLaunchPad(now) {
  const dt = clamp((now - padT) / 1000, 0, 0.05); padT = now;
  const show = S.phase === 'aim' ? 1 : 0, held = show && S.aiming ? 1 : 0;
  padK += (show - padK) * Math.min(1, dt * (show ? 9 : 16));
  padHold += (held - padHold) * Math.min(1, dt * 14);
  if (padK < 0.02) return;
  const x = S.launchX, y = LY, A = hexOf(TH.accent), B = hexOf(TH.accent2 || TH.accent), R = padRadius(), k = padK, h = padHold;
  ctx.save(); ctx.lineCap = 'round';
  const disc = ctx.createRadialGradient(x, y, R * 0.25, x, y, R); // the glass
  disc.addColorStop(0, A + '00'); disc.addColorStop(1, A + (h > 0.5 ? '40' : '2a'));
  ctx.globalAlpha = k; ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
  let ring = A; // the stage's two colours round the ring (one colour where conic gradients are missing)
  if (ctx.createConicGradient) { ring = ctx.createConicGradient(-Math.PI / 2, x, y); ring.addColorStop(0, A); ring.addColorStop(0.5, B); ring.addColorStop(1, A); }
  ctx.strokeStyle = ring; ctx.lineWidth = 2 + h;
  ctx.globalAlpha = k * (0.6 + 0.12 * Math.sin(now / 520) * (1 - h) + 0.35 * h);
  ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke();
  if (h < 0.98) { // a light running round it while it waits
    const a0 = now / 650; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.globalAlpha = k * (1 - h) * 0.55;
    ctx.beginPath(); ctx.arc(x, y, R, a0, a0 + 0.55); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.globalAlpha = k * (0.25 + 0.25 * h); ctx.beginPath(); // ticks over the top
  for (let i = 1; i < 8; i++) { const a = -Math.PI + i * Math.PI / 8, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(x + c * (R + 3), y + s * (R + 3)); ctx.lineTo(x + c * (R + 6.5), y + s * (R + 6.5)); }
  ctx.stroke();
  if (h > 0.02 && S.aimOk && S.aim) { // where the shot goes: an arc and a knob on the ring
    const a = Math.atan2(S.aim.y, S.aim.x), kx = x + Math.cos(a) * R, ky = y + Math.sin(a) * R;
    ctx.globalAlpha = h; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, R, a - 0.32, a + 0.32); ctx.stroke();
    ctx.drawImage(glow(A), kx - 13, ky - 13, 26, 26);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(kx, ky, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// A trick level: the way into the vault glows softly, and the launcher has a gold mark (it stays put).
function drawTrickMarks(now) {
  const a = 0.5 + 0.5 * Math.sin(now / 320);
  ctx.globalCompositeOperation = TH.light ? 'source-over' : 'lighter';
  for (let i = 0; i < S.trick.keys.length; i++) { const k = S.trick.keys[i];
    ctx.globalAlpha = 0.18 + 0.22 * a; ctx.drawImage(glow(TH.css.gold), k.x - 44, k.y - 30, 88, 60);
    ctx.globalAlpha = 0.35 + 0.4 * a; ctx.strokeStyle = TH.css.gold; ctx.lineWidth = 2; ctx.beginPath();
    for (let j = 0; j < 2; j++) { const y = k.y + 7 - j * 9; ctx.moveTo(k.x - 7, y + 4); ctx.lineTo(k.x, y - 2); ctx.lineTo(k.x + 7, y + 4); }
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.fillStyle = TH.css.gold; ctx.fillRect(S.fixedX - 15, LY + ballR() + 4, 30, 2.5);
}
const skinList = [], launchFx = { x: 0, y: 0, vx: 0, vy: 0, r: 6 };
const launcherShown = () => S.phase !== 'fire' || S.toFire > 0;
function drawBalls(now) {
  const fx = skinFxOn(), F = fx ? SKIN_FX[fx] : null; // perfect skin: its own glow, trail colours and body
  const au = auraOn(), auG = au && typeof au.col === 'string' ? glow(au.col) : null; // a custom aura: its light instead (v3.35)
  const r = ballR(), bc = ballColor(), gl = auG || glow(F ? F.glow : TH.ball.glow), glT = glow(TH.ball.temp);
  const fever = S.fever, busy = S.movers.length > 36, trG = !au && F && F.trail.map(glow);
  ctx.globalCompositeOperation = TH.light ? 'source-over' : 'lighter';
  for (let j = 0; j < S.movers.length; j++) { const b = S.movers[j]; if (b.spent) continue;
    // split-off balls (분열) are see-through copies of the ball: half the glow, fading in as they peel off
    const kid = b.splitKid, ka = kid ? 0.5 * Math.min(1, b.age / 0.12) : 1, own = b.temp && !kid;
    const t = b.trail, step = bgLite || busy ? 4 : 2; // busy field or lighter graphics: half the trail glows (v3.19)
    if (!kid) for (let i = 0; i < t.length; i += step) {
      ctx.globalAlpha = ((TH.light ? 0.05 : 0.07) + 0.05 * i) * ka; const s = b.r * (1.4 + i * 0.12);
      const g = fever ? glow(RAINBOW[Math.floor(now / 60 + i + b.x / 40) % RAINBOW.length]) : own ? glT : b.iron ? glow('#b8c2d9') : b.rush >= 4 ? glow('#ff6a3d')
        : trG ? trG[Math.min(2, Math.floor((t.length - 2 - i) * 0.3))] : au && !auG ? glow(auraCol(au, now, j, (t.length - 2 - i) / Math.max(2, t.length - 2))) : gl; // skin trail: near, mid, far colours
      ctx.drawImage(g, t[i] - s, t[i + 1] - s, s * 2, s * 2);
    }
    ctx.globalAlpha = (TH.light ? 0.55 : 0.9) * ka; ctx.drawImage(own ? glT : b.rush >= 4 ? glow('#ff6a3d') : au && !auG ? glow(auraCol(au, now, j)) : gl, b.x - b.r * 2.6, b.y - b.r * 2.6, b.r * 5.2, b.r * 5.2);
  }
  if (F) { // the skin's effects, under the bodies: the normal balls, and the ball waiting on the launcher
    skinList.length = 0;
    for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; if (!b.temp && !b.iron && !b.spent && !b.splitKid) skinList.push(b); }
    if (launcherShown()) { launchFx.x = S.launchX; launchFx.y = LY; launchFx.r = r; skinList.push(launchFx); }
    ctx.globalAlpha = 1; skinUnder(ctx, fx, skinList, now, busy, S.phase !== 'paused');
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const outline = TH.brick === 'comic' || TH.light;
  ctx.fillStyle = bc; ctx.beginPath();
  for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; if (!b.temp && !b.iron && !b.spent && !(F && b.splitKid)) { ctx.moveTo(b.x + b.r, b.y); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); } }
  for (let i = 0; i < homers.length; i++) { const h = homers[i]; ctx.moveTo(h.x + r * 0.7, LY); ctx.arc(h.x, LY, r * 0.7, 0, Math.PI * 2); }
  if (F) { // sprite bodies (the launcher's is drawn with the launcher); the path above only outlines them
    if (launcherShown()) skinList.pop();
    skinBodies(ctx, fx, skinList, now);
    const hb = skinBody(fx, fx === 'galaxy' ? Math.floor(now / 90) & 7 : 0), hr = r * 0.7;
    for (let i = 0; i < homers.length; i++) ctx.drawImage(hb, homers[i].x - hr, LY - hr, hr * 2, hr * 2);
  } else ctx.fill();
  if (outline) { ctx.strokeStyle = TH.outline === '#ffffff' ? TH.hud.ink : TH.outline; ctx.lineWidth = 1.6; ctx.stroke(); }
  ctx.fillStyle = TH.ball.temp; ctx.beginPath(); // mirror balls (거울 공)
  for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; if (b.temp && !b.splitKid && !b.spent) { ctx.moveTo(b.x + b.r, b.y); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); } }
  ctx.fill(); if (outline) ctx.stroke();
  // split-off balls: the ball's colour at half strength, with a faint rim. Grown ones share one path, one
  // fill and one stroke (v3.22: two draws each, 60+ a frame with split cards); ones still peeling off fade in
  let kids = 0; ctx.fillStyle = bc; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
  for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; if (b.splitKid && !b.spent) {
    if (b.age < 0.12) { const k = b.age / 0.12, r = b.r * (0.7 + 0.3 * k);
      ctx.globalAlpha = 0.5 * k; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.35 * k; ctx.stroke();
    } else kids++;
  } }
  if (kids) {
    ctx.beginPath();
    for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; if (b.splitKid && !b.spent && b.age >= 0.12) { ctx.moveTo(b.x + b.r, b.y); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); } }
    ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 0.35; ctx.stroke();
  }
  for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; if (b.spent) { // trick levels: it touched steel, greys and fades
    ctx.globalAlpha = Math.max(0, b.fade / SPENT_FADE) * 0.85; ctx.fillStyle = WALL_COL; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  } }
  ctx.globalAlpha = 1;
  // iron balls: heavy steel spheres with a motion streak; after a hit they glow hot for a moment
  for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; if (b.iron && !b.spent) {
    const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
    ctx.globalAlpha = 0.3; ctx.strokeStyle = '#c9d1e3'; ctx.lineWidth = b.r * 1.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - ux * b.r * 2.4, b.y - uy * b.r * 2.4); ctx.stroke(); ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(b.x - b.r * 0.4, b.y - b.r * 0.4, 1, b.x, b.y, b.r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#c9d1e3'); g.addColorStop(0.75, '#6b7389'); g.addColorStop(1, '#3a4152');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e222d'; ctx.lineWidth = 1.5; ctx.stroke();
    if (b.heat > 0.03) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = b.heat; ctx.drawImage(glow('#ff8a3d'), b.x - b.r * 2.6, b.y - b.r * 2.6, b.r * 5.2, b.r * 5.2); ctx.fillStyle = '#ffb36b'; ctx.globalAlpha = b.heat * 0.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; b.heat *= 0.9; }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 2, -2.5, -1.0); ctx.stroke();
  } }
}

function drawHud(now, ch) {
  const hd = TH.hud;
  ctx.fillStyle = hd.bg; ctx.fillRect(0, 0, W, TOP - 4);
  ctx.fillStyle = hd.line; ctx.fillRect(0, TOP - 4, W, 4);
  { // combo meter: fills toward FEVER (20 combo), then cycles colours
    const k = clamp(S.combo / 20, 0, 1), w = W * k;
    if (w > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(0, 0, W, 0);
      if (S.fever) RAINBOW.forEach((c, i) => gr.addColorStop(((i / RAINBOW.length) + now / 2000) % 1, c));
      else { gr.addColorStop(0, TH.accent); gr.addColorStop(1, TH.accent2); }
      ctx.fillStyle = gr; ctx.fillRect(0, TOP - 4, w, 4);
      ctx.globalAlpha = 0.5; ctx.drawImage(glow(S.fever ? '#ffffff' : TH.accent2), w - 18, TOP - 20, 36, 36);
      ctx.restore();
    }
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left'; ctx.fillStyle = hd.dim; ctx.font = DISP(8); ctx.fillText('TURN', 16, 22);
  ctx.fillStyle = hd.ink; ctx.font = DISP(18); ctx.fillText(String(S.turn), 16, 48);
  // right: endless shows the score, classic shows the in-run power level
  ctx.textAlign = 'right'; ctx.fillStyle = hd.dim; ctx.font = DISP(8); ctx.fillText(STG.endless ? 'SCORE' : 'POWER LV', W - 60, 22); // right edge leaves room for the pause button
  ctx.fillStyle = hd.accent; ctx.font = DISP(STG.endless ? 15 : 18); ctx.fillText(STG.endless ? S.score.toLocaleString() : String(S.level), W - 60, 48);
  // one life: a single heart that beats faster as bricks close in
  {
    const bp = 1 + (S.beatPulse || 0) * 0.35;
    ctx.save(); ctx.translate(W / 2, 27); ctx.scale(1.3 * bp, 1.3 * bp); heart(-7.5, -6, true); ctx.restore();
    if (S.shield > 0) {
      const x = W / 2 + 22, y = 22;
      ctx.fillStyle = SHIELD_COL;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 10, y + 2.5); ctx.lineTo(x + 10, y + 9); ctx.lineTo(x + 5, y + 15); ctx.lineTo(x, y + 9); ctx.lineTo(x, y + 2.5); ctx.closePath(); ctx.fill();
    }
  }
  ctx.textAlign = 'center'; ctx.font = DISP(7);
  ctx.fillStyle = hd.ch; ctx.fillText(STG.endless ? `LV ${S.world + 1}` : STG.id, W / 2 - 78, 15);
  // classic: a pip per boss (the last, the main boss, bigger), then the boss on screen or the turns
  // until the next one; endless: nothing to count, the level is the label
  ctx.textAlign = 'left'; ctx.fillStyle = hd.dim; ctx.font = DISP(5); ctx.fillText(STG.endless ? TH.name : S.trick ? 'SHOTS' : 'BOSS', 16, 72); ctx.textAlign = 'center';
  if (S.trick) { // a trick level: a dot per shot left
    for (let i = 0; i < TRICK_SHOTS; i++) { ctx.fillStyle = i < S.trick.left ? hd.accent : hd.xpBg; ctx.beginPath(); ctx.arc(52 + i * 11, 69, 3.2, 0, 6.283); ctx.fill(); }
    ctx.textAlign = 'left'; ctx.fillStyle = S.trick.left <= 1 ? TH.css.hot : hd.accent; ctx.fillText('TRICK SHOT', 52 + TRICK_SHOTS * 11 + 2, 72); ctx.textAlign = 'center';
  } else if (!STG.endless) {
    const n = STG.bosses;
    for (let i = 0; i < n; i++) {
      const x = 46 + i * 11, y = 69, s = i === n - 1 ? 3.6 : 2.6;
      const d = s * Math.SQRT2; // a diamond (a square turned 45°), as a path: no save/restore (v3.20)
      ctx.fillStyle = i < S.bosses ? hd.accent : hd.xpBg; ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); ctx.fill();
    }
    const alive = S.bricks.find(b => b.type === 'boss' && !b.dead), next = nextBossRank();
    const left = S.nextBossTurn === null ? null : S.nextBossTurn - S.turn, nm = next === 'boss' ? 'BOSS' : next === 'main' ? 'MAIN' : 'STAGE';
    const txt = alive ? BOSS_LABEL[alive.rank] : !next || left === null ? '' : `${nm} IN ${Math.max(1, left)}`;
    ctx.textAlign = 'left'; ctx.fillStyle = alive || (next && left !== null && left <= 3) ? hd.accent : hd.dim;
    ctx.fillText(txt, 46 + (n - 1) * 11 + 10, 72);
    // v3.30: a dot in each skill's colour for the boss on screen, or the next one
    const sk = alive ? alive.sk : txt && STG.bossSkills ? STG.bossSkills[S.bossIdx] : null;
    if (sk && sk.length) { const x0 = 46 + (n - 1) * 11 + 10 + ctx.measureText(txt).width + 7; for (let i = 0; i < sk.length; i++) { ctx.fillStyle = BOSS_SKILLS[sk[i]].col; ctx.beginPath(); ctx.arc(x0 + i * 8, 69, 2.6, 0, 6.283); ctx.fill(); } }
    ctx.textAlign = 'center';
  }
  ctx.fillStyle = hd.dim; ctx.fillText(`DMG ${fmtDmg(S.dmg)}  BALL ${S.balls}`, W / 2 + 10, 15);
  const gs = 1 + S.goldBump * 0.5;
  ctx.save(); ctx.translate(W / 2, 50); ctx.scale(gs, gs); ctx.fillStyle = hd.accent; ctx.font = DISP(8); ctx.fillText(withG(fmtBig(S.gold)), 0, 0); ctx.restore();
  ctx.fillStyle = hd.xpBg; ctx.fillRect(16, 58, W - 32, 6);
  ctx.fillStyle = S.xpFlash > 0 ? '#ffffff' : hd.xp; ctx.fillRect(16, 58, (W - 32) * clamp(S.xp / S.xpNeed, 0, 1), 6);
}

function draw(now) {
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  ctx.fillStyle = TH.css.bg; ctx.fillRect(0, 0, W, VH);
  const sx = S.shake ? (rnd() - 0.5) * 2 * S.shake : 0, sy = S.shake ? (rnd() - 0.5) * 2 * S.shake : 0;
  const ch = chapterOf(S.turn);
  // everything on the field is drawn in field units, FOY lower on tall screens (see resize)
  ctx.save(); ctx.translate(0, FOY);
  // the backdrop shakes with the field, snapped to whole pixels so it stays a straight copy, but keeps out
  // of the camera punch (v3.19: zooming and turning it made every frame of a big break a slow full-screen copy)
  { const px = scale * dpr; ctx.save(); ctx.translate(Math.round(sx * px) / px, Math.round((FOY + sy) * px) / px - FOY); TH.field(ctx, now, ch); ctx.restore(); }
  ctx.save(); ctx.translate(sx, sy);
  if (S.camZ > 0.001) { // camera punch on big breaks
    ctx.translate(W / 2, H * 0.45); ctx.scale(1 + S.camZ, 1 + S.camZ); ctx.rotate(S.camR); ctx.translate(-W / 2, -H * 0.45);
  }

  ctx.strokeStyle = TH.line2; ctx.globalAlpha = 0.7; ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, FB + 1); ctx.lineTo(W, FB + 1); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  if (S.shield > 0) { // shield barrier on the red line
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(now / 200);
    ctx.drawImage(glow(SHIELD_COL), -40, FB - 12, W + 80, 26);
    ctx.fillStyle = SHIELD_COL; ctx.fillRect(0, FB, W, 2); ctx.globalAlpha = 1;
  }
  if (S.lv.bounce) { // bounce pad along the launcher line
    ctx.globalAlpha = 0.5; ctx.drawImage(glow(UPG.bounce.col), -40, LY + 1, W + 80, 18); ctx.globalAlpha = 1;
    ctx.fillStyle = UPG.bounce.col; ctx.fillRect(0, LY + ballR() + 2, W, 2);
  }

  ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, W, H - TOP); ctx.clip();
  brickBase(); for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead) drawBrick(br, now); }
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && br.type === 'boss' && isBigBoss(br)) drawBossDecor(br, now); }
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && br.sk) bossOverlay(br, now); }
  ctx.restore();
  // the crown sits on the main boss's top edge, even when that pokes above the field
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && br.type === 'boss' && isBigBoss(br)) bigCrown(br.X + (br.kx || 0) + (br.ox || 0) + br.Wd / 2, br.Y + br.oy + (br.ky || 0) + 1 + Math.sin(now / 320) * 1.5, br.rank === 'stage', br.faded ? 0.35 : 1); }

  // laser beams
  ctx.globalCompositeOperation = TH.light ? 'source-over' : 'lighter';
  for (let i = 0; i < beams.length; i++) { const b = beams[i];
    const k = b.life / b.max, hz = b.w > b.h;
    if (TH.wordStyle === 'refined') { // a fine beam: soft glow that narrows as it fades, a bright core
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const th = (hz ? b.h : b.w) * (0.5 + 0.5 * k), c = hz ? b.y + b.h / 2 : b.x + b.w / 2;
      const g = hz ? ctx.createLinearGradient(0, c - th, 0, c + th) : ctx.createLinearGradient(c - th, 0, c + th, 0), col = hexOf(TH.css.gold);
      g.addColorStop(0, col + '00'); g.addColorStop(0.5, col + 'cc'); g.addColorStop(1, col + '00');
      ctx.globalAlpha = k; ctx.fillStyle = g;
      if (hz) ctx.fillRect(b.x, c - th, b.w, th * 2); else ctx.fillRect(c - th, b.y, th * 2, b.h);
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = k * 0.95;
      if (hz) ctx.fillRect(b.x, c - 0.75, b.w, 1.5); else ctx.fillRect(c - 0.75, b.y, 1.5, b.h);
      ctx.restore(); continue;
    }
    ctx.globalAlpha = k; ctx.fillStyle = TH.css.gold; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#ffffff';
    if (hz) ctx.fillRect(b.x, b.y + b.h / 2 - 1.5, b.w, 3); else ctx.fillRect(b.x + b.w / 2 - 1.5, b.y, 3, b.h);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  // break pops: a quick expanding outline where a brick died
  if (TH.brick === 'neonx') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < pops.length; i++) { const p = pops[i];
      const k = 1 - p.life / p.max, e = 1 - Math.pow(1 - k, 3), g = e * 7;
      ctx.globalAlpha = (1 - k) * 0.3; ctx.fillStyle = p.col || '#ffffff'; brickPath(p.x, p.y, p.w, p.h); ctx.fill();
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = p.col || '#ffffff'; ctx.lineWidth = 1.6 * (1 - k) + 0.4;
      brickPath(p.x - g, p.y - g, p.w + g * 2, p.h + g * 2); ctx.stroke();
    }
    ctx.restore();
  } else for (let i = 0; i < pops.length; i++) { const p = pops[i];
    const k = 1 - p.life / p.max, e = 6 + k * 14;
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = TH.light ? TH.hud.ink : '#ffffff'; ctx.lineWidth = 3 * (1 - k) + 1;
    ctx.strokeRect(p.x - e, p.y - e, p.w + e * 2, p.h + e * 2);
  }
  ctx.globalAlpha = 1;

  drawBreakLight();
  drawShards();
  if (S.trick) drawTrickMarks(now);
  if (S.phase === 'aim' && S.aiming && S.aimOk) drawAim();
  drawBalls(now);

  // launcher
  const r = ballR(), bc = ballColor();
  const gap = padK > 0.02 ? Math.sqrt(Math.max(0, padRadius() ** 2 - (r + 1) ** 2)) * Math.min(1, padK * 2) : 0; // the floor line opens under the pad
  ctx.strokeStyle = TH.hud.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, LY + r + 1); ctx.lineTo(Math.max(0, S.launchX - gap), LY + r + 1);
  ctx.moveTo(Math.min(W, S.launchX + gap), LY + r + 1); ctx.lineTo(W, LY + r + 1); ctx.stroke();
  drawLaunchPad(now);
  if (launcherShown()) {
    const kick = 1 + S.kick * 0.5, fx = skinFxOn(), au = auraOn();
    ctx.drawImage(glow(au ? auraCol(au, now) : fx ? SKIN_FX[fx].glow : TH.ball.glow), S.launchX - r * 3 * kick, LY - r * 3 * kick, r * 6 * kick, r * 6 * kick);
    ctx.beginPath(); ctx.arc(S.launchX, LY, r * kick, 0, Math.PI * 2);
    if (fx) ctx.drawImage(skinBody(fx, fx === 'galaxy' ? Math.floor(now / 90) & 7 : 0), S.launchX - r * kick, LY - r * kick, r * 2 * kick, r * 2 * kick);
    else { ctx.fillStyle = bc; ctx.fill(); }
    if (TH.light) { ctx.strokeStyle = TH.hud.ink; ctx.lineWidth = 1.6; ctx.stroke(); }
  }
  if (S.nextLaunchX !== null) { ctx.strokeStyle = TH.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(S.nextLaunchX, LY, r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const cnt = S.phase === 'fire' ? S.toFire : S.balls;
  if (cnt > 0) { // beside the pad, moving out of the way of a low shot
    const fits = sd => S.launchX + sd * (PAD.r + 34) > 0 && S.launchX + sd * (PAD.r + 34) < W;
    let side = fits(1) ? 1 : -1;
    if (S.aiming && S.aimOk && S.aim && Math.sign(S.aim.x) === side && S.aim.y > -0.45 && fits(-side)) side = -side;
    outlined('x' + cnt, S.launchX + side * (PAD.r + 17), LY + 1, TH.css.ink, 10);
  }
  if (S.orbsGot) outlined('+' + S.orbsGot, clamp(S.nextLaunchX ?? S.launchX, 30, W - 30), LY + 42, TH.accent, 8);

  drawParticles();
  drawSkillFx(); // the cards' own effects (55-skillfx.js)
  ctx.save(); ctx.globalCompositeOperation = TH.light ? 'source-over' : 'lighter';
  for (let i = 0; i < rings.length; i++) { const g = rings[i];
    const t = 1 - g.life / g.max, e = 1 - Math.pow(1 - t, 3), r = g.r * (0.3 + 0.7 * e);
    ctx.globalAlpha = (1 - t) * 0.9; ctx.strokeStyle = g.col; ctx.lineWidth = 2 * (1 - t) + 0.5;
    ctx.beginPath(); ctx.arc(g.x, g.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.06 * (1 - t); ctx.fillStyle = g.col; ctx.beginPath(); ctx.arc(g.x, g.y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  drawMultiFx();
  ctx.globalAlpha = 1;
  ctx.save(); ctx.globalCompositeOperation = TH.light ? 'source-over' : 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (let j = 0; j < bolts.length; j++) { const b = bolts[j]; // 연쇄 번개 (v3.17): a wide glow, a bright body, a white core and forks, flickering
    const a = b.life / b.max, fl = b.zap ? 0.6 + 0.4 * rnd() : 1, col = b.col || (b.zap ? '#a5e9ff' : TH.accent);
    ctx.beginPath(); const P = b.pts; for (let i = 0; i < P.length; i++) { const q = P[i]; if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
    if (b.branches) for (let i = 0; i < b.branches.length; i++) { const r = b.branches[i]; ctx.moveTo(r[0], r[1]); ctx.lineTo(r[2], r[3]); ctx.lineTo(r[4], r[5]); }
    const L = b.zap ? BOLT_ZAP : BOLT_LINE;
    for (let i = 0; i < L.length; i++) { const s = L[i]; ctx.globalAlpha = a * s[2] * fl; ctx.strokeStyle = s[0] ? '#ffffff' : col; ctx.lineWidth = s[1]; ctx.stroke(); }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const refined = TH.wordStyle === 'refined';
  if (texts.length) { // one matrix per number on top of the field's, not a save/restore each (v3.20); the
    // settings the text helpers change are put back after the last one
    const m = ctx.getTransform(), A = m.a, B = m.b, C = m.c, D = m.d, E = m.e, F = m.f;
    const font = ctx.font, join = ctx.lineJoin, lw = ctx.lineWidth, ss = ctx.strokeStyle, fs = ctx.fillStyle;
    for (let i = 0; i < texts.length; i++) { const t = texts[i];
      const k = 1 - t.life / t.max, s = 1 + (refined ? 0.2 : 0.5) * Math.max(0, 1 - k * 7);
      ctx.globalAlpha = Math.min(1, t.life / (t.max * 0.35));
      ctx.setTransform(A * s, B * s, C * s, D * s, A * t.x + C * t.y + E, B * t.x + D * t.y + F);
      if (refined) softText(t.s, 0, 0, t.col, t.size * 0.85); else outlined(t.s, 0, 0, t.col, t.size);
    }
    ctx.setTransform(A, B, C, D, E, F); ctx.font = font; ctx.lineJoin = join; ctx.lineWidth = lw; ctx.strokeStyle = ss; ctx.fillStyle = fs;
  }
  ctx.globalAlpha = 1;
  if (S.phase === 'fire' && S.combo >= 5) {
    const s = 1 + S.comboPulse * 0.4, size = Math.min(22, 11 + S.combo * 0.2);
    const col = S.combo >= 20 ? `hsl(${(now / 3) % 360},100%,62%)` : S.combo >= 15 ? TH.css.gold : TH.accent;
    ctx.save();
    if (refined) ctx.translate(W - 46, LY + 24); else ctx.translate(W / 2, TOP + 52); // refined: bottom-right, off the bricks
    ctx.scale(s, s);
    if (refined) {
      ctx.font = DISP(size * 0.82); if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
      const gs = size * 1.3; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(glow(S.combo >= 20 ? '#ffffff' : col), -gs, -gs * 0.75, gs * 2, gs * 1.5); ctx.globalCompositeOperation = 'source-over'; // a glow sprite, not a blur
      ctx.globalAlpha = 0.92; ctx.fillStyle = '#ffffff'; ctx.fillText(S.combo + '', 0, 0);
      ctx.font = DISP(5.5); if ('letterSpacing' in ctx) ctx.letterSpacing = '3px'; ctx.fillStyle = S.fever ? TH.fever : col; ctx.fillText(S.fever ? 'FEVER' : 'COMBO', 1.5, size * TH.dsz * 0.62);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    } else outlined('COMBO ' + S.combo, 0, 0, col, size);
    ctx.restore();
  }
  drawAcidLabel();
  for (let i = 0; i < bigWords.length; i++) { const bw = bigWords[i]; drawBigWord(bw, now); }
  ctx.restore(); // end shake

  glitchBands();
  // impact ghosting: two offset copies of the frame after a perfect clear or the main boss going down
  // (v3.19: not after multi-breaks any more; it is a copy of the frame and two full-screen layers)
  if (S.chroma > 0.15 && !bgLite) {
    const off = S.chroma * 7 * dpr * scale, src = frameSnapshot();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = TH.light ? 'multiply' : 'lighter'; ctx.globalAlpha = S.chroma * 0.12;
    ctx.drawImage(src, off, 0); ctx.drawImage(src, -off, 0);
    ctx.restore();
  }
  // danger: red pulse from the bottom when bricks approach the red line
  if (S.danger > 0 && (S.phase === 'aim' || S.phase === 'fire')) {
    const a = S.danger * (0.18 + 0.22 * (S.beatPulse || 0));
    const g = ctx.createLinearGradient(0, FB - 220, 0, FB + 10);
    g.addColorStop(0, 'rgba(255,40,70,0)'); g.addColorStop(1, `rgba(255,40,70,${a})`);
    ctx.fillStyle = g; ctx.fillRect(0, FB - 220, W, 230);
    if (S.danger >= 0.5 && Math.floor(now / 350) % 2 === 0) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; outlined('DANGER', W / 2, FB - 16, '#ff2846', 10); }
  }
  // coins flying to the HUD gold counter
  if (flyers.length) { // (v3.22: the coins share one fill and one stroke; were two draws each)
    const fx = c => { const k = clamp(c.t / c.dur, 0, 1), e = k * k; return (1 - e) * ((1 - k) * c.sx + k * c.cx) + e * W / 2; };
    const fy = c => { const k = clamp(c.t / c.dur, 0, 1), e = k * k; return (1 - e) * ((1 - k) * c.sy + k * c.cy) + e * (50 + HOY - FOY); }; // into the HUD gold
    const gl = glow(TH.css.gold);
    for (let i = 0; i < flyers.length; i++) { const c = flyers[i], x = fx(c), y = fy(c); ctx.drawImage(gl, x - 9, y - 9, 18, 18); }
    ctx.beginPath();
    for (let i = 0; i < flyers.length; i++) { const c = flyers[i], x = fx(c), y = fy(c), rx = 4.5 * Math.abs(Math.cos(c.t * 14)) + 0.8; ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, 4.5, 0, 0, Math.PI * 2); }
    ctx.fillStyle = '#ffd54a'; ctx.fill(); ctx.strokeStyle = '#a8740a'; ctx.lineWidth = 1; ctx.stroke();
  }

  // fever frame
  if (S.fever) {
    if (TH.wordStyle === 'refined') {
      const a = 0.55 + 0.25 * Math.sin(now / 140), hue = (now / 6) % 360;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; rr(5, TOP + 5, W - 10, LY - TOP - 6, 12); // a wide faint line for the glow (a blur here cost more than the rest of the frame)
      ctx.strokeStyle = `hsla(${hue},100%,60%,${a * 0.3})`; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = `hsla(${hue},100%,62%,${a})`; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    } else {
      const a = 0.45 + 0.35 * Math.sin(now / 90);
      ctx.strokeStyle = `hsla(${(now / 3) % 360},100%,60%,${a})`; ctx.lineWidth = 8; ctx.strokeRect(4, TOP + 4, W - 8, LY - TOP - 4);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      outlined('FEVER!', W / 2, TOP + 84, TH.fever, 10);
    }
  }

  // banner
  if (S.banner) {
    const b = S.banner, k = b.life / b.max, a = Math.min(1, k * 4, (1 - k) * 8);
    ctx.globalAlpha = a;
    const cy = H * 0.4, refinedB = TH.wordStyle === 'refined';
    if (refinedB) { // a dark band fading at the sides, hairlines in the banner colour that open from the centre
      const e = 1 - Math.pow(1 - Math.min(1, (1 - k) * b.max / 0.3), 3);
      const bg = ctx.createLinearGradient(0, 0, W, 0);
      bg.addColorStop(0, 'rgba(3,4,9,.2)'); bg.addColorStop(0.5, 'rgba(3,4,9,.82)'); bg.addColorStop(1, 'rgba(3,4,9,.2)');
      ctx.fillStyle = bg; ctx.fillRect(0, cy - 44, W, 88);
      for (const yy of [cy - 44, cy + 43]) {
        const g = ctx.createLinearGradient(0, 0, W, 0), c = hexOf(b.col);
        g.addColorStop(0, c + '00'); g.addColorStop(0.5, c + 'ff'); g.addColorStop(1, c + '00');
        ctx.fillStyle = g; ctx.fillRect(W / 2 - W / 2 * e, yy, W * e, 1);
      }
    } else {
      ctx.fillStyle = TH.css.ov; ctx.fillRect(0, cy - 46, W, 92);
      ctx.fillStyle = b.col; ctx.fillRect(0, cy - 46, W, 4); ctx.fillRect(0, cy + 42, W, 4);
    }
    if (b.warn) { // main boss: hazard stripes scrolling above and below the banner
      const sh = refinedB ? 9 : 16;
      for (const [yy, dir] of [[cy - 46 - sh - 4, 1], [cy + 48, -1]]) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, yy, W, sh); ctx.clip();
        ctx.fillStyle = 'rgba(12,0,8,.88)'; ctx.fillRect(0, yy, W, sh); ctx.fillStyle = b.col; if (refinedB) ctx.globalAlpha = a * 0.75;
        const off = (now / 16 * dir) % 28;
        for (let xx = -56 + off; xx < W + 56; xx += 28) { ctx.beginPath(); ctx.moveTo(xx, yy + sh); ctx.lineTo(xx + sh, yy); ctx.lineTo(xx + sh + 11, yy); ctx.lineTo(xx + 11, yy + sh); ctx.closePath(); ctx.fill(); }
        ctx.restore(); ctx.globalAlpha = a;
      }
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // a long title or line shrinks to fit the screen (v3.30: 'BOSS SKILL · SECOND WIND'); measured once per banner
    // (wide letter spacing tightens first, down to 2px, then the font shrinks)
    if (!b._fit) {
      const LS = 'letterSpacing' in ctx, fit = (txt, font, size, ls = 0) => {
        if (!LS) ls = 0;
        ctx.font = font(size); const g = ctx.measureText(txt).width, n = [...txt].length, room = W - 28;
        if (g + n * ls <= room) return [size, ls];
        ls = Math.min(ls, Math.max(2, (room - g) / n));
        return [g + n * ls <= room ? size : Math.max(size * 0.55, size * (room - n * ls) / g), ls];
      };
      b._fit = refinedB ? [fit(b.title, DISP, 16, 6), fit(b.sub, KO, 15)] : [fit(b.title, DISP, 18), fit(b.sub, KO, 22)];
    }
    const [[tS, tL], [sS]] = b._fit;
    if (refinedB) {
      ctx.font = DISP(tS); if (tL) ctx.letterSpacing = tL + 'px';
      ctx.shadowColor = b.col; ctx.shadowBlur = 14; ctx.fillStyle = '#ffffff'; ctx.fillText(b.title, W / 2 + tL / 2, cy - 12); ctx.shadowBlur = 0;
      if (tL) ctx.letterSpacing = '0px';
      ctx.font = KO(sS); ctx.fillStyle = b.col; ctx.globalAlpha = a * 0.95; ctx.fillText(b.sub, W / 2, cy + 18);
    } else {
      outlined(b.title, W / 2, cy - 12, b.col, tS);
      ctx.font = KO(sS); ctx.fillStyle = TH.css.ink; ctx.fillText(b.sub, W / 2, cy + 20);
    }
    ctx.globalAlpha = 1;
  }

  // world change: a bright iris opening from the centre
  if (S.wipe > 0) {
    const k = 1 - S.wipe;
    ctx.save(); ctx.globalAlpha = S.wipe;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.rect(0, -FOY, W, VH); ctx.arc(W / 2, H * 0.45, k * 700, 0, Math.PI * 2, true); ctx.fill('evenodd');
    ctx.strokeStyle = TH.accent; ctx.lineWidth = 10 * S.wipe; ctx.beginPath(); ctx.arc(W / 2, H * 0.45, k * 700, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  if (S.phase === 'fire' && S.timeScale > 1) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    outlined('FAST x' + Math.round(S.timeScale), W / 2, H - 22, TH.accent, 9);
  } else if (S.phase === 'aim' && !S.aiming) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now / 300);
    outlined('HOLD & AIM', clamp(S.launchX, 46, W - 46), H - 22, TH.css.dim, 8); ctx.globalAlpha = 1; // under the launch pad
  }
  ctx.restore(); // end field
  // the HUD stays at the top of the screen, just under the camera cutout
  if (S.phase !== 'title') { ctx.save(); ctx.translate(0, HOY); drawHud(now, ch); ctx.restore(); }
  if (S.flash > 0) { ctx.fillStyle = `rgba(${S.flashCol},${S.flash * 0.5})`; ctx.fillRect(0, 0, W, VH); }
}
