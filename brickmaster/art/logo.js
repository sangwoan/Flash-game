// Brickmaster app icon: a neon sign on a dark brick wall. Since v3.3 it is one big neon brick split
// along a lightning crack (cyan and magenta halves), light and the ball bursting out of the gap.
// Other concepts stay below (SIGNS) for comparison: node logo.js --options.
// node logo.js -> writes the SVGs (full icon, adaptive foreground/background, monochrome, wordmark).
const fs = require('fs');
const C = { cyan: '#38f2ff', magenta: '#ff3ea5', gold: '#ffd23f', wall: '#0b0716' };

// One neon tube: wide soft glow, tighter glow, the coloured tube, and a hot white core.
const tube = (d, col, w = 16, extra = '') => `
  <path d="${d}" stroke="${col}" stroke-width="${w * 4.2}" opacity=".55" filter="url(#gL)" ${extra}/>
  <path d="${d}" stroke="${col}" stroke-width="${w * 2}" opacity=".9" filter="url(#gM)" ${extra}/>
  <path d="${d}" stroke="${col}" stroke-width="${w}" ${extra}/>
  <path d="${d}" stroke="#ffffff" stroke-width="${w * 0.42}" opacity=".95" ${extra}/>`;

// The sign, drawn on a 1024 board, centred on (512, 512).
// v3.2: the letter B as one tube and two brick-shaped bowls, a ball and sparks.
function signB() {
  const B = 'M350 262 V766';                                                   // the spine
  const top = 'M350 262 H590 Q650 262 650 322 V438 Q650 498 590 498 H350';     // upper bowl (a brick)
  const bot = 'M350 528 H618 Q684 528 684 594 V700 Q684 766 618 766 H350';     // lower, wider bowl
  const trail = 'M884 664 L846 586 M826 544 L806 502 M790 468 L782 450';          // the ball's path, dashed
  const sparks = 'M752 252 L790 206 M770 300 L826 296 M716 236 L722 182';      // sparks off the hit
  return `<g transform="translate(-92 0)">
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    ${tube(B + ' ' + top + ' ' + bot, C.cyan, 22)}
    ${tube(trail, C.magenta, 13)}
    ${tube(sparks, C.gold, 11)}
  </g>
  <g>
    <circle cx="708" cy="306" r="110" fill="${C.magenta}" opacity=".35" filter="url(#gL)"/>
    <circle cx="708" cy="306" r="46" fill="none" stroke="${C.magenta}" stroke-width="40" opacity=".75" filter="url(#gM)"/>
    <circle cx="708" cy="306" r="46" fill="#ff9ad0"/>
    <circle cx="708" cy="306" r="46" fill="none" stroke="${C.magenta}" stroke-width="15"/>
    <circle cx="696" cy="292" r="17" fill="#ffffff" opacity=".92"/>
  </g></g>`;
}
// Rounded rectangle path.
const R = (x, y, w, h, r = 24) => `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
const ball = (x, y, r, col, core = '#ffffff') => `
  <circle cx="${x}" cy="${y}" r="${r * 2.4}" fill="${col}" opacity=".35" filter="url(#gL)"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${col}" stroke-width="${r * 0.85}" opacity=".75" filter="url(#gM)"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="${core}"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${col}" stroke-width="${r * 0.3}"/>
  <circle cx="${x - r * 0.28}" cy="${y - r * 0.3}" r="${r * 0.36}" fill="#ffffff" opacity=".95"/>`;
const NEON = { cyan: '#38f2ff', blue: '#4d7cff', violet: '#a35bff', magenta: '#ff3ea5', orange: '#ff7a3d', gold: '#ffd23f', white: '#e8fbff' };

// 1 BREAK: a neon brick pyramid; the top brick splits as the ball bursts up through it.
function signBreak() {
  const w = 250, h = 128, g = 26, y3 = 690, y2 = y3 - h - g, y1 = y2 - h - g;
  const row = (n, y, col) => { let o = ''; const x0 = 512 - (n * w + (n - 1) * g) / 2; for (let i = 0; i < n; i++) o += tube(R(x0 + i * (w + g), y, w, h), col, 15); return o; };
  const x = 512 - w / 2;
  const left = `M${x + 24} ${y1} H${x + 104} L${x + 92} ${y1 + 40} L${x + 116} ${y1 + 70} L${x + 98} ${y1 + h} H${x + 24} Q${x} ${y1 + h} ${x} ${y1 + h - 24} V${y1 + 24} Q${x} ${y1} ${x + 24} ${y1} Z`;
  const right = `M${x + 124} ${y1} H${x + w - 24} Q${x + w} ${y1} ${x + w} ${y1 + 24} V${y1 + h - 24} Q${x + w} ${y1 + h} ${x + w - 24} ${y1 + h} H${x + 118} L${x + 136} ${y1 + 70} L${x + 112} ${y1 + 40} Z`;
  const shards = `M420 ${y1 - 14} L392 ${y1 - 52} M604 ${y1 - 14} L636 ${y1 - 52} M462 ${y1 - 62} L446 ${y1 - 100} M562 ${y1 - 62} L580 ${y1 - 100}`;
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    ${row(3, y3, NEON.cyan)}${row(2, y2, NEON.violet)}
    <g transform="translate(-10 0) rotate(-13 ${x} ${y1 + h})" >${tube(left, NEON.magenta, 16)}</g>
    <g transform="translate(22 0) rotate(13 ${x + w} ${y1 + h})">${tube(right, NEON.magenta, 16)}</g>
    ${tube(`M512 ${y1 + h + 40} V${y1 + h + 6} M512 ${y1 + h - 20} V${y1 + 40}`, NEON.white, 9)}
    ${tube(shards, NEON.gold, 10)}
  </g>${ball(512, y1 - 108, 50, NEON.cyan, '#d9fbff')}`;
}
// 2 CROWN: "Brick Master" - a golden neon crown on a neon brick, the ball as its jewel.
function signCrown() {
  const crown = 'M300 548 L262 300 L404 410 L512 252 L620 410 L762 300 L724 548 Z';
  return `<g transform="translate(512 520) scale(1.1) translate(-512 -520)"><g fill="none" stroke-linecap="round" stroke-linejoin="round">
    ${tube(R(212, 590, 600, 196, 40), NEON.cyan, 20)}
    ${tube('M512 590 V688 M362 688 V786 M662 688 V786 M212 688 H812', NEON.cyan, 10)}
    ${tube(crown, NEON.gold, 18)}
    ${tube('M318 496 H706', NEON.gold, 10)}
  </g>
  ${ball(262, 278, 22, NEON.gold, '#fff3c4')}${ball(762, 278, 22, NEON.gold, '#fff3c4')}${ball(512, 216, 44, NEON.magenta, '#ffb3dc')}</g>`;
}
// 3 RICOCHET: the aim line from the game - the ball's path bounces off the wall into a brick.
function signRicochet() {
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    ${tube('M220 170 V860', NEON.violet, 12)}
    ${tube(R(600, 190, 270, 140, 30), NEON.magenta, 18)}
    ${tube(R(600, 364, 270, 140, 30), NEON.blue, 14)}
    ${tube('M474 790 L432 718 M410 680 L368 608 M346 570 L304 498 M282 460 L240 388 M250 352 L300 322 M334 302 L384 272 M418 252 L468 222 M502 202 L552 172', NEON.cyan, 13)}
    ${tube('M220 376 L184 356 M220 376 L180 394 M220 376 L196 414', NEON.gold, 9)}
    ${tube('M600 232 L556 208 M600 264 L552 276 M628 190 L610 146', NEON.gold, 10)}
  </g>${ball(500, 840, 48, NEON.cyan, '#d9fbff')}`;
}
// 4 CRACK: one big neon brick splitting along a lightning crack, light pouring out of the gap.
function signCrack() {
  const L = 'M330 350 H486 L452 450 L512 512 L470 608 L500 674 H330 Q254 674 254 598 V426 Q254 350 330 350 Z';
  const Rt = 'M520 350 H694 Q770 350 770 426 V598 Q770 674 694 674 H532 L504 608 L546 512 L486 450 Z';
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="500" cy="512" rx="70" ry="210" fill="${NEON.gold}" opacity=".5" filter="url(#gL)"/>
    <g transform="translate(-34 0)">${tube(L, NEON.cyan, 20)}</g>
    <g transform="translate(34 0)">${tube(Rt, NEON.magenta, 20)}</g>
    ${tube('M500 300 L470 230 M520 300 L560 222 M486 724 L452 790 M520 724 L560 800 M420 512 L360 512 M600 512 L664 512', NEON.gold, 11)}
  </g>${ball(510, 512, 34, NEON.gold, '#fff6cf')}`;
}
const SIGNS = { b: signB, break: signBreak, crown: signCrown, ricochet: signRicochet, crack: signCrack };

// Dark brick wall lit by the sign.
function wall(size = 1024) {
  let bricks = '';
  for (let r = 0, y = -20; y < size; r++, y += 72) for (let x = (r % 2 ? -72 : 0); x < size; x += 144)
    bricks += `<rect x="${x + 4}" y="${y + 4}" width="136" height="64" rx="6"/>`;
  return `
  <rect width="${size}" height="${size}" fill="url(#wallG)"/>
  <g fill="#ffffff" fill-opacity=".028" stroke="#000000" stroke-opacity=".55" stroke-width="5">${bricks}</g>
  <ellipse cx="430" cy="510" rx="400" ry="380" fill="url(#litC)"/>
  <ellipse cx="630" cy="320" rx="280" ry="260" fill="url(#litM)"/>
  <rect width="${size}" height="${size}" fill="url(#vign)"/>`;
}
const defs = `
  <defs>
    <filter id="gL" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="24"/></filter>
    <filter id="gM" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>
    <radialGradient id="wallG" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#1c1233"/><stop offset="1" stop-color="#05040b"/></radialGradient>
    <radialGradient id="litC"><stop offset="0" stop-color="${C.cyan}" stop-opacity=".3"/><stop offset="1" stop-color="${C.cyan}" stop-opacity="0"/></radialGradient>
    <radialGradient id="litM"><stop offset="0" stop-color="${C.magenta}" stop-opacity=".3"/><stop offset="1" stop-color="${C.magenta}" stop-opacity="0"/></radialGradient>
    <radialGradient id="vign" cx="50%" cy="50%" r="72%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  </defs>`;
const svg = (body, size = 1024) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${defs}${body}</svg>`;

// node logo.js            -> icons for LOGO (below)
// node logo.js --options  -> options/<concept>.svg, one full icon per concept, to compare
const LOGO = process.env.LOGO || 'crack'; // v3.3: the cracked brick (v3.2 was 'b')
if (process.argv.includes('--options')) {
  fs.mkdirSync('options', { recursive: true });
  for (const [k, f] of Object.entries(SIGNS)) fs.writeFileSync(`options/${k}.svg`, svg(wall() + `<g transform="translate(512 512) scale(.86) translate(-512 -512)">${f()}</g>`));
  console.log('options written'); process.exit(0);
}
const sign = SIGNS[LOGO];
// full icon (iOS, PWA, legacy Android): wall + sign, the sign a little smaller to breathe
fs.writeFileSync('icon.svg', svg(wall() + `<g transform="translate(512 512) scale(.86) translate(-512 -512)">${sign()}</g>`));
// Android adaptive icon: background = wall, foreground = sign inside the 66/108 safe circle
fs.writeFileSync('adaptive-bg.svg', svg(wall()));
fs.writeFileSync('adaptive-fg.svg', svg(`<g transform="translate(512 512) scale(.8) translate(-512 -512)">${sign()}</g>`));
// Android 13 themed icon: the same shapes in one flat colour, no glow
const flat = sign().replace(/<(path|circle|ellipse)\b[^>]*filter="[^"]*"[^>]*\/>/g, '')
  .replace(/stroke="#ffffff" stroke-width="[\d.]+" opacity="[^"]*"/g, 'stroke="none"').replace(/(stroke|fill)="#(?!ffffff)[0-9a-fA-F]{6}"/g, '$1="#ffffff"')
  ;
fs.writeFileSync('mono.svg', svg(`<g transform="translate(512 512) scale(.8) translate(-512 -512)">${flat}</g>`.replace(/<svg[^>]*>|<\/svg>/g, '')).replace(defs, ''));
// maskable PWA icon: like the full icon with the sign inside the 80% safe zone
fs.writeFileSync('maskable.svg', svg(wall() + `<g transform="translate(512 512) scale(.9) translate(-512 -512)">${sign()}</g>`));
console.log('svgs written');
