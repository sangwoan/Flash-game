// Classic mode: stages of 5 levels, without end. Stage s uses landscape s (see 24-landscapes.js).
// Every level ends with its main boss: levels 1-4 send a boss and then the main boss, the 5th level
// of a stage sends two bosses and then the stage boss. Beating them all clears the level.
// Brick HP grows with the overall level index g, so workshop upgrades carry the player forward.
// Each stage also gets its own brick mix (GIMMICKS) on top of the base chances in BAL.
const LEVELS_PER_STAGE = 5;
// One brick mix per stage of the main campaign (40 stages in eight zones since v3.12; it was 20).
// Every 5th stage pays double gold. Past stage 40 the list repeats on tougher numbers.
const MAIN_STAGES = 40;
const GIMMICKS = [
  { get text() { return L('기본 규칙', 'Standard rules'); }, mod: {} },
  { get text() { return L('레이저 아이템과 강철 벽돌이 많음', 'Lots of lasers and steel bricks'); }, mod: { laser: 0.12, steel: 0.05 } },
  { get text() { return L('한 번 깨져도 작아져서 다시 버티는 슬라임이 많음', 'Lots of slimes that shrink and hold on once'); }, mod: { slime: 0.12, orb: 0.08 } },
  { get text() { return L('폭탄이 많고 벽돌이 빽빽함', 'Many bombs, packed bricks'); }, mod: { bomb: 0.1, density: 0.06 } },
  { get text() { return L('XP 상자와 강철 벽돌이 많음, 골드 2배', 'XP chests and steel, double gold'); }, mod: { chest: 0.02, steel: 0.1 }, gold: 2 },
  { get text() { return L('+1 공이 쏟아짐', '+1 balls galore'); }, mod: { orb: 0.3 } },
  { get text() { return L('체력 2배 벽돌이 많음', 'Many double-HP bricks'); }, mod: { doubleHp: 0.25 } },
  { get text() { return L('레이저와 슬라임', 'Lasers and slimes'); }, mod: { laser: 0.12, slime: 0.1 } },
  { get text() { return L('폭탄 연쇄: 폭탄이 아주 많고 듬성듬성함', 'Chain blasts: lots of bombs, sparse bricks'); }, mod: { bomb: 0.2, density: -0.1 } },
  { get text() { return L('강철 성벽, 골드 2배', 'Steel wall, double gold'); }, mod: { steel: 0.18, density: 0.04 }, gold: 2 },
  { get text() { return L('슬라임 폭풍', 'Slime storm'); }, mod: { slime: 0.2, density: 0.04 } },
  { get text() { return L('레이저 격자', 'Laser grid'); }, mod: { laser: 0.25 } },
  { get text() { return L('체력 2배 벽돌과 폭탄', 'Double-HP bricks and bombs'); }, mod: { bomb: 0.12, doubleHp: 0.2, density: 0.06 } },
  { get text() { return L('+1 공과 슬라임', '+1 balls and slimes'); }, mod: { orb: 0.25, slime: 0.12 } },
  { get text() { return L('XP 상자 잔치, 골드 2배', 'XP chest party, double gold'); }, mod: { chest: 0.03, steel: 0.08 }, gold: 2 },
  { get text() { return L('강철과 레이저', 'Steel and lasers'); }, mod: { steel: 0.15, laser: 0.15 } },
  { get text() { return L('빽빽한 슬라임과 폭탄', 'Packed slimes and bombs'); }, mod: { slime: 0.12, bomb: 0.1, density: 0.08 } },
  { get text() { return L('체력 2배 벽돌과 강철', 'Double-HP bricks and steel'); }, mod: { doubleHp: 0.3, steel: 0.08 } },
  { get text() { return L('폭탄 연쇄와 +1 공', 'Chain blasts and +1 balls'); }, mod: { bomb: 0.18, orb: 0.25, density: -0.06 } },
  { get text() { return L('최후의 요새: 강철·체력 2배·레이저, 골드 2배', 'Last fortress: steel, double HP, lasers, double gold'); }, mod: { steel: 0.15, doubleHp: 0.2, density: 0.08, laser: 0.08 }, gold: 2 },
  // stages 21-40 (v3.12)
  { get text() { return L('별빛 초원: 듬성듬성한 벽돌과 +1 공', 'Starlit steppe: sparse bricks and +1 balls'); }, mod: { orb: 0.15, density: -0.06 } },
  { get text() { return L('관측소: 레이저와 강철', 'Observatory: lasers and steel'); }, mod: { laser: 0.2, steel: 0.06 } },
  { get text() { return L('모래 폭풍: 폭탄과 슬라임', 'Sandstorm: bombs and slimes'); }, mod: { bomb: 0.1, slime: 0.1 } },
  { get text() { return L('거대한 바위: 강철과 체력 2배', 'The great rock: steel and double HP'); }, mod: { steel: 0.12, doubleHp: 0.15 } },
  { get text() { return L('마른 나무 숲: XP 상자, 골드 2배', 'Dead trees: XP chests, double gold'); }, mod: { chest: 0.025, density: 0.04 }, gold: 2 },
  { get text() { return L('정글 덩굴: 슬라임이 빽빽함', 'Jungle vines: packed slimes'); }, mod: { slime: 0.18, density: 0.06 } },
  { get text() { return L('폭포: +1 공과 레이저', 'Waterfalls: +1 balls and lasers'); }, mod: { orb: 0.25, laser: 0.1 } },
  { get text() { return L('사원의 수호자: 강철과 폭탄', 'Temple guardians: steel and bombs'); }, mod: { steel: 0.12, bomb: 0.1 } },
  { get text() { return L('화산 폭발: 폭탄 연쇄', 'Eruption: chain blasts'); }, mod: { bomb: 0.22, density: -0.04 } },
  { get text() { return L('백워터: 체력 2배와 +1 공, 골드 2배', 'Backwaters: double HP and +1 balls, double gold'); }, mod: { doubleHp: 0.2, orb: 0.2 }, gold: 2 },
  { get text() { return L('네온 거리: 레이저가 아주 많음', 'Neon streets: lasers everywhere'); }, mod: { laser: 0.3 } },
  { get text() { return L('러시아워: 빽빽한 벽돌과 체력 2배', 'Rush hour: packed, double-HP bricks'); }, mod: { density: 0.1, doubleHp: 0.1 } },
  { get text() { return L('항구의 밤: 슬라임과 레이저', 'Harbour night: slimes and lasers'); }, mod: { slime: 0.14, laser: 0.14 } },
  { get text() { return L('마천루: 강철 성벽', 'Skyscrapers: steel wall'); }, mod: { steel: 0.2, density: 0.04 } },
  { get text() { return L('사막의 도시: XP 상자와 폭탄, 골드 2배', 'Desert city: XP chests and bombs, double gold'); }, mod: { chest: 0.03, bomb: 0.12 }, gold: 2 },
  { get text() { return L('피라미드: 체력 2배와 강철', 'Pyramids: double HP and steel'); }, mod: { doubleHp: 0.3, steel: 0.1 } },
  { get text() { return L('바위 협곡: 폭탄과 강철', 'Rock canyon: bombs and steel'); }, mod: { bomb: 0.15, steel: 0.12 } },
  { get text() { return L('구름 위 도시: 슬라임과 +1 공', 'City in the clouds: slimes and +1 balls'); }, mod: { slime: 0.15, orb: 0.2 } },
  { get text() { return L('대리석 궁전: 레이저와 체력 2배', 'Marble palace: lasers and double HP'); }, mod: { laser: 0.18, doubleHp: 0.2 } },
  { get text() { return L('최후의 장벽: 강철·체력 2배·레이저·폭탄, 골드 2배', 'The last wall: steel, double HP, lasers, bombs, double gold'); }, mod: { steel: 0.18, doubleHp: 0.25, laser: 0.1, bomb: 0.08, density: 0.08 }, gold: 2 },
];
// Trick-shot levels (v3.21): on an irregular few stages (TRICK_STAGES, 1-40, repeating past 40) the 5th
// level is a steel vault instead of three bosses. The core inside counts the balls that reach it; a ball
// that touches steel is spent (see wallHit/vaultHit), so only one clean line, often a bank off the side
// walls, gets enough of a volley in. The launcher stays put and there are TRICK_SHOTS shots.
// A layout is up to 17 rows of 7 cells ('#' steel, 'B' the core, a run of them one brick; '*' the way in,
// an open cell drawn with a soft glow; 'c' XP chest and 'n' brick are allowed but unused) and the
// launcher's x. Each was found and checked with a copy of the ball physics (one window of angles; its
// centre and half-width are noted): about ±1.2° on the first ones, down to about ±0.6° on the last.
const TRICK_STAGES = [3, 7, 10, 14, 18, 21, 25, 28, 32, 35, 39], TRICK_SHOTS = 5;
const TRICKS = [
  { x: 110, rows: ['.......', '.BBBBB.', '.......', '.......', '###*###', '.......', '.......', '.......', '.......', '##.####'] }, // key9: -79.6° ±1.22
  { x: 300, rows: ['.......', '.BBBBB.', '.......', '*######', '.......', '.......', '.......', '.......', '#.#####'] }, // bank8: -121.6° ±1.14
  { x: 190, rows: ['.......', '.BBBBB.', '.......', '*######', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '######.'] }, // zshot: -39.2° ±1.16
  { x: 230, rows: ['.......', '.BBBBB.', '.......', '.......', '######*', '.......', '.......', '.......', '.#####.'] }, // zig2: -65.9° ±1.04
  { x: 300, rows: ['.......', '.BBBBB.', '.......', '*######', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '###.###'] }, // hook2: -117.4° ±1.11
  { x: 280, rows: ['.......', '.BBBBB.', '.......', '.......', '###*###', '.......', '.......', '.......', '.......', '.......', '####.##'] }, // key10: -96.3° ±0.86
  { x: 110, rows: ['.......', '.BBBBB.', '.......', '######*', '.......', '.......', '.......', '.......', '#####.#'] }, // bank8 (mirrored): -57.4° ±0.90
  { x: 210, rows: ['.......', '.BBBBB.', '.......', '######*', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '.######'] }, // zshot (mirrored): -139.7° ±0.81
  { x: 200, rows: ['.......', '.BBBBB.', '.......', '.......', '*######', '.......', '.......', '.......', '.#####.'] }, // zig2 (mirrored): -115.3° ±0.74
  { x: 130, rows: ['.......', '.BBBBB.', '.......', '######*', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '###.###'] }, // hook2 (mirrored): -64.0° ±0.59
  { x: 130, rows: ['.......', '.BBBBB.', '.......', '.......', '####*##', '.......', '###.###', '.......', '##.####'] }, // tri: -129.1° ±0.64
];
const trickOf = s => { const i = TRICK_STAGES.indexOf(s % MAIN_STAGES + 1); return i < 0 ? null : TRICKS[i % TRICKS.length]; };
function levelInfo(g) {
  const s = Math.floor(g / LEVELS_PER_STAGE), l = g % LEVELS_PER_STAGE, G = GIMMICKS[s % GIMMICKS.length];
  const last = l === LEVELS_PER_STAGE - 1, trick = last ? trickOf(s) : null;
  return { g, s, l, id: `${s + 1}-${l + 1}`, bosses: trick ? 1 : last ? 3 : 2, stageBoss: last, trick, faces: !trick, // faces: v3.23 structures (BAL.shieldRow, bossTop)
    bossList: trick ? ['stage'] : last ? ['boss', 'boss', 'stage'] : ['boss', 'main'],
    hpMul: BAL.levelHp(g) * BAL.classicHard(g) * (trick ? 1 : BAL.structHp(g)), goldMul: Math.pow(BAL.goldGrowth, g), mod: G.mod, gold: G.gold || 1, text: G.text, land: s };
}
// Endless: one long run; every boss raises the level and moves to the next landscape.
// Brick HP follows the player's strength so upgrades don't trivialise it (and the weekly ranking stays
// fair): the workshop damage multiplier, raised (v3.13) toward BAL.endlessHp x the HP of the furthest
// classic level reached, which also reflects cards, balls, mastery and boosts, by at most endlessHpMax.
// Gold follows the bricks: it pays like the classic level whose bricks are as tough (see levelForHp).
const ENDLESS = { endless: true, id: 'ENDLESS', bosses: Infinity, hpMul: 1, goldMul: 1, mod: {}, gold: 1, land: 0 };
const endlessInfo = () => {
  const D = progressDmgMult(), hpMul = D * clamp(BAL.endlessHp * BAL.levelHp(SAVE.unlocked) / D, 1, BAL.endlessHpMax);
  return { ...ENDLESS, hpMul, goldMul: Math.pow(BAL.goldGrowth, levelForHp(hpMul / BAL.endlessHp, SAVE.unlocked)) };
};
// The (fractional) classic level whose brick HP multiplier is h, at most top: endless bricks pay gold like
// the classic level they are as tough as (v3.13), never more than the furthest level reached.
function levelForHp(h, top) {
  if (BAL.levelHp(top) <= h) return top;
  let lo = 0, hi = top;
  if (BAL.levelHp(0) >= h) return 0;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (BAL.levelHp(m) <= h) lo = m; else hi = m; }
  const a = Math.log(BAL.levelHp(lo)), b = Math.log(BAL.levelHp(hi));
  return lo + (Math.log(h) - a) / (b - a);
}
const ENDLESS_UNLOCK = LEVELS_PER_STAGE; // levels cleared before endless opens
let STG = levelInfo(0);

// Boss kinds: a plain boss is 3 cells wide, the main and stage bosses 5. Classic levels (STG.faces) use the
// narrower BAL.bossSpans (2, 3, 3, v3.24); endless (plain bosses only) and trick vaults keep these.
const BOSS_KIND = { boss: { span: 3, hp: () => BAL.bossHp }, main: { span: 5, hp: () => BAL.mainBossHp }, stage: { span: 5, hp: () => BAL.stageBossHp } };
// The next boss this level will send (endless: always a plain boss); undefined once all are out.
const nextBossRank = () => STG.bossList ? STG.bossList[S.bossIdx] : 'boss';
// This run's boss turns: the level's set turns, each moved by up to +-bossJitter (endless: none).
const rollBossTurns = () => STG.endless ? null
  : (STG.stageBoss ? BAL.stageBossTurns : BAL.bossTurns).map(t => t + randIn([-BAL.bossJitter, BAL.bossJitter]));
// The boss that arrives on turn t, if any: its turn has come and no other boss is alive.
function bossAt(t) {
  if (S.nextBossTurn === null || t < S.nextBossTurn) return null;
  const rank = nextBossRank();
  if (!rank || S.bricks.some(b => b.type === 'boss' && !b.dead)) return null;
  return { rank, span: STG.faces ? BAL.bossSpans[rank] : BOSS_KIND[rank].span, hpMul: BOSS_KIND[rank].hp() };
}
const isBigBoss = br => br.rank === 'main' || br.rank === 'stage';

// Turn as the difficulty curves see it: classic levels climb slower (see BAL.classicPace).
const effTurn = t => STG.endless ? t : t * BAL.classicPace;
// HP of an ordinary brick spawned on turn t in the current level.
const brickHp = t => BAL.hp(effTurn(t)) * STG.hpMul;
// Spawn chance for a brick kind in the current level.
function chance(k, t) {
  const base = typeof BAL[k] === 'function' ? BAL[k](k === 'density' ? effTurn(t) : t) : BAL[k];
  return base + (STG.mod[k] || 0);
}
// Clear reward: 60 base gold (x2 the first time), inflated like everything else in the level.
const clearBonus = (L, first) => Math.round(60 * (first ? 2 : 1) * L.goldMul);
const nextLevelIndex = () => SAVE.unlocked;
