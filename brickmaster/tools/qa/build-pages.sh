#!/bin/bash
# Build the instrumented test pages from brickmaster/src: out/dmg.html (balance bench) and out/skill.html (skill checks).
cd "$(dirname "$0")" && mkdir -p out
node custombuild.js out/dmg.html patch-dmg.js && node custombuild.js out/skill.html patch-skill.js
