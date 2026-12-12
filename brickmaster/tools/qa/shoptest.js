// v3.30 workshop checks: every line's old levels cost and do exactly what they did in v3.29; the levels after them cost more
// each step and add less per level; card boosts reach 10; Base Power's price grows x1.25 a level from level 36; a run reads
// the new levels; and the shop sells the first new level to a save sitting at the old top, then shows MAX at the new one.
// Usage: node tools/qa/shoptest.js tools/qa/out/game.html   (build it with custombuild.js ... patch-none.js)
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('brickmaster.save.v1', JSON.stringify({ layout: 2, gold: 0, unlocked: 400, tips: { line: 5 }, settings: { sound: false, vibe: false, lang: 'ko' } })); });
  await p.goto('file://' + path.resolve(process.argv[2])); await p.waitForTimeout(600);
  const R = await p.evaluate(async () => {
    const B = window.__bm, M = B.META, SV = B.save, out = [], ok = (name, cond, info) => out.push([!!cond, name, info === undefined ? '' : JSON.stringify(info)]);
    const nice = c => c < 1000 ? Math.max(5, Math.round(c / 5) * 5) : (q => Math.round(c / q) * q)(Math.pow(10, Math.floor(Math.log10(c)) - 2));
    const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
    // v3.29: [max, base, r0, dr] of each line, and what its levels did
    const OLD = { balls: [10, 60, 3, 0.3], power: [Infinity, 200, 1.32, 0], xp: [5, 250, 4, 1], start: [2, 8000, 50, 0], gold: [5, 300, 4, 1],
      reroll: [3, 15000, 3, 0.5], bossGold: [5, 3e5, 2.5, 0.3], amp: [5, 2e7, 3, 0.5], wide: [1, 1e7, 1, 0], goldAmp: [5, 5e8, 2.5, 0.3], bossDmg: [5, 1.5e8, 2.5, 0.3] };
    const EFF = { xp: l => 0.1 * l, gold: l => 0.15 * l, bossGold: l => 0.3 * l, amp: l => Math.pow(1.15, l), goldAmp: l => 0.2 * l, bossDmg: l => 0.15 * l };
    const NEWMAX = { balls: 15, xp: 15, start: 3, gold: 15, reroll: 5, bossGold: 15, amp: 15, wide: 1, goldAmp: 15, bossDmg: 15 };
    const oldCost = (k, l) => { const [, base, r0, dr] = OLD[k]; let c = base; for (let i = 0; i < l; i++) c *= r0 + dr * i; return nice(c); };
    ok('the same lines', JSON.stringify(Object.keys(M)) === JSON.stringify(Object.keys(OLD)), Object.keys(M));
    for (const k in OLD) {
      const m = M[k], omax = OLD[k][0], bad = [];
      // old levels: the same price and the same effect
      for (let l = 0; l < Math.min(omax, k === 'power' ? 37 : omax); l++) if (B.metaCost(k, l) !== oldCost(k, l)) bad.push(['cost', l, B.metaCost(k, l), oldCost(k, l)]);
      if (EFF[k]) for (let l = 0; l <= omax; l++) if (!close(m.v(l), EFF[k](l))) bad.push(['effect', l, m.v(l), EFF[k](l)]);
      ok(`${k}: old levels as in v3.29`, !bad.length, bad.slice(0, 3));
      if (k === 'power') {
        const r = [], cheaper = [];
        for (let l = 37; l < 120; l++) { r.push(B.metaCost(k, l) / B.metaCost(k, l - 1)); if (!(B.metaCost(k, l) < oldCost(k, l))) cheaper.push(l); }
        ok('power: x1.25 a level from level 36, below the old price', r.every(x => Math.abs(x - 1.25) < 0.01) && !cheaper.length, { r: [Math.min(...r), Math.max(...r)], notCheaper: cheaper.slice(0, 3) });
        continue;
      }
      ok(`${k}: new top`, m.max === NEWMAX[k], m.max);
      if (m.max === omax) continue;
      // new levels: each dearer than the one before (the first dearer than the old top), each adding less than an old level
      const costs = []; for (let l = omax - 1; l < m.max; l++) costs.push(B.metaCost(k, l));
      const rising = costs.every((c, i) => i === 0 || c > costs[i - 1]);
      let smaller = true, steps = [];
      if (EFF[k]) for (let l = omax; l < m.max; l++) { const st = k === 'amp' ? m.v(l + 1) / m.v(l) - 1 : m.v(l + 1) - m.v(l), old = k === 'amp' ? 0.15 : EFF[k](1); steps.push(+st.toFixed(4)); if (!(st > 0 && st < old - 1e-9)) smaller = false; }
      ok(`${k}: new levels dearer each step, smaller steps`, rising && smaller, { costs: costs.map(c => +c.toPrecision(3)), steps: [...new Set(steps)] });
    }
    // card boosts: 10 levels, the first five as before
    { const bad = [];
      for (const k of Object.keys(B.UPG)) {
        const base = Math.max(10000, (B.UPG[k].price || 0) / 2);
        for (let l = 0; l < 5; l++) if (B.enhCost(k, l) !== nice(base * Math.pow(5, l))) bad.push([k, l, B.enhCost(k, l)]);
        for (let l = 5; l < B.ENH_MAX; l++) if (!(B.enhCost(k, l) > B.enhCost(k, l - 1))) bad.push([k, l, 'not dearer']);
      }
      const bon = Array.from({ length: 11 }, (_, l) => +B.enhBonus(l).toFixed(4));
      ok('card boosts: old 5 levels as before, 5 more each dearer', B.ENH_MAX === 10 && B.ENH_OLD === 5 && !bad.length, bad.slice(0, 3));
      ok('card boosts: +10% a level to 5, then +5% (max +75%)', JSON.stringify(bon) === JSON.stringify([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75]), bon);
    }
    // a run reads the new levels
    { B.newRun({ amp: 5, xp: 5, balls: 10, reroll: 3, start: 0 }, 60); const a = { d: B.progressDmgMult(), xp: B.state.xpBase, balls: B.state.balls, rr: B.state.rerolls };
      B.newRun({ amp: 15, xp: 15, balls: 15, reroll: 5, start: 0 }, 60); const z = { d: B.progressDmgMult(), xp: B.state.xpBase, balls: B.state.balls, rr: B.state.rerolls };
      ok('a run uses the new levels (amp x1.05^10, xp +50%p, +5 balls, +2 rerolls)', close(z.d / a.d, Math.pow(1.05, 10)) && close(z.xp - a.xp, 0.5) && z.balls - a.balls === 5 && z.rr - a.rr === 2, { a, z }); }
    // the shop: a save at the old tops buys the first new level, and a line at its new top shows MAX
    const wait = ms => new Promise(r => setTimeout(r, ms));
    Object.assign(SV, { unlocked: 400, gold: 1e18, enh: { multi: 5 } }); Object.assign(SV.meta, { balls: 10, power: 0, xp: 5, start: 2, gold: 5, reroll: 3, bossGold: 5, amp: 5, wide: 1, goldAmp: 5, bossDmg: 5 });
    const row = k => [...document.querySelectorAll('#metaList .meta')].find(r => r.querySelector('.mn') && r.querySelector('.mn').textContent.startsWith(M[k].name));
    const tab = i => [...document.querySelectorAll('#shopTabs .stab')][i].click();
    document.getElementById('titleShop').click(); await wait(200); tab(0); await wait(50);
    for (const k of ['xp', 'balls', 'amp', 'bossDmg', 'reroll', 'start']) {
      const l0 = SV.meta[k], g0 = SV.gold, price = B.metaCost(k, l0), btn = row(k).querySelector('button.buy');
      const shown = btn.textContent, en = !btn.disabled; btn.click(); await wait(30);
      const pips = [...row(k).querySelectorAll('.pips i')].map(i => i.className);
      ok(`shop: ${k} at its old top buys level ${l0 + 1}`, en && SV.meta[k] === l0 + 1 && close(g0 - SV.gold, price) && pips.length === M[k].max && pips[l0] === 'on x x0',
        { shown, level: SV.meta[k], paid: g0 - SV.gold, price, pip: pips[l0] });
    }
    SV.meta.xp = 15; tab(1); await wait(30); tab(0); await wait(30);
    { const btn = row('xp').querySelector('button.buy'); ok('shop: xp at 15 shows MAX', btn.disabled && btn.textContent === 'MAX', btn.textContent); }
    tab(2); await wait(50);
    const tile = k => [...document.querySelectorAll('.mastery .mrow')].find(r => r.querySelector('b').textContent === B.UPG[k].name);
    { const g0 = SV.gold, price = B.enhCost('multi', 5), btn = tile('multi').querySelector('button'); btn.click(); await wait(30);
      const bars = [...tile('multi').querySelectorAll('.ep u')].map(u => u.className);
      ok('shop: a card boost at 5 buys level 6', SV.enh.multi === 6 && close(g0 - SV.gold, price) && bars.length === 10 && bars[5] === 'on x' && bars[6] === ' x', { lvl: SV.enh.multi, paid: g0 - SV.gold, price, bars: bars.slice(4, 7) }); }
    SV.enh.multi = 10; tab(0); await wait(30); tab(2); await wait(50);
    { const btn = tile('multi').querySelector('button'); ok('shop: a card boost at 10 shows MAX', btn.disabled && /MAX/.test(btn.textContent), btn.textContent); }
    // ---- v3.36: header pill, now -> next, buttons filling toward their price, hold to keep buying, owned cards as chips ----
    tab(0); await wait(40);
    { const top = document.querySelector('#shop .shopTop'), g = document.getElementById('shopGold');
      ok('v3.36: title and gold share one line', top && top.contains(document.querySelector('#shop h2')) && top.contains(g) && g.textContent === B.fmtGold(SV.gold), g.textContent); }
    { SV.meta.balls = 11; tab(1); await wait(20); tab(0); await wait(30); const nx = row('balls').querySelector('.nx');
      const want = [M.balls.desc(11), M.balls.desc(12)].map(t => t.match(/\((?:지금|now) ([^)]*)\)/)[1]);
      ok('v3.36: a line shows its value now and after the next level', nx && nx.querySelectorAll('b')[0].textContent === want[0] && nx.querySelector('b.up').textContent === want[1]
        && !row('balls').querySelector('.md').textContent.includes('(지금'), { shown: nx && nx.textContent, want }); }
    { SV.meta.xp = 15; tab(1); await wait(20); tab(0); await wait(30); const nx = row('xp').querySelector('.nx');
      ok('v3.36: a maxed line shows only its value', nx && !nx.querySelector('b.up') && nx.querySelectorAll('b').length === 1, nx && nx.textContent); }
    const power = () => row('power').querySelector('button.buy'), cost = l => B.metaCost('power', l);
    const down = el => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 })), up = () => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
    { SV.meta.power = 10; SV.gold = Math.round(cost(10) * 0.5); tab(1); await wait(20); tab(0); await wait(30);
      const b = power(), f = parseFloat(b.style.getPropertyValue('--fill'));
      ok('v3.36: a button short of gold fills with the share there (50%)', b.disabled && b.classList.contains('short') && Math.abs(f - 50) < 1 && /부족|short/.test(b.title), { f, title: b.title }); }
    { SV.meta.power = 10; SV.gold = cost(10) + cost(11) + cost(12) + cost(13); tab(1); await wait(20); tab(0); await wait(30);
      const b = power(); down(b); await wait(60); up(); b.click(); await wait(500);
      ok('v3.36: a tap buys exactly one level', SV.meta.power === 11, SV.meta.power); }
    { SV.meta.power = 20; let g = 0; for (let l = 20; l < 25; l++) g += cost(l); SV.gold = g + Math.floor(cost(25) / 2); tab(1); await wait(20); tab(0); await wait(30);
      down(power()); await wait(2200); const lv = SV.meta.power; up(); await wait(300);
      ok('v3.36: holding keeps buying until the gold runs out (5 levels)', lv === 25 && SV.meta.power === 25 && SV.gold < cost(25), { lv, gold: SV.gold, next: cost(25) }); }
    { SV.meta.power = 30; SV.gold = 1e30; tab(1); await wait(20); tab(0); await wait(30);
      down(power()); await wait(900); up(); const lv = SV.meta.power; await wait(600);
      ok('v3.36: letting go stops it at once', lv > 31 && SV.meta.power === lv, { lv, after: SV.meta.power }); }
    { SV.meta.power = 40; SV.gold = 1e30; tab(1); await wait(20); tab(0); await wait(30);
      down(power()); await wait(700); document.getElementById('metaList').dispatchEvent(new Event('scroll')); const lv = SV.meta.power; await wait(500); up();
      ok('v3.36: scrolling the list stops it too', SV.meta.power === lv && lv > 40, { lv, after: SV.meta.power }); }
    { tab(2); await wait(40); SV.enh.split = 0; SV.cards.split = true; SV.gold = 1e30; tab(0); await wait(20); tab(2); await wait(40);
      down(tile('split').querySelector('button')); await wait(2300); up(); await wait(200);
      ok('v3.36: holding a card boost buys up to its top (10)', SV.enh.split === 10, SV.enh.split); }
    { Object.assign(SV, { unlocked: 400, gold: 1e30 }); const need = Object.keys(B.UPG).filter(k => B.UPG[k].need);
      SV.cards = Object.fromEntries(need.slice(0, 2).map(k => [k, true])); tab(0); await wait(20); tab(1); await wait(40);
      const rows = [...document.querySelectorAll('#metaList .cardRow .mn')].map(e => e.textContent), chips = [...document.querySelectorAll('.ownedCards span')].map(e => e.textContent);
      ok('v3.36: cards to buy are rows, owned ones are chips below', rows.length === need.length - 2 && chips.length === 2 && chips.every(c => !rows.includes(c)) && !document.querySelector('.cardRow.owned'), { rows: rows.length, chips }); }
    return out;
  });
  let fails = 0; for (const [good, name, info] of R) { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name} ${info}`); }
  console.log(`${R.length} checks, ${fails} failed, page errors ${errs.length}`); if (errs.length) console.log(errs.slice(0, 5));
  await b.close();
})();
