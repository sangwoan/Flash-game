// Turn flow, overlays (level-up, shield offer, results, workshop) and the per-frame update.
let curChoices = [];

function fire() {
  S.kick = 1; rings.push({ x: S.launchX, y: LY, r: 40, life: 0.25, max: 0.25, col: TH.accent });
  S.phase = 'fire'; S.toFire = S.balls; S.fireTimer = 0; S.turnTime = 0; S.timeScale = 1; S.hitT = 0; S.fallK = 0;
  S.combo = 0; S.nextLaunchX = null; S.aiming = false;
  S.encoreChecked = false; S.acidDone = false; S.acidSeq = null; S.perfectDone = false; S.burstN = 0; S.encoreVolley = false;
  S.encoreCount = (S.encoreCount || 0) + 1; // encore fires for sure every (4 - level) turns
  S.voidCount = (S.voidCount || 0) + 1; S.voidDone = false; // 블랙홀 opens every (4 - level) turns
  if (S.lv.meteor) meteors();
  S.ironLeft = ironN();
  S.twinLeft = S.lv.twin ? twinN(S.lv.twin) : 0;
  if (S.trick) { trickSync(); S.trick.left--; } // (an encore volley is free)
}
// Encore: every ball fires again from where the first one landed, without spending a turn.
function encore() {
  S.toFire = S.balls; S.fireTimer = 0; S.encoreVolley = true; // mastery boosts encore volleys
  S.launchX = S.nextLaunchX ?? S.launchX; S.nextLaunchX = null;
  S.ironLeft = ironN();
  S.twinLeft = S.lv.twin ? twinN(S.lv.twin) : 0;
  pushWord({ s: 'ENCORE', life: 1, max: 1, y: H * 0.36, size: 20, col: UPG.encore.col });
  sfx.clear(); shake(5); buzz(40);
}
function recall() {
  if (S.phase !== 'fire') return;
  for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; b.alive = false; }
  S.movers = [];
  if (S.nextLaunchX === null) S.nextLaunchX = S.launchX;
  S.toFire = 0; S.twinLeft = 0;
}

function comboWord(c) { return c >= 40 ? 'INSANE' : c >= 25 ? 'AMAZING' : c >= 15 ? 'GREAT' : 'NICE'; }
function endTurn() {
  recallEl.hidden = true;
  if (S.cleared) { S.phase = 'cleared'; S.dieTimer = 0.9; return; }
  if (S.trick) { trickTurnEnd(); return; }
  if (S.combo >= 8) texts.push(mkText(W / 2, 420, comboWord(S.combo) + ' x' + S.combo, TH.accent, 1.2, 16));
  S.launchX = S.nextLaunchX ?? S.launchX; S.nextLaunchX = null;
  if (S.orbsGot) { S.balls += S.orbsGot; S.orbsGot = 0; }
  S.bricks = S.bricks.filter(b => !b.dead);
  shiftDown(true);
  let hurt = 0;
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i];
    if (br.r < ROWS || br.dead) continue;
    br.dead = true;
    if (isItem(br)) continue;
    if (S.shield > 0) {
      // shield: absorb the hit and blow the brick up against the barrier
      S.shield--; S.shieldUsed = true;
      const cx = br.X + br.Wd / 2;
      rings.push({ x: cx, y: FB - 10, r: 90, life: 0.35, max: 0.35, col: SHIELD_COL });
      burst(cx, FB - 10, SHIELD_COL, 24, 300);
      for (let i = 0; i < S.bricks.length; i++) { const o = S.bricks[i]; if (!o.dead && !isItem(o) && o.r >= ROWS - 2 && Math.abs(o.X + o.Wd / 2 - cx) < CW * 1.6) dealDamage(o, S.dmg * 3, false); }
      texts.push(mkText(cx, FB - 40, 'BLOCK', SHIELD_COL, 1, 12));
      shake(6); sfx.boom();
      // v3.30: a boss the shield stops is pushed back, not beaten, and comes again after the usual rest. It used to vanish
      // uncounted with no next boss timed, so the level could never be cleared.
      if (br.type === 'boss') {
        S.bossIdx--; S.nextBossTurn = S.turn + BAL.bossRest;
        showBanner('BOSS BLOCKED', L(`보스를 밀어냈다 · ${BAL.bossRest}턴 뒤 다시 온다`, `Boss pushed back · back in ${BAL.bossRest} turns`), SHIELD_COL);
      }
      continue;
    }
    hurt += br.type === 'boss' ? 2 : 1;
    burst(br.X + br.Wd / 2, FB - 10, TH.css.hot, 16, 260);
  }
  if (hurt) {
    S.hp = 0; shake(16); S.flash = 0.8; S.flashCol = '255,79,123'; sfx.hurt(); buzz(200);
    texts.push(mkText(W / 2, FB - 40, 'BREACH!', TH.css.hot, 1.1, 18));
  }
  S.bricks = S.bricks.filter(b => !b.dead);
  rebuildGrid();
  S.turn++;
  addGold(BAL.goldPerTurn);
  if (S.worldPending) switchWorld();
  // what the volley left (already one row lower): few bricks and none past the middle means a rush
  let left = 0, lowest = -1;
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && !isItem(br)) { left++; lowest = Math.max(lowest, br.r); } }
  spawnRow(S.turn, true);
  const extraRow = rush => {
    for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead) { br.r++; br.oy -= RH; setRect(br); if (br.r >= ROWS) br.dead = true; } } // only items can be that low
    S.bricks = S.bricks.filter(b => !b.dead);
    rebuildGrid(); S.rushSpawn = rush; spawnRow(S.turn, true); S.rushSpawn = false;
    if (rush) for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (br.r === 0 && !br.dead && !isItem(br) && br.type !== 'boss') { br.rush = true; if (br.type === 'chest') br.type = 'n'; } }
  };
  // v3.30: once the final boss is out (the main boss, or a 5th level's stage boss) a classic level gets one row a turn: no
  // BRICK RUSH or DOUBLE ROW for clearing the rest, which no longer gets you anywhere
  const calm = BAL.finalCalm && !STG.endless && S.bricks.some(b => !b.dead && b.type === 'boss' && isBigBoss(b));
  if (S.hp > 0 && !calm && S.turn >= BAL.doubleRowFrom && left <= BAL.rushLeft && lowest <= Math.floor(ROWS / 2)) {
    // BRICK RUSH: the field is nearly empty, so 4-5 rows drop at once (never pushing the lowest brick
    // within rushSafe rows of the red line)
    const want = BAL.rushRows[Math.floor(rnd() * BAL.rushRows.length)];
    const rows = Math.min(want, lowest < 0 ? want : ROWS - BAL.rushSafe - lowest);
    for (let i = 1; i < rows; i++) extraRow(true);
    S.rushes++; S.lastDouble = S.turn;
    pushWord({ s: 'BRICK RUSH', sub: `+${rows} ROWS`, life: 1.3, max: 1.3, y: H * 0.46, size: 20 }); shake(6); sfx.whoosh(); buzz(40);
  } else {
    // the field is being kept clear: a second row drops in at once, so there is always more to break
    let top = 0;
    for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && !isItem(br)) top = Math.max(top, br.r); }
    if (S.hp > 0 && !calm && S.turn >= BAL.doubleRowFrom && top <= BAL.doubleRowDepth && S.turn - S.lastDouble >= BAL.doubleRowGap) {
      extraRow(false); S.doubles++; S.lastDouble = S.turn;
      pushWord({ s: 'DOUBLE ROW', life: 1.1, max: 1.1, y: H * 0.46, size: 18 }); shake(3); sfx.whoosh();
    }
  }
  if (S.hp > 0) { themeTurn(); bossTurn(); }
  S.combo = 0; S.timeScale = 1; S.fever = false; S.comboMile = 0;
  let low = 0;
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && !isItem(br)) low = Math.max(low, br.r); }
  S.deepest = Math.max(S.deepest, low);
  S.danger = clamp((low - (ROWS - 6)) / 5, 0, 1); S.beat = 0.2;
  if (S.hp <= 0) { S.hp = 0; S.phase = 'dying'; S.dieTimer = 0.9; sfx.over(); return; }
  maybeOfferShield();
  if (S.pendingLevels > 0) { showLevel(); sfx.lvl(); shake(4); }
  else S.phase = 'aim';
}

// v3.28 theme bricks at the end of a turn, once the new rows are in: regrowing bricks no ball touched this turn heal, nests lay a small
// brick in a free cell beside them, drifting bricks slide one cell, phantom bricks fade in or out. Nothing is laid
// or moved into the lowest rows (ROWS - 3 and below; drifting down stops ROWS - 4 rows down).
function themeTurn() {
  const live = S.bricks.filter(b => !b.dead && (b.regen || b.nest || b.drift || b.phase));
  if (!live.length) return;
  const free = (r, c) => r >= 0 && r < ROWS - 3 && c >= 0 && c < COLS && !grid[r * COLS + c];
  let heals = 0;
  for (const br of live) if (br.regen && br.hp < br.maxHp && br.hitTurn !== S.turn - 1) { // left alone this turn (S.turn has moved on)
    const h = Math.min(br.maxHp - br.hp, br.maxHp * BAL.regenK);
    br.hp += h; br.heal = 1;
    if (heals++ < 8) texts.push(mkText(br.X + br.Wd / 2, br.Y + 4, '+' + fmt(h), THEME_COL.regen, 0.8, 9));
  }
  const hp = Math.max(1, Math.round(brickHp(S.turn) * BAL.nestHp));
  for (const br of live) if (br.nest) {
    const opts = DIRS.map(([dr, dc]) => [br.r + dr, br.c + dc]).filter(([r, c]) => free(r, c));
    if (!opts.length) continue;
    const [r, c] = opts[Math.floor(rnd() * opts.length)];
    const ch = addBrick({ c, r, span: 1, type: 'n', hp, chick: true }, false);
    ch.ox = br.X - ch.X; ch.oy = br.Y + br.oy - ch.Y; ch.pop = 1; // it hops out of the nest
  }
  for (const br of live) if (br.drift) {
    const can = d => { const r = br.r + DIRS[d][0], c = br.c + DIRS[d][1]; return free(r, c) && (DIRS[d][0] <= 0 || r < ROWS - 4); };
    const ways = () => [0, 1, 2, 3].filter(can);
    let d = br.dir;
    if (!can(d)) { const w = ways(); if (!w.length) continue; d = w[Math.floor(rnd() * w.length)]; }
    const x0 = br.X + (br.ox || 0), y0 = br.Y + br.oy;
    clearCells(br); br.r += DIRS[d][0]; br.c += DIRS[d][1]; setRect(br); grid[br.r * COLS + br.c] = br;
    br.ox = x0 - br.X; br.oy = y0 - br.Y; // glides from where it was drawn
    const w = ways(); br.dir = can(d) || !w.length ? d : w[Math.floor(rnd() * w.length)]; // the arrow shows the next move
  }
  for (const br of live) if (br.phase) { br.faded = !br.faded; br.fadeT = 1; }
  rebuildGrid();
}

// v3.30 boss skills at the end of a turn, after the theme bricks (from the turn after the boss came): a regrowing boss heals
// (BAL.bossRegen: more when nothing hit it), a drifting one slides a cell sideways (turning back at a wall or a brick), a
// nesting one lays BAL.bossNest small bricks in free cells round it (none in the lowest rows, as nests), a phantom one fades
// in or out. Only one boss is ever on the field.
function bossTurn() {
  const bo = S.bricks.find(b => !b.dead && b.type === 'boss' && b.sk);
  if (!bo || bo.born >= S.turn) return;
  if (hasSk(bo, 'regen') && bo.hp < bo.maxHp) {
    const h = Math.min(bo.maxHp - bo.hp, bo.maxHp * BAL.bossRegen[bo.hitTurn === S.turn - 1 ? 0 : 1]);
    bo.hp += h; bo.heal = 1;
    texts.push(mkText(bo.X + bo.Wd / 2, bo.Y + 2, '+' + fmt(h), BOSS_SKILLS.regen.col, 1, 13));
  }
  if (hasSk(bo, 'drift')) { // (an item in the way slips round to the cell the boss leaves)
    const cell = d => d === 1 ? bo.c + bo.span : bo.c - 1;
    const open = d => { const c = cell(d), o = c >= 0 && c < COLS ? grid[bo.r * COLS + c] : bo; return !o || isItem(o); };
    const d = open(bo.dir) ? bo.dir : 4 - bo.dir; // 1 right, 3 left
    if (open(d)) {
      const it = grid[bo.r * COLS + cell(d)], left = d === 1 ? bo.c : bo.c + bo.span - 1, x0 = bo.X + (bo.ox || 0);
      bo.c += d === 1 ? 1 : -1; setRect(bo); bo.ox = x0 - bo.X; // glides from where it was drawn
      if (it) { const ix = it.X + (it.ox || 0); it.c = left; setRect(it); it.ox = ix - it.X; }
      rebuildGrid();
    }
    bo.dir = open(d) ? d : 4 - d; // the arrow shows the next move
  }
  if (hasSk(bo, 'nest')) {
    const cells = [[bo.r, bo.c - 1], [bo.r, bo.c + bo.span]];
    for (let k = 0; k < bo.span; k++) cells.push([bo.r - 1, bo.c + k], [bo.r + 1, bo.c + k]);
    const opts = cells.filter(([r, c]) => r >= 0 && r < ROWS - 3 && c >= 0 && c < COLS && !grid[r * COLS + c]);
    const hp = Math.max(1, Math.round(brickHp(S.turn) * BAL.nestHp));
    for (let i = 0; i < BAL.bossNest && opts.length; i++) {
      const [r, c] = opts.splice(Math.floor(rnd() * opts.length), 1)[0];
      const ch = addBrick({ c, r, span: 1, type: 'n', hp, chick: true }, false);
      ch.ox = bo.X + bo.Wd / 2 - CW / 2 - ch.X; ch.oy = bo.Y + bo.oy - ch.Y; ch.pop = 1; // it hops out of the boss
    }
  }
  if (hasSk(bo, 'phase')) { bo.faded = !bo.faded; bo.fadeT = 1; }
  rebuildGrid();
}

// A trick level's turn end: nothing moves; a shot that left the boss standing used one of TRICK_SHOTS.
// The vault core reseals: the next shot needs S.trick.need balls again.
function trickTurnEnd() {
  S.launchX = S.fixedX; S.nextLaunchX = null;
  const T = S.trick, got = T.got, core = S.bricks.find(b => b.vault && !b.dead);
  T.best = Math.max(T.best, got); T.got = 0;
  if (core && core.hp < core.maxHp) { core.flash = 1; sfx.steel(); }
  trickSync();
  if (S.orbsGot) { S.balls += S.orbsGot; S.orbsGot = 0; }
  S.bricks = S.bricks.filter(b => !b.dead); rebuildGrid();
  S.turn++; addGold(BAL.goldPerTurn);
  S.combo = 0; S.timeScale = 1; S.fever = false; S.comboMile = 0;
  if (S.trick.left <= 0) {
    showBanner('OUT OF SHOTS', L(`금고가 버텼습니다 · 최고 ${T.best}/${T.need}`, `The vault held · best ${T.best}/${T.need}`), TH.css.hot);
    S.phase = 'dying'; S.dieTimer = 1.6; sfx.over(); return;
  }
  const sub = got ? L(`${got}/${T.need}개 진입${got * 2 >= T.need ? ' · 아깝다!' : ''} · 다시 잠김`, `${got}/${T.need} got in${got * 2 >= T.need ? ' · so close!' : ''} · resealed`) : L('금고에 하나도 못 들어갔다', 'None got into the vault');
  showBanner(T.left === 1 ? 'LAST SHOT' : `${T.left} SHOTS LEFT`, sub, got * 2 >= T.need ? TH.css.gold : TH.accent); S.banner.life = S.banner.max = 1.8;
  if (S.pendingLevels > 0) { showLevel(); sfx.lvl(); shake(4); }
  else S.phase = 'aim';
}

// ---------- level-up ----------
function pickUpgrades(n) {
  const pool = Object.keys(UPG).filter(k => S.lv[k] < UPG[k].max && cardOpen(k))
    .map(k => ({ k, w: UPG[k].w }));
  const out = [];
  while (out.length < n && pool.length) {
    let x = rnd() * pool.reduce((a, p) => a + p.w, 0), i = 0;
    while (x > pool[i].w) { x -= pool[i].w; i++; }
    out.push(pool.splice(i, 1)[0].k);
  }
  return out;
}
// The cards on offer: abilities drawn by weight, and on BAL.gambleChance of the screens one of them
// swapped for a gamble card (v3.21, GAMBLES in 20-data.js).
function rollChoices(n) {
  const out = pickUpgrades(n);
  if (rnd() < BAL.gambleChance) {
    const pool = Object.keys(GAMBLES).filter(k => !GAMBLES[k].ok || GAMBLES[k].ok());
    let x = rnd() * pool.reduce((a, k) => a + GAMBLES[k].w, 0), i = 0;
    while (i < pool.length - 1 && x > GAMBLES[pool[i]].w) { x -= GAMBLES[pool[i]].w; i++; }
    out[out.length < n ? out.length : Math.floor(rnd() * out.length)] = 'g:' + pool[i];
  }
  return out;
}
function showLevel() {
  S.phase = 'levelup'; pauseBtn.hidden = true;
  curChoices = rollChoices(3 + (SAVE.meta.wide || 0)); // 넓은 선택: four cards
  const ln = $('lvlNum'); ln.textContent = S.level > 0 ? String(S.level) : 'BONUS'; ln.classList.toggle('word', !(S.level > 0));
  $('lvlKick').textContent = S.level > 0 ? 'LEVEL UP' : 'START BONUS';
  $('lvlLeft').textContent = S.pendingLevels > 1 ? L(`능력 하나를 고르세요 · 남은 선택 ${S.pendingLevels}`, `Pick one ability · ${S.pendingLevels} picks left`) : L('능력 하나를 고르세요', 'Pick one ability');
  renderCards();
}
// 다시 뽑기: a new set of cards, a limited number of times per run.
function rerollCards() {
  if (S.phase !== 'levelup' || S.rerolls <= 0 || lvlEl.classList.contains('locked')) return;
  S.rerolls--; curChoices = rollChoices(curChoices.length); sfx.pick(); renderCards();
}
// v3.27: a card counts only when the press starts on it after the cards have settled (CARD_LOCK ms). A tap
// meant for the field (the next shot), already on its way when the cards came up, no longer picks one.
const CARD_LOCK = 450;
let cardsAt = 0, cardsTimer = 0;
const pressOk = (el, e) => !e || e.detail === 0 || el.downAt >= cardsAt + CARD_LOCK - 30; // keyboard and scripted clicks have detail 0
function renderCards() {
  cardsEl.innerHTML = '';
  cardsEl.classList.toggle('four', curChoices.length > 3);
  $('reroll').hidden = !(S.rerolls > 0);
  $('reroll').innerHTML = `↻ ${L('다시 뽑기', 'Reroll')} <b>${S.rerolls}</b>`;
  for (const k of curChoices) {
    if (isGamble(k)) { cardsEl.appendChild(gambleCard(k)); continue; }
    const u = UPG[k], l = S.lv[k];
    const lvl = u.max <= 6
      ? `<span class="lv">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : i === l ? 'nx' : ''}"></i>`).join('')}</span>`
      : `<span class="lvt">LV ${l} &gt; ${l + 1}</span>`;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'card'; b.style.setProperty('--c', u.col);
    const ml = masteryLv(k), eh = enhLv(k), tags = [ml ? `${L('숙련', 'Mastery')} Lv${ml}` : '', eh ? `${L('강화', 'Boost')} Lv${eh}` : ''].filter(Boolean);
    b.innerHTML = `${l === 0 ? '<span class="new">NEW</span>' : ''}<span class="ic"><svg viewBox="0 0 24 24">${ICONS[k]}</svg></span>`
      + `<span class="cn">${u.name}</span>${lvl}<span class="cd">${u.desc(l + 1)}</span>`
      + (tags.length ? `<span class="mst">${tags.join(' · ')} · ${L('효과', 'Effect')} +${Math.round((cardMul(k) - 1) * 100)}%</span>` : '');
    b.onclick = e => pickCard(k, b, e);
    cardsEl.appendChild(b);
  }
  for (const b of cardsEl.children) b.onpointerdown = () => { b.downAt = performance.now(); };
  // restart the entrance animations when the overlay is reused for a second pick
  lvlEl.hidden = true; void lvlEl.offsetWidth; lvlEl.hidden = false;
  lvlEl.classList.add('locked'); cardsAt = performance.now();
  clearTimeout(cardsTimer); cardsTimer = setTimeout(() => lvlEl.classList.remove('locked'), CARD_LOCK);
}
// A card's centre in field units (for bursts under it).
function cardAt(el) {
  const r = el.getBoundingClientRect(), cr = cv.getBoundingClientRect();
  return { x: (r.left + r.width / 2 - cr.left) / scale, y: (r.top + r.height / 2 - cr.top) / scale - FOY };
}
// A gamble card: the odds as a bar (gold: win, grey: miss) that a needle sweeps when it is picked.
function gambleCard(k) {
  const g = gambleOf(k), pc = Math.round(g.p * 100), b = document.createElement('button');
  b.type = 'button'; b.className = 'card gamble'; b.style.setProperty('--c', GAMBLE_COL);
  b.innerHTML = `<span class="new">${L('도박', 'GAMBLE')}</span><span class="ic"><svg viewBox="0 0 24 24">${ICONS.dice}</svg></span>`
    + `<span class="cn">${g.name}</span>`
    + `<span class="odds"><i class="w" style="width:${pc}%">${pc}%</i><i class="l">${L('꽝', 'MISS')} ${100 - pc}%</i><b class="ndl"></b></span>`
    + `<span class="cd">${L(`${pc}% 확률로 ${g.prize}`, `${pc}% chance: ${g.prize}`)}<span class="miss">${L('실패하면 아무 일도 없음', 'Miss: nothing happens')}</span></span>`;
  b.onclick = e => pickGamble(k, b, e);
  return b;
}
// The gamble plays out on the card: the needle sweeps the bar and stops in the gold (win) or the grey
// (miss), the card shows what happened, then it applies.
function pickGamble(k, el, e) {
  if (lvlEl.classList.contains('locked') || S.phase !== 'levelup' || !pressOk(el, e)) return;
  lvlEl.classList.add('locked');
  for (const c of cardsEl.children) c.classList.add(c === el ? 'chosen' : 'dim');
  const g = gambleOf(k), win = rnd() < g.p, run = S, spin = 1150;
  const at = 100 * (win ? g.p * (0.15 + 0.7 * rnd()) : g.p + (1 - g.p) * (0.15 + 0.7 * rnd()));
  const ndl = el.querySelector('.ndl');
  try { ndl.animate([{ left: '0%' }, { left: '100%' }, { left: '0%' }, { left: '100%' }, { left: at.toFixed(1) + '%' }], { duration: spin, easing: 'cubic-bezier(.25,.6,.35,1)', fill: 'forwards' }); }
  catch (e) { ndl.style.left = at + '%'; }
  sfx.spin(spin / 1000); buzz(20);
  setTimeout(() => {
    if (S !== run || S.phase !== 'levelup') return;
    el.classList.add(win ? 'won' : 'lost');
    el.querySelector('.cd').innerHTML = win ? `<b>${L('성공!', 'WIN!')}</b> ${g.prize}` : `<b>${L('꽝!', 'MISS!')}</b> ${L('아무 일도 없음', 'Nothing happens')}`;
    const { x, y } = cardAt(el);
    if (win) { burst(x, y, GAMBLE_COL, 40, 420); rings.push({ x, y, r: 160, life: 0.5, max: 0.5, col: GAMBLE_COL }); sfx.jackpot(); buzz(90); }
    else { sfx.miss(); buzz(30); }
    setTimeout(() => { if (S === run && S.phase === 'levelup') choose(k, win); }, win ? 800 : 700);
  }, spin + 80);
}
// Tap feedback: the chosen card pops, the others fade, then the choice applies.
function pickCard(k, el, e) {
  if (lvlEl.classList.contains('locked') || S.phase !== 'levelup' || !pressOk(el, e)) return;
  lvlEl.classList.add('locked');
  for (const c of cardsEl.children) c.classList.add(c === el ? 'chosen' : 'dim');
  const { x, y } = cardAt(el);
  burst(x, y, UPG[k].col.length === 7 ? UPG[k].col : TH.accent, 22, 360);
  rings.push({ x, y, r: 130, life: 0.4, max: 0.4, col: UPG[k].col });
  sfx.clear(); buzz(30);
  const run = S; // the pick lands only if this is still the same run, still choosing
  setTimeout(() => { if (S === run && S.phase === 'levelup') choose(k); }, 230);
}
function choose(k, win) {
  if (isGamble(k)) { // win is rolled here when nothing played it out (tests, bots)
    const g = gambleOf(k);
    if (win === undefined) win = rnd() < g.p;
    if (win) { S.gambles.won++; g.apply(); texts.push(mkText(W / 2, LY - 70, g.tag(), GAMBLE_COL, 1.4, 16)); }
    else { S.gambles.lost++; texts.push(mkText(W / 2, LY - 70, 'MISS', '#9aa3b5', 1.1, 14)); }
  } else { S.lv[k]++; UPG[k].apply(); }
  if (S.trick) trickSync(); // more balls: the vault asks for more
  S.pendingLevels--; sfx.pick();
  if (S.pendingLevels > 0) showLevel();
  else {
    lvlEl.hidden = true; S.phase = 'aim';
    // a boss that arrived while cards were waiting makes its entrance now
    if (S.pendingEntrance) { const e = S.pendingEntrance; S.pendingEntrance = null; bossEntrance(e.rank, e.sk); }
  }
}

// ---------- shield offer: once per run, sometimes, when bricks get close ----------
// A free offer (v3.36: no 'AD' label, there are no ads). The shield blocks one brick at the red line.
let offerTimer = null;
function maybeOfferShield() {
  if (S.shieldOffered || S.shield > 0 || STG.chaos || S.trick) return;
  const close = S.bricks.some(b => !b.dead && !isItem(b) && b.r >= ROWS - 4);
  if (!close || rnd() > 0.45) return;
  S.shieldOffered = true;
  const el = $('shieldOffer');
  el.hidden = false; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  sfx.orb(); buzz(20);
  clearTimeout(offerTimer); offerTimer = setTimeout(() => { el.hidden = true; }, 6000);
}
function takeShield() {
  $('shieldOffer').hidden = true; clearTimeout(offerTimer);
  if (!S || S.shield > 0) return;
  S.shield = 1;
  rings.push({ x: W / 2, y: FB, r: 260, life: 0.5, max: 0.5, col: SHIELD_COL });
  burst(W / 2, FB, SHIELD_COL, 40, 360);
  texts.push(mkText(W / 2, FB - 30, 'SHIELD ON', SHIELD_COL, 1.3, 14));
  sfx.clear(); buzz(60);
}
function hideShieldOffer() { $('shieldOffer').hidden = true; clearTimeout(offerTimer); }

// ---------- results ----------
// v3.36: one 'collect' button instead of 'take' and 'take ×2 (AD)'. There are no ads, and everyone took ×2,
// so the ×2 is part of the gold itself now (what the screen shows is what you get). Ads later: set it to 1
// and bring the second button back as the rewarded ad.
const CLAIM_MULT = 2;
let runGold = 0, runCleared = false;
function showResults(cleared = false) {
  hideShieldOffer();
  S.phase = 'over'; pauseBtn.hidden = true; // at once, not on the next frame
  runCleared = cleared;
  const reached = S.turn - 1;
  let stars = 0, bonus = 0, first = false, note = '';
  if (STG.endless) {
    SAVE.bestTurn = Math.max(SAVE.bestTurn, reached);
    if (S.score > SAVE.bestScore) { SAVE.bestScore = S.score; note = L('내 최고 점수!', 'New best score!'); }
    submitScore(S.score, S.world + 1, reached);
  } else if (cleared) {
    // stars: how close the bricks got to the red line (shield use caps it at 2); a trick level counts shots
    const used = S.trick ? TRICK_SHOTS - S.trick.left : 0;
    stars = S.trick ? (used <= 2 ? 3 : used <= 4 ? 2 : 1) : S.deepest <= ROWS - 5 && !S.shieldUsed ? 3 : S.deepest <= ROWS - 3 ? 2 : 1;
    const prev = SAVE.stars[STG.g] || 0, starsBefore = totalStars(), skinsBefore = SKINS.filter(sk => !sk.fx && sk.open()).length, aurasBefore = AURAS.filter(a => a.open()).length;
    const pb = Math.floor(STG.g / perfectLevels()), perf = SKINS.find(sk => sk.perfect === pb), perfBefore = perf ? perfectCount(pb) : 0;
    first = prev === 0;
    SAVE.stars[STG.g] = Math.max(prev, stars);
    const before = SAVE.unlocked;
    SAVE.unlocked = Math.max(SAVE.unlocked, STG.g + 1);
    bonus = clearBonus(STG, first) * (S.trick ? 1 + 0.5 * S.trick.left : 1); // trick: +50% for every shot to spare
    const notes = [];
    if (SAVE.unlocked > before && STG.l === LEVELS_PER_STAGE - 1) notes.push(`${L('새 스테이지', 'New stage')}: ${landOf(STG.s + 1).name}`);
    if (SAVE.unlocked >= ENDLESS_UNLOCK && before < ENDLESS_UNLOCK) notes.push(L('무한 모드 해금!', 'Endless mode unlocked!'));
    // milestones crossed by this clear: new cards to buy, new workshop lines, star rewards
    for (const k of Object.keys(UPG)) if (UPG[k].need && before < UPG[k].need && SAVE.unlocked >= UPG[k].need) notes.push(L(`새 능력 카드 해금: ${UPG[k].name} (작업실)`, `New ability card: ${UPG[k].name} (workshop)`));
    for (const k of Object.keys(META)) if (META[k].need && before < META[k].need && SAVE.unlocked >= META[k].need) notes.push(L(`작업실 새 강화: ${META[k].name}`, `New workshop upgrade: ${META[k].name}`));
    for (const r of STAR_REWARDS) if (starsBefore < r.at && totalStars() >= r.at) notes.push(L(`별 ${r.at}개 보상: ${r.text}`, `${r.at}-star reward: ${r.text}`));
    for (const sp of Object.values(SPECS)) if (sp.need && before < sp.need && SAVE.unlocked >= sp.need) notes.push(L(`특화 해금: ${sp.name} (작업실)`, `Specialisation unlocked: ${sp.name} (workshop)`));
    if (before < ENH_NEED && SAVE.unlocked >= ENH_NEED) notes.push(L('카드 강화 해금 (작업실)', 'Card boosts unlocked (workshop)'));
    if (SKINS.filter(sk => !sk.fx && sk.open()).length > skinsBefore) notes.push(L('새 공 스킨 (작업실 · 스킨)', 'New ball skin (workshop · Skins)'));
    if (AURAS.filter(a => a.open()).length > aurasBefore) notes.push(L('새 공 오라 (작업실 · 스킨)', 'New ball aura (workshop · Skins)'));
    if (perf && perfectCount(pb) > perfBefore) { // this level's first 3 stars: count toward its block's perfect skin
      const a = pb * PERFECT_STAGES + 1, z = a + PERFECT_STAGES - 1;
      notes.push(perfectDone(pb) ? L(`완벽! ${a}~${z}스테이지 별 전부 · 공 스킨 '${perf.name}' (작업실)`, `Perfect! Every star of stages ${a}-${z} · '${perf.name}' ball skin (workshop)`)
        : L(`완벽 스킨 '${perf.name}' ${perfectCount(pb)}/${perfectLevels()}`, `Perfect skin '${perf.name}' ${perfectCount(pb)}/${perfectLevels()}`));
    }
    note = notes.join(' · ');
  }
  // mastery: every card held this run earns its level in points (+2 each on a clear); endless a fifth
  const mNotes = [];
  for (const k of Object.keys(UPG)) if (S.lv[k] > 0) {
    const was = masteryLv(k);
    SAVE.mastery[k] = Math.round(((SAVE.mastery[k] || 0) + (S.lv[k] + (cleared ? 2 : 0)) * (STG.endless ? MASTERY_ENDLESS : 1)) * 10) / 10;
    if (masteryLv(k) > was) mNotes.push(`${UPG[k].name} Lv${masteryLv(k)}`);
  }
  if (mNotes.length) note = (note ? note + ' · ' : '') + L('숙련도 상승: ', 'Mastery up: ') + mNotes.slice(0, 3).join(', ') + (mNotes.length > 3 ? L(` 외 ${mNotes.length - 3}개`, ` +${mNotes.length - 3} more`) : '');
  SAVE.runs++; writeSave();
  runGold = Math.floor((S.gold * (1 + metaV('gold') + (starPerk(4) ? 0.2 : 0) + (starPerk(8) ? 0.25 : 0)) + bonus) * STG.gold * (1 + metaV('goldAmp')) * CLAIM_MULT);
  $('overTitle').textContent = cleared ? 'LEVEL CLEAR' : STG.endless ? `SCORE ${S.score.toLocaleString()}` : 'GAME OVER';
  overEl.classList.toggle('win', cleared);
  $('stars').hidden = !cleared;
  $('stars').innerHTML = [0, 1, 2].map(i => `<i class="${i < stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.22}s">★</i>`).join('');
  const rows = STG.endless
    ? [[L('점수', 'Score'), S.score.toLocaleString()], [L('도달 레벨', 'Level reached'), S.world + 1], [L('내 최고 점수', 'Best score'), SAVE.bestScore.toLocaleString()], [L('버틴 턴', 'Turns survived'), reached], [L('최대 콤보', 'Best combo'), S.maxCombo], [L('부순 벽돌', 'Bricks broken'), S.kills]]
    : [[L('레벨', 'Level'), STG.id], [L('보스', 'Bosses'), L(`${Math.min(S.bosses, STG.bosses)}/${STG.bosses} 격파`, `${Math.min(S.bosses, STG.bosses)}/${STG.bosses} down`)], [L('버틴 턴', 'Turns survived'), reached], [L('최대 콤보', 'Best combo'), S.maxCombo], [L('부순 벽돌', 'Bricks broken'), S.kills], [L('풍경', 'Scene'), landOf(STG.s).name]];
  if (S.trick) { // a trick level: shots instead of turns, combos and bricks
    const T = S.trick, used = TRICK_SHOTS - T.left;
    rows.splice(1, 4, [L('트릭샷', 'Trick shot'), cleared ? L(`${used}번째 샷에 성공`, `Done on shot ${used}`) : L('실패', 'Failed')],
      [L('쓴 샷', 'Shots used'), `${used}/${TRICK_SHOTS}`], [L('최다 진입', 'Most balls in'), `${Math.max(T.best, T.got)}/${T.need}`]);
  }
  if (S.gambles.won + S.gambles.lost) rows.push([L('도박', 'Gambles'), L(`${S.gambles.won}승 ${S.gambles.lost}패`, `${S.gambles.won} won · ${S.gambles.lost} lost`)]);
  $('stats').innerHTML = rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
  $('build').innerHTML = Object.keys(UPG).filter(k => S.lv[k]).map(k => `<span style="--c:${UPG[k].col}">${k === S.starCard ? '★ ' : ''}${UPG[k].tag} ${S.lv[k]}</span>`).join('');
  $('earned').textContent = `${L('골드', 'Gold')} +${fmtN(runGold)}` + (bonus ? ` (${L('클리어 보너스', 'clear bonus')} ${fmtN(bonus * STG.gold * CLAIM_MULT)}${first ? L(' · 첫 클리어 2배', ' · first clear ×2') : ''})` : '');
  $('overNote').textContent = note; $('overNote').hidden = !note;
  $('again').textContent = cleared && !STG.endless ? `NEXT ${levelInfo(STG.g + 1).id}` : 'RETRY';
  $('overRank').hidden = !STG.endless;
  $('claimRow').hidden = false; $('afterRow').hidden = true;
  overEl.hidden = false;
  if (cleared) { sfx.clear(); buzz(80); }
}
function claim() {
  if ($('claimRow').hidden) return; // already claimed (double tap)
  const got = runGold;
  SAVE.gold += got; writeSave(); sfx.coin();
  $('earned').textContent = L(`골드 +${fmtN(got)} 받음 · 보유 ${fmtGold(SAVE.gold)}`, `Gold +${fmtN(got)} collected · ${fmtGold(SAVE.gold)} total`);
  $('claimRow').hidden = true; $('afterRow').hidden = false;
}
function againOrNext() {
  if (STG.endless) startEndless();
  else startLevel(runCleared ? STG.g + 1 : STG.g);
}

// ---------- workshop ----------
// v3.27: four tabs instead of one long list (upgrades, new cards, mastery and boosts, playstyle), each with a
// badge for how many things the gold buys right now; lines that are not open yet sit compactly at the
// bottom; a purchase flashes its row and the gold. v3.35: a fifth tab, the ball's look (skins and auras; settings before).
let shopReturn = null, shopTab = 'meta', shopJust = null, skinFresh = new Set();
function openShop(from) {
  shopReturn = from; from.hidden = true; skinFresh = new Set();
  renderShop(); shopEl.hidden = false; $('metaList').scrollTop = 0;
}
function shopHead(text) { const h = document.createElement('p'); h.className = 'shopHead'; h.textContent = text; return h; }
const needText = need => L(`${levelInfo(need - 1).id} 클리어 시 열림`, `Opens after ${levelInfo(need - 1).id}`);
const metaOpen = k => !META[k].need || SAVE.unlocked >= META[k].need;
// how many things the gold buys now, per tab (the tab badges)
function shopCanBuy(tab) {
  if (tab === 'meta') return Object.keys(META).filter(k => metaOpen(k) && SAVE.meta[k] < metaMax(k) && SAVE.gold >= metaCost(k, SAVE.meta[k])).length;
  if (tab === 'cards') return Object.keys(UPG).filter(k => UPG[k].need && !cardOpen(k) && SAVE.unlocked >= UPG[k].need && SAVE.gold >= UPG[k].price).length;
  if (tab === 'mastery') return SAVE.unlocked < ENH_NEED ? 0 : Object.keys(UPG).filter(k => cardOpen(k) && enhLv(k) < ENH_MAX && SAVE.gold >= enhCost(k, enhLv(k))).length;
  if (tab === 'skin') return lookOpen().filter(id => !SAVE.skinSeen.includes(id)).length; // new looks not seen yet
  return 0;
}
function renderShop() {
  const gl = $('shopGold');
  gl.textContent = fmtGold(SAVE.gold); gl.setAttribute('aria-label', `${L('보유 골드', 'Gold')} ${fmtGold(SAVE.gold)}`); // v3.36: a gold pill beside the title
  if (shopJust) { gl.classList.remove('spent'); void gl.offsetWidth; gl.classList.add('spent'); }
  const list = $('metaList'); list.innerHTML = ''; // the list first: opening the skins tab marks its new looks seen
  ({ meta: renderMetaTab, cards: renderCardsTab, mastery: renderShopExtras, spec: renderSpecTab, skin: renderSkinTab })[shopTab](list);
  const tabs = $('shopTabs'); tabs.innerHTML = '';
  for (const [k, name] of [['meta', L('영구 강화', 'Upgrades')], ['cards', L('새 카드', 'Cards')], ['mastery', L('숙련·강화', 'Mastery')], ['spec', L('특화', 'Style')], ['skin', L('스킨', 'Skins')]]) {
    const n = shopCanBuy(k), b = document.createElement('button');
    b.type = 'button'; b.className = 'stab' + (shopTab === k ? ' on' : ''); b.setAttribute('aria-pressed', String(shopTab === k)); b.dataset.tab = k;
    b.innerHTML = name + (n ? (k === 'mastery' || k === 'skin' ? '<i class="dot"></i>' : `<i>${n}</i>`) : ''); // boosts are nearly always affordable, looks are free: a dot, not a count
    b.onclick = () => { if (shopTab === k) return; shopTab = k; sfx.pick(); renderShop(); $('metaList').scrollTop = 0; };
    tabs.appendChild(b);
  }
  shopJust = null;
}
// a line that opens later: small, at the bottom of its tab
function soonRow(name, desc, need, k) {
  const el = document.createElement('div'); el.className = 'soon';
  if (k) el.style.setProperty('--c', UPG[k].col);
  el.innerHTML = `<span class="ic"><svg viewBox="0 0 24 24">${k ? ICONS[k] : '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'}</svg></span>`
    + `<div><b>${name}</b><span>${desc}</span></div><em>${needText(need)}</em>`;
  return el;
}
// specialisation: one playstyle, switched for free between runs
function renderSpecTab(list) {
  const specs = document.createElement('div'); specs.className = 'specs';
  for (const [k, sp] of Object.entries(SPECS)) {
    const open = SAVE.unlocked >= sp.need, b = document.createElement('button');
    b.type = 'button'; b.className = 'spec' + (SAVE.spec === k ? ' on' : ''); b.disabled = !open;
    b.innerHTML = `<b>${sp.name}</b><span>${open ? sp.desc : needText(sp.need)}</span>`;
    b.onclick = () => { SAVE.spec = k; writeSave(); sfx.pick(); renderShop(); };
    specs.appendChild(b);
  }
  list.appendChild(specs);
  const note = document.createElement('p'); note.className = 'mhow';
  note.textContent = L('한 번에 하나만 고를 수 있고, 판과 판 사이에 언제든 무료로 바꿀 수 있어요.', 'One at a time, switched for free between runs.');
  list.appendChild(note);
}
// v3.36: a line's text without its '(지금 …)' / '(now …)' value, and that value
const NOW_RE = /\s*\((?:지금|now) ([^)]*)\)\s*$/;
const splitNow = t => { const m = t.match(NOW_RE); return m ? [t.slice(0, m.index), m[1]] : [t, null]; };
// the value now and after the next purchase: 지금 14개 → 15개
function nextLine(now, next) {
  if (now === null) return '';
  return `<span class="nx" title="${L('지금 → 다음 레벨', 'Now → next level')}"><b>${now}</b>${next !== null && next !== now ? `<i>→</i><b class="up">${next}</b>` : ''}</span>`;
}
// a buy button: its price; while the gold falls short it fills up with the share already there (v3.36), and holding
// it keeps buying (holdBuy, 90-main.js); key is 'meta:k' or 'enh:k'
function buyBtn(text, cost, maxed, key, ghost) {
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'buy' + (ghost ? ' ghost' : '');
  btn.textContent = text; btn.disabled = maxed || SAVE.gold < cost;
  if (!maxed && SAVE.gold < cost) { btn.classList.add('short'); btn.style.setProperty('--fill', (Math.max(0, SAVE.gold) / cost * 100).toFixed(1) + '%');
    btn.title = L(`${fmtGold(cost - SAVE.gold)} 부족`, `${fmtGold(cost - SAVE.gold)} short`); }
  if (key) btn.dataset.buy = key;
  return btn;
}
function renderMetaTab(list) {
  const soon = [];
  for (const k of Object.keys(META)) {
    const m = META[k], l = SAVE.meta[k], cap = metaMax(k), maxed = l >= cap, cost = metaCost(k, l);
    if (!metaOpen(k)) { soon.push(k); continue; } // milestone line not open yet: listed at the bottom
    const row = document.createElement('div'); row.className = 'meta' + (shopJust === k ? ' just' : '');
    // capped upgrades show pips (v3.30: the levels past the old top are round, after a gap); 기본 화력 has no cap and shows its level
    const pips = m.max <= 15 ? Array.from({ length: m.max }, (_, i) => `<i class="${i < l ? 'on' : ''}${m.omax !== undefined && i >= m.omax ? ' x' + (i === m.omax ? ' x0' : '') : ''}"></i>`).join('') : '';
    // 기본 화력 (v3.24): the level against its progress ceiling, and once there, where it rises next
    // at the ceiling: when it rises; a save from before v3.24 can sit above it, then: when it can buy again
    const capNote = k === 'power' && maxed ? (n => `<div class="md capnote">${l > cap
      ? (n >= 0 ? L(`최대 Lv ${cap} · ${levelInfo(n).id} 클리어 후 다시 구매`, `Max Lv ${cap} · buy again after ${levelInfo(n).id}`) : L(`최대 Lv ${cap}`, `Max Lv ${cap}`))
      : (n >= 0 ? L(`최대 Lv ${cap} · ${levelInfo(n).id} 클리어 시 +1`, `Max Lv ${cap} · +1 after ${levelInfo(n).id}`) : L(`최대 Lv ${cap}`, `Max Lv ${cap}`))}</div>`)(powerCapNext(l + 1)) : '';
    const [base, now] = splitNow(m.desc(l)), next = maxed || now === null ? null : splitNow(m.desc(l + 1))[1];
    row.innerHTML = `<div><div class="mn">${m.name}${m.max > 15 ? ` <span class="lvtag">Lv ${l}${k === 'power' ? ' / ' + cap : ''}</span>` : ''}</div><div class="md">${base}${nextLine(now, next)}</div>${capNote}${pips ? `<div class="pips">${pips}</div>` : ''}</div>`;
    const btn = buyBtn(maxed ? 'MAX' : fmtGold(cost), cost, maxed, 'meta:' + k);
    btn.onclick = () => { if (!holdJustBought()) buyMeta(k); };
    row.appendChild(btn); list.appendChild(row);
  }
  if (soon.length) { list.appendChild(shopHead(L('곧 열림', 'Coming up'))); for (const k of soon) list.appendChild(soonRow(META[k].name, META[k].desc(0), META[k].need)); }
}
// new cards: open at a stage milestone, then bought once to join the level-up pool
function renderCardsTab(list) {
  const how = document.createElement('p'); how.className = 'mhow';
  how.textContent = L('산 카드는 다음 판부터 레벨업 카드에 섞여 나와요.', 'A card you buy joins the level-up cards from the next run.');
  list.appendChild(how);
  const soon = [], owned = [];
  for (const k of Object.keys(UPG)) {
    const u = UPG[k]; if (!u.need) continue;
    if (SAVE.unlocked < u.need) { soon.push(k); continue; }
    if (cardOpen(k) && shopJust !== k) { owned.push(k); continue; } // v3.36: owned cards move to the chips below (the one just bought stays a moment)
    const have = cardOpen(k);
    const row = document.createElement('div'); row.className = 'meta cardRow' + (have ? ' owned' : '') + (shopJust === k ? ' just' : ''); row.style.setProperty('--c', u.col);
    row.innerHTML = `<div class="cardMeta"><span class="ic"><svg viewBox="0 0 24 24">${ICONS[k]}</svg></span><div><div class="mn">${u.name}</div><div class="md">${u.desc(1)}</div></div></div>`;
    const btn = buyBtn(have ? L('보유', 'Owned') : fmtGold(u.price), u.price, have);
    btn.onclick = () => buyCard(k);
    row.appendChild(btn); list.appendChild(row);
  }
  if (!list.querySelector('.cardRow')) { const none = document.createElement('p'); none.className = 'mhow allOwned'; none.textContent = L('지금 살 수 있는 카드를 모두 샀어요.', 'You own every card on sale now.'); list.appendChild(none); }
  if (owned.length) {
    list.appendChild(shopHead(L(`보유 카드 · ${owned.length}`, `Owned · ${owned.length}`)));
    const box = document.createElement('div'); box.className = 'ownedCards';
    box.innerHTML = owned.map(k => `<span style="--c:${UPG[k].col}"><i class="ic"><svg viewBox="0 0 24 24">${ICONS[k]}</svg></i>${UPG[k].name}</span>`).join('');
    list.appendChild(box);
  }
  if (soon.length) { list.appendChild(shopHead(L('곧 열림', 'Coming up'))); for (const k of soon) list.appendChild(soonRow(UPG[k].name, UPG[k].desc(1), UPG[k].need, k)); }
}
// Card enhancement and mastery, one tile per card the player can draw, the most played first.
function renderShopExtras(list) {
  const open = SAVE.unlocked >= ENH_NEED;
  const how = document.createElement('details'); how.className = 'mhow';
  how.innerHTML = `<summary>${L('숙련도와 카드 강화란?', 'What are mastery and boosts?')}</summary><p>${L('숙련도: 판이 끝나면 쓴 카드마다 카드 레벨만큼 점수(클리어 +2, 무한 모드는 1/5). 숙련 Lv1~10은 +1%, 11~20은 +2%, 21~30은 +3%씩 — 뒤로 갈수록 크지만 필요한 점수도 훨씬 많아요.',
    'Mastery: after each run every card you held earns its level in points (+2 on a clear, a fifth in endless). Levels 1-10 add +1% each, 11-20 +2%, 21-30 +3%; later levels are worth more but need far more points.')}</p>`
    + `<p>${L(`카드 강화: 골드로 카드마다 효과 +${pct(ENH_STEP)}%씩 ${ENH_OLD}단계, 그다음 +${pct(ENH_STEP2)}%씩 ${ENH_MAX - ENH_OLD}단계 더(최대 +${pct(enhBonus(ENH_MAX))}%). 숙련도 보너스에 더해져요.`, `Boosts: +${pct(ENH_STEP)}% card effect per level with gold for ${ENH_OLD} levels, then +${pct(ENH_STEP2)}% for ${ENH_MAX - ENH_OLD} more (up to +${pct(enhBonus(ENH_MAX))}%), on top of mastery.`)}</p>`;
  list.appendChild(how);
  if (!open) list.appendChild(soonRow(L('카드 강화', 'Card boosts'), L(`카드마다 골드로 강화, 효과 최대 +${pct(enhBonus(ENH_MAX))}%`, `Boost each card with gold, up to +${pct(enhBonus(ENH_MAX))}% effect`), ENH_NEED));
  const ms = document.createElement('div'); ms.className = 'mastery';
  const ks = Object.keys(UPG).filter(cardOpen).sort((a, b) => (SAVE.mastery[b] || 0) - (SAVE.mastery[a] || 0));
  for (const k of ks) {
    const p = SAVE.mastery[k] || 0, ml = masteryLv(k), next = ml < MASTERY_MAX ? masteryNeed(ml + 1) : 0, prev = masteryNeed(ml);
    const l = enhLv(k), cost = enhCost(k, l), eff = Math.round((cardMul(k) - 1) * 100), frac = next ? clamp((p - prev) / (next - prev), 0, 1) : 1;
    const el = document.createElement('div'); el.className = 'mrow' + (eff ? '' : ' zero') + (shopJust === k ? ' just' : ''); el.style.setProperty('--c', UPG[k].col);
    el.innerHTML = `<span class="ic"><svg viewBox="0 0 24 24">${ICONS[k]}</svg></span><b>${UPG[k].name}</b><em>+${eff}%</em>`
      + `<span class="mbar"><u style="width:${(frac * 100).toFixed(1)}%"></u></span>`
      + `<small>${L('숙련', 'Mastery')} Lv${ml}${next ? ` · ${Math.floor(p)}/${next}` : ' · MAX'}</small>`
      + `<span class="ep" title="${L('강화', 'Boost')} ${l}/${ENH_MAX}">${Array.from({ length: ENH_MAX }, (_, i) => `<u class="${i < l ? 'on' : ''}${i >= ENH_OLD ? ' x' : ''}"></u>`).join('')}</span>`;
    if (open) {
      const btn = buyBtn(l >= ENH_MAX ? L('강화 MAX', 'Boost MAX') : `${L('강화', 'Boost')} ${fmtGold(cost)}`, cost, l >= ENH_MAX, 'enh:' + k, true);
      btn.onclick = () => { if (!holdJustBought()) buyEnh(k); }; el.appendChild(btn);
    }
    ms.appendChild(el);
  }
  list.appendChild(ms);
}
function buyEnh(k) {
  const l = enhLv(k), cost = enhCost(k, l);
  if (SAVE.unlocked < ENH_NEED || !cardOpen(k) || l >= ENH_MAX || SAVE.gold < cost) return;
  SAVE.gold -= cost; SAVE.enh[k] = l + 1; writeSave(); coinTick(); shopJust = k; renderShop();
}
function buyCard(k) {
  const u = UPG[k];
  if (cardOpen(k) || SAVE.unlocked < u.need || SAVE.gold < u.price) return;
  SAVE.gold -= u.price; SAVE.cards[k] = true; writeSave(); sfx.clear(); buzz(40); shopJust = k; renderShop();
}
function buyMeta(k) {
  const l = SAVE.meta[k], cost = metaCost(k, l);
  if (l >= metaMax(k) || SAVE.gold < cost || (META[k].need && SAVE.unlocked < META[k].need)) return;
  SAVE.gold -= cost; SAVE.meta[k]++; writeSave(); coinTick(); shopJust = k; renderShop();
}
// v3.36: hold a buy button to keep buying: the first repeat after HOLD_WAIT ms, then faster and faster, until the gold
// runs out, the line is maxed, or the finger lifts or scrolls. The tap that started it does not buy a second time.
const HOLD_WAIT = 420;
let coinAt = 0; const coinTick = () => { const t = performance.now(); if (t - coinAt > 75) { coinAt = t; sfx.coin(); } }; // held buying: not a coin sound per purchase
let holdT = 0, holdN = 0, holdKey = null, holdLast = 0;
const holdJustBought = () => performance.now() - holdLast < 450;
function holdStop() { clearTimeout(holdT); holdT = 0; holdKey = null; }
function holdStep() {
  if (!holdKey || shopEl.hidden) return holdStop();
  const [kind, k] = holdKey.split(':'), lvOf = () => kind === 'enh' ? enhLv(k) : SAVE.meta[k], l0 = lvOf();
  (kind === 'enh' ? buyEnh : buyMeta)(k);
  if (lvOf() <= l0) return holdStop(); // nothing bought: out of gold or maxed (the level, not the gold: 1e30 - 1e5 is 1e30)
  holdLast = performance.now(); holdN++;
  holdT = setTimeout(holdStep, Math.max(45, 190 - holdN * 14));
}
function holdStart(e) {
  const b = e.target.closest && e.target.closest('button[data-buy]'); if (!b || b.disabled) return;
  holdStop(); holdKey = b.dataset.buy; holdN = 0; holdT = setTimeout(holdStep, HOLD_WAIT);
}
function closeShop() {
  holdStop();
  shopEl.hidden = true;
  if (shopReturn) shopReturn.hidden = false;
  refreshTitle();
}
function totalStars() { return Object.values(SAVE.stars).reduce((a, b) => a + b, 0); }
function refreshTitle() {
  const nx = levelInfo(nextLevelIndex());
  applyTheme(nx.land);
  const total = MAIN_STAGES * LEVELS_PER_STAGE, done = Math.min(SAVE.unlocked, total);
  $('titleGold').textContent = fmtN(SAVE.gold);
  $('titleStars').textContent = totalStars();
  $('start').textContent = `PLAY ${nx.id}`;
  $('ncZone').textContent = `ZONE ${TH.zone.n + 1} · ${TH.zone.title}`;
  $('ncName').textContent = `STAGE ${nx.s + 1} · ${TH.name}`;
  $('ncFill').style.width = (100 * done / total).toFixed(1) + '%';
  $('nextInfo').textContent = done >= total ? L(`메인 캠페인 완료! 계속 도전 중 · 레벨 ${nx.id}`, `Campaign complete! Still climbing · level ${nx.id}`) : L(`메인 캠페인 ${done} / ${total} 레벨`, `Campaign ${done} / ${total} levels`);
  $('nextCard').style.setProperty('--thumb', `url(${landThumb(nx.s)})`);
  $('tMap').textContent = `★ ${totalStars()} / ${total * 3}`;
  $('tShop').textContent = `${L('기본 화력', 'Base power')} Lv ${SAVE.meta.power}`;
  const open = SAVE.unlocked >= ENDLESS_UNLOCK;
  $('endless').disabled = !open;
  $('tEndless').textContent = !open ? L('스테이지 1을 깨면 열림', 'Opens after stage 1') : SAVE.bestScore ? `${L('최고', 'Best')} ${SAVE.bestScore.toLocaleString()}${SAVE.champion ? L(' · 챔피언', ' · champion') : ''}` : L('아직 기록 없음', 'No record yet');
  $('tRank').textContent = L('매주 1위 보상', 'Weekly prize for #1');
}

// ---------- stage map (drawn in 72-worldmap.js) ----------
let mapSel = 0, mapReturn = null;
function openMap(from) {
  mapReturn = from; if (from) from.hidden = true;
  mapSel = nextLevelIndex();
  $('map').hidden = false; renderMap(); // shown first: the map is sized to the space it gets
}
// Star rewards: what each star total gives and how far the next one is.
function renderStarStrip() {
  const t = totalStars(), next = STAR_REWARDS.find(r => t < r.at), prevAt = [...STAR_REWARDS].reverse().find(r => t >= r.at)?.at || 0;
  $('starNow').textContent = `★ ${t}`;
  $('starNext').textContent = next ? `${L('다음 보상', 'Next reward')} ★${next.at} · ${next.text}` : L('별 보상을 모두 받았어요', 'All star rewards collected');
  $('starFill').style.width = next ? (100 * (t - prevAt) / (next.at - prevAt)).toFixed(1) + '%' : '100%';
}
function openStars() {
  const t = totalStars();
  $('starList').innerHTML = STAR_REWARDS.map(r => `<div class="srow${t >= r.at ? ' got' : ''}"><b>★ ${r.at}</b><span>${r.text}</span><i>${t >= r.at ? L('받음', 'Got it') : L(`${r.at - t}개 남음`, `${r.at - t} to go`)}</i></div>`).join('');
  $('starTotal').textContent = L(`지금 별 ${t}개 · 레벨을 별 3개로 깨면 별이 더 모여요`, `${t} stars · clear levels with 3 stars to earn more`);
  $('starsOv').hidden = false;
}
function closeMap() {
  $('map').hidden = true;
  if (mapReturn) mapReturn.hidden = false;
  refreshTitle();
}
function hideMenus() { for (const el of [titleEl, overEl, shopEl, $('map'), $('stageList'), $('rank'), $('pause'), $('settings'), $('confirm'), $('starsOv'), $('runNote')]) el.hidden = true; hideShieldOffer(); }

// ---------- home, pause, settings, confirm ----------
// Back to the home screen: a fresh, empty board behind the title (no stray bricks).
function goHome() {
  hideMenus(); lvlEl.hidden = true; recallEl.hidden = true;
  STG = levelInfo(nextLevelIndex());
  newRun(); S.phase = 'title'; S.bricks = []; rebuildGrid();
  titleEl.hidden = false; refreshTitle();
}
const canPause = () => S.phase === 'aim' || S.phase === 'fire';
function pauseGame() {
  if (!canPause()) return;
  S.pausedFrom = S.phase; S.phase = 'paused'; S.aiming = false;
  $('pauseInfo').textContent = STG.endless ? L(`무한 모드 · 레벨 ${S.world + 1} · ${S.turn}턴 · 점수 ${S.score.toLocaleString()}`, `Endless · level ${S.world + 1} · turn ${S.turn} · score ${S.score.toLocaleString()}`)
    : L(`LEVEL ${STG.id} · ${S.turn}턴 · POWER LV ${S.level}`, `LEVEL ${STG.id} · turn ${S.turn} · POWER LV ${S.level}`);
  renderPauseSkills(); renderOptions(); $('pause').hidden = false; $('pause').scrollTop = 0; pauseBtn.hidden = true; sfx.pick();
}
// v3.27: the abilities this run holds, at a glance: icon, name and level (pips up to the card's max), the
// star reward's free card marked with a star, then balls and power.
function renderPauseSkills() {
  const ks = Object.keys(UPG).filter(k => S.lv[k] > 0), el = $('pauseSkills');
  const chip = k => {
    const u = UPG[k], l = S.lv[k], full = l >= u.max, pips = u.max <= 6;
    return `<div class="psk${full ? ' max' : ''}" style="--c:${u.col}"><span class="ic"><svg viewBox="0 0 24 24">${ICONS[k]}</svg></span><b>${u.name}</b>`
      + `<em>${full ? 'MAX' : pips ? `${l}/${u.max}` : 'LV ' + l}</em>`
      + (pips ? `<span class="lv">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span>` : '<span class="lv lvn"></span>')
      + (k === S.starCard ? `<i class="star" aria-label="${L('별 보상', 'star reward')}">★</i>` : '') + '</div>';
  };
  const stats = [L(`공 ${S.balls}개`, `${S.balls} balls`), L(`공격력 ×${fmtMul(S.dmg / S.unit)}`, `Power ×${fmtMul(S.dmg / S.unit)}`)];
  if (S.gambles.won + S.gambles.lost) stats.push(L(`도박 ${S.gambles.won}승 ${S.gambles.lost}패`, `Gambles ${S.gambles.won}-${S.gambles.lost}`));
  el.innerHTML = `<p class="pskHead"><span>${L('이번 판 능력', 'This run')}</span><span>${ks.length ? L(`${ks.length}개`, `${ks.length}`) : ''}</span></p>`
    + (ks.length ? `<div class="pskGrid">${ks.map(chip).join('')}</div>` : `<p class="pskNone">${L('아직 고른 능력이 없어요', 'No abilities yet')}</p>`)
    + (S.starCard && S.lv[S.starCard] ? `<p class="pskNote">★ ${L('별 보상으로 시작할 때 받은 능력', 'Given at the start by a star reward')}</p>` : '')
    + `<p class="pskStats">${stats.join(' · ')}</p>`;
}
// v3.27: the star reward's free card is announced when a run starts. It used to arrive silently, so a
// skill nobody picked seemed to fire on its own.
let runNoteTimer = 0;
function starCardNote() {
  const k = S.starCard, el = $('runNote'); if (!k) return;
  el.style.setProperty('--c', UPG[k].col);
  el.innerHTML = `<span class="ic"><svg viewBox="0 0 24 24">${ICONS[k]}</svg></span><span><small>${L('★ 별 보상 · 시작 능력', '★ Star reward · starting ability')}</small><b>${UPG[k].name} Lv1</b></span>`;
  el.hidden = true; void el.offsetWidth; el.hidden = false; // restart the animation
  clearTimeout(runNoteTimer); runNoteTimer = setTimeout(() => { el.hidden = true; }, 4200);
}
function resumeGame() {
  if (S.phase !== 'paused') return;
  S.phase = S.pausedFrom || 'aim'; $('pause').hidden = true; $('confirm').hidden = true;
}
// Restarting or leaving a run always asks first, so a stray tap never throws a run away.
function restartRun() {
  askConfirm(L('처음부터 다시 할까요?', 'Restart this level?'), L('이번 판에서 쌓은 능력과 골드는 사라집니다.', 'The abilities and gold from this run will be lost.'), () => { if (STG.endless) startEndless(); else startLevel(STG.g); });
}
function quitToHome() {
  // endless has no level to lose: leaving ends the run on the current score (it counts for the ranking)
  if (STG.endless) askConfirm(L('여기서 끝낼까요?', 'End the run here?'), L('지금 점수로 기록하고 결과 화면으로 갑니다.', 'Your score is recorded and you go to the results.'), () => { $('pause').hidden = true; showResults(false); });
  else askConfirm(L('홈으로 나갈까요?', 'Quit to home?'), L('이번 판은 저장되지 않고, 모은 골드도 받지 못합니다.', 'This run is not saved and its gold is lost.'), goHome);
}
let confirmYes = null;
function askConfirm(title, text, yes) {
  $('confirmTitle').textContent = title; $('confirmText').textContent = text;
  confirmYes = yes; $('confirm').hidden = false;
}
function closeConfirm(ok) {
  $('confirm').hidden = true;
  const f = confirmYes; confirmYes = null;
  if (ok && f) f();
}
function renderOptions() {
  for (const el of document.querySelectorAll('.optSound')) { el.classList.toggle('on', SAVE.settings.sound); el.innerHTML = `${L('소리', 'Sound')}<b>${SAVE.settings.sound ? 'ON' : 'OFF'}</b>`; }
  for (const el of document.querySelectorAll('.optVibe')) { el.classList.toggle('on', SAVE.settings.vibe); el.innerHTML = `${L('진동', 'Vibration')}<b>${SAVE.settings.vibe ? 'ON' : 'OFF'}</b>`; }
  for (const el of document.querySelectorAll('.optLang')) { el.classList.add('on'); el.innerHTML = `${L('언어', 'Language')}<b>${L('한국어', 'English')}</b>`; }
  for (const el of document.querySelectorAll('.optGfx')) { const g = SAVE.settings.gfx; el.classList.toggle('on', g !== 'low'); el.innerHTML = `${L('그래픽', 'Graphics')}<b>${g === 'high' ? L('높음', 'HIGH') : g === 'low' ? L('절약', 'LOW') : L('자동', 'AUTO')}</b>`; }
  // v3.33: music on/off and melody on/off (off: the version without the melody); the melody button dims while the music is off
  for (const el of document.querySelectorAll('.optMusic')) { el.classList.toggle('on', SAVE.settings.musicOn); el.innerHTML = `${L('음악', 'Music')}<b>${SAVE.settings.musicOn ? 'ON' : 'OFF'}</b>`; }
  for (const el of document.querySelectorAll('.optMelody')) { el.classList.toggle('on', SAVE.settings.melody); el.classList.toggle('dim', !SAVE.settings.musicOn || !SAVE.settings.sound); el.innerHTML = `${L('멜로디', 'Melody')}<b>${SAVE.settings.melody ? 'ON' : 'OFF'}</b>`; }
  for (const el of document.querySelectorAll('.vol')) { // v3.32: two sliders, effects (vol) and music
    const v = SAVE.settings[el.dataset.k || 'vol'], pct = Math.round(v * 100) + '%';
    el.querySelector('.volF').style.width = pct; el.querySelector('.volK').style.left = pct; el.querySelector('.volV').textContent = pct;
    el.classList.toggle('off', !SAVE.settings.sound || v === 0 || (el.dataset.k === 'music' && !SAVE.settings.musicOn)); el.setAttribute('aria-valuenow', Math.round(v * 100));
  }
}
// Volume sliders (v3.14; v3.32 two: effects 'vol' and 'music'): drag along the bar (or tap it), arrow keys too.
// Moving one while the sound is off turns the sound on; on the effects slider a soft blip previews the level.
let volBlip = 0;
function setVolume(v, k = 'vol') {
  v = Math.round(clamp(v, 0, 1) * 20) / 20;
  const was = SAVE.settings[k]; SAVE.settings[k] = v;
  if (v > 0 && !SAVE.settings.sound) { SAVE.settings.sound = true; muted = false; applyMusicVolume(); }
  if (k === 'music' && v > 0 && !SAVE.settings.musicOn) SAVE.settings.musicOn = true; // moving the music bar turns the music on (v3.33)
  ensureAudio(); if (k === 'vol') applyVolume(); else applyMusicVolume(); renderOptions();
  const t = performance.now(); if (k === 'vol' && v !== was && t - volBlip > 110) { volBlip = t; sfx.pick(); }
}
function bindVolume(el) {
  const k = el.dataset.k || 'vol', bar = el.querySelector('.volT'), at = e => { const r = bar.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  bar.addEventListener('pointerdown', e => { bar.setPointerCapture(e.pointerId); bar.dataset.drag = '1'; setVolume(at(e), k); e.preventDefault(); e.stopPropagation(); });
  bar.addEventListener('pointermove', e => { if (bar.dataset.drag) setVolume(at(e), k); });
  const end = () => { if (bar.dataset.drag) { delete bar.dataset.drag; writeSave(); } };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  el.addEventListener('keydown', e => { const d = /Right|Up/.test(e.key) ? 0.05 : /Left|Down/.test(e.key) ? -0.05 : 0; if (d) { setVolume(SAVE.settings[k] + d, k); writeSave(); e.preventDefault(); } });
}
function toggleOption(k) {
  SAVE.settings[k] = !SAVE.settings[k];
  if (k === 'sound') { muted = !SAVE.settings.sound; ensureAudio(); applyMusicVolume(); sfx.pick(); }
  else if (k === 'musicOn') { // v3.33: music on brings the sound on too, and the music bar back from 0
    if (SAVE.settings.musicOn && !SAVE.settings.sound) { SAVE.settings.sound = true; muted = false; }
    if (SAVE.settings.musicOn && !SAVE.settings.music) SAVE.settings.music = MUSIC_DEFAULT;
    ensureAudio(); applyMusicVolume(); sfx.pick();
  }
  else if (k === 'melody') { ensureAudio(); sfx.pick(); } // the music switches version at the next bar (musicUpdate)
  else buzz(40);
  writeSave(); renderOptions();
}
function openSettings() {
  renderOptions();
  $('verLine').textContent = 'v' + GAME_VER + (window.__BM_APPVER ? ' · ' + L('앱', 'app') + ' v' + window.__BM_APPVER : '');
  $('settings').hidden = false;
}
// Language: fixed HTML text carries its English in data-en (and data-en-aria for labels); everything
// built in code asks L() when it is drawn, so switching re-renders what is on screen.
function applyLangDom() {
  document.documentElement.lang = LANG;
  for (const el of document.querySelectorAll('[data-en]')) { if (el.dataset.ko === undefined) el.dataset.ko = el.textContent; el.textContent = LANG === 'en' ? el.dataset.en : el.dataset.ko; }
  for (const el of document.querySelectorAll('[data-en-aria]')) { if (el.dataset.koAria === undefined) el.dataset.koAria = el.getAttribute('aria-label'); el.setAttribute('aria-label', LANG === 'en' ? el.dataset.enAria : el.dataset.koAria); }
}
function setLang(lang) {
  LANG = lang; SAVE.settings.lang = lang; writeSave();
  applyLangDom(); applyTheme(TH.land); // the stage name in the theme
  renderOptions(); refreshTitle();
  if (!$('shop').hidden) renderShop();
  if (!$('map').hidden) renderMap();
  if (!$('stageList').hidden) openStageList();
  sfx.pick();
}
// Workshop skins tab (v3.35): the ball as it looks now, then ball colours, perfect skins and auras. Free: picking one
// only changes the look. Looks opened since the last visit carry a NEW mark for this visit.
function renderSkinTab(list) {
  const unseen = lookOpen().filter(id => !SAVE.skinSeen.includes(id));
  if (unseen.length) { for (const id of unseen) skinFresh.add(id); SAVE.skinSeen.push(...unseen); writeSave(); }
  const newTag = id => skinFresh.has(id) && id !== 'a:stage' ? '<em class="new">NEW</em>' : ''; // the default is never new
  const pick = (key, id) => { if (SAVE[key] === id) return; SAVE[key] = id; writeSave(); sfx.pick(); const y = list.scrollTop; renderShop(); list.scrollTop = y; };
  const sk = SKINS.find(s => s.id === SAVE.skin && s.open()) || SKINS[0], au = AURAS.find(a => a.id === SAVE.aura && a.open()) || AURAS[0];
  const pv = document.createElement('div'); pv.className = 'ballPrev';
  pv.innerHTML = `<canvas data-ball="1"></canvas><div><span>${L('지금 내 공', 'Your ball')}</span><b>${sk.name}</b><span>${L('오라', 'Aura')} · ${au.col ? au.name : L('기본 (스테이지 빛)', 'Default (stage light)')}</span></div>`;
  list.appendChild(pv);
  const grid = cls => { const d = document.createElement('div'); d.className = 'skinGrid' + (cls ? ' ' + cls : ''); return d; };
  const box = grid(), pbox = grid(), abox = grid('auras');
  for (const sk of SKINS) {
    const open = sk.open(), b = document.createElement('button');
    b.type = 'button'; b.disabled = !open; b.dataset.skin = sk.id; b.setAttribute('aria-pressed', String(SAVE.skin === sk.id));
    b.onclick = () => pick('skin', sk.id);
    if (sk.fx) { // perfect skin: a moving preview, its 10 stages, and while locked how many of their levels have 3 stars
      const n = perfectCount(sk.perfect), all = perfectLevels(), a = sk.perfect * PERFECT_STAGES + 1, z = a + PERFECT_STAGES - 1;
      b.className = 'pskin' + (SAVE.skin === sk.id ? ' on' : ''); b.style.setProperty('--pc', sk.col); b.title = sk.req;
      b.innerHTML = `<canvas data-fx="${sk.fx}"></canvas><b>${sk.name}</b><span>${L(`${a}~${z}스테이지`, `Stages ${a}-${z}`)}</span>`
        + (open ? '' : `<i class="pbar"><i style="width:${(n / all * 100).toFixed(1)}%"></i></i><span>${n}/${all}</span>`) + newTag('s:' + sk.id);
      pbox.appendChild(b); continue;
    }
    b.className = 'skin' + (SAVE.skin === sk.id ? ' on' : '');
    b.style.setProperty('--sc', sk.col === 'rainbow' ? 'conic-gradient(#ff3b3b,#ffd400,#7dff4d,#3ee6ff,#b44dff,#ff3b3b)' : sk.col || '#ffffff');
    b.innerHTML = `<i></i><b>${sk.name}</b>${open ? '' : `<span>${sk.req}</span>`}${newTag('s:' + sk.id)}`;
    box.appendChild(b);
  }
  for (const a of AURAS) {
    const open = a.open(), b = document.createElement('button');
    b.type = 'button'; b.disabled = !open; b.dataset.aura = a.id; b.setAttribute('aria-pressed', String(SAVE.aura === a.id));
    b.className = 'skin aura' + (SAVE.aura === a.id ? ' on' : '') + (a.col ? '' : ' def');
    b.onclick = () => pick('aura', a.id);
    b.innerHTML = `<canvas data-aura="${a.id}"></canvas><b>${a.name}</b>${!a.col ? `<span>${a.req}</span>` : open ? '' : `<span>${a.req}</span>`}${newTag('a:' + a.id)}`;
    abox.appendChild(b);
  }
  list.append(shopHead(L('공 색', 'Ball colour')), box, shopHead(L('완벽 스킨 · 모든 레벨 별 3개', 'Perfect skins · all 3 stars')), pbox,
    shopHead(L('오라 · 공 주변의 빛', 'Aura · the light around the ball')), abox);
  const note = document.createElement('p'); note.className = 'note skinNote';
  note.textContent = L('기본은 스테이지마다 바뀌는 빛(완벽 스킨은 그 스킨의 빛)이에요. 피버·거울 공·쇠공·돌진 같은 스킬 빛은 오라보다 먼저 보여요.',
    'Default follows each stage\'s light (a perfect skin keeps its own). Skill lights such as fever, mirror, iron and rush still show over the aura.');
  list.appendChild(note);
  skinPreviews();
}
function askReset() {
  askConfirm(L('진행을 초기화할까요?', 'Reset all progress?'), L('골드, 작업실 강화, 별, 스테이지 진행이 모두 지워집니다. 되돌릴 수 없어요.', 'Gold, workshop upgrades, stars and stages are all erased. This cannot be undone.'), () => { resetProgress(); goHome(); });
}
// Drifting neon bricks behind the home screen.
function buildFloaters() {
  const box = $('floaters'), cols = ['var(--cool)', 'var(--logo2)', 'var(--gold)', 'var(--hot)'];
  for (let i = 0; i < 12; i++) {
    const el = document.createElement('i');
    el.style.cssText = `left:${((i * 8.4 + rnd() * 5) % 94).toFixed(1)}%;--w:${30 + Math.floor(rnd() * 3) * 24};--fc:${cols[i % 4]};`
      + `--d:${(16 + rnd() * 14).toFixed(1)}s;--dl:${(-rnd() * 30).toFixed(1)}s;--r0:${Math.round((rnd() - 0.5) * 40)}deg;--r1:${Math.round((rnd() - 0.5) * 140)}deg`;
    box.appendChild(el);
  }
}
function beginRun() {
  ensureAudio();
  hideMenus();
  newRun();
  if (S.pendingLevels > 0) showLevel();
}
function startLevel(g) {
  STG = levelInfo(Math.max(0, g));
  applyTheme(STG.land);
  beginRun();
  if (STG.l === 0 && STG.s % STAGES_PER_ZONE === 0) { zoneBanner(TH.zone); themeTip(true); } // a theme met on a zone's first level: its tip follows the zone banner
  else if (STG.trick) { showBanner('TRICK SHOT', L(`공 ${Math.round(BAL.trickNeed * 100)}% 이상을 금고 속으로 · 기회 ${TRICK_SHOTS}번${shortGuide() ? ' · 짧은 조준선' : ''}`, `${Math.round(BAL.trickNeed * 100)}% of a volley into the vault · ${TRICK_SHOTS} shots${shortGuide() ? ' · short aim line' : ''}`), TH.css.gold); S.banner.life = S.banner.max = 3.4; }
  else if (themeTip()) { /* v3.28: the first two levels of each theme say what its bricks do (v3.23: shield lines only) */ }
  else showBanner(`LEVEL ${STG.id}`, `${TH.name} · ${themeNames(STG.themes, STG.all)}${STG.stageBoss ? ' · ' + L('보스 3마리', '3 bosses') : ''}`, STG.all ? TH.css.hot : TH.accent);
  starCardNote();
}
// The first two levels with a theme (each one; two-theme stages show the first unseen) explain it in the banner;
// after: once the banner showing now is done (a zone's first level opens with the zone banner).
// An all-out stage says so on its first level (and the second, the first two times), then explains any of its themes
// not seen yet.
function themeTip(after) {
  let b = null;
  if (STG.all && (STG.l === 0 || (SAVE.tips.t_all || 0) < 2)) {
    SAVE.tips.t_all = (SAVE.tips.t_all || 0) + 1;
    b = { title: 'ALL-OUT', sub: L(`지금까지 나온 특수 벽돌 ${STG.themes.length}종이 한꺼번에 · 어려운 스테이지`, `All ${STG.themes.length} kinds of special bricks so far at once · a hard stage`), col: TH.css.hot, life: 3.4, max: 3.4 };
  } else {
    const k = STG.themes.find(k => k !== 'plain' && ((SAVE.tips['t_' + k] || 0) + (k === 'shield' ? SAVE.tips.line || 0 : 0)) < 2);
    if (!k) return false;
    SAVE.tips['t_' + k] = (SAVE.tips['t_' + k] || 0) + 1;
    b = { title: THEMES[k].tag, sub: THEMES[k].tip, col: THEME_COL[k] || TH.special[k] || THEMES[k].col || TH.accent, life: 3.4, max: 3.4 };
  }
  if (after) S.bannerNext = b; else S.banner = b;
  return true;
}
function startEndless() {
  STG = endlessInfo();
  applyTheme(0);
  beginRun();
  showBanner('ENDLESS', L('보스를 잡을 때마다 레벨과 풍경이 바뀝니다', 'Every boss you beat moves you to a new level and scene'), TH.accent);
  starCardNote();
}
// Entering a new zone (every 5 stages): a longer banner and a light sweep.
function zoneBanner(Z) {
  showBanner(`ZONE ${Z.n + 1} · ${Z.title}`, L(`${Z.ko} · ${TH.name}`, TH.name), TH.accent);
  S.banner.life = S.banner.max = 3.2;
  S.wipe = 1; S.pulse = 1; S.flash = 0.3; S.flashCol = '255,255,255';
  for (let i = 0; i < 5; i++) burst(W * (0.1 + 0.2 * i), H * 0.42, i % 2 ? TH.accent : TH.accent2, 26, 380);
}
// Endless: each boss raises the level and moves to the next landscape.
function switchWorld() {
  S.worldPending = false;
  S.world++;
  applyTheme(S.world);
  S.wipe = 1; shake(10); sfx.clear(); buzz(120);
  if (S.world % STAGES_PER_ZONE === 0) zoneBanner(TH.zone);
  else { showBanner(`LEVEL ${S.world + 1}`, TH.name, TH.accent); S.banner.life = S.banner.max = 2.6; }
  for (let i = 0; i < 4; i++) burst(W * (0.2 + 0.2 * i), H * 0.45, TH.accent, 30, 360);
}

// ---------- per-frame update ----------
function update(dt) {
  if (S.phase === 'paused') return; // frozen until resumed
  if (S.hitstop > 0) { S.hitstop -= dt; updateFx(dt * 0.2); return; }
  // slow motion after the main boss goes down (timeFx): the world runs at half speed, effects at 45%
  const slow = S.slowmo > 0 ? 0.5 : 1;
  S.slowmo = Math.max(0, S.slowmo - dt); S.slowCd = Math.max(0, (S.slowCd || 0) - dt);
  heartbeat(dt);
  if (slow < 1) { updateWorld(dt * slow); updateFx(dt * 0.45); return; }
  updateWorld(dt);
  updateFx(dt);
}
// one life: when bricks close in on the red line the heart beats faster
function heartbeat(dt) {
  if (S.danger <= 0 || (S.phase !== 'aim' && S.phase !== 'fire')) return;
  S.beat -= dt;
  if (S.beat <= 0) { S.beat = 1.0 - 0.45 * S.danger; S.beatPulse = 1; sfx.beat(); if (S.danger >= 0.75) buzz(15); }
}
// v3.22: every ball still in play is on its way down below the lowest brick (or no brick is left), so
// nothing but the bounce pad can send it back up: the wait for the last balls skips two speed steps.
// v3.22.1: only once the breaking is over (see updateWorld); v3.22 jumped to x3 mid-chain.
function allFalling() {
  let low = -Infinity;
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (!br.dead && !isItem(br) && br.Y + br.Ht > low) low = br.Y + br.Ht; }
  if (low === -Infinity) return true;
  for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; if (b.alive && (b.vy <= 0 || b.y - b.r < low + 2)) return false; }
  return true;
}
function updateWorld(dt) {
  if (S.phase === 'fire') {
    S.turnTime += dt;
    const base = S.turnTime > 14 ? 4 : S.turnTime > 8 ? 3 : S.turnTime > 4 ? 2 : 1;
    // two steps faster (x1 -> x3 ... x4 -> x6) while the balls only fall: no ball left to fire, no blast
    // pending, no slow motion, nothing hit for BAL.fallQuiet s. It eases in; a pad bounce drops it at once.
    const idle = S.toFire === 0 && !S.twinLeft && S.movers.length && !S.blasts.length && S.slowmo <= 0
      && S.turnTime - S.hitT >= BAL.fallQuiet && allFalling();
    S.fallK = idle ? Math.min(1, S.fallK + dt / BAL.fallEase) : 0;
    S.timeScale = base + 2 * S.fallK;
    if (S.turnTime > 1.5 && recallEl.hidden) recallEl.hidden = false;
    if (S.turnTime > 45 && S.movers.length) recall(); // safety: no turn runs forever (e.g. endless bounce loops)
    const gdt = dt * S.timeScale;
    if (S.burstT > 0) { S.burstT -= gdt; if (S.burstT <= 0) S.burstN = 0; }
    if (S.toFire > 0 || S.twinLeft > 0) {
      S.fireTimer -= gdt;
      const sp = BAL.ballSpeed;
      while ((S.toFire > 0 || S.twinLeft > 0) && S.fireTimer <= 0) {
        if (S.toFire > 0) {
          const b = mkBall(S.launchX, LY - 0.5, S.aim.x * sp, S.aim.y * sp, false);
          if (S.ironLeft > 0) { S.ironLeft--; b.iron = true; b.r = IRON_R; }
          S.movers.push(b); S.toFire--;
        }
        // 거울 공: twinN() mirrored twins a volley (they don't come back), one beside each ball. v3.26: with fewer
        // balls than that, the rest keep coming on the same beat after the last ball (they used to stop with the
        // balls, so the card's number fell short).
        if (S.twinLeft > 0) { const t = mkBall(S.launchX, LY - 0.5, -S.aim.x * sp, S.aim.y * sp, true); t.twin = true; S.movers.push(t); S.twinLeft--; }
        S.fireTimer += BAL.fireGap; sfx.shoot();
      }
    }
    for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i];
      if (b.alive) { moveBall(b, gdt); if (b.spent && (b.fade -= gdt) <= 0) b.alive = false; } } // spent: touched trick-level steel
    prune(S.movers, ballAlive);
    processBlasts(gdt);
    if (S.acidSeq) acidStep(dt); // in real time: the turn's fast-forward would rush it
    if (S.toFire === 0 && !S.twinLeft && S.movers.length === 0 && S.blasts.length === 0) {
      // end of a volley: maybe encore, then acid bursts (brick by brick), then the turn ends
      if (!S.encoreChecked && (S.encoreChecked = true) && S.lv.encore && S.encoreCount >= 4 - S.lv.encore) { S.encoreCount = 0; encore(); }
      else if (S.lv.acid && !S.acidDone) { S.acidDone = true; startAcid(); }
      else if (S.acidSeq) { /* still bursting */ }
      else if (S.lv.void && !S.voidDone && S.voidCount >= 4 - S.lv.void) { S.voidDone = true; S.voidCount = 0; voidBlast(); }
      else endTurn();
    }
  } else if (S.phase === 'cleared') {
    S.dieTimer -= dt; if (S.dieTimer <= 0) showResults(true);
  } else if (S.phase === 'dying') {
    S.dieTimer -= dt;
    if (S.dieTimer <= 0) showResults(false);
  }
}
const mbLive = f => f.t < f.max && (f.cutAt == null || f.t - f.cutAt < 0.25), shardLive = h => h.life > 0 && h.y < H + 40, ballAlive = b => b.alive;
// Particles move in a small function of their own (v3.20): it stays optimized, where inside the long
// updateFx it kept dropping back to slow code (its rare branches) that boxed every number it touched.
function stepParts(dt) {
  const fa = 1 - dt * 2.5, fb = 1 - dt * 1.5;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.rot += p.vr * dt;
    if (p.kind === 'confetti' || p.kind === 'spark') { p.vx *= fa; p.vy *= fb; }
  }
}
function updateFx(dt) {
  stepParts(dt);
  { let j = 0; for (let i = 0; i < parts.length; i++) { const p = parts[i]; if (p.life > 0) parts[j++] = p; else if (partPool.length < 700) partPool.push(p); } parts.length = j; }
  // (v3.19: the oldest go first past a cap; a strong build in a long volley piled up a hundred and more)
  for (let i = 0; i < rings.length; i++) { const r = rings[i]; r.life -= dt; } prune(rings, alive, 40);
  for (let i = 0; i < bolts.length; i++) { const b = bolts[i]; b.life -= dt; } prune(bolts, alive, 48);
  for (let i = 0; i < beams.length; i++) { const b = beams[i]; b.life -= dt; } prune(beams, alive, 32);
  for (let i = 0; i < pops.length; i++) { const p = pops[i]; p.life -= dt; } prune(pops, alive);
  for (let i = 0; i < pillars.length; i++) { const p = pillars[i]; p.life -= dt; } prune(pillars, alive);
  for (let i = 0; i < blooms.length; i++) { const b = blooms[i]; b.life -= dt; } prune(blooms, alive);
  for (let i = 0; i < skfx.length; i++) { const f = skfx[i]; f.t += dt; } prune(skfx, running);
  if (S.lv && S.lv.fire > 0 && S.movers && !bgLite && parts.length < partCap() / 2) { const pr = 9 * dt * Math.min(1, 10 / Math.max(1, S.movers.length)); for (let i = 0; i < S.movers.length; i++) { const b = S.movers[i]; if (!b.splitKid && rnd() < pr) // 화염탄: the balls trail embers (about 90 a second at most, however many balls)
    addPart({ x: b.x, y: b.y, vx: -b.vx * 0.06 + (rnd() - 0.5) * 26, vy: -b.vy * 0.06 - 18, life: 0.22 + rnd() * 0.2, max: 0.42, size: 1.3 + rnd() * 1.1, col: rnd() < 0.5 ? '#ffb13b' : '#ff6a3d', kind: 'ember', g: -40 }); } }
  if (S.acidLabel) { S.acidLabel.pop = Math.max(0, S.acidLabel.pop - dt * 6); if (!S.acidSeq && (S.acidLabel.life -= dt) <= 0) S.acidLabel = null; } // the ACID total holds while it counts
  for (let i = 0; i < bgFlashes.length; i++) { const f = bgFlashes[i]; f.life -= dt; } prune(bgFlashes, alive);
  for (let i = 0; i < mbFx.length; i++) { const f = mbFx[i]; f.t += dt; } prune(mbFx, mbLive);
  // stage lights follow the combo: rise fast, fade slowly once the volley is over
  const tgt = S.fever ? 1 : S.phase === 'fire' ? clamp(S.combo / 22, 0, 1) : 0;
  S.energy += (tgt - S.energy) * Math.min(1, dt * (tgt > S.energy ? 4 : 0.7));
  S.pulse = Math.max(0, (S.pulse || 0) - dt * 3.2);
  for (let i = 0; i < shards.length; i++) { const h = shards[i];
    h.vy += 1100 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; h.life -= dt;
    if (h.y > LY + 8 && h.vy > 0 && h.bounced < 2) { h.y = LY + 8; h.vy *= -0.38; h.vx *= 0.7; h.vr *= 0.6; h.bounced++; }
    if (h.x < 0 || h.x > W) h.vx *= -0.6;
  }
  prune(shards, shardLive);
  const k = Math.min(1, dt * 16);
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i]; if (br.kx || br.ky) { br.kx -= br.kx * k; br.ky -= br.ky * k; if (Math.abs(br.kx) + Math.abs(br.ky) < 0.05) br.kx = br.ky = 0; } }
  S.camZ *= Math.exp(-dt * 7); S.camR *= Math.exp(-dt * 7); S.chroma = Math.max(0, S.chroma - dt * 1.8);
  S.beatPulse = Math.max(0, (S.beatPulse || 0) - dt * 5);
  for (let i = 0; i < bigWords.length; i++) { const w = bigWords[i]; w.life -= dt; } prune(bigWords, alive);
  for (let i = 0; i < flyers.length; i++) { const c = flyers[i]; c.t += dt; if (c.t >= c.dur) { c.done = true; S.goldBump = 1; sfx.tick(); } }
  prune(flyers, notDone);
  // floating numbers: the newest 60, 36 on lighter graphics (v3.25: 60 outlined numbers were 11-14 ms on a
  // software-drawn screen in the heaviest volleys)
  for (let i = 0; i < texts.length; i++) { const t = texts[i]; t.life -= dt; t.y += t.vy * dt; t.vy *= 0.94; } prune(texts, alive, bgLite ? 36 : 60);
  const tx = S.nextLaunchX ?? S.launchX;
  for (let i = 0; i < homers.length; i++) { const h = homers[i]; const d = tx - h.x; h.x += Math.sign(d) * Math.min(Math.abs(d), 900 * dt); if (Math.abs(d) < 1) h.done = true; }
  prune(homers, notDone);
  for (let i = 0; i < S.bricks.length; i++) { const br = S.bricks[i];
    if (br.flash > 0) br.flash = Math.max(0, br.flash - dt * 9);
    if (br.plate > 0) br.plate = Math.max(0, br.plate - dt * 5);
    if (br.plateSide > 0) br.plateSide = Math.max(0, br.plateSide - dt * 5); // v3.30: an armoured boss's side plates
    if (br.pop > 0) br.pop = Math.max(0, br.pop - dt * 5); // a slime squashing down to its small size
    if (br.oy) { br.oy += (0 - br.oy) * Math.min(1, dt * 14); if (Math.abs(br.oy) < 0.3) br.oy = 0; }
    if (br.ox) { br.ox += (0 - br.ox) * Math.min(1, dt * 9); if (Math.abs(br.ox) < 0.3) br.ox = 0; } // v3.28: a drifting brick or a chick gliding in
    if (br.heal > 0) br.heal = Math.max(0, br.heal - dt * 2.5);
    if (br.fadeT > 0) br.fadeT = Math.max(0, br.fadeT - dt * 3);
  }
  if (S.banner) { S.banner.life -= dt; if (S.banner.life <= 0) { S.banner = S.bannerNext; S.bannerNext = null; } } // bannerNext: a theme tip waiting for the zone banner
  S.wipe = Math.max(0, S.wipe - dt * 1.4);
  S.shake = Math.max(0, S.shake - dt * 40);
  S.flash = Math.max(0, S.flash - dt * 2.2);
  S.comboPulse = Math.max(0, S.comboPulse - dt * 6);
  S.kick = Math.max(0, S.kick - dt * 5);
  S.goldBump = Math.max(0, S.goldBump - dt * 6);
  S.xpFlash = Math.max(0, S.xpFlash - dt * 4);
}
