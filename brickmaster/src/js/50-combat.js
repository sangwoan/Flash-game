// Damage, kills, explosions, lasers, XP and gold.

function gainXp(n) {
  S.xp += n * (S.xpBase + 0.4 * S.lv.xp * S.mf.xp); // 학습 (v3.11): +40% a level, no free pick any more
  while (S.xp >= S.xpNeed) {
    S.xp -= S.xpNeed; S.level++; S.pendingLevels++; S.xpFlash = 1;
    S.xpNeed = BAL.xpNeed(S.level);
    texts.push(mkText(W / 2, LY - 46, 'LEVEL UP', TH.css.gold, 1.1, 15)); // above the launcher, clear of banners
    sfx.lvl();
  }
}
// n is in base gold; the level's inflation multiplies it.
function addGold(n, x, y) {
  const g = n * STG.goldMul;
  S.gold += g;
  if (x !== undefined) {
    texts.push(mkText(x, y, '+' + withG(fmtBig(g)), TH.css.gold, 1.2, 12));
    for (let i = 0; i < Math.min(12, 2 + n / 3); i++) flyCoin(x + (rnd() - 0.5) * 30, y + (rnd() - 0.5) * 20);
  }
}
// A cosmetic coin that arcs up to the HUD gold counter.
function flyCoin(x, y) {
  if (flyers.length > 60) return;
  flyers.push({ sx: x, sy: y, cx: x + (rnd() - 0.5) * 160, cy: y - 60 - rnd() * 80, t: 0, dur: 0.55 + rnd() * 0.3 });
}
const COMBO_MILES = [8, 15, 25, 40, 60];

// v3.27: the HP that skills take a share of (meteor, black hole, acid, zap): a brick's own max HP; a boss's
// counts as an ordinary brick spawned this turn (BAL.hpBossRef), so the shares never melt a boss.
const hpOf = br => br.type === 'boss' ? (BAL.hpBossRef ? brickHp(S.turn) : 0) : br.maxHp;
function dealDamage(br, d, crit) {
  if (br.dead || isItem(br) || br.type === 'wall' || br.vault || br.faded) return; // trick-level walls take nothing; the vault core counts balls (vaultHit); a faded phantom brick (v3.28) neither
  if (br.frostUntil >= S.turn) d *= 1 + BAL.frostK * S.lv.frost * S.mf.frost;            // frozen by 서리
  if (br.type === 'boss' && SAVE.meta.bossDmg) d *= 1 + 0.15 * SAVE.meta.bossDmg;  // 보스 저격
  br.col = brickColor(br); br.hitTurn = S.turn; // colour while still alive, for shards; hitTurn: a regrowing brick skips its heal
  if (S.meter) { S.meter.raw += d; S.meter.eff += Math.min(d, br.hp); } // balance benches only
  br.hp -= d; br.flash = 1; S.hitT = S.turnTime; // (the fall speed-up waits for a quiet spell)
  br.kx = (br.kx || 0) + (br.kdx || 0) * 2.5; br.ky = (br.ky || 0) + (br.kdy || 0) * 2.5;
  if (crit) texts.push(mkText(br.X + br.Wd / 2, br.Y, 'CRIT ' + fmtDmg(Math.round(d * 10) / 10), TH.css.gold, 0.7, 9));
  if (br.hp <= 1e-6) { if ((br.type === 'slime' || hasSk(br, 'slime')) && !br.shrunk) shrinkSlime(br); else kill(br); }
}

// ---------- break feel ----------
// A dying brick shatters into triangular shards that fly along the hit direction.
function shatter(br) {
  const w = br.Wd, h = br.Ht, col = br.col || brickColor(br), nx = br.span > 1 ? 6 : 3, ny = 2;
  if (TH.brick === 'neonx') { // neon: a short spray of fine sparks in the brick's colour, flung along the hit
    const n = isBigBoss(br) ? 46 : br.type === 'boss' ? 34 : 9, kx = br.kdx || 0, ky = br.kdy || -1, sp = br.type === 'boss' ? 420 : 260;
    for (let i = 0; i < n && parts.length < partCap(); i++) {
      const a = rnd() * Math.PI * 2, v = sp * (0.25 + rnd() * 0.75);
      parts.push(mkPart({ x: br.X + rnd() * w, y: br.Y + rnd() * h, vx: Math.cos(a) * v + kx * sp * 0.5, vy: Math.sin(a) * v + ky * sp * 0.5 - 40,
        life: 0.28 + rnd() * 0.32, max: 0.6, size: 1.4 + rnd() * 1.4, col: i % 4 ? col : '#ffffff', kind: 'spark', rot: 0, vr: 0, g: 220 }));
    }
    return;
  }
  const jx = w / nx * 0.3, jy = h / ny * 0.3;
  const P = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const edge = i === 0 || i === nx || j === 0 || j === ny;
    P.push([i * w / nx + (edge ? 0 : (rnd() - 0.5) * jx * 2), j * h / ny + (edge ? 0 : (rnd() - 0.5) * jy * 2)]);
  }
  const at = (i, j) => P[j * (nx + 1) + i];
  const kx = br.kdx || 0, ky = br.kdy || -1, power = isBigBoss(br) ? 640 : br.type === 'boss' ? 520 : 300;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
    for (const tri of (rnd() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]])) {
      const gx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, gy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
      const ox = gx - w / 2, oy = gy - h / 2, sp = power * (0.45 + rnd() * 0.75);
      shards.push({
        x: br.X + gx, y: br.Y + gy, pts: tri.map(p => [p[0] - gx, p[1] - gy]),
        vx: ox * 7 + kx * sp + (rnd() - 0.5) * 120, vy: oy * 7 + ky * sp - 140 - rnd() * 160,
        rot: 0, vr: (rnd() - 0.5) * 22, col, shade: rnd() * 0.35 - 0.15, life: 1.1 + rnd() * 0.5, max: 1.6, bounced: 0,
      });
    }
  }
  if (shards.length > 480) shards.splice(0, shards.length - 480);
}
// Neighbours of a broken brick get shoved away from it (they spring back).
function shockwave(cx, cy, rad, force) {
  for (let i = 0; i < S.bricks.length; i++) { const o = S.bricks[i];
    if (o.dead || isItem(o) || o.type === 'wall') continue;
    const dx = o.X + o.Wd / 2 - cx, dy = o.Y + o.Ht / 2 - cy, d = Math.hypot(dx, dy);
    if (d > 0 && d < rad) { const f = force * (1 - d / rad); o.kx = (o.kx || 0) + dx / d * f; o.ky = (o.ky || 0) + dy / d * f; }
  }
}
// Several bricks broken in quick succession (each within BURST_WINDOW of the last) escalate into slow
// motion, a camera punch and a callout. v3.8: light centred on where they broke, growing with the tier
// (multiFx). v3.14: new light for every tier (drawMultiFx), and tiers that show up in play: at 0.28 s and
// 4/8/14/22 a bot saw 8-35 BREAKs a run but SMASH 1-13, DEVASTATION 0.1-3 and ANNIHILATION almost never
// (0-0.4); at 0.45 s and 4/7/12/20 it sees 11-36 / 2-21 / 0.6-8 / 0-1.5 (13-1 wall to 7-1).
const BURST_WINDOW = 0.45;
// v3.15: the holographic HUD look (drawMultiFx, drawTierCallout) and 3 s longer: the impact is the first
// second, the rest a quiet afterglow; the callout docks in the top lane after 1.5 s.
const MULTI = [
  { n: 4, word: 'BREAK', shake: 6, zoom: 0.02, slow: 0, chroma: 0, hap: 30, life: 4.4, fx: 3.8 },
  { n: 7, word: 'SMASH', shake: 10, zoom: 0.035, slow: 0, chroma: 0, hap: 60, life: 4.7, fx: 4.2 },
  { n: 12, word: 'DEVASTATION', shake: 14, zoom: 0.05, slow: 0, chroma: 0, hap: 90, life: 5.0, fx: 4.6 },
  { n: 20, word: 'ANNIHILATION', shake: 16, zoom: 0.07, slow: 0, chroma: 0, hap: 140, life: 5.4, fx: 5.0 },
];
function countBurst(x, y) {
  if (S.burstN === 0) { S.burstSX = 0; S.burstSY = 0; S.burstId = (S.burstId || 0) + 1; }
  S.burstN++; S.burstT = BURST_WINDOW; S.burstSX += x; S.burstSY += y;
  const lv = MULTI.findIndex(m => m.n === S.burstN);
  if (lv < 0) return;
  const m = MULTI[lv];
  S.score += 100 * (lv + 1) * S.burstN;
  shake(m.shake); S.camZ = Math.max(S.camZ, m.zoom); S.camR = (rnd() < 0.5 ? -1 : 1) * m.zoom * 0.5;
  S.chroma = Math.max(S.chroma, m.chroma);
  if (lv >= 2) sfx.whoosh(); // (v3.19: multi-breaks no longer slow the game; the whoosh stays)
  pushWord({ s: m.word, sub: `${S.burstN} BREAKS`, n: S.burstN, tier: lv, life: m.life, max: m.life, y: H * 0.46, size: 15 + lv * 3, style: 'slam' });
  sfx.slam(lv); sfx.hud(lv); buzz(m.hap);
  if (lv >= 1) { S.flash = 0.25 + lv * 0.08; S.flashCol = '255,255,255'; }
  multiFx(lv, S.burstSX / S.burstN, S.burstSY / S.burstN, m.fx);
}
// The light of a multi-break, centred on the bricks that broke (drawn by drawMultiFx), and its
// particles: sparks every tier, rising embers from DEVASTATION, gold glints raining at ANNIHILATION.
const TIER_COL = () => [[TH.accent, TH.accent2], [TH.accent2, TH.accent], [TH.css.hot, TH.css.gold], [TH.css.gold, '#ffffff']];
function multiFx(lv, x, y, dur) {
  const [c1, c2] = TIER_COL()[lv];
  // a higher tier of the same chain takes over (it draws everything the lower one did); at most three
  // lights at once, two on lighter graphics (v3.19, was five)
  for (let i = 0; i < mbFx.length; i++) { const o = mbFx[i]; if (o.chain === S.burstId && o.cutAt == null) o.cutAt = o.t; }
  const live = mbFx.filter(o => o.cutAt == null); if (live.length >= (bgLite ? 2 : 3)) live[0].cutAt = live[0].t;
  mbFx.push({ lv, x, y, t: 0, max: dur, seed: rnd() * 6.283, c1, c2, chain: S.burstId });
  const n = [14, 28, 44, 64][lv], spd = [260, 340, 420, 520][lv];
  for (let i = 0; i < n && parts.length < partCap(); i++) {
    const a = rnd() * 6.283, v = spd * (0.35 + rnd() * 0.8);
    parts.push(mkPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.55 + rnd() * 0.5 + lv * 0.12, max: 1 + lv * 0.12, size: 2 + rnd() * 2, col: rnd() < 0.45 ? c1 : rnd() < 0.6 ? c2 : '#ffffff', kind: 'spark', rot: 0, vr: 0, g: 260 }));
  }
  if (lv >= 2) for (let i = 0; i < 16 + lv * 8 && parts.length < partCap(); i++)
    parts.push(mkPart({ x: x + (rnd() - 0.5) * 240, y: y + (rnd() - 0.5) * 90, vx: (rnd() - 0.5) * 30, vy: -50 - rnd() * 90, life: 1 + rnd() * 0.9, max: 1.9, size: 2 + rnd() * 2, col: rnd() < 0.5 ? c1 : c2, kind: 'dust', rot: 0, vr: 0, g: -25 }));
  // digital bits: small squares that drift up and blink out (more each tier)
  for (let i = 0; i < 8 + lv * 10 && parts.length < partCap(); i++)
    parts.push(mkPart({ x: x + (rnd() - 0.5) * (120 + lv * 60), y: y + (rnd() - 0.5) * 60, vx: (rnd() - 0.5) * 20, vy: -30 - rnd() * 70, life: 0.8 + rnd() * 1.2 + lv * 0.2, max: 2.2, size: rnd() < 0.3 ? 3 : 2, col: rnd() < 0.5 ? (lv >= 3 ? TH.css.gold : c1) : '#ffffff', kind: 'bit', rot: 0, vr: 0, g: -10 }));
}
function lineClear(br) {
  S.score += 200;
  const y = br.Y + br.Ht / 2;
  beams.push({ x: 0, y: y - 8, w: W, h: 16, life: 0.3, max: 0.3 });
  for (let x = 20; x < W; x += 40) burst(x, y, TH.accent, 3, 200);
  if (!bigWords.some(w => w.tier != null)) texts.push(mkText(W / 2, y - 6, 'LINE CLEAR', TH.css.gold, 1.1, 14)); // not over a multi-break callout
  addGold(3, W / 2, y); shake(5); S.camZ = Math.max(S.camZ, 0.02); sfx.laser(); buzz(40);
}
// Hit-stop and slow motion (v3.19): only when a boss goes down (slow motion only for the main boss), short,
// and never back to back: after one, nothing can stop or slow the game again for 3 s. Multi-breaks, bombs
// and perfect clears used to as well, and in a busy volley they chained into a game that kept stalling.
function timeFx(stop, slow) {
  if (S.slowCd > 0) return;
  if (stop) S.hitstop = Math.max(S.hitstop, stop);
  if (slow) S.slowmo = Math.max(S.slowmo, slow);
  S.slowCd = 3;
}
function perfectClear() {
  S.score += 1000;
  S.perfectDone = true;
  pushWord({ s: 'PERFECT', sub: 'FIELD CLEARED', life: 1.8, max: 1.8, y: H * 0.38, size: 28, style: 'slam' });
  S.flash = 0.5; S.flashCol = '255,255,255'; S.chroma = 1; S.camZ = 0.08; shake(14); // (v3.19: no slow motion: strong builds clear the field almost every turn)
  for (let i = 0; i < 8; i++) burst(W * (i + 0.5) / 8, TOP + 120 + rnd() * 300, TH.accent, 14, 380);
  addGold(10 + S.turn, W / 2, H * 0.45); sfx.whoosh(); sfx.slam(3); sfx.clear(); buzz(200);
}

// The main boss goes down: slow motion, a slam word and light along its whole body.
function mainBossDown(br) {
  S.chroma = 1; S.camZ = 0.08; S.pulse = 1; // (its pause comes with the kill: timeFx in killBrick)
  for (let i = 0; i < 5; i++) burst(br.X + br.Wd * (i + 0.5) / 5, br.Y + br.Ht / 2, i % 2 ? TH.accent : TH.css.gold, 26, 420);
  for (let i = 0; i < 3; i++) if (pillars.length < 24) pillars.push({ x: br.X + br.Wd * (i + 0.5) / 3, y: br.Y + br.Ht / 2, w: 44, col: TH.css.gold, life: 0.5, max: 0.5 });
  sfx.slam(3); buzz(220);
}

function kill(br) {
  br.dead = true; clearCells(br);
  if (br.frostUntil >= S.turn) iceShatterFx(br);
  const cx = br.X + br.Wd / 2, cy = br.Y + br.Ht / 2, boss = br.type === 'boss';
  shatter(br);
  // light: a bloom where it broke, a pillar of light, and a flash on the black behind it
  const lc = br.col || brickColor(br);
  if (blooms.length < (bgLite ? 8 : 16)) blooms.push({ x: cx, y: cy, r: boss ? 160 : 70, col: lc, life: 0.3, max: 0.3 }); // (v3.19: 16, was 40)
  if (pillars.length < (bgLite ? 6 : 12)) pillars.push({ x: cx, y: cy, w: boss ? br.Wd * 0.6 : 26, col: lc, life: 0.35, max: 0.35 });
  if (bgFlashes.length < (bgLite ? 2 : 4)) bgFlashes.push({ x: cx, y: cy, col: lc, life: 0.5, max: 0.5 }); // each is a big glow: six at most (was 14)
  S.pulse = Math.min(1, (S.pulse || 0) + (boss ? 1 : 0.22));
  burst(cx, cy, br.col || brickColor(br), boss ? 50 : 5, boss ? 380 : 220);
  pops.push({ x: br.X, y: br.Y, w: br.Wd, h: br.Ht, life: 0.26, max: 0.26, col: lc });
  shockwave(cx, cy, CW * (boss ? 4 : 1.7), boss ? 14 : 5);
  countBurst(cx, cy);
  // endless score: combo and how deep into the run you are both multiply it
  S.score += Math.round(10 * (1 + S.combo * 0.1) * (1 + S.turn / 20));
  sfx.crunch(S.burstN);
  if (!boss && br.rowSize >= 4 && !S.bricks.some(o => !o.dead && !isItem(o) && o.r === br.r)) lineClear(br);
  if (!S.perfectDone && S.phase === 'fire' && !S.bricks.some(o => !o.dead && !isItem(o) && o.type !== 'wall')) perfectClear();
  S.combo++; S.kills++; S.comboPulse = 1; S.maxCombo = Math.max(S.maxCombo, S.combo);
  if (S.comboMile < COMBO_MILES.length && S.combo >= COMBO_MILES[S.comboMile]) {
    pushWord({ s: TH.words[S.comboMile], life: 1.1, max: 1.1, y: H * 0.3, size: 16 + S.comboMile * 2 });
    S.comboMile++; shake(5); sfx.clear(); buzz(40);
  }
  if (S.combo >= 20 && !S.fever) { S.fever = true; S.flash = 0.35; S.flashCol = '255,255,255'; }
  if (!boss && rnd() < (S.fever ? 0.5 : 0.25)) flyCoin(cx, cy);
  shake(boss ? 14 : 1.2);
  sfx.brk(S.combo); buzz(boss ? 80 : 8);
  const bonus = BAL.xpTurnBonus ? Math.floor(S.turn / BAL.xpTurnBonus) : 0;
  if (boss) {
    const big = isBigBoss(br);
    S.bosses++; timeFx(big ? 0.1 : 0.06, big ? 0.35 : 0); // was 0.24 / 0.16 s of freeze, and 0.7 s of slow motion on the main boss
    if (big) S.mainDown = true;
    if (STG.endless) { S.worldPending = true; S.score += 500 * (S.world + 1); }
    else if (S.bosses >= STG.bosses) S.cleared = true;
    // time the next boss: a random gap after this one arrived, and a short rest after this kill
    if (!S.cleared) S.nextBossTurn = Math.max(S.bossTurns ? S.bossTurns[S.bossIdx] : S.lastBossTurn + randIn(BAL.endlessGap), S.turn + BAL.bossRest);
    if (!S.cleared) gainXp(BAL.xpBoss); // no level-up popping over the clear
    S.flash = 0.6; S.flashCol = '255,255,255';
    addGold((BAL.goldBoss + BAL.goldChapter(br.chapter)) * (big ? 2 : 1) * (hasSk(br, 'steel') ? BAL.bossSteelGold : 1) * (1 + 0.3 * (SAVE.meta.bossGold || 0)), cx, cy);
    if (hasSk(br, 'bomb')) bossBlast(br, cx, cy); // v3.30
    if (big) mainBossDown(br);
    if (S.cleared && STG.trick) vaultBreak();
    if (S.cleared) showBanner('LEVEL CLEAR', L(`레벨 ${STG.id} 돌파!`, `Level ${STG.id} cleared!`), TH.css.gold);
    else if (STG.endless) showBanner(`LEVEL ${S.world + 1} CLEAR`, L('보스 격파!', 'Boss defeated!'), TH.css.gold);
    else {
      const next = nextBossRank(), left = S.nextBossTurn - S.turn;
      showBanner('BOSS DOWN', L(`${next === 'main' ? '메인 보스' : next === 'stage' ? '스테이지 보스' : '다음 보스'}까지 ${left}턴`, `${next === 'main' ? 'Main boss' : next === 'stage' ? 'Stage boss' : 'Next boss'} in ${left} turns`), TH.css.gold);
    }
    sfx.clear();
  } else {
    const xm = br.rush || br.chick ? BAL.rushXp : 1, gm = br.rush || br.chick ? BAL.rushGold : 1; // BRICK RUSH rows and a nest's chicks (v3.28) pay less
    if (br.type === 'steel') { gainXp((BAL.xpSteel + bonus) * xm); addGold(2 * gm, cx, cy); }
    else { gainXp((BAL.xpBrick + bonus) * xm); addGold(BAL.goldPerKill * gm); }
  }
  if (br.type === 'bomb') S.blasts.push({ x: cx, y: cy, rad: CW * 1.6, dmg: Math.ceil(effTurn(S.turn) * 1.5 * STG.hpMul) + S.dmg * 2, kind: 'bomb', t: 0.06 });
  if (br.type === 'chest') { S.level++; S.pendingLevels++; texts.push(mkText(cx, cy, '+LV', TH.css.gold, 1, 14)); sfx.lvl(); } // counts toward the boss gates
  if (S.lv.fire > 0) S.blasts.push({ x: cx, y: cy, rad: CW * fireRad(S.lv.fire), dmg: (S.dmg * FIRE_K(S.lv.fire) + (boss ? 0 : br.maxHp) * FIRE_HP(S.lv.fire)) * S.mf.fire, kind: 'fire', t: 0.07 }); // v3.22: plus a share of the broken brick's starting HP, so it keeps up when bricks outgrow your power (v3.11: was x(1.5+n), r 1.1+0.2n)
}

// v3.30: a bomb boss going down blows up: a wide blast (BAL.bossBomb) on the bricks round it, a ring of fire and a word.
function bossBlast(br, cx, cy) {
  const B = BAL.bossBomb;
  S.blasts.push({ x: cx, y: cy, rad: CW * B.rad, dmg: brickHp(S.turn) * B.hp + S.dmg * B.dmg, kind: 'bomb', t: 0.12 });
  rings.push({ x: cx, y: cy, r: CW * B.rad, life: 0.5, max: 0.5, col: BOSS_SKILLS.bomb.col });
  for (let i = 0; i < 3; i++) burst(br.X + br.Wd * (i + 0.5) / 3, cy, BOSS_SKILLS.bomb.col, 24, 420);
  pushWord({ s: 'KABOOM', life: 1.1, max: 1.1, y: H * 0.5, size: 22, col: BOSS_SKILLS.bomb.col });
  sfx.boom(); shake(10);
}
// A slime splits into up to two small bricks in free neighbouring cells.
// A slime's first break doesn't kill it: it shrinks in place with 40% of its HP and holds on.
// (It used to split into new bricks next to it, which looked like bricks popping up mid-turn.)
// v3.30: a boss with the slime skill does the same once, getting back up with BAL.bossSlime of its HP.
function shrinkSlime(br) {
  const boss = br.type === 'boss';
  br.shrunk = true; br.maxHp = br.hp = Math.max(1, Math.ceil(br.maxHp * (boss ? BAL.bossSlime : 0.4))); br.pop = 1; br.flash = 1; br.cracks = null;
  const cx = br.X + br.Wd / 2, cy = br.Y + br.Ht / 2;
  burst(cx, cy, TH.special.slime, boss ? 40 : 12, boss ? 340 : 200);
  rings.push({ x: cx, y: cy, r: boss ? 120 : 40, life: boss ? 0.45 : 0.3, max: boss ? 0.45 : 0.3, col: TH.special.slime });
  if (boss) {
    pushWord({ s: 'SPLAT!', sub: L(`다시 일어남 · 체력 ${pct(BAL.bossSlime)}%`, `BACK UP · ${pct(BAL.bossSlime)}% HP`), life: 1.3, max: 1.3, y: H * 0.42, size: 22, col: TH.special.slime });
    sfx.slime(); shake(8); buzz(60); return;
  }
  texts.push(mkText(cx, br.Y, 'SPLAT', TH.special.slime, 0.7, 9));
  sfx.slime(); shake(1.5);
}

function processBlasts(dt) {
  if (!S.blasts.length) return;
  let due = null, j = 0; // (v3.20: in place; a new list only on the frames a blast goes off)
  for (let i = 0; i < S.blasts.length; i++) { const b = S.blasts[i]; b.t -= dt; if (b.t <= 0) (due || (due = [])).push(b); else S.blasts[j++] = b; }
  S.blasts.length = j;
  if (!due) return;
  for (let i = 0; i < due.length; i++) { const b = due[i];
    if (b.kind === 'void') { // the vortex implodes (vortexFx draws it); a ring traces the area hit
      rings.push({ x: b.x, y: b.y, r: b.rad * 0.8, life: 0.5, max: 0.5, col: UPG.void.col }); burst(b.x, b.y, UPG.void.col, 18, 340);
    } else fireBlastFx(b.x, b.y, b.rad, b.kind); // fire, bombs and meteors: a fireball (55-skillfx.js)
    if (b.kind === 'bomb' || b.kind === 'void') { shake(7); sfx.boom(); buzz(30); } // (v3.19: no hit-stop; chained bombs kept stalling the game)
    else if (b.kind === 'meteor') { shake(2.5); sfx.slam(1); } else { shake(1.2); sfx.fire(); }
    for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i];
      if (br.dead || isItem(br)) continue;
      const dx = Math.max(br.X - b.x, 0, b.x - (br.X + br.Wd)), dy = Math.max(br.Y - b.y, 0, b.y - (br.Y + br.Ht));
      if (dx * dx + dy * dy <= (b.rad * 0.55) ** 2) {
        const ux = br.X + br.Wd / 2 - b.x, uy = br.Y + br.Ht / 2 - b.y, ul = Math.hypot(ux, uy) || 1;
        br.kdx = ux / ul; br.kdy = uy / ul;
        dealDamage(br, (b.dmg + (b.hp ? b.hp * hpOf(br) : 0)) * S.blastMul, false); // 폭발 특화 boosts every explosion
      }
    }
  }
}

function zap(from) {
  const fx = from.X + from.Wd / 2, fy = from.Y + from.Ht / 2;
  const cand = S.bricks.filter(b => !b.dead && b !== from && !isItem(b) && b.type !== 'wall' && !b.faded)
    .map(b => ({ b, d: (b.X + b.Wd / 2 - fx) ** 2 + (b.Y + b.Ht / 2 - fy) ** 2 }))
    .sort((a, b) => a.d - b.d).slice(0, S.lv.chain + 1);
  let px = fx, py = fy;
  for (const { b } of cand) {
    const tx = b.X + b.Wd / 2, ty = b.Y + b.Ht / 2, pts = [[px, py]];
    for (let i = 1; i < 6; i++) pts.push([px + (tx - px) * i / 6 + (rnd() - 0.5) * 16, py + (ty - py) * i / 6 + (rnd() - 0.5) * 16]);
    pts.push([tx, ty]);
    const branches = []; // short forks off the bolt
    for (let i = 1; i < pts.length - 1; i++) if (rnd() < 0.45) { const [x0, y0] = pts[i], a = Math.atan2(ty - py, tx - px) + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.7), l = 10 + rnd() * 18; branches.push([x0, y0, x0 + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 6, y0 + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * 6, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l]); }
    bolts.push({ pts, branches, zap: true, life: 0.22, max: 0.22 });
    zapHitFx(tx, ty);
    dealDamage(b, (S.dmg * BAL.zapK + hpOf(b) * BAL.zapHp) * S.mf.chain, false); // v3.22: x1.6 (v3.11 x2, before x1.5): with the balls up on the wall it outdid acid and fire
    px = tx; py = ty;
  }
  if (cand.length) sfx.zap();
}

// 운석: each shot, the n+2 lowest bricks get hit from above for 10x attack (v3.22; was n+2 random bricks, 4x).
function meteors() {
  const pool = S.bricks.filter(b => !b.dead && !isItem(b) && b.type !== 'wall' && !b.faded);
  // v3.22: the lowest bricks first, the ones closest to the red line (ties at random); they used to fall on random bricks
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  pool.sort((a, b) => b.r - a.r);
  for (let i = 0; i < S.lv.meteor + 2 && i < pool.length; i++) {
    const br = pool[i], x = br.X + br.Wd / 2, y = br.Y + br.Ht / 2;
    S.blasts.push({ x, y, rad: CW * 1.2, dmg: S.dmg * BAL.meteorK * S.mf.meteor, hp: BAL.meteorHp * S.mf.meteor, kind: 'meteor', t: 0.26 + i * 0.1 }); // v3.22: x10 and a little splash (was x4)
    meteorFx(x - 90 + rnd() * 40, TOP - 30, x, y, 0.26 + i * 0.1); // long enough to see it fall
  }
}
// 블랙홀: at the end of a volley, a black hole opens where the bricks are thickest among the lowest 4 rows.
function voidBlast() {
  let best = null, bestN = -1, low = -1;
  for (let i = 0; i < S.bricks.length; i++) { const b = S.bricks[i]; if (!b.dead && !isItem(b) && b.type !== 'wall') low = Math.max(low, b.r); }
  for (let i = 0; i < S.bricks.length; i++) { const b = S.bricks[i];
    if (b.dead || isItem(b) || b.type === 'wall' || b.faded || b.r < low - 3) continue; // v3.22: among the lowest 4 rows (it used to open by the fresh rows at the top)
    const n = S.bricks.filter(o => !o.dead && !isItem(o) && o.type !== 'wall' && Math.abs(o.r - b.r) <= 1 && o.c + o.span > b.c - 1 && o.c < b.c + b.span + 1).length;
    if (n > bestN) { bestN = n; best = b; }
  }
  if (!best) return;
  const x = best.X + best.Wd / 2, y = best.Y + best.Ht / 2;
  S.blasts.push({ x, y, rad: CW * 3.2, dmg: S.dmg * (BAL.voidK0 + BAL.voidK * S.lv.void) * S.mf.void, hp: (BAL.voidHp0 + BAL.voidHpK * S.lv.void) * S.mf.void, kind: 'void', t: 0.3 });
  vortexFx(x, y, CW * 3.2 * 0.55, 0.3);
  for (let i = 0; i < 3; i++) rings.push({ x, y, r: 150 - i * 40, life: 0.45, max: 0.45, col: UPG.void.col });
  pushWord({ s: 'VOID', life: 0.9, max: 0.9, y: H * 0.36, size: 18 });
}
// Acid: stacks left by hits burst at the end of the turn, then halve. v3.14: the corroded bricks burst one
// after another, top to bottom, with bubbles and a sizzle that climbs in pitch, and one ACID total counts
// up (S.acidLabel) instead of a number over every brick. The turn waits for the last one (S.acidSeq).
// v3.26: the whole sequence runs ACID_PACE times faster (gaps and the tail), so the wait is shorter.
const ACID_PACE = 1.2;
const acidDmg = br => br.acid * (S.dmg * BAL.acidK + hpOf(br) * BAL.acidHp) * S.mf.acid; // v3.11: 40% a stack (was 30%)
function startAcid() {
  const list = S.bricks.filter(br => !br.dead && !isItem(br) && br.acid).sort((a, b) => a.r - b.r || a.c - b.c);
  if (!list.length) return false;
  S.acidSeq = { list, i: 0, t: 0, gap: clamp(0.9 / list.length, 0.022, 0.06) / ACID_PACE, total: 0 };
  S.acidLabel = { total: 0, n: 0, life: 1.4, max: 1.4, pop: 0 };
  return true;
}
function acidStep(dt) {
  const q = S.acidSeq;
  q.t += dt;
  while (q.i < q.list.length && q.t >= q.i * q.gap) {
    const br = q.list[q.i++];
    if (br.dead || !br.acid) continue;
    const d = acidDmg(br), cx = br.X + br.Wd / 2, cy = br.Y + br.Ht / 2;
    for (let k = 0; k < 7 && parts.length < partCap(); k++)
      parts.push(mkPart({ x: br.X + 4 + rnd() * (br.Wd - 8), y: br.Y + br.Ht * (0.35 + rnd() * 0.55), vx: (rnd() - 0.5) * 36, vy: -45 - rnd() * 80, life: 0.45 + rnd() * 0.45, max: 0.9, size: 1.4 + rnd() * 2.6, col: UPG.acid.col, kind: 'bubble', rot: 0, vr: 0, g: -40 }));
    if (blooms.length < 40) blooms.push({ x: cx, y: cy, r: 46, col: UPG.acid.col, life: 0.25, max: 0.25 });
    for (let k = 0; k < 3 && parts.length < partCap(); k++) parts.push(mkPart({ x: br.X + 6 + rnd() * (br.Wd - 12), y: br.Y + 4, vx: (rnd() - 0.5) * 16, vy: -30 - rnd() * 40, life: 0.7 + rnd() * 0.5, max: 1.2, size: 7 + rnd() * 5, col: UPG.acid.col, kind: 'fume', rot: 0, vr: 0, g: -20 }));
    acidPlumeFx(cx, br.Y + br.Ht * 0.4, br.Wd); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (rnd() - 0.5) * 2.8, v = 80 + rnd() * 120; addPart({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4 + rnd() * 0.3, max: 0.7, size: 1.4 + rnd() * 1.6, col: UPG.acid.col, kind: 'drop', g: 520 }); }
    br.acid = Math.floor(br.acid / 2); br.acidFlash = 0.9; // the burns flare, then the corrosion recedes a little
    q.total += d; S.acidLabel.total = q.total; S.acidLabel.n++; S.acidLabel.pop = 1; S.acidLabel.life = S.acidLabel.max;
    sfx.sizzle(q.i);
    dealDamage(br, d, false);
  }
  if (q.i >= q.list.length && q.t >= q.list.length * q.gap + 0.18 / ACID_PACE) { S.acidSeq = null; shake(2 + Math.min(4, q.list.length / 8)); }
}

// Laser items fire once per ball that passes through them.
function fireLaser(item) {
  item.flash = 1;
  if (item.type === 'lzh') {
    beams.push({ x: 0, y: item.Y + item.Ht / 2 - 5, w: W, h: 10, life: 0.18, max: 0.18 });
    for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && !isItem(br) && br.r === item.r) dealDamage(br, S.dmg, false); }
  } else {
    beams.push({ x: item.X + item.Wd / 2 - 5, y: TOP, w: 10, h: FB - TOP, life: 0.18, max: 0.18 });
    for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && !isItem(br) && br.c <= item.c && item.c < br.c + br.span) dealDamage(br, S.dmg, false); }
  }
  sfx.laser();
}

// the bricks touching br on its four sides (by grid cell; a wide brick has several above and below)
// The bricks round a brick: the four sides, and with diag the corners too.
function neighbours(br, diag) {
  const out = new Set(), at = (r, c) => { if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return; const o = grid[r * COLS + c]; if (o && o !== br && !o.dead && !isItem(o) && o.type !== 'wall') out.add(o); };
  at(br.r, br.c - 1); at(br.r, br.c + br.span);
  for (let k = br.c; k < br.c + br.span; k++) { at(br.r - 1, k); at(br.r + 1, k); }
  if (diag) for (const r of [br.r - 1, br.r + 1]) { at(r, br.c - 1); at(r, br.c + br.span); }
  return out;
}
// Trick-level walls (v3.21) take no damage and set off nothing: the ball glances off with a spark and a
// metallic tick (no acid, frost, split, zap count or rampage). A ball that touches steel is spent: it greys
// out, fades within SPENT_FADE seconds and no longer opens the vault, so only a clean line counts.
const SPENT_FADE = 0.4;
function wallHit(br, b) {
  br.flash = Math.max(br.flash, 0.45);
  if (!b.spent) { b.spent = true; b.fade = SPENT_FADE; }
  if (parts.length < partCap() - 80) for (let i = 0; i < 3; i++) {
    const a = Math.atan2(b.vy, b.vx) + (rnd() - 0.5) * 1.6, v = 160 + rnd() * 200;
    parts.push(mkPart({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.16 + rnd() * 0.1, max: 0.26, size: 1.8, col: i ? '#cfd8ea' : '#ffffff', kind: 'spark', rot: 0, vr: 0, g: 300 }));
  }
  sfx.tink();
}
// The trick level's core swallows every ball that reaches it and counts it: enough balls from one volley
// (S.trick.need) open the vault. Each swallowed ball rings a note a step higher. Between volleys the core
// reseals (trickTurnEnd), so a stray ball or two never wears it down: only the one right angle works.
function vaultHit(br, b) {
  b.alive = false; S.trick.got++;
  br.hp = Math.max(0, br.hp - 1); br.flash = 1; br.ky = (br.ky || 0) - 3;
  const x = clamp(b.x, br.X + 6, br.X + br.Wd - 6), y = b.y < br.Y + br.Ht / 2 ? br.Y : br.Y + br.Ht;
  rings.push({ x, y, r: 30, life: 0.3, max: 0.3, col: TH.css.gold });
  if (parts.length < partCap() - 60) for (let i = 0; i < 7; i++) {
    const a = rnd() * 6.283, v = 120 + rnd() * 240;
    parts.push(mkPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.2 + rnd() * 0.15, max: 0.35, size: 2.2, col: i % 2 ? TH.css.gold : '#ffffff', kind: 'spark', rot: 0, vr: 0, g: 0 }));
  }
  sfx.vault(S.trick.got); shake(2); buzz(10);
  if (br.hp <= 0) kill(br);
}
// The trick level's boss is down: the vault walls fall apart (no score or XP for them).
const WALL_COL = '#8d97ad';
function vaultBreak() {
  S.perfectDone = true; S.trick.keys = []; // the field is nearly empty now: no PERFECT on top of this
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i];
    if (br.dead || br.type !== 'wall') continue;
    br.dead = true; clearCells(br); br.col = WALL_COL; br.kdx = (br.X + br.Wd / 2 - W / 2) / W; br.kdy = -0.6; shatter(br);
  }
  pushWord({ s: 'TRICK SHOT', sub: L('금고 돌파', 'VAULT CRACKED'), life: 2.4, max: 2.4, y: H * 0.36, size: 26, style: 'slam' });
  S.flash = 0.7; S.flashCol = '255,226,122'; S.chroma = 1; S.camZ = 0.08; S.pulse = 1; shake(14);
  for (let i = 0; i < 6; i++) burst(W * (i + 0.5) / 6, GY + 120 + rnd() * 160, i % 2 ? TH.css.gold : TH.accent, 22, 420);
  sfx.whoosh(); sfx.slam(3); buzz(220);
}
// A ball off a steel plate (a shield brick or a boss, from below): the plate flashes and throws cold
// sparks. The first few runs that meet one explain it once per run, at the spot (SAVE.tips counts).
// v3.30: an armoured boss's side plates do the same on a side hit (sparks thrown sideways, br.plateSide lights them).
function plateFx(br, b) {
  const side = b.face !== 2, sx = b.x < br.X + br.Wd / 2 ? -1 : 1;
  if (side) br.plateSide = 1; else br.plate = 1;
  if (parts.length < partCap() - 100) for (let i = 0; i < 3; i++) {
    const a = side ? (sx < 0 ? Math.PI : 0) + (rnd() - 0.5) * 1.6 : Math.PI / 2 + (rnd() - 0.5) * 1.6, v = 160 + rnd() * 180;
    parts.push(mkPart({ x: side ? (sx < 0 ? br.X : br.X + br.Wd) : b.x, y: side ? b.y : br.Y + br.Ht, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.22, max: 0.26, size: 2.2, col: '#bcd4ff', kind: 'spark', rot: 0, vr: 0, g: 0 }));
  }
  const boss = br.type === 'boss', armor = boss && hasSk(br, 'armor'), k = armor ? 'bossArmor' : boss ? 'bossLow' : 'plate';
  if (!S.tipped[k] && (SAVE.tips[k] || 0) < 4) {
    S.tipped[k] = true; SAVE.tips[k] = (SAVE.tips[k] || 0) + 1;
    texts.push(mkText(W / 2, br.Y + br.Ht + 22, armor ? L('철갑 보스 · 아래와 옆이 철판 · 위를 노려요', 'Armoured boss · plated below and on the sides · hit the top') : boss ? L('보스도 아래는 강철판 · 옆이나 위를 노려요', 'Bosses are plated below · hit the sides or top') : L('아래는 강철판 · 틈으로 위를 노려요', 'Plated below · get above through the gap'), '#cfe0ff', 1.8, 11));
  }
}
// 헤드샷 (v3.25): a ball striking down with the card: sparks thrown up in the card's colour, the multiplier
// the first time in a run (a tip for the first few runs) and a HEADSHOT now and then after that (1.5 s apart)
function headFx(br, b, m) {
  const col = UPG.headshot.col, y = b.face === 1 ? br.Y : b.y;
  if (parts.length < partCap() - 100) for (let i = 0; i < 2; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 1.4, v = 200 + rnd() * 200;
    parts.push(mkPart({ x: b.x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.24, max: 0.28, size: 2.6, col, kind: 'spark', rot: 0, vr: 0, g: 0 }));
  }
  const t = S.turn * 1000 + S.turnTime;
  if (!S.tipped.head) {
    S.tipped.head = true; S.headT = t;
    const tip = (SAVE.tips.head || 0) < 3; SAVE.tips.head = (SAVE.tips.head || 0) + 1;
    texts.push(mkText(tip ? W / 2 : b.x, y - 16, tip ? L(`헤드샷! 위에서 내려찍으면 ×${fmtMul(m)}`, `Headshot! ×${fmtMul(m)} striking down`) : 'HEADSHOT ×' + fmtMul(m), col, tip ? 1.6 : 0.8, tip ? 12 : 10));
  } else if (t - (S.headT || 0) > 1.5) { S.headT = t; texts.push(mkText(b.x, y - 10, 'HEADSHOT', col, 0.6, 10)); }
}
// 헤드샷 (v3.25): a brick broken by a blow from above passes what the blow had left down its column to the
// next brick below, and on while some is left (6 bricks at most), so a big hit isn't wasted on a brick it
// breaks anyway.
function headDrop(br, x, left) {
  let c = clamp(Math.floor(x / CW), br.c, br.c + br.span - 1), y0 = br.Y + br.Ht, n = 0;
  for (let r = br.r + 1; r < ROWS && left > 1e-6 && n < 6; r++) {
    const o = grid[r * COLS + c];
    if (!o || o.dead || isItem(o)) continue;
    if (o.type === 'wall' || o.vault) break;
    if (pillars.length < (bgLite ? 8 : 16)) pillars.push({ x: c * CW + CW / 2, y: y0, y1: o.Y + 4, w: 9, col: UPG.headshot.col, life: 0.24, max: 0.24 });
    o.kdx = 0; o.kdy = 1; dealDamage(o, left, false); n++;
    if (!o.dead || !(o.hp < 0)) break;
    left = -o.hp; y0 = o.Y + o.Ht; c = clamp(c, o.c, o.c + o.span - 1);
  }
}
function hitBrick(br, b) {
  if (br.type === 'wall') { wallHit(br, b); return; }
  if (br.vault) { if (b.spent) wallHit(br, b); else vaultHit(br, b); return; }
  let d = S.dmg, crit = false;
  // knockback and shards push the brick away from the ball
  const ux = br.X + br.Wd / 2 - b.x, uy = br.Y + br.Ht / 2 - b.y, ul = Math.hypot(ux, uy) || 1;
  br.kdx = ux / ul; br.kdy = uy / ul;
  if (parts.length < partCap() - 80) for (let i = 0; i < 2; i++) {
    const a = Math.atan2(b.vy, b.vx) + (rnd() - 0.5) * 1.2, v = 260 + rnd() * 220;
    parts.push(mkPart({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.18, max: 0.22, size: 2.4, col: '#ffffff', kind: 'spark', rot: 0, vr: 0, g: 0 }));
  }
  if (b.iron) d *= ironMul(S.lv.iron) * S.mf.iron; // 철구: every hit lands hard (and shakes the bricks round it, below)
  if (b.splitKid) d *= BAL.splitDmg * S.mf.split; if (b.twin) d *= S.mf.twin; if (S.encoreVolley) d *= S.mf.encore;
  if (S.lv.rush) {
    d *= 1 + b.rush * BAL.rushK * S.lv.rush * S.mf.rush;
    b.rush = Math.min(BAL.rushCap, b.rush + 1);
    if (Math.hypot(b.vx, b.vy) < BAL.ballSpeed * 1.6) { b.vx *= 1.03; b.vy *= 1.03; }
  }
  if (S.lv.acid && !isItem(br)) { br.acid = (br.acid || 0) + S.lv.acid; if (parts.length < partCap() - 140 && rnd() < 0.6) acidSplashFx(b.x, b.y); }
  // v3.23 structures: a shield brick's plate shrugs off a ball from below, and so does a boss's (v3.25:
  // its top takes x1 too, no longer x3; b.face from collide; skills, lasers and blasts land in full)
  let plated = false;
  if (br.armor && b.face === 2) { d *= BAL.shieldBelow; plated = true; plateFx(br, b); }
  else if (br.type === 'boss' && STG.faces) { // (v3.30: an armoured boss is plated on its sides too, bossFace)
    d *= bossFace(br, b.face);
    if (b.face === 2 || (b.face !== 1 && hasSk(br, 'armor'))) { plated = true; plateFx(br, b); }
  }
  // 헤드샷 (v3.25): a ball coming down onto the brick, on its top or a side on the way down (collide only
  // turns vx round on a side hit, so vy still says which way the ball was going)
  const head = S.lv.headshot > 0 && (b.face === 1 || (b.face === 0 && b.vy > 0));
  if (head) { const m = topMul(); d *= m; headFx(br, b, m); }
  if (S.crit && rnd() < S.crit) { d *= 4; crit = true; critFx(b.x, b.y); } // v3.11: x4 (was x3)
  if (br.type === 'steel' || plated) sfx.steel(); else if (!b.iron) sfx.hit();
  dealDamage(br, d, crit);
  if (head && br.dead && br.hp < 0) headDrop(br, b.x, -br.hp);
  if (b.iron) { // the blow carries into the bricks around the one it hit, and the ball glows hot
    for (const o of neighbours(br, S.lv.iron >= 2)) { o.kdx = Math.sign(o.X - br.X) * 0.8; o.kdy = Math.sign(o.Y - br.Y) * 0.8; o.flash = Math.max(o.flash || 0, 0.6); dealDamage(o, d * IRON_SPLASH, false); }
    ironImpactFx(b.x, b.y, br.kdx, br.kdy); b.heat = 1; sfx.clang();
    texts.push(mkText(b.x, b.y - 8, fmtDmg(Math.round(d * 10) / 10), '#e8eefc', 0.55, 10));
  }
  // 화염탄 on bosses (v3.11): fire only went off on breaks, so it did nothing in boss fights
  if (S.lv.fire > 0 && br.type === 'boss' && !br.dead && (S.fireBoss = (S.fireBoss || 0) + 1) % 3 === 0)
    S.blasts.push({ x: b.x, y: b.y, rad: CW * fireRad(S.lv.fire), dmg: S.dmg * FIRE_K(S.lv.fire) * S.mf.fire, kind: 'fire', t: 0.05 });
  if (S.lv.frost && !br.dead) { if (!(br.frostUntil >= S.turn)) freezeFx(br.X + br.Wd / 2, br.Y + br.Ht / 2); br.frostUntil = S.turn + 1; } // 서리: frozen this turn and the next
  S.hits++;
  if (S.lv.chain > 0 && S.hits % zapEvery(S.lv.chain) === 0) zap(br);
  if (S.lv.split > 0 && !b.temp && !b.split) {
    b.split = true;
    const sp = Math.hypot(b.vx, b.vy), col = UPG.split.col;
    // a soft pink ring where it splits; the copies peel off the ball (they fade in, see drawBalls)
    rings.push({ x: b.x, y: b.y, r: 22, life: 0.24, max: 0.24, col });
    for (let k = 1; k <= S.lv.split; k++) {
      const a = Math.atan2(b.vy, b.vx) + (k % 2 ? 1 : -1) * 0.32 * Math.ceil(k / 2);
      let vx = Math.cos(a) * sp, vy = Math.sin(a) * sp;
      if (Math.abs(vy) < sp * 0.14) { vy = Math.sign(vy || -1) * sp * 0.14; vx = Math.sign(vx || 1) * Math.sqrt(sp * sp - vy * vy); }
      const kid = mkBall(b.x, b.y, vx, vy, true); kid.splitKid = true; kid.age = 0; S.movers.push(kid);
      if (parts.length < partCap()) parts.push(mkPart({ x: b.x, y: b.y, vx: vx * 0.45, vy: vy * 0.45, life: 0.2, max: 0.22, size: 2.2, col, kind: 'spark', rot: 0, vr: 0, g: 0 }));
    }
  }
}
