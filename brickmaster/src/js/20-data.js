// In-run upgrade cards. desc(n) describes the card at its next level n.
const zapEvery = l => Math.max(4, 10 - l * 2);
// v3.22 balance (see DESIGN.md): power steps, and cards that grow with the volley so they keep up late
const POWER_STEP = () => BAL.powerStep; // 공격력 per card, in units of the run's base damage (BAL.powerStep)
const multiN = () => Math.round((6 + 0.1 * S.balls) * S.mf.multi); // 공 추가: 6 and 10% of the balls (was a flat 6)
const twinN = n => n * (BAL.twinK0 + Math.round(BAL.twinBall * S.balls)); // 거울 공: per level 5 and 10% of the balls (was 4)
const FIRE_K = n => 2.5 + 1.5 * n, FIRE_HP = n => BAL.fireHp0 + BAL.fireHpK * n, fireRad = n => BAL.fireRad0 + BAL.fireRadK * n; // 화염탄 blast: x power, plus this share of the broken brick's starting HP (v3.22)
const fmtDmg = d => d >= 100 ? fmtBig(d) : String(Math.round(d * 10) / 10);
const pct = x => String(+(x * 100).toFixed(2)); // 0.0005 -> '0.05', 0.12 -> '12'
// v3.27: a card's share-of-HP clause, left out while that share is 0. Bosses take none of it unless BAL.hpBossRef.
const hpPlus = x => !x ? '' : L(` + 최대 체력의 ${pct(x)}%`, ` + ${pct(x)}% of max HP`);
const hpBoss = x => !x || BAL.hpBossRef ? '' : L(' (보스는 체력 몫 없음)', ' (none of it on bosses)');
// 철구 (v3.17): no longer pierces. The iron ball bounces like the others but every hit lands hard: x ironMul on
// the brick it hits, and IRON_SPLASH of that shakes the bricks round it (the 4 sides; from level 2 the corners too).
// It used to plough through every brick at x1 / x2.2 / x3.4. Tuned with the skill benches (easy, hard, boss) to
// about the old card: a bouncing ball reaches far fewer bricks than one that ploughs through, so each hit is big.
const IRON_MUL = [0, 8, 13, 16], ironMul = n => IRON_MUL[Math.min(3, n)], IRON_SPLASH = 0.5;
// v3.27: as many again for every BAL.ironPer balls in the volley, so it keeps up when the volley grows late.
const ironN = () => S.lv.iron ? (S.lv.iron >= 3 ? 2 : 1) * (1 + (BAL.ironPer ? Math.floor(S.balls / BAL.ironPer) : 0)) : 0; // iron balls a volley
// 헤드샷 (v3.25): a ball coming down onto a brick (its top, or a side on the way down) deals topMul():
// x2, x2.5, x3 by level, the bonus scaled by the card's mastery and boost like other cards, and a brick it
// breaks passes the rest down (headDrop in 50-combat.js). Tops alone were too few and too high up to matter
// (a v3.25 bench: x2.5 on tops was worth a quarter of 연쇄 번개 at the same level).
const topMul = () => S.lv.headshot ? 1 + BAL.headK * (S.lv.headshot + 1) * S.mf.headshot : 1;
const UPG = {
  multi:  { tag: 'BALL+', get name() { return L('공 추가', 'Multi Ball'); },   max: 99, col: '#3ee6ff', w: 3,   desc: () => L(`발사하는 공 +${multiN()}개`, `+${multiN()} balls per shot`), apply() { S.balls += multiN(); } },
  power:  { tag: 'DMG+',   get name() { return L('공격력', 'Power'); },    max: 99, col: '#ff6b6b', w: 3,   desc: () => L(`모든 공격 피해 +${fmtDmg(S.unit * POWER_STEP() * S.mf.power)} (현재 ${fmtDmg(S.dmg)})`, `All damage +${fmtDmg(S.unit * POWER_STEP() * S.mf.power)} (now ${fmtDmg(S.dmg)})`), apply() { S.dmg += S.unit * POWER_STEP() * S.mf.power; } },
  crit:   { tag: 'CRIT',   get name() { return L('치명타', 'Critical'); },    max: 4,  col: '#ffd23f', w: 2,   desc: n => L(`${17 * n}% 확률로 4배 피해`, `${17 * n}% chance of 4× damage`), apply() { S.crit = S.critBase + 0.17 * S.lv.crit * S.mf.crit; } },
  fire:   { tag: 'FIRE',   get name() { return L('화염탄', 'Fireball'); },    max: 5,  col: '#ff8a3d', w: 2,   desc: n => L(`벽돌을 부수거나 보스를 3번 맞힐 때마다 불꽃 폭발 (공격력 ×${FIRE_K(n)} + 부서진 벽돌 원래 체력의 ${Math.round(FIRE_HP(n) * 100)}%, 레벨마다 범위도 커짐)`, `Breaking a brick, or every 3rd boss hit, sets off a blast: ×${FIRE_K(n)} power + ${Math.round(FIRE_HP(n) * 100)}% of the brick's starting HP, wider each level`), apply() {} },
  chain:  { tag: 'ZAP',    get name() { return L('연쇄 번개', 'Chain Zap'); }, max: 5,  col: '#a5e9ff', w: 2,   desc: n => L(`${zapEvery(n)}번 맞힐 때마다 가까운 벽돌 ${n + 1}개에 번개, 공격력 ×${BAL.zapK}${hpPlus(BAL.zapHp)} 피해${hpBoss(BAL.zapHp)}`, `Every ${zapEvery(n)} hits, lightning strikes ${n + 1} nearby bricks for ×${BAL.zapK} power${hpPlus(BAL.zapHp)}${hpBoss(BAL.zapHp)}`), apply() {} },
  pierce: { tag: 'PIERCE', get name() { return L('관통', 'Pierce'); },      max: 4,  col: '#b98cff', w: 1.5, desc: n => L(`${pct(BAL.pierceK * n)}% 확률로 벽돌을 뚫고 지나감`, `${pct(BAL.pierceK * n)}% chance to pass through a brick`), apply() { S.pierce = BAL.pierceK * S.lv.pierce * S.mf.pierce; } },
  split:  { tag: 'SPLIT',  get name() { return L('분열', 'Split'); },      max: 4,  col: '#ff9be0', w: 2,   desc: n => L(`공이 처음 맞힐 때 ${n + 1}갈래로 갈라짐 (갈라진 공은 피해 50%, 돌아오지 않음)`, `Balls split in ${n + 1} on their first hit (the split balls deal 50% and don't return)`), apply() {} },
  rush:   { tag: 'RUSH',   get name() { return L('폭주', 'Rampage'); },      max: 4,  col: '#ff6a3d', w: 2,   desc: n => L(`벽돌을 맞힐 때마다 그 공의 피해 +${Math.round(BAL.rushK * 100 * n)}%, 속도도 빨라짐`, `Each hit gives that ball +${Math.round(BAL.rushK * 100 * n)}% damage and more speed`), apply() {} },
  iron:   { tag: 'IRON',   get name() { return L('철구', 'Iron Ball'); },      max: 3,  col: '#b8c2d9', w: 1.6, desc: n => L(`매 턴 ${n >= 3 ? '처음 두 공이' : '첫 공이'} 무거운 쇠공이 되어${BAL.ironPer ? ` (공 ${BAL.ironPer}개마다 ${n >= 3 ? '둘' : '하나'} 더)` : ''} 맞힐 때마다 ${ironMul(n)}배 피해, 그 절반이 주변 ${n >= 2 ? 8 : 4}칸에 충격`, `Each turn ${n >= 3 ? 'your first two balls turn' : 'your first ball turns'} to heavy iron${BAL.ironPer ? ` (${n >= 3 ? 'two' : 'one'} more per ${BAL.ironPer} balls)` : ''}: ×${ironMul(n)} damage a hit, and half of it shakes the ${n >= 2 ? 8 : 4} bricks around`), apply() {} },
  encore: { tag: 'ENCORE', get name() { return L('앙코르', 'Encore'); },    max: 3,  col: '#ffe14d', w: 1.6, desc: n => L(`${n >= 3 ? '매 턴' : (4 - n) + '턴마다'} 반드시, 공이 모두 돌아오면 같은 방향으로 한 번 더 발사`, `${n >= 3 ? 'Every turn' : `Every ${4 - n} turns`}, once all balls are back, fire again the same way`), apply() {} },
  bounce: { tag: 'BOUNCE', get name() { return L('바운스 패드', 'Bounce Pad'); }, max: 3, col: '#5effa8', w: 1.8, desc: n => L(`바닥에 닿은 공이 ${10 + 10 * n}% 확률로 다시 튕겨 오름 (공마다 최대 ${n}번)`, `Balls hitting the floor bounce back up ${10 + 10 * n}% of the time (up to ${n}× each)`), apply() {} },
  acid:   { tag: 'ACID',   get name() { return L('부식', 'Acid'); },      max: 4,  col: '#a6ff3d', w: 1.8, desc: n => L(`맞힐 때마다 부식이 ${n}씩 쌓이고, 턴이 끝날 때 부식 1마다 공격력의 ${pct(BAL.acidK)}%${hpPlus(BAL.acidHp)} 피해${hpBoss(BAL.acidHp)}`, `Each hit adds ${n} acid; at turn end each acid deals ${pct(BAL.acidK)}% of power${hpPlus(BAL.acidHp)}${hpBoss(BAL.acidHp)}`), apply() {} },
  headshot: { tag: 'HEADSHOT', get name() { return L('헤드샷', 'Headshot'); }, max: 3, col: '#ff4170', w: 1.8, desc: n => L(`공이 위에서 내려찍으면 피해 ×${fmtMul(1 + BAL.headK * (n + 1))} (벽돌 위쪽, 또는 내려오며 옆쪽), 그 벽돌을 부수면 남은 피해가 아래로`, `Balls striking down deal ×${fmtMul(1 + BAL.headK * (n + 1))} (a brick's top, or its side on the way down); breaking it sends the rest down`), apply() {} },
  xp:     { tag: 'XP',     get name() { return L('학습', 'Study'); },      max: 3,  col: '#c6ff5e', w: 0.9, desc: n => L(`경험치 획득 +${40 * n}% (레벨업이 빨라짐)`, `+${40 * n}% XP (level up sooner)`), apply() {} },
  // Unlockable cards: they open when the stage milestone is cleared (need = levels cleared) and join
  // the level-up pool once bought in the workshop (price in gold, sized to that point of the game).
  meteor: { tag: 'METEOR', get name() { return L('운석', 'Meteor'); },      max: 4,  col: '#ffb13b', w: 2,   need: 25,  price: 25000, desc: n => L(`발사할 때마다 가장 아래쪽 벽돌 ${n + 2}개에 운석이 떨어져 그 벽돌과 주변 8칸에 공격력 ×${BAL.meteorK}${hpPlus(BAL.meteorHp)} 피해${hpBoss(BAL.meteorHp)}`, `Each shot drops meteors on the ${n + 2} lowest bricks, hitting them and the 8 cells around for ×${BAL.meteorK} power${hpPlus(BAL.meteorHp)}${hpBoss(BAL.meteorHp)}`), apply() {} },
  frost:  { tag: 'FROST',  get name() { return L('서리', 'Frost'); },      max: 4,  col: '#8fe3ff', w: 1.8, need: 50,  price: 500000, desc: n => L(`맞은 벽돌이 얼어붙어 이번 턴과 다음 턴 동안 받는 피해 +${Math.round(BAL.frostK * 100 * n)}%`, `Hit bricks freeze: +${Math.round(BAL.frostK * 100 * n)}% damage taken this turn and next`), apply() {} },
  twin:   { tag: 'TWIN',   get name() { return L('거울 공', 'Mirror Ball'); },   max: 3,  col: '#ff7ae0', w: 1.8, need: 75,  price: 12e6, desc: n => L(`매 턴 거울 방향으로 공 ${twinN(n)}개가 함께 발사됨 (돌아오지 않음)`, `Each turn ${twinN(n)} mirrored balls fly with yours (they don't return)`), apply() {} },
  void:   { tag: 'VOID',   get name() { return L('블랙홀', 'Black Hole'); },    max: 3,  col: '#a98bff', w: 1.6, need: 100, price: 250e6, desc: n => L(`${n >= 3 ? '매 턴' : (4 - n) + '턴마다'} 턴 끝에 아래쪽에서 벽돌이 가장 몰린 곳에 블랙홀, 주변 벽돌에 공격력 ×${BAL.voidK0 + BAL.voidK * n}${hpPlus(BAL.voidHp0 + BAL.voidHpK * n)} 피해${hpBoss(BAL.voidHp0 + BAL.voidHpK * n)}`, `${n >= 3 ? 'Every turn' : `Every ${4 - n} turns`}, a black hole opens where the lowest bricks are thickest: ×${BAL.voidK0 + BAL.voidK * n} power${hpPlus(BAL.voidHp0 + BAL.voidHpK * n)} around it${hpBoss(BAL.voidHp0 + BAL.voidHpK * n)}`), apply() {} },
};
// Gamble cards (v3.21): now and then (BAL.gambleChance of level-up screens) one of the cards is a gamble.
// It pays far more than a card or nothing at all, and on average about as much as a card: 공 도박 is 40% of
// 15 balls + 25% of the balls, about the 6 + 10% of 공 추가; 화력 도박 30% of 1.33 units, the 0.4 of 공격력 (v3.22). They have no levels, and
// mastery of the matching card (공 추가, 공격력) makes them pay more, as it does the card.
const gBalls = () => Math.round((15 + 0.25 * S.balls) * S.mf.multi), gPower = () => S.unit * POWER_STEP() / 0.3 * S.mf.power; // 30% of it pays, as much as a card on average
const jackpotCards = () => Object.keys(UPG).filter(k => S.lv[k] > 0 && S.lv[k] < UPG[k].max);
const GAMBLES = {
  balls:   { p: 0.4, w: 3, get name() { return L('공 도박', 'Ball Gamble'); }, get prize() { return L(`공 +${gBalls()}개`, `+${gBalls()} balls`); }, tag: () => `+${gBalls()} BALLS`, apply() { S.balls += gBalls(); } },
  power:   { p: 0.3, w: 2.4, get name() { return L('화력 도박', 'Power Gamble'); }, get prize() { return L(`공격력 +${fmtDmg(gPower())}`, `Power +${fmtDmg(gPower())}`); }, tag: () => 'POWER UP', apply() { S.dmg += gPower(); } },
  double:  { p: 0.5, w: 2, get name() { return L('더블 찬스', 'Double or Nothing'); }, get prize() { return L('능력 2개를 고름', 'Pick 2 abilities'); }, tag: () => 'DOUBLE', apply() { S.pendingLevels += 2; } },
  jackpot: { p: 0.2, w: 1.2, ok: () => jackpotCards().length >= 4, get name() { return L('잭팟', 'Jackpot'); }, get prize() { return L(`가진 능력 ${jackpotCards().length}개 모두 +1레벨`, `All ${jackpotCards().length} of your abilities +1 level`); }, tag: () => 'JACKPOT', apply() { for (const k of jackpotCards()) { S.lv[k]++; UPG[k].apply(); } } },
};
const GAMBLE_COL = '#ffd23f';
const isGamble = k => k.startsWith('g:'), gambleOf = k => GAMBLES[k.slice(2)];
// Base cards are always in the pool; unlockable ones once bought.
const cardOpen = k => !UPG[k].need || !!(SAVE.cards && SAVE.cards[k]);

// Card icons: 24x24 stroke paths drawn in the card's colour circle.
const ICONS = {
  multi: '<circle cx="7" cy="16" r="3.2"/><circle cx="17" cy="16" r="3.2"/><circle cx="12" cy="7" r="3.2"/>',
  power: '<path d="M14.5 3.5h6v6l-9.5 9.5-6-6z"/><path d="M4 16l4 4M2.5 21.5l3-3"/>',
  crit: '<circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5"/><circle cx="12" cy="12" r="1.2"/>',
  fire: '<path d="M12 2.5c1 4 6.5 6 6.5 11.5a6.5 6.5 0 0 1-13 0c0-3 2-4.5 2.2-7.5 2 1.2 3 3 3 5 1.3-2 1.6-5.6 1.3-9z"/>',
  chain: '<path d="M13.5 2L5 13.5h6.5L10 22l9-12h-6.5z"/>',
  pierce: '<rect x="9" y="4.5" width="6" height="15" rx="1.5"/><path d="M1.5 12h21M18.5 8l4 4-4 4"/>',
  split: '<path d="M12 22v-9M12 13L6 4.5M12 13l6-8.5M3.5 6.5L6 4.5l2.2 2.3M20.5 6.5L18 4.5l-2.2 2.3"/>',
  rush: '<path d="M3 17c4 0 5-3 8-3s4 3 8 3M3 11c4 0 5-3 8-3s4 3 8 3"/><path d="M17 4l3 3-3 3"/>',
  iron: '<circle cx="10.5" cy="13.5" r="7.5"/><path d="M7 11.5a4 4 0 0 1 3.5-2.8"/><path d="M17.8 6.2l2.4-2.4M19.6 9.6l2.9-.7M14.4 4.4l.7-2.9"/>', // a heavy ball striking, with impact lines
  encore: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 3.5v5.2h-5.2"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20.5v-5.2h5.2"/>',
  bounce: '<path d="M2.5 19.5h19"/><path d="M5 19.5l2-4h10l2 4"/><circle cx="12" cy="6.5" r="3"/><path d="M12 10.5v2"/>',
  acid: '<path d="M12 2.8s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5"/>',
  shield: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  headshot: '<rect x="4" y="15.5" width="16" height="5.5" rx="1.5"/><path d="M12 2.5v9.5M8 8.5l4 4 4-4"/><path d="M4.5 12.5L2.5 11M19.5 12.5l2-1.5"/>', // a blow coming down on a brick's top
  xp: '<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"/>',
  meteor: '<circle cx="15.5" cy="15.5" r="5"/><path d="M11.5 11.5L3 3M14 9.5L8 3.5M9.5 14L3.5 8"/>',
  frost: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>',
  twin: '<circle cx="7" cy="14" r="3.2"/><circle cx="17" cy="14" r="3.2"/><path d="M7 10.5L10 4M17 10.5L14 4M12 3v18" stroke-dasharray="2 2"/>',
  void: '<circle cx="12" cy="12" r="3"/><path d="M12 4a8 8 0 0 1 8 8M20 12a8 8 0 0 1-8 8M12 20a8 8 0 0 1-8-8M4 12a8 8 0 0 1 8-8" transform="rotate(25 12 12)"/>',
  dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.3" cy="8.3" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="15.7" cy="15.7" r="1.5" fill="currentColor" stroke="none"/>',
  heal: '<path d="M12 20.5s-8-4.8-8-10.8a4.4 4.4 0 0 1 8-2.6 4.4 4.4 0 0 1 8 2.6c0 6-8 10.8-8 10.8z"/><path d="M12 9v6.5M8.8 12.2h6.4"/>',
};

// The one-off shield that can be offered once per run (rewarded-ad placeholder).
const SHIELD_COL = '#6ec8ff';

// Permanent upgrades bought with gold in the workshop. Each next level costs the last price times a
// step that itself grows (r0, r0 + dr, r0 + 2dr ...), so prices climb faster and faster. 기본 화력
// has no cap: multiplying damage is how the player keeps up with inflating brick HP.
// v3.30: the capped lines go on past their old top (omax) with smaller steps, so the workshop lasts the whole campaign
// (before, a player who replays levels had every line but 기본 화력 full by stage 11). Level l >= omax costs x0 * xr^(l - omax),
// priced on the classic income curve so a player who never replays a level buys the last ones around 38-1..40-5
// (DESIGN.md v3.30). v(l) is a line's whole effect at level l, as the game reads it; desc shows what the next level adds.
const dmgMult = P => Math.pow(BAL.dmgStep, P);
// a line of steps a (levels 1..omax) then b (the levels after): its total at level l, and the step level l + 1 adds
const twoStep = (a, b, omax) => ({ v: l => a * Math.min(l, omax) + b * Math.max(0, l - omax), st: l => l < omax ? a : b });
const META_XP = twoStep(0.1, 0.05, 5), META_GOLD = twoStep(0.15, 0.05, 5), META_BG = twoStep(0.3, 0.1, 5), META_GA = twoStep(0.2, 0.1, 5), META_BD = twoStep(0.15, 0.05, 5);
const ampV = l => Math.pow(1.15, Math.min(l, 5)) * Math.pow(1.05, Math.max(0, l - 5)), ampSt = l => l < 5 ? 1.15 : 1.05;
const META = {
  balls: { get name() { return L('시작 공', 'Starting Balls'); },   max: 15, omax: 10, x0: 6e7, xr: 30, base: 60,   r0: 3,    dr: 0.3, desc: l => L(`시작할 때 공 +1 (지금 ${BAL.startBalls + l}개)`, `+1 ball at the start (now ${BAL.startBalls + l})`) },
  power: { get name() { return L('기본 화력', 'Base Power'); }, max: Infinity, base: 200,  r0: 1.32, dr: 0, p1: 36, r1: 1.25,   desc: l => L(`공격력 ×${BAL.dmgStep}씩 곱해짐 (지금 ×${fmtMul(dmgMult(l))})`, `Damage ×${BAL.dmgStep} per level (now ×${fmtMul(dmgMult(l))})`) },
  xp:    { get name() { return L('훈련', 'Training'); },      max: 15, omax: 5, x0: 1.2e6, xr: 7, v: META_XP.v, base: 250,  r0: 4,    dr: 1,   desc: l => L(`경험치 획득 +${pct(META_XP.st(l))}% (지금 +${pct(META_XP.v(l))}%)`, `+${pct(META_XP.st(l))}% XP (now +${pct(META_XP.v(l))}%)`) },
  start: { get name() { return L('선행 연구', 'Head Start'); }, max: 3, omax: 2, x0: 5e9, xr: 1, base: 8000, r0: 50,   dr: 0,   desc: l => L(`시작할 때 능력 1개 선택 (지금 ${l}개)`, `Pick 1 ability when a run starts (now ${l})`) },
  gold:  { get name() { return L('수집가', 'Collector'); },    max: 15, omax: 5, x0: 2.5e6, xr: 6.6, v: META_GOLD.v, base: 300,  r0: 4,    dr: 1,   desc: l => L(`골드 획득 +${pct(META_GOLD.st(l))}% (지금 +${pct(META_GOLD.v(l))}%)`, `+${pct(META_GOLD.st(l))}% gold (now +${pct(META_GOLD.v(l))}%)`) },
  // Lines that open at stage milestones (need = levels cleared), priced for that point of the game.
  reroll:   { get name() { return L('다시 뽑기', 'Reroll'); },   max: 5, omax: 3, x0: 1e7, xr: 33000, base: 15000, r0: 3,   dr: 0.5, need: 25,  desc: l => L(`판마다 레벨업 카드 다시 뽑기 +1번 (지금 ${l}번)`, `+1 card reroll per run (now ${l})`) },
  bossGold: { get name() { return L('보스 사냥꾼', 'Boss Hunter'); }, max: 15, omax: 5, x0: 2.5e8, xr: 4, v: META_BG.v, base: 3e5,   r0: 2.5, dr: 0.3, need: 50,  desc: l => L(`보스 골드 +${pct(META_BG.st(l))}% (지금 +${pct(META_BG.v(l))}%)`, `+${pct(META_BG.st(l))}% boss gold (now +${pct(META_BG.v(l))}%)`) },
  amp:      { get name() { return L('증폭기', 'Amplifier'); },     max: 15, omax: 5, x0: 5e9, xr: 3.2, v: ampV, base: 2e7,   r0: 3,   dr: 0.5, need: 60,  desc: l => L(`모든 피해 ×${ampSt(l)}씩 곱해짐 (지금 ×${fmtMul(ampV(l))})`, `All damage ×${ampSt(l)} per level (now ×${fmtMul(ampV(l))})`) },
  wide:     { get name() { return L('넓은 선택', 'Wide Choice'); },   max: 1, base: 1e7,   r0: 1,   dr: 0,   need: 75,  desc: l => L(`레벨업 때 카드 4장 중에서 고르기${l ? ' (보유)' : ''}`, `Choose from 4 cards on level-up${l ? ' (owned)' : ''}`) },
  goldAmp:  { get name() { return L('황금 손', 'Golden Touch'); },    max: 15, omax: 5, x0: 5e10, xr: 2.5, v: META_GA.v, base: 5e8,   r0: 2.5, dr: 0.3, need: 85,  desc: l => L(`받는 골드 +${pct(META_GA.st(l))}%씩, 다른 보너스에 곱해짐 (지금 ×${fmtMul(1 + META_GA.v(l))})`, `+${pct(META_GA.st(l))}% gold per level, on top of other bonuses (now ×${fmtMul(1 + META_GA.v(l))})`) },
  bossDmg:  { get name() { return L('보스 저격', 'Boss Sniper'); },   max: 15, omax: 5, x0: 2.5e10, xr: 2.6, v: META_BD.v, base: 1.5e8, r0: 2.5, dr: 0.3, need: 100, desc: l => L(`보스에게 주는 피해 +${pct(META_BD.st(l))}% (지금 +${pct(META_BD.v(l))}%)`, `+${pct(META_BD.st(l))}% damage to bosses (now +${pct(META_BD.v(l))}%)`) },
};
// a line's effect at the player's level (xp, gold, bossGold, goldAmp, bossDmg: a share; amp: a multiplier)
const metaV = k => META[k].v(SAVE.meta[k] || 0);
// Rewards for total stars (600 in the 40-stage campaign since v3.12). They apply on their own once reached.
const STAR_REWARDS = [
  { at: 15, get text() { return L('시작 공 +1', '+1 starting ball'); } },
  { at: 40, get text() { return L('판마다 카드 다시 뽑기 +1번', '+1 card reroll every run'); } },
  { at: 70, get text() { return L('판 시작 때 무작위 능력 1개', 'A random ability at the start of each run'); } },
  { at: 110, get text() { return L('경험치 +15%', '+15% XP'); } },
  { at: 160, get text() { return L('골드 +20%', '+20% gold'); } },
  { at: 220, get text() { return L('공격력 ×1.3', 'Damage ×1.3'); } },
  { at: 300, get text() { return L('황금 공 스킨', 'Golden ball skin'); } },
  { at: 400, get text() { return L('공격력 ×1.25', 'Damage ×1.25'); } },
  { at: 500, get text() { return L('골드 +25%', '+25% gold'); } },
  { at: 600, get text() { return L('다이아몬드 공 스킨', 'Diamond ball skin'); } },
];
const starPerk = i => totalStars() >= STAR_REWARDS[i].at;

// Card mastery: a card gains points from every run it is held in: its level, +2 on a clear. Endless
// runs level up so often that they earn a fifth of that (MASTERY_ENDLESS).
// v3.10: early levels come quickly and later ones slowly, but each later level is worth more.
// Level L costs 2.2·1.14^(L-1) points (cumulative masteryNeed: level 10 at 43, 20 at 201, 30 at 785)
// and adds +1% for levels 1-10, +2% for 11-20, +3% for 21-30 (+10/+30/+60% in total).
// (v3.1-v3.9: 3L + 0.4L² points and +1% a level, +30% at level 30 after 450 points. v2.5: 5 levels
// of +6% at 4/12/30/60/100 points, so one run could already give +6%.)
const MASTERY_MAX = 30, MASTERY_ENDLESS = 0.2;
const masteryNeed = L => Math.ceil(2.2 * (Math.pow(1.14, L) - 1) / 0.14);
const masteryStep = L => L <= 10 ? 1 : L <= 20 ? 2 : 3; // % that reaching level L adds
const masteryBonus = L => (Math.min(L, 10) + 2 * clamp(L - 10, 0, 10) + 3 * clamp(L - 20, 0, 10)) / 100;
const masteryLv = k => { const p = (SAVE.mastery && SAVE.mastery[k]) || 0; let L = 0; while (L < MASTERY_MAX && p >= masteryNeed(L + 1)) L++; return L; };

// Specialisations: one playstyle at a time, free to switch between runs (need = levels cleared).
const SPECS = {
  balance: { get name() { return L('균형', 'Balanced'); }, need: 0,  get desc() { return L('특화 없음', 'No specialisation'); } },
  multi:   { get name() { return L('다탄', 'Barrage'); }, need: 10, get desc() { return L('시작 공 +3, 공격력 -15%', '+3 starting balls, −15% damage'); } },
  snipe:   { get name() { return L('한 방', 'One Shot'); }, need: 10, get desc() { return L('시작 공 -2, 공격력 +35%, 치명타 +5%', '−2 starting balls, +35% damage, +5% crit'); } },
  blast:   { get name() { return L('폭발', 'Demolition'); }, need: 35, get desc() { return L('폭탄·화염·운석·블랙홀 피해 +50%, 시작 공 -1', '+50% bomb, fire, meteor and black hole damage, −1 starting ball'); } },
};

// Card enhancement (카드 강화): from 3-5, gold buys up to 5 levels per card, each +10% to that card's
// effect on top of mastery. Price x5 a level; new cards start from half their purchase price.
// v3.30: 5 more levels of +5% each (ENH_OLD -> ENH_MAX), the same price for every card from about stage 21 (ENH_X0 x ENH_XR
// a level), and at least 1.5x the level before (a new card's own prices run higher until they meet it).
const ENH_NEED = 15, ENH_OLD = 5, ENH_MAX = 10, ENH_STEP = 0.1, ENH_STEP2 = 0.05, ENH_X0 = 1.2e8, ENH_XR = 16;
const enhLv = k => (SAVE.enh && SAVE.enh[k]) || 0;
const enhBonus = l => ENH_STEP * Math.min(l, ENH_OLD) + ENH_STEP2 * Math.max(0, l - ENH_OLD);
const enhStep = l => l < ENH_OLD ? ENH_STEP : ENH_STEP2;
function enhCost(k, l) {
  const base = Math.max(10000, (UPG[k].price || 0) / 2);
  let c = base * Math.pow(5, Math.min(l, ENH_OLD - 1));
  for (let i = ENH_OLD; i <= l; i++) c = Math.max(c * 1.5, ENH_X0 * Math.pow(ENH_XR, i - ENH_OLD));
  return niceCost(c);
}
const cardMul = k => 1 + masteryBonus(masteryLv(k)) + enhBonus(enhLv(k));

// Ball skins (cosmetic), unlocked by progress.
const SKINS = [
  { id: 'neon',    get name() { return L('네온', 'Neon'); },   col: null,      open: () => true,                     req: '' },
  { id: 'ember',   get name() { return L('불씨', 'Ember'); },   col: '#ff8a3d', open: () => SAVE.unlocked >= 25,      get req() { return L('5-5 클리어', 'Clear 5-5'); } },
  { id: 'toxic',   get name() { return L('독', 'Toxic'); },     col: '#7dff4d', open: () => SAVE.unlocked >= 50,      get req() { return L('10-5 클리어', 'Clear 10-5'); } },
  { id: 'violet',  get name() { return L('보라 별', 'Violet Star'); }, col: '#c08bff', open: () => SAVE.unlocked >= 75,      get req() { return L('15-5 클리어', 'Clear 15-5'); } },
  { id: 'crystal', get name() { return L('결정', 'Crystal'); },   col: '#8fe3ff', open: () => SAVE.unlocked >= 100,      get req() { return L('20-5 클리어', 'Clear 20-5'); } },
  { id: 'rainbow', get name() { return L('무지개', 'Rainbow'); }, col: 'rainbow', open: () => totalStars() >= 150,      get req() { return L('별 150개', '150 stars'); } },
  { id: 'gold',    get name() { return L('황금', 'Gold'); },   col: '#ffd23f', open: () => totalStars() >= 300,      get req() { return L('별 300개', '300 stars'); } },
  // v3.12: the second half of the campaign
  { id: 'aurora',  get name() { return L('오로라', 'Aurora'); }, col: '#6ff2c6', open: () => SAVE.unlocked >= 125,      get req() { return L('25-5 클리어', 'Clear 25-5'); } },
  { id: 'jade',    get name() { return L('비취', 'Jade'); },   col: '#39ff88', open: () => SAVE.unlocked >= 150,      get req() { return L('30-5 클리어', 'Clear 30-5'); } },
  { id: 'neon2',   get name() { return L('네온 핑크', 'Neon Pink'); }, col: '#ff2bd6', open: () => SAVE.unlocked >= 175, get req() { return L('35-5 클리어', 'Clear 35-5'); } },
  { id: 'legend',  get name() { return L('전설', 'Legend'); }, col: '#ffb000', open: () => SAVE.unlocked >= 200,      get req() { return L('40-5 클리어', 'Clear 40-5'); } },
  { id: 'diamond', get name() { return L('다이아몬드', 'Diamond'); }, col: '#e8fbff', open: () => totalStars() >= 600, get req() { return L('별 600개', '600 stars'); } },
  // v3.31 perfect skins: 3 stars on every level of a 10-stage block (perfect: the block, 0 = stages 1-10). Drawn with their own
  // body, glow and trail effect (fx, 80-render.js SKIN_FX); col is the plain colour for the few places that fill a ball flat.
  { id: 'starlight', get name() { return L('별빛', 'Starlight'); }, col: '#ffe08a', fx: 'star', perfect: 0, open: () => perfectDone(0), get req() { return perfectReq(0); } },
  { id: 'comet',     get name() { return L('혜성', 'Comet'); },     col: '#8fe8ff', fx: 'comet', perfect: 1, open: () => perfectDone(1), get req() { return perfectReq(1); } },
  { id: 'galaxy',    get name() { return L('은하', 'Galaxy'); },    col: '#b98cff', fx: 'galaxy', perfect: 2, open: () => perfectDone(2), get req() { return perfectReq(2); } },
  { id: 'nova',      get name() { return L('초신성', 'Supernova'); }, col: '#ffb46b', fx: 'nova', perfect: 3, open: () => perfectDone(3), get req() { return perfectReq(3); } },
];
// Perfect skins: a block is PERFECT_STAGES stages; done when every one of its levels has 3 stars (stars past stage 40 do not count).
const PERFECT_STAGES = 10, PERFECT_BLOCKS = 4;
const perfectLevels = () => PERFECT_STAGES * LEVELS_PER_STAGE;
function perfectCount(b) { let n = 0; for (let g = b * perfectLevels(); g < (b + 1) * perfectLevels(); g++) if ((SAVE.stars[g] || 0) >= 3) n++; return n; }
const perfectDone = b => perfectCount(b) >= perfectLevels();
const perfectReq = b => L(`${b * PERFECT_STAGES + 1}~${(b + 1) * PERFECT_STAGES}스테이지 모든 레벨 별 3개`, `3 stars on every level of stages ${b * PERFECT_STAGES + 1}-${(b + 1) * PERFECT_STAGES}`);
// v3.35 auras: the light around the ball (its glow, trail and the launcher's halo), picked in the workshop next to the
// skins. 'stage' is the old look: the stage's light, or a perfect skin's own. col is one colour, or colours the aura
// flows through (period: ms a round; flame flickers, hot near the ball and red down the trail). Unlocked by progress,
// between the ball skins' milestones; no gold, so the economy is untouched.
const AURAS = [
  { id: 'stage',   get name() { return L('기본', 'Default'); }, col: null, open: () => true, get req() { return L('스테이지 빛', 'Stage light'); } },
  { id: 'snow',    get name() { return L('순백', 'Snow'); },    col: '#ffffff', open: () => true, req: '' },
  { id: 'ice',     get name() { return L('얼음', 'Ice'); },     col: '#3ee6ff', open: () => SAVE.unlocked >= 15,  get req() { return L('3-5 클리어', 'Clear 3-5'); } },
  { id: 'blossom', get name() { return L('벚꽃', 'Blossom'); }, col: '#ff6ad5', open: () => SAVE.unlocked >= 40,  get req() { return L('8-5 클리어', 'Clear 8-5'); } },
  { id: 'flame',   get name() { return L('불꽃', 'Flame'); },   col: ['#fff0a0', '#ffb02a', '#ff6a1a', '#ff3b1a'], flame: true, open: () => SAVE.unlocked >= 65, get req() { return L('13-5 클리어', 'Clear 13-5'); } },
  { id: 'forest',  get name() { return L('숲', 'Forest'); },    col: '#39ff88', open: () => SAVE.unlocked >= 90,  get req() { return L('18-5 클리어', 'Clear 18-5'); } },
  { id: 'violet',  get name() { return L('보라', 'Violet'); },  col: '#a070ff', open: () => SAVE.unlocked >= 115, get req() { return L('23-5 클리어', 'Clear 23-5'); } },
  { id: 'aurora',  get name() { return L('오로라', 'Aurora'); }, col: ['#39ff88', '#3ee6ff', '#4d7cff', '#a070ff'], period: 2600, open: () => SAVE.unlocked >= 140, get req() { return L('28-5 클리어', 'Clear 28-5'); } },
  { id: 'crimson', get name() { return L('진홍', 'Crimson'); }, col: '#ff3355', open: () => SAVE.unlocked >= 165, get req() { return L('33-5 클리어', 'Clear 33-5'); } },
  { id: 'gold',    get name() { return L('황금', 'Gold'); },    col: '#ffc83d', open: () => totalStars() >= 200, get req() { return L('별 200개', '200 stars'); } },
  { id: 'rainbow', get name() { return L('무지개', 'Rainbow'); }, col: ['#ff3b3b', '#ff8c1a', '#ffd400', '#7dff4d', '#3ee6ff', '#4d7cff', '#b44dff', '#ff4fa3'], period: 1500, open: () => totalStars() >= 400, get req() { return L('별 400개', '400 stars'); } },
];
// Workshop 'new' marks: ball skins are 's:id', auras 'a:id' (SAVE.skinSeen)
const lookOpen = () => SKINS.filter(s => s.open()).map(s => 's:' + s.id).concat(AURAS.filter(a => a.open()).map(a => 'a:' + a.id));
// Prices keep 3 significant digits (5G steps under 1,000), so the price shown is the price paid.
const niceCost = c => c < 1000 ? Math.max(5, Math.round(c / 5) * 5) : (p => Math.round(c / p) * p)(Math.pow(10, Math.floor(Math.log10(c)) - 2));
function metaCost(k, l) { const m = META[k]; if (m.omax !== undefined && l >= m.omax) return niceCost(m.x0 * Math.pow(m.xr, l - m.omax)); let c = m.base; for (let i = 0; i < l; i++) c *= i >= m.p1 ? m.r1 : m.r0 + m.dr * i; return niceCost(c); }
// The most levels line k can have now: 기본 화력's ceiling rises with progress (v3.24, BAL.powerCap)
function metaMax(k) { return k === 'power' ? BAL.powerCap(SAVE.unlocked) : META[k].max; }
// The level whose first clear lifts 기본 화력's ceiling to lv (default: one above today's), as its index, or -1
function powerCapNext(lv = BAL.powerCap(SAVE.unlocked) + 1) { for (let u = SAVE.unlocked + 1; u <= SAVE.unlocked + 400; u++) if (BAL.powerCap(u) >= lv) return u - 1; return -1; }
