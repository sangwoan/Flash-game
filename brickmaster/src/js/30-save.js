// Progress lives in this browser only (localStorage). Every access is guarded:
// private windows and blocked storage must still give a playable game.
const SAVE_KEY = 'brickmaster.save.v1';
const freshSave = () => ({ cards: {}, mastery: {}, spec: 'balance', enh: {}, skin: 'neon', aura: 'stage', gold: 0, bestTurn: 0, bestChapter: 0, bestScore: 0, runs: 0, meta: {}, stars: {}, unlocked: 0, layout: 2, champion: false, champSeasons: {}, tips: {}, settings: { sound: true, vibe: true, vol: VOL_DEFAULT } });
let SAVE = Object.assign(freshSave(), { layout: 0 });
let saveFrom = 'none'; // where the save came from: app (native copy), local (this browser), suspect (v3.36)
function loadSave() {
  try {
    // inside the app the native copy (window.__BM_SAVE) wins; it survives WebView storage resets
    let raw = typeof window.__BM_SAVE === 'string' && window.__BM_SAVE ? window.__BM_SAVE : null;
    if (raw) saveFrom = 'app';
    if (!raw) { try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {} if (raw) saveFrom = 'local'; }
    // v3.36: the Android app found its copy edited outside the app (none of its sealed copies match) and
    // sent none: this page's own copy above comes next; only without one, the suspect copy, because
    // losing an honest player's progress to a false alarm would be worse than keeping an edit
    if (!raw && typeof window.__BM_SAVE_SUSPECT === 'string' && window.__BM_SAVE_SUSPECT) { raw = window.__BM_SAVE_SUSPECT; saveFrom = 'suspect'; }
    const s = JSON.parse(raw || 'null');
    if (s && typeof s === 'object') SAVE = Object.assign(SAVE, s, { meta: Object.assign({}, s.meta) });
    if (!SAVE.bestTurn) SAVE.bestTurn = +localStorage.getItem('brickrogue.best') || 0; // prototype record
  } catch (e) {}
  if (!SAVE.champSeasons || typeof SAVE.champSeasons !== 'object') SAVE.champSeasons = {};
  SAVE.unlocked = clamp(Math.floor(+SAVE.unlocked) || 0, 0, 999);
  // numbers stay numbers even in a damaged save (null, text): fall back to the fresh value (v3.9)
  { const fresh = freshSave(); for (const k of Object.keys(fresh)) if (typeof fresh[k] === 'number' && k !== 'layout') SAVE[k] = SAVE[k] !== null && Number.isFinite(+SAVE[k]) ? +SAVE[k] : fresh[k]; }
  SAVE.gold = Math.max(0, SAVE.gold);
  if (!SAVE.stars || typeof SAVE.stars !== 'object') SAVE.stars = {};
  // v3.36: stars are 1-3 per level, cards are owned or not (an edited save cannot hand out more)
  for (const k of Object.keys(SAVE.stars)) { const v = Math.floor(+SAVE.stars[k]) || 0; if (v > 0 && /^\d+$/.test(k)) SAVE.stars[k] = Math.min(3, v); else delete SAVE.stars[k]; }
  // v0.7 removed the armour upgrade (one life only): refund what was spent on it
  // v0.9: stages became 5-level stages; earlier progress maps onto the new levels by count
  if (SAVE.layout !== 2) { SAVE.layout = 2; SAVE.unlocked = Math.min(SAVE.unlocked, 4); SAVE.stars = {}; }
  if (SAVE.meta.hp > 0) {
    for (let l = 0; l < SAVE.meta.hp; l++) SAVE.gold += Math.round(120 * Math.pow(1.45, l) / 5) * 5;
    SAVE.refunded = true;
  }
  delete SAVE.meta.hp;
  for (const k of Object.keys(META)) SAVE.meta[k] = clamp(+SAVE.meta[k] || 0, 0, META[k].max);
  if (!SAVE.settings || typeof SAVE.settings !== 'object') SAVE.settings = { sound: true, vibe: true };
  if (!SAVE.cards || typeof SAVE.cards !== 'object') SAVE.cards = {};
  for (const k of Object.keys(SAVE.cards)) if (SAVE.cards[k] && UPG[k]) SAVE.cards[k] = true; else delete SAVE.cards[k];
  for (const [k, d] of [['mastery', {}], ['enh', {}], ['tips', {}]]) if (!SAVE[k] || typeof SAVE[k] !== 'object') SAVE[k] = d;
  if (!SPECS[SAVE.spec]) SAVE.spec = 'balance';
  for (const k of Object.keys(SAVE.enh)) SAVE.enh[k] = clamp(Math.floor(+SAVE.enh[k]) || 0, 0, ENH_MAX);
  // v2.5 had a prestige that reset 기본 화력; it was removed in v2.6, so the level it took comes back
  if (+SAVE.prestigeP > SAVE.meta.power) SAVE.meta.power = Math.floor(+SAVE.prestigeP);
  for (const k of ['crystals', 'prestiges', 'prestigeP', 'cMeta']) delete SAVE[k];
  if (!SKINS.some(s => s.id === SAVE.skin)) SAVE.skin = 'neon';
  if (!AURAS.some(a => a.id === SAVE.aura)) SAVE.aura = 'stage'; // v3.35
  // v3.35: skins moved to the workshop; what was open before counts as seen, except the auras (new to everyone)
  SAVE.skinSeen = Array.isArray(SAVE.skinSeen) ? SAVE.skinSeen.filter(x => typeof x === 'string').slice(0, 64) : SKINS.filter(s => s.open()).map(s => 's:' + s.id).concat('a:stage');
  SAVE.settings.vol = Number.isFinite(+SAVE.settings.vol) && SAVE.settings.vol !== null ? clamp(+SAVE.settings.vol, 0, 1) : VOL_DEFAULT;
  SAVE.settings.music = Number.isFinite(+SAVE.settings.music) && SAVE.settings.music !== null ? clamp(+SAVE.settings.music, 0, 1) : MUSIC_DEFAULT; // v3.32
  SAVE.settings.musicOn = SAVE.settings.musicOn !== false; SAVE.settings.melody = SAVE.settings.melody !== false; // v3.33: both on unless turned off
  if (!['auto', 'high', 'low'].includes(SAVE.settings.gfx)) SAVE.settings.gfx = 'auto'; // graphics quality (v3.19)
  SAVE.settings.gfxAuto = clamp(Math.floor(+SAVE.settings.gfxAuto) || 0, 0, 2); // the level 'auto' settled on
  SAVE.settings.perf = SAVE.settings.perf === true; // the hidden performance readout (v3.20)
  muted = SAVE.settings.sound === false;
  LANG = SAVE.settings.lang === 'en' || SAVE.settings.lang === 'ko' ? SAVE.settings.lang : /^ko/i.test(navigator.language || 'ko') ? 'ko' : 'en';
}
// Settings: wipe all progress (gold, upgrades, stars, stages). Sound/vibration and past ranking
// payouts are kept, so last week's prize is not paid twice.
function resetProgress() {
  SAVE = Object.assign(freshSave(), { settings: SAVE.settings, champSeasons: SAVE.champSeasons, skin: SAVE.skin, aura: SAVE.aura, skinSeen: SAVE.skinSeen });
  for (const k of Object.keys(META)) SAVE.meta[k] = 0;
  writeSave();
}
function writeSave() {
  const json = JSON.stringify(SAVE);
  try { localStorage.setItem(SAVE_KEY, json); } catch (e) {}
  // inside the Expo app the save is also kept in native storage
  try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'save', data: json })); } catch (e) {}
}
