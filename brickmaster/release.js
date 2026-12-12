// Release builds (v3.36), shared by build.js and the QA page builder.
//
// - stripHooks: drops the test hooks (everything between /*@test*/ and /*@/test*/ in 90-main.js) and
//   leaves a window.__bm that only tells the phase, which Android apps before 3.36 read to time their
//   updates. Without the hooks, the console cannot reach the save or the run (window.__bm.save etc.).
// - minify: terser, names mangled. The page is one closure, so every name inside it can be renamed.
// - appPage: the Android app's copy of the page. Its fonts come from the app itself
//   (https://brickmaster.local/fonts/, served from the APK's assets by MainActivity) instead of Google
//   Fonts, so it needs no network; IBM Plex Sans KR is renamed BM Sans KR, as its subset is (OFL).
// - sign / verify: the app's copy carries an RSA signature made with the app's own signing key, as a
//   last line <!--bmsig BASE64-->. The Android app (3.36+) only plays a downloaded game whose signature
//   checks out against the certificate the app itself is signed with.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const TEST_RE = /\/\*@test\*\/[\s\S]*?\/\*@\/test\*\//g;
const PHASE_ONLY = "window.__bm = { get state() { return { phase: S ? S.phase : '' }; } };";

function stripHooks(js) {
  const n = (js.match(TEST_RE) || []).length;
  if (n !== 1) throw new Error(`expected one /*@test*/ block, found ${n}`);
  return js.replace(TEST_RE, PHASE_ONLY);
}

async function minify(js) {
  let terser;
  try { terser = require('terser'); } catch (e) { throw new Error('terser is missing: run "npm ci" in brickmaster/ first'); }
  // the page wraps the code in (() => { ... })(), so its top level is a function scope: toplevel is safe
  const r = await terser.minify(js, { ecma: 2020, toplevel: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
  return r.code;
}

const FONT_LINKS = /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\n<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\n<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*">\n/;
const FONT_FACES = '<style>'
  + '@font-face{font-family:"Chakra Petch";font-weight:600;font-display:swap;src:url(fonts/chakra-600.woff2) format("woff2")}'
  + '@font-face{font-family:"Chakra Petch";font-weight:700;font-display:swap;src:url(fonts/chakra-700.woff2) format("woff2")}'
  + '@font-face{font-family:"BM Sans KR";font-weight:500;font-display:swap;src:url(fonts/bmsans-500.woff2) format("woff2")}'
  + '@font-face{font-family:"BM Sans KR";font-weight:700;font-display:swap;src:url(fonts/bmsans-700.woff2) format("woff2")}'
  + '</style>\n';

function appPage(page) {
  if (!FONT_LINKS.test(page)) throw new Error('the Google Fonts links in shell.html changed: update FONT_LINKS in release.js');
  return page.replace(FONT_LINKS, () => FONT_FACES).split('IBM Plex Sans KR').join('BM Sans KR');
}

const SIG_MARK = '<!--bmsig ';

// The private key comes out of the keystore through openssl, in memory only (never written or printed).
function keyFromKeystore(keystore, pass, what) {
  const args = what === 'key' ? ['-nocerts', '-nodes'] : ['-nokeys', '-clcerts'];
  const out = execFileSync('openssl', ['pkcs12', '-in', keystore, ...args, '-passin', 'env:BM_KS_PASS'],
    { env: { ...process.env, BM_KS_PASS: pass }, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  const m = out.match(what === 'key' ? /-----BEGIN PRIVATE KEY-----[\s\S]+?-----END PRIVATE KEY-----/ : /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/);
  if (!m) throw new Error('could not read the ' + what + ' from ' + keystore);
  return m[0];
}

function sign(page, keystore, pass) {
  const key = crypto.createPrivateKey(keyFromKeystore(keystore, pass, 'key'));
  const sig = crypto.sign('sha256', Buffer.from(page, 'utf8'), key).toString('base64');
  const signed = page + SIG_MARK + sig + '-->\n';
  const cert = new crypto.X509Certificate(keyFromKeystore(keystore, pass, 'cert'));
  if (!verify(signed, cert.publicKey)) throw new Error('the new signature does not verify');
  return { signed, certSha256: crypto.createHash('sha256').update(cert.raw).digest('hex') };
}

// What the app does (MainActivity.verifiedGame), for tests.
function verify(signed, publicKey) {
  const at = signed.lastIndexOf(SIG_MARK);
  if (at < 0) return false;
  const end = signed.indexOf('-->', at);
  if (end < 0) return false;
  const body = signed.slice(0, at), sig = Buffer.from(signed.slice(at + SIG_MARK.length, end), 'base64');
  return crypto.verify('sha256', Buffer.from(body, 'utf8'), publicKey, sig);
}

module.exports = { stripHooks, minify, appPage, sign, verify, SIG_MARK, PHASE_ONLY };
