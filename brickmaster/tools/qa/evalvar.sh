#!/bin/bash
# Difficulty and balance of one BAL variant (or of the source as it is, with '{}'): first tries of classic levels
# from saved progress points, aiming bot, random card picks. Early points 20,30,40 (288 runs each), late 130,170 (576 each).
# Usage: tools/qa/evalvar.sh <label> '<BAL overrides json>'  ->  out/ev-<label>-E.json, out/ev-<label>-L.json (+ .log)
# Needs out/dmg.html (build-pages.sh). Takes about 2 min (early) + 5 min (late) on 4 cores.
cd "$(dirname "$0")"
BALJ="$2" NW=4 N=72 node dmgbench.js out/dmg.html 20,30,40 out/ev-$1-E.json > out/ev-$1-E.log 2>&1
BALJ="$2" NW=4 N=144 node dmgbench.js out/dmg.html 130,170 out/ev-$1-L.json > out/ev-$1-L.log 2>&1
cat out/ev-$1-E.log out/ev-$1-L.log; echo "done $1"
