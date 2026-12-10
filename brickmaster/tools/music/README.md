# Zone music tools

The game's music is synthesized live with WebAudio (`src/js/12-music.js`, v3.32). The top of that file is the engine
(`BGM`: the eight tracks as data, the instruments, the scheduler); the bottom is the game's part. These tools load the
engine alone, cut from that file by `engine.js` (into `out/bgm.js`, rewritten by every script here), so they always test
what ships. They need Playwright's Chromium (preinstalled in the cloud sessions), Python 3 with numpy for the analysis,
and ffmpeg for the medley. Outputs go to `out/` (not committed).

## Listening page

```
node brickmaster/tools/music/build-preview.js     # out/zone-music.html: preview.html with the engine inlined
node brickmaster/tools/music/shot.js              # screenshots at rest and playing (wide, phone), page errors
```

Eight zone cards, a melody switch (v3.33: off plays the version without the melody, its scenes shown as chips), a boss
switch, a volume slider and a step sequencer of the bar that is playing. The published copy (an Artifact) is this file.

## Listening audit

```
node brickmaster/tools/music/audit.js --bars 60            # every track, full mix, out/audit/<id>.pcm
node brickmaster/tools/music/audit.js --stems --bars 32    # the synth parts only (no drums), <id>-tonal.pcm
node brickmaster/tools/music/audit.js dawn --boss          # boss mode
python3 brickmaster/tools/music/analyze.py clicks          # >12 kHz spikes on the tonal stems (all should be below -57 dB)
python3 brickmaster/tools/music/analyze.py spec            # tilt in dB/octave (aim about -4.5), band shares
python3 brickmaster/tools/music/analyze.py drift           # lap 2 against lap 1 per bar (needs 60 bars)
python3 brickmaster/tools/music/loud.py                    # loudness: K-weighted and phone-speaker, with suggested trims
```

More options of `audit.js`: `--jam` renders the version without the melody (names end in `-jam`), `--toggle 14,30` asks
for melody on/off at those bars (as a tap would), `--solo arp,pad --tag x` renders only some parts (`<id>-x`), `--vol 0.1`
keeps the master compressor out of the way so parts add up linearly, and `--set '{"blue":{"jamTrim":1.3}}'` tries track
values without editing the engine. Renders of different tracks can run side by side (`xargs -P 4`): one track per process
gives each the same jam path.

```
node brickmaster/tools/music/audit.js --jam --bars 96      # the jam, every track
python3 brickmaster/tools/music/jamcheck.py                # jam against song: blended loudness, tilt, how far its bars spread
```

The jam's level (v3.33): without the lead a track loses 5-11 dB on a phone speaker but only 1-2.4 dB in earphones (the
phone plays little but the lead). Lifting the whole track to match made the kick and bass 1.5-6 dB louder in earphones, so
the arp and the pad come forward instead (`jamMix`) with a small lift (`jamTrim`). The values came from linear renders
(`--vol 0.1`) of the song and of the jam's parts (rest, arp, pad), solved for the earphone loudness, then checked through
the compressor: earphones -0.2..+0.6 dB, phone -0.8..-4.3 dB against the song, peaks 0.70-0.83.
What v3.32 shipped with (DESIGN.md, "존 음악"): no clicks above -57 dB, HF above 12 kHz -61 to -91 dB, tilt -3.1 to
-5.3 dB/oct, laps within 0.3 dB on average (the G lap differs from A on purpose), tracks within ±0.4 LU (K) and
-1.5..+1.0 dB (phone), peaks at most 0.75. A track's level is its `trim` in `TRACKS`.

## Cost and harmony

```
node brickmaster/tools/music/cost.js inferno,city          # audio-thread time per part (% of one core, offline)
node brickmaster/tools/music/cost.js inferno,city total    # the whole track, full and lite
node brickmaster/tools/music/cost.js inferno,city total jam  # the version without the melody (52 bars; lighter: no lead)
node brickmaster/tools/music/lint.js                       # lead notes off the chord on a beat, lead/bass semitones
```

Offline timings move by ±1-2% between runs: compare best-of-3 and do not chase differences smaller than that.

## Renders to listen to

```
node brickmaster/tools/music/render.js city --wav --bars 32   # out/city.wav (and stats per section)
node brickmaster/tools/music/medley.js                        # out/brickmaster-zone-music-medley.mp3: each zone's A, then a boss switch
```
