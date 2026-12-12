// Screen fit, input, buttons and the main loop.
// The 420x816 field keeps its size; a taller screen gets a taller canvas instead of black bars (v3.4).
// VH is the canvas height in field units. The HUD sits just below the safe area (camera cutout, notch)
// at HOY and covers the field's top band, as on any screen; spare height goes below the field (v3.8,
// before that it was split above and below, which looked like an empty row under the HUD).
let scale = 1, dpr = 1, VH = H, FOY = 0, HOY = 0;
// Graphics quality (v3.19): 0 everything; 1 lighter effects (bgLite: fewer glow layers, particles and
// light-show pieces); 2 those and a lower resolution (1.5x instead of 2x). 'auto' starts where this phone
// ended up last time and steps down when frames run long in play (see frame); settings can fix it.
let gfxLevel = 0;
function gfxWanted() { const g = SAVE.settings.gfx; return g === 'high' ? 0 : g === 'low' ? 2 : SAVE.settings.gfxAuto || 0; }
function applyGfx() { gfxLevel = gfxWanted(); bgLite = gfxLevel >= 1; resize(); }
function resize() {
  // safe area in CSS px: what the browser reports, or what the Android app passes in (__BM_SAFE)
  const cs = getComputedStyle($('safeProbe'));
  let sT = parseFloat(cs.paddingTop) || 0, sB = parseFloat(cs.paddingBottom) || 0;
  const app = window.__BM_SAFE;
  if (app) { sT = Math.max(sT, +app.top || 0); sB = Math.max(sB, +app.bottom || 0); }
  const aw = wrap.clientWidth, ah = wrap.clientHeight;
  scale = Math.min(aw / W, Math.max(1, ah - sT - sB) / H);
  VH = Math.min(ah / scale, H * 1.45); // past this a very tall screen keeps thin bars
  const off = (ah - VH * scale) / 2, safeT = Math.max(0, sT - off) / scale, safeB = Math.max(0, sB - off) / scale;
  const free = Math.max(0, VH - H - safeT - safeB);
  HOY = safeT; FOY = safeT; // field top-aligned under the HUD: its empty top lane sits right below it, spare height goes below
  dpr = Math.min(window.devicePixelRatio || 1, gfxLevel >= 2 ? 1.5 : 2); // past 2x the extra pixels cost more than they show (was 2.5)
  stage.style.width = W * scale + 'px'; stage.style.height = VH * scale + 'px';
  stage.style.setProperty('--s', scale);
  stage.style.setProperty('--safeT', safeT * scale + 'px'); stage.style.setProperty('--safeB', safeB * scale + 'px');
  stage.style.setProperty('--fieldB', (VH - FOY - H) * scale + 'px'); // stage bottom to field bottom
  cv.width = Math.round(W * scale * dpr); cv.height = Math.round(VH * scale * dpr);
}
addEventListener('resize', resize);
window.__bmResize = resize; // the Android app calls this when the cutout insets arrive
gfxLevel = gfxWanted(); bgLite = gfxLevel >= 1; resize();

// Aim by pointing where the shot should go; drag below the launcher line to cancel. v3.24: or put a thumb
// on the launch pad round the ball (PAD.hit) and drag: the shot goes from the ball toward the finger as
// before (below the line too, it then aims as low as allowed), and letting go on the ball cancels.
function toLocal(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale - FOY }; }
function setAim(e) {
  const p = toLocal(e);
  let dx = p.x - S.launchX, dy = p.y - LY;
  const len = Math.hypot(dx, dy) || 1;
  if (S.padAim ? len < PAD.dead : p.y > LY - 8) { S.aimOk = false; return; }
  dx /= len; dy /= len;
  const minDy = -0.14;
  if (dy > minDy) { dy = minDy; dx = Math.sign(dx || 1) * Math.sqrt(1 - dy * dy); }
  S.aim = { x: dx, y: dy }; S.aimOk = true;
}
cv.addEventListener('pointerdown', e => {
  ensureAudio();
  if (S.phase !== 'aim') return;
  const p = toLocal(e);
  S.aiming = true; S.padAim = Math.hypot(p.x - S.launchX, p.y - LY) <= PAD.hit;
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  setAim(e);
});
cv.addEventListener('pointermove', e => { if (S.aiming) setAim(e); });
cv.addEventListener('pointerup', () => { if (S.aiming) { S.aiming = false; if (S.aimOk && S.phase === 'aim') fire(); } });
cv.addEventListener('pointercancel', () => { S.aiming = false; });

pauseBtn.onclick = pauseGame;
$('reroll').onclick = rerollCards;
$('starBtn').onclick = openStars;
$('starsClose').onclick = () => { $('starsOv').hidden = true; };
$('resume').onclick = resumeGame;
$('restart').onclick = restartRun;
$('pauseHome').onclick = quitToHome;
$('overHome').onclick = goHome;
$('titleSettings').onclick = openSettings;
$('settingsClose').onclick = () => { $('settings').hidden = true; };
$('resetSave').onclick = askReset;
$('confirmYes').onclick = () => closeConfirm(true);
$('confirmNo').onclick = () => closeConfirm(false);
for (const el of document.querySelectorAll('.optSound')) el.onclick = () => toggleOption('sound');
for (const el of document.querySelectorAll('.optVibe')) el.onclick = () => toggleOption('vibe');
for (const el of document.querySelectorAll('.optMusic')) el.onclick = () => toggleOption('musicOn'); // v3.33
for (const el of document.querySelectorAll('.optMelody')) el.onclick = () => toggleOption('melody');
for (const el of document.querySelectorAll('.optLang')) el.onclick = () => setLang(LANG === 'ko' ? 'en' : 'ko');
for (const el of document.querySelectorAll('.optGfx')) el.onclick = () => { // auto -> high -> low -> auto (auto measures again from the top)
  const g = SAVE.settings.gfx, next = g === 'auto' ? 'high' : g === 'high' ? 'low' : 'auto';
  SAVE.settings.gfx = next; if (next === 'auto') SAVE.settings.gfxAuto = 0;
  writeSave(); applyGfx(); renderOptions(); sfx.pick();
};
for (const el of document.querySelectorAll('.vol')) bindVolume(el);
// Android back button (from the Expo app): close the top-most thing, pause a run, leave from home.
window.__bmPause = () => { pauseGame(); audioSleep(); }; // the app went to the background (v3.32: and the sound stops)
window.__bmBack = () => {
  if (!$('confirm').hidden) return closeConfirm(false);
  if (!$('starsOv').hidden) { $('starsOv').hidden = true; return; }
  if (!$('stageList').hidden) return closeStageList();
  for (const id of ['settings', 'shop', 'map', 'rank']) if (!$(id).hidden) {
    if (id === 'settings') $('settings').hidden = true; else if (id === 'shop') closeShop(); else if (id === 'map') closeMap(); else closeRank();
    return;
  }
  if (S.phase === 'paused') return resumeGame();
  if (canPause()) return pauseGame();
  if (!overEl.hidden && $('claimRow').hidden) return goHome();
  if (!titleEl.hidden && window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'exit' }));
};
// leaving the app (home button, call, tab switch) pauses a run and stops the sound; Escape pauses and resumes
document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); audioSleep(); } else audioWake(); });
// v3.32: the first tap anywhere (a menu button too) starts the sound, and a tap brings it back where the browser
// would not resume it without one
addEventListener('pointerdown', () => ensureAudio(), true);
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('confirm').hidden) closeConfirm(false);
  else if (S.phase === 'paused') resumeGame();
  else pauseGame();
});
recallEl.onclick = recall;
$('start').onclick = () => startLevel(nextLevelIndex());
$('again').onclick = againOrNext;
$('endless').onclick = startEndless;
$('titleMap').onclick = () => openMap(titleEl);
$('overMap').onclick = () => openMap(overEl);
$('mapClose').onclick = closeMap;
$('mapPlay').onclick = () => startLevel(mapSel);
$('mapInner').onclick = mapTap;
$('mapListBtn').onclick = openStageList;
$('slClose').onclick = () => { closeStageList(); sfx.pick(); };
$('titleRank').onclick = () => openRank(titleEl);
$('overRank').onclick = () => openRank(overEl);
$('rankClose').onclick = closeRank;
$('titleShop').onclick = () => openShop(titleEl);
$('overShop').onclick = () => openShop(overEl);
$('shopClose').onclick = closeShop;
$('metaList').addEventListener('pointerdown', holdStart); // hold a buy button to keep buying (v3.36)
for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, holdStop);
$('metaList').addEventListener('scroll', holdStop, { passive: true });
$('shieldTake').onclick = takeShield;
$('shieldSkip').onclick = hideShieldOffer;
$('claim').onclick = () => claim();

// ---------- boot ----------
loadSave();
applyGfx(); // the saved graphics setting
applyLangDom();
// v3.36: what the Android app found when it checked the save and itself (SaveGuard in brickmaster-android)
{ const g = window.__BM_GUARD;
  if (g && g.save === 'tampered') writeSave(); // seal what was loaded, so the app's copy is whole again
  if (g && g.app === 'modified') showTitleNote(L('공식 Brickmaster가 아니에요. 공식 버전을 설치해 주세요.', 'This is not the official Brickmaster. Please install the official version.'));
  else if (g && (g.save === 'restored' || (g.save === 'tampered' && saveFrom === 'local'))) showTitleNote(L('앱 밖에서 바뀐 저장 데이터를 찾아 마지막 정상 기록으로 되돌렸어요.', 'Save data changed outside the app was found, so the last good save was restored.'));
  else if (g && g.save === 'tampered') showTitleNote(L('저장 데이터가 앱 밖에서 바뀌었어요.', 'The save data was changed outside the app.')); }
STG = levelInfo(nextLevelIndex());
applyTheme(STG.land);
newRun(); S.phase = 'title'; S.bricks = []; rebuildGrid();
buildFloaters();
refreshTitle();
rankInit();
// #land-7 previews landscape 7 on the title screen (for browsing the places)
function previewFromHash() { const m = location.hash.match(/^#land-(\d+)$/); if (m && S.phase === 'title') applyTheme(+m[1]); }
addEventListener('hashchange', previewFromHash);
previewFromHash();
let last = performance.now(), slowScore = 0, playT = 0;
// Frame pacing (v3.20): on 120-165 Hz screens the browser calls frame() up to 165 times a second. The game
// runs about 60 frames a second there (every other refresh at 120 Hz): half the work, and frames that come
// evenly (a frame that misses its refresh is what shows as a stutter). 60 and 90 Hz run on every refresh.
let lastCb = 0, refresh = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  const gap = (now - lastCb) / 1000; lastCb = now;
  if (gap > 0.003 && gap < 0.03) refresh = gap < refresh ? gap : refresh + (gap - refresh) * 0.02; // the shortest recent gap
  const every = Math.max(1, Math.floor(1 / 60 / refresh + 0.25)); // refreshes per game frame: 2 at 120 and 144 Hz
  if (every > 1 && (now - last) / 1000 < (every - 0.5) * refresh) return;
  // dt is capped at 50 ms (was 33): down to 20 fps the game keeps its real speed instead of slowing down
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  const w0 = perfOn ? performance.now() : 0;
  // auto graphics: time over 22 ms a frame piles up during play and leaks away over about 4 s; once half a
  // second has piled up the quality steps down a level, and the phone keeps that level next time
  if (SAVE.settings.gfx === 'auto' && gfxLevel < 2 && !document.hidden && raw < 0.25 && (S.phase === 'fire' || S.phase === 'aim')) {
    playT += raw; // the first 2 s of play are not counted (loading, first draws)
    if (playT > 2) { slowScore = slowScore * Math.exp(-raw / 4) + Math.max(0, raw - 0.022); if (slowScore > 0.5) { SAVE.settings.gfxAuto = gfxLevel + 1; writeSave(); applyGfx(); slowScore = 0; playT = 0; } }
  } else playT = 0;
  update(dt); draw(now); musicUpdate(dt);
  if (perfOn) { perfNote(raw * 1000, performance.now() - w0); drawPerf(); }
  const showPause = canPause(); // the pause button only shows while a run can be paused
  if (pauseBtn.hidden === showPause) pauseBtn.hidden = !showPause;
}
// Performance readout (v3.20, hidden): tap the version line in settings five times to turn it on or off.
// Over the last 2 s: frames a second, frame time (average, 95th percentile, worst), how long our own code
// took a frame (update and drawing calls; the GPU's part is not in it), the screen's refresh rate and the
// graphics level. For checking lag on a real phone.
let perfOn = !!SAVE.settings.perf, verTaps = [];
const perfT = new Float32Array(120), perfW = new Float32Array(120); let perfI = 0, perfN = 0;
function perfNote(ms, work) { perfT[perfI] = ms; perfW[perfI] = work; perfI = (perfI + 1) % 120; perfN = Math.min(120, perfN + 1); }
function drawPerf() {
  let sum = 0, wsum = 0, worst = 0; const a = Array.from(perfT.subarray(0, perfN)).sort((x, y) => x - y);
  for (let i = 0; i < perfN; i++) { sum += perfT[i]; wsum += perfW[i]; worst = Math.max(worst, perfT[i]); }
  const avg = sum / perfN, p95 = a[Math.min(perfN - 1, Math.floor(perfN * 0.95))];
  const line = `${Math.round(1000 / avg)}fps  ${avg.toFixed(1)}ms  p95 ${p95.toFixed(1)}  max ${worst.toFixed(0)}  work ${(wsum / perfN).toFixed(1)}  ${Math.round(1 / refresh)}Hz  G${gfxLevel}`;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.font = '600 9px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const w = ctx.measureText(line).width; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(4, VH - 18, w + 8, 14);
  ctx.fillStyle = worst > 34 ? '#ff6b6b' : p95 > 20 ? '#ffd166' : '#7dff9a'; ctx.fillText(line, 8, VH - 16);
}
$('verLine').addEventListener('click', () => {
  const t = performance.now(); verTaps = verTaps.filter(x => t - x < 2000); verTaps.push(t);
  if (verTaps.length < 5) return;
  verTaps = []; perfOn = SAVE.settings.perf = !perfOn; perfN = 0; writeSave(); sfx.pick();
});
requestAnimationFrame(frame);

// The app reads the phase ("title" = home screen) to time its updates. Release builds keep only this.
window.__bmPhase = () => S ? S.phase : '';

// Debug and balance-simulation hook (used by the headless balance bot). build.js strips everything
// between the two test markers from release builds (index.html, the app) and leaves window.__bm with
// only the phase there, which apps before 3.36 read.
/*@test*/
window.__bm = {
  get state() { return S; },
  get stg() { return STG; }, // the level being played (benches read its rules)
  geo: { W, H, TOP, GY, RH, ROWS, FB, LY }, // field geometry, for tests
  rebuild: () => rebuildGrid(), // after a test edits S.bricks by hand
  smash: n => { let k = 0; for (const br of S.bricks.slice()) { if (k >= n) break; if (!br.dead && !isItem(br) && br.type !== 'boss' && br.type !== 'wall') { kill(br); k++; } } return k; }, // break n bricks now (effect tests)
  get save() { return SAVE; },
  get choices() { return curChoices; }, // the cards on offer (balance benches)
  BAL,
  tick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); },
  shoot(angle) { if (S.phase !== 'aim') return; S.aim = { x: Math.cos(angle), y: Math.sin(angle) }; fire(); },
  pick(i) { if (S.phase === 'levelup' && curChoices[i]) choose(curChoices[i]); },
  give(k) { S.lv[k]++; UPG[k].apply(); }, // balance benches: add a card without a level-up
  topMul: () => topMul(), // 헤드샷's multiplier on hits from above (the aiming bots weigh tops with it)
  aimPath: () => aimPath(), // the aim guide's dots for the current aim (trick-level checks)
  themeTurn: () => themeTurn(), // v3.28 tests: run the end-of-turn theme step
  bossTurn: () => bossTurn(), bossFace: (br, f) => bossFace(br, f), BOSS_SKILLS, // v3.30 boss skills (tests; the aiming bots weigh a boss's faces)
  hit: (br, d) => dealDamage(br, d, false), // tests: damage a brick as a skill would
  UPG,
  SKINS, perfectCount, skinFx: () => skinFxOn(), skinParts: () => skinParts.length, skinPreviewOn: () => skinPrevOn, // v3.31 perfect skins (tests)
  AURAS, aura: () => (auraOn() || AURAS[0]).id, auraCol, lookOpen, // v3.35 auras
  fmtGold, // v3.36 (tests)
  results: cleared => showResults(cleared), // tests: end the run now (stars, clear notes)
  BGM, music: () => ({ id: musicId, boss: musicBoss, duck: musicDuck, gain: musicGain(), bus: musicBus ? musicBus.gain.value : null, ac: AC && AC.state, ...BGM.stats() }), // v3.32 music (tests)
  keyNear, keyLadder, chordNear, keyShift, musicTrack, sleep: audioSleep, wake: audioWake, setVolume, toggleOption, musicNode: () => musicBus, sfxNode: () => master, applyGfx,
  start(g) { startLevel(g); }, // the real level start (banners included), for screenshots
  newRun(meta, stage) { if (meta) Object.assign(SAVE.meta, meta); STG = stage === undefined ? STG : stage < 0 ? endlessInfo() : levelInfo(stage); newRun(); if (S.pendingLevels > 0) showLevel(); },
  theme(id) { applyTheme(id); },
  levelInfo, landOf, LANDS, META, metaCost, metaMax, clearBonus, enhCost, ENH_MAX, ENH_NEED, enhBonus, ENH_OLD, progressDmgMult, // shop checks
  // render landscape s (with its animated parts) to an image, for galleries
  landShot(s, w = 210, now = 4000) {
    const c = document.createElement('canvas'); c.width = w * 2; c.height = Math.round(w * H / W) * 2;
    const g = c.getContext('2d'); g.scale(c.width / W, c.height / H);
    const L = landOf(s); g.fillStyle = '#04050a'; g.fillRect(0, 0, W, H); neonStatic(g, L.R, L.pal); neonAnim(g, L.R, L.pal, now, 1);
    return c.toDataURL('image/jpeg', 0.85);
  },
  cardPic(s, fy) { const c = landCard(s, fy); return typeof c === 'string' ? c : c.toDataURL('image/jpeg', 0.85); }, // map postcard image, for galleries
  word(i) { pushWord({ s: TH.words[i], life: 0.85, max: 1.1, y: H * 0.3, size: 16 + i * 2 }); },
  draw(now = performance.now()) { draw(now); },
  fxCount() { return mbFx.length + bigWords.length; }, fxClear() { mbFx = []; bigWords = []; }, // effect benchmarks
  skillFx() { return { fx: skfx.map(f => f.k), parts: parts.length }; }, skillFxClear() { skfx = []; }, partsClear() { parts = []; }, // the card effects now on the board (tests)
  demoFx(kind) { // show one card effect on the board (screenshots and tests)
    const live = S.bricks.filter(b => !b.dead && !isItem(b) && b.type !== 'wall'), br = live[Math.floor(live.length / 2)] || null, x = br ? br.X + br.Wd / 2 : W / 2, y = br ? br.Y + br.Ht / 2 : H / 2;
    if (kind === 'fire') fireBlastFx(x, y, CW * 2, 'fire'); else if (kind === 'bomb') fireBlastFx(x, y, CW * 1.6, 'bomb');
    else if (kind === 'iron') ironImpactFx(x, y + 14, 0, -1); else if (kind === 'zap' && br) zap(br);
    else if (kind === 'meteor' && br) meteorFx(x - 70, TOP - 30, x, y, 0.3); else if (kind === 'meteorBoom') fireBlastFx(x, y, CW * 0.9, 'meteor');
    else if (kind === 'void') vortexFx(x, y, CW * 3.2 * 0.55, 0.3);
    else if (kind === 'crit') critFx(x, y); else if (kind === 'freeze') freezeFx(x, y); else if (kind === 'ice' && br) iceShatterFx(br);
    else if (kind === 'acid') { acidSplashFx(x, y); acidPlumeFx(x, y - 6, br ? br.Wd : 60); } else if (kind === 'pierce') pierceFx(x, y, 120, -300);
  },
};
/*@/test*/
