#!/bin/bash
# The old build against the source, stage by stage: first tries of the first level of stages A..B (g = 5*stage - 5),
# both from the same snapshot (mksnaps.py); the source runs with pierce 0.06 like the old build. 288 runs each.
# HP=<classicHp> raises brick HP in both builds alike (default 2.2) so a stage the snapshot finds easy still says something.
# Usage: [HP=3.5] tools/qa/stagecmp.sh <old dmg page> <from stage> <to stage>  ->  out/sc-old-A-B.json, out/sc-new-A-B.json
# Old page (v3.27): git worktree add --detach <dir> 9caed7f; cd <dir>/brickmaster/tools/qa; mkdir -p out;
#                   node custombuild.js out/dmg-old.html patch-dmg.js       Then: python3 tools/qa/stagefit.py
cd "$(dirname "$0")"
OLD=$(realpath "$1"); A=$2; B=$3
python3 mksnaps.py > /dev/null
GS=$(python3 -c "print(','.join(str(5 * s - 5) for s in range($A, $B + 1)))")
HP=${HP:-2.2}
SNAPS=out/snaps-stages.json BALJ="{\"classicHp\":$HP}" NW=4 N=72 node dmgbench.js "$OLD" $GS out/sc-old-$A-$B.json > out/sc-old-$A-$B.log 2>&1
SNAPS=out/snaps-stages.json BALJ="{\"pierceK\":0.06,\"classicHp\":$HP}" NW=4 N=72 node dmgbench.js out/dmg.html $GS out/sc-new-$A-$B.json > out/sc-new-$A-$B.log 2>&1
grep -h "^G" out/sc-old-$A-$B.log out/sc-new-$A-$B.log; echo "done $A-$B"
