'use strict';
// Field geometry (logical units; the canvas is scaled to the screen).
const W = 420, H = 816, COLS = 7, CW = 60, RH = 36, TOP = 76, ROWS = 17;
// TOP is the ceiling the balls bounce off. One row below it stays empty for good (v3.8): the brick
// grid starts at GY, so a ball that slips through a gap runs along the top of the wall.
const GY = TOP + RH;
const GAME_VER = '3.30'; // shown in settings, with the Android app's version when inside the app
const FB = GY + ROWS * RH;    // red line (724): a brick reaching it costs HP
const LY = FB + 28;           // launcher line (752)
// v3.24 launch pad: a ring around the launcher ball to rest a thumb on (radius), the touch area that
// starts a drag from it, and its middle, where letting go cancels the shot.
const PAD = { r: 30, hit: 50, dead: 13 };
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = Math.random;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// Language (v3.2): Korean or English, chosen in settings (SAVE.settings.lang); until then the phone's
// language decides. L('한국어', 'English') gives the text in use.
let LANG = 'ko';
const L = (ko, en) => LANG === 'en' ? en : ko;
// Big numbers: 999, 1.23K, 45.6M, 7.89B, 1.2T, then aa, ab, ac ... (each step x1000).
// Cut (not rounded) to 3 significant digits, so a balance never reads higher than it is.
const BIG = ['', 'K', 'M', 'B', 'T'];
function fmtBig(n) {
  if (!(n >= 1000)) return String(Math.max(0, Math.floor(n + 1e-9)));
  if (!isFinite(n)) return '\u221e';
  const e = Math.floor(Math.log10(n) / 3 + 1e-12), m = n / Math.pow(1000, e), d = m < 10 ? 100 : m < 100 ? 10 : 1;
  const s = e < BIG.length ? BIG[e] : String.fromCharCode(97 + Math.floor((e - BIG.length) / 26) % 26, 97 + (e - BIG.length) % 26);
  return String(Math.floor(m * d + 1e-9) / d) + s;
}
const fmtN = n => n < 1e5 ? Math.floor(n).toLocaleString('ko-KR') : fmtBig(n); // 31000 -> "31,000", 2.5e6 -> "2.5M"
const withG = s => s + (/[A-Za-z]$/.test(s) ? ' G' : 'G'); // "45,000G" but "188K G"
const fmtGold = n => withG(fmtN(n));
const fmtMul = x => x < 10 ? String(Math.round(x * 100) / 100) : x < 100 ? String(Math.round(x * 10) / 10) : fmtBig(x); // x1.13, x21.2, x9.6K
const $ = id => document.getElementById(id);

// Balance knobs. Every tuning number lives here; t = turn number.
const BAL = {
  startBalls: 5,
  gambleChance: 0.3, // share of level-up screens where one card is a gamble (v3.21, see GAMBLES)
  trickNeed: 0.6, // trick levels: share of one volley's balls that must get into the vault (see vaultHit)
  trickGuide: 200, // v3.27: trick levels after the first show only this much of the aim guide (px), no bounce (0: the full guide)
  // 분열 (v3.9): the split-off balls deal half damage (they used to deal full damage, so one level
  // felt like doubling the damage) and are drawn as see-through copies of the ball.
  splitDmg: 0.5,
  ballSpeed: 760, fireGap: 0.055,
  fallQuiet: 0.5, fallEase: 0.3, // v3.22.1: falling balls speed up only after this long with nothing hit, easing in (s)
  hp: t => Math.max(1, Math.round(t * (1 + t / 12) * Math.pow(1.045, t))), // exponential tail ends runaway builds
  density: t => Math.min(0.82, 0.48 + t * 0.012),
  doubleHp: 0.15,
  bomb: t => t > 2 ? 0.06 : 0,
  chest: t => t > 3 ? 0.015 : 0,
  steel: t => t > 8 ? 0.05 : 0,
  slime: t => t > 5 ? 0.06 : 0,
  orb: 0.36, // +1 ball item per row (v2.8: 0.4 -> 0.36; none in BRICK RUSH rows)
  laser: t => t > 4 ? 0.14 : 0,
  chapterLen: 10, // turns per chapter: boss gold grows with it and the backdrop shifts
  // A run opens with startRows rows: the bottom one like turn 1, each row above startRowStep turns
  // stronger (so the top of the opening wall is a few turns tougher). From turn doubleRowFrom on, a player who keeps
  // every brick within the top doubleRowDepth+1 rows gets two new rows at once (DOUBLE ROW), at most
  // once every doubleRowGap turns. BRICK RUSH (v2.7): when a volley leaves rushLeft bricks or fewer, none of
  // them below the middle row, rushRows (4-5) rows drop at once, capped so nothing ends within
  // rushSafe rows of the red line (keeps the 3-star line; a brick on the middle row still allows 4).
  startRows: 10, startRowStep: 0.7, doubleRowFrom: 4, doubleRowDepth: 3, doubleRowGap: 3,
  // Rush rows are extra bricks to break, not extra growth: no XP chests, and their bricks pay rushXp of
  // the usual XP and rushGold of the gold (level-ups and the gold curve stay where they were tuned).
  rushLeft: 3, rushRows: [4, 5], rushSafe: 5, rushXp: 0.4, rushGold: 0.5,
  // Classic bosses come on set turns, each moved by up to +-bossJitter at random: the boss on turn
  // 20 and the main boss on 40 (the 5th level of a stage: 20, 30, then the stage boss on 40).
  // Only one boss at a time: if the previous one is still alive the next waits until bossRest
  // turns after it dies. Endless sends a boss on a random turn in endlessFirst, then endlessGap
  // turns after the previous one arrived. Boss HP = that turn's brick HP x the multiplier.
  bossTurns: [20, 40], stageBossTurns: [20, 30, 40], bossJitter: 3, bossRest: 2,
  endlessFirst: [11, 14], endlessGap: [8, 10],
  // Classic levels are long (the main boss comes around turn 40), so there brick HP and row density
  // climb per turn at this fraction of the endless speed.
  classicPace: 0.58,
  bossHp: 6, mainBossHp: 9, stageBossHp: 8,
  // v3.23 structures (classic; endless and trick levels keep the old rules), so a sprayed volley does far
  // less than an aimed one. Shield bricks carry a steel plate underneath: a ball from below deals
  // shieldBelow of its damage, from above or the side the usual (skills, lasers and blasts in full).
  // They come as shield lines, a whole row of them but for shieldGaps open cells, each row a shield
  // line with chance shieldRow(g) (none before level shieldFrom). Bosses are plated underneath too: a ball
  // deals bossTop from above, bossBelow from below, bossSide from the side, and a classic boss has bossHpK
  // x the HP above. v3.25: no more weak top (bossTop was 3, with bossHpK 3): the top takes x1 as on a
  // shield brick, and bosses have 1.75x the HP (was 3x). The 헤드샷 card makes hits from above deal
  // 1 + headK x (level + 1): x3, x4, x5 (topMul in 20-data.js; v3.28: headK 1, was 0.5).
  shieldBelow: 0.2, shieldGaps: 2, shieldFrom: 2, shieldRow: g => g < BAL.shieldFrom ? 0 : Math.min(0.4, 0.2 + 0.1 * (g - BAL.shieldFrom)),
  bossTop: 1, bossBelow: 0.5, bossSide: 1, bossHpK: 1.75, headK: 1,
  // Skill numbers (v3.28: early and late stages evened out by the balance session, see DESIGN.md). Hp keys are a
  // share of the hit brick's max HP (bosses take none of it).
  fireHp0: 0.04, fireHpK: 0.01, // 화염탄: share of the broken brick's HP, fireHp0 + fireHpK x level (v3.28: fireHpK was 0.03)
  fireRad0: 1.2, fireRadK: 0.22, // 화염탄 blast radius in cells (it hits bricks within 0.55 of it)
  frostK: 0.15, // 서리: frozen bricks take +frostK x level (v3.28: was 0.35)
  meteorK: 32, meteorHp: 0.005, // 운석: x power, + share of each brick's HP (v3.28: was 10, 0)
  voidK0: 7, voidK: 6, voidHp0: 0.03, voidHpK: 0.005, // 블랙홀: x (voidK0 + voidK x level) power, + share of HP, voidHp0 + voidHpK x level (v3.28: was 5, 0, 0)
  acidK: 0.6, acidHp: 0, // 부식: per stack, x power + share of HP (v3.28: acidK was 0.4)
  zapK: 3.2, zapHp: 0, // 연쇄 번개: per strike (v3.28: was 1.6)
  ironPer: 60, // 철구: as many iron balls again for every ironPer balls in the volley (0: no; v3.28: was 0)
  rushK: 0.18, rushCap: 8, // 폭주: +rushK x level per hit, up to rushCap hits (v3.28: was 0.3, 20)
  twinK0: 8, twinBall: 0.1, // 거울 공: per level twinK0 + twinBall of the balls (v3.28: twinK0 was 5)
  pierceK: 0.05, // 관통: chance a level to pass through a brick (v3.28: 5%p a level, was 6)
  // v3.28 stage themes (35-stages.js). themeHp: each theme's brick HP against the old mixed levels (BAL.structM was
  // tuned on those), [early, late] = stage 7 and stage 31 (benched at G20-40 and G130-170, DESIGN.md v3.28); a
  // two-theme stage takes each at mixW of its strength. theme: benches only, every classic level uses this theme
  // (a key of THEMES, or two joined by '+').
  themeHp: { plain: [0.75, 0.70], bomb: [0.89, 0.92], slime: [0.68, 0.60], steel: [0.96, 0.9], laser: [0.93, 0.75], shield: [0.65, 0.63],
    chest: [2.03, 1.56], drift: [0.78, 0.75], regen: [0.77, 0.70], phase: [0.85, 0.71], nest: [0.70, 0.71] },
  mixW: 0.7, theme: '',
  allW: 0.25, // all-out stages (10, 20, 30, 40): each theme met before comes at this share of its strength, beside the own ones at mixW
  regenK: 0.25, // 재생 벽돌: heals this share of its max HP at the end of a turn in which nothing damaged it
  nestHp: 0.35, // 둥지: the small brick it lays each turn has this share of a new brick's HP
  // v3.30 boss skills (35-stages.js BOSS_SKILLS): a classic boss has the stronger form of its stage's theme bricks.
  // bossSkillHp: each skill's boss HP factor, [early, late] as themeHp (stage 7 and stage 31), so a level whose bosses have
  // skills is about as hard to clear as without them (benched, tools/qa/bossfit.py, DESIGN.md v3.30). Steel's is the skill
  // itself (and bossSteelGold its gold); themeHp steel is x0.89 early and x0.91 late below its v3.28 value to make up for it.
  // armorBelow/armorSide: an armoured boss's plate below and on its sides (its top takes bossTop). bossRegen: the share of its
  // max HP a regrowing boss heals at a turn's end, [hit that turn, not hit]. bossSlime: the share of its max HP a slime boss
  // gets back up with, once. bossNest: small bricks a nesting boss lays a turn. bossBomb: a bomb boss's blast when it goes
  // down, radius in cells and damage (x a new brick's HP, plus x the run's damage).
  // bossSkill: benches only ('off': no boss has a skill; a key, or keys joined by '+': every classic boss has those).
  bossSkillHp: { armor: [0.97, 0.82], regen: [0.51, 0.59], slime: [0.61, 0.81], phase: [0.39, 0.54], drift: [1.2, 1.09], nest: [0.86, 0.73], steel: [1.5, 1.5], bomb: [0.77, 0.88] },
  armorBelow: 0.2, armorSide: 0.5, bossRegen: [0.05, 0.15], bossSlime: 0.5, bossNest: 2, bossSteelGold: 2,
  bossBomb: { rad: 2.6, hp: 2, dmg: 4 }, bossSkill: '',
  // v3.30: no BRICK RUSH and no DOUBLE ROW while a classic level's final boss (the main boss, or the stage boss) is out: one
  // row a turn, since clearing the rest no longer gets you anywhere (0: the old way, benches only)
  finalCalm: 1,
  powerStep: 0.27, // 공격력 card: + this many units of the run's base damage (v3.28: 0.27, was 0.4; v3.22: 0.4, was 0.6)
  hpBossRef: 0, // 1: a boss takes the HP share of an ordinary brick of this turn (0: none of it)
  // v3.24: classic bosses are narrower (cells of 7): a plain boss 2 (was 3), a main or stage boss 3 (was 5),
  // so a sprayed volley hits them far less and the weak top is a small target. Endless keeps its 3.
  bossSpans: { boss: 2, main: 3, stage: 3 },
  // Number inflation (classic): brick HP and gold both grow x1.13 per level (x1.84 per stage), so the
  // numbers climb from tens into K, M, B and beyond. 기본 화력 in the workshop multiplies damage by
  // dmgStep per level to keep up.
  hpGrowth: 1.13, goldGrowth: 1.13, dmgStep: 1.25,
  // Brick HP multiplier for classic level g (0-based). Stage 1 eases in (x0.35 of the curve at 1-1)
  // so a first-time player with no upgrades gets through 1-1; from 2-1 on it is plain x1.13 per level.
  // classicHp: a run levels up 10+ times before its main boss, so classic bricks start tougher.
  // hpRamp (v2.5-v3.1): an extra x hpRamp^(g²/100) so later stages get harder faster than gold grows
  // (x1.15 at 5-5, x1.8 at 10-5, x3.9 at 15-5, x11 at 20-5). Without it a random-aim bot cleared almost
  // every level first try; with it the bot needs ~1.9 runs a level from 12-1 and ~150 runs to 20-5.
  // (v2.8 used 1.0275 after BRICK RUSH; v3.1's slower card mastery brought it back to 1.025.)
  // v3.8: the empty top lane lets balls work the wall from above, which the bot turns into ~15% faster
  // progress late (20-5 at ~128 runs instead of ~150); 1.0275 brought it back to ~148 (1.03: ~188).
  // v3.9: split-off balls deal half damage, which slowed the bot to ~173 runs; 1.026 gave ~151.
  // v3.10: mastery reworked (bigger late levels, up to +60%): 1.026 -> ~125 runs, 1.029 -> ~192,
  // 1.0276 -> 139/161/150/145/158 (~151).
  // v3.11: card rebalance (학습 lost its free pick; 공 추가, 화염탄, 연쇄 번개, 치명타, 부식 got stronger),
  // a stronger bot overall: 1.029 -> 164/131, 1.030 -> 145/143/146/129, 1.031 -> 153/150.
  // v3.12: the campaign is 40 stages (200 levels). The ramp grows HP x1.2 a level by 19-1 and would run
  // away past it, so from level hpLateFrom HP grows by a flat hpLate a level. Bot runs to 40-5 (to 20-5):
  // from 100 at 1.105 a wall at 21-x (~4.6 runs a level) and then every level first try; from 100 at
  // 1.12 the same wall and ~3 a level after; from 90 at 1.12-1.1225 ~1.2-2.3 a level, 20-5 at ~140 runs
  // and 40-5 at ~310 (290/327 at 1.12, 309/308 at 1.1225); from 95 at 1.125 walls of 15-27 runs (502).
  levelHp: g => g <= BAL.hpLateFrom ? BAL.hpCurve(g) : BAL.hpCurve(BAL.hpLateFrom) * Math.pow(BAL.hpLate, g - BAL.hpLateFrom),
  hpCurve: g => BAL.classicHp * Math.pow(BAL.hpGrowth, g) * Math.pow(BAL.hpRamp, g * g / 100) * Math.min(1, 0.35 + 0.13 * g),
  hpRamp: 1.031, hpLateFrom: 90, hpLate: 1.1225,
  // v3.22: classic only (endless keeps levelHp): a little harder the further you go, x e^(hardK·g^1.25):
  // +0.4% at 1-5, +4% at 5-5, +7% at 9-1, +14% at 15-1, +25% at 22-1, +41% at 30-5, +64% at 40-5 (DESIGN.md v3.22).
  hardK: 6.6e-4, classicHard: g => Math.exp(BAL.hardK * Math.pow(Math.max(0, g), 1.25)),
  // v3.30: the workshop's new levels (and Base Power kept at its cap, META.power p1) make a player who buys them stronger
  // from about g 70, and one row a turn under the final boss (finalCalm) makes late levels a little easier, so classic HP
  // rises: x lateHpPts, log-linear between the points, flat past the last (measured on the progress points of
  // tools/qa ref/ws-old.json and ws-new.json, DESIGN.md v3.30).
  lateHpPts: [[70, 1], [100, 1.3], [140, 2.64], [180, 2.92]],
  lateHp: g => { const P = BAL.lateHpPts; if (g <= P[0][0]) return P[0][1];
    for (let i = 1; i < P.length; i++) if (g <= P[i][0]) { const [g0, a] = P[i - 1], [g1, b] = P[i]; return a * Math.pow(b / a, (g - g0) / (g1 - g0)); }
    return P[P.length - 1][1]; },
  // v3.23: brick HP set again around the structures (shield lines, boss faces), one multiplier per
  // classic level (structM[g], 1-1 = index 0; levelInfo leaves trick vaults at x1). Each was tuned by a
  // progression bot that aims well, on the save it reached that level with: random aim clears about
  // 15% of first tries (1-1 x1 as before, 1-2 about 30%), aimed play about 85% (DESIGN.md v3.23).
  // v3.24 (narrower bosses, 기본 화력 ceiling): harder, random aim about 10% and aimed play about 75%. Each
  // block of five stages was scaled by one factor, pooled over three progression walks (DESIGN.md v3.24).
  // v3.25 (boss top x1, boss HP x1.75): two per-stage passes from progression walks moved each stage toward
  // random aim 10%; three walks moved onto this table give 8-13% for stages 7-40 (DESIGN.md v3.25).
  structHp: g => BAL.structM[Math.min(Math.max(0, g), BAL.structM.length - 1)],
  // v3.24: 기본 화력 (workshop) has a ceiling that rises with progress (u = levels cleared): one level above
  // what a player who never replays a level has bought on arrival (mean of four aiming progression walks,
  // DESIGN.md v3.24). Without it, replaying every level once bought 4-6 more levels by 3-1..9-1
  // (x2.4-3.8 damage) and random aim cleared 90-100% of first tries. Past the last point: +1 per 2 levels.
  powerCapPts: [[0, 3], [2, 4], [3, 5], [5, 7], [8, 9], [10, 11], [12, 12], [15, 13], [18, 15], [20, 15], [25, 17],
    [30, 20], [35, 21], [40, 21], [45, 26], [50, 27], [55, 31], [60, 33], [70, 39], [80, 43], [90, 49], [100, 56],
    [110, 58], [120, 63], [130, 70], [140, 75], [150, 81], [160, 85], [170, 89], [180, 94], [190, 98], [200, 104]],
  powerCap: u => { const P = BAL.powerCapPts, n = P.length; u = Math.max(0, u);
    if (u >= P[n - 1][0]) return P[n - 1][1] + Math.floor((u - P[n - 1][0]) / 2);
    let i = 0; while (P[i + 1][0] <= u) i++;
    const [a, x] = P[i], [b, y] = P[i + 1]; return Math.round(x + (y - x) * (u - a) / (b - a)); },
  structM: [
    1, 1.15, 1, 1.04, 1.1, 1.45, 1.44, 1.49, 1.67, 1.74,  // 1-1 .. 2-5
    1.55, 1.73, 1.81, 1.66, 1, 1.65, 1.61, 1.5, 1.65, 1.95,  // 3-1 .. 4-5
    2.58, 2.66, 2.61, 2.44, 2.07, 1.82, 2.4, 2.75, 2.85, 2.92,  // 5-1 .. 6-5
    2.41, 2.05, 1.91, 2.07, 1, 1.82, 1.7, 1.39, 1.15, 1.06,  // 7-1 .. 8-5
    1.11, 1.16, 1.32, 1.59, 1.72, 2.26, 2.11, 2.04, 2.14, 1,  // 9-1 .. 10-5
    1.18, 1.01, 0.89, 0.89, 0.89, 2.21, 1.94, 1.73, 1.83, 2.15,  // 11-1 .. 12-5
    1.66, 1.51, 1.26, 1.08, 0.94, 0.96, 0.98, 1.02, 1.04, 1,  // 13-1 .. 14-5
    1.38, 1.38, 1.23, 1.09, 1.06, 0.98, 1.01, 1.08, 1.11, 1.06,  // 15-1 .. 16-5
    0.89, 0.85, 0.78, 0.77, 0.85, 1.01, 0.99, 1.03, 1.15, 1,  // 17-1 .. 18-5
    1.01, 1.04, 1.01, 0.92, 0.85, 0.97, 1.23, 1.46, 1.55, 1.54,  // 19-1 .. 20-5
    1.12, 0.96, 0.96, 1.09, 1, 0.84, 0.83, 0.97, 1.11, 1.16,  // 21-1 .. 22-5
    0.94, 0.97, 0.93, 0.91, 0.98, 0.93, 0.86, 0.85, 0.84, 0.77,  // 23-1 .. 24-5
    1.13, 1.4, 1.62, 1.6, 1, 1.15, 1.09, 1.15, 1.23, 1.16,  // 25-1 .. 26-5
    1.65, 1.48, 1.37, 1.34, 1.26, 1.58, 1.56, 1.51, 1.32, 1,  // 27-1 .. 28-5
    1.23, 1.25, 1.36, 1.54, 1.49, 1.36, 1.35, 1.41, 1.51, 1.49,  // 29-1 .. 30-5
    1.93, 1.87, 1.9, 1.79, 1.57, 1.16, 1.25, 1.44, 1.52, 1,  // 31-1 .. 32-5
    1.15, 1.25, 1.23, 1.18, 1.28, 1.71, 1.4, 1.23, 1.28, 1.38,  // 33-1 .. 34-5
    1.94, 1.92, 1.72, 1.83, 1, 1.17, 1.16, 1.03, 0.99, 1.03,  // 35-1 .. 36-5
    1.45, 1.4, 1.25, 1.15, 1.3, 0.91, 0.89, 0.77, 0.76, 0.86,  // 37-1 .. 38-5
    0.75, 0.77, 0.76, 0.73, 1, 0.89, 1.02, 1.12, 1.18, 1.18,  // 39-1 .. 40-5
  ],
  classicHp: 2.2,
  // v1.7: a run builds up over a long level: about LV 5 by the boss on turn 20 and LV 9 by the main
  // boss on turn 40. XP chests give a whole level.
  xpNeed: lvl => Math.round(5 + 1.5 * lvl + 0.06 * lvl * lvl),
  xpBrick: 0.38, xpSteel: 2, xpBoss: 15, xpTurnBonus: 0, // xpTurnBonus: +1 XP per that many turns (0 = off)
  goldPerKill: 0.1, goldPerTurn: 0.5, goldBoss: 25, goldChapter: ch => ch * 15,
  // v3.13: endless brick HP follows the player's whole strength, not only the workshop damage multiplier
  // D: D x clamp(endlessHp x HP of the furthest classic level reached / D, 1, endlessHpMax). Before, cards,
  // balls, mastery and boosts made endless ever easier (from 13-1 on a bot lasted 150-200 turns, clearing
  // the field again and again) and it paid 2.5-7x a classic level's gold per turn played.
  endlessHp: 0.75, endlessHpMax: 3.5,
};

const chapterOf = t => Math.ceil(t / BAL.chapterLen);
const randIn = ([a, b]) => a + Math.floor(rnd() * (b - a + 1));

// DOM
// opaque (v3.22): draw() covers every pixel each frame, so the compositor can skip blending the game's
// full-screen layer with the page behind it
const cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
const stage = $('stage'), wrap = $('wrap');
const titleEl = $('title'), lvlEl = $('lvl'), cardsEl = $('cards'), overEl = $('over'), shopEl = $('shop');
const recallEl = $('recall'), pauseBtn = $('pauseBtn');
