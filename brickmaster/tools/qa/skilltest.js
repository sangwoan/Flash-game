// Skill card checks: each card's effect measured in the real game code (instrumented test page) against
// what the card says. Usage: node skilltest.js page.html [--json out.json]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const PAGE = process.argv[2], JS = process.argv.indexOf('--json') > 0 ? process.argv[process.argv.indexOf('--json') + 1] : null;
const BALARG = process.argv.indexOf('--bal') > 0 ? process.argv[process.argv.indexOf('--bal') + 1] : '', QUIET = process.argv.includes('--quiet'); // --bal '<json>': BAL overrides before the checks
(async () => {
  const br = await chromium.launch(); const p = await br.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => {
    let a = 12345; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    localStorage.setItem('brickmaster.save.v1', JSON.stringify({ layout: 2, gold: 0, unlocked: 60, settings: { sound: false, vibe: false, lang: 'ko' } }));
  });
  await p.goto('file://' + path.resolve(PAGE)); await p.waitForTimeout(500);
  const res = await p.evaluate((BALJ) => {
    const T = window.__t, B = window.__bm, G = T.geo, BAL = T.BAL, R = [], DESC = {};
    if (BALJ) Object.assign(BAL, JSON.parse(BALJ));
    const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
    const f = x => typeof x === 'number' ? (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 1 ? x.toFixed(3).replace(/\.?0+$/, '') : x.toFixed(4).replace(/\.?0+$/, '')) : String(x);
    const ok = (skill, what, expect, got, pass) => R.push({ skill, what, expect: String(expect), got: String(got), ok: !!pass });
    const SP = BAL.ballSpeed;
    function fresh(lv = {}, g = 40) {
      const SV = B.save; SV.mastery = {}; SV.enh = {}; SV.stars = {}; SV.spec = 'balance'; SV.tips = SV.tips || {}; for (const k in B.META) SV.meta[k] = 0;
      B.newRun(null, g); const S = T.S;
      S.bricks = []; T.rebuildGrid(); S.movers = []; S.blasts = []; S.pendingLevels = 0; S.phase = 'aim'; S.xpNeed = 1e18; S.bossTurns = null; S.nextBossTurn = 1e9;
      for (const k in lv) for (let i = 0; i < lv[k]; i++) B.give(k);
      window.__log = []; window.__hits = []; window.__ev = [];
      return S;
    }
    const brick = (r, c, hp, o = {}) => T.addBrick(Object.assign({ c, r, span: 1, type: 'n', hp }, o), false);
    const ball = (x, y, vx, vy, o = {}) => Object.assign(T.mkBall(x, y, vx, vy, false), o);
    const cx = b => b.X + b.Wd / 2, cy = b => b.Y + b.Ht / 2;
    function fly(bl, max = 6000) { const n0 = window.__hits.length; for (let i = 0; i < max && bl.alive; i++) { T.moveBall(bl, 1 / 240); if (window.__hits.length > n0) return window.__hits[n0]; } return null; }
    const dmgOn = (id, src) => window.__log.filter(e => e.id === id && (!src || e.src === src)).reduce((a, e) => a + e.d, 0);
    const resetLogs = () => { window.__log = []; window.__hits = []; window.__ev = []; };
    const fresh0 = fresh();
    ok('공통', '숙련도·강화 없을 때 카드 배율 mf', 'all 1', Object.entries(T.S.mf).filter(([k, v]) => v !== 1).map(([k, v]) => k + '=' + v).join(',') || 'all 1', Object.values(T.S.mf).every(v => v === 1));
    ok('공통', '테스트 레벨(9-1)에 강철판·보스 면 규칙', 'faces on', T.STG.faces ? 'faces on' : 'off', !!T.STG.faces);
    for (const k in T.UPG) { DESC[k] = []; for (let n = 1; n <= Math.min(T.UPG[k].max, 5); n++) { try { DESC[k].push(T.UPG[k].desc(n)); } catch (e) { DESC[k].push('ERR ' + e); } } }

    // ---------- 헤드샷 ----------
    for (const n of [0, 1, 2, 3]) {
      let S = fresh({ headshot: n }); const m = n ? 1 + BAL.headK * (n + 1) : 1;
      ok('헤드샷', `Lv${n} topMul()`, f(m), f(T.topMul()), near(T.topMul(), m));
      const b0 = brick(8, 3, 1e15), x = cx(b0);
      let h = fly(ball(x, b0.Y - 30, 0, SP));
      ok('헤드샷', `Lv${n} 위에서 수직으로 내려찍기`, `윗면, ×${f(m)}`, h ? `${['옆', '윗면', '아랫면'][h.face]}, ×${f(h.d / S.dmg)}` : 'no hit', h && h.face === 1 && h.head === (n > 0) && near(h.d, S.dmg * m));
      h = fly(ball(x, b0.Y + b0.Ht + 30, 0, -SP));
      ok('헤드샷', `Lv${n} 아래에서 올려치기`, '아랫면, ×1', h ? `${['옆', '윗면', '아랫면'][h.face]}, ×${f(h.d / S.dmg)}` : 'no hit', h && h.face === 2 && !h.head && near(h.d, S.dmg));
      h = fly(ball(b0.X - 12, cy(b0) - 4, SP * 0.8, SP * 0.6));
      ok('헤드샷', `Lv${n} 내려오며 옆면`, `옆, ×${f(m)}`, h ? `${['옆', '윗면', '아랫면'][h.face]}, ×${f(h.d / S.dmg)}` : 'no hit', h && h.face === 0 && h.head === (n > 0) && near(h.d, S.dmg * m));
      h = fly(ball(b0.X - 12, cy(b0) + 4, SP * 0.8, -SP * 0.6));
      ok('헤드샷', `Lv${n} 올라가며 옆면`, '옆, ×1', h ? `${['옆', '윗면', '아랫면'][h.face]}, ×${f(h.d / S.dmg)}` : 'no hit', h && h.face === 0 && !h.head && near(h.d, S.dmg));
      // shield brick (plate below) and a boss (faces)
      S = fresh({ headshot: n }); const sb = brick(8, 3, 1e15, { armor: true });
      h = fly(ball(cx(sb), sb.Y - 30, 0, SP));
      ok('헤드샷', `Lv${n} 강철판 벽돌 위`, `×${f(m)}`, h ? `×${f(h.d / S.dmg)}${h.plated ? ' 판' : ''}` : 'no hit', h && h.face === 1 && !h.plated && near(h.d, S.dmg * m));
      h = fly(ball(cx(sb), sb.Y + sb.Ht + 30, 0, -SP));
      ok('헤드샷', `Lv${n} 강철판 벽돌 아래`, `×${f(BAL.shieldBelow)} 판`, h ? `×${f(h.d / S.dmg)}${h.plated ? ' 판' : ''}` : 'no hit', h && h.face === 2 && h.plated && !h.head && near(h.d, S.dmg * BAL.shieldBelow));
      S = fresh({ headshot: n }); const bo = brick(6, 2, 1e15, { span: 3, type: 'boss', rank: 'plain', chapter: 1 });
      h = fly(ball(cx(bo), bo.Y - 30, 0, SP));
      ok('헤드샷', `Lv${n} 보스 위`, `×${f(BAL.bossTop * m)}`, h ? `×${f(h.d / S.dmg)}` : 'no hit', h && h.face === 1 && near(h.d, S.dmg * BAL.bossTop * m));
      h = fly(ball(cx(bo), bo.Y + bo.Ht + 30, 0, -SP));
      ok('헤드샷', `Lv${n} 보스 아래`, `×${f(BAL.bossBelow)}`, h ? `×${f(h.d / S.dmg)}` : 'no hit', h && h.face === 2 && near(h.d, S.dmg * BAL.bossBelow));
      h = fly(ball(bo.X - 12, cy(bo) - 4, SP * 0.8, SP * 0.6));
      ok('헤드샷', `Lv${n} 보스 옆, 내려오며`, `×${f(BAL.bossSide * m)}`, h ? `×${f(h.d / S.dmg)}` : 'no hit', h && h.face === 0 && near(h.d, S.dmg * BAL.bossSide * m));
      if (!n) continue;
      // the rest drops down the column: 0.5 + 0.6 break, then a big brick past an empty row takes what is left
      S = fresh({ headshot: n }); const a = brick(5, 3, 0.5 * S.dmg), b2 = brick(6, 3, 0.6 * S.dmg), c2 = brick(8, 3, 1e15);
      fly(ball(cx(a), a.Y - 30, 0, SP));
      const da = dmgOn(a.id, 'ball') / S.dmg, db = dmgOn(b2.id, 'drop') / S.dmg, dc = dmgOn(c2.id, 'drop') / S.dmg;
      ok('헤드샷', `Lv${n} 부순 뒤 남은 피해가 아래로 (빈 줄 건너뜀)`, `${f(m)} → ${f(m - 0.5)} → ${f(m - 1.1)}`, `${f(da)} → ${f(db)} → ${f(dc)}`, near(da, m) && near(db, m - 0.5) && near(dc, m - 1.1) && a.dead && b2.dead && !c2.dead);
      S = fresh({ headshot: n }); const a3 = brick(5, 3, 0.1 * S.dmg), w3 = brick(6, 3, 1, { type: 'wall' }), u3 = brick(7, 3, 1e15);
      fly(ball(cx(a3), a3.Y - 30, 0, SP));
      ok('헤드샷', `Lv${n} 아래 벽(트릭 벽)에서 멈춤`, '0', f(dmgOn(u3.id)), a3.dead && dmgOn(u3.id) === 0);
      S = fresh({ headshot: n }); const top = brick(2, 3, 0.01 * S.dmg), col = []; for (let r = 3; r < 12; r++) col.push(brick(r, 3, 0.01 * S.dmg));
      fly(ball(cx(top), top.Y - 30, 0, SP));
      const drops = window.__log.filter(e => e.src === 'drop').length;
      ok('헤드샷', `Lv${n} 아래로 최대 6개`, '6', drops, drops === 6);
      S = fresh({ headshot: n, pierce: 1 }); S.pierce = 1; const pb = brick(8, 3, 1e15);
      h = fly(ball(cx(pb), pb.Y - 30, 0, SP));
      ok('헤드샷', `Lv${n} 관통하며 위에서`, `관통, ×${f(m)}`, h ? `${h.pierce ? '관통' : '튕김'}, ×${f(h.d / S.dmg)}` : 'no hit', h && h.pierce && h.head && near(h.d, S.dmg * m));
      S = fresh({ headshot: n, iron: 1 }); const ib = brick(8, 3, 1e15), il = brick(8, 2, 1e15), ir = brick(8, 4, 1e15);
      h = fly(ball(cx(ib), ib.Y - 40, 0, SP, { iron: true, r: T.IRON_R }));
      ok('헤드샷', `Lv${n} 철구로 위에서 (철구 ×${T.ironMul(1)})`, `×${f(T.ironMul(1) * m)}, 옆 벽돌 ×${f(T.ironMul(1) * m * T.IRON_SPLASH)}`, h ? `×${f(h.d / S.dmg)}, 옆 ×${f(dmgOn(il.id, 'ironSplash') / S.dmg)}` : 'no hit',
        h && near(h.d, S.dmg * T.ironMul(1) * m) && near(dmgOn(il.id, 'ironSplash'), S.dmg * T.ironMul(1) * m * T.IRON_SPLASH));
    }
    // ---------- 치명타 ----------
    for (let n = 1; n <= 4; n++) {
      const S = fresh({ crit: n }), b0 = brick(8, 3, 1e18), N = 6000; let c = 0, cd = true, nd = true;
      for (let i = 0; i < N; i++) { const h0 = window.__hits.length; T.hitBrick(b0, ball(cx(b0), b0.Y + b0.Ht + 5, 0, -SP, { face: 2 })); const h = window.__hits[h0]; if (h.crit) { c++; cd = cd && near(h.d, 4 * S.dmg); } else nd = nd && near(h.d, S.dmg); }
      const pE = 0.17 * n, sd = Math.sqrt(pE * (1 - pE) / N);
      ok('치명타', `Lv${n} 확률 (${N}번)`, `${(pE * 100).toFixed(0)}%`, `${(c / N * 100).toFixed(1)}%`, Math.abs(c / N - pE) < 4 * sd);
      ok('치명타', `Lv${n} 피해`, '×4 / 아니면 ×1', cd && nd ? '×4 / ×1' : 'mismatch', cd && nd);
    }
    // ---------- 관통 ----------
    for (let n = 1; n <= 4; n++) {
      let S = fresh({ pierce: n }); const b0 = brick(8, 3, 1e18), N = 4000; let pc = 0, keep = true;
      for (let i = 0; i < N; i++) { const bl = ball(cx(b0), b0.Y + b0.Ht + 20, 0, -SP); const h = fly(bl, 400); if (h && h.pierce) { pc++; keep = keep && bl.vy < 0 && near(h.d, S.dmg); } }
      const pE = BAL.pierceK * n, sd = Math.sqrt(pE * (1 - pE) / N);
      ok('관통', `Lv${n} 뚫고 지나갈 확률 (${N}번)`, `${(pE * 100).toFixed(0)}%`, `${(pc / N * 100).toFixed(1)}%`, Math.abs(pc / N - pE) < 4 * sd);
      ok('관통', `Lv${n} 뚫어도 그 벽돌에 피해, 공은 그대로 진행`, 'yes', keep ? 'yes' : 'no', keep);
      S = fresh({ pierce: n, iron: 1 }); S.pierce = 1; const b1 = brick(8, 3, 1e18); const h = fly(ball(cx(b1), b1.Y + b1.Ht + 20, 0, -SP, { iron: true, r: T.IRON_R }));
      if (n === 1) ok('관통', '철구는 관통하지 않음', '튕김', h ? (h.pierce ? '관통' : '튕김') : 'no hit', h && !h.pierce);
    }
    // ---------- 분열 ----------
    for (let n = 1; n <= 4; n++) {
      const S = fresh({ split: n }), b0 = brick(8, 3, 1e18); const bl = ball(cx(b0), b0.Y + b0.Ht + 5, 30, -SP, { face: 2 });
      const m0 = S.movers.length; T.hitBrick(b0, bl); const kids = S.movers.slice(m0);
      ok('분열', `Lv${n} 첫 타격에 갈래 수`, `${n + 1}갈래 (새 공 ${n}개)`, `${kids.length + 1}갈래`, kids.length === n && kids.every(k => k.splitKid && k.temp));
      resetLogs(); T.hitBrick(b0, kids[0]); const kh = window.__hits[0];
      ok('분열', `Lv${n} 갈라진 공 피해`, '×0.5', `×${f(kh.d / S.dmg)}`, near(kh.d, S.dmg * 0.5));
      const m1 = S.movers.length; T.hitBrick(b0, kids[0]); T.hitBrick(b0, bl); const tw = ball(cx(b0), b0.Y + b0.Ht + 5, 0, -SP, { twin: true, temp: true }); T.hitBrick(b0, tw);
      ok('분열', `Lv${n} 다시 갈라지지 않음 (갈라진 공, 원래 공 두 번째, 거울 공)`, '0개', `${S.movers.length - m1}개`, S.movers.length === m1);
    }
    // ---------- 폭주 ----------
    for (let n = 1; n <= 4; n++) {
      const S = fresh({ rush: n }), b0 = brick(8, 3, 1e18), bl = ball(cx(b0), b0.Y + b0.Ht + 5, 0, -SP, { face: 2 }); let good = true, ms = [];
      for (let k = 0; k < 24; k++) { resetLogs(); T.hitBrick(b0, bl); const m = window.__hits[0].d / S.dmg; ms.push(m); good = good && near(m, 1 + Math.min(k, BAL.rushCap) * BAL.rushK * n); }
      ok('폭주', `Lv${n} 맞힐 때마다 그 공 피해 +${Math.round(BAL.rushK * 100 * n)}% (${BAL.rushCap}번까지)`, `1, ${f(1 + BAL.rushK * n)}, ${f(1 + 2 * BAL.rushK * n)} … 최대 ${f(1 + BAL.rushCap * BAL.rushK * n)}`, `${ms.slice(0, 3).map(f).join(', ')} … ${f(ms[23])}`, good);
      const v = Math.hypot(bl.vx, bl.vy) / SP;
      ok('폭주', `Lv${n} 속도도 빨라짐 (기본의 1.6배 근처에서 멈춤)`, '1.6~1.65배', `${v.toFixed(3)}배`, v >= 1.6 && v < 1.65);
    }
    // ---------- 철구 ----------
    for (let n = 1; n <= 3; n++) {
      let S = fresh({ iron: n }); const b0 = brick(8, 3, 1e18), nb = [brick(8, 2, 1e18), brick(8, 4, 1e18), brick(7, 3, 1e18), brick(9, 3, 1e18)], dg = [brick(7, 2, 1e18), brick(9, 4, 1e18)];
      T.hitBrick(b0, ball(cx(b0), b0.Y + b0.Ht + 5, 0, -SP, { face: 2, iron: true }));
      const d = window.__hits[0].d / S.dmg, sp4 = nb.map(o => dmgOn(o.id, 'ironSplash') / S.dmg), spd = dg.map(o => dmgOn(o.id, 'ironSplash') / S.dmg);
      ok('철구', `Lv${n} 맞힌 벽돌 피해`, `×${T.ironMul(n)}`, `×${f(d)}`, near(d, T.ironMul(n)));
      ok('철구', `Lv${n} 주변 벽돌 (그 절반, ${n >= 2 ? '대각선 포함' : '상하좌우'})`, `상하좌우 ×${f(T.ironMul(n) / 2)}, 대각선 ${n >= 2 ? '×' + f(T.ironMul(n) / 2) : '0'}`, `상하좌우 ×${sp4.map(f).join('/')}, 대각선 ${spd.map(f).join('/')}`,
        sp4.every(x => near(x, T.ironMul(n) / 2)) && spd.every(x => near(x, n >= 2 ? T.ironMul(n) / 2 : 0)));
      S = fresh({ iron: n }); brick(2, 0, 1e18); S.balls = 10; resetLogs(); B.shoot(-Math.PI / 2 + 0.35);
      for (let i = 0; i < 3000 && S.toFire > 0; i++) B.tick(1, 1 / 60);
      const shots = window.__ev.filter(e => e.k === 'shot'), irons = shots.filter(e => e.iron).length, firstIron = shots.findIndex(e => e.iron);
      ok('철구', `Lv${n} 한 턴에 쇠공 수`, `${n >= 3 ? 2 : 1}개 (처음 공부터)`, `${irons}개 (${firstIron + 1}번째부터)`, irons === (n >= 3 ? 2 : 1) && firstIron === 0);
      if (BAL.ironPer) { S = fresh({ iron: n }); brick(2, 0, 1e18); S.balls = 2 * BAL.ironPer + 1; resetLogs(); B.shoot(-Math.PI / 2 + 0.35);
        for (let i = 0; i < 30000 && S.toFire > 0; i++) B.tick(1, 1 / 60);
        const sh2 = window.__ev.filter(e => e.k === 'shot'), ir2 = sh2.filter(e => e.iron).length, k = (n >= 3 ? 2 : 1) * 3;
        ok('철구', `Lv${n} 공 ${S.balls}개면 쇠공 수 (공 ${BAL.ironPer}개마다 ${n >= 3 ? 2 : 1}개)`, `${k}개 (처음 공부터)`, `${ir2}개 (${sh2.findIndex(e => e.iron) + 1}번째부터)`, ir2 === k && sh2.findIndex(e => e.iron) === 0); }
    }
    // ---------- 화염탄 ----------
    for (let n = 1; n <= 5; n++) {
      let S = fresh({ fire: n }); const hp0 = 3 * S.dmg; const b0 = brick(8, 3, hp0); b0.hp = 0.5 * S.dmg;
      const around = []; for (let r = 5; r <= 11; r++) for (let c = 0; c < 7; c++) if (r !== 8 || c !== 3) around.push(brick(r, c, 1e18));
      T.hitBrick(b0, ball(cx(b0), b0.Y + b0.Ht + 5, 0, -SP, { face: 2 })); T.processBlasts(1);
      const bl = window.__ev.find(e => e.k === 'blast' && e.kind === 'fire'), want = T.FIRE_K(n) + 3 * T.FIRE_HP(n);
      const hit = around.filter(o => dmgOn(o.id, 'fire') > 0), each = hit.length ? dmgOn(hit[0].id, 'fire') / S.dmg : 0;
      ok('화염탄', `Lv${n} 부수면 폭발 (공격력 ×${T.FIRE_K(n)} + 원래 체력의 ${Math.round(T.FIRE_HP(n) * 100)}%)`, `×${f(want)} (체력 3배짜리 벽돌)`, bl ? `×${f(bl.dmg / S.dmg)}, 맞은 벽돌마다 ×${f(each)}` : 'no blast', bl && near(bl.dmg, want * S.dmg) && near(each, want));
      { const radE = G.CW * T.fireRad(n), inR = o => { const dx = Math.max(o.X - bl.x, 0, bl.x - (o.X + o.Wd)), dy = Math.max(o.Y - bl.y, 0, bl.y - (o.Y + o.Ht)); return dx * dx + dy * dy <= (radE * 0.55) ** 2; };
        const nE = bl ? around.filter(inR).length : -1;
        ok('화염탄', `Lv${n} 폭발 범위 (반지름 ${f(T.fireRad(n))}칸)`, `${nE}칸${n === 1 && BAL.fireRad0 === 1.2 ? ' (주변 8칸)' : ''}`, `${hit.length}칸`, bl && near(bl.rad, radE) && hit.length === nE && (n > 1 || BAL.fireRad0 !== 1.2 || nE === 8)); }
      S = fresh({ fire: n }); const bo = brick(4, 2, 1e18, { span: 3, type: 'boss', rank: 'plain', chapter: 1 }); let blasts = 0;
      for (let i = 0; i < 9; i++) { T.hitBrick(bo, ball(bo.X - 4, cy(bo), SP, 0, { face: 0 })); T.processBlasts(1); }
      const bb = window.__ev.filter(e => e.k === 'blast' && e.kind === 'fire');
      ok('화염탄', `Lv${n} 보스 3번 맞힐 때마다 (9번)`, `3번, ×${T.FIRE_K(n)}`, `${bb.length}번, ×${bb.length ? f(bb[0].dmg / S.dmg) : '-'}`, bb.length === 3 && near(bb[0].dmg, T.FIRE_K(n) * S.dmg));
    }
    // ---------- 연쇄 번개 ----------
    for (let n = 1; n <= 5; n++) {
      const S = fresh({ chain: n }); const b0 = brick(8, 3, 1e18); const others = []; for (let r = 6; r <= 10; r++) for (let c = 1; c <= 5; c++) if (r !== 8 || c !== 3) others.push(brick(r, c, 1000 * S.dmg));
      S.hits = 0; const H = 24; for (let i = 0; i < H; i++) T.hitBrick(b0, ball(cx(b0), b0.Y + b0.Ht + 5, 0, -SP, { face: 2 }));
      const zs = window.__ev.filter(e => e.k === 'zap'), every = T.zapEvery(n);
      const z0 = zs[0], d0 = z0 ? z0.ids.map(id => window.__log.filter(e => e.id === id && e.src === 'zap')[0].d / S.dmg) : [];
      const dist = o => Math.hypot(cx(o) - cx(b0), cy(o) - cy(b0)), sorted = others.slice().sort((a, b) => dist(a) - dist(b)), nth = dist(sorted[n]);
      const nearest = z0 && z0.ids.every(id => dist(others.find(o => o.id === id)) <= nth + 1e-9);
      const zw = BAL.zapK + BAL.zapHp * 1000;
      ok('연쇄 번개', `Lv${n} ${every}번 맞힐 때마다 (24번)`, `${Math.floor(H / every)}번, 가까운 ${n + 1}개, 각 ×${f(zw)} (×${BAL.zapK} + 체력 1000배 벽돌의 ${+(BAL.zapHp * 100).toFixed(3)}%)`, `${zs.length}번, ${z0 ? z0.ids.length : 0}개, ×${d0.length ? f(d0[0]) : '-'}`,
        zs.length === Math.floor(H / every) && z0 && z0.ids.length === n + 1 && d0.every(x => near(x, zw)) && nearest);
      if (n === 1) { const S2 = fresh({ chain: 1 }); const a0 = brick(8, 3, 1e18), bo = brick(9, 2, 1e9 * S2.dmg, { span: 3, type: 'boss', rank: 'plain', chapter: 1 }); resetLogs(); T.zap(a0);
        const dz = dmgOn(bo.id, 'zap') / S2.dmg, zb = BAL.zapK + (BAL.hpBossRef ? BAL.zapHp * T.brickHp(S2.turn) / S2.dmg : 0); ok('연쇄 번개', BAL.hpBossRef ? '보스는 이번 턴 일반 벽돌 체력 기준' : '보스는 체력 몫 없이 공격력 배수만', `×${f(zb)}`, `×${f(dz)}`, near(dz, zb)); }
    }
    // ---------- 부식 ----------
    for (let n = 1; n <= 4; n++) {
      const S = fresh({ acid: n }); const b0 = brick(8, 3, 1000 * S.dmg);
      for (let i = 0; i < 5; i++) T.hitBrick(b0, ball(cx(b0), b0.Y + b0.Ht + 5, 0, -SP, { face: 2 }));
      const st = b0.acid; resetLogs(); T.startAcid(); for (let i = 0; i < 600 && S.acidSeq; i++) T.acidStep(1 / 60);
      const d = dmgOn(b0.id, 'acid') / S.dmg;
      ok('부식', `Lv${n} 맞힐 때마다 ${n}씩 (5번)`, `${5 * n}`, `${st}`, st === 5 * n);
      const aw = 5 * n * (BAL.acidK + BAL.acidHp * 1000);
      ok('부식', `Lv${n} 턴 끝 피해 (부식 1마다 ×${BAL.acidK} + 체력의 ${+(BAL.acidHp * 100).toFixed(3)}%, 체력 1000배 벽돌), 그 뒤 절반`, `×${f(aw)}, 남은 부식 ${Math.floor(5 * n / 2)}`, `×${f(d)}, 남은 부식 ${b0.acid}`, near(d, aw) && b0.acid === Math.floor(5 * n / 2));
      if (n === 1) { const S2 = fresh({ acid: 1 }); const bo = brick(4, 2, 1e9 * S2.dmg, { span: 3, type: 'boss', rank: 'plain', chapter: 1, acid: 10 }); resetLogs(); T.startAcid(); for (let i = 0; i < 600 && S2.acidSeq; i++) T.acidStep(1 / 60);
        const db = dmgOn(bo.id, 'acid') / S2.dmg, ab = 10 * (BAL.acidK + (BAL.hpBossRef ? BAL.acidHp * T.brickHp(S2.turn) / S2.dmg : 0)); ok('부식', BAL.hpBossRef ? '보스는 이번 턴 일반 벽돌 체력 기준 (부식 10)' : '보스는 체력 몫 없이 (부식 10)', `×${f(ab)}`, `×${f(db)}`, near(db, ab)); }
    }
    const acidTimes = [];
    for (const k of [1, 5, 10, 15, 20, 30, 40, 60]) {
      const S = fresh({ acid: 1 }); const bs = []; for (let i = 0; i < k; i++) bs.push(brick(2 + Math.floor(i / 7), i % 7, 1e18, { acid: 2 }));
      T.startAcid(); let t = 0; while (S.acidSeq && t < 10) { T.acidStep(1 / 240); t += 1 / 240; }
      acidTimes.push({ n: k, t: +t.toFixed(3) });
    }
    // ---------- 서리 ----------
    for (let n = 1; n <= 4; n++) {
      const S = fresh({ frost: n }), b0 = brick(8, 3, 1e18), m = 1 + BAL.frostK * n, hit = () => { resetLogs(); T.hitBrick(b0, ball(cx(b0), b0.Y + b0.Ht + 5, 0, -SP, { face: 2 })); return window.__hits[0].d / S.dmg; };
      const firstLog = () => window.__log[0].d / S.dmg;
      hit(); const d1 = firstLog(); hit(); const d2 = firstLog();
      resetLogs(); window.__src = 'zap'; T.dealDamage(b0, S.dmg, false); window.__src = null; const dz = window.__log[0].d / S.dmg;
      S.turn++; hit(); const d3 = firstLog(); S.turn += 2; resetLogs(); T.dealDamage(b0, S.dmg, false); const d4 = window.__log[0].d / S.dmg;
      ok('서리', `Lv${n} 받는 피해 +${Math.round(BAL.frostK * 100 * n)}% (첫 타격 ×1, 다음부터, 번개·폭발도)`, `×1, ×${f(m)}, 번개 ×${f(m)}`, `×${f(d1)}, ×${f(d2)}, 번개 ×${f(dz)}`, near(d1, 1) && near(d2, m) && near(dz, m));
      ok('서리', `Lv${n} 이번 턴과 다음 턴까지 (그다음 턴엔 풀림)`, `다음 턴 ×${f(m)}, 2턴 뒤 ×1`, `×${f(d3)}, ×${f(d4)}`, near(d3, m) && near(d4, 1));
    }
    // ---------- 운석 ----------
    for (let n = 1; n <= 4; n++) {
      const S = fresh({ meteor: n }); const all = []; for (let r = 3; r <= 9; r++) for (let c = 0; c < 7; c++) all.push(brick(r, c, 1000 * S.dmg));
      T.meteors(); const ms = window.__ev.filter(e => e.k === 'meteor'); T.processBlasts(5);
      const tg = ms.map(e => all.find(o => o.id === e.id)), low = tg.every(o => o.r === 9), got = tg.map(o => dmgOn(o.id, 'meteor') / S.dmg);
      const mw = BAL.meteorK + BAL.meteorHp * 1000;
      ok('운석', `Lv${n} 발사마다 가장 아래 벽돌 ${n + 2}개에 ×${BAL.meteorK} + 체력의 ${+(BAL.meteorHp * 100).toFixed(2)}% (체력 1000배 벽돌)`, `${n + 2}개, 맨 아랫줄, ×${f(mw)} 이상`, `${ms.length}개, ${low ? '맨 아랫줄' : '다른 줄 섞임'}, 최소 ×${f(Math.min(...got))}`, ms.length === n + 2 && low && got.every(x => x >= mw - 1e-6));
      if (n === 1) { const S2 = fresh({ meteor: 1 }); const bo = brick(9, 2, 1e9 * S2.dmg, { span: 3, type: 'boss', rank: 'plain', chapter: 1 }); resetLogs(); T.meteors(); T.processBlasts(5);
        const mb = BAL.meteorK + (BAL.hpBossRef ? BAL.meteorHp * T.brickHp(S2.turn) / S2.dmg : 0), db = dmgOn(bo.id, 'meteor') / S2.dmg, k = Math.round(db / mb); ok('운석', BAL.hpBossRef ? '보스는 이번 턴 일반 벽돌 체력 기준' : '보스는 체력 몫 없이', `×${f(mb)}의 배수`, `×${f(db)}`, k >= 1 && near(db, k * mb)); }
      const splash = all.filter(o => !ms.some(e => e.id === o.id) && dmgOn(o.id, 'meteor') > 0).length;
      if (n === 1) ok('운석', 'Lv1 운석 하나가 주변도 때림 (참고)', '카드에 없음', `주변 ${splash}칸도 ×10`, true);
    }
    // ---------- 블랙홀 ----------
    for (let n = 1; n <= 3; n++) {
      const S = fresh({ void: n }); const lowSet = []; for (let r = 10; r <= 13; r++) for (let c = 0; c < 7; c++) if ((r + c) % 3) lowSet.push(brick(r, c, 1000 * S.dmg));
      const dense = []; for (let r = 11; r <= 12; r++) for (let c = 4; c <= 6; c++) if (!T.grid[r * 7 + c]) dense.push(brick(r, c, 1000 * S.dmg));
      const high = []; for (let r = 2; r <= 4; r++) for (let c = 0; c < 7; c++) high.push(brick(r, c, 1e18));
      T.voidBlast(); const v = window.__ev.find(e => e.k === 'void'); T.processBlasts(5); const bl = window.__ev.find(e => e.k === 'blast' && e.kind === 'void');
      const vk = BAL.voidK0 + BAL.voidK * n, vh = BAL.voidHp0 + BAL.voidHpK * n, vw = vk + vh * 1000, hitV = lowSet.concat(dense).filter(o => dmgOn(o.id, 'void') > 0), each = hitV.map(o => dmgOn(o.id, 'void') / S.dmg);
      ok('블랙홀', `Lv${n} 아래 4줄 중 가장 몰린 곳에 ×${vk} + 체력의 ${Math.round(vh * 100)}%`, `아래 4줄, 맞은 벽돌마다 ×${f(vw)} (체력 1000배)`, v ? `${v.r}행(${v.r >= 10 ? '아래 4줄' : '위쪽'}), 이웃 ${v.n}, 폭발 ×${bl ? f(bl.dmg / S.dmg) : '-'}, ${hitV.length}개 ×${each.length ? f(Math.min(...each)) + '~' + f(Math.max(...each)) : '-'}` : 'none',
        v && v.r >= 10 && bl && near(bl.dmg, vk * S.dmg) && each.length > 0 && each.every(x => near(x, vw)));
    }
    // ---------- 바운스 패드 ----------
    for (let n = 1; n <= 3; n++) {
      const S = fresh({ bounce: n }), N = 5000; let up = 0, capped = 0;
      for (let i = 0; i < N; i++) { const bl = ball(G.W / 2, G.LY - 3, 0, SP); for (let j = 0; j < 20 && bl.alive && bl.vy > 0; j++) T.moveBall(bl, 1 / 240); if (bl.alive && bl.vy < 0) up++; }
      for (let i = 0; i < 1000; i++) { const bl = ball(G.W / 2, G.LY - 3, 0, SP, { fb: n }); for (let j = 0; j < 20 && bl.alive && bl.vy > 0; j++) T.moveBall(bl, 1 / 240); if (bl.alive && bl.vy < 0) capped++; }
      const pE = 0.1 + 0.1 * n, sd = Math.sqrt(pE * (1 - pE) / N);
      ok('바운스 패드', `Lv${n} 다시 튕길 확률 (${N}번)`, `${Math.round(pE * 100)}%`, `${(up / N * 100).toFixed(1)}%`, Math.abs(up / N - pE) < 4 * sd);
      ok('바운스 패드', `Lv${n} 공마다 최대 ${n}번`, `${n}번 튕긴 공은 0%`, `${(capped / 10).toFixed(1)}%`, capped === 0);
    }
    // ---------- 학습, 공 추가, 공격력 ----------
    for (let n = 1; n <= 3; n++) { const S = fresh({ xp: n }); S.xp = 0; T.gainXp(1); ok('학습', `Lv${n} 경험치 +${40 * n}%`, `${f(1 + 0.4 * n)}`, f(S.xp), near(S.xp, 1 + 0.4 * n)); }
    { const S = fresh(); const b0 = S.balls, want = Math.round(6 + 0.1 * b0); B.give('multi'); ok('공 추가', `공 ${b0}개에서`, `+${want}`, `+${S.balls - b0}`, S.balls - b0 === want); }
    { const S = fresh(); S.balls = 60; const want = Math.round(6 + 0.1 * 60); B.give('multi'); ok('공 추가', '공 60개에서', `+${want}`, `+${S.balls - 60}`, S.balls - 60 === want); }
    { const S = fresh(); const d0 = S.dmg; B.give('power'); ok('공격력', '카드 한 장', `+${f(S.unit * T.POWER_STEP())}`, `+${f(S.dmg - d0)}`, near(S.dmg - d0, S.unit * T.POWER_STEP())); }
    // ---------- 앙코르, 거울 공, 블랙홀 주기 (실제 턴) ----------
    function turns(lv, k, nT, setup) {
      const S = fresh(lv); const per = [];
      for (let t = 0; t < nT; t++) {
        S.bricks = []; T.rebuildGrid(); for (let c = 0; c < 7; c += 2) brick(3, c, 1e18); for (let c = 1; c < 7; c += 2) brick(5, c, 1e18);
        if (setup) setup(S); resetLogs(); S.phase = 'aim'; B.shoot(-Math.PI / 2 + 0.4);
        for (let i = 0; i < 200000 && S.phase === 'fire'; i++) B.tick(1, 1 / 60);
        per.push({ phase: S.phase, ev: window.__ev.slice() });
      }
      return per;
    }
    for (let n = 1; n <= 3; n++) {
      const per = turns({ encore: n }, 'encore', 6), turnsWith = per.map((x, i) => x.ev.some(e => e.k === 'encore') ? i + 1 : 0).filter(Boolean), every = 4 - n;
      const want = [1, 2, 3, 4, 5, 6].filter(t => t % every === 0);
      const e0 = per.flatMap(x => x.ev).find(e => e.k === 'encore'), tEnc = per.find(x => x.ev.some(e => e.k === 'encore'));
      const firstLand = tEnc ? tEnc.ev.find(e => e.k === 'floor' && !e.temp) : null, encShots = tEnc ? tEnc.ev.filter(e => e.k === 'shot' && e.enc).length : 0, S = T.S;
      ok('앙코르', `Lv${n} ${every === 1 ? '매 턴' : every + '턴마다'} (6턴)`, `${want.join(',')}턴`, `${turnsWith.join(',')}턴`, JSON.stringify(want) === JSON.stringify(turnsWith) && per.every(x => x.phase === 'aim'));
      ok('앙코르', `Lv${n} 모든 공을 같은 방향, 첫 공이 떨어진 곳에서`, `공 ${S.balls}개`, e0 ? `공 ${encShots}개, 방향 ${e0.ax.toFixed(3)}/${Math.cos(-Math.PI / 2 + 0.4).toFixed(3)}, 위치 ${f(e0.launchX)}/${firstLand ? f(firstLand.x) : '-'}` : 'none',
        e0 && encShots === S.balls && near(e0.ax, Math.cos(-Math.PI / 2 + 0.4)) && firstLand && Math.abs(e0.launchX - Math.min(Math.max(firstLand.x, 12), G.W - 12)) < 1e-6);
    }
    for (let n = 1; n <= 3; n++) {
      const per = turns({ void: n }, 'void', 6), turnsWith = per.map((x, i) => x.ev.some(e => e.k === 'void') ? i + 1 : 0).filter(Boolean), every = 4 - n, want = [1, 2, 3, 4, 5, 6].filter(t => t % every === 0);
      ok('블랙홀', `Lv${n} ${every === 1 ? '매 턴' : every + '턴마다'} (6턴)`, `${want.join(',')}턴`, `${turnsWith.join(',')}턴`, JSON.stringify(want) === JSON.stringify(turnsWith));
    }
    for (let n = 1; n <= 3; n++) for (const balls of [8, 40]) {
      const per = turns({ twin: n }, 'twin', 1, S => { S.balls = balls; }), tw = per[0].ev.filter(e => e.k === 'twin'), want = T.twinN.call(null, n);
      const mirror = tw.every(e => near(e.vx, -e.ax) && near(e.vy, e.ay));
      ok('거울 공', `Lv${n} 공 ${balls}개일 때`, `${want}개 (카드 숫자)`, `${tw.length}개${mirror ? ', 좌우 반전' : ', 방향 틀림'}`, tw.length === want && mirror);
    }
    for (const [n, balls] of [[3, 8], [2, 5], [1, 3]]) {
      const per = turns({ twin: n, encore: 3 }, 'twin', 1, S => { S.balls = balls; }), ev = per[0].ev, want = T.twinN.call(null, n);
      const vol = enc => ev.filter(e => (e.k === 'twin' || e.k === 'shot') && !!e.enc === enc);
      const res = [false, true].map(enc => { const v = vol(enc), lastShot = v.map(e => e.k).lastIndexOf('shot');
        return { tw: v.filter(e => e.k === 'twin').length, sh: v.filter(e => e.k === 'shot').length, after: v.slice(lastShot + 1).filter(e => e.k === 'twin').length - 1 /* one goes out with the last ball */ }; });
      ok('거울 공', `Lv${n} 공 ${balls}개: 모자란 만큼 공이 다 나간 뒤 이어서 (앙코르 포함), 턴 정상 종료`, `볼리마다 ${want}개 (뒤이어 ${want - balls}개), 끝 aim`,
        `${res.map(r => r.tw + '개 (뒤이어 ' + r.after + ')').join(' / ')}, 끝 ${per[0].phase}`,
        res.every(r => r.tw === want && r.sh === balls && r.after === want - balls) && per[0].phase === 'aim');
    }
    for (let n = 1; n <= 4; n++) {
      const per = turns({ meteor: n }, 'meteor', 2), cnt = per.map(x => x.ev.filter(e => e.k === 'meteor').length);
      ok('운석', `Lv${n} 실제 턴에서 발사마다`, `${n + 2}, ${n + 2}`, cnt.join(', '), cnt.every(c => c === n + 2));
    }
    // ---------- 도박 카드 ----------
    { const S = fresh({ crit: 1, fire: 1, chain: 1, pierce: 1 }); const N = 4000;
      for (const g of ['balls', 'power', 'double', 'jackpot']) {
        let won = 0;
        for (let i = 0; i < N; i++) { const w0 = S.gambles.won; S.pendingLevels = 1; T.choose('g:' + g); if (S.gambles.won > w0) won++; S.lv.crit = 1; S.lv.fire = 1; S.lv.chain = 1; S.lv.pierce = 1; }
        const pE = T.GAMBLES[g].p, sd = Math.sqrt(pE * (1 - pE) / N);
        ok('도박 카드', `${g} 당첨 확률 (${N}번)`, `${Math.round(pE * 100)}%`, `${(won / N * 100).toFixed(1)}%`, Math.abs(won / N - pE) < 4 * sd);
      }
      const S2 = fresh({ crit: 1, fire: 1, chain: 1, pierce: 1 }); let b0 = S2.balls, want = T.gBalls(); S2.pendingLevels = 1; T.choose('g:balls', true); ok('도박 카드', '공 도박 당첨', `+${want}`, `+${S2.balls - b0}`, S2.balls - b0 === want);
      let d0 = S2.dmg, wp = T.gPower(); S2.pendingLevels = 1; T.choose('g:power', true); ok('도박 카드', '화력 도박 당첨', `+${f(wp)}`, `+${f(S2.dmg - d0)}`, near(S2.dmg - d0, wp));
      S2.pendingLevels = 1; T.choose('g:double', true); ok('도박 카드', '더블 찬스 당첨: 2장 더 고름', '남은 선택 2', `${S2.pendingLevels}`, S2.pendingLevels === 2);
      S2.pendingLevels = 1; const lv0 = Object.assign({}, S2.lv); T.choose('g:jackpot', true); const up = Object.keys(lv0).filter(k => S2.lv[k] === lv0[k] + 1);
      ok('도박 카드', '잭팟 당첨: 가진 능력 모두 +1', 'crit, fire, chain, pierce', up.join(', '), up.sort().join() === ['chain', 'crit', 'fire', 'pierce'].join());
      S2.pendingLevels = 1; b0 = S2.balls; T.choose('g:balls', false); ok('도박 카드', '공 도박 꽝', '+0', `+${S2.balls - b0}`, S2.balls === b0);
    }
    return { R, DESC, acidTimes, S: { dmg: T.S.dmg } };
  }, BALARG);
  await br.close();
  const fails = res.R.filter(r => !r.ok);
  let cur = '';
  for (const r of res.R) { if (QUIET && r.ok) continue; if (r.skill !== cur) { cur = r.skill; console.log('\n## ' + cur); } console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.what}  |  기대 ${r.expect}  |  측정 ${r.got}`); }
  console.log('\nacid sequence seconds:', JSON.stringify(res.acidTimes));
  console.log(`\n${res.R.length} checks, ${fails.length} failed, page errors ${errs.length}`); errs.slice(0, 5).forEach(e => console.log('ERR', e));
  if (JS) fs.writeFileSync(JS, JSON.stringify(res, null, 1));
})();
