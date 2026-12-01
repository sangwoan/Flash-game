// Glossy app-icon concepts (v3.5): solid, shiny bricks and balls instead of thin neon tubes, so the
// icon reads at launcher size. Board 1024. The foreground stays inside a circle of radius 460 around
// the centre, so no launcher mask cuts it; backgrounds take `ext` to paint past the board for the
// Android adaptive background layer, whose visible part is only the middle two thirds.
//   arcade  (v3.6 icon) smash in the game's own look: neon bricks (dark glass, lit edge), white
//           glowing balls, the break afterimage and sparks, and the NEON DAWN backdrop (slit sun,
//           ridges, grid floor). No numbers.
//   smash   (v3.5 icon) a stream of balls breaks into a wall of numbered bricks
//   crack3d one big numbered brick splits as the ball punches through
//   aim     the game in one frame: launcher ball, dotted aim line, numbered wall
// Each concept: bg(ext), fg(), mono() (flat shapes for the Android 13 themed icon).
const COL = {
  cyan: ['#d4feff', '#3ee8ff', '#0a78b4'],
  blue: ['#d6e2ff', '#5f8bff', '#2335b4'],
  violet: ['#e6d2ff', '#a65eff', '#5016b4'],
  magenta: ['#ffd0ea', '#ff4fae', '#ad0f5d'],
  orange: ['#ffdcc6', '#ff8a3d', '#bf420b'],
  gold: ['#fff4c6', '#ffcf33', '#c98200'],
};
const HEX = { cyan: '#38f2ff', blue: '#4d7cff', violet: '#a35bff', magenta: '#ff3ea5', orange: '#ff7a3d', gold: '#ffd23f' };

let uid = 0, rs = 7;
const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);

const defs = () => `<defs>
  <filter id="b4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="b10" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="b24" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="24"/></filter>
  <filter id="b50" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="50"/></filter>
  ${Object.entries(COL).map(([k, [a, b, c]]) => `<linearGradient id="bk-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('')}
  <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
  <radialGradient id="ballG" cx="36%" cy="32%" r="74%"><stop offset="0" stop-color="#ffffff"/><stop offset=".2" stop-color="#e6feff"/><stop offset=".58" stop-color="#46e6ff"/><stop offset="1" stop-color="#0a5a98"/></radialGradient>
  <radialGradient id="flash"><stop offset="0" stop-color="#ffffff"/><stop offset=".18" stop-color="#fff8dc" stop-opacity=".95"/><stop offset=".45" stop-color="#ffd04a" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a3d" stop-opacity="0"/></radialGradient>
  <radialGradient id="bgA" gradientUnits="userSpaceOnUse" cx="512" cy="348" r="819"><stop offset="0" stop-color="#4a1e9c"/><stop offset=".48" stop-color="#1b0d4a"/><stop offset="1" stop-color="#060411"/></radialGradient>
  <radialGradient id="vig" gradientUnits="userSpaceOnUse" cx="512" cy="512" r="727"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
  <linearGradient id="gridFade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1024"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".35" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>
  <mask id="gridMask" maskUnits="userSpaceOnUse" x="-400" y="-400" width="1824" height="1824"><rect x="-400" y="-400" width="1824" height="1824" fill="url(#gridFade)"/></mask>
  <linearGradient id="nHi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="dawnSky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="700"><stop offset="0" stop-color="#04050a"/><stop offset=".55" stop-color="#0d0a24"/><stop offset=".85" stop-color="#2a0f3f"/><stop offset="1" stop-color="#4a1050"/></linearGradient>
  <linearGradient id="sunG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset=".45" stop-color="#ff9893"/><stop offset="1" stop-color="#ff2bd6"/></linearGradient>
  <radialGradient id="sunHalo"><stop offset="0" stop-color="#ff2bd6" stop-opacity=".55"/><stop offset=".5" stop-color="#ff2bd6" stop-opacity=".18"/><stop offset="1" stop-color="#ff2bd6" stop-opacity="0"/></radialGradient>
  <radialGradient id="ballGlow"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".3" stop-color="#9ff6ff" stop-opacity=".6"/><stop offset="1" stop-color="#00e5ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="hitGlow"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#ffd0f4" stop-opacity=".8"/><stop offset="1" stop-color="#ff2bd6" stop-opacity="0"/></radialGradient>
  <linearGradient id="ridgeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140d2c"/><stop offset="1" stop-color="#05060c"/></linearGradient>
</defs>`;

// The whole board plus ext on every side, drawn at size px.
const svg = (body, ext = 0, size = 1024) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-ext} ${-ext} ${1024 + 2 * ext} ${1024 + 2 * ext}" width="${size}" height="${size}">${defs()}${body}</svg>`;

// A glossy brick: outer glow, gradient body, darker lower half, glassy top band, light rim, number.
function brick(x, y, w, h, col, num, o = {}) {
  const r = o.r ?? Math.round(h * 0.26), id = 'c' + (++uid), fsz = o.fs ?? Math.round(h * 0.58);
  return `<g>
  <clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${HEX[col]}" opacity="${o.glow ?? 0.55}" filter="url(#b24)"/>
  <g clip-path="url(#${id})">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#bk-${col})"/>
    <rect x="${x}" y="${y + h * 0.5}" width="${w}" height="${h * 0.5}" fill="url(#shade)"/>
    <rect x="${x + h * 0.1}" y="${y + h * 0.07}" width="${w - h * 0.2}" height="${h * 0.4}" rx="${r * 0.7}" fill="url(#gloss)" opacity=".6"/>
  </g>
  <rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="${r - 2}" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width="4"/>
  ${num != null ? `<text x="${x + w / 2}" y="${y + h / 2 + fsz * 0.36}" font-family="Inter" font-weight="900" font-size="${fsz}" text-anchor="middle" fill="#ffffff" stroke="#200a3a" stroke-opacity=".45" stroke-width="${fsz * 0.08}" paint-order="stroke" letter-spacing="-2">${num}</text>` : ''}
</g>`;
}

const ball = (x, y, r, glow = 0.6) => `<g>
  <circle cx="${x}" cy="${y}" r="${r * 2}" fill="#38f2ff" opacity="${glow}" filter="url(#b24)"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="url(#ballG)"/>
  <circle cx="${x}" cy="${y}" r="${r - 2}" fill="none" stroke="#ffffff" stroke-opacity=".6" stroke-width="3"/>
  <ellipse cx="${x - r * 0.3}" cy="${y - r * 0.36}" rx="${r * 0.3}" ry="${r * 0.19}" transform="rotate(-32 ${x - r * 0.3} ${y - r * 0.36})" fill="#ffffff" opacity=".95"/>
</g>`;

// A fading streak behind a ball that moves along (ux, uy).
function trail(x, y, r, ux, uy, len, col = '#38f2ff', op = 0.75) {
  const id = 't' + (++uid), px = -uy, py = ux, tx = x - ux * len, ty = y - uy * len;
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y}" x2="${tx}" y2="${ty}"><stop offset="0" stop-color="${col}" stop-opacity="${op}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>
  <path d="M${x + px * r * 0.92} ${y + py * r * 0.92} L${tx} ${ty} L${x - px * r * 0.92} ${y - py * r * 0.92} Z" fill="url(#${id})"/>`;
}

// Impact flash with thin rays; rays pointing up are scaled by `up` (to keep them off bricks above).
function burst(x, y, R, n = 12, seed = 3, up = 1) {
  rs = seed;
  let s = `<circle cx="${x}" cy="${y}" r="${R}" fill="url(#flash)"/>`;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.35, len = R * (0.85 + rnd() * 0.75) * (Math.sin(a) < -0.2 ? up : 1), w = R * (0.035 + rnd() * 0.025);
    const tip = [x + Math.cos(a) * len, y + Math.sin(a) * len], b1 = [x + Math.cos(a + 1.5708) * w, y + Math.sin(a + 1.5708) * w], b2 = [x - Math.cos(a + 1.5708) * w, y - Math.sin(a + 1.5708) * w];
    s += `<path d="M${b1[0].toFixed(1)} ${b1[1].toFixed(1)} L${tip[0].toFixed(1)} ${tip[1].toFixed(1)} L${b2[0].toFixed(1)} ${b2[1].toFixed(1)} Z" fill="#fffbe6" opacity=".85"/>`;
  }
  return s;
}

const star4 = (x, y, s) => `M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z`;
const twinkle = (x, y, s, col = '#ffffff') => `<path d="${star4(x, y, s)}" fill="${col}" filter="url(#b4)"/><path d="${star4(x, y, s)}" fill="#ffffff"/>`;

// A shard of a broken brick: small glossy polygon.
function shard(x, y, s, rot, col) {
  const pts = [[-1, -0.6], [0.9, -0.9], [0.6, 0.8], [-0.7, 0.5]].map(([a, b]) => `${(x + a * s).toFixed(1)},${(y + b * s).toFixed(1)}`).join(' ');
  return `<g transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"><polygon points="${pts}" fill="${HEX[col]}" opacity=".6" filter="url(#b10)"/><polygon points="${pts}" fill="url(#bk-${col})" stroke="#ffffff" stroke-opacity=".7" stroke-width="2.5" stroke-linejoin="round"/></g>`;
}

// Synthwave floor: lines converge on the horizon h0 and grow brighter towards the viewer.
function grid(h0, col, op, ext) {
  const bottom = 1024 + ext, k1 = (bottom - h0) / (1024 - h0);
  let d = '';
  for (let k = -9; k <= 9; k++) d += `M${512 + k * 34} ${h0} L${(512 + k * 34 + (k * 156) * k1).toFixed(1)} ${bottom} `;
  for (let t = 1; ; t++) { const y = h0 + (1024 - h0) * Math.pow(t / 7, 1.9); if (y > bottom) break; d += `M${-ext} ${y.toFixed(1)} H${1024 + ext} `; }
  return `<g mask="url(#gridMask)" opacity="${op}"><path d="${d}" stroke="${col}" stroke-width="3" fill="none"/></g>
  <rect x="${-ext}" y="${h0 - 3}" width="${1024 + 2 * ext}" height="6" fill="${col}" opacity=".7" filter="url(#b10)"/>`;
}
const plate = (ext, fill) => `<rect x="${-ext}" y="${-ext}" width="${1024 + 2 * ext}" height="${1024 + 2 * ext}" fill="${fill}"/>`;

// Shared layout of the smash wall and stream (fg and mono must agree).
function smashLayout() {
  const w = 236, h = 126, g = 18, x0 = 512 - (3 * w + 2 * g) / 2, y1 = 236, y2 = y1 + h + g, X = i => x0 + i * (w + g);
  const lead = [506, y2 + h + 44], u = [0.5, -0.866], gap = 122;
  const balls = [3, 2, 1, 0].map(i => [lead[0] - u[0] * gap * i, lead[1] - u[1] * gap * i, 50 - i * 4]);
  return { w, h, X, y1, y2, slot: [512, y2 + h / 2], u, balls,
    bricks: [[X(0), y1, 'violet', 24], [X(1), y1, 'orange', 37], [X(2), y1, 'gold', 52], [X(0), y2, 'cyan', 8], [X(2), y2, 'blue', 15]] };
}

// ---------- the game's own look (v3.6) ----------
const RAMP = { cyan: '#00e5ff', blue: '#3d7bff', violet: '#9b4dff', magenta: '#ff2bd6', orange: '#ff6a3d', gold: '#ffd000' }; // NEON_RAMP
// A neon brick as the game draws it (brickBody 'neonx'): dark glass core tinted by its colour, a soft
// highlight on top, a wide faint bloom and a crisp lit edge; thicker here so it holds at icon size.
function neonBrick(x, y, w, h, col, o = {}) {
  const r = o.r ?? 22, c = RAMP[col] || col, id = 'n' + (++uid);
  return `<g opacity="${o.op ?? 1}">
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" opacity=".22" filter="url(#b24)"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="${c}" stroke-width="30" opacity=".35" filter="url(#b10)"/>
  <clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
  <g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#070912" opacity=".9"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity=".16"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#nHi)"/></g>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="${c}" stroke-width="11"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="#ffffff" stroke-width="3.5" opacity=".6"/>
</g>`;
}
// The game's ball: a white core in a cyan glow, with a fading trail of glow behind it.
function neonBall(x, y, r, ux, uy) {
  const id = 'q' + (++uid), len = r * 4.2, tx = x - ux * len, ty = y - uy * len, px = -uy, py = ux;
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y}" x2="${tx}" y2="${ty}"><stop offset="0" stop-color="#9ff6ff" stop-opacity=".7"/><stop offset="1" stop-color="#00e5ff" stop-opacity="0"/></linearGradient>
  <path d="M${x + px * r} ${y + py * r} L${tx} ${ty} L${x - px * r} ${y - py * r} Z" fill="url(#${id})" filter="url(#b4)"/>
  <circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="url(#ballGlow)"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff"/>`;
}
// NEON DAWN, the first zone: dark sky, slit sun with its halo, two ridges with lit edges, grid floor.
function dawn(ext) {
  const H0 = 712, sun = [512, 648, 196];
  let slits = '';
  for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8, yy = sun[1] + sun[2] * (-0.62 + t * 1.25), th = 3 + t * sun[2] * 0.12; /* the game's slits: thin up top, wider lower down */ slits += `<rect x="${sun[0] - sun[2] - 4}" y="${(yy - th / 2).toFixed(1)}" width="${2 * sun[2] + 8}" height="${th.toFixed(1)}" fill="#000"/>`; }
  const ridge = (pts, edge, op) => { const d = 'M' + (-ext - 10) + ' ' + pts[0][1] + ' ' + pts.map(p => `L${p[0]} ${p[1]}`).join(' ') + ` L${1034 + ext} ${pts[pts.length - 1][1]}`; return `<path d="${d} L${1034 + ext} ${1100 + ext} L${-ext - 10} ${1100 + ext} Z" fill="url(#ridgeFill)"/><path d="${d}" fill="none" stroke="${edge}" stroke-width="6" opacity="${op}" stroke-linejoin="round" filter="url(#b4)"/><path d="${d}" fill="none" stroke="${edge}" stroke-width="2.5" opacity="${Math.min(1, op + 0.25)}" stroke-linejoin="round"/>`; };
  let stars = '';
  rs = 77;
  for (let i = 0; i < 26; i++) { const x = -ext + rnd() * (1024 + 2 * ext), y = -ext + rnd() * (520 + ext); stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(1.5 + rnd() * 2.5).toFixed(1)}" fill="#ffffff" opacity="${(0.25 + rnd() * 0.5).toFixed(2)}"/>`; }
  return plate(ext, '#04050a') + `<rect x="${-ext}" y="${-ext}" width="${1024 + 2 * ext}" height="${H0 + ext}" fill="url(#dawnSky)"/>` + stars
    + `<path d="M150 120 L330 194" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".45"/>`
    + `<circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2] * 2.4}" fill="url(#sunHalo)"/>`
    + `<mask id="slit" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="#fff"/>${slits}</mask>`
    + `<circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" fill="url(#sunG)" mask="url(#slit)" opacity=".92"/>`
    + ridge([[-ext - 10, 640], [90, 612], [210, 650], [330, 590], [470, 660], [600, 618], [730, 668], [860, 600], [1034 + ext, 640]], '#9b4dff', 0.55)
    + ridge([[-ext - 10, 700], [120, 672], [260, 706], [400, 684], [540, 712], [700, 678], [850, 708], [1034 + ext, 684]], '#00e5ff', 0.7)
    + grid(H0 + 6, '#ff2bd6', 0.55, ext) + plate(ext, 'url(#vig)');
}
function arcadeLayout() {
  const w = 228, h = 116, g = 18, x0 = 512 - (3 * w + 2 * g) / 2, y1 = 226, y2 = y1 + h + g, X = i => x0 + i * (w + g);
  const lead = [500, y2 + h + 52], u = [0.45, -0.893], gap = 120;
  const balls = [3, 2, 1, 0].map(i => [lead[0] - u[0] * gap * i, lead[1] - u[1] * gap * i, 40 - i * 2]);
  return { w, h, X, y1, y2, u, balls, slot: [X(1) + w / 2, y2 + h / 2],
    bricks: [[X(0), y1, 'violet'], [X(1), y1, 'orange'], [X(2), y1, 'gold'], [X(0), y2, 'cyan'], [X(2), y2, 'blue']] };
}

const CONCEPTS = {
  arcade: {
    bg: (ext = 0) => dawn(ext),
    fg() {
      const L = arcadeLayout(), { w, h, X, y2, slot, u } = L;
      // the break, as in the game: a brick-shaped afterimage growing out of the slot, thin sparks in
      // the brick's colour, a small white flash where the ball hit
      let sparks = '';
      rs = 41;
      for (let i = 0; i < 11; i++) { // short sparks that stay in the empty slot and fall below it
        const a = (i / 11) * Math.PI * 2 + (rnd() - 0.5) * 0.4, down = Math.sin(a) > 0.2, r0 = 34 + rnd() * 16, r1 = r0 + (down ? 60 : 34) + rnd() * 26;
        const col = i % 3 === 0 ? '#ffffff' : '#ff2bd6', ky = down ? 1.15 : 0.55;
        sparks += `<path d="M${(slot[0] + Math.cos(a) * r0 * 1.5).toFixed(1)} ${(slot[1] + 8 + Math.sin(a) * r0 * ky).toFixed(1)} L${(slot[0] + Math.cos(a) * r1 * 1.5).toFixed(1)} ${(slot[1] + 8 + Math.sin(a) * r1 * ky).toFixed(1)}" stroke="${col}" stroke-width="7" stroke-linecap="round"/>`;
      }
      const after = (k, op, sw) => `<rect x="${slot[0] - w * k / 2}" y="${slot[1] - h * k / 2}" width="${w * k}" height="${h * k}" rx="${22 * k}" fill="none" stroke="#ff2bd6" stroke-width="${sw}" opacity="${op}"/>`;
      return L.bricks.map(([x, y, c]) => neonBrick(x, y, w, h, c)).join('')
        + `<ellipse cx="${slot[0]}" cy="${slot[1] + 24}" rx="150" ry="104" fill="url(#hitGlow)" opacity=".9"/>`
        + `<g filter="url(#b10)">${after(0.9, 0.9, 12)}</g>${after(0.9, 0.95, 6)}${after(1.06, 0.45, 4)}`
        + `<g filter="url(#b4)">${sparks}</g>${sparks}`
        + L.balls.map(([x, y, r]) => neonBall(x, y, r, u[0], u[1])).join('');
    },
    mono() {
      const L = arcadeLayout(), [sx, sy] = L.slot;
      let star = '';
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 2, r = i % 2 ? 30 : 86; star += `${i ? 'L' : 'M'}${(sx + Math.cos(a) * r).toFixed(1)} ${(sy + 20 + Math.sin(a) * r).toFixed(1)} `; }
      return `<g fill="#ffffff">${L.bricks.map(([x, y]) => `<rect x="${x}" y="${y}" width="${L.w}" height="${L.h}" rx="22"/>`).join('')}
        <path d="${star}Z"/>${L.balls.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
    },
  },
  smash: {
    bg: (ext = 0) => plate(ext, 'url(#bgA)') + grid(700, '#ff3ea5', 0.42, ext)
      + `<ellipse cx="512" cy="380" rx="420" ry="300" fill="#7a3cff" opacity=".22" filter="url(#b50)"/>` + plate(ext, 'url(#vig)'),
    fg() {
      const L = smashLayout(), { w, h, X, y2, slot, u } = L;
      let shards = '';
      rs = 11; // the broken brick's shards fly sideways and down, clear of the row above
      for (let i = 0; i < 11; i++) { const a = (rnd() < 0.5 ? Math.PI : 0) + (rnd() - 0.5) * 1.5 + (rnd() < 0.3 ? 0.9 : 0), d = 120 + rnd() * 90; shards += shard(slot[0] + Math.cos(a) * d * 1.1, slot[1] + Math.abs(Math.sin(a)) * d * 0.55 + 10, 11 + rnd() * 11, rnd() * 360, rnd() < 0.65 ? 'magenta' : 'gold'); }
      return L.bricks.map(([x, y, c, n]) => brick(x, y, w, h, c, n)).join('')
        + `<rect x="${X(1) + 6}" y="${y2 + 6}" width="${w - 12}" height="${h - 12}" rx="26" fill="none" stroke="#ff4fae" stroke-width="5" stroke-dasharray="18 14" opacity=".55"/>`
        + L.balls.map(([x, y, r], i) => trail(x, y, r, u[0], u[1], 112, '#38f2ff', 0.36 + i * 0.08)).join('')
        + burst(slot[0], slot[1] + 30, 180, 14, 5, 0.5) + shards
        + L.balls.map(([x, y, r]) => ball(x, y, r, 0.5)).join('')
        + twinkle(250, 180, 22) + twinkle(790, 170, 16, '#ffd23f') + twinkle(820, 640, 15, '#38f2ff');
    },
    mono() {
      const L = smashLayout(), [sx, sy] = L.slot;
      let star = '';
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 2, r = i % 2 ? 34 : 92; star += `${i ? 'L' : 'M'}${(sx + Math.cos(a) * r).toFixed(1)} ${(sy + 14 + Math.sin(a) * r).toFixed(1)} `; }
      return `<g fill="#ffffff">${L.bricks.map(([x, y]) => `<rect x="${x}" y="${y}" width="${L.w}" height="${L.h}" rx="33"/>`).join('')}
        <path d="${star}Z"/>${L.balls.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
    },
  },
  crack3d: {
    bg(ext = 0) {
      let wall = '';
      for (let r = -Math.ceil(ext / 92), y = -30 - Math.ceil(ext / 92) * 92; y < 1024 + ext; r++, y += 92) for (let x = (r % 2 ? -92 : 0) - Math.ceil(ext / 184) * 184; x < 1024 + ext; x += 184) wall += `<rect x="${x + 5}" y="${y + 5}" width="174" height="82" rx="14"/>`;
      return plate(ext, 'url(#bgA)') + `<g fill="#ffffff" fill-opacity=".035" stroke="#000" stroke-opacity=".35" stroke-width="5">${wall}</g>`
        + `<ellipse cx="512" cy="470" rx="380" ry="330" fill="#ff3ea5" opacity=".22" filter="url(#b50)"/>` + plate(ext, 'url(#vig)');
    },
    fg() {
      const x = 156, y = 330, w = 712, h = 330, cx = 512, C = [[500, 300], [534, 392], [484, 470], [546, 548], [506, 690]];
      const path = C.map(p => p.join(' ')).join(' L');
      const Lp = `M-50 -50 L${C[0][0]} -50 L${path} L${C[4][0]} 1100 L-50 1100 Z`, Rp = `M1100 -50 L${C[0][0]} -50 L${path} L${C[4][0]} 1100 L1100 1100 Z`;
      const body = brick(x, y, w, h, 'magenta', null, { r: 70, glow: 0.5 });
      const digit = tx => `<text x="${tx}" y="${y + h / 2 + 80}" font-family="Inter" font-weight="900" font-size="226" text-anchor="middle" fill="#ffffff" stroke="#3a0624" stroke-opacity=".45" stroke-width="16" paint-order="stroke">9</text>`;
      let shards = '';
      rs = 21;
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2, d = 70 + rnd() * 150; shards += shard(cx + Math.cos(a) * d, 320 + Math.sin(a) * d * 0.7, 13 + rnd() * 13, rnd() * 360, rnd() < 0.6 ? 'magenta' : 'violet'); }
      for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (rnd() - 0.5) * 1.8, d = 60 + rnd() * 90; shards += shard(cx + Math.cos(a) * d, 700 + Math.sin(a) * d * 0.5, 10 + rnd() * 9, rnd() * 360, 'magenta'); }
      return `<clipPath id="cl"><path d="${Lp}"/></clipPath><clipPath id="cr"><path d="${Rp}"/></clipPath>
  <ellipse cx="${cx}" cy="495" rx="80" ry="260" fill="#fff3c0" opacity=".75" filter="url(#b24)"/>${burst(cx, 495, 230, 16, 9)}
  <g transform="translate(-52 14) rotate(-8 ${x} ${y + h})"><g clip-path="url(#cl)">${body}${digit(392)}</g></g>
  <g transform="translate(52 14) rotate(8 ${x + w} ${y + h})"><g clip-path="url(#cr)">${body}${digit(636)}</g></g>
  ${trail(cx + 6, 232, 60, 0.02, -1, 300, '#38f2ff', 0.8)}${shards}${ball(cx + 6, 232, 62, 0.7)}
  ${twinkle(250, 250, 24)}${twinkle(800, 230, 18, '#ffd23f')}${twinkle(780, 770, 16, '#38f2ff')}`;
    },
    mono: () => `<g fill="#ffffff"><g transform="translate(-52 14) rotate(-8 156 660)"><path d="M226 330 H500 L534 392 L484 470 L546 548 L506 660 H226 Q156 660 156 590 V400 Q156 330 226 330 Z"/></g>
      <g transform="translate(52 14) rotate(8 868 660)"><path d="M500 330 H798 Q868 330 868 400 V590 Q868 660 798 660 H506 L546 548 L484 470 L534 392 Z"/></g><circle cx="518" cy="232" r="62"/></g>`,
  },
  aim: {
    bg: (ext = 0) => plate(ext, 'url(#bgA)') + grid(760, '#38f2ff', 0.34, ext)
      + `<ellipse cx="512" cy="330" rx="420" ry="260" fill="#ff3ea5" opacity=".16" filter="url(#b50)"/>` + plate(ext, 'url(#vig)'),
    fg() {
      const w = 220, h = 116, g = 16, x0 = 512 - (3 * w + 2 * g) / 2, X = i => x0 + i * (w + g), y1 = 214, y2 = y1 + h + g;
      const start = [512, 792], hit = [X(2) + w / 2 - 14, y2 + h], len = Math.hypot(hit[0] - start[0], hit[1] - start[1]), ux = (hit[0] - start[0]) / len, uy = (hit[1] - start[1]) / len;
      let dots = '', shards = '';
      for (let t = 110; t < len - 50; t += 62) { const k = 1 - t / len; dots += `<circle cx="${(start[0] + ux * t).toFixed(1)}" cy="${(start[1] + uy * t).toFixed(1)}" r="${(11 + k * 9).toFixed(1)}" fill="#e8fbff" opacity="${(0.5 + k * 0.5).toFixed(2)}"/>`; }
      rs = 31;
      for (let i = 0; i < 8; i++) { const a = Math.PI / 2 + (rnd() - 0.5) * 2.4, d = 70 + rnd() * 100; shards += shard(hit[0] + Math.cos(a) * d, hit[1] + Math.sin(a) * d * 0.6, 12 + rnd() * 11, rnd() * 360, rnd() < 0.5 ? 'blue' : 'gold'); }
      return [[0, y1, 'orange', 45], [1, y1, 'magenta', 31], [2, y1, 'violet', 26], [0, y2, 'cyan', 7], [1, y2, 'violet', 19], [2, y2, 'blue', 12]].map(([i, y, c, n]) => brick(X(i), y, w, h, c, n)).join('')
        + `<g filter="url(#b4)" opacity=".8">${dots}</g>${dots}${burst(hit[0], hit[1] + 6, 175, 12, 13)}${shards}`
        + `<ellipse cx="${start[0]}" cy="${start[1] + 66}" rx="130" ry="22" fill="#38f2ff" opacity=".45" filter="url(#b10)"/>${ball(start[0], start[1], 68, 0.75)}`
        + twinkle(220, 540, 18, '#ffd23f') + twinkle(810, 610, 16);
    },
    mono() {
      const w = 220, h = 116, g = 16, x0 = 512 - (3 * w + 2 * g) / 2;
      let s = '';
      for (const y of [214, 346]) for (let i = 0; i < 3; i++) s += `<rect x="${x0 + i * (w + g)}" y="${y}" width="${w}" height="${h}" rx="30"/>`;
      return `<g fill="#ffffff">${s}<circle cx="512" cy="792" r="68"/></g>`;
    },
  },
};

module.exports = { CONCEPTS, svg, defs };
