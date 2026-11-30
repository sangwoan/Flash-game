// Brickmaster app icon: a neon sign on a dark brick wall. The letter B is drawn as one vertical
// tube and two brick-shaped bowls; a magenta ball with a trail hits the top brick, sparks fly.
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
function sign() {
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

// full icon (iOS, PWA, legacy Android): wall + sign, the sign a little smaller to breathe
fs.writeFileSync('icon.svg', svg(wall() + `<g transform="translate(512 512) scale(.86) translate(-512 -512)">${sign()}</g>`));
// Android adaptive icon: background = wall, foreground = sign inside the 66/108 safe circle
fs.writeFileSync('adaptive-bg.svg', svg(wall()));
fs.writeFileSync('adaptive-fg.svg', svg(`<g transform="translate(512 512) scale(.8) translate(-512 -512)">${sign()}</g>`));
// Android 13 themed icon: the same shapes in one flat colour, no glow
const flat = sign().replace(/<path d="([^"]*)" stroke="[^"]*" stroke-width="([\d.]+)" opacity="[^"]*" filter="[^"]*"[^/]*\/>/g, '')
  .replace(/stroke="#ffffff" stroke-width="[\d.]+" opacity="[^"]*"/g, 'stroke="none"').replace(/(stroke|fill)="#(?!ffffff)[0-9a-fA-F]{6}"/g, '$1="#ffffff"')
  .replace(/<circle[^>]*filter="[^"]*"[^>]*\/>/g, '');
fs.writeFileSync('mono.svg', svg(`<g transform="translate(512 512) scale(.8) translate(-512 -512)">${flat}</g>`.replace(/<svg[^>]*>|<\/svg>/g, '')).replace(defs, ''));
// maskable PWA icon: like the full icon with the sign inside the 80% safe zone
fs.writeFileSync('maskable.svg', svg(wall() + `<g transform="translate(512 512) scale(.9) translate(-512 -512)">${sign()}</g>`));
console.log('svgs written');
