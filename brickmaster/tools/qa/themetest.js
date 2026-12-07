// v3.28 theme smoke: every theme forced on a mid (g40) and a late (g150) level, random play until the run ends (at most 30 turns). Checks the grid
// stays consistent (no overlaps, inside the field, regen never above max HP) and each theme brick does its thing when it had
// the chance (drift moves, regen heals, phase toggles, nest lays). 'stageN': stage N as the plan has it (levels 1 and 4),
// for the all-out stages 10, 20, 30, 40, which must mix 6 (stage 10) or 9 themes.
// Usage: node tools/qa/themetest.js tools/qa/out/game.html [themes]
const { chromium } = require('playwright'), path = require('path');
const PAGE = process.argv[2], THS = (process.argv[3] || 'plain,bomb,slime,steel,laser,shield,chest,drift,regen,phase,nest,bomb+chest,slime+drift,stage10,stage20,stage30,stage40').split(',');
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('brickmaster.save.v1', JSON.stringify({ layout: 2, gold: 0, unlocked: 200, tips: { line: 5 }, settings: { sound: false, vibe: false, lang: 'ko' } })); });
  await p.goto('file://' + path.resolve(PAGE)); await p.waitForTimeout(600);
  let fails = 0;
  const stageN = th => th.startsWith('stage') ? +th.slice(5) : 0;
  for (const th of THS) for (const g of stageN(th) ? [5 * stageN(th) - 5, 5 * stageN(th) - 2] : [40, 150]) {
    const r = await p.evaluate(([th, g]) => {
      const B = window.__bm; B.BAL.theme = th.startsWith('stage') ? '' : th; B.newRun(null, g); const S = B.state, G = B.geo;
      const out = { th, g, kinds: {}, moved: 0, healed: 0, toggled: 0, chicks: 0, bad: [], turns: 0, shieldRows: 0, opp: { drift: 0, regen: 0, phase: 0, nest: 0 } };
      for (const br of S.bricks) for (const k of ['drift', 'regen', 'phase', 'nest', 'armor']) if (br[k]) out.kinds[k] = (out.kinds[k] || 0) + 1;
      for (const br of S.bricks) if (['bomb', 'slime', 'steel', 'chest', 'lzh', 'lzv'].includes(br.type)) out.kinds[br.type] = (out.kinds[br.type] || 0) + 1;
      let t = 0;
      while (S.turn < 32 && t++ < 400000 && S.phase !== 'over' && S.phase !== 'dying' && !S.cleared) {
        if (S.phase === 'aim') {
          const before = new Map(S.bricks.filter(x => !x.dead).map(x => [x.id, { r: x.r, c: x.c, hp: x.hp, f: x.faded }]));
          const turn0 = S.turn;
          for (const x of S.bricks) if (!x.dead) { if (x.drift) out.opp.drift++; if (x.phase) out.opp.phase++; if (x.nest) out.opp.nest++; }
          B.shoot(-Math.PI / 2 + (Math.random() - 0.5) * 2.4);
          while (S.phase !== 'aim' && S.phase !== 'levelup' && S.phase !== 'over' && S.phase !== 'dying' && !S.cleared && t++ < 400000) B.tick(2, 1 / 30);
          while (S.phase === 'levelup') B.pick(0);
          if (S.turn === turn0 + 1 || S.turn > turn0) {
            out.turns++;
            for (const x of S.bricks) { if (x.dead) continue; const o = before.get(x.id);
              if (!o) { if (x.chick) out.chicks++; continue; }
              if (x.drift && (o.r !== x.r - 1 || o.c !== x.c) && (o.r !== x.r || o.c !== x.c)) out.moved++;
              if (x.regen && o.hp < x.maxHp - 1e-9 && x.hitTurn !== S.turn - 1) out.opp.regen++;
              if (x.regen && x.hp > o.hp + 1e-9) out.healed++;
              if (x.phase && x.faded !== o.f) out.toggled++; }
          }
        } else B.tick(2, 1 / 30);
        // invariants: every live brick sits in its grid cells, no two bricks share a cell, inside the field
        const seen = new Map();
        for (const x of S.bricks) { if (x.dead || x.r < 0 || x.r >= G.ROWS) continue;
          for (let k = 0; k < x.span; k++) { const key = x.r * 7 + x.c + k; if (seen.has(key) && out.bad.length < 5) out.bad.push('overlap ' + x.id + '/' + seen.get(key) + ' @' + x.r + ',' + (x.c + k)); seen.set(key, x.id); }
          if (x.c < 0 || x.c + x.span > 7) out.bad.push('outside ' + x.id);
          if (Number.isNaN(x.hp) || x.hp > x.maxHp * 1.0001 + 1e-6 && x.regen) out.bad.push('hp ' + x.id + ' ' + x.hp + '/' + x.maxHp); }
        if (out.bad.length) break;
      }
      out.phase = S.phase; out.turn = S.turn; out.left = S.bricks.filter(x => !x.dead).length; out.themes = B.stg.themes; out.all = B.stg.all;
      return out;
    }, [th, g]);
    const keys = stageN(th) ? r.themes : th.split('+'), need = { drift: 'moved', regen: 'healed', phase: 'toggled', nest: 'chicks' };
    if (stageN(th) % 10 === 0 && stageN(th) && (!r.all || r.themes.length !== (stageN(th) === 10 ? 6 : 9))) r.bad.push('all-out ' + r.all + ' ' + r.themes.join('+'));
    // a stage's borrowed themes are few, and a nest in a full field has no free cell to lay in: there, ten chances at least
    const ok = !r.bad.length && keys.every(k => !need[k] || (r.opp[k] || 0) < (stageN(th) ? 10 : 1) || r[need[k]] > 0);
    if (!ok) fails++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${th.padEnd(12)} g${g} turns ${r.turns} kinds ${JSON.stringify(r.kinds)} moved ${r.moved} healed ${r.healed} toggled ${r.toggled} chicks ${r.chicks} opp ${JSON.stringify(r.opp)} ${r.bad.join(' | ')}`);
  }
  console.log(`${THS.length * 2} runs, ${fails} failed, page errors ${errs.length}`); if (errs.length) console.log(errs.slice(0, 5));
  await b.close();
})();
