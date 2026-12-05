// Landscapes: famous real places drawn as neon line art on black, one per stage.
// A recipe lists ridges, water, trees, extras and drifting particles (its sky colours are
// unused in the neon look). Past the last recipe the list repeats as colour remixes, so stages
// never run out. Add places by adding recipes.

// ---------- neon line-art renderer ----------
// The scene is drawn as glowing outlines on black: dark silhouettes hide the lines behind them,
// so the layers still read in depth. The static art is cached; the game dims or brightens it
// with combo energy (see drawBackdrop in 80-render.js).
// Zones: every 5 stages the mood changes (palettes, backdrop light show, brick shape).
// Stages 1-5 NEON DAWN, 6-10 DEEP BLUE, 11-15 INFERNO, 16-20 AURORA, 21-25 COSMOS, 26-30 VERDANT,
// 31-35 CITY LIGHTS, 36-40 LEGENDS, then again as remixes. The places in LANDS are grouped to suit
// their zone; each has its landmarks (23-landmarks.js).
const ZONES = [
  { key: 'dawn', name: 'NEON DAWN', ko: '네온 새벽', style: 'grid', shape: 'round', pals: [['#00e5ff', '#ff2bd6'], ['#7c4dff', '#00f0ff'], ['#00ffd5', '#ff4dc4']] },
  { key: 'blue', name: 'DEEP BLUE', ko: '딥 블루', style: 'waves', shape: 'pill', pals: [['#00d9ff', '#7c4dff'], ['#00ffc8', '#3d7bff'], ['#4dd6ff', '#b14dff']] },
  { key: 'inferno', name: 'INFERNO', ko: '인페르노', style: 'embers', shape: 'chamfer', pals: [['#ff6a3d', '#ffd000'], ['#ff2b6a', '#ffb000'], ['#ff4d1a', '#ff2bd6']] },
  { key: 'aurora', name: 'AURORA', ko: '오로라', style: 'crystal', shape: 'facet', pals: [['#39ff88', '#b14dff'], ['#00ffd5', '#7c4dff'], ['#a6ff3d', '#00b3ff']] },
  { key: 'cosmos', name: 'COSMOS', ko: '코스모스', style: 'warp', shape: 'orb', pals: [['#b14dff', '#ffd000'], ['#ff4dc4', '#4d7cff'], ['#9b4dff', '#00e5ff']] },
  // v3.12: the campaign doubled to 40 stages
  { key: 'jungle', name: 'VERDANT', ko: '정글', style: 'embers', shape: 'pill', pals: [['#39ff88', '#ffd000'], ['#00ffc8', '#a6ff3d'], ['#7dff4d', '#ff6a3d']] },
  { key: 'city', name: 'CITY LIGHTS', ko: '시티 라이트', style: 'grid', shape: 'chamfer', pals: [['#ff2bd6', '#00e5ff'], ['#ffd000', '#3d7bff'], ['#ff4dc4', '#7c4dff']] },
  { key: 'legends', name: 'LEGENDS', ko: '전설의 유산', style: 'crystal', shape: 'facet', pals: [['#ffd000', '#ff6a3d'], ['#ffb000', '#00d9ff'], ['#ffe066', '#b14dff']] },
];
const STAGES_PER_ZONE = 5;
// zone of stage s (classic) or of endless level s, with a roman numeral once the cycle repeats
const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
function zoneOf(s) {
  const n = Math.floor(s / STAGES_PER_ZONE), Z = ZONES[n % ZONES.length], cyc = Math.floor(n / ZONES.length);
  return { ...Z, n, title: Z.name + (cyc ? ROMAN[cyc] || ` ${cyc + 1}` : ''), first: s % STAGES_PER_ZONE === 0 };
}
function seeded(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
const wrapN = (v, m) => ((v % m) + m) % m;
const SHADE = '#05060c';

function neonStroke(g, path, col, w = 1.6) {
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.globalCompositeOperation = 'lighter'; g.strokeStyle = col;
  g.globalAlpha = 0.16; g.lineWidth = w * 5; g.stroke(path);
  g.globalAlpha = 0.45; g.lineWidth = w * 2.2; g.stroke(path);
  g.globalAlpha = 1; g.lineWidth = w; g.stroke(path);
  g.restore();
}
function neonDot(g, x, y, r, col, a = 1) {
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
  const gr = g.createRadialGradient(x, y, 0, x, y, r * 3); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 3, 0, Math.PI * 2); g.fill(); g.restore();
}

// Silhouette (to hide what is behind) and top edge (to glow) for one ridge layer.
function ridgePaths(L) {
  const base = L.b * H, amp = (L.a || 0) * H, r = seeded(L.p * 97 + 13);
  const fill = new Path2D(), edge = new Path2D(), tips = [], strata = new Path2D();
  const line = pts => {
    pts.forEach(([x, y], i) => i ? edge.lineTo(x, y) : edge.moveTo(x, y));
    fill.moveTo(0, H); pts.forEach(([x, y]) => fill.lineTo(x, y)); fill.lineTo(W, H); fill.closePath();
  };
  if (L.k === 'smooth' || L.k === 'dunes' || L.k === 'field') {
    const pts = [];
    for (let x = 0; x <= W; x += 5) {
      const sh = L.k === 'dunes' ? -Math.pow(Math.abs(Math.sin(x * L.f + L.p)), 0.7) : L.k === 'field' ? 0 : Math.sin(x * L.f + L.p) + 0.35 * Math.sin(x * L.f * 2.3 + L.p * 1.7);
      pts.push([x, base + sh * amp]);
    }
    line(pts);
  } else if (L.k === 'peaks') {
    const n = L.f, pts = [[0, base - amp * 0.2]];
    for (let i = 0; i < n; i++) {
      const x0 = (i + 0.2 + r() * 0.3) / n * W, x1 = (i + 0.7 + r() * 0.3) / n * W, p0 = [x0, base - amp * (0.55 + r() * 0.45)];
      pts.push(p0, [x1, base - amp * (0.05 + r() * 0.25)]); tips.push(p0);
    }
    pts.push([W, base - amp * 0.2]); line(pts);
  } else if (L.k === 'mesa') {
    const pts = [[0, base]]; let x = 0;
    while (x < W) { const w = 40 + r() * 70, top = base - amp * (0.3 + r() * 0.7); pts.push([x, base], [x + 8, top], [x + w - 8, top], [x + w, base]); x += w; }
    line(pts);
    for (let y = base - amp * 0.5; y < H; y += 14) { strata.moveTo(0, y); strata.lineTo(W, y); } // strata, drawn inside the rock
  } else if (L.k === 'pillars') {
    for (let i = 0; i < L.f; i++) {
      const x = (i + 0.5 + (r() - 0.5) * 0.6) / L.f * W, w = (14 + r() * 22) * (L.w || 1), h = amp * (0.55 + r() * 0.45);
      for (const P of [fill, edge]) {
        P.moveTo(x - w / 2, base + 30); P.lineTo(x - w / 2 + 3, base - h + w / 2);
        P.quadraticCurveTo(x, base - h - w * 0.3, x + w / 2 - 3, base - h + w / 2); P.lineTo(x + w / 2, base + 30);
      }
      fill.closePath(); tips.push([x, base - h - w * 0.1]);
    }
  } else if (L.k === 'cliffs') {
    const top = L.top * H;
    for (const P of [fill, edge]) {
      P.moveTo(0, top); P.lineTo(W * L.w * 0.7, top + 20); P.lineTo(W * L.w, base); P.lineTo(W * L.w, H);
      P.moveTo(W, top + 30); P.lineTo(W * (1 - L.w * 0.7), top + 45); P.lineTo(W * (1 - L.w), base); P.lineTo(W * (1 - L.w), H);
    }
    fill.lineTo(W, H); fill.closePath(); fill.moveTo(0, H); fill.lineTo(0, top); fill.lineTo(W * L.w * 0.7, top + 20); fill.lineTo(W * L.w, base); fill.lineTo(W * L.w, H); fill.closePath();
  } else if (L.k === 'terraces') {
    const step = (H - base) / L.n;
    for (let i = 0; i < L.n; i++) {
      const pts = []; for (let x = 0; x <= W; x += 6) pts.push([x, base + i * step + Math.sin(x * 0.012 + i * 0.9) * step * 0.6]);
      pts.forEach(([x, y], k) => k ? edge.lineTo(x, y) : edge.moveTo(x, y));
      if (i === 0) { fill.moveTo(0, H); pts.forEach(([x, y]) => fill.lineTo(x, y)); fill.lineTo(W, H); fill.closePath(); }
    }
  } else if (L.k === 'rows') {
    fill.rect(0, base, W, H - base);
    const vx = W * 0.5, vy = base - 10;
    for (let i = -L.n; i <= L.n; i++) { edge.moveTo(vx + i * 3, vy + 12); edge.lineTo(vx + i * 70, H); }
    edge.moveTo(0, base); edge.lineTo(W, base);
  } else if (L.k === 'canopy') {
    const rad = L.r || 24, rr2 = seeded(L.p * 31);
    for (let x = -rad; x < W + rad; x += rad * 0.9) {
      const rr = rad * (0.75 + rr2() * 0.5);
      edge.moveTo(x - rr, base); edge.arc(x, base, rr, Math.PI, 0);
      fill.moveTo(x + rr, base); fill.arc(x, base, rr, 0, Math.PI * 2);
    }
    fill.rect(0, base, W, H - base);
  }
  return { fill, edge, tips, strata };
}

function treePath(kind, x, y, s) {
  const P = new Path2D();
  if (kind === 'pine') {
    for (let k = 0; k < 3; k++) { const w = (16 - k * 3.5) * s, ty = y - (k * 14 + 22) * s; P.moveTo(x, ty - 12 * s); P.lineTo(x + w, ty + 14 * s); P.lineTo(x - w, ty + 14 * s); P.closePath(); }
    P.moveTo(x, y); P.lineTo(x, y - 8 * s);
  } else if (kind === 'cypress') {
    P.ellipse(x, y - 30 * s, 7 * s, 30 * s, 0, 0, Math.PI * 2);
  } else if (kind === 'palm') {
    P.moveTo(x, y); P.quadraticCurveTo(x + 10 * s, y - 30 * s, x + 4 * s, y - 56 * s);
    for (let k = 0; k < 6; k++) { const a = -2.6 + k * 0.9; P.moveTo(x + 4 * s, y - 56 * s); P.quadraticCurveTo(x + 4 * s + Math.cos(a) * 16 * s, y - 56 * s + Math.sin(a) * 16 * s - 6 * s, x + 4 * s + Math.cos(a) * 28 * s, y - 56 * s + Math.sin(a) * 28 * s + 4 * s); }
  } else if (kind === 'baobab') {
    P.moveTo(x - 7 * s, y); P.lineTo(x - 5 * s, y - 50 * s); P.lineTo(x + 5 * s, y - 50 * s); P.lineTo(x + 7 * s, y);
    for (let k = -2; k <= 2; k++) { P.moveTo(x + k * 6 * s + 6 * s, y - 56 * s); P.ellipse(x + k * 6 * s, y - 56 * s, 6 * s, 3.5 * s, 0, 0, Math.PI * 2); }
  } else {
    P.moveTo(x, y); P.lineTo(x, y - 30 * s);
    for (let k = 0; k < 5; k++) { const cx = x + Math.cos(k * 1.25) * 13 * s, cy = y - 40 * s + Math.sin(k * 1.7) * 8 * s; P.moveTo(cx + 11 * s, cy); P.arc(cx, cy, 11 * s, 0, Math.PI * 2); }
  }
  return P;
}

function extraPaint(g, e, pal) {
  if (e.k === 'mark') { // a landmark (23-landmarks.js): silhouette, glowing outline, coloured parts, lit windows
    const M = markPath(e);
    g.fillStyle = SHADE; g.fill(M.fill);
    neonStroke(g, M.edge, e.edge || M.col || pal[0], e.w || 1.3);
    for (const [p, col] of M.acc || []) neonStroke(g, p, col, 1.1);
    for (const [lx, ly, lr] of M.lights || []) neonDot(g, lx, ly, lr, M.lightCol || e.lc || '#ffe3a0', 0.95);
    return;
  }
  const P = new Path2D();
  if (e.k === 'waterfall') { for (let i = 0; i < 4; i++) { const x = e.x * W - e.w / 2 + (i + 0.5) * e.w / 4; P.moveTo(x, e.y0 * H); P.lineTo(x, e.y1 * H); } neonStroke(g, P, '#bff6ff', 1.2); return; }
  if (e.k === 'rainbow') { ['#ff2b6a', '#ffb000', '#ffe600', '#39ff88', '#00b3ff', '#b14dff'].forEach((c, i) => { const A = new Path2D(); A.arc(e.x * W, e.y * H, e.r - i * 7, Math.PI, 0); neonStroke(g, A, c, 1.2); }); return; }
  if (e.k === 'icebergs') { for (const [x, y, s] of e.items) { const X = x * W, Y = y * H; P.moveTo(X - 38 * s, Y); P.lineTo(X - 24 * s, Y - 30 * s); P.lineTo(X - 8 * s, Y - 36 * s); P.lineTo(X + 6 * s, Y - 48 * s); P.lineTo(X + 22 * s, Y - 26 * s); P.lineTo(X + 38 * s, Y); P.closePath(); } g.fillStyle = SHADE; g.fill(P); neonStroke(g, P, '#bff6ff', 1.4); return; }
  if (e.k === 'yurt') { const x = e.x * W, y = e.y * H; P.moveTo(x - 18, y); P.lineTo(x - 18, y - 12); P.quadraticCurveTo(x, y - 30, x + 18, y - 12); P.lineTo(x + 18, y); g.fillStyle = SHADE; g.fill(P); neonStroke(g, P, pal[0], 1.4); neonDot(g, x, y - 5, 4, '#ffd000'); return; }
  if (e.k === 'boat') { const x = e.x * W, y = e.y * H; P.moveTo(x - 16, y - 4); P.lineTo(x + 16, y - 4); P.lineTo(x + 10, y + 2); P.lineTo(x - 10, y + 2); P.closePath(); P.moveTo(x, y - 4); P.lineTo(x, y - 30); P.lineTo(x + 12, y - 6); neonStroke(g, P, pal[1], 1.3); return; }
  if (e.k === 'sheep') { const r = seeded(7); for (let i = 0; i < 16; i++) neonDot(g, r() * W, (e.y0 + r() * (e.y1 - e.y0)) * H, 1.6, '#ffffff', 0.8); return; }
  if (e.k === 'coral') { for (const [x, y, s, col] of e.items) { const C = new Path2D(); for (let k = 0; k < 6; k++) { const h = Math.abs(Math.sin(k * 1.3)) * 30 * s + 6 * s, cx = x * W + (k - 2.5) * 7 * s; C.moveTo(cx, y * H); C.lineTo(cx, y * H - h + 7 * s); C.moveTo(cx + 7 * s, y * H - h); C.arc(cx, y * H - h, 7 * s, 0, Math.PI * 2); } neonStroke(g, C, col, 1.3); } }
}

// Static line art of a place, on a transparent canvas (cached by the theme).
function neonStatic(g, R, pal) {
  const stops = R.layers || [], n = Math.max(1, stops.length - 1);
  const colOf = i => lerpHex(pal[0], pal[1], Math.min(1, i / n));
  // stars, the Milky Way, sun and moon are painted by the scene (sceneSky / sceneHero)
  const drawLayer = (L, i) => {
    const P = ridgePaths(L), col = colOf(i);
    g.fillStyle = SHADE; g.fill(P.fill);
    neonStroke(g, P.edge, col, L.k === 'mesa' || L.k === 'terraces' || L.k === 'rows' ? 1.1 : 1.7);
    if (L.k === 'mesa') { g.save(); g.clip(P.fill); g.globalAlpha = 0.45; neonStroke(g, P.strata, col, 0.8); g.restore(); }
    for (const [x, y] of P.tips) neonDot(g, x, y, 2.2, '#ffffff', 0.9);
    if (L.k === 'field') { const r = seeded((L.p || i + 1) * 5 + 1); /* field layers had no p: the NaN dots threw every frame */ for (let k = 0; k < 120; k++) neonDot(g, r() * W, L.b * H + Math.pow(r(), 0.7) * (H - L.b * H), 1.2, col, 0.7); }
  };
  const drawTrees = front => { for (const T of R.trees || []) if (!!T.front === front) for (const [x, y, s] of T.items) { const P = treePath(T.k, x * W, y * H, s); g.fillStyle = SHADE; g.fill(P); neonStroke(g, P, T.k === 'blossom' ? '#ff7ad9' : T.k === 'maple' ? '#ff8a3d' : pal[0], 1.2); } };
  stops.forEach((L, i) => { if (!L.front) drawLayer(L, i); });
  drawTrees(false);
  for (const e of R.extras || []) if (!e.front) extraPaint(g, e, pal);
  if (R.water) {
    const wy = R.water.y * H;
    g.save(); g.beginPath(); g.rect(0, wy, W, H - wy); g.clip();
    g.fillStyle = SHADE; g.fillRect(0, wy, W, H - wy);
    g.translate(0, wy * 2); g.scale(1, -1); g.globalAlpha = R.water.mirror ? 0.6 : 0.28;
    g.drawImage(g.canvas, 0, 0, W, H); g.restore();
    const Hz = new Path2D(); Hz.moveTo(0, wy); Hz.lineTo(W, wy); neonStroke(g, Hz, pal[0], 1.4);
  }
  stops.forEach((L, i) => { if (L.front) drawLayer(L, i); });
  drawTrees(true);
  for (const e of R.extras || []) if (e.front) extraPaint(g, e, pal);
}

// Moving parts of a place; `e` (0..1) is the combo energy, which brings more of them out.
function neonAnim(g, R, pal, now, e) {
  g.save(); g.globalCompositeOperation = 'lighter';
  if (R.aurora) {
    R.aurora.forEach((col, k) => {
      g.strokeStyle = col; g.lineWidth = 2; g.globalAlpha = 0.25 + 0.4 * e; g.beginPath();
      for (let x = 0; x <= W; x += 6) g.lineTo(x, H * 0.18 + Math.sin(x * 0.011 + now / 2400 + k * 1.3) * 34 + k * 20);
      g.stroke();
    });
  }
  if (R.water && R.water.shimmer) {
    const x0 = R.sun ? R.sun.x * W : W / 2; g.fillStyle = pal[1];
    for (let i = 0; i < 8; i++) { const w = 54 - i * 5 + Math.sin(now / 500 + i) * 12; g.globalAlpha = 0.25 + 0.35 * e; g.fillRect(x0 - w / 2, R.water.y * H + 5 + i * 11, w, 1.6); }
  }
  for (const ex of R.extras || []) if (ex.k === 'waterfall') {
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) { const x = ex.x * W - ex.w / 2 + (i + 0.5) * ex.w / 6, y = ex.y0 * H + wrapN(now * 0.25 + i * 37, (ex.y1 - ex.y0) * H); g.globalAlpha = 0.6; g.fillRect(x - 0.6, y, 1.2, 12); }
  }
  const P = R.particles || {}, n = Math.round((P.n || 0) * (0.5 + 0.5 * e));
  for (let i = 0; i < n; i++) {
    const k = P.k;
    let x, y, col = pal[i % 2], r = 1.6;
    if (k === 'snow') { x = wrapN(i * 61 + Math.sin(now / 1200 + i) * 16, W); y = wrapN(i * 97 + now * 0.03 * (1 + i % 3), H); col = '#ffffff'; r = 1.2; }
    else if (k === 'bubbles') { y = H - wrapN(i * 71 + now * 0.04 * (1 + i % 3), H); x = wrapN(i * 53, W) + Math.sin(now / 600 + i) * 6; g.globalAlpha = 0.6; g.strokeStyle = pal[0]; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 2 + i % 4, 0, Math.PI * 2); g.stroke(); continue; }
    else if (k === 'petals' || k === 'leaves') { x = wrapN(i * 137 + now * 0.018 * (1 + i % 3) + Math.sin(now / 900 + i) * 14, W + 40) - 20; y = wrapN(i * 91 + now * 0.035 * (1 + i % 4), H + 40) - 20; col = k === 'petals' ? '#ff7ad9' : '#ff8a3d'; }
    else if (k === 'birds') { x = wrapN(i * 90 + now * 0.012, W + 60) - 30; y = H * (0.2 + (i % 5) * 0.05) + Math.sin(now / 900 + i) * 6; const f = 4 + Math.sin(now / 200 + i) * 2; g.globalAlpha = 0.7; g.strokeStyle = pal[0]; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - 7, y - f); g.quadraticCurveTo(x - 3, y - 1, x, y); g.quadraticCurveTo(x + 3, y - 1, x + 7, y - f); g.stroke(); continue; }
    else { x = wrapN(i * 97 + Math.sin(now / 2600 + i) * 18, W); y = wrapN(H * 0.1 + i * 53 - now * 0.01 * (1 + i % 3), H * 0.85); }
    g.globalAlpha = Math.max(0, 0.35 + 0.45 * Math.sin(now / 500 + i * 1.7));
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

// ---------- scene (v3.0): sky, a hero light, solid silhouettes, then the neon edges ----------
// Order on screen: sceneSky (cached) -> sceneHero (moving sun, aurora, rays) -> sceneShapes (cached,
// opaque silhouettes that hide the hero behind ridges) -> sceneFront (floor grid, reflections, mist)
// -> the neon edge art (neonStatic, cached) -> neonAnim particles -> the zone light show.
const toRgb = c => { if (c[0] === '#') { const n = parseInt(c.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; } const m = c.match(/[\d.]+/g) || [255, 255, 255]; return [+m[0], +m[1], +m[2]]; };
const rgba = (c, a) => { const [r, g, b] = toRgb(c); return `rgba(${r},${g},${b},${a})`; };
const mixC = (a, b, k) => { const A = toRgb(a), B = toRgb(b); return `rgb(${A.map((v, i) => Math.round(v * (1 - k) + B[i] * k)).join(',')})`; };
const hashStr = t => { let h = 7; for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) % 100003; return h; };
const NIGHT = '#04050a';
function horizonY(R) {
  if (R.water) return R.water.y * H;
  let b = 1; for (const L of R.layers || []) if (!L.front) b = Math.min(b, L.k === 'cliffs' ? L.b : L.b - (L.a || 0) * 0.4);
  return clamp(b, 0.42, 0.72) * H;
}
// The scene's centrepiece: a sun for dawn and inferno, the moon or light rays for the sea, aurora
// curtains, a ringed planet for the cosmos. A recipe can pick its own with `hero`.
function heroOf(R, Z) {
  if (R.hero) return R.hero;
  if (Z.key === 'cosmos') return 'planet';
  if (Z.key === 'aurora') return 'aurora';
  if (R.moon) return 'moon';
  if (Z.key === 'blue') return R.water ? 'moon' : 'rays';
  return 'sun';
}
function sceneSky(g, R, pal, Z) {
  const hy = horizonY(R), k = hy / H, night = !!R.dark || Z.key === 'cosmos' || Z.key === 'aurora';
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, NIGHT);
  gr.addColorStop(Math.max(0.02, k - 0.4), mixC(NIGHT, pal[0], 0.05));
  gr.addColorStop(Math.max(0.03, k - 0.03), mixC(NIGHT, pal[1], 0.2));
  gr.addColorStop(Math.min(0.99, k + 0.12), mixC(NIGHT, pal[0], 0.07));
  gr.addColorStop(1, NIGHT);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = seeded(hashStr(R.key) + 3);
  if (Z.key === 'cosmos') { // soft nebula clouds
    g.save(); g.globalCompositeOperation = 'lighter';
    [[0.22, 0.16, 170, pal[0]], [0.72, 0.36, 220, pal[1]], [0.5, 0.06, 140, '#9b4dff']].forEach(([x, y, rad, c]) => {
      const ng = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, rad); ng.addColorStop(0, rgba(c, 0.17)); ng.addColorStop(0.55, rgba(c, 0.05)); ng.addColorStop(1, rgba(c, 0));
      g.fillStyle = ng; g.fillRect(x * W - rad, y * H - rad, rad * 2, rad * 2);
    });
    g.restore();
  }
  if (R.milky || Z.key === 'cosmos') { // the Milky Way: a tilted haze full of fine stars
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(W * 0.5, hy * 0.5); g.rotate(-0.55);
    const mg = g.createLinearGradient(0, -70, 0, 70); mg.addColorStop(0, 'rgba(0,0,0,0)'); mg.addColorStop(0.5, rgba(pal[0], 0.12)); mg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mg; g.fillRect(-W, -70, W * 2, 140);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(222,228,255,${0.1 + r() * 0.35})`; g.fillRect((r() - 0.5) * W * 1.9, (r() + r() + r() - 1.5) * 44, 1, 1); }
    g.restore();
  }
  const n = (R.stars || 0) + (night ? 110 : 55);
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * hy * 0.97, b = r(), a = (0.1 + 0.6 * b * b) * (night ? 1 : 0.6), z = b > 0.9 ? 1.6 : 1;
    g.fillStyle = `rgba(236,240,255,${a})`; g.fillRect(x, y, z, z);
    if (b > 0.975) { g.fillStyle = `rgba(236,240,255,${a * 0.45})`; g.fillRect(x - 3, y + z / 2 - 0.4, 6 + z, 0.8); g.fillRect(x + z / 2 - 0.4, y - 3, 0.8, 6 + z); }
  }
  // the horizon glows in the stage's colours
  g.save(); g.globalCompositeOperation = 'lighter'; g.translate((R.sun ? R.sun.x : 0.5) * W, hy); g.scale(1.6, 0.42);
  const hg = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.5); hg.addColorStop(0, rgba(pal[1], 0.34)); hg.addColorStop(0.45, rgba(pal[0], 0.1)); hg.addColorStop(1, rgba(pal[0], 0));
  g.fillStyle = hg; g.beginPath(); g.arc(0, 0, W * 0.5, 0, Math.PI * 2); g.fill(); g.restore();
  const hero = heroOf(R, Z);
  if (hero === 'moon') skyMoon(g, R, Z);
  else if (hero === 'planet') skyPlanet(g, pal, R);
  if (R.water && R.water.mirror) { // a sky mirror (Uyuni): the sky repeats upside down in the water
    const wy = R.water.y * H; g.save(); g.beginPath(); g.rect(0, wy, W, H - wy); g.clip();
    g.translate(0, wy * 2); g.scale(1, -1); g.globalAlpha = 0.7; g.drawImage(g.canvas, 0, 0, g.canvas.width, g.canvas.height, 0, 0, W, H); g.restore();
  }
}
function skyMoon(g, R, Z) {
  const m = R.moon, h = hashStr(R.key), x = (m ? m.x : 0.22 + (h % 56) / 100) * W, y = (m ? m.y : 0.16 + (h % 7) / 100) * H, rad = 34;
  g.save(); g.globalCompositeOperation = 'lighter';
  const hg = g.createRadialGradient(x, y, rad * 0.8, x, y, rad * 3.4); hg.addColorStop(0, 'rgba(190,210,255,.24)'); hg.addColorStop(1, 'rgba(190,210,255,0)');
  g.fillStyle = hg; g.fillRect(x - rad * 3.4, y - rad * 3.4, rad * 6.8, rad * 6.8); g.restore();
  g.save(); g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.clip();
  const fg = g.createRadialGradient(x - rad * 0.35, y - rad * 0.35, rad * 0.1, x, y, rad * 1.05);
  fg.addColorStop(0, '#f6f3e8'); fg.addColorStop(1, '#8f9cc4'); g.globalAlpha = 0.8; g.fillStyle = fg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  const r = seeded(17); g.fillStyle = 'rgba(64,74,108,.3)';
  for (let i = 0; i < 8; i++) { const a = r() * 6.28, d = r() * rad * 0.75, cr = 2 + r() * 6.5; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, cr, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 0.55; g.fillStyle = NIGHT; g.beginPath(); g.arc(x + rad * 0.55, y - rad * 0.12, rad, 0, Math.PI * 2); g.fill(); // a soft terminator
  g.restore();
  const C = new Path2D(); C.arc(x, y, rad, 0, Math.PI * 2); neonStroke(g, C, '#f6f3e6', 0.9);
}
function skyPlanet(g, pal, R) {
  const h = hashStr(R.key), x = W * (0.24 + (h % 53) / 100), y = H * (0.14 + (h % 9) / 100), rad = 40 + h % 12, tilt = -0.2 - (h % 5) * 0.06;
  g.save(); g.globalCompositeOperation = 'lighter';
  const hg = g.createRadialGradient(x, y, rad * 0.9, x, y, rad * 3); hg.addColorStop(0, rgba(pal[0], 0.22)); hg.addColorStop(1, rgba(pal[0], 0));
  g.fillStyle = hg; g.fillRect(x - rad * 3, y - rad * 3, rad * 6, rad * 6); g.restore();
  const ring = (from, to, a) => { g.save(); g.translate(x, y); g.rotate(tilt); g.lineCap = 'round';
    for (const [rx, ry, w, k] of [[rad * 1.95, rad * 0.5, 2.4, 1], [rad * 1.7, rad * 0.43, 1.2, 0.6]]) { g.strokeStyle = rgba(pal[1], a * k); g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, from, to); g.stroke(); }
    g.restore(); };
  ring(Math.PI, Math.PI * 2, 0.55); // the half behind the planet
  g.save(); g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.clip();
  const fg = g.createRadialGradient(x - rad * 0.45, y - rad * 0.45, rad * 0.1, x, y, rad * 1.1);
  fg.addColorStop(0, mixC(pal[0], '#ffffff', 0.45)); fg.addColorStop(0.6, mixC(pal[0], NIGHT, 0.35)); fg.addColorStop(1, NIGHT);
  g.globalAlpha = 0.88; g.fillStyle = fg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  g.translate(x, y); g.rotate(tilt); g.globalAlpha = 0.16; g.fillStyle = '#ffffff';
  for (const [yy, hh] of [[-22, 5], [-8, 3], [6, 7], [20, 3]]) g.fillRect(-rad, yy, rad * 2, hh); // cloud bands
  g.restore();
  ring(0, Math.PI, 0.85); // the half in front
}
// The sun rests on the horizon, or rises from behind the farthest ridge when the land is tall.
function sunY(R, hy, rad) {
  const far = (R.layers || []).find(L => !L.front);
  const ridge = far ? (far.k === 'cliffs' ? far.top : far.b - (far.a || 0) * 0.6) * H : hy;
  return Math.min(hy - rad * 0.28, ridge + rad * 0.45, H * 0.6);
}
// Moving centrepieces, drawn every frame between the sky and the silhouettes. The soft glow parts
// (aurora, light rays) go through a low-resolution canvas refreshed ~15 times a second; the sun's
// disk is a small sprite redrawn only when its slits have moved.
let sunCv = null, sunKey = '';
function sunSprite(rad, top, bot, phase) {
  const s = Math.ceil(rad * 2 + 4), d = 2, step = Math.floor(phase * 48), key = `${rad}|${top}|${bot}|${step}`;
  if (!sunCv) sunCv = document.createElement('canvas');
  if (key === sunKey) return sunCv;
  sunKey = key; phase = step / 48;
  if (sunCv.width !== s * d) { sunCv.width = s * d; sunCv.height = s * d; }
  const g = sunCv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, s, s);
  const c = s / 2, fg = g.createLinearGradient(0, c - rad, 0, c + rad); fg.addColorStop(0, top); fg.addColorStop(1, bot);
  g.fillStyle = fg; g.beginPath(); g.arc(c, c, rad, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'destination-out'; // the slits: thin at the middle, wider toward the bottom, drifting down
  for (let i = -1; i < 8; i++) { const t = (i + phase) / 8; if (t < 0) continue; const yy = c + rad * (0.02 + t * 0.98), th = 0.8 + t * rad * 0.13; g.fillRect(0, yy - th / 2, s, th); }
  g.globalCompositeOperation = 'source-over';
  return sunCv;
}
function sunOf(R, Z, pal, hy) {
  const big = Z.key === 'inferno', rad = big ? 86 : 70;
  return { rad, x: (R.sun ? R.sun.x : 0.5) * W, y: sunY(R, hy, rad), top: big ? '#ffe36b' : mixC(pal[1], '#ffe066', 0.6), bot: big ? pal[0] : pal[1] };
}
// One strip of aurora light: a cached one-pixel column of its gradient (v3.25: a gradient fill set up for
// each of the 180 strips cost more than their pixels did, 14 ms a compose on a software-drawn screen)
const auroraCols = {};
function auroraStrip(c, len) {
  const key = c + '|' + len; if (auroraCols[key]) return auroraCols[key];
  const s = document.createElement('canvas'); s.width = 1; s.height = Math.ceil(len * 2);
  const g = s.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, s.height);
  gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(0.22, rgba(c, 0.55)); gr.addColorStop(1, rgba(c, 0)); g.fillStyle = gr; g.fillRect(0, 0, 1, s.height);
  return auroraCols[key] = s;
}
// Soft light: aurora curtains or light rays (lighter blend into whatever g is).
function heroGlow(g, R, pal, Z, now, E = 0) {
  const hero = heroOf(R, Z);
  if (hero === 'aurora') {
    g.imageSmoothingEnabled = false; // (a column of one gradient: nothing to smooth)
    [pal[0], pal[1], '#39ff88'].forEach((c, k) => {
      const base = H * (0.08 + k * 0.07), len = 120 + k * 34, sp = auroraStrip(c, len), sw = bgLite ? 14.5 : 7.5;
      for (let x = 0; x < W; x += bgLite ? 14 : 7) {
        const y = base + Math.sin(x * 0.011 + now / 3400 + k * 1.9) * 26 + Math.sin(x * 0.027 - now / 2300 + k) * 9;
        const a = (0.13 + 0.12 * Math.sin(x * 0.034 + now / 1400 + k * 2.2)) * (1 + 0.8 * E); if (a <= 0.01) continue;
        g.globalAlpha = Math.min(0.6, a); g.drawImage(sp, x, y, sw, len);
      }
    });
    g.imageSmoothingEnabled = true;
  } else if (hero === 'rays' || (hero === 'moon' && Z.key === 'blue')) {
    const k = hero === 'rays' ? 1 : 0.45;
    for (let i = 0; i < 5; i++) {
      const x0 = W * (0.1 + i * 0.2) + Math.sin(now / 4200 + i * 1.7) * 18, an = Math.PI / 2 + 0.2 + Math.sin(now / 5600 + i) * 0.05, len = H * 0.8, w = 0.05 + (i % 2) * 0.035;
      const rg = g.createLinearGradient(x0, 0, x0 + Math.cos(an) * len, Math.sin(an) * len);
      rg.addColorStop(0, rgba(i % 2 ? pal[0] : '#c8f6ff', 0.15 * k)); rg.addColorStop(1, rgba(pal[0], 0));
      g.globalAlpha = 1; g.fillStyle = rg; g.beginPath(); g.moveTo(x0 - 7, -10); g.lineTo(x0 + Math.cos(an - w) * len, Math.sin(an - w) * len); g.lineTo(x0 + Math.cos(an + w) * len, Math.sin(an + w) * len); g.lineTo(x0 + 7, -10); g.fill();
    }
  }
  g.globalAlpha = 1;
}
// The sun: halo sprite and the slit disk.
function heroSun(g, R, pal, Z, now, E = 0) { sunHalo(g, R, pal, Z, 0.42 + 0.2 * E); sunDisk(g, R, pal, Z, now); }
// its halo, added light (the composed backdrop has the resting 0.42 baked into its sky layer, v3.25)
function sunHalo(g, R, pal, Z, a) {
  if (heroOf(R, Z) !== 'sun' || a <= 0.01) return;
  const sn = sunOf(R, Z, pal, horizonY(R)), hr = sn.rad * 2.7;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glow(sn.bot), sn.x - hr, sn.y - hr, hr * 2, hr * 2); g.restore();
}
function sunDisk(g, R, pal, Z, now) {
  if (heroOf(R, Z) !== 'sun') return;
  const sn = sunOf(R, Z, pal, horizonY(R)), sp = sunSprite(sn.rad, sn.top, sn.bot, (now / 2800) % 1), sz = sp.width / 2;
  g.save(); g.globalAlpha = 0.78; g.drawImage(sp, sn.x - sz / 2, sn.y - sz / 2, sz, sz); g.restore();
}
// A shooting star every few seconds across the upper sky (drawn every frame, it is fast).
function shootingStar(g, R, now) {
  const per = 6800, t = (now % per) / per; if (t >= 0.13) return;
  const hy = horizonY(R), r = seeded(Math.floor(now / per) * 31 + hashStr(R.key)), q = t / 0.13, x0 = W * (0.08 + r() * 0.55), y0 = hy * (0.05 + r() * 0.3), dx = 230, dy = 95;
  const x = x0 + dx * q, y = y0 + dy * q, tl = 70, ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  const sg = g.createLinearGradient(x, y, x - ux * tl, y - uy * tl); sg.addColorStop(0, 'rgba(255,255,255,.9)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.sin(Math.PI * q); g.strokeStyle = sg; g.lineWidth = 1.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(x - ux * tl, y - uy * tl); g.stroke(); g.restore();
}
function sceneHero(g, R, pal, Z, now, E = 0) { // everything at once (thumbnails)
  g.save(); g.globalCompositeOperation = 'lighter'; heroGlow(g, R, pal, Z, now, E); g.restore();
  heroSun(g, R, pal, Z, now, E); shootingStar(g, R, now);
}
// In play the slow parts (sky, aurora/rays, sun, silhouettes, the edges at rest) are composed into
// one canvas, so a quiet frame costs one full-screen image; the light line work (sceneFront) is per
// frame, and combos add the crisp edges and glow on top (drawBackdrop).
const BACK_EDGE = 0.3;
let backCv = null, backNext = null, backAt = -1e9, backKey = '', backE = 0, backJob = null;
// Slow phones: when frames stay slow, the moving sky updates 3 times a second with half the aurora strips.
let bgLite = false;
// One compose of the backdrop is five steps. A new stage gets all of them at once; a later compose (the
// sky moving, the combo energy changing) is built one step per frame in a second canvas and swapped in
// when done (v3.19: one compose was a 20 ms frame, six times a second). The browser records the steps
// and only draws them when the canvas is used, so in fact the frame of the swap pays for all five: the
// layers that stay put are cached at the compose canvas's own size (v3.25), each step a straight 1:1 copy
// instead of a scaled one that filters every pixel, and the sun's resting halo is baked into the sky
// layer (a moving sky's compose went from 20 to 8 ms on a software-drawn screen).
function backStep(b, i, J, R, pal, Z, key) {
  const lay = (k, paint, opaque) => cachedLayer(k + '@' + J.cw + 'x' + J.ch, paint, J.cw, J.ch, opaque);
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1;
  if (i === 0) b.drawImage(lay(key + ':sky', c => { sceneSky(c, R, pal, Z); sunHalo(c, R, pal, Z, 0.42); }, true), 0, 0);
  else if (i === 1) {
    b.setTransform(J.cw / W, 0, 0, J.ch / H, 0, 0);
    b.save(); b.globalCompositeOperation = 'lighter'; heroGlow(b, R, pal, Z, J.now, J.E); b.restore();
    sunHalo(b, R, pal, Z, 0.2 * J.E); sunDisk(b, R, pal, Z, J.now);
  } else if (i === 2) layerCopy(b, lay(key + ':shape', c => sceneShapes(c, R, pal)));
  else if (i === 3) { // the neon edges at their resting brightness, brighter with the combo energy
    b.globalCompositeOperation = 'lighter'; b.globalAlpha = Math.min(1, BACK_EDGE + 0.36 * J.E); layerCopy(b, lay(key, c => neonStatic(c, R, pal)));
  } else { // and the stage colour washing in with it (these two were full-screen layers drawn every frame before
    // v3.19), and COSMOS's nebula (drawn every frame before v3.25; the light show adds a break's pulse)
    const ga = 0.04 + 0.2 * J.E;
    b.setTransform(J.cw / W, 0, 0, J.ch / H, 0, 0); b.globalCompositeOperation = 'lighter';
    if (ga > 0.05) { b.globalAlpha = ga; b.drawImage(glow(TH.accent), -W * 0.4, H * 0.15, W * 1.8, H); }
    if (Z.style === 'warp') nebula(b, J.now, 0.06 + 0.22 * J.E, pal[0], pal[1], false);
  }
  b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1;
}
// a cached layer copied 1:1 from its first row with anything on it down
function layerCopy(b, c) { const y = c.y0 || 0; if (y < c.height) b.drawImage(c, 0, y, c.width, c.height - y, 0, y, c.width, c.height - y); }
const BACK_STEPS = 5;
function drawSceneBack(g, R, pal, Z, key, now, E) {
  // the composed canvas matches the screen's pixels, so drawing it is a straight copy
  const res = Math.min(scale * dpr, bgLite ? 1.25 : 2), cw = Math.round(W * res), ch = Math.round(H * res); // lighter graphics: a softer, cheaper backdrop
  if (!backCv) backCv = document.createElement('canvas');
  if (backCv.width !== cw || backCv.height !== ch) { backCv.width = cw; backCv.height = ch; backKey = ''; }
  const hero = heroOf(R, Z), moving = hero === 'sun' || hero === 'aurora' || hero === 'rays' || (hero === 'moon' && Z.key === 'blue');
  if (key !== backKey || now < backAt) {
    backJob = null; const J = { now, E, cw, ch }, b = backCtx(backCv);
    for (let i = 0; i < BACK_STEPS; i++) backStep(b, i, J, R, pal, Z, key);
    backAt = now; backKey = key; backE = E;
  } else {
    // composed again when the combo energy has moved (at most 7 times a second), and a moving sky 6 times a
    // second (3 on lighter graphics); a still one (moon, planet) only then. v3.25: when only the sun has
    // moved, just the box round its disk is drawn again, in place (a twentieth of the screen), and light
    // rays, which drift a few pixels a second, are composed half as often.
    const every = (bgLite ? 320 : 160) * (hero === 'aurora' || hero === 'sun' ? 1 : 2);
    if (!backJob && Math.abs(E - backE) > 0.15 && now - backAt > 150) backJob = { now, E, cw, ch, i: 0 };
    else if (!backJob && moving && now - backAt > every) {
      if (hero === 'sun') { sunPatch(R, pal, Z, key, now, cw, ch); backAt = now; } else backJob = { now, E, cw, ch, i: 0 };
    }
    if (backJob) {
      if (!backNext) backNext = document.createElement('canvas');
      if (backNext.width !== cw || backNext.height !== ch) { backNext.width = cw; backNext.height = ch; }
      const J = backJob; backStep(backCtx(backNext), J.i++, J, R, pal, Z, key);
      if (J.i === BACK_STEPS) { const t = backCv; backCv = backNext; backNext = t; backAt = J.now; backE = J.E; backJob = null; }
    }
  }
  // at full resolution it is the screen's own pixels: one unscaled, opaque copy (v3.22; a scaled copy is
  // filtered pixel by pixel, which was the biggest single part of a frame on software-drawn screens)
  const m = g.getTransform();
  if (res === scale * dpr && m.b === 0 && m.c === 0 && Math.abs(m.a - res) < 1e-5 && Math.abs(m.d - res) < 1e-5) {
    g.save(); g.setTransform(1, 0, 0, 1, Math.round(m.e), Math.round(m.f)); g.drawImage(backCv, 0, 0); g.restore();
  } else g.drawImage(backCv, 0, 0, W, H);
}
// the sun's disk is all that moves on a sunny stage: the box round it is composed again in the shown canvas
function sunPatch(R, pal, Z, key, now, cw, ch) {
  const sn = sunOf(R, Z, pal, horizonY(R)), s = Math.ceil(sn.rad * 2 + 4) / 2 + 2, kx = cw / W, ky = ch / H;
  const x0 = Math.max(0, Math.floor((sn.x - s) * kx)), y0 = Math.max(0, Math.floor((sn.y - s) * ky)), x1 = Math.min(cw, Math.ceil((sn.x + s) * kx)), y1 = Math.min(ch, Math.ceil((sn.y + s) * ky));
  if (x1 <= x0 || y1 <= y0) return;
  const b = backCtx(backCv), J = { now, E: backE, cw, ch };
  b.save(); b.setTransform(1, 0, 0, 1, 0, 0); b.beginPath(); b.rect(x0, y0, x1 - x0, y1 - y0); b.clip();
  for (let i = 0; i < BACK_STEPS; i++) backStep(b, i, J, R, pal, Z, key);
  b.restore();
}
// the sky covers it all, so the composed canvases are opaque (cheaper to draw and to copy)
function backCtx(c) { return c._g || (c._g = c.getContext('2d', { alpha: false })); }
// Solid silhouettes (cached) so ridges, trees and water hide what is behind them; each ridge's
// top catches a little of its colour, far ridges lighter than near ones.
function sceneShapes(g, R, pal) {
  const stops = R.layers || [], n = Math.max(1, stops.length - 1), colOf = i => mixC(pal[0], pal[1], Math.min(1, i / n));
  const fillLayer = (L, i) => {
    const P = ridgePaths(L), col = colOf(i), d = stops.length > 1 ? i / n : 0.5, top = (L.k === 'cliffs' ? L.top : L.b - (L.a || 0)) * H;
    const fg = g.createLinearGradient(0, top, 0, top + 80 + 60 * d); fg.addColorStop(0, mixC('#05060c', col, 0.24 - 0.1 * d)); fg.addColorStop(1, '#05060c');
    g.fillStyle = fg; g.fill(P.fill);
  };
  const fillTrees = front => { for (const T of R.trees || []) if (!!T.front === front) for (const [x, y, sc] of T.items) { g.fillStyle = '#06070e'; g.fill(treePath(T.k, x * W, y * H, sc)); } };
  // landmarks hide what is behind them too; their windows glow even at rest
  const fillMarks = front => { for (const e of R.extras || []) if (e.k === 'mark' && !!e.front === front) { const M = markPath(e); g.fillStyle = '#06070e'; g.fill(M.fill); for (const [lx, ly, lr] of M.lights || []) neonDot(g, lx, ly, lr * 0.8, M.lightCol || e.lc || '#ffe3a0', 0.7); } };
  stops.forEach((L, i) => { if (!L.front) fillLayer(L, i); });
  fillTrees(false); fillMarks(false);
  if (R.water) {
    const wy = R.water.y * H, wg = g.createLinearGradient(0, wy, 0, H);
    wg.addColorStop(0, mixC('#05060c', pal[1], 0.16)); wg.addColorStop(0.35, mixC('#05060c', pal[0], 0.06)); wg.addColorStop(1, '#05060c');
    g.globalAlpha = R.water.mirror ? 0.45 : 0.94; g.fillStyle = wg; g.fillRect(0, wy, W, H - wy); g.globalAlpha = 1;
  }
  stops.forEach((L, i) => { if (L.front) fillLayer(L, i); });
  fillTrees(true); fillMarks(true);
}
// In front of the silhouettes: a synthwave floor grid, the sun's reflection, drifting mist,
// swaying seaweed and rolling surf (lighter blend).
function sceneFront(g, R, pal, Z, now, E = 0) {
  const hy = horizonY(R), hero = heroOf(R, Z);
  g.save(); g.globalCompositeOperation = 'lighter';
  if (Z.key === 'dawn' && !R.water && !(R.layers || []).some(L => L.k === 'rows' || L.k === 'terraces')) {
    const vx = W / 2; g.strokeStyle = pal[0]; g.lineWidth = 1; g.globalAlpha = 0.12; g.beginPath();
    for (let i = -9; i <= 9; i++) { g.moveTo(vx + i * 12, hy); g.lineTo(vx + i * 80, LY); }
    const ph = (now / 2600) % 1;
    for (let i = 0; i < 8; i++) { const k = (i + ph) / 8, y = hy + (LY - hy) * k * k; g.moveTo(0, y); g.lineTo(W, y); }
    g.stroke();
  }
  if (hero === 'sun' && R.water) { // the sun's path on the water
    const x = (R.sun ? R.sun.x : 0.5) * W, wy = R.water.y * H, col = Z.key === 'inferno' ? '#ffb84d' : mixC(pal[1], '#ffe066', 0.4);
    g.fillStyle = col;
    for (let i = 0; i < 10; i++) { const w = (74 - i * 6) * (0.75 + 0.25 * Math.sin(now / 520 + i * 1.3)); g.globalAlpha = 0.32 - i * 0.022; g.fillRect(x - w / 2 + Math.sin(now / 900 + i) * 4, wy + 4 + i * 9, w, 1.6); }
  }
  for (const ex of R.extras || []) {
    if (ex.k === 'mistband') {
      for (let i = 0; i < 3; i++) {
        const x = wrapN(i * 170 + now * 0.008 * (1 + i * 0.4), W + 300) - 150, y = ex.y * H + (i - 1) * 10;
        g.globalAlpha = 0.16; g.drawImage(glow('#cfe6ff'), x - 150, y - 34, 300, 68);
      }
    } else if (ex.k === 'seaweed') {
      g.lineWidth = 1.4; g.lineCap = 'round';
      ex.xs.forEach((fx, i) => { g.strokeStyle = i % 2 ? pal[1] : pal[0]; g.globalAlpha = 0.45; g.beginPath();
        for (let y = 0; y <= 130; y += 6) { const x = fx * W + Math.sin(y * 0.05 + now / 900 + i) * (y * 0.12); y ? g.lineTo(x, H - y) : g.moveTo(x, H - y); } g.stroke(); });
    } else if (ex.k === 'waves') {
      g.lineWidth = 1.3; g.strokeStyle = '#d8fbff';
      for (let i = 0; i < 3; i++) { g.globalAlpha = 0.28 - i * 0.07; g.beginPath(); for (let x = 0; x <= W; x += 6) { const y = ex.y * H + i * 8 + Math.sin(x * 0.03 + now / 700 - i) * 2.5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    }
  }
  g.restore();
}

// ---------- 42 places (name, sky, light, layers, details): 40 for the campaign, then 2 more ----------
const LANDS = [
  // zone 1: NEON DAWN
  { key: 'moraine', cardY: 0.44, name: '모레인 호수의 새벽', place: 'CANADA', pal: 'cool', accent: '#7a8cf0', accent2: '#f29ac2',
    sky: ['#9fb7f0', '#d9c6ee', '#ffe0c8'], skyEnd: 0.6, sun: { x: 0.68, y: 0.56, r: 22 }, clouds: [[0.2, 0.17, 120, 24, 0.5], [0.75, 0.26, 100, 20, 0.4]],
    layers: [{ k: 'peaks', b: 0.5, a: 0.18, f: 5, p: 1, c: '#b9b4e4', snow: '#f4f1ff' }, { k: 'peaks', b: 0.57, a: 0.08, f: 8, p: 4, c: '#9a95d2' }],
    water: { y: 0.58, c: ['#cfe0f5', '#8fb6e0'], shimmer: true }, trees: [{ k: 'pine', c: '#5d6aa8', front: true, items: [[0.04, 0.62, 1], [0.1, 0.64, 0.8], [0.88, 0.62, 1.1], [0.95, 0.63, 0.8]] }],
    extras: [{ k: 'mark', m: 'canoe', x: 0.36, y: 0.67, s: 1.6, front: true }], particles: { k: 'motes', n: 20 } },
  { key: 'kyoto', name: '교토 벚꽃 언덕', place: 'JAPAN', pal: 'bloom', accent: '#ef7fa6', accent2: '#7fc4ea',
    sky: ['#ffdbe7', '#fff0e4', '#fff7ee'], clouds: [[0.3, 0.16, 160, 40, 0.7], [0.8, 0.3, 120, 30, 0.6]],
    layers: [{ k: 'smooth', b: 0.58, a: 0.03, f: 0.012, p: 0.5, c: '#d6eed8' }, { k: 'smooth', b: 0.67, a: 0.025, f: 0.016, p: 2, c: '#bfe5c6' }, { k: 'smooth', b: 0.79, a: 0.02, f: 0.02, p: 4, c: '#a7dab3' }],
    trees: [{ k: 'blossom', items: [[0.12, 0.66, 1], [0.3, 0.7, 0.8], [0.82, 0.64, 1.1], [0.62, 0.76, 0.9]] }],
    extras: [{ k: 'mark', m: 'pagoda', x: 0.7, y: 0.6, s: 1.25 }, { k: 'mark', m: 'torii', x: 0.28, y: 0.8, s: 1.15, front: true }], particles: { k: 'petals', n: 34 } },
  { key: 'provence', name: '프로방스 라벤더 들판', place: 'FRANCE', pal: 'bloom', accent: '#9b7fd4', accent2: '#f7a982',
    sky: ['#a8c6f5', '#ffe1c2', '#ffd29a'], skyEnd: 0.6, sun: { x: 0.3, y: 0.5, r: 20 },
    layers: [{ k: 'smooth', b: 0.52, a: 0.02, f: 0.01, p: 2, c: '#c9b8d8' }, { k: 'rows', b: 0.57, n: 8, c: '#9b7fd4', c2: '#c7b2ec' }],
    trees: [{ k: 'cypress', c: '#4f6b5a', items: [[0.18, 0.56, 0.9], [0.22, 0.56, 0.7], [0.84, 0.55, 1]] }], extras: [{ k: 'mark', m: 'farmhouse', x: 0.62, y: 0.566, s: 1.55 }], particles: { k: 'butterflies', n: 10 } },
  { key: 'bali', name: '발리 계단식 논', place: 'INDONESIA', pal: 'earth', accent: '#6fb86a', accent2: '#f6a57e',
    sky: ['#bde3f2', '#e9f6e6'],
    layers: [{ k: 'canopy', b: 0.44, r: 20, p: 2, c: '#7cbf8a' }, { k: 'terraces', b: 0.5, n: 9, cols: ['#b8e08a', '#9fd47a', '#c9e89c'] }],
    trees: [{ k: 'palm', c: '#3f7d55', items: [[0.08, 0.6, 1], [0.9, 0.56, 1.2], [0.75, 0.62, 0.8]] }], extras: [{ k: 'mark', m: 'splitgate', x: 0.46, y: 0.535, s: 1.3 }], particles: { k: 'butterflies', n: 10 } },
  { key: 'newzealand', name: '뉴질랜드 초원 언덕', place: 'NEW ZEALAND', pal: 'green', accent: '#5fbf7a', accent2: '#8ab0f0',
    sky: ['#a9d4f5', '#e6f3fb'], clouds: [[0.25, 0.15, 110, 34, 0.85], [0.7, 0.22, 90, 28, 0.8]],
    layers: [{ k: 'peaks', b: 0.5, a: 0.1, f: 4, p: 2, c: '#b9cbe6', snow: '#f4f8ff' }, { k: 'smooth', b: 0.6, a: 0.04, f: 0.01, p: 1, c: '#b6e3a0' }, { k: 'smooth', b: 0.72, a: 0.035, f: 0.014, p: 3, c: '#93d18a' }, { k: 'smooth', b: 0.84, a: 0.03, f: 0.02, p: 5, c: '#78c07a' }],
    extras: [{ k: 'mark', m: 'church', x: 0.66, y: 0.605, s: 1.9 }, { k: 'sheep', y0: 0.66, y1: 0.8, front: true }], particles: { k: 'birds', n: 4 } },
  // zone 2: DEEP BLUE
  { key: 'maldives', cardY: 0.71, name: '몰디브 산호 바다', place: 'MALDIVES', pal: 'sea', accent: '#2fb5c8', accent2: '#f48fb8',
    sky: ['#c8f4ef', '#86d8dc', '#4fa9c4', '#2f7aa8'],
    layers: [{ k: 'smooth', b: 0.88, a: 0.012, f: 0.018, p: 1, c: '#f1ddb4' }, { k: 'smooth', b: 0.92, a: 0.01, f: 0.025, p: 3, c: '#e8cf9f' }],
    extras: [{ k: 'coral', items: [[0.12, 0.9, 1, '#ff9fb8'], [0.36, 0.92, 0.8, '#ffb48a'], [0.7, 0.9, 1, '#c7a0ff'], [0.9, 0.92, 0.7, '#ff9fb8']] }, { k: 'rays' }, { k: 'seaweed', xs: [0.05, 0.35, 0.65, 0.95] }, { k: 'mark', m: 'turtle', x: 0.6, y: 0.7, s: 1.5, front: true, edge: '#7ff5d8' }],
    particles: { k: 'bubbles', n: 22 } },
  { key: 'halong', name: '하롱베이 에메랄드 바다', place: 'VIETNAM', pal: 'sea', accent: '#3fb8a8', accent2: '#ffad7a',
    sky: ['#b9e2f0', '#e8f4ee', '#fff3df'],
    layers: [{ k: 'pillars', b: 0.62, a: 0.14, f: 7, p: 3, c: '#9cc8b8', w: 2.2 }, { k: 'pillars', b: 0.64, a: 0.2, f: 4, p: 8, c: '#6fae9a', w: 2.6 }],
    water: { y: 0.63, c: ['#9fe0d0', '#4fb3a8'] }, extras: [{ k: 'mark', m: 'junk', x: 0.66, y: 0.74, s: 1.35, front: true, c: '#ffb36b' }], particles: { k: 'birds', n: 4 } },
  { key: 'boracay', name: '보라카이 하얀 해변', place: 'PHILIPPINES', pal: 'sea', accent: '#2fb8c8', accent2: '#ffad7a',
    sky: ['#9fdcf5', '#dff4fb'], clouds: [[0.3, 0.2, 100, 26, 0.8], [0.75, 0.14, 90, 22, 0.7]],
    water: { y: 0.6, c: ['#7fe0e0', '#3fb7c9'] },
    layers: [{ k: 'smooth', b: 0.8, a: 0.015, f: 0.012, p: 2, c: '#fbe8c8', front: true }],
    trees: [{ k: 'palm', c: '#3f8d65', front: true, items: [[0.1, 0.82, 1.2], [0.88, 0.8, 1.1]] }], extras: [{ k: 'waves', y: 0.77 }, { k: 'mark', m: 'paraw', x: 0.56, y: 0.69, s: 1.3, front: true }], particles: { k: 'sparkles', n: 16, c: '#ffffff' } },
  { key: 'uyuni', cardY: 0.49, name: '우유니 하늘 거울', place: 'BOLIVIA', pal: 'cool', accent: '#6fa8ff', accent2: '#f59ab8',
    sky: ['#8fc3ff', '#c9dcff', '#ffe9f2'], skyEnd: 0.5,
    clouds: [[0.2, 0.18, 90, 36, 0.9], [0.55, 0.12, 110, 40, 0.9], [0.85, 0.24, 80, 30, 0.85], [0.4, 0.33, 70, 22, 0.8]],
    layers: [{ k: 'smooth', b: 0.495, a: 0.008, f: 0.02, p: 1, c: '#b9c3e8' }],
    water: { y: 0.5, c: ['#d7e4ff', '#f5e4f0'], mirror: true }, extras: [{ k: 'mark', m: 'jeep', x: 0.64, y: 0.5, s: 1.7 }], particles: { k: 'sparkles', n: 18, c: '#ffffff' } },
  { key: 'fjord', name: '노르웨이 피오르', place: 'NORWAY', pal: 'cool', accent: '#5f9fc0', accent2: '#f29ac2',
    sky: ['#9cc4e8', '#d5e7f2', '#f3efe6'],
    layers: [{ k: 'cliffs', b: 0.66, top: 0.22, w: 0.42, c: '#9ab3c6' }, { k: 'cliffs', b: 0.7, top: 0.34, w: 0.3, c: '#6f8fa6' }],
    water: { y: 0.66, c: ['#9fc6d6', '#5f97ad'] }, extras: [{ k: 'waterfall', x: 0.2, y0: 0.38, y1: 0.66, w: 8 }, { k: 'mark', m: 'cabins', x: 0.74, y: 0.662, s: 1.45 }, { k: 'boat', x: 0.5, y: 0.75, front: true }], particles: { k: 'mist', n: 4 } },
  // zone 3: INFERNO
  { key: 'sahara', name: '사하라 사막의 별밤', place: 'MOROCCO', pal: 'night', accent: '#f6b26b', accent2: '#8a9cff', dark: true,
    sky: ['#141a3d', '#3a2f6b', '#c47a8a'], stars: 130, milky: true, moon: { x: 0.76, y: 0.16, r: 15 },
    layers: [{ k: 'dunes', b: 0.72, a: 0.05, f: 0.008, p: 1, c: '#c98a6a' }, { k: 'dunes', b: 0.8, a: 0.05, f: 0.011, p: 3, c: '#a96c56' }, { k: 'dunes', b: 0.9, a: 0.04, f: 0.015, p: 6, c: '#8a5446' }],
    extras: [{ k: 'mark', m: 'camels', x: 0.5, y: 0.77, s: 1.35, n: 3 }], particles: { k: 'sparkles', n: 30 } },
  { key: 'canyon', name: '그랜드 캐니언 노을', place: 'USA', pal: 'warm', accent: '#e9895f', accent2: '#8a8ee8',
    sky: ['#6d7fd6', '#f2a07b', '#ffd8a0'], skyEnd: 0.6, sun: { x: 0.72, y: 0.46, r: 18 },
    layers: [{ k: 'mesa', b: 0.6, a: 0.12, p: 1, c: '#e3a585' }, { k: 'mesa', b: 0.72, a: 0.14, p: 4, c: '#c97a5e' }, { k: 'mesa', b: 0.86, a: 0.12, p: 7, c: '#a85a48' }],
    extras: [{ k: 'mark', m: 'watchtower', x: 0.84, y: 0.75, s: 1.6, front: true }], particles: { k: 'birds', n: 4 } },
  { key: 'baobab', name: '마다가스카르 바오밥 길', place: 'MADAGASCAR', pal: 'warm', accent: '#e9895f', accent2: '#8a8ee8',
    sky: ['#7d8ae0', '#f5a98a', '#ffd9a3'], skyEnd: 0.8, sun: { x: 0.55, y: 0.7, r: 36, glow: 160, halo: '#ffe2b0' },
    layers: [{ k: 'smooth', b: 0.79, a: 0.006, f: 0.01, p: 1, c: '#c98b6b' }],
    trees: [{ k: 'baobab', c: '#6b4a5e', items: [[0.1, 0.8, 1.3], [0.28, 0.8, 1], [0.46, 0.8, 1.2], [0.72, 0.8, 1.1], [0.9, 0.8, 1.4]] }], particles: { k: 'birds', n: 5 } },
  { key: 'haleakala', cardY: 0.6, name: '할레아칼라 구름 위 노을', place: 'HAWAII', pal: 'warm', accent: '#f2789a', accent2: '#9d8cf5',
    sky: ['#7b73ea', '#c98bd9', '#ff9fb0', '#ffd49c'], skyEnd: 0.75, sun: { x: 0.5, y: 0.62, r: 34, glow: 150, halo: '#fff0c8' },
    clouds: [[0.25, 0.2, 140, 22, 0.6], [0.78, 0.34, 120, 18, 0.6]],
    layers: [{ k: 'peaks', b: 0.66, a: 0.05, f: 3, p: 5, c: '#8f7fb8' }, { k: 'canopy', b: 0.68, r: 26, p: 3, c: '#ffd8cc' }, { k: 'canopy', b: 0.76, r: 30, p: 7, c: '#ffc2cf' }, { k: 'canopy', b: 0.86, r: 34, p: 11, c: '#f4aacb' }],
    extras: [{ k: 'mark', m: 'observatory', x: 0.2, y: 0.64, s: 1.5 }, { k: 'mark', m: 'observatory', x: 0.34, y: 0.645, s: 1.05 }], particles: { k: 'birds', n: 5 } },
  { key: 'aegean', name: '에게해 노을 바다', place: 'GREECE', pal: 'warm', accent: '#e9789a', accent2: '#8a8ee8',
    sky: ['#7f86e6', '#f39fb5', '#ffd29e'], skyEnd: 0.6, sun: { x: 0.5, y: 0.57, r: 28, glow: 140 },
    layers: [{ k: 'smooth', b: 0.59, a: 0.015, f: 0.02, p: 2, c: '#8e7fb8' }],
    water: { y: 0.6, c: ['#f6b9b0', '#9a8fd8'], shimmer: true }, extras: [{ k: 'mark', m: 'santorini', x: 0.17, y: 0.64, s: 1, front: true, edge: '#e9e4ff' }, { k: 'boat', x: 0.72, y: 0.72, c: '#6a5a8a', front: true }], particles: { k: 'birds', n: 5 } },
  // zone 4: AURORA
  { key: 'iceland', name: '아이슬란드 오로라', place: 'ICELAND', pal: 'night', accent: '#6ff2c6', accent2: '#c38cff', dark: true,
    sky: ['#0a1430', '#172c58', '#2b4a7c'], stars: 90, aurora: ['#6ff2c6', '#62cdf5', '#c38cff'],
    layers: [{ k: 'smooth', b: 0.8, a: 0.018, f: 0.014, p: 2, c: '#cfdcf2' }, { k: 'smooth', b: 0.86, a: 0.013, f: 0.02, p: 5, c: '#e6eefa' }],
    trees: [{ k: 'pine', c: '#132a48', items: [[0.03, 0.82, 0.9], [0.12, 0.82, 1.1], [0.22, 0.83, 0.8], [0.7, 0.82, 1], [0.8, 0.82, 1.2], [0.9, 0.83, 0.8], [0.97, 0.82, 1]] }],
    extras: [{ k: 'mark', m: 'church', x: 0.46, y: 0.815, s: 1.7, edge: '#e6eefa' }], particles: { k: 'snow', n: 40 } },
  { key: 'antarctica', name: '남극 빙산의 바다', place: 'ANTARCTICA', pal: 'cool', accent: '#5f9fd8', accent2: '#c69cf0',
    sky: ['#9fc0ea', '#d8e7f8', '#f4f8ff'],
    layers: [{ k: 'peaks', b: 0.61, a: 0.06, f: 6, p: 3, c: '#e9f2fc', snow: '#ffffff' }],
    water: { y: 0.62, c: ['#8fc0e6', '#5a92c4'] }, extras: [{ k: 'icebergs', front: true, items: [[0.22, 0.7, 1.3], [0.62, 0.67, 0.8], [0.84, 0.78, 1.6]] }, { k: 'mark', m: 'penguins', x: 0.42, y: 0.8, s: 1.9, n: 5, front: true, edge: '#cfe6ff' }],
    particles: { k: 'snow', n: 24 } },
  { key: 'patagonia', name: '파타고니아 분홍 봉우리', place: 'ARGENTINA', pal: 'cool', accent: '#e98aa0', accent2: '#7f9fd0',
    sky: ['#9fb1ea', '#f3bfd0', '#ffd9b8'], skyEnd: 0.7,
    layers: [{ k: 'peaks', b: 0.6, a: 0.34, f: 3, p: 7, c: '#e9a6b8', snow: '#fff0f4' }, { k: 'peaks', b: 0.68, a: 0.1, f: 6, p: 2, c: '#8b88b8' }],
    water: { y: 0.7, c: ['#a6c3e6', '#7f9fd0'] }, extras: [{ k: 'mark', m: 'llama', x: 0.76, y: 0.7, s: 1.6 }], particles: { k: 'motes', n: 16, c: '#ffe8f0' } },
  { key: 'zhangjiajie', name: '장가계 구름 기둥', place: 'CHINA', pal: 'green', accent: '#6f9f96', accent2: '#c69cf0',
    sky: ['#cfdcec', '#eef2f5'],
    layers: [{ k: 'pillars', b: 0.7, a: 0.45, f: 10, p: 4, c: '#a9bcb8', cap: '#b9d4b0' }, { k: 'pillars', b: 0.8, a: 0.42, f: 6, p: 9, c: '#6f8f88', cap: '#8fbf86', w: 1.3 }],
    extras: [{ k: 'mistband', y: 0.62 }, { k: 'mistband', y: 0.78 }, { k: 'mark', m: 'pavilion', x: 0.22, y: 0.5, s: 1.3, pillar: true, front: true }], particles: { k: 'mist', n: 6 } },
  { key: 'guilin', cardY: 0.44, name: '계림 안개 산수', place: 'CHINA', pal: 'green', accent: '#5fae95', accent2: '#f59ab8',
    sky: ['#d7e6e0', '#eef3ea', '#f6f1e6'],
    layers: [{ k: 'pillars', b: 0.62, a: 0.3, f: 9, p: 2, c: '#b8cfc5' }, { k: 'pillars', b: 0.7, a: 0.26, f: 6, p: 5, c: '#8fb3a5', w: 1.6 }],
    water: { y: 0.72, c: ['#cfe3dc', '#a7c9bf'] }, extras: [{ k: 'mark', m: 'raft', x: 0.42, y: 0.79, s: 1.15, front: true }, { k: 'mistband', y: 0.55 }], particles: { k: 'mist', n: 5 } },
  // zone 5: COSMOS (night skies over steppes and deserts)
  { key: 'mongolia', name: '몽골 초원의 은하수', place: 'MONGOLIA', pal: 'night', accent: '#8a9cff', accent2: '#ffd27a', dark: true,
    sky: ['#0b1030', '#1c2a5a', '#3b4f7a'], stars: 160, milky: true,
    layers: [{ k: 'smooth', b: 0.8, a: 0.012, f: 0.01, p: 2, c: '#2f4d4a' }, { k: 'smooth', b: 0.88, a: 0.008, f: 0.015, p: 4, c: '#26403d' }],
    extras: [{ k: 'yurt', x: 0.7, y: 0.81 }, { k: 'yurt', x: 0.8, y: 0.815 }, { k: 'mark', m: 'camels', x: 0.32, y: 0.835, s: 0.8, n: 2, edge: '#8a9cff' }], particles: { k: 'sparkles', n: 30 } },
  { key: 'atacama', name: '아타카마 별의 사막', place: 'CHILE', pal: 'night', accent: '#8a9cff', accent2: '#ff9e7a', dark: true,
    sky: ['#0b1030', '#2a2350', '#6a4a6a'], stars: 170, milky: true,
    layers: [{ k: 'peaks', b: 0.64, a: 0.12, f: 4, p: 3, c: '#4a4060', snow: '#e9e4ff' }, { k: 'dunes', b: 0.8, a: 0.03, f: 0.01, p: 2, c: '#3a2f40' }],
    extras: [{ k: 'mark', m: 'observatory', x: 0.24, y: 0.625, s: 1.2 }, { k: 'mark', m: 'dish', x: 0.52, y: 0.8, s: 1.2 }, { k: 'mark', m: 'dish', x: 0.66, y: 0.805, s: 1.05 }, { k: 'mark', m: 'dish', x: 0.79, y: 0.8, s: 0.95 }],
    particles: { k: 'sparkles', n: 30 } },
  { key: 'wadirum', name: '와디럼 붉은 협곡', place: 'JORDAN', pal: 'night', accent: '#ff9e6b', accent2: '#8a9cff', dark: true,
    sky: ['#120e2a', '#3a2440', '#7a3a3a'], stars: 150,
    layers: [{ k: 'mesa', b: 0.68, a: 0.16, p: 3, c: '#7a3a34' }, { k: 'dunes', b: 0.84, a: 0.03, f: 0.012, p: 5, c: '#5a2a26' }],
    extras: [{ k: 'mark', m: 'arch', x: 0.7, y: 0.84, s: 1 }, { k: 'mark', m: 'tent', x: 0.24, y: 0.865, s: 1, front: true }, { k: 'mark', m: 'camels', x: 0.47, y: 0.885, s: 0.75, n: 2, front: true }],
    particles: { k: 'sparkles', n: 26 } },
  { key: 'uluru', name: '울루루 붉은 바위', place: 'AUSTRALIA', pal: 'night', accent: '#ff7a4d', accent2: '#8ab0ff', dark: true,
    sky: ['#0b0f2a', '#2a1f48', '#6a2f3a'], stars: 160, milky: true,
    layers: [{ k: 'smooth', b: 0.8, a: 0.008, f: 0.01, p: 2, c: '#5a2a26' }],
    trees: [{ k: 'round', items: [[0.08, 0.84, 0.8], [0.9, 0.85, 0.9], [0.2, 0.86, 0.6]] }],
    extras: [{ k: 'mark', m: 'monolith', x: 0.52, y: 0.8, s: 1.25 }], particles: { k: 'sparkles', n: 26 } },
  { key: 'namib', name: '나미브 데드블레이', place: 'NAMIBIA', pal: 'night', accent: '#ff8a5c', accent2: '#8ab0ff', dark: true,
    sky: ['#0c0f28', '#2f2048', '#7a3a3a'], stars: 150,
    layers: [{ k: 'dunes', b: 0.62, a: 0.16, f: 0.006, p: 1, c: '#8a3a2a' }, { k: 'dunes', b: 0.74, a: 0.08, f: 0.009, p: 4, c: '#6a2a20' }, { k: 'field', b: 0.84, p: 3, c: '#f2e6d0', dot: '#e8dccb' }],
    extras: [{ k: 'mark', m: 'deadtree', x: 0.2, y: 0.88, s: 1.4, front: true }, { k: 'mark', m: 'deadtree', x: 0.46, y: 0.86, s: 1, front: true }, { k: 'mark', m: 'deadtree', x: 0.74, y: 0.89, s: 1.6, front: true }],
    particles: { k: 'sparkles', n: 24 } },
  // zone 6: VERDANT (rainforests, rivers and temples)
  { key: 'amazon', name: '아마존 열대우림 안개', place: 'PERU', pal: 'green', accent: '#4fae7a', accent2: '#ffd166',
    sky: ['#cfe8d8', '#eef6ea'],
    layers: [{ k: 'canopy', b: 0.5, r: 26, p: 1, c: '#9cc9a0' }, { k: 'canopy', b: 0.64, r: 30, p: 5, c: '#76b083' }, { k: 'canopy', b: 0.8, r: 34, p: 9, c: '#559a6b' }],
    water: { y: 0.86, c: ['#bfe3c8', '#6fa88a'], shimmer: true },
    extras: [{ k: 'mistband', y: 0.56 }, { k: 'mistband', y: 0.72 }, { k: 'mark', m: 'canoe', x: 0.5, y: 0.885, s: 1.5, front: true }], particles: { k: 'butterflies', n: 12 } },
  { key: 'iguazu', name: '이구아수 폭포와 무지개', place: 'BRAZIL', pal: 'green', accent: '#45b38c', accent2: '#ff9ec7',
    sky: ['#bfe4ef', '#e6f5ee'],
    layers: [{ k: 'canopy', b: 0.34, r: 18, p: 4, c: '#7fbf8f' }, { k: 'cliffs', b: 0.78, top: 0.36, w: 0.5, c: '#5f9b7a' }],
    water: { y: 0.8, c: ['#bfe3e0', '#7fbfbd'] },
    extras: [{ k: 'waterfall', x: 0.36, y0: 0.4, y1: 0.8, w: 22 }, { k: 'waterfall', x: 0.5, y0: 0.38, y1: 0.8, w: 30 }, { k: 'waterfall', x: 0.64, y0: 0.42, y1: 0.8, w: 18 }, { k: 'rainbow', x: 0.5, y: 0.82, r: 120 }],
    particles: { k: 'mist', n: 5 } },
  { key: 'angkor', name: '앙코르와트 연꽃 연못', place: 'CAMBODIA', pal: 'warm', accent: '#ffb84d', accent2: '#39ff88',
    sky: ['#2a1a3a', '#6a3a4a', '#ffb07a'], sun: { x: 0.5, y: 0.5, r: 30, glow: 140 },
    layers: [{ k: 'canopy', b: 0.66, r: 18, p: 3, c: '#2f5a3a' }],
    water: { y: 0.7, c: ['#ffd2a0', '#6a8a5a'] },
    trees: [{ k: 'palm', c: '#2f6a45', front: true, items: [[0.06, 0.86, 1.3], [0.92, 0.84, 1.2], [0.8, 0.88, 0.9]] }],
    extras: [{ k: 'mark', m: 'angkor', x: 0.5, y: 0.7, s: 1.1 }], particles: { k: 'butterflies', n: 10 } },
  { key: 'arenal', cardY: 0.6, name: '아레날 화산과 운무림', place: 'COSTA RICA', pal: 'green', accent: '#39ff88', accent2: '#ff6a3d',
    sky: ['#cfe8d8', '#eef6ea'],
    layers: [{ k: 'canopy', b: 0.74, r: 26, p: 4, c: '#3f7a52', front: true }, { k: 'canopy', b: 0.86, r: 32, p: 8, c: '#2f6a45', front: true }],
    extras: [{ k: 'mark', m: 'volcano', x: 0.56, y: 0.74, s: 1 }, { k: 'mistband', y: 0.6 }, { k: 'mistband', y: 0.7 }], particles: { k: 'butterflies', n: 12 } },
  { key: 'kerala', name: '케랄라 백워터', place: 'INDIA', pal: 'green', accent: '#7dff4d', accent2: '#ffb84d',
    sky: ['#cfe8d8', '#fff0d8'], sun: { x: 0.3, y: 0.58, r: 24 },
    layers: [{ k: 'smooth', b: 0.64, a: 0.01, f: 0.02, p: 2, c: '#3f7a52' }],
    water: { y: 0.66, c: ['#bfe3c8', '#6fa88a'], shimmer: true },
    trees: [{ k: 'palm', c: '#3f7d55', items: [[0.06, 0.645, 0.9], [0.16, 0.64, 1.1], [0.62, 0.645, 0.8], [0.74, 0.64, 1], [0.86, 0.645, 0.9]] }, { k: 'palm', c: '#2f6a45', front: true, items: [[0.95, 0.9, 1.5]] }],
    extras: [{ k: 'mark', m: 'houseboat', x: 0.46, y: 0.765, s: 1.15, front: true }], particles: { k: 'birds', n: 4 } },
  // zone 7: CITY LIGHTS (skylines at night)
  { key: 'seoul', name: '서울 남산과 한강', place: 'KOREA', pal: 'night', accent: '#ff4dc4', accent2: '#00e5ff', dark: true,
    sky: ['#0b1030', '#20204a', '#3a2a5a'], stars: 40, moon: { x: 0.8, y: 0.14 },
    layers: [{ k: 'peaks', b: 0.6, a: 0.1, f: 5, p: 2, c: '#2a2a4a' }],
    water: { y: 0.71, c: ['#2a3a6a', '#1a2040'], shimmer: true },
    extras: [{ k: 'mark', m: 'namsan', x: 0.66, y: 0.665, s: 0.95 }, { k: 'mark', m: 'skyline', x: 0.5, y: 0.71, s: 1, n: 18, seed: 2, hmax: 70 }, { k: 'mark', m: 'bridge', x: 0.5, y: 0.8, s: 1, kind: 'beam', front: true, lc: '#ff7ad9' }],
    particles: { k: 'sparkles', n: 14 } },
  { key: 'tokyo', name: '도쿄 타워와 후지산', place: 'JAPAN', pal: 'night', accent: '#ff6a3d', accent2: '#00e5ff', dark: true,
    sky: ['#0b1030', '#1a2450', '#4a3a6a'], stars: 50, moon: { x: 0.2, y: 0.14 },
    layers: [{ k: 'smooth', b: 0.76, a: 0.004, f: 0.01, p: 1, c: '#1a1a30' }],
    extras: [{ k: 'mark', m: 'fuji', x: 0.68, y: 0.62, s: 1, edge: '#9fb6ff' }, { k: 'mark', m: 'skyline', x: 0.5, y: 0.76, s: 1, n: 16, seed: 3, hmax: 100 }, { k: 'mark', m: 'tokyotower', x: 0.3, y: 0.765, s: 1.05 }],
    particles: { k: 'sparkles', n: 14 } },
  { key: 'hongkong', name: '홍콩 빅토리아 하버', place: 'HONG KONG', pal: 'night', accent: '#ff2bd6', accent2: '#ffd000', dark: true,
    sky: ['#0b1030', '#24204a', '#4a2a5a'], stars: 30, moon: { x: 0.18, y: 0.12 },
    layers: [{ k: 'peaks', b: 0.5, a: 0.1, f: 4, p: 5, c: '#2a2448' }],
    water: { y: 0.66, c: ['#2a3a6a', '#1a2040'], shimmer: true },
    extras: [{ k: 'mark', m: 'skyline', x: 0.5, y: 0.66, s: 1, n: 20, seed: 4, hmax: 150 }, { k: 'mark', m: 'junk', x: 0.64, y: 0.765, s: 1.05, front: true, c: '#ff4d4d' }],
    particles: { k: 'sparkles', n: 14 } },
  { key: 'newyork', name: '뉴욕 맨해튼 야경', place: 'USA', pal: 'night', accent: '#ffd000', accent2: '#3d7bff', dark: true,
    sky: ['#0b1030', '#1a2040', '#3a3060'], stars: 30, moon: { x: 0.82, y: 0.14 },
    water: { y: 0.66, c: ['#2a3a6a', '#1a2040'], shimmer: true },
    extras: [{ k: 'mark', m: 'skyline', x: 0.5, y: 0.66, s: 1, n: 22, seed: 5, hmax: 130 }, { k: 'mark', m: 'empire', x: 0.36, y: 0.66, s: 1.05 }, { k: 'mark', m: 'bridge', x: 0.5, y: 0.8, s: 1, front: true, c: '#9fd8ff' }],
    particles: { k: 'sparkles', n: 14 } },
  { key: 'dubai', name: '두바이 부르즈 칼리파', place: 'UAE', pal: 'night', accent: '#ffd000', accent2: '#ff6a3d', dark: true,
    sky: ['#0b1030', '#2a2048', '#6a3a4a'], stars: 40, moon: { x: 0.2, y: 0.12 },
    layers: [{ k: 'dunes', b: 0.74, a: 0.03, f: 0.01, p: 3, c: '#3a2a30' }],
    water: { y: 0.78, c: ['#2a3a6a', '#1a2040'], shimmer: true },
    extras: [{ k: 'mark', m: 'skyline', x: 0.5, y: 0.75, s: 1, n: 16, seed: 6, hmax: 95 }, { k: 'mark', m: 'burj', x: 0.6, y: 0.755, s: 1.05 }, { k: 'mark', m: 'dhow', x: 0.26, y: 0.85, s: 1, front: true }],
    particles: { k: 'sparkles', n: 14 } },
  // zone 8: LEGENDS (wonders of the old world)
  { key: 'giza', name: '기자의 피라미드', place: 'EGYPT', pal: 'warm', accent: '#ffd000', accent2: '#ff6a3d',
    sky: ['#3a2a5a', '#c47a6a', '#ffd29e'], sun: { x: 0.74, y: 0.58, r: 30, glow: 150 },
    layers: [{ k: 'dunes', b: 0.72, a: 0.02, f: 0.008, p: 1, c: '#c98a5e' }, { k: 'dunes', b: 0.86, a: 0.03, f: 0.012, p: 4, c: '#a86a48', front: true }],
    trees: [{ k: 'palm', c: '#4a5a3a', front: true, items: [[0.06, 0.88, 1.3], [0.94, 0.9, 1.1]] }],
    extras: [{ k: 'mark', m: 'pyramids', x: 0.56, y: 0.72, s: 1 }, { k: 'mark', m: 'camels', x: 0.34, y: 0.87, s: 0.85, n: 3, front: true }], particles: { k: 'motes', n: 16 } },
  { key: 'petra', name: '페트라 보물창고', place: 'JORDAN', pal: 'warm', accent: '#ff9e7a', accent2: '#ffd000',
    sky: ['#2a1a3a', '#8a4a4a', '#ffb07a'],
    layers: [{ k: 'cliffs', b: 0.88, top: 0.06, w: 0.36, c: '#8a4a3a', front: true }],
    extras: [{ k: 'mark', m: 'petra', x: 0.5, y: 0.86, s: 1.15 }], particles: { k: 'motes', n: 18, c: '#ffd29e' } },
  { key: 'machupicchu', name: '마추픽추 공중 도시', place: 'PERU', pal: 'green', accent: '#39ff88', accent2: '#ffd000',
    sky: ['#9fc6d6', '#e6f0ea'],
    layers: [{ k: 'peaks', b: 0.6, a: 0.36, f: 2, p: 9, c: '#3f6a5a' }, { k: 'peaks', b: 0.7, a: 0.12, f: 6, p: 2, c: '#2f5a4a' }],
    extras: [{ k: 'mark', m: 'ruins', x: 0.5, y: 0.76, s: 1 }, { k: 'mistband', y: 0.62 }, { k: 'mark', m: 'llama', x: 0.8, y: 0.86, s: 1.1, front: true }], particles: { k: 'mist', n: 5 } },
  { key: 'tajmahal', name: '타지마할의 반영', place: 'INDIA', pal: 'warm', accent: '#fff1d6', accent2: '#ff6a9a',
    sky: ['#3a2a6a', '#c47aa0', '#ffd0b0'], sun: { x: 0.5, y: 0.4, r: 24 },
    layers: [{ k: 'smooth', b: 0.68, a: 0.004, f: 0.01, p: 1, c: '#3a2a4a' }],
    water: { y: 0.72, c: ['#f6c9d0', '#9a8fd8'] },
    trees: [{ k: 'cypress', c: '#2f4a3a', front: true, items: [[0.08, 0.92, 1.4], [0.2, 0.86, 1.1], [0.8, 0.86, 1.1], [0.92, 0.92, 1.4]] }],
    extras: [{ k: 'mark', m: 'tajmahal', x: 0.5, y: 0.7, s: 1.05 }], particles: { k: 'birds', n: 4 } },
  { key: 'greatwall', name: '만리장성 능선', place: 'CHINA', pal: 'earth', accent: '#ffd000', accent2: '#ff6a3d',
    sky: ['#3a2a5a', '#c47a6a', '#ffd29e'], sun: { x: 0.22, y: 0.5, r: 26 },
    layers: [{ k: 'peaks', b: 0.56, a: 0.1, f: 6, p: 4, c: '#5a4a6a' }, { k: 'smooth', b: 0.86, a: 0.03, f: 0.012, p: 2, c: '#3a3048', front: true }],
    extras: [{ k: 'mark', m: 'greatwall', x: 0.5, y: 0.74, s: 1 }, { k: 'mistband', y: 0.6 }], particles: { k: 'birds', n: 4 } },
  // past the main campaign
  { key: 'maple', cardY: 0.6, name: '캐나다 단풍 숲', place: 'QUEBEC', pal: 'earth', accent: '#e7804f', accent2: '#8ab0f0',
    sky: ['#c7d8f0', '#f5e2cf'],
    layers: [{ k: 'smooth', b: 0.6, a: 0.03, f: 0.01, p: 1, c: '#e8b08a' }, { k: 'smooth', b: 0.75, a: 0.02, f: 0.015, p: 3, c: '#d98a5e' }],
    trees: [{ k: 'maple', items: [[0.08, 0.66, 1], [0.24, 0.7, 0.9], [0.42, 0.66, 0.8], [0.6, 0.71, 1], [0.78, 0.66, 0.9], [0.94, 0.7, 1.1]] }], particles: { k: 'leaves', n: 26 } },
  { key: 'jeju', cardY: 0.43, name: '제주 유채꽃과 한라산', place: 'KOREA', pal: 'earth', accent: '#f2b632', accent2: '#6fa8ff',
    sky: ['#a7d0f5', '#e6f3fb'], clouds: [[0.3, 0.15, 120, 30, 0.8], [0.78, 0.25, 90, 24, 0.7]],
    layers: [{ k: 'smooth', b: 0.5, a: 0.07, f: 0.006, p: 4.2, c: '#8fb5a6' }, { k: 'smooth', b: 0.62, a: 0.015, f: 0.012, p: 1, c: '#a9d39a' }, { k: 'field', b: 0.66, c: '#ffe680', dot: '#f2b400' }, { k: 'smooth', b: 0.78, a: 0.012, f: 0.02, p: 3, c: 'rgba(120,180,100,.55)' }, { k: 'field', b: 0.8, c: '#ffdf5a', dot: '#e9a800' }],
    particles: { k: 'butterflies', n: 12 } },
];
// Once every place has been seen they return as colour remixes, so stages never run out.
const VARIANTS = [null, { suffix: 'REMIX' }, { suffix: 'HYPER' }, { suffix: 'OVERDRIVE' }];
// English names of the places (Korean names live in the recipes).
const LAND_EN = { moraine: 'Dawn at Moraine Lake', kyoto: 'Kyoto Cherry Hills', provence: 'Provence Lavender Fields', bali: 'Bali Rice Terraces', newzealand: 'New Zealand Meadows',
  maldives: 'Maldives Coral Sea', halong: 'Ha Long Bay Emerald Sea', boracay: 'Boracay White Beach', uyuni: 'Uyuni Sky Mirror', fjord: 'Norwegian Fjord',
  sahara: 'Sahara Starry Night', canyon: 'Grand Canyon Sunset', baobab: 'Avenue of the Baobabs', haleakala: 'Haleakala Above the Clouds', aegean: 'Aegean Sunset Sea',
  iceland: 'Iceland Aurora', antarctica: 'Antarctic Iceberg Sea', patagonia: 'Patagonia Pink Peaks', zhangjiajie: 'Zhangjiajie Cloud Pillars', guilin: 'Guilin Misty Hills',
  mongolia: 'Mongolian Milky Way', amazon: 'Amazon Rainforest Mist', iguazu: 'Iguazu Falls Rainbow', maple: 'Canadian Maple Forest', jeju: 'Jeju Canola and Hallasan',
  atacama: 'Atacama Star Desert', wadirum: 'Wadi Rum Red Canyon', uluru: 'Uluru Red Rock', namib: 'Namib Deadvlei', angkor: 'Angkor Wat Lotus Pond', arenal: 'Arenal Volcano Cloud Forest',
  kerala: 'Kerala Backwaters', seoul: 'Seoul Namsan and Han River', tokyo: 'Tokyo Tower and Mt Fuji', hongkong: 'Hong Kong Victoria Harbour', newyork: 'Manhattan at Night',
  dubai: 'Dubai Burj Khalifa', giza: 'Pyramids of Giza', petra: 'Petra Treasury', machupicchu: 'Machu Picchu', tajmahal: 'Taj Mahal Reflection', greatwall: 'Great Wall Ridge' };
// Short names (Korean, English), for the all-stages list.
const LAND_SHORT = { moraine: ['모레인 호수', 'Moraine Lake'], kyoto: ['교토', 'Kyoto'], provence: ['프로방스', 'Provence'], bali: ['발리', 'Bali'], newzealand: ['뉴질랜드', 'New Zealand'],
  maldives: ['몰디브', 'Maldives'], halong: ['하롱베이', 'Ha Long Bay'], boracay: ['보라카이', 'Boracay'], uyuni: ['우유니', 'Uyuni'], fjord: ['피오르', 'Fjord'],
  sahara: ['사하라', 'Sahara'], canyon: ['그랜드 캐니언', 'Grand Canyon'], baobab: ['바오밥 길', 'Baobabs'], haleakala: ['할레아칼라', 'Haleakala'], aegean: ['에게해', 'Aegean'],
  iceland: ['아이슬란드', 'Iceland'], antarctica: ['남극', 'Antarctica'], patagonia: ['파타고니아', 'Patagonia'], zhangjiajie: ['장가계', 'Zhangjiajie'], guilin: ['계림', 'Guilin'],
  mongolia: ['몽골', 'Mongolia'], atacama: ['아타카마', 'Atacama'], wadirum: ['와디럼', 'Wadi Rum'], uluru: ['울루루', 'Uluru'], namib: ['나미브', 'Namib'],
  amazon: ['아마존', 'Amazon'], iguazu: ['이구아수', 'Iguazu'], angkor: ['앙코르와트', 'Angkor Wat'], arenal: ['아레날', 'Arenal'], kerala: ['케랄라', 'Kerala'],
  seoul: ['서울', 'Seoul'], tokyo: ['도쿄', 'Tokyo'], hongkong: ['홍콩', 'Hong Kong'], newyork: ['뉴욕', 'New York'], dubai: ['두바이', 'Dubai'],
  giza: ['기자', 'Giza'], petra: ['페트라', 'Petra'], machupicchu: ['마추픽추', 'Machu Picchu'], tajmahal: ['타지마할', 'Taj Mahal'], greatwall: ['만리장성', 'Great Wall'],
  maple: ['단풍 숲', 'Maple Forest'], jeju: ['제주', 'Jeju'] };
// Where each place is (latitude, longitude), for the world map.
const LAND_GEO = { moraine: [51.3, -116.2], kyoto: [35, 135.8], provence: [43.9, 5.2], bali: [-8.4, 115.2], newzealand: [-44, 170.5],
  maldives: [3.2, 73.2], halong: [20.9, 107.2], boracay: [12, 121.9], uyuni: [-20.1, -67.5], fjord: [62.1, 7.2],
  sahara: [31.1, -4], canyon: [36.1, -112.1], baobab: [-20.3, 44.4], haleakala: [20.7, -156.2], aegean: [36.4, 25.4],
  iceland: [64.1, -21.9], antarctica: [-64.8, -62.9], patagonia: [-51, -73], zhangjiajie: [29.3, 110.5], guilin: [25.3, 110.3],
  mongolia: [47.9, 106.9], atacama: [-23, -67.8], wadirum: [29.6, 35.4], uluru: [-25.3, 131], namib: [-24.8, 15.3],
  amazon: [-12.6, -69.2], iguazu: [-25.7, -54.4], angkor: [13.4, 103.9], arenal: [10.5, -84.7], kerala: [9.5, 76.3],
  seoul: [37.55, 126.99], tokyo: [35.66, 139.75], hongkong: [22.3, 114.2], newyork: [40.75, -73.99], dubai: [25.2, 55.27],
  giza: [29.98, 31.13], petra: [30.32, 35.44], machupicchu: [-13.16, -72.55], tajmahal: [27.17, 78.04], greatwall: [40.43, 116.57],
  maple: [46.8, -71.2], jeju: [33.4, 126.5] };
const landOf = s => {
  const i = wrapN(s, LANDS.length), R = LANDS[i], cyc = Math.floor(s / LANDS.length), V = VARIANTS[cyc % VARIANTS.length];
  const Z = zoneOf(s), pal = Z.pals[(s + cyc) % Z.pals.length];
  const nm = L(R.name, LAND_EN[R.key] || R.name);
  return { R, V, Z, pal, name: V ? `${nm} · ${V.suffix}` : nm, key: `${R.key}-${Z.key}-${cyc}` };
};
// A small thumbnail of a stage's scene for the map.
const thumbCache = {};
function landThumb(s) {
  const L = landOf(s);
  if (thumbCache[L.key]) return thumbCache[L.key];
  const c = document.createElement('canvas'); c.width = 168; c.height = 312;
  const g = c.getContext('2d'); g.fillStyle = '#04050a'; g.fillRect(0, 0, 168, 312);
  g.scale(168 / W, 312 / H);
  sceneSky(g, L.R, L.pal, L.Z); sceneHero(g, L.R, L.pal, L.Z, 0, 0); sceneShapes(g, L.R, L.pal); sceneFront(g, L.R, L.pal, L.Z, 0, 0);
  const edge = document.createElement('canvas'); edge.width = W; edge.height = H; neonStatic(edge.getContext('2d'), L.R, L.pal);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; g.drawImage(edge, 0, 0, W, H);
  return (thumbCache[L.key] = c.toDataURL('image/jpeg', 0.85));
}
