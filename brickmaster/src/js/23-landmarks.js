// Landmarks (v3.12): the buildings, boats and animals that make a place recognisable, drawn like the
// rest of the scene: a dark silhouette (fill) that hides what is behind it, glowing outlines (edge),
// optional coloured parts (acc: [path, colour]) and lit windows (lights: [x, y, r]).
// A recipe places one with an extra { k: 'mark', m: name, x, y, s, front?, c? }: (x, y) is the base
// centre as a fraction of the field, s its scale. markPath builds (and caches) the paths; 24-landscapes.js
// draws them in extraPaint (outlines) and fillMarks in sceneShapes (silhouette).
const poly = (P, pts, close = true) => { pts.forEach(([x, y], i) => i ? P.lineTo(x, y) : P.moveTo(x, y)); if (close) P.closePath(); };
const both = (A, B, f) => { f(A); f(B); };
const MARKS = {
  // a five-storey pagoda (Kyoto)
  pagoda(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), acc = new Path2D();
    for (let i = 0; i < 5; i++) {
      const by = y - i * 19 * s, bw = (15 - i * 1.8) * s, rw = (25 - i * 2.4) * s, ry = by - 11 * s;
      both(fill, edge, P => poly(P, [[x - bw, by], [x - bw, ry], [x + bw, ry], [x + bw, by]]));
      both(fill, edge, P => { P.moveTo(x - rw - 3 * s, ry + 3 * s); P.quadraticCurveTo(x - rw * 0.4, ry - 3 * s, x, ry - 8 * s); P.quadraticCurveTo(x + rw * 0.4, ry - 3 * s, x + rw + 3 * s, ry + 3 * s); P.closePath(); });
    }
    const top = y - 5 * 19 * s - 4 * s;
    both(fill, edge, P => poly(P, [[x - 1.5 * s, top], [x - 1.5 * s, top - 30 * s], [x + 1.5 * s, top - 30 * s], [x + 1.5 * s, top]]));
    for (let k = 0; k < 5; k++) { acc.moveTo(x - 4 * s, top - 6 * s - k * 4.5 * s); acc.lineTo(x + 4 * s, top - 6 * s - k * 4.5 * s); }
    return { fill, edge, acc: [[acc, '#ffd36b']] };
  },
  // a torii gate (red)
  torii(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    for (const d of [-1, 1]) both(fill, edge, P => poly(P, [[x + d * 15 * s - 2.5 * s, y], [x + d * 14 * s - 2.5 * s, y - 40 * s], [x + d * 14 * s + 2.5 * s, y - 40 * s], [x + d * 15 * s + 2.5 * s, y]]));
    both(fill, edge, P => { P.moveTo(x - 26 * s, y - 44 * s); P.quadraticCurveTo(x, y - 40 * s, x + 26 * s, y - 44 * s); P.lineTo(x + 24 * s, y - 49 * s); P.quadraticCurveTo(x, y - 46 * s, x - 24 * s, y - 49 * s); P.closePath(); });
    both(fill, edge, P => poly(P, [[x - 19 * s, y - 33 * s], [x + 19 * s, y - 33 * s], [x + 19 * s, y - 30 * s], [x - 19 * s, y - 30 * s]]));
    return { fill, edge, col: '#ff4d5e' };
  },
  // a Provençal farmhouse with a chimney and a lit window
  farmhouse(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => poly(P, [[x - 26 * s, y], [x - 26 * s, y - 18 * s], [x - 29 * s, y - 18 * s], [x - 8 * s, y - 30 * s], [x + 29 * s, y - 18 * s], [x + 26 * s, y - 18 * s], [x + 26 * s, y]]));
    both(fill, edge, P => poly(P, [[x + 12 * s, y - 24 * s], [x + 12 * s, y - 33 * s], [x + 17 * s, y - 33 * s], [x + 17 * s, y - 21 * s]]));
    edge.moveTo(x - 4 * s, y); edge.lineTo(x - 4 * s, y - 9 * s); edge.lineTo(x + 3 * s, y - 9 * s); edge.lineTo(x + 3 * s, y);
    return { fill, edge, lights: [[x - 16 * s, y - 10 * s, 2.2 * s], [x + 15 * s, y - 10 * s, 2.2 * s]] };
  },
  // a Balinese split gate (candi bentar)
  splitgate(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    for (const d of [-1, 1]) {
      const pts = [], i0 = x + d * 5 * s, o = x + d * 30 * s;
      pts.push([i0, y], [o, y]);
      for (let k = 0; k < 5; k++) { const w = (25 - k * 4.5) * s, yy = y - (12 + k * 11) * s; pts.push([x + d * (5 * s + w), yy + 11 * s - 2 * s], [x + d * (5 * s + w), yy], [x + d * (5 * s + w - 2 * s), yy]); }
      pts.push([i0, y - 70 * s]);
      both(fill, edge, P => poly(P, pts));
    }
    return { fill, edge };
  },
  // a small chapel with a bell gable (Tekapo, Budir)
  church(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => poly(P, [[x - 15 * s, y], [x - 15 * s, y - 14 * s], [x - 2 * s, y - 28 * s], [x + 11 * s, y - 14 * s], [x + 11 * s, y]]));
    both(fill, edge, P => poly(P, [[x + 11 * s, y], [x + 11 * s, y - 18 * s], [x + 16 * s, y - 26 * s], [x + 21 * s, y - 18 * s], [x + 21 * s, y]]));
    edge.moveTo(x + 16 * s, y - 26 * s); edge.lineTo(x + 16 * s, y - 33 * s); edge.moveTo(x + 13.5 * s, y - 30.5 * s); edge.lineTo(x + 18.5 * s, y - 30.5 * s);
    return { fill, edge, lights: [[x - 6 * s, y - 8 * s, 2 * s], [x + 2 * s, y - 8 * s, 2 * s]] };
  },
  // a sea turtle gliding (Maldives)
  turtle(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => P.ellipse(x, y, 20 * s, 13 * s, -0.12, 0, Math.PI * 2));
    both(fill, edge, P => P.ellipse(x + 23 * s, y - 4 * s, 6 * s, 4.5 * s, -0.2, 0, Math.PI * 2));
    for (const [dx, dy, a] of [[10, -11, -0.9], [10, 11, 0.9], [-14, -9, -2.4], [-14, 9, 2.4]]) both(fill, edge, P => P.ellipse(x + dx * s, y + dy * s, 11 * s, 4 * s, a, 0, Math.PI * 2));
    const acc = new Path2D(); for (const [cx, cy] of [[0, 0], [-8, -4], [8, -4], [-8, 5], [8, 5]]) { acc.moveTo(x + cx * s + 4 * s, y + cy * s); acc.arc(x + cx * s, y + cy * s, 4 * s, 0, Math.PI * 2); }
    return { fill, edge, acc: [[acc, '#9fffd8']] };
  },
  // a junk boat with battened fan sails (Ha Long, Hong Kong)
  junk(x, y, s, e) {
    const c = e.c;
    const fill = new Path2D(), edge = new Path2D(), sail = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 30 * s, y - 10 * s); P.lineTo(x + 30 * s, y - 12 * s); P.quadraticCurveTo(x + 22 * s, y + 2 * s, x + 12 * s, y + 2 * s); P.lineTo(x - 18 * s, y + 2 * s); P.quadraticCurveTo(x - 26 * s, y - 2 * s, x - 30 * s, y - 10 * s); P.closePath(); });
    for (const [mx, h, w] of [[-14, 34, 16], [4, 46, 20], [20, 30, 13]]) {
      const bx = x + mx * s, top = y - 10 * s - h * s;
      const pts = [[bx, y - 10 * s], [bx - w * 0.15 * s, top], [bx + w * s, top + 6 * s], [bx + w * 1.05 * s, y - 14 * s]];
      both(fill, sail, P => poly(P, pts));
      for (let k = 1; k < 5; k++) { const t = k / 5; sail.moveTo(bx - w * 0.15 * s * (1 - t), top + (y - 10 * s - top) * t); sail.lineTo(bx + w * 1.05 * s, top + 6 * s + (y - 20 * s - top) * t); }
    }
    return { fill, edge, acc: [[sail, c || '#ff6a4d']] };
  },
  // an outrigger sailboat (Boracay paraw)
  paraw(x, y, s, e) {
    const c = e.c;
    const fill = new Path2D(), edge = new Path2D(), sail = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 28 * s, y - 4 * s); P.lineTo(x + 28 * s, y - 4 * s); P.quadraticCurveTo(x + 20 * s, y + 2 * s, x, y + 2 * s); P.quadraticCurveTo(x - 20 * s, y + 2 * s, x - 28 * s, y - 4 * s); P.closePath(); });
    edge.moveTo(x - 12 * s, y - 3 * s); edge.lineTo(x - 18 * s, y + 6 * s); edge.lineTo(x + 18 * s, y + 6 * s); edge.lineTo(x + 12 * s, y - 3 * s);
    both(fill, sail, P => poly(P, [[x - 2 * s, y - 6 * s], [x + 2 * s, y - 52 * s], [x + 24 * s, y - 10 * s]]));
    return { fill, edge, acc: [[sail, c || '#ff8a3d']] };
  },
  // a 4x4 on the salt flat (Uyuni)
  jeep(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => poly(P, [[x - 16 * s, y - 4 * s], [x - 16 * s, y - 11 * s], [x - 9 * s, y - 11 * s], [x - 6 * s, y - 18 * s], [x + 8 * s, y - 18 * s], [x + 10 * s, y - 11 * s], [x + 16 * s, y - 10 * s], [x + 16 * s, y - 4 * s]]));
    for (const dx of [-9, 9]) both(fill, edge, P => { P.moveTo(x + dx * s + 4 * s, y - 4 * s); P.arc(x + dx * s, y - 4 * s, 4 * s, 0, Math.PI * 2); });
    return { fill, edge, lights: [[x + 16 * s, y - 8 * s, 1.6 * s]] };
  },
  // red fishing cabins on stilts (Norway)
  cabins(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), red = new Path2D(), lights = [];
    [[-26, 1], [0, 1.15], [24, 0.9]].forEach(([dx, k]) => {
      const cx = x + dx * s, w = 10 * s * k, h = 11 * s * k;
      both(fill, red, P => poly(P, [[cx - w, y - 5 * s], [cx - w, y - 5 * s - h], [cx, y - 5 * s - h - 8 * s * k], [cx + w, y - 5 * s - h], [cx + w, y - 5 * s]]));
      for (const sx of [-0.7, 0, 0.7]) { edge.moveTo(cx + sx * w, y - 5 * s); edge.lineTo(cx + sx * w, y + 4 * s); }
      lights.push([cx, y - 5 * s - h * 0.5, 1.8 * s]);
    });
    return { fill, edge, acc: [[red, '#ff4d5e']], lights };
  },
  // a camel caravan, riders on the first two (Sahara, Wadi Rum, Giza)
  camels(x, y, s, e) {
    const n = e.n || 3;
    const fill = new Path2D(), edge = new Path2D();
    for (let i = 0; i < n; i++) {
      const cx = x + (i - (n - 1) / 2) * 32 * s;
      const body = [[cx - 12 * s, y - 14 * s], [cx - 7 * s, y - 22 * s], [cx - 2 * s, y - 17 * s], [cx + 4 * s, y - 23 * s], [cx + 9 * s, y - 15 * s], [cx + 13 * s, y - 20 * s], [cx + 15 * s, y - 27 * s], [cx + 19 * s, y - 27 * s], [cx + 20 * s, y - 24 * s], [cx + 16 * s, y - 22 * s], [cx + 13 * s, y - 13 * s], [cx + 10 * s, y - 11 * s], [cx - 10 * s, y - 11 * s]];
      both(fill, edge, P => poly(P, body));
      for (const lx of [-9, -5, 6, 10]) { edge.moveTo(cx + lx * s, y - 11 * s); edge.lineTo(cx + lx * s + (lx % 2 ? 1 : -1) * s, y); fill.rect(cx + lx * s - 0.8 * s, y - 11 * s, 1.6 * s, 11 * s); }
      if (i < 2) both(fill, edge, P => { P.moveTo(cx + 2.5 * s, y - 27 * s); P.arc(cx, y - 27 * s, 2.5 * s, 0, Math.PI * 2); poly(P, [[cx - 3 * s, y - 20 * s], [cx - 2 * s, y - 25 * s], [cx + 2 * s, y - 25 * s], [cx + 3 * s, y - 20 * s]]); });
    }
    return { fill, edge };
  },
  // the Desert View Watchtower on the canyon rim
  watchtower(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    const pts = [[x - 9 * s, y], [x - 8 * s, y - 40 * s]]; for (let k = 0; k < 5; k++) pts.push([x - 8 * s + k * 4 * s, y - (k % 2 ? 40 : 44) * s], [x - 4 * s + k * 4 * s, y - (k % 2 ? 40 : 44) * s]);
    pts.push([x + 8 * s, y - 40 * s], [x + 9 * s, y]);
    both(fill, edge, P => poly(P, pts));
    for (let k = 1; k < 5; k++) { edge.moveTo(x - 8.5 * s, y - k * 8 * s); edge.lineTo(x + 8.5 * s, y - k * 8 * s); }
    return { fill, edge, lights: [[x, y - 30 * s, 1.6 * s]] };
  },
  // an observatory dome (Haleakala, Atacama)
  observatory(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 14 * s, y); P.lineTo(x - 14 * s, y - 12 * s); P.arc(x, y - 12 * s, 14 * s, Math.PI, 0); P.lineTo(x + 14 * s, y); P.closePath(); });
    edge.moveTo(x - 2 * s, y - 25 * s); edge.lineTo(x - 2 * s, y - 12 * s); edge.moveTo(x + 2 * s, y - 25.5 * s); edge.lineTo(x + 2 * s, y - 12 * s);
    return { fill, edge, lights: [[x, y - 4 * s, 1.5 * s]] };
  },
  // a radio dish on its mount (Atacama ALMA)
  dish(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => poly(P, [[x - 4 * s, y], [x - 2 * s, y - 16 * s], [x + 2 * s, y - 16 * s], [x + 4 * s, y]]));
    both(fill, edge, P => { P.ellipse(x - 2 * s, y - 24 * s, 15 * s, 5 * s, -0.5, 0, Math.PI * 2); });
    edge.moveTo(x - 2 * s, y - 24 * s); edge.lineTo(x - 9 * s, y - 36 * s);
    return { fill, edge };
  },
  // white cube houses with blue domes and a windmill on a cliff (Santorini)
  santorini(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), blue = new Path2D(), lights = [];
    both(fill, edge, P => poly(P, [[x - 80 * s, y + 60 * s], [x - 80 * s, y - 6 * s], [x + 30 * s, y - 2 * s], [x + 52 * s, y + 20 * s], [x + 62 * s, y + 60 * s]]));
    const houses = [[-70, 0, 14, 12], [-54, -4, 12, 14], [-40, 2, 16, 10], [-22, -2, 13, 12], [-6, 3, 15, 11], [10, 6, 12, 10], [24, 12, 14, 10], [-62, 14, 13, 10], [-44, 16, 15, 11], [-26, 18, 12, 10], [-8, 20, 14, 10], [8, 22, 12, 9]];
    for (const [dx, dy, w, h] of houses) { const hx = x + dx * s, hy = y + dy * s; both(fill, edge, P => P.rect(hx, hy - h * s, w * s, h * s)); lights.push([hx + w * s * 0.5, hy - h * s * 0.45, 1.4 * s]); }
    for (const [dx, dy, r] of [[-47, -18, 6], [-15, -14, 5]]) both(fill, blue, P => { P.moveTo(x + dx * s - r * s, y + dy * s); P.arc(x + dx * s, y + dy * s, r * s, Math.PI, 0); P.closePath(); });
    const wx = x + 40 * s, wy = y - 2 * s;
    both(fill, edge, P => poly(P, [[wx - 5 * s, wy], [wx - 4 * s, wy - 18 * s], [wx, wy - 22 * s], [wx + 4 * s, wy - 18 * s], [wx + 5 * s, wy]]));
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; edge.moveTo(wx, wy - 18 * s); edge.lineTo(wx + Math.cos(a) * 16 * s, wy - 18 * s + Math.sin(a) * 16 * s); }
    return { fill, edge, acc: [[blue, '#3d8bff']], lights };
  },
  // a few penguins (Antarctica)
  penguins(x, y, s, e) {
    const n = e.n || 5;
    const fill = new Path2D(), edge = new Path2D(), belly = new Path2D();
    for (let i = 0; i < n; i++) {
      const px = x + (i - (n - 1) / 2) * 9 * s + (i % 2) * 2 * s, k = 0.8 + ((i * 7) % 4) * 0.08;
      both(fill, edge, P => { P.ellipse(px, y - 7 * s * k, 3.6 * s * k, 7 * s * k, 0, 0, Math.PI * 2); P.moveTo(px + 2.6 * s * k, y - 15 * s * k); P.arc(px, y - 15 * s * k, 2.6 * s * k, 0, Math.PI * 2); });
      belly.moveTo(px + 1.4 * s * k, y - 9 * s * k); belly.lineTo(px + 1.4 * s * k, y - 3 * s * k);
    }
    return { fill, edge, acc: [[belly, '#ffffff']] };
  },
  // a guanaco / llama (Patagonia, Machu Picchu)
  llama(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => poly(P, [[x - 12 * s, y - 14 * s], [x + 6 * s, y - 15 * s], [x + 9 * s, y - 30 * s], [x + 9 * s, y - 34 * s], [x + 14 * s, y - 32 * s], [x + 12 * s, y - 30 * s], [x + 11 * s, y - 14 * s], [x + 8 * s, y - 10 * s], [x - 11 * s, y - 10 * s]]));
    for (const lx of [-9, -5, 4, 8]) { edge.moveTo(x + lx * s, y - 10 * s); edge.lineTo(x + lx * s, y); fill.rect(x + lx * s - 0.8 * s, y - 10 * s, 1.6 * s, 10 * s); }
    return { fill, edge };
  },
  // a pavilion with upturned eaves on a pillar top, and a stone bridge (Zhangjiajie)
  pavilion(x, y, s, e) {
    const fill = new Path2D(), edge = new Path2D(), acc = new Path2D();
    if (e.pillar) both(fill, edge, P => poly(P, [[x - 13 * s, y], [x - 17 * s, y + 40 * s], [x - 14 * s, y + 90 * s], [x - 19 * s, H + 10], [x + 19 * s, H + 10], [x + 15 * s, y + 80 * s], [x + 18 * s, y + 36 * s], [x + 13 * s, y]])); // its own stone pillar
    both(fill, edge, P => poly(P, [[x - 9 * s, y], [x - 9 * s, y - 12 * s], [x + 9 * s, y - 12 * s], [x + 9 * s, y]]));
    both(fill, edge, P => { P.moveTo(x - 20 * s, y - 10 * s); P.quadraticCurveTo(x - 10 * s, y - 14 * s, x, y - 24 * s); P.quadraticCurveTo(x + 10 * s, y - 14 * s, x + 20 * s, y - 10 * s); P.closePath(); });
    acc.moveTo(x, y - 24 * s); acc.lineTo(x, y - 30 * s);
    return { fill, edge, acc: [[acc, '#ffd36b']], lights: [[x, y - 6 * s, 1.8 * s]] };
  },
  // a bamboo raft with a fisherman, a cormorant and a lantern (Guilin)
  raft(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => poly(P, [[x - 26 * s, y - 2 * s], [x + 26 * s, y - 4 * s], [x + 22 * s, y + 2 * s], [x - 22 * s, y + 2 * s]]));
    both(fill, edge, P => { poly(P, [[x - 4 * s, y - 2 * s], [x - 3 * s, y - 16 * s], [x + 3 * s, y - 16 * s], [x + 4 * s, y - 2 * s]]); poly(P, [[x - 9 * s, y - 16 * s], [x, y - 22 * s], [x + 9 * s, y - 16 * s]]); });
    edge.moveTo(x + 3 * s, y - 12 * s); edge.lineTo(x + 24 * s, y - 30 * s);
    both(fill, edge, P => { P.ellipse(x - 16 * s, y - 7 * s, 4 * s, 3 * s, 0, 0, Math.PI * 2); poly(P, [[x - 13 * s, y - 9 * s], [x - 11 * s, y - 15 * s], [x - 9 * s, y - 15 * s]], false); });
    return { fill, edge, lights: [[x + 24 * s, y - 27 * s, 2.6 * s]] };
  },
  // a canoe (Moraine Lake)
  canoe(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 20 * s, y - 4 * s); P.quadraticCurveTo(x, y + 4 * s, x + 20 * s, y - 4 * s); P.quadraticCurveTo(x, y, x - 20 * s, y - 4 * s); P.closePath(); });
    edge.moveTo(x - 4 * s, y - 3 * s); edge.lineTo(x - 4 * s, y - 12 * s); edge.moveTo(x + 6 * s, y - 2 * s); edge.lineTo(x + 12 * s, y - 14 * s);
    return { fill, edge, col: '#ff6a4d' };
  },
  // a rock arch (Wadi Rum)
  arch(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 50 * s, y); P.lineTo(x - 46 * s, y - 52 * s); P.quadraticCurveTo(x - 30 * s, y - 70 * s, x, y - 68 * s); P.quadraticCurveTo(x + 34 * s, y - 70 * s, x + 48 * s, y - 50 * s); P.lineTo(x + 52 * s, y); P.lineTo(x + 26 * s, y); P.lineTo(x + 24 * s, y - 28 * s); P.quadraticCurveTo(x, y - 52 * s, x - 22 * s, y - 28 * s); P.lineTo(x - 24 * s, y); P.closePath(); });
    for (let k = 1; k < 4; k++) { edge.moveTo(x - 46 * s, y - 52 * s + k * 10 * s); edge.lineTo(x - 32 * s, y - 52 * s + k * 10 * s); }
    return { fill, edge };
  },
  // a Bedouin tent with a fire (Wadi Rum)
  tent(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    both(fill, edge, P => poly(P, [[x - 24 * s, y], [x - 20 * s, y - 12 * s], [x - 8 * s, y - 16 * s], [x, y - 13 * s], [x + 8 * s, y - 16 * s], [x + 20 * s, y - 12 * s], [x + 24 * s, y]]));
    for (const dx of [-20, -8, 8, 20]) { edge.moveTo(x + dx * s, y - (dx % 16 ? 16 : 12) * s); edge.lineTo(x + dx * s, y); }
    return { fill, edge, lights: [[x + 34 * s, y - 3 * s, 4 * s], [x, y - 7 * s, 2 * s]] };
  },
  // the great monolith (Uluru)
  monolith(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), lines = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 110 * s, y); P.quadraticCurveTo(x - 104 * s, y - 52 * s, x - 70 * s, y - 62 * s); P.quadraticCurveTo(x, y - 70 * s, x + 74 * s, y - 60 * s); P.quadraticCurveTo(x + 108 * s, y - 46 * s, x + 112 * s, y); P.closePath(); });
    for (let k = -8; k <= 8; k++) { const lx = x + k * 12 * s; lines.moveTo(lx, y - (60 - Math.abs(k) * 3) * s); lines.quadraticCurveTo(lx + 3 * s, y - 30 * s, lx, y - 4 * s); }
    return { fill, edge, acc: [[lines, '#ff8a5c']] };
  },
  // dead camelthorn trees (Deadvlei)
  deadtree(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    const br = (x0, y0, a, len, w, d) => { const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; poly(fill, [[x0 - w, y0], [x1 - w * 0.6, y1], [x1 + w * 0.6, y1], [x0 + w, y0]]); edge.moveTo(x0, y0); edge.lineTo(x1, y1); if (d > 0) { br(x1, y1, a - 0.5, len * 0.66, w * 0.6, d - 1); br(x1, y1, a + 0.45, len * 0.6, w * 0.6, d - 1); } };
    br(x, y, -Math.PI / 2 - 0.08, 22 * s, 2.6 * s, 3);
    return { fill, edge };
  },
  // Angkor Wat: five lotus-bud towers on terraces
  angkor(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), lights = [];
    both(fill, edge, P => poly(P, [[x - 90 * s, y], [x - 90 * s, y - 10 * s], [x - 70 * s, y - 10 * s], [x - 70 * s, y - 22 * s], [x + 70 * s, y - 22 * s], [x + 70 * s, y - 10 * s], [x + 90 * s, y - 10 * s], [x + 90 * s, y]]));
    const tower = (tx, h, w) => { both(fill, edge, P => { P.moveTo(tx - w, y - 22 * s); P.lineTo(tx - w * 0.9, y - 22 * s - h * 0.4); P.quadraticCurveTo(tx - w, y - 22 * s - h * 0.75, tx, y - 22 * s - h); P.quadraticCurveTo(tx + w, y - 22 * s - h * 0.75, tx + w * 0.9, y - 22 * s - h * 0.4); P.lineTo(tx + w, y - 22 * s); P.closePath(); });
      for (let k = 1; k < 5; k++) { const yy = y - 22 * s - h * (0.2 + k * 0.14); edge.moveTo(tx - w * (0.95 - k * 0.12), yy); edge.lineTo(tx + w * (0.95 - k * 0.12), yy); } };
    tower(x - 58 * s, 46 * s, 10 * s); tower(x + 58 * s, 46 * s, 10 * s); tower(x - 30 * s, 60 * s, 12 * s); tower(x + 30 * s, 60 * s, 12 * s); tower(x, 84 * s, 15 * s);
    for (let k = -6; k <= 6; k++) lights.push([x + k * 11 * s, y - 15 * s, 1.2 * s]);
    return { fill, edge, lights };
  },
  // a cone volcano with a plume (Arenal)
  volcano(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), smoke = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 150 * s, y); P.quadraticCurveTo(x - 60 * s, y - 40 * s, x - 14 * s, y - 150 * s); P.lineTo(x + 12 * s, y - 152 * s); P.quadraticCurveTo(x + 60 * s, y - 40 * s, x + 150 * s, y); P.closePath(); });
    smoke.moveTo(x, y - 154 * s); smoke.bezierCurveTo(x - 20 * s, y - 190 * s, x + 30 * s, y - 210 * s, x + 10 * s, y - 250 * s);
    smoke.moveTo(x + 6 * s, y - 154 * s); smoke.bezierCurveTo(x + 30 * s, y - 180 * s, x + 50 * s, y - 200 * s, x + 70 * s, y - 230 * s);
    const lava = new Path2D(); lava.moveTo(x - 4 * s, y - 150 * s); lava.quadraticCurveTo(x - 14 * s, y - 110 * s, x - 30 * s, y - 80 * s);
    return { fill, edge, acc: [[smoke, '#cfd6e6'], [lava, '#ff5a2b']] };
  },
  // a Kerala houseboat with a thatched roof
  houseboat(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), roof = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 40 * s, y - 10 * s); P.quadraticCurveTo(x - 30 * s, y + 2 * s, x, y + 2 * s); P.quadraticCurveTo(x + 30 * s, y + 2 * s, x + 42 * s, y - 12 * s); P.lineTo(x + 30 * s, y - 6 * s); P.lineTo(x - 28 * s, y - 6 * s); P.closePath(); });
    both(fill, roof, P => { P.moveTo(x - 26 * s, y - 6 * s); P.quadraticCurveTo(x - 26 * s, y - 22 * s, x - 6 * s, y - 24 * s); P.lineTo(x + 18 * s, y - 24 * s); P.quadraticCurveTo(x + 28 * s, y - 22 * s, x + 28 * s, y - 6 * s); P.closePath(); });
    for (let k = -2; k <= 2; k++) { roof.moveTo(x + k * 9 * s, y - 24 * s); roof.lineTo(x + k * 9 * s, y - 6 * s); }
    return { fill, edge, acc: [[roof, '#ffcf6b']], lights: [[x - 13 * s, y - 13 * s, 1.8 * s], [x + 13 * s, y - 13 * s, 1.8 * s]] };
  },
  // a city skyline with lit windows; n buildings between x0 and x1 (fractions of the width)
  skyline(x, y, s, e) {
    const c = e.c, n = e.n || 14, seed = e.seed || 1, hmax = e.hmax || 120;
    const fill = new Path2D(), edge = new Path2D(), lights = [], r = seeded(seed * 37 + 11);
    const x0 = x - 210 * s, step = 420 * s / n;
    for (let i = 0; i < n; i++) {
      const bx = x0 + i * step + r() * step * 0.2, w = step * (0.6 + r() * 0.35), h = hmax * s * (0.35 + r() * 0.65);
      const roof = r();
      both(fill, edge, P => { if (roof < 0.25) poly(P, [[bx, y], [bx, y - h], [bx + w * 0.5, y - h - w * 0.4], [bx + w, y - h], [bx + w, y]]); else if (roof < 0.45) { poly(P, [[bx, y], [bx, y - h], [bx + w, y - h], [bx + w, y]]); P.moveTo(bx + w * 0.5, y - h); P.lineTo(bx + w * 0.5, y - h - 14 * s); } else poly(P, [[bx, y], [bx, y - h], [bx + w * 0.2, y - h - 6 * s], [bx + w * 0.8, y - h - 6 * s], [bx + w, y - h], [bx + w, y]]); });
      for (let wy = y - 8 * s; wy > y - h + 6 * s; wy -= 9 * s) for (let wx = bx + 4 * s; wx < bx + w - 3 * s; wx += 7 * s) if (r() < 0.32) lights.push([wx, wy, 0.9 * s]);
    }
    return { fill, edge, lights, lightCol: c };
  },
  // N Seoul Tower on Namsan
  namsan(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), lights = [];
    both(fill, edge, P => { P.moveTo(x - 90 * s, y); P.quadraticCurveTo(x - 40 * s, y - 50 * s, x, y - 52 * s); P.quadraticCurveTo(x + 40 * s, y - 50 * s, x + 90 * s, y); P.closePath(); });
    both(fill, edge, P => { poly(P, [[x - 3.5 * s, y - 50 * s], [x - 2.5 * s, y - 120 * s], [x + 2.5 * s, y - 120 * s], [x + 3.5 * s, y - 50 * s]]); poly(P, [[x - 10 * s, y - 118 * s], [x - 9 * s, y - 132 * s], [x + 9 * s, y - 132 * s], [x + 10 * s, y - 118 * s]]); poly(P, [[x - 1.5 * s, y - 132 * s], [x - 0.8 * s, y - 170 * s], [x + 0.8 * s, y - 170 * s], [x + 1.5 * s, y - 132 * s]]); });
    for (let k = 0; k < 4; k++) lights.push([x - 6 * s + k * 4 * s, y - 125 * s, 1.1 * s]);
    lights.push([x, y - 170 * s, 2.4 * s]);
    return { fill, edge, lights };
  },
  // Tokyo Tower: a lattice tower with an observation deck
  tokyotower(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    const L = (t) => [x - 26 * s * (1 - t) ** 1.6 - 2 * s, y - 150 * s * t], R = (t) => [x + 26 * s * (1 - t) ** 1.6 + 2 * s, y - 150 * s * t];
    const left = [], right = []; for (let t = 0; t <= 1.001; t += 0.1) { left.push(L(t)); right.push(R(t)); }
    both(fill, edge, P => poly(P, [...left, ...right.reverse()]));
    for (const t of [0.22, 0.5]) { const [lx, ly] = L(t), [rx] = R(t); both(fill, edge, P => P.rect(lx - 4 * s, ly - 5 * s, rx - lx + 8 * s, 5 * s)); }
    for (let t = 0.05; t < 0.95; t += 0.09) { const a = L(t), b = R(t + 0.09), c = R(t), d = L(t + 0.09); edge.moveTo(a[0], a[1]); edge.lineTo(b[0], b[1]); edge.moveTo(c[0], c[1]); edge.lineTo(d[0], d[1]); }
    return { fill, edge, col: '#ff6a3d', lights: [[x, y - 150 * s, 2.4 * s], [x, y - 77 * s, 1.6 * s]] };
  },
  // Mount Fuji with its snow cap
  fuji(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), snow = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 170 * s, y); P.quadraticCurveTo(x - 70 * s, y - 50 * s, x - 22 * s, y - 108 * s); P.lineTo(x + 22 * s, y - 108 * s); P.quadraticCurveTo(x + 70 * s, y - 50 * s, x + 170 * s, y); P.closePath(); });
    snow.moveTo(x - 46 * s, y - 80 * s); [[-36, -72], [-28, -82], [-18, -70], [-8, -84], [4, -72], [14, -86], [24, -74], [34, -84], [48, -78]].forEach(([dx, dy]) => snow.lineTo(x + dx * s, y + dy * s));
    return { fill, edge, acc: [[snow, '#ffffff']] };
  },
  // a suspension bridge with gothic towers and cables (Brooklyn), or a lit beam bridge (Seoul)
  bridge(x, y, s, e) {
    const c = e.c, kind = e.kind || 'suspension';
    const fill = new Path2D(), edge = new Path2D(), cable = new Path2D(), lights = [];
    const x0 = x - 200 * s, x1 = x + 200 * s;
    both(fill, edge, P => P.rect(x0, y - 4 * s, x1 - x0, 4 * s));
    if (kind === 'suspension') {
      for (const tx of [x - 90 * s, x + 90 * s]) both(fill, edge, P => { poly(P, [[tx - 9 * s, y], [tx - 8 * s, y - 70 * s], [tx + 8 * s, y - 70 * s], [tx + 9 * s, y]]); });
      for (const tx of [x - 90 * s, x + 90 * s]) for (const d of [-3.5, 3.5]) { edge.moveTo(tx + d * s - 2 * s, y - 4 * s); edge.lineTo(tx + d * s - 2 * s, y - 40 * s); edge.quadraticCurveTo(tx + d * s, y - 50 * s, tx + d * s + 2 * s, y - 40 * s); edge.lineTo(tx + d * s + 2 * s, y - 4 * s); }
      cable.moveTo(x0, y - 20 * s); cable.quadraticCurveTo(x - 140 * s, y - 20 * s, x - 90 * s, y - 68 * s); cable.quadraticCurveTo(x, y + 20 * s, x + 90 * s, y - 68 * s); cable.quadraticCurveTo(x + 140 * s, y - 20 * s, x1, y - 20 * s);
      for (let k = -8; k <= 8; k++) { const cx = x + k * 10 * s, cy = y - 68 * s + (1 - (k / 9) ** 2) * 60 * s; cable.moveTo(cx, y - 4 * s); cable.lineTo(cx, Math.min(y - 6 * s, cy)); }
    } else for (let k = 0; k <= 16; k++) { const bx = x0 + k * 25 * s; edge.moveTo(bx, y); edge.lineTo(bx, y + 14 * s); lights.push([bx + 12 * s, y - 6 * s, 1.4 * s]); }
    return { fill, edge, acc: [[cable, c || '#9fd8ff']], lights };
  },
  // the Empire State Building
  empire(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), lights = [];
    both(fill, edge, P => poly(P, [[x - 22 * s, y], [x - 22 * s, y - 90 * s], [x - 16 * s, y - 90 * s], [x - 16 * s, y - 118 * s], [x - 10 * s, y - 118 * s], [x - 10 * s, y - 140 * s], [x - 5 * s, y - 146 * s], [x - 2 * s, y - 166 * s], [x - 0.6 * s, y - 196 * s], [x + 0.6 * s, y - 196 * s], [x + 2 * s, y - 166 * s], [x + 5 * s, y - 146 * s], [x + 10 * s, y - 140 * s], [x + 10 * s, y - 118 * s], [x + 16 * s, y - 118 * s], [x + 16 * s, y - 90 * s], [x + 22 * s, y - 90 * s], [x + 22 * s, y]]));
    for (let wy = y - 10 * s; wy > y - 136 * s; wy -= 9 * s) for (let wx = -14; wx <= 14; wx += 7) if ((Math.abs(wx) < 9 || wy > y - 112 * s) && ((wx + wy) * 7 % 5 < 2)) lights.push([x + wx * s, wy, 0.9 * s]);
    return { fill, edge, lights, col: '#ffd36b' };
  },
  // Burj Khalifa: a stepped needle
  burj(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), lights = [];
    const pts = [[x - 20 * s, y]], ptsR = [[x + 20 * s, y]];
    for (let k = 0; k < 9; k++) { const yy = y - (24 + k * 24) * s, w = 20 * s * (1 - k * 0.11); pts.push([x - w, yy + 24 * s], [x - w, yy]); ptsR.push([x + w * 0.9, yy + 24 * s - 6 * s], [x + w * 0.9, yy - 6 * s]); }
    pts.push([x - 1 * s, y - 250 * s], [x, y - 300 * s], [x + 1 * s, y - 250 * s]);
    both(fill, edge, P => poly(P, [...pts, ...ptsR.reverse()]));
    for (let k = 0; k < 26; k++) lights.push([x + ((k * 5) % 7 - 3) * 1.8 * s, y - (10 + k * 9) * s, 0.9 * s]);
    lights.push([x, y - 300 * s, 2.2 * s]);
    return { fill, edge, lights };
  },
  // a dhow with a lateen sail (Dubai)
  dhow(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), sail = new Path2D();
    both(fill, edge, P => { P.moveTo(x - 30 * s, y - 10 * s); P.lineTo(x + 34 * s, y - 14 * s); P.quadraticCurveTo(x + 22 * s, y + 2 * s, x, y + 2 * s); P.quadraticCurveTo(x - 22 * s, y + 2 * s, x - 30 * s, y - 10 * s); P.closePath(); });
    both(fill, sail, P => { P.moveTo(x - 26 * s, y - 12 * s); P.lineTo(x + 30 * s, y - 62 * s); P.quadraticCurveTo(x + 18 * s, y - 30 * s, x + 14 * s, y - 12 * s); P.closePath(); });
    return { fill, edge, acc: [[sail, '#ffe3b0']] };
  },
  // the pyramids of Giza and the Sphinx
  pyramids(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), lines = new Path2D();
    for (const [dx, w, h] of [[-80, 70, 70], [30, 95, 96], [130, 46, 44]]) {
      const px = x + dx * s; both(fill, edge, P => poly(P, [[px - w * s, y], [px, y - h * s], [px + w * s, y]]));
      for (let k = 1; k < 6; k++) { const t = k / 6; lines.moveTo(px - w * s * (1 - t), y - h * s * t); lines.lineTo(px + w * s * (1 - t), y - h * s * t); }
      edge.moveTo(px, y - h * s); edge.lineTo(px + w * s * 0.18, y);
    }
    const sx = x - 150 * s;
    both(fill, edge, P => poly(P, [[sx - 22 * s, y], [sx - 22 * s, y - 8 * s], [sx + 6 * s, y - 10 * s], [sx + 8 * s, y - 20 * s], [sx + 16 * s, y - 22 * s], [sx + 20 * s, y - 14 * s], [sx + 22 * s, y]]));
    return { fill, edge, acc: [[lines, '#ffcf6b']] };
  },
  // Petra: the Treasury carved into the canyon
  petra(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), lights = [];
    both(fill, edge, P => P.rect(x - 56 * s, y - 70 * s, 112 * s, 70 * s));
    both(fill, edge, P => poly(P, [[x - 60 * s, y - 70 * s], [x, y - 88 * s], [x + 60 * s, y - 70 * s]]));
    both(fill, edge, P => P.rect(x - 52 * s, y - 150 * s, 104 * s, 54 * s));
    both(fill, edge, P => { P.moveTo(x - 14 * s, y - 150 * s); P.lineTo(x - 14 * s, y - 158 * s); P.quadraticCurveTo(x, y - 172 * s, x + 14 * s, y - 158 * s); P.lineTo(x + 14 * s, y - 150 * s); P.closePath(); });
    for (const cx of [-46, -30, 30, 46]) { edge.moveTo(x + cx * s, y); edge.lineTo(x + cx * s, y - 68 * s); }
    for (const cx of [-44, -22, 22, 44]) { edge.moveTo(x + cx * s, y - 98 * s); edge.lineTo(x + cx * s, y - 148 * s); }
    edge.moveTo(x - 10 * s, y); edge.lineTo(x - 10 * s, y - 34 * s); edge.lineTo(x + 10 * s, y - 34 * s); edge.lineTo(x + 10 * s, y);
    lights.push([x, y - 18 * s, 4 * s]);
    return { fill, edge, lights, col: '#ffb38a' };
  },
  // Machu Picchu: stone houses on terraces
  ruins(x, y, s) {
    const fill = new Path2D(), edge = new Path2D();
    for (let k = 0; k < 4; k++) { const yy = y - k * 10 * s, w = (110 - k * 18) * s; both(fill, edge, P => P.rect(x - w, yy - 10 * s, w * 2, 10 * s)); }
    for (const [dx, dy, w] of [[-70, -10, 14], [-44, -20, 12], [-14, -30, 14], [18, -30, 12], [46, -20, 13], [70, -10, 12]]) {
      const hx = x + dx * s, hy = y + dy * s;
      both(fill, edge, P => poly(P, [[hx - w * s * 0.5, hy - 10 * s], [hx - w * s * 0.5, hy - 20 * s], [hx, hy - 27 * s], [hx + w * s * 0.5, hy - 20 * s], [hx + w * s * 0.5, hy - 10 * s]]));
    }
    return { fill, edge };
  },
  // the Taj Mahal with its minarets
  tajmahal(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), lights = [];
    both(fill, edge, P => P.rect(x - 100 * s, y - 8 * s, 200 * s, 8 * s));
    both(fill, edge, P => poly(P, [[x - 46 * s, y - 8 * s], [x - 46 * s, y - 62 * s], [x - 40 * s, y - 62 * s], [x - 40 * s, y - 70 * s], [x + 40 * s, y - 70 * s], [x + 40 * s, y - 62 * s], [x + 46 * s, y - 62 * s], [x + 46 * s, y - 8 * s]]));
    both(fill, edge, P => { P.moveTo(x - 30 * s, y - 70 * s); P.bezierCurveTo(x - 40 * s, y - 100 * s, x - 22 * s, y - 120 * s, x, y - 128 * s); P.bezierCurveTo(x + 22 * s, y - 120 * s, x + 40 * s, y - 100 * s, x + 30 * s, y - 70 * s); P.closePath(); P.moveTo(x, y - 128 * s); P.lineTo(x, y - 142 * s); });
    for (const dx of [-30, 30]) both(fill, edge, P => { P.moveTo(x + dx * s - 9 * s, y - 70 * s); P.quadraticCurveTo(x + dx * s - 10 * s, y - 86 * s, x + dx * s, y - 90 * s); P.quadraticCurveTo(x + dx * s + 10 * s, y - 86 * s, x + dx * s + 9 * s, y - 70 * s); P.closePath(); });
    for (const dx of [-88, 88, -64, 64]) { const h = Math.abs(dx) > 70 ? 96 : 0; if (!h) continue; both(fill, edge, P => { poly(P, [[x + dx * s - 4 * s, y - 8 * s], [x + dx * s - 3 * s, y - h * s], [x + dx * s + 3 * s, y - h * s], [x + dx * s + 4 * s, y - 8 * s]]); P.moveTo(x + dx * s + 5 * s, y - h * s); P.arc(x + dx * s, y - h * s, 5 * s, Math.PI, 0); }); }
    edge.moveTo(x - 12 * s, y - 8 * s); edge.lineTo(x - 12 * s, y - 40 * s); edge.quadraticCurveTo(x, y - 54 * s, x + 12 * s, y - 40 * s); edge.lineTo(x + 12 * s, y - 8 * s);
    lights.push([x, y - 24 * s, 3 * s]);
    return { fill, edge, lights, col: '#fff1d6' };
  },
  // the Great Wall along a ridge, with watchtowers
  greatwall(x, y, s) {
    const fill = new Path2D(), edge = new Path2D(), lights = [];
    const yAt = px => y - 40 * s * Math.sin((px - x) / (80 * s)) - 30 * s * Math.sin((px - x) / (37 * s) + 1);
    const top = [], bot = [];
    for (let px = x - 230 * s; px <= x + 230 * s; px += 6 * s) { top.push([px, yAt(px) - 10 * s]); bot.push([px, yAt(px)]); }
    both(fill, edge, P => poly(P, [...top, ...bot.reverse()]));
    for (let px = x - 226 * s; px <= x + 226 * s; px += 9 * s) { const ty = yAt(px) - 10 * s; edge.moveTo(px, ty); edge.lineTo(px, ty - 3.5 * s); edge.lineTo(px + 4 * s, ty - 3.5 * s); edge.lineTo(px + 4 * s, ty); }
    for (const tx of [-170, -70, 40, 150]) { const px = x + tx * s, ty = yAt(px); both(fill, edge, P => poly(P, [[px - 9 * s, ty], [px - 9 * s, ty - 26 * s], [px + 9 * s, ty - 26 * s], [px + 9 * s, ty]])); lights.push([px, ty - 16 * s, 1.6 * s]); }
    return { fill, edge, lights, col: '#ffcf6b' };
  },
};
// The paths of one landmark extra (cached per extra object: scenes redraw from the same recipe).
function markPath(e) {
  if (!e._p) e._p = MARKS[e.m](e.x * W, e.y * H, e.s || 1, e);
  return e._p;
}
