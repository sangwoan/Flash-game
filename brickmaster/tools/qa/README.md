# Brickmaster QA tools

Skill checks and difficulty benches that run the real game code in headless Chromium (Playwright). Nothing here is part of the game build.

## Setup

```
brickmaster/tools/qa/build-pages.sh
```

This builds two instrumented test pages from `brickmaster/src`:
- `out/dmg.html` is for the balance bench.
- `out/skill.html` is for the skill checks.

Rebuild them after every source change. `out/` is not committed.

Since v3.36 the shipped game is minified and has no test hooks (`release.js`). Run `npm ci` in `brickmaster/` once (terser). To test the same minified code the players get, build the pages with `BM_MIN=1` (hooks are kept, names are shortened):

```
BM_MIN=1 node brickmaster/tools/qa/custombuild.js brickmaster/tools/qa/out/game.html brickmaster/tools/qa/patch-none.js
```

## Release build and app page (v3.36)

```
node brickmaster/tools/qa/releasetest.js
```

Checks the real `index.html` and the signed `brickmaster-android/game.html`:
- no hooks in the release page;
- a real pointer-driven run to the results screen, with one Collect button;
- the app page's signature is verified against `app-cert.pem`, and a one-byte change breaks it;
- the app page uses only bundled fonts and makes no outside requests;
- the guard messages (modified app, restored save, tampered save);
- save loading drops broken stars, unknown cards and negative gold.

`app-cert.pem` is the app's public certificate (no secret). The JVM side of the same signature check is `brickmaster-android/tools/SignedTest.java`.

## Skill checks (every card does what its text says)

```
node brickmaster/tools/qa/skilltest.js brickmaster/tools/qa/out/skill.html [--bal '<BAL json>'] [--json out.json]
```

The last line reads `N checks, 0 failed, page errors 0`. `--bal` applies BAL overrides before the checks, so you can test a variant before its numbers go into `00-config.js`.

## Trick-shot levels

```
node brickmaster/tools/qa/custombuild.js brickmaster/tools/qa/out/game.html brickmaster/tools/qa/patch-none.js
node brickmaster/tools/qa/tricktest.js brickmaster/tools/qa/out/game.html
```

It checks two things for each of the 11 trick levels:
- Its known solution angle still opens the vault.
- The aim guide is short (no bounce) on every trick level except the first one (3-5).

The last line reads `11 trick levels, 0 failed, page errors 0`.

## Stage themes (v3.28, all-out stages v3.29)

```
node brickmaster/tools/qa/themetest.js brickmaster/tools/qa/out/game.html [plain,bomb,...,slime+drift,stage10,...,stage40]
```

Each theme is forced (`BAL.theme`, `a+b` for two) on G40 and G150 and played at random. `stageN` plays stage N as the plan has
it (levels 1 and 4); the all-out stages 10-40 (v3.29) must mix 6 themes (stage 10) or 9. It fails on a grid overlap, a brick
outside the field, a regrowing brick above its max HP, or a theme brick that had the chance and did nothing (drift moved, regen
healed, phase toggled, nest laid; on a `stageN` run only after ten chances, since borrowed themes are few). The last line reads
`34 runs, 0 failed, page errors 0`.

A balance bench for one theme passes it in the BAL JSON: `evalvar.sh drift '{"theme":"drift"}'`.

## Boss skills and the final boss's single rows (v3.30)

```
node brickmaster/tools/qa/custombuild.js brickmaster/tools/qa/out/game.html brickmaster/tools/qa/patch-none.js
node brickmaster/tools/qa/bosstest.js brickmaster/tools/qa/out/game.html
```

It checks three things:
- The plan: which skills each boss of a level gets (single-theme, two-theme and all-out stages, the stage bosses of 15, 20,
  30 and 40, trick vaults, stages past 40), and `BAL.bossSkill` forcing them off or on.
- Each skill on a live boss: armour's faces, regrowth's heal (hit and not hit), second wind once, phantom fading and taking
  nothing while faded, drift (sideways, in bounds, no overlaps, an item slipping round it), nest (two chicks next to it), steel
  (HP and gold), blast (the bricks round it hurt).
- No BRICK RUSH or DOUBLE ROW once the main or stage boss is out, and a rush as before with the first boss or `finalCalm` 0.
- A boss the shield stops at the red line is pushed back: it is not counted, the same boss comes again after `bossRest`
  turns, and beating it clears the level (main boss on g60, stage boss on g99).

The last line reads `41 checks, 0 failed, page errors 0`.

A bench for one skill forces it on every classic boss in its theme, against the same theme without: `evalvar.sh rg-on
'{"theme":"regen","bossSkill":"regen"}'` and `evalvar.sh rg-off '{"theme":"regen","bossSkill":"off"}'`.
`BAL.bossSkillHp` comes from these pairs (DESIGN.md v3.30), so with the source as it is, `on` should now clear about as
often as `off`. `python3 brickmaster/tools/qa/bossfit.py` prints the factors from the `out/ev-*` logs: `<k>-off` and `<k>-on`
for every skill (`sh` armour, `rg`, `sl`, `ph`, `dr`, `ne`, `st`, `bo`), and `ph-fx`, `rg-fx`, `sl-fx` (the skill on with
the factors written in the script, the first fit). The boss HP slope came from two more pairs: `rg-hp13` against `rg-off`
(`'{"theme":"regen","bossSkill":"off","bossHpK":2.275}'`, classic boss HP x1.3) and steel on against off (its x1.5).

The stage bosses with two or three skills (15-5, 20-5, 30-5, 40-5) and stage 10's steel bosses: the plan against no skills
with the v3.29 steel theme HP, from `ref/snaps-x5.json` with brick HP raised so the points do not sit near 100%:

```
SNAPS=ref/snaps-x5.json BALJ='{"classicHp":3.52}' NW=4 N=144 node dmgbench.js out/dmg.html 49,74,99,149,199 out/x5-plan.json
SNAPS=ref/snaps-x5.json BALJ='{"classicHp":3.52,"bossSkill":"off","themeHp":{...,"steel":[1.08,0.99],...}}' NW=4 N=144 node dmgbench.js out/dmg.html 49,74,99,149,199 out/x5-off.json
```

(`themeHp` replaces the whole table: give every theme, as in `00-config.js`, with steel at its v3.29 value.)

## Skins and auras (v3.31, v3.35)

```
node brickmaster/tools/qa/custombuild.js brickmaster/tools/qa/out/game.html brickmaster/tools/qa/patch-none.js
node brickmaster/tools/qa/skintest.js brickmaster/tools/qa/out/game.html
```

It checks:
- The unlock rule: 49/50 levels at 3 stars stays locked, 50/50 opens, the blocks are separate, stars past stage 40 count for none.
- A locked choice draws the plain ball; a saved choice survives a reload.
- The workshop's Skins tab (v3.35; settings has no skins now): 5 tabs fit at 360 px, the tab dot and NEW marks (a pre-v3.35
  save counts its open skins as seen, not the auras), progress, choosing a skin and an aura, previews that draw and stop
  off the tab or when the workshop closes, scrolling on a 360x640 phone.
- Auras: the unlock edges, solid and flowing colours (flame hot by the ball and red down the trail), damaged values, a
  reload, Crimson relighting the balls (red most) and Default drawing pixel-identical to before.
- The clear-screen notes: progress, none for a replayed 3-star level, the unlock, none past stage 40, a new aura; they point
  to the workshop.
- Each perfect skin draws 90+ balls under a flowing aura without errors, with no new sparkles while paused.

## Zone music (v3.32)

```
node brickmaster/tools/qa/custombuild.js brickmaster/tools/qa/out/game.html brickmaster/tools/qa/patch-none.js
node brickmaster/tools/qa/musictest.js brickmaster/tools/qa/out/game.html
```

It plays the real game in headless Chromium with sound allowed and checks the music from the outside (`__bm.music()`):
- Silent before the first tap, 60% by default, and the first tap starts the track of the next level's zone.
- Levels of one zone (next level, restart) carry the song on with no restart; a new zone starts its own track once.
- Ducking: home 0.7, pause menu 0.4, back to 1 in play. Boss mode on with a live boss, off once it is dead.
- The app's pause hook and a hidden tab suspend all sound; a tap or the tab coming back resumes it.
- Sound off and music at 0% stop the synthesis; turning them back starts it again.
- A 250 ms main-thread stall leaves no gap and skips nothing; a 900 ms one skips the late steps once, quietly, and refills.
- Endless follows the level reached. Low graphics switch the music to lite voices, high graphics back.
- Effects in key: `keyNear` lands on the zone's pentatonic notes, `keyLadder` climbs it, fanfares move into the key, hits
  take a note of the chord sounding.
- Settings: an effects and a music slider, labelled in both languages, lined up; dragging the music one saves only it.
- An old save without the setting gets 60%; with sound off nothing plays. No page errors.
- v3.33, music and melody switches: both on in a save without them. Melody off switches to the version without the melody
  (the jam) within a bar, with no restart, at its own level (`jamTrim`, `jamMix`; `stats().mix`), and nothing of the lead
  is heard. The pause menu shows 음악 ON / 멜로디 OFF. The next level carries the jam on; a new zone starts with its intro in
  the jam form, then phrases. Boss mode works in the jam. Melody on comes back to the song at A, at the song's level.
  Music off stops the synthesis (effects stay, saved), dims the melody button and the music bar; on again plays. Music on
  with its bar at 0 brings the bar to 60%; moving the bar turns the music on; music on with the sound off turns the sound
  on. English labels. A save with both off stays silent, and music on then starts the intro in the jam form.
- The jam's phrases for every track (`BGM.jamPlan`, `BGM.jamEvents`, 300 phrases from 3 seeds): no lead or harmony, arp and
  bass in every bar, float without kick or snare, pulse with the kick only, all five scenes, never the same phrase twice in
  a row, a scene at most twice running, and another path for each start.

`V=1` prints the passes too. The last line reads `musictest: 69/69 passed`.

The listening audit (clicks, brightness, build-up between laps, loudness between tracks) and the CPU cost per part are
offline renders of the engine alone: `brickmaster/tools/music/README.md`.

Long listening in play (about 8 minutes):

```
node brickmaster/tools/qa/musicsoak.js brickmaster/tools/qa/out/game.html [minutes=6] [jam|flip]
```

A bot plays with the music on and moves to another zone every 75 s. Every 15 s it samples Chrome's live audio node count
(`AudioHandlers`), the JS heap, skipped steps and how far ahead the queue is. It fails if nodes or heap keep growing, if a
step is skipped, if the queue gets under 0.1 s, if the bot hardly played, or if no boss came out. Node and heap growth
compare medians (a sample can land on a burst of effects). `jam` plays with the melody off all along, `flip` turns it on
and off every 45 s; both fail if the wrong version plays. Run one soak at a time: two side by side slow the bot below the
volley threshold. The last line reads `musicsoak: passed`.

Two measurements in play (not pass/fail):
- `node brickmaster/tools/qa/mixbal.js brickmaster/tools/qa/out/game.html [22,61,103]`: the music bus against the effects bus
  while the balls fly. At the default 60% the music should stay under the effects' 90th percentile (3-8 dB in v3.32).
- `node brickmaster/tools/qa/musiccost.js brickmaster/tools/qa/out/game.html`: main-thread and whole-process CPU with the
  music on and off (v3.32: +25-30 ms/s on the main thread).

## Workshop (v3.30)

```
node brickmaster/tools/qa/custombuild.js brickmaster/tools/qa/out/game.html brickmaster/tools/qa/patch-none.js
node brickmaster/tools/qa/shoptest.js brickmaster/tools/qa/out/game.html
```

It checks:
- Every line's old levels cost and do what they did in v3.29 (Base Power up to level 36).
- The levels after the old top: each dearer than the one before, each adding less than an old level; the new tops.
- Card boosts: the first 5 levels as before, 5 more each dearer, +10% a level then +5% (+75% at 10).
- Base Power's price rising x1.25 a level from level 36, below the old price.
- A run reading the new levels (amp, XP, balls, rerolls).
- The shop selling the first new level to a save at the old tops, and showing MAX at the new top (lines and card boosts).

The last line reads `44 checks, 0 failed, page errors 0`.

The difficulty bench for the new economy runs the same progress points twice: `ref/ws-old.json` (old ladders, power one
below its cap, as the progression bots had it) and `ref/ws-new.json` (the same points as a player buying cheapest-first
would have them with the new ladders, from a model of the gold flow). The reference is the old economy with `finalCalm` 0,
that is v3.29's difficulty; `BAL.lateHpPts` is set so that the new economy, one row a turn under the final boss included,
clears about as often:

```
SNAPS=ref/ws-old.json BALJ='{"finalCalm":0}' NW=4 N=144 node dmgbench.js out/dmg.html 70,100,140,180 out/ws-ref.json
SNAPS=ref/ws-new.json NW=4 N=144 node dmgbench.js out/dmg.html 70,100,140,180 out/ws-new.json
```

To refit, run the new economy at two `lateHpPts` values a point (`BALJ='{"lateHpPts":[[70,1],[100,1.3],...]}'`) and
interpolate the logit of clearing in log HP.

## Old build against the source, stage by stage (v3.28)

The theme benches cover five levels. To see every stage, compare the first level of stages 1-40 between the v3.27
build and the source, from the same snapshot (`mksnaps.py` interpolates between the saved points; stage 1 is a new save):

```
git worktree add --detach /tmp/wt327 9caed7f
(cd /tmp/wt327/brickmaster/tools/qa && mkdir -p out && node custombuild.js out/dmg-old.html patch-dmg.js)
HP=3.52 brickmaster/tools/qa/stagecmp.sh /tmp/wt327/brickmaster/tools/qa/out/dmg-old.html 3 12
python3 brickmaster/tools/qa/stagefit.py
```

`HP` raises brick HP in both builds alike, so a stage the snapshot finds easy still gives a usable gap.
`stagefit.py` turns each stage's gap into a factor for `STAGE_HP` (35-stages.js) and prints the new array. Bench the source
as it is, so the factors apply to the values it has now; stages you did not measure keep theirs.

## Stage curve (v3.34)

The first level of every stage against a target curve, from progress points along today's workshop economy:

```
cd brickmaster/tools/qa
python3 mksnaps.py ws        # out/snaps-stages-ws.json: the saved points up to G40, ref/ws-new.json from G70
SNAPS=out/snaps-stages-ws.json NW=4 N=36 node dmgbench.js out/dmg.html $(seq -s, 0 5 195) out/st-base.json
python3 stagetarget.py out/st-base.json
```

- 144 first tries a stage with the aiming bot and random cards.
- `stagetarget.py` prints each stage's clear rate, its target and a factor for `STAGE_HP` (35-stages.js), then the new
  array. The target is 97, 94 and 91% for stages 1-3; from stage 4 the log-odds fall evenly from 88% to 76% at stage 40,
  and the all-out stages (10, 20, 30, 40) sit 0.6 logit lower. The gap is shrunk for noise (`TAU`), divided by the HP
  slope (3.2 early, 2.5 late, as `stagefit.py`), and stages within `DEAD` logit of the target keep their value.
- After a change, bench the stages you changed (their `G` only). The slope near the game's own HP is often steeper than
  the prior (3-4 in v3.34), so the first pass can overshoot. `stagesecant.py` sets those stages again from both runs:

  ```
  python3 stagesecant.py out/st-base.json <STAGE_HP it ran with> out/st-p1.json
  ```

  It fits a line logit(clear) = a − k·ln(HP) through the two runs (the secant pooled with the prior slope) and prints the
  new array. `stagefit3.py run.json:HP,... run.json:HP,...` fits the same line through three or more runs of a stage and
  prints the gap it gives at today's HP.
- `stagetarget.py` on several files of the same source pools them.

## Solo skill bench (v3.34)

Each skill card on its own, under the same settings, early, mid and late:

```
node custombuild.js out/solo.html patch-solo.js
NW=4 N=24 T=15 L=3 node solobench.js out/solo.html out/solo-L3.json
NW=4 N=24 T=15 L=1 node solobench.js out/solo.html out/solo-L1.json
```

- Points: early is 4-1, 5-1 and 6-1 from the G20 save (`ref/snaps.json`); mid is 20-1 to 22-1 and late 36-1 to 38-1
  from the workshop economy's G100 and G180 points (`ref/ws-new.json`). 96 runs a card and point.
- Every run has no specialisation and no starting picks. The bot gets no level-ups either; a chest still counts its
  level but gives no pick (`patch-solo.js`, `CHEST=1` gives it back). Mastery and enhancement are set to the point's
  average over the cards, for every card. Every run holds a base build of power 2 and multi 2: without it the late
  field floods and cards that clear the bottom rows look better than they are. Then the card at level `L`.
- The first `T` turns with the aiming bot. Bricks that reach the bottom go away instead of ending the run
  (`BREACH=1` puts the game over back), so a card is not judged by how long it lasts.
- Every card gets the same seeds, and `patch-solo.js` makes the game's own random numbers follow them: a run differs
  from the run without the card only through what the card changes.
- Output: effective damage per turn (capped at the HP the bricks had left, in units of the run's attack), and the
  change against no card on the same runs: the geometric mean of the per-run ratios and its standard error (about ±2-3%).

## Difficulty and balance bench

```
brickmaster/tools/qa/evalvar.sh <label> '<BAL json>'      # '{}' = the source as it is
python3 brickmaster/tools/qa/clr.py base <label> ...      # clear rates per point
python3 brickmaster/tools/qa/lift.py 20,30,40 base=brickmaster/tools/qa/ref/base-E.json X=brickmaster/tools/qa/out/ev-<label>-E.json
python3 brickmaster/tools/qa/lift.py 130,170 base=brickmaster/tools/qa/ref/base-L.json X=brickmaster/tools/qa/out/ev-<label>-L.json
```

How a run works:
- Each run is a first try of a classic level from a saved progress point (`ref/snaps.json`).
- The aiming bot shoots, and level-up cards are picked at random.
- Early points are G20, G30 and G40, with 288 runs each. Late points are G130 and G170, with 576 runs each.
- On 4 cores this takes about 7 minutes.
- Runs are not paired across variants. The bench seeds `Math.random`, but the game's `rnd` (`00-config.js`) keeps the
  page's own, so the same variant twice gives different counts (G100 at the same HP: 474 and 465 of 576). Treat two
  variants as independent samples.

For the very start of the game, run G10 on its own:

```
BALJ='<json>' NW=4 N=72 node brickmaster/tools/qa/dmgbench.js brickmaster/tools/qa/out/dmg.html 10 brickmaster/tools/qa/out/g10-<label>.json
```

What the outputs mean:
- `lift.py` gives each card's outcome lift: logit(clear | held at the end) − logit(clear | not held). It is stratified by point and shown relative to the mean skill card, with its standard error (≈0.2).
- `cmp.py` gives damage shares while a card is owned. Merge E and L first: `python3 merge.py out/m-X.json out/ev-X-E.json out/ev-X-L.json`.

Runs are not bit-reproducible, because effects draw random numbers. Compare statistically. `SEED=<n>` gives another set of runs
(add it to the env of `dmgbench.js`), so two runs of the same variant can be merged with `merge.py`.

## Targets (v3.28)

Base (v3.28, in `ref/`, 576 runs a point): G20 89.6, G30 77.8, G40 87.2, G130 81.2, G170 71.7 %; early 84.8%, late 76.5% (pooled, as `clr.py base` prints).
v3.27 was 89.2, 77.1, 85.8, 82.3, 72.7 (early 84.0, late 77.5).

| What | Target |
|---|---|
| Early clear (G20–40) | 84–88%, never below 83%. The start must not get harder. |
| Late clear (G130–170) | 75–80% |
| Skill card lifts (relative to the mean) | Roughly −0.45 to +0.7 at both stages. No card strong early and dead late, or the reverse. |
