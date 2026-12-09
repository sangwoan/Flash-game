// Run state, the brick grid and row spawning.
let S, uid = 0;
const grid = new Array(COLS * ROWS).fill(null);
let parts = [], rings = [], bolts = [], texts = [], beams = [], homers = [], pops = [], bigWords = [], flyers = [], shards = [], mbFx = [];
// Lists are pruned in place (v3.20): what is still alive moves to the front and the list is cut, and past
// a cap of n the oldest go. A new array for every list every frame was garbage the phone had to stop and
// clean up now and then (a visible hitch).
function prune(a, ok, n = Infinity) {
  let j = 0;
  for (let i = 0; i < a.length; i++) { const o = a[i]; if (ok(o)) a[j++] = o; }
  if (j > n) { a.copyWithin(0, j - n, j); j = n; }
  a.length = j; return a;
}
const alive = o => o.life > 0, running = f => f.t < f.max, notDone = o => !o.done;
// Callouts share one lane: a new one quickly fades out whatever is showing, so words never pile up.
function pushWord(w) { for (let i = 0; i < bigWords.length; i++) { const o = bigWords[i]; o.life = Math.min(o.life, 0.1); } bigWords.push(w); }
let pillars = [], blooms = [], bgFlashes = [];

// Items sit in a cell like a brick, but balls pass through them.
const ITEMS = { orb: 1, lzh: 1, lzv: 1 };
const isItem = br => ITEMS[br.type] === 1;

// Damage multiplier a run starts with: workshop 기본 화력 and 증폭기, the 220-star reward and the specialisation.
// Permanent damage (workshop, stars); endless scales its bricks by this, so the ranking
// stays about play, while the specialisation trade-off still counts there.
const progressDmgMult = () => dmgMult(SAVE.meta.power) * (starPerk(5) ? 1.3 : 1) * (starPerk(7) ? 1.25 : 1) * Math.pow(1.15, SAVE.meta.amp || 0);
const runDmgMult = () => progressDmgMult() * ({ multi: 0.85, snipe: 1.35 }[SAVE.spec] || 1);
function newRun() {
  const lv = {}; Object.keys(UPG).forEach(k => lv[k] = 0);
  const m = SAVE.meta;
  S = {
    phase: 'aim', turn: 1, hp: 1, maxHp: 1,
    level: 0, xp: 0, xpNeed: BAL.xpNeed(0), pendingLevels: m.start,
    balls: Math.max(3, BAL.startBalls + m.balls + (starPerk(0) ? 1 : 0) + ({ multi: 3, snipe: -2, blast: -1 }[SAVE.spec] || 0)), orbsGot: 0, launchX: W / 2, nextLaunchX: null,
    aim: { x: 0, y: -1 }, aimOk: false, aiming: false,
    bricks: [], movers: [], toFire: 0, twinLeft: 0, fireTimer: 0, turnTime: 0, timeScale: 1, hitT: 0, fallK: 0, blasts: [],
    dmg: runDmgMult(), unit: runDmgMult(), crit: SAVE.spec === 'snipe' ? 0.05 : 0, critBase: SAVE.spec === 'snipe' ? 0.05 : 0, pierce: 0,
    blastMul: SAVE.spec === 'blast' ? 1.5 : 1, mf: Object.fromEntries(Object.keys(UPG).map(k => [k, cardMul(k)])),
    xpBase: 1 + 0.1 * m.xp + (starPerk(3) ? 0.15 : 0), lv, rerolls: (m.reroll || 0) + (starPerk(1) ? 1 : 0),
    combo: 0, maxCombo: 0, hits: 0, kills: 0, bosses: 0, doubles: 0, rushes: 0, lastDouble: 0, bossIdx: 0, bossTurns: null, nextBossTurn: null, lastBossTurn: 0, mainDown: false, gold: 0, comboPulse: 0,
    shake: 0, flash: 0, flashCol: '255,255,255', hitstop: 0, dieTimer: 0,
    banner: null, bannerNext: null, deepest: 0, shieldOffered: false, shieldUsed: false, danger: 0,
    camZ: 0, camR: 0, chroma: 0, slowmo: 0, slowCd: 0, burstN: 0, burstT: 0, beat: 0, perfectDone: false, energy: 0, pulse: 0,
    fever: false, comboMile: 0, kick: 0, goldBump: 0, xpFlash: 0, lvlT: 0,
    world: STG.land, worldPending: false, wipe: 0, score: 0,
    shield: 0, ironLeft: 0, encoreChecked: false, acidDone: false, acidSeq: null, acidLabel: null, cleared: false,
    gambles: { won: 0, lost: 0 }, trick: null, fixedX: null, shieldRows: 0, tipped: {},
  };
  // star reward: every run opens with one random card already at level 1
  if (starPerk(2)) { const pool = Object.keys(UPG).filter(k => cardOpen(k) && k !== 'xp'); const k = pool[Math.floor(rnd() * pool.length)]; S.lv[k]++; UPG[k].apply(); S.starCard = k; }
  S.bossTurns = rollBossTurns(); S.nextBossTurn = S.bossTurns ? S.bossTurns[0] : randIn(BAL.endlessFirst);
  grid.fill(null); skfx = []; parts = []; rings = []; bolts = []; texts = []; beams = []; homers = []; pops = []; bigWords = []; flyers = []; shards = []; mbFx = [];
  pillars = []; blooms = []; bgFlashes = [];
  if (STG.trick) buildTrick(STG.trick);
  else for (let i = 0; i < BAL.startRows; i++) { shiftDown(false); rebuildGrid(); S.openRow = i; spawnRow(1 + i * BAL.startRowStep, false); }
  S.openRow = -1;
  rebuildGrid();
}
// A trick level's board (v3.21, TRICKS in 35-stages.js). Nothing moves or spawns; the vault core is on
// the board from the start and counts balls, not damage (vaultHit): it opens when BAL.trickNeed of one
// volley's balls get in, so the level is about the angle, not power.
function buildTrick(T) {
  const need = Math.max(2, Math.ceil(S.balls * BAL.trickNeed));
  S.trick = { left: TRICK_SHOTS, keys: [], need, got: 0, best: 0 }; S.fixedX = S.launchX = T.x;
  S.bossTurns = null; S.nextBossTurn = null; S.bossIdx = 1;
  const h = Math.max(1, Math.round(brickHp(1)));
  T.rows.forEach((row, r) => {
    for (let c = 0; c < COLS; c++) {
      const ch = row[c];
      if (ch === '#') addBrick({ c, r, span: 1, type: 'wall', hp: 1 }, false);
      else if (ch === 'B' && row[c - 1] !== 'B') { let span = 1; while (row[c + span] === 'B') span++; addBrick({ c, r, span, type: 'boss', rank: 'stage', hp: need, chapter: 1, vault: true }, false); }
      else if (ch === 'c') addBrick({ c, r, span: 1, type: 'chest', hp: h * 2 }, false);
      else if (ch === 'n') addBrick({ c, r, span: 1, type: 'n', hp: h }, false);
      else if (ch === '*') S.trick.keys.push({ x: c * CW + CW / 2, y: GY + r * RH + RH / 2 });
    }
  });
}
// The core asks for BAL.trickNeed of the balls the next volley fires (a start-bonus card can add balls),
// and is whole again before every shot.
function trickSync() {
  const T = S.trick; if (!T) return;
  T.need = Math.max(2, Math.ceil(S.balls * BAL.trickNeed));
  for (let i = 0; i < S.bricks.length; i++) { const b = S.bricks[i]; if (b.vault && !b.dead) b.hp = b.maxHp = T.need; }
}

const ballR = () => 6;
const IRON_R = 10;

function setRect(br) { br.X = br.c * CW + 2; br.Y = GY + br.r * RH + 2; br.Wd = br.span * CW - 4; br.Ht = RH - 4; }
function addBrick(o, slide) {
  const br = Object.assign({ maxHp: o.hp, dead: false, flash: 0, oy: slide ? -RH : 0, id: ++uid }, o);
  setRect(br); S.bricks.push(br);
  for (let k = 0; k < br.span; k++) grid[br.r * COLS + br.c + k] = br;
  return br;
}
function clearCells(br) {
  for (let k = 0; k < br.span; k++) if (grid[br.r * COLS + br.c + k] === br) grid[br.r * COLS + br.c + k] = null;
}
function rebuildGrid() {
  grid.fill(null);
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && br.r < ROWS) for (let k = 0; k < br.span; k++) grid[br.r * COLS + br.c + k] = br; }
}
function shiftDown(slide) {
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead) { br.r++; if (slide) br.oy = -RH; setRect(br); } }
}

// v3.28 theme bricks (35-stages.js THEMES): flags on an ordinary brick.
// drift: moves one cell toward dir (0 up, 1 right, 2 down, 3 left) every turn; regen: heals BAL.regenK a turn;
// phase: faded every other turn (balls pass, no damage); nest: lays a small brick (chick) next to it every turn.
const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
function themeBrick(br, fx) {
  br[fx] = true;
  if (fx === 'drift') br.dir = Math.floor(rnd() * 4);
  if (fx === 'phase') br.faded = rnd() < 0.5;
}
function spawnRow(t, slide = true) {
  const h = Math.max(1, Math.round(brickHp(t))), used = new Array(COLS).fill(false);
  const boss = bossAt(t);
  if (boss) {
    const c = Math.floor(rnd() * (COLS - boss.span + 1));
    const bo = addBrick({ c, r: 0, span: boss.span, type: 'boss', rank: boss.rank, hp: h * boss.hpMul * (STG.faces ? BAL.bossHpK : 1), chapter: chapterOf(effTurn(t)), sk: boss.sk.length ? boss.sk : null, born: t }, slide);
    if (hasSk(bo, 'drift')) bo.dir = rnd() < 0.5 ? 1 : 3; // v3.30 boss skills (bossTurn in 70-flow.js)
    for (let k = 0; k < boss.span; k++) used[c + k] = true;
    S.bossIdx++; S.lastBossTurn = t; S.nextBossTurn = null; // the next one is timed when this one dies
    bossEntrance(boss.rank, bo.sk);
  }
  let placed = 0;
  // v3.23: a shield line, plated bricks all along the row but for shieldGaps open cells, the way
  // through (an item may sit in one). Never in a boss row or a BRICK RUSH.
  // A level with shield lines has one in its opening wall at least (the third row from the bottom).
  // v3.28: only on stages whose theme has them (THEMES.shield).
  if (!boss && STG.faces && STG.shield && !S.rushSpawn && BAL.shieldRow(STG.g) > 0 && (rnd() < BAL.shieldRow(STG.g) * STG.shield || (S.openRow === 2 && !S.shieldRows))) {
    const gaps = new Set();
    while (gaps.size < BAL.shieldGaps) gaps.add(Math.floor(rnd() * COLS));
    for (let c = 0; c < COLS; c++) if (!gaps.has(c)) { addBrick({ c, r: 0, span: 1, type: 'n', hp: h, armor: true }, slide); used[c] = true; placed++; }
    S.shieldRows++;
  } else for (let c = 0; c < COLS; c++) {
    if (used[c] || rnd() > chance('density', t)) continue;
    let type = 'n', hp = rnd() < chance('doubleHp', t) ? h * 2 : h, acc = 0, fx = null;
    const r = rnd();
    if (r < (acc += chance('bomb', t))) { type = 'bomb'; hp = Math.ceil(h * 0.6); }
    else if (r < (acc += chance('chest', t))) { type = 'chest'; hp = h * 2; }
    else if (r < (acc += chance('steel', t))) { type = 'steel'; hp = h * 3; }
    else if (r < (acc += chance('slime', t))) { type = 'slime'; hp = Math.ceil(h * 1.2); }
    else if (r < (acc += chance('drift', t))) fx = 'drift';
    else if (r < (acc += chance('regen', t))) fx = 'regen';
    else if (r < (acc += chance('phase', t))) fx = 'phase';
    else if (r < (acc += chance('nest', t)) && !S.rushSpawn) { fx = 'nest'; hp = Math.ceil(h * 1.5); }
    const br = addBrick({ c, r: 0, span: 1, type, hp }, slide); used[c] = true; placed++;
    if (fx) themeBrick(br, fx);
  }
  const free = [];
  for (let c = 0; c < COLS; c++) if (!used[c]) free.push(c);
  const take = () => free.splice(Math.floor(rnd() * free.length), 1)[0];
  while (placed < 2 && !boss && free.length > 1) { addBrick({ c: take(), r: 0, span: 1, type: 'n', hp: h }, slide); placed++; }
  // remember how full the row was, so clearing a full row can be celebrated
  const rowBricks = S.bricks.filter(b => b.r === 0 && !b.dead && !isItem(b));
  for (const b of rowBricks) b.rowSize = rowBricks.length;
  if (free.length && !S.rushSpawn && rnd() < chance('orb', t)) addBrick({ c: take(), r: 0, span: 1, type: 'orb', hp: 1 }, slide);
  if (free.length && rnd() < chance('laser', t)) addBrick({ c: take(), r: 0, span: 1, type: rnd() < 0.5 ? 'lzh' : 'lzv', hp: 1 }, slide);
}

// ---------- fx helpers ----------
function mkText(x, y, s, col, life = 0.9, size = 12) { return { x, y, s, col, life, max: life, size, vy: -40 }; }
// Every particle has one shape (v3.20): the same fields in the same order, whatever made it. The code that
// moves and draws particles then stays optimized; a dozen differently written ones kept knocking it back to
// slow code that boxed every number it touched (garbage, and so pauses to clean it up).
// Pooled (v3.20): a dead particle is reused for the next one. They live about a second, long enough to
// be moved to the old heap, so fresh objects every burst led to a full garbage collection every two
// seconds or so, a short hitch on a phone.
const partPool = [];
function mkPart(o) {
  const p = partPool.length ? partPool.pop() : { x: 0.5, y: 0.5, vx: 0.5, vy: 0.5, life: 0.5, max: 0.5, size: 0.5, col: '', kind: '', rot: 0.5, vr: 0.5, g: 0.5, _g: null };
  p.x = o.x; p.y = o.y; p.vx = o.vx; p.vy = o.vy; p.life = o.life; p.max = o.max; p.size = o.size; p.col = o.col; p.kind = o.kind;
  p.rot = o.rot || 0; p.vr = o.vr || 0; p.g = o.g || 0; p._g = null;
  return p;
}
// Particle look follows the theme: squares, confetti, sparks, coins or comic shards.
function burst(x, y, col, n, spd = 220) {
  const kind = TH.particle;
  if (typeof col !== 'string') col = TH.accent;
  for (let i = 0; i < n && parts.length < partCap(); i++) {
    const a = rnd() * Math.PI * 2, v = spd * (0.3 + rnd());
    const p = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.4 + rnd() * 0.4, max: 0.8, size: 2 + rnd() * 3, col, kind, rot: rnd() * 6.3, vr: (rnd() - 0.5) * 24, g: 700 };
    if (kind === 'confetti') { p.size = 4 + rnd() * 4; p.g = 260; p.life += 0.4; p.max = 1.2; if (rnd() < 0.65) p.col = TH.confetti[Math.floor(rnd() * TH.confetti.length)]; }
    else if (kind === 'coin') { if (rnd() < 0.5) { p.kind = 'coin'; p.size = 3 + rnd() * 2; } else p.kind = 'square'; }
    else if (kind === 'spark') { p.g = 120; p.size = 2 + rnd() * 2; p.vx *= 1.4; p.vy *= 1.4; }
    else if (kind === 'shard') { p.size = 3 + rnd() * 5; p.g = 900; }
    parts.push(mkPart(p));
  }
}
function shake(a) { S.shake = Math.min(14, S.shake + a * (RM ? 0.25 : 1)); }
function showBanner(title, sub, col) { S.banner = { title, sub, col, life: 2, max: 2 }; }
// Boss arrival. The main boss gets a longer banner, a red flash and a camera punch. v3.30: the banner names its skills (sk),
// and a skill met for one of the first two times explains itself in a banner after it.
function bossEntrance(rank, sk) {
  // the level-up cards come first; the entrance plays when they are done (see choose)
  if (S.pendingLevels > 0) { S.pendingEntrance = { rank, sk }; return; }
  sfx.boss();
  const with_ = sk ? ' · ' + skillNames(sk) : '';
  if (rank === 'boss') showBanner('BOSS', (STG.endless ? L(`레벨 ${S.world + 1} 보스 등장`, `Level ${S.world + 1} boss incoming`) : S.bossIdx > 1 ? L('두 번째 보스 등장', 'Second boss incoming') : L('보스 등장', 'Boss incoming')) + with_, TH.css.hot);
  else {
    showBanner(rank === 'stage' ? 'STAGE BOSS' : 'MAIN BOSS', (rank === 'stage' ? L('스테이지 보스 등장', 'Stage boss incoming') : L('메인 보스 등장', 'Main boss incoming')) + with_, TH.css.hot);
    S.banner.life = S.banner.max = 2.8; S.banner.warn = true; // hazard stripes on the banner
    S.flash = 0.45; S.flashCol = '255,43,106'; S.pulse = 1; S.camZ = Math.max(S.camZ, 0.05); shake(12); buzz(140);
    setTimeout(() => sfx.boss(), 260);
  }
  const k = sk && sk.find(k => (SAVE.tips['b_' + k] || 0) < 2);
  if (k) {
    SAVE.tips['b_' + k] = (SAVE.tips['b_' + k] || 0) + 1;
    S.bannerNext = { title: 'BOSS SKILL · ' + BOSS_SKILLS[k].tag, sub: BOSS_SKILLS[k].tip, col: BOSS_SKILLS[k].col, life: 3.2, max: 3.2 };
  }
}
