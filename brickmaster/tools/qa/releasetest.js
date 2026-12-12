// v3.36 release checks: the shipped files, not the test pages.
//   node releasetest.js            (after `node brickmaster/build.js` with KEYSTORE/KS_PASS set)
// 1. brickmaster/index.html (release): no test hooks, only the phase; a real game played with pointer
//    input only (start, aim drags, level-up cards) until a result, then the one collect button.
// 2. brickmaster-android/game.html (the app's page): signed by the app's key (and a changed byte fails),
//    no Google Fonts, the bundled fonts load from https://brickmaster.local/fonts/ with every other
//    request blocked, the app's messages (save, guard notices) work as MainActivity drives them.
// 3. Save checks on a test page with hooks: impossible stars and unknown cards are dropped.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { verify, SIG_MARK } = require('../../release');
const ROOT = path.join(__dirname, '..', '..'), DROID = path.join(ROOT, '..', 'brickmaster-android');
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const newPage = async (opts = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, ...opts });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(String(e)));
    return p;
  };

  // ---- 1. the web release
  {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    ok(!html.includes('/*@test*/') && !html.includes('landShot') && !html.includes('demoFx'), 'index.html: test hooks stripped');
    ok(html.length < 520000, `index.html: minified (${(html.length / 1024).toFixed(0)} KB)`);
    ok(!/class="[^"]*\bad\b/.test(html) && !html.includes('claim2x') && !html.includes('content:"AD"'), 'no AD buttons or badges');
    const p = await newPage();
    await p.goto('file://' + path.join(ROOT, 'index.html')); await p.waitForTimeout(800);
    const hooks = await p.evaluate(() => ({ keys: Object.keys(window.__bm || {}), phase: window.__bm && window.__bm.state.phase, phase2: window.__bmPhase && window.__bmPhase(), save: window.__bm && window.__bm.save }));
    ok(hooks.keys.join() === 'state' && hooks.save === undefined, 'window.__bm has only state: ' + hooks.keys.join());
    ok(hooks.phase === 'title' && hooks.phase2 === 'title', 'phase readable for the app: ' + hooks.phase + '/' + hooks.phase2);
    const priv = await p.$eval('#privacyLink', a => ({ href: a.href, target: a.target }));
    ok(/^https:\/\/.+privacy\.html$/.test(priv.href) && priv.target === '_blank', 'settings: privacy policy link ' + priv.href);
    // a real game, pointer input only
    await p.click('#start', { force: true }); await p.waitForTimeout(1500);
    const box = await p.$eval('#cv', c => { const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    let shots = 0, cards = 0, phases = new Set(), t0 = Date.now(), done = false;
    while (Date.now() - t0 < 300000) {
      const st = await p.evaluate(() => ({ ph: window.__bmPhase(), lvl: !document.getElementById('lvl').hidden, over: !document.getElementById('over').hidden }));
      phases.add(st.ph);
      if (st.over) { done = true; break; }
      if (st.lvl) { const c = await p.$('#cards .card'); if (c) { await c.click({ force: true }); cards++; } await p.waitForTimeout(400); continue; }
      if (st.ph === 'aim') {
        const sx = box.x + box.w / 2, sy = box.y + box.h * 0.8, a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        await p.mouse.move(sx, sy); await p.mouse.down();
        await p.mouse.move(sx + Math.cos(a) * 120, sy + Math.sin(a) * 120, { steps: 4 }); await p.mouse.up(); shots++;
      }
      await p.waitForTimeout(st.ph === 'aim' ? 300 : 700);
    }
    ok(shots >= 3 && phases.has('aim'), `played with the pointer: ${shots} shots, ${cards} cards, phases ${[...phases].join('/')}`);
    ok(done, 'reached the results screen');
    if (done) {
      const btns = await p.$$eval('#claimRow button', bs => bs.map(x => x.id));
      ok(btns.join() === 'claim', 'one collect button: ' + btns.join());
      const shown = await p.$eval('#earned', e => e.textContent);
      const g0 = await p.evaluate(() => JSON.parse(localStorage.getItem('brickmaster.save.v1')).gold);
      await p.click('#claim', { force: true }); await p.waitForTimeout(300);
      const g1 = await p.evaluate(() => JSON.parse(localStorage.getItem('brickmaster.save.v1')).gold);
      const after = await p.$eval('#earned', e => e.textContent), aft = await p.$eval('#afterRow', e => !e.hidden);
      ok(g1 > g0 && aft, `collect: gold ${g0} -> ${g1}; "${shown}" -> "${after}"`);
    }
    await p.context().close();
  }

  // ---- 2. the app's page
  {
    const signed = fs.readFileSync(path.join(DROID, 'game.html'), 'utf8');
    const ks = process.env.KEYSTORE;
    const certPem = ks && process.env.KS_PASS ? require('child_process').execFileSync('openssl', ['pkcs12', '-in', ks, '-nokeys', '-clcerts', '-passin', 'env:KS_PASS'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString().match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/)[0] : null;
    // without the keystore, the public certificate the app is signed with (kept beside this test)
    const cert = new crypto.X509Certificate(certPem || fs.readFileSync(path.join(__dirname, 'app-cert.pem')));
    ok(crypto.createHash('sha256').update(cert.raw).digest('hex') === 'e03403e56cd7eb02e6fb74243d4c71386a1c7dbc4fae248e7777d75c96702189', 'the certificate is the app\'s');
    ok(verify(signed, cert.publicKey), 'game.html: signature verifies');
    const at = signed.lastIndexOf(SIG_MARK), i = Math.floor(at / 2);
    const bad = signed.slice(0, i) + (signed[i] === 'a' ? 'b' : 'a') + signed.slice(i + 1);
    ok(!verify(bad, cert.publicKey), 'one changed byte fails the signature');
    const body = signed.slice(0, at);
    ok(!body.includes('fonts.googleapis') && !body.includes('IBM Plex') && body.includes('"BM Sans KR"'), 'app page: bundled fonts only');
    const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    ok(body.split('<script>')[1] === index.split('<script>')[1].split('IBM Plex Sans KR').join('BM Sans KR'), 'app page runs the same code as index.html');

    const runApp = async (inject, local) => {
      const p = await newPage({ locale: 'ko-KR' });
      if (local) await p.addInitScript(v => localStorage.setItem('brickmaster.save.v1', v), local);
      const reqs = [];
      await p.route('**/*', r => {
        const u = r.request().url(); reqs.push(u);
        if (u === 'https://brickmaster.local/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: inject + signed });
        const m = u.match(/^https:\/\/brickmaster\.local\/fonts\/([a-z0-9-]+\.woff2)$/);
        if (m) return r.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(path.join(DROID, 'fonts', m[1])) });
        return r.abort();
      });
      await p.goto('https://brickmaster.local/'); await p.waitForTimeout(1200);
      return { p, reqs };
    };
    const head = (save, guard, suspect) => '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">'
      + '<script>window.__msgs=[];window.ReactNativeWebView={postMessage:function(m){window.__msgs.push(String(m))}};'
      + 'window.__BM_SAVE=' + JSON.stringify(save) + ';window.__BM_APP=1;window.__BM_APPVER="3.36";'
      + (guard ? 'window.__BM_GUARD=' + JSON.stringify(guard) + ';' : '') + (suspect ? 'window.__BM_SAVE_SUSPECT=' + JSON.stringify(suspect) + ';' : '') + 'window.__BM_SAFE={top:24,bottom:0};</script>';
    {
      const { p, reqs } = await runApp(head(JSON.stringify({ gold: 777, layout: 2, unlocked: 3 }), { save: 'ok', app: 'ok' }));
      const other = reqs.filter(u => !u.startsWith('https://brickmaster.local/'));
      ok(other.length === 0, 'app page asks for nothing outside the app: ' + (other[0] || 'none'));
      const fonts = await p.evaluate(async () => { await document.fonts.ready; return ['600 20px "Chakra Petch"', '700 20px "Chakra Petch"', '500 16px "BM Sans KR"', '700 16px "BM Sans KR"'].map(f => document.fonts.check(f, '가A'));});
      const loaded = await p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight));
      ok(loaded.length >= 2 && fonts.every(Boolean), 'bundled fonts load: ' + loaded.join(', '));
      const st = await p.evaluate(() => ({ ph: window.__bmPhase(), note: !document.getElementById('titleNote').hidden, ver: document.getElementById('verLine').textContent }));
      ok(st.ph === 'title' && !st.note, 'app start, no notice when all is well');
      await p.click('#settingsBtn', { force: true }).catch(() => {}); await p.evaluate(() => { const b = document.querySelector('#settings .optSound'); b && b.click(); b && b.click(); });
      await p.waitForTimeout(300);
      const msgs = await p.evaluate(() => window.__msgs.map(m => JSON.parse(m)));
      const saves = msgs.filter(m => m.t === 'save');
      ok(saves.length > 0 && JSON.parse(saves[saves.length - 1].data).gold === 777, 'the app is sent saves (native copy wins: gold 777)');
      await p.context().close();
    }
    for (const [guard, want] of [[{ app: 'modified', save: 'ok' }, '공식'], [{ app: 'ok', save: 'restored' }, '되돌렸']]) {
      const { p } = await runApp(head('', guard));
      const note = await p.evaluate(() => { const n = document.getElementById('titleNote'); return n.hidden ? '' : n.textContent; });
      ok(note.includes(want), `guard ${JSON.stringify(guard)} -> "${note}"`);
      await p.context().close();
    }
    // the app's copy was edited and nothing sealed matches: the page's own copy first, else the suspect one
    const edited = JSON.stringify({ gold: 9e99, layout: 2, unlocked: 3 }), honest = JSON.stringify({ gold: 1234, layout: 2, unlocked: 3 });
    for (const [local, wantGold, wantNote] of [[honest, 1234, '되돌렸'], [null, 9e99, '바뀌었어요']]) {
      const { p } = await runApp(head('', { save: 'tampered', app: 'ok' }, edited), local);
      const r = await p.evaluate(() => ({ note: document.getElementById('titleNote').hidden ? '' : document.getElementById('titleNote').textContent, msgs: window.__msgs.map(m => JSON.parse(m)).filter(m => m.t === 'save') }));
      const sealed = r.msgs.length ? JSON.parse(r.msgs[r.msgs.length - 1].data).gold : null;
      ok(r.note.includes(wantNote) && sealed === wantGold, `tampered, ${local ? 'page copy' : 'no page copy'}: plays gold ${sealed}, note "${r.note}", sent back to be sealed`);
      await p.context().close();
    }
  }

  // ---- 3. save checks (a test page, hooks on)
  {
    const p = await newPage();
    await p.addInitScript(() => localStorage.setItem('brickmaster.save.v1', JSON.stringify({ layout: 2, unlocked: 30, stars: { 0: 99, 1: 2, 2: -1, x: 3, 3: '3' }, cards: { meteor: true, void: 1, nonsense: true }, gold: -5 })));
    await p.goto('file://' + path.join(__dirname, 'out', 'game.html')); await p.waitForTimeout(600);
    const s = await p.evaluate(() => ({ stars: window.__bm.save.stars, cards: window.__bm.save.cards, gold: window.__bm.save.gold }));
    ok(JSON.stringify(s.stars) === '{"0":3,"1":2,"3":3}', 'stars kept to 1-3 on real levels: ' + JSON.stringify(s.stars));
    ok(s.cards.meteor === true && s.cards.void === true && !('nonsense' in s.cards), 'cards: known ones only: ' + JSON.stringify(s.cards));
    ok(s.gold === 0, 'negative gold -> 0');
    await p.context().close();
  }

  ok(errs.length === 0, 'page errors: ' + JSON.stringify(errs.slice(0, 3)));
  await b.close();
  console.log(`${checks} checks, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
