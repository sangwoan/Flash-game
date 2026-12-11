// Classic mode: stages of 5 levels, without end. Stage s uses landscape s (see 24-landscapes.js).
// Every level ends with its main boss: levels 1-4 send a boss and then the main boss, the 5th level
// of a stage sends two bosses and then the stage boss. Beating them all clears the level.
// Brick HP grows with the overall level index g, so workshop upgrades carry the player forward.
// v3.28: each stage has a theme (THEMES, STAGE_PLAN): stages 1-3 are plain, and from stage 4 only the theme's
// special bricks appear (the double-gold stages from 15 on mix two themes, and stages 10, 20, 30 and 40 are all-out:
// every special brick met so far at once, a hard stage). Endless keeps the old mix.
const LEVELS_PER_STAGE = 5;
// 40 stages in eight zones (v3.12). Every 5th stage pays double gold. Past stage 40 the plan repeats on tougher numbers.
const MAIN_STAGES = 40;
// Themes (v3.28). mix: chance per brick (laser: per row) of the theme's special bricks; mod: added to BAL's
// density/orb/chest chances; shield: shield lines (BAL.shieldRow). HP: BAL.themeHp (calibrated, DESIGN.md v3.28).
const THEMES = {
  plain: { tag: 'PLAIN', mix: {}, get name() { return L('기본', 'Plain'); }, get tip() { return L('특수 벽돌 없음', 'No special bricks'); } },
  bomb: { tag: 'BOMBS', mix: { bomb: 0.15 }, get name() { return L('폭탄', 'Bombs'); }, get tip() { return L('깨지면 터져 주변 벽돌에 피해', 'Blows up its neighbours when broken'); } },
  slime: { tag: 'SLIMES', mix: { slime: 0.16 }, get name() { return L('슬라임', 'Slimes'); }, get tip() { return L('한 번 깨져도 작아져서 다시 버팀', 'Shrinks and holds on once when broken'); } },
  steel: { tag: 'STEEL', mix: { steel: 0.12 }, get name() { return L('강철', 'Steel'); }, get tip() { return L('체력 3배 · 깨면 XP와 골드를 더 줌', 'Triple HP · more XP and gold'); } },
  laser: { tag: 'LASERS', col: '#ff6ad5', mix: { laser: 0.32 }, get name() { return L('레이저', 'Lasers'); }, get tip() { return L('공이 닿으면 가로·세로로 레이저 발사', 'A ball sets off a laser across or down'); } },
  shield: { tag: 'SHIELD LINES', col: '#bcd4ff', mix: {}, shield: true, get name() { return L('철판 줄', 'Shield lines'); }, get tip() { return L('아래가 철판인 벽돌 줄 · 틈으로 위를 노리세요', 'Rows plated underneath · aim through the gaps'); } },
  chest: { tag: 'TREASURE', mix: {}, mod: { chest: 0.035, orb: 0.12 }, get name() { return L('보물', 'Treasure'); }, get tip() { return L('XP 상자(+LV)와 +1 공이 많음', 'Lots of XP chests (+LV) and +1 balls'); } },
  drift: { tag: 'DRIFTING BRICKS', mix: { drift: 0.3 }, mod: { density: -0.06 }, get name() { return L('움직이는 벽돌', 'Drifting bricks'); }, get tip() { return L('턴마다 화살표 쪽으로 한 칸 움직임', 'Moves one cell the way its arrow points, every turn'); } },
  regen: { tag: 'REGROWING BRICKS', mix: { regen: 0.22 }, get name() { return L('재생 벽돌', 'Regrowing bricks'); }, get tip() { return L(`그 턴에 안 맞으면 체력 ${Math.round(BAL.regenK * 100)}% 회복`, `Heals ${Math.round(BAL.regenK * 100)}% HP on a turn nothing hits it`); } },
  phase: { tag: 'PHANTOM BRICKS', mix: { phase: 0.25 }, get name() { return L('유령 벽돌', 'Phantom bricks'); }, get tip() { return L('한 턴씩 번갈아 흐려짐 · 흐릴 땐 공이 지나가고 피해도 없음', 'Fades every other turn · balls pass through and it takes no damage'); } },
  nest: { tag: 'NESTS', mix: { nest: 0.06 }, get name() { return L('둥지', 'Nests'); }, get tip() { return L('턴마다 옆 칸에 작은 벽돌을 낳음', 'Lays a small brick next to it every turn'); } },
};
// Marks of the new theme bricks (80-render.js) and the heal numbers.
const THEME_COL = { drift: '#7fd8ff', regen: '#5dff9b', phase: '#c9b6ff', nest: '#ffc46b' };
// v3.30 boss skills: a classic boss has the stronger form of its stage's theme bricks (THEME_BOSS; lasers and treasure have
// none). Levels 1-4: the boss and the main boss have one each (a two-theme stage takes turns); a 5th level's stage boss has
// all of the stage's, or the ones its plan entry lists (boss: 15, 20, 30 and 40, two or three). Endless and trick vaults:
// none. Boss HP x BAL.bossSkillHp per skill (bossSkillHpAt).
const THEME_BOSS = { shield: 'armor', regen: 'regen', slime: 'slime', phase: 'phase', drift: 'drift', nest: 'nest', steel: 'steel', bomb: 'bomb' };
const BOSS_SKILLS = {
  armor: { tag: 'ARMOUR', col: '#bcd4ff', get name() { return L('철갑', 'Armour'); }, get tip() { return L(`아래 피해 ${pct(BAL.armorBelow)}% · 옆 ${pct(BAL.armorSide)}% · 위를 노리세요`, `${pct(BAL.armorBelow)}% from below, ${pct(BAL.armorSide)}% from the sides · hit the top`); } },
  regen: { tag: 'REGROWTH', col: '#5dff9b', get name() { return L('재생', 'Regrowth'); }, get tip() { return L(`턴마다 체력 ${pct(BAL.bossRegen[0])}% 회복 · 안 맞은 턴엔 ${pct(BAL.bossRegen[1])}%`, `Heals ${pct(BAL.bossRegen[0])}% every turn · ${pct(BAL.bossRegen[1])}% on a turn nothing hits it`); } },
  slime: { tag: 'SECOND WIND', col: '#7dff5a', get name() { return L('부활', 'Second wind'); }, get tip() { return L(`한 번 쓰러져도 작아져서 체력 ${pct(BAL.bossSlime)}%로 다시 일어남`, `Gets back up once, smaller, with ${pct(BAL.bossSlime)}% HP`); } },
  phase: { tag: 'PHANTOM', col: '#c9b6ff', get name() { return L('유령', 'Phantom'); }, get tip() { return L('한 턴씩 번갈아 흐려짐 · 흐릴 땐 공이 지나가고 피해도 없음', 'Fades every other turn · then balls pass through, no damage'); } },
  drift: { tag: 'DRIFT', col: '#7fd8ff', get name() { return L('이동', 'Drift'); }, get tip() { return L('턴마다 화살표 쪽으로 한 칸 이동', 'Slides one cell the way its arrow points, every turn'); } },
  nest: { tag: 'NEST', col: '#ffc46b', get name() { return L('둥지', 'Nest'); }, get tip() { return L(`턴마다 주변 빈칸에 작은 벽돌을 ${BAL.bossNest}개씩 낳음`, `Lays ${BAL.bossNest} small bricks round it every turn`); } },
  steel: { tag: 'STEEL', col: '#cfd8e8', get name() { return L('강철', 'Steel'); }, get tip() { return L(`체력 ${fmtMul(bossSkillHpAt('steel', STG.s || 0))}배 · 쓰러뜨리면 골드 ${BAL.bossSteelGold}배`, `${fmtMul(bossSkillHpAt('steel', STG.s || 0))}x HP · ${BAL.bossSteelGold}x gold when it goes down`); } },
  bomb: { tag: 'BLAST', col: '#ff8a3d', get name() { return L('폭발', 'Blast'); }, get tip() { return L('쓰러질 때 크게 터져 주변 벽돌에 큰 피해', 'Blows up when it goes down, hitting the bricks round it'); } },
};
const skillNames = sk => sk.map(k => BOSS_SKILLS[k].name).join(' + ');
// One entry per stage of the campaign: its name and theme(s). Stage s uses landscape s (24-landscapes.js).
const STAGE_PLAN = [
  { t: ['plain'], ko: '첫걸음', en: 'First steps' },
  { t: ['plain'], ko: '벚꽃 언덕', en: 'Cherry hill' },
  { t: ['plain'], ko: '라벤더 들판', en: 'Lavender fields' },
  { t: ['bomb'], ko: '계단식 논의 불꽃', en: 'Fireworks on the terraces' },
  { t: ['chest'], ko: '초원의 보물', en: 'Treasure in the hills', gold: 2 },
  { t: ['slime'], ko: '산호 바다의 해파리', en: 'Coral jellies' },
  { t: ['drift'], ko: '떠다니는 섬', en: 'Drifting islands' },
  { t: ['laser'], ko: '해변의 레이저 쇼', en: 'Beach laser show' },
  { t: ['phase'], ko: '하늘 거울의 유령', en: 'Ghosts in the sky mirror' },
  { t: ['steel'], ko: '강철 절벽', en: 'Steel cliffs', gold: 2, all: true },
  { t: ['regen'], ko: '사막의 오아시스', en: 'Desert oasis' },
  { t: ['shield'], ko: '협곡의 지층', en: 'Canyon strata' },
  { t: ['nest'], ko: '바오밥 둥지', en: 'Baobab nests' },
  { t: ['laser'], ko: '노을 위 레이저', en: 'Lasers over the sunset' },
  { t: ['bomb', 'chest'], ko: '에게해 보물선', en: 'Aegean treasure ship', gold: 2, boss: ['bomb', 'armor'] },
  { t: ['phase'], ko: '오로라 유령', en: 'Aurora ghosts' },
  { t: ['drift'], ko: '떠다니는 빙산', en: 'Drifting icebergs' },
  { t: ['regen'], ko: '다시 쌓이는 눈', en: 'Snow that piles back' },
  { t: ['shield'], ko: '구름 기둥 성벽', en: 'Walls of cloud pillars' },
  { t: ['slime', 'regen'], ko: '안개 늪', en: 'Misty marsh', gold: 2, all: true, boss: ['slime', 'regen', 'drift'] },
  { t: ['nest'], ko: '별빛 초원의 둥지', en: 'Nests on the starlit steppe' },
  { t: ['laser'], ko: '관측소의 레이저', en: 'Observatory lasers' },
  { t: ['drift'], ko: '모래 폭풍', en: 'Sandstorm' },
  { t: ['steel'], ko: '거대한 바위', en: 'The great rock' },
  { t: ['nest', 'phase'], ko: '마른 나무 숲', en: 'Dead trees', gold: 2 },
  { t: ['regen'], ko: '정글 덩굴', en: 'Jungle vines' },
  { t: ['slime'], ko: '폭포의 이끼', en: 'Waterfall moss' },
  { t: ['shield'], ko: '사원의 수호자', en: 'Temple guardians' },
  { t: ['bomb'], ko: '화산 폭발', en: 'Eruption' },
  { t: ['slime', 'drift'], ko: '백워터', en: 'Backwaters', gold: 2, all: true, boss: ['slime', 'drift', 'nest'] },
  { t: ['laser'], ko: '네온 거리', en: 'Neon streets' },
  { t: ['drift'], ko: '러시아워', en: 'Rush hour' },
  { t: ['phase'], ko: '항구의 밤', en: 'Harbour night' },
  { t: ['steel'], ko: '마천루', en: 'Skyscrapers' },
  { t: ['chest', 'steel'], ko: '사막의 도시', en: 'Desert city', gold: 2 },
  { t: ['bomb'], ko: '피라미드의 함정', en: 'Pyramid traps' },
  { t: ['chest'], ko: '보물창고', en: 'The treasury' },
  { t: ['nest'], ko: '구름 위 둥지', en: 'Nests above the clouds' },
  { t: ['regen'], ko: '대리석 궁전', en: 'Marble palace' },
  { t: ['shield', 'steel'], ko: '최후의 장벽', en: 'The last wall', gold: 2, all: true, boss: ['armor', 'steel', 'regen'] },
];
// Past stage 40 the plain stages would be too tame: the repeats mix two themes instead.
const REPEAT_PLAIN = [['bomb', 'drift'], ['slime', 'laser'], ['phase', 'nest']];
// The stage's plan entry (s 0-based) and its theme keys (BAL.theme overrides them, for benches).
const stagePlan = s => STAGE_PLAN[s % MAIN_STAGES];
// All-out stages (P.all): their own themes, then every other theme met on an earlier stage (all of them past stage 40),
// treasure left out (it makes a level easier). Own themes come at mixW, the rest at allW (themeMix).
const stageAll = s => !BAL.theme && !!stagePlan(s).all;
function allThemes(s) {
  const own = stagePlan(s).t, keys = [...own], n = s >= MAIN_STAGES ? MAIN_STAGES : s % MAIN_STAGES;
  for (let i = 0; i < n; i++) for (const k of STAGE_PLAN[i].t) if (k !== 'plain' && k !== 'chest' && !keys.includes(k)) keys.push(k);
  return keys;
}
function stageThemes(s) {
  if (BAL.theme) return BAL.theme.split('+');
  const P = stagePlan(s), i = s % MAIN_STAGES;
  if (P.all) return allThemes(s);
  return s >= MAIN_STAGES && P.t[0] === 'plain' ? REPEAT_PLAIN[i % REPEAT_PLAIN.length] : P.t;
}
// "Theme · what it does" (two themes: just their names; all-out: how many kinds), the theme names for a banner, and
// the stage card's "Name · theme · what it does".
function themeText(keys, all) {
  if (all) return L(`총출동 · 특수 벽돌 ${keys.length}종이 한꺼번에 · 어려운 스테이지`, `All-out · ${keys.length} kinds of special bricks at once · a hard stage`);
  return keys.map(k => THEMES[k].name).join(' + ') + (keys.length === 1 ? ' · ' + THEMES[keys[0]].tip : '');
}
const themeNames = (keys, all) => all ? L('총출동', 'All-out') : keys.map(k => THEMES[k].name).join(' + ');
const stageText = s => { const P = stagePlan(s); return L(P.ko, P.en) + ' · ' + themeText(stageThemes(s), stageAll(s)); };
// A theme's HP factor at stage s (0-based). BAL.themeHp[k] is a number or [early, late]: stage 7 and stage 31,
// log-interpolated between them and held flat outside.
function themeHpAt(k, s) {
  const v = BAL.themeHp[k] || 1;
  if (typeof v === 'number') return v;
  return v[0] * Math.pow(v[1] / v[0], clamp((s - 6) / 24, 0, 1));
}
// The brick mix, the extra chances, shield lines and the HP factor of a set of themes at stage s. Two themes each
// come at mixW of their strength; the HP factor is plain's times each theme's own factor over plain's (to mixW).
// own (all-out stages): those keys come at mixW and the others at allW. shield: how often shield lines come (1 = the
// theme's full rate; an all-out stage's borrowed shield lines come at allW of it).
function themeMix(keys, s, own) {
  const mix = {}, mod = {}, Tp = themeHpAt('plain', s);
  let shield = 0, hp = Tp;
  for (const k of keys) {
    const T = THEMES[k], w = own ? (own.includes(k) ? BAL.mixW : BAL.allW) : keys.length > 1 ? BAL.mixW : 1;
    for (const a in T.mix) mix[a] = (mix[a] || 0) + T.mix[a] * w;
    for (const a in T.mod || {}) mod[a] = (mod[a] || 0) + T.mod[a] * w;
    if (T.shield) shield = Math.max(shield, own && !own.includes(k) ? w : 1);
    hp *= Math.pow(themeHpAt(k, s) / Tp, w);
  }
  return { mix, mod, shield, hp };
}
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
  const s = Math.floor(g / LEVELS_PER_STAGE), l = g % LEVELS_PER_STAGE, P = stagePlan(s), keys = stageThemes(s), all = stageAll(s);
  const M = themeMix(keys, s, all ? P.t : null);
  const last = l === LEVELS_PER_STAGE - 1, trick = last ? trickOf(s) : null;
  return { g, s, l, id: `${s + 1}-${l + 1}`, bosses: trick ? 1 : last ? 3 : 2, stageBoss: last, trick, faces: !trick, // faces: v3.23 structures (shield lines, bossTop)
    bossList: trick ? ['stage'] : last ? ['boss', 'boss', 'stage'] : ['boss', 'main'], bossSkills: bossSkillsOf(s, l, last, trick, all),
    hpMul: BAL.levelHp(g) * BAL.classicHard(g) * BAL.lateHp(g) * (trick ? 1 : BAL.structHp(g) * M.hp * stageHp(s)), goldMul: Math.pow(BAL.goldGrowth, g),
    themes: keys, all, mix: M.mix, mod: M.mod, shield: M.shield, gold: P.gold || 1, get text() { return stageText(s); }, land: s };
}
// The skills of each boss a level sends (in bossList order; see THEME_BOSS). BAL.bossSkill overrides them (benches).
function bossSkillsOf(s, l, last, trick, all) {
  const n = trick ? 1 : last ? 3 : 2, none = () => Array.from({ length: n }, () => []);
  if (trick || BAL.bossSkill === 'off') return none();
  if (BAL.bossSkill) return Array.from({ length: n }, () => BAL.bossSkill.split('+'));
  const P = stagePlan(s), own = (all ? P.t : stageThemes(s)).map(k => THEME_BOSS[k]).filter(Boolean), m = own.length;
  if (!m) return none();
  return Array.from({ length: n }, (_, i) => last && i === n - 1 ? (P.boss || own) : [own[(l + i) % m]]);
}
// A boss skill's HP factor at stage s (as themeHpAt), and what a ball hitting boss br on a face deals (1 top, 2 below,
// 0 a side; an armoured boss is plated below and on the sides).
function bossSkillHpAt(k, s) {
  const v = BAL.bossSkillHp[k] || 1;
  if (typeof v === 'number') return v;
  return v[0] * Math.pow(v[1] / v[0], clamp((s - 6) / 24, 0, 1));
}
const hasSk = (br, k) => !!br.sk && br.sk.includes(k);
function bossFace(br, f) {
  const A = hasSk(br, 'armor');
  return f === 1 ? BAL.bossTop : f === 2 ? (A ? BAL.armorBelow : BAL.bossBelow) : (A ? BAL.armorSide : BAL.bossSide);
}
// v3.28: each stage's HP against v3.27, so the themes keep the curve BAL.structM was tuned to (v3.23-v3.25) with the
// old mixes. It began as the part of structM a fit of those levels put down to their mix; then each stage's first level
// was benched against v3.27 and the gap folded in, twice for 12 stages (tools/qa/stagecmp.sh, stagefit.py); stages 7, 9,
// 27 and 35 also against v3.27 at the balance bench's own points, and the treasure stages 5, 15 and 37 again with the
// v3.28 cards, which show most where a level hands out many cards (DESIGN.md v3.28). v3.29: the all-out stages 10, 20,
// 30 and 40 are set apart instead, 0.6 logit (HP x1.6 bench, first level) below the mean of their four nearest stages
// in v3.27: a hard stage among its neighbours (DESIGN.md v3.29). v3.34: every stage's first level benched from progress
// points along today's workshop economy (144 first tries, tools/qa/stagetarget.py) and moved toward one curve: 97/94/91%
// for stages 1-3, then log-odds falling evenly from 88% (stage 4) to 76% (stage 40), all-out stages 0.6 logit lower;
// then benched again and set once more from both measurements (stagesecant.py); 14, 16 and 24 a third time from
// a line through all three (stagefit3.py). Stages 1, 3 and 4 were left where they were rather than made harder
// (DESIGN.md v3.34).
const STAGE_HP = [1.10, 0.72, 1.12, 1.12, 0.66, 1.63, 1.15, 1.00, 1.19, 0.67, 1.36, 0.77, 1.27, 1.79, 1.45, 1.89, 1.92, 1.34, 1.09, 1.61,
  1.19, 1.71, 1.24, 1.46, 1.20, 1.29, 0.97, 0.91, 1.20, 1.34, 0.75, 1.07, 1.10, 0.98, 0.69, 1.64, 0.93, 1.40, 2.05, 1.78];
const stageHp = s => STAGE_HP[s % MAIN_STAGES];
// Endless: one long run; every boss raises the level and moves to the next landscape.
// Brick HP follows the player's strength so upgrades don't trivialise it (and the weekly ranking stays
// fair): the workshop damage multiplier, raised (v3.13) toward BAL.endlessHp x the HP of the furthest
// classic level reached, which also reflects cards, balls, mastery and boosts, by at most endlessHpMax.
// Gold follows the bricks: it pays like the classic level whose bricks are as tough (see levelForHp).
const ENDLESS = { endless: true, id: 'ENDLESS', bosses: Infinity, hpMul: 1, goldMul: 1, mod: {}, mix: null, themes: [], gold: 1, land: 0 };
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
  const sk = STG.bossSkills ? STG.bossSkills[S.bossIdx] || [] : [];
  return { rank, sk, span: STG.faces ? BAL.bossSpans[rank] : BOSS_KIND[rank].span, hpMul: BOSS_KIND[rank].hp() * sk.reduce((m, k) => m * bossSkillHpAt(k, STG.s), 1) };
}
const isBigBoss = br => br.rank === 'main' || br.rank === 'stage';

// Turn as the difficulty curves see it: classic levels climb slower (see BAL.classicPace).
const effTurn = t => STG.endless ? t : t * BAL.classicPace;
// HP of an ordinary brick spawned on turn t in the current level.
const brickHp = t => BAL.hp(effTurn(t)) * STG.hpMul;
// Spawn chance for a brick kind in the current level. Classic (v3.28): the theme decides the special bricks
// (MIX_KINDS); endless keeps BAL's base chances for them. Density, +1 balls, chests and double HP: BAL plus the mods.
const MIX_KINDS = { bomb: 1, steel: 1, slime: 1, laser: 1, drift: 1, regen: 1, phase: 1, nest: 1 };
function chance(k, t) {
  if (MIX_KINDS[k] && STG.mix) return STG.mix[k] || 0;
  const f = BAL[k], base = f === undefined ? 0 : typeof f === 'function' ? f(k === 'density' ? effTurn(t) : t) : f;
  return base + (STG.mod[k] || 0);
}
// Clear reward: 60 base gold (x2 the first time), inflated like everything else in the level.
const clearBonus = (L, first) => Math.round(60 * (first ? 2 : 1) * L.goldMul);
const nextLevelIndex = () => SAVE.unlocked;
