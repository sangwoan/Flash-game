# Brickmaster for Android

A small native app: one full-screen WebView that runs the game. There is no game code here; the
game is built from `brickmaster/src` by `brickmaster/build.js`, which writes the app's copy as
`game.html` here (bundled fonts, signed with the app's key; see `brickmaster/release.js`).

Two builds come from this folder (v3.36): **direct**, the APK below that installs from the repository
and updates itself, and **play**, the bundle for Google Play (no network, no self-update). Google Play:
see [play/README.md](play/README.md).

## Install on a phone

1. On the phone, download `brickmaster.apk` from this folder
   (`https://github.com/sangwoan/Flash-game/raw/ccr-7eb1737f-i1lcyc/brickmaster-android/brickmaster.apk`).
2. Open it. Android asks to allow installs from the browser or file app the first time: allow it.
3. Android may warn that the app is from an unknown developer (it is signed with our own key,
   not through Google Play). Choose to install anyway.

## How updates reach the app

Every launch, the app (3.36+) asks for `game.html` in its stored place (`AppUpdate.base`, this folder on
the branch unless `version.json` has moved it, see "Moving the files" below), sending the ETag of the
copy it has. The game is played only if its signature checks out against the certificate built into
the app (`Signed`), so a changed file, from the host or on the way, is never run.

- Unchanged since last time (HTTP 304): the stored copy starts at once.
- If a new one arrives within 3.5 seconds, that build is played at once.
- Otherwise the last downloaded copy starts (or the copy inside the APK, on a first launch with
  no network), and the download, when it finishes, is kept for the next launch.

So pushing a new signed `game.html` to that branch updates every installed app the next time it
opens. Apps before 3.36 still read the unsigned `brickmaster/index.html` (now a minified build without
test hooks that keeps `window.__bm.state.phase` for them), so push both together. GitHub's raw server caches for up to about 5 minutes; the app adds a query string to
skip that cache. The built-in places are `DEFAULT_GAME` and `DEFAULT_BASE` in `AppUpdate.java`;
to change where installed apps look, use a move (below) rather than a new APK.

## How the app itself updates (icon, native code)

The launcher icon and this code live in the APK, which the game update above cannot change. So
`build.sh` also writes `version.json` (versionCode, versionName, size, SHA-256, a one-line note in
Korean and English from `NOTE_KO` / `NOTE_EN`). Each launch the app reads it from its stored place
(`AppUpdate.base`, by default this folder on the same branch);
if it names a newer versionCode, the app downloads `brickmaster.apk` and checks size, SHA-256,
package name and version code (`AppUpdate.java`). Then:

- Android 12+, with installs from this app allowed ("Allow from this source"): the update is
  installed without asking when the user leaves the app from the game's home screen (never in the
  middle of a run). Android allows this for an app updating itself that declares
  `UPDATE_PACKAGES_WITHOUT_USER_ACTION` and targets a recent SDK (34+ on Android 16, 35+ on 17;
  this app targets 36). Next time the app opens, it is the new version.
- The app asks once, on the home screen, to turn that permission on (again after a week if declined).
- Otherwise (older Android, permission off, or Android asked for a confirmation last time) the home
  screen offers the update and Android shows its confirmation.

The save stays because the signature is the same. A late game download (after the 3.5 s start) that
lands within 30 s is swapped in on the home screen. Settings in the game show the game and app versions.

To ship an app update: raise `VERSION_CODE`, build, and commit `brickmaster.apk` together with
`version.json`. Apps from before v3.5 (versionCode 4) do not have this and need one manual install.

Saves live in the WebView's local storage and are also mirrored to the app's own storage on every
save (`window.__BM_SAVE`, as the Expo shell did), so they survive updates of the game.

## Moving the files (for example before making the repository private)

Raw GitHub links only work while the repository is public. Apps from 3.21 on (versionCode 6) can be
moved to another public place without a new APK:

1. Put the same files somewhere public: the game as `index.html`, and `version.json` with
   `brickmaster.apk` together in one folder. For example a small public repository with GitHub
   Pages, or Cloudflare Pages / Netlify connected to the private repository.
2. Add a move to `version.json` here (and keep it in the new copy too):
   ```json
   "move": { "game": "https://NEW-HOST/index.html", "app": "https://NEW-HOST/" }
   ```
   Both must be https, and `app` must end with a slash. Each app checks that the new place answers
   with a `version.json` and with the game, stores it, and uses it from the next launch on. If the
   stored place stops answering, the app also tries the built-in one.
3. Wait until the phones have opened the app once (the game's settings show the versions), then
   make the repository private. An app that missed the window keeps playing its last copy; install
   the APK from the new place over it (the save stays, same signature).

Apps older than 3.21 (versionCode 5 and below) know only the raw links: let them update to 3.21
first (they get it from `version.json` while the repository is still public).

## Build

Needs the Android SDK (platform android-36, build-tools 36.1.0; `tools/get-tools.sh` fetches them and
bundletool, each checked against a fixed hash), a JDK 17+ and node; no Gradle.

```
KEYSTORE=/path/to/brickmaster.p12 KS_PASS=... node ../brickmaster/build.js   # signs game.html
VERSION_CODE=9 VERSION_NAME=3.36 NOTE_KO=... NOTE_EN=... KEYSTORE=... KS_PASS=... ./build.sh
# -> brickmaster.apk and version.json
VERSION_CODE=9 VERSION_NAME=3.36 KEYSTORE=... KS_PASS=... FLAVOR=play ./build.sh
# -> brickmaster-play.aab (Google Play)
```

`build.sh` refuses a `game.html` that is unsigned or older than `brickmaster/index.html`.
`tools/SignedTest.java` checks the app's signature check against the real `game.html` on a desktop JVM.
`tools/fonts.py` makes the bundled font subsets in `fonts/` (Chakra Petch, IBM Plex Sans KR renamed
BM Sans KR, both SIL OFL 1.1, see `fonts/LICENSE.txt`); run it again when the game's text gains new characters.

The keystore is not in the repository. Every later APK must be signed with the same key, or phones
refuse to install it over the old one (the only way out is uninstalling, which deletes the save).
Keep `brickmaster.p12` and its password safe.

## iPhone (and Android without the APK): the web app

`brickmaster/build.js` also writes `brickmaster/play/`: the game plus a web manifest, icons and a
service worker that always asks the network first, so an installed copy updates by itself and
still opens offline. It needs a web host. With GitHub Pages:

1. Repository Settings, Pages, Build and deployment: Deploy from a branch,
   branch `ccr-7eb1737f-i1lcyc`, folder `/ (root)`, Save.
2. After a minute it is at `https://sangwoan.github.io/Flash-game/brickmaster/play/`.
3. iPhone: open it in Safari, Share, Add to Home Screen. Android: Chrome menu, Install app.

## Files

| Path | What |
|---|---|
| `AndroidManifest.xml` | app id `com.brickmaster.game`, portrait on phones, vibration; the `<!--direct-->` blocks (internet, installing its own updates) only in the direct build (target SDK 36, set in `build.sh`) |
| `src/com/brickmaster/game/MainActivity.java` | WebView (locked down: no files, no outside requests, fonts from the APK), save bridge, back (gesture callback on Android 13+), immersive mode, safe-area insets (`__BM_SAFE`), renderer crash recovery, app update prompt (direct) |
| `src/com/brickmaster/game/Guard.java` | tamper checks: the app's own signature, sealed saves (HMAC, key wrapped by the Android Keystore), `__BM_GUARD` |
| `src/com/brickmaster/game/Signed.java` | the game signature check (plain Java) |
| `src-direct/com/brickmaster/game/AppUpdate.java` | direct build only: signed game download (ETag), APK update (read `version.json`, download, verify hash and signer, install through PackageInstaller), moves |
| `src-play/com/brickmaster/game/AppUpdate.java` | Play build: a stub, no network or installing |
| `res/` | launcher icons (adaptive, round, themed monochrome), splash logo, theme; `xml/`: backup rules (the save only), network rules (https, system certificates) |
| `game.html`, `fonts/` | the game as the app plays it (signed) and its fonts; both go into the APK/AAB |
| `build.sh` | aapt2 -> javac -> d8 -> zipalign -> apksigner (APK), or bundletool -> jarsigner (AAB) |
| `brickmaster.apk` | the signed build to install |
| `brickmaster-play.aab` | the bundle for Google Play |
| `version.json` | what installed apps compare against to offer `brickmaster.apk` (written by `build.sh`) |
| `play/` | Google Play: console guide, store text, graphics |
| `tools/` | `get-tools.sh`, `fonts.py`, `store-shots.js`, `SignedTest.java` |

The icons come from `brickmaster/art/logo.js` with `glossy.js` (SVG; the 3.34 icon is `volley`, 3.21 was `blast`) and
`brickmaster/art/render.js` (PNG).
