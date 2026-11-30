// In-run upgrade cards. desc(n) describes the card at its next level n.
const zapEvery = l => Math.max(4, 10 - l * 2);
const fmtDmg = d => d >= 100 ? fmtBig(d) : String(Math.round(d * 10) / 10);
// 철구 damage: x1 at level 1 (piercing everything is the strength), then +1.2 a level.
const ironMul = n => Math.round((1.2 * n - 0.2) * 10) / 10;
const UPG = {
  multi:  { tag: 'BALL+4', name: '공 추가',   max: 99, col: '#3ee6ff', w: 3,   desc: () => `발사하는 공 +${Math.round(4 * S.mf.multi)}개`, apply() { S.balls += Math.round(4 * S.mf.multi); } },
  power:  { tag: 'DMG+',   name: '공격력',    max: 99, col: '#ff6b6b', w: 3,   desc: () => `모든 공격 피해 +${fmtDmg(S.unit * 0.6 * S.mf.power)} (현재 ${fmtDmg(S.dmg)})`, apply() { S.dmg += S.unit * 0.6 * S.mf.power; } },
  crit:   { tag: 'CRIT',   name: '치명타',    max: 4,  col: '#ffd23f', w: 2,   desc: n => `${15 * n}% 확률로 3배 피해`, apply() { S.crit = S.critBase + 0.15 * S.lv.crit * S.mf.crit; } },
  fire:   { tag: 'FIRE',   name: '화염탄',    max: 5,  col: '#ff8a3d', w: 2,   desc: n => `벽돌을 부수면 주변에 불꽃 폭발 (공격력 ×${n + 1.5}, 레벨마다 범위도 커짐)`, apply() {} },
  chain:  { tag: 'ZAP',    name: '연쇄 번개', max: 5,  col: '#a5e9ff', w: 2,   desc: n => `${zapEvery(n)}번 맞힐 때마다 가까운 벽돌 ${n + 1}개에 번개가 떨어짐`, apply() {} },
  pierce: { tag: 'PIERCE', name: '관통',      max: 4,  col: '#b98cff', w: 1.5, desc: n => `${10 * n}% 확률로 벽돌을 뚫고 지나감`, apply() { S.pierce = 0.1 * S.lv.pierce * S.mf.pierce; } },
  split:  { tag: 'SPLIT',  name: '분열',      max: 4,  col: '#ff9be0', w: 2,   desc: n => `공이 처음 맞힐 때 ${n + 1}갈래로 갈라짐`, apply() {} },
  rush:   { tag: 'RUSH',   name: '폭주',      max: 4,  col: '#ff6a3d', w: 2,   desc: n => `벽돌을 맞힐 때마다 그 공의 피해 +${30 * n}%, 속도도 빨라짐`, apply() {} },
  iron:   { tag: 'IRON',   name: '철구',      max: 3,  col: '#b8c2d9', w: 1.6, desc: n => `매 턴 ${n >= 3 ? '처음 두 공이' : '첫 공이'} 쇠공이 되어 벽돌을 모두 뚫고 ${ironMul(n)}배 피해`, apply() {} },
  encore: { tag: 'ENCORE', name: '앙코르',    max: 3,  col: '#ffe14d', w: 1.6, desc: n => `${n >= 3 ? '매 턴' : (4 - n) + '턴마다'} 반드시, 공이 모두 돌아오면 같은 방향으로 한 번 더 발사`, apply() {} },
  bounce: { tag: 'BOUNCE', name: '바운스 패드', max: 3, col: '#5effa8', w: 1.8, desc: n => `바닥에 닿은 공이 ${20 + 15 * n}% 확률로 다시 튕겨 오름 (공마다 최대 ${n}번)`, apply() {} },
  acid:   { tag: 'ACID',   name: '부식',      max: 4,  col: '#a6ff3d', w: 1.8, desc: n => `맞힐 때마다 부식이 ${n}씩 쌓이고, 턴이 끝날 때 부식 1마다 공격력의 30% 피해`, apply() {} },
  xp:     { tag: 'XP',     name: '학습',      max: 4,  col: '#c6ff5e', w: 1.2, desc: n => `바로 능력 하나 더 고르기 + 경험치 획득 +${30 * n}%`, apply() { S.pendingLevels++; } },
  // Unlockable cards: they open when the stage milestone is cleared (need = levels cleared) and join
  // the level-up pool once bought in the workshop (price in gold, sized to that point of the game).
  meteor: { tag: 'METEOR', name: '운석',      max: 4,  col: '#ffb13b', w: 2,   need: 25,  price: 25000, desc: n => `발사할 때마다 무작위 벽돌 ${n + 2}개에 운석이 떨어져 공격력 ×4 피해`, apply() {} },
  frost:  { tag: 'FROST',  name: '서리',      max: 4,  col: '#8fe3ff', w: 1.8, need: 50,  price: 500000, desc: n => `맞은 벽돌이 얼어붙어 이번 턴과 다음 턴 동안 받는 피해 +${35 * n}%`, apply() {} },
  twin:   { tag: 'TWIN',   name: '거울 공',   max: 3,  col: '#ff7ae0', w: 1.8, need: 75,  price: 12e6, desc: n => `매 턴 거울 방향으로 공 ${4 * n}개가 함께 발사됨 (돌아오지 않음)`, apply() {} },
  void:   { tag: 'VOID',   name: '블랙홀',    max: 3,  col: '#a98bff', w: 1.6, need: 100, price: 250e6, desc: n => `${n >= 3 ? '매 턴' : (4 - n) + '턴마다'} 턴 끝에 벽돌이 가장 몰린 곳에 블랙홀, 주변 벽돌에 공격력 ×${3 + 2 * n} 피해`, apply() {} },
};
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
  iron: '<circle cx="12" cy="12" r="8.5"/><path d="M8 9.5a4.5 4.5 0 0 1 4-3"/><path d="M3.5 12h-2M22.5 12h-2"/>',
  encore: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 3.5v5.2h-5.2"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20.5v-5.2h5.2"/>',
  bounce: '<path d="M2.5 19.5h19"/><path d="M5 19.5l2-4h10l2 4"/><circle cx="12" cy="6.5" r="3"/><path d="M12 10.5v2"/>',
  acid: '<path d="M12 2.8s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5"/>',
  shield: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  xp: '<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"/>',
  meteor: '<circle cx="15.5" cy="15.5" r="5"/><path d="M11.5 11.5L3 3M14 9.5L8 3.5M9.5 14L3.5 8"/>',
  frost: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>',
  twin: '<circle cx="7" cy="14" r="3.2"/><circle cx="17" cy="14" r="3.2"/><path d="M7 10.5L10 4M17 10.5L14 4M12 3v18" stroke-dasharray="2 2"/>',
  void: '<circle cx="12" cy="12" r="3"/><path d="M12 4a8 8 0 0 1 8 8M20 12a8 8 0 0 1-8 8M12 20a8 8 0 0 1-8-8M4 12a8 8 0 0 1 8-8" transform="rotate(25 12 12)"/>',
  heal: '<path d="M12 20.5s-8-4.8-8-10.8a4.4 4.4 0 0 1 8-2.6 4.4 4.4 0 0 1 8 2.6c0 6-8 10.8-8 10.8z"/><path d="M12 9v6.5M8.8 12.2h6.4"/>',
};

// The one-off shield that can be offered once per run (rewarded-ad placeholder).
const SHIELD_COL = '#6ec8ff';

// Permanent upgrades bought with gold in the workshop. Each next level costs the last price times a
// step that itself grows (r0, r0 + dr, r0 + 2dr ...), so prices climb faster and faster. 기본 화력
// has no cap: multiplying damage is how the player keeps up with inflating brick HP.
const dmgMult = P => Math.pow(BAL.dmgStep, P);
const META = {
  balls: { name: '시작 공',   max: 10,       base: 60,   r0: 3,    dr: 0.3, desc: l => `시작할 때 공 +1 (지금 ${BAL.startBalls + l}개)` },
  power: { name: '기본 화력', max: Infinity, base: 200,  r0: 1.32, dr: 0,   desc: l => `공격력 ×${BAL.dmgStep}씩 곱해짐 (지금 ×${fmtMul(dmgMult(l))})` },
  xp:    { name: '훈련',      max: 5,        base: 250,  r0: 4,    dr: 1,   desc: l => `경험치 획득 +10% (지금 +${10 * l}%)` },
  start: { name: '선행 연구', max: 2,        base: 8000, r0: 50,   dr: 0,   desc: l => `시작할 때 능력 1개 선택 (지금 ${l}개)` },
  gold:  { name: '수집가',    max: 5,        base: 300,  r0: 4,    dr: 1,   desc: l => `골드 획득 +15% (지금 +${15 * l}%)` },
  // Lines that open at stage milestones (need = levels cleared), priced for that point of the game.
  reroll:   { name: '다시 뽑기',   max: 3, base: 15000, r0: 3,   dr: 0.5, need: 25,  desc: l => `판마다 레벨업 카드 다시 뽑기 +1번 (지금 ${l}번)` },
  bossGold: { name: '보스 사냥꾼', max: 5, base: 3e5,   r0: 2.5, dr: 0.3, need: 50,  desc: l => `보스 골드 +30% (지금 +${30 * l}%)` },
  amp:      { name: '증폭기',     max: 5, base: 2e7,   r0: 3,   dr: 0.5, need: 60,  desc: l => `모든 피해 ×1.15씩 곱해짐 (지금 ×${fmtMul(Math.pow(1.15, l))})` },
  wide:     { name: '넓은 선택',   max: 1, base: 1e7,   r0: 1,   dr: 0,   need: 75,  desc: l => `레벨업 때 카드 4장 중에서 고르기${l ? ' (보유)' : ''}` },
  goldAmp:  { name: '황금 손',    max: 5, base: 5e8,   r0: 2.5, dr: 0.3, need: 85,  desc: l => `받는 골드 +20%씩, 다른 보너스에 곱해짐 (지금 ×${fmtMul(1 + 0.2 * l)})` },
  bossDmg:  { name: '보스 저격',   max: 5, base: 1.5e8, r0: 2.5, dr: 0.3, need: 100, desc: l => `보스에게 주는 피해 +15% (지금 +${15 * l}%)` },
};
// Rewards for total stars (300 in the main campaign). They apply on their own once reached.
const STAR_REWARDS = [
  { at: 15, text: '시작 공 +1' },
  { at: 40, text: '판마다 카드 다시 뽑기 +1번' },
  { at: 70, text: '판 시작 때 무작위 능력 1개' },
  { at: 110, text: '경험치 +15%' },
  { at: 160, text: '골드 +20%' },
  { at: 220, text: '공격력 ×1.3' },
  { at: 300, text: '황금 공 스킨' },
];
const starPerk = i => totalStars() >= STAR_REWARDS[i].at;

// Card mastery: a card gains points from every run it is held in (its level, +2 on a clear).
// Mastery level L needs 3L + 0.4L² points in total and makes that card's effect 1% stronger, up to
// level 30 (+30%): the first level comes after a run or two, the last after about 450 points.
// (v2.5 had 5 levels of +6% at 4/12/30/60/100 points, so one run could already give +6%.)
const MASTERY_MAX = 30;
const masteryNeed = L => Math.ceil(3 * L + 0.4 * L * L);
const masteryLv = k => { const p = (SAVE.mastery && SAVE.mastery[k]) || 0; let L = 0; while (L < MASTERY_MAX && p >= masteryNeed(L + 1)) L++; return L; };

// Specialisations: one playstyle at a time, free to switch between runs (need = levels cleared).
const SPECS = {
  balance: { name: '균형', need: 0,  desc: '특화 없음' },
  multi:   { name: '다탄', need: 10, desc: '시작 공 +3, 공격력 -15%' },
  snipe:   { name: '한 방', need: 10, desc: '시작 공 -2, 공격력 +35%, 치명타 +5%' },
  blast:   { name: '폭발', need: 35, desc: '폭탄·화염·운석·블랙홀 피해 +50%, 시작 공 -1' },
};

// Card enhancement (카드 강화): from 3-5, gold buys up to 5 levels per card, each +10% to that card's
// effect on top of mastery. Price x5 a level; new cards start from half their purchase price.
const ENH_NEED = 15, ENH_MAX = 5, ENH_STEP = 0.1;
const enhLv = k => (SAVE.enh && SAVE.enh[k]) || 0;
const enhCost = (k, l) => niceCost(Math.max(10000, (UPG[k].price || 0) / 2) * Math.pow(5, l));
const cardMul = k => 1 + 0.01 * masteryLv(k) + ENH_STEP * enhLv(k);

// Ball skins (cosmetic), unlocked by progress.
const SKINS = [
  { id: 'neon',    name: '네온',   col: null,      open: () => true,                     req: '' },
  { id: 'ember',   name: '불씨',   col: '#ff8a3d', open: () => SAVE.unlocked >= 25,      req: '5-5 클리어' },
  { id: 'toxic',   name: '독',     col: '#7dff4d', open: () => SAVE.unlocked >= 50,      req: '10-5 클리어' },
  { id: 'violet',  name: '보라 별', col: '#c08bff', open: () => SAVE.unlocked >= 75,      req: '15-5 클리어' },
  { id: 'crystal', name: '결정',   col: '#8fe3ff', open: () => SAVE.unlocked >= 100,      req: '20-5 클리어' },
  { id: 'rainbow', name: '무지개', col: 'rainbow', open: () => totalStars() >= 150,      req: '별 150개' },
  { id: 'gold',    name: '황금',   col: '#ffd23f', open: () => totalStars() >= 300,      req: '별 300개' },
];
// Prices keep 3 significant digits (5G steps under 1,000), so the price shown is the price paid.
const niceCost = c => c < 1000 ? Math.max(5, Math.round(c / 5) * 5) : (p => Math.round(c / p) * p)(Math.pow(10, Math.floor(Math.log10(c)) - 2));
function metaCost(k, l) { const m = META[k]; let c = m.base; for (let i = 0; i < l; i++) c *= m.r0 + m.dr * i; return niceCost(c); }
