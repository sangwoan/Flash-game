# Brickmaster for Android

A small native app: one full-screen WebView that runs the game. There is no game code here; the
game is `brickmaster/index.html`, built from `brickmaster/src` by `brickmaster/build.js`.

## Install on a phone

1. On the phone, download `brickmaster.apk` from this folder
   (`https://github.com/sangwoan/Flash-game/raw/ccr-7eb1737f-i1lcyc/brickmaster-android/brickmaster.apk`).
2. Open it. Android asks to allow installs from the browser or file app the first time: allow it.
3. Android may warn that the app is from an unknown developer (it is signed with our own key,
   not through Google Play). Choose to install anyway.

## How updates reach the app

Every launch, the app downloads
`https://raw.githubusercontent.com/sangwoan/Flash-game/ccr-7eb1737f-i1lcyc/brickmaster/index.html`.

- If it arrives within 3.5 seconds, that build is played at once.
- Otherwise the last downloaded copy starts (or the copy inside the APK, on a first launch with
  no network), and the download, when it finishes, is kept for the next launch.

So pushing a new `brickmaster/index.html` to that branch updates every installed app the next
time it opens. GitHub's raw server caches for up to about 5 minutes; the app adds a query string to
skip that cache. Changing the branch means changing `GAME_URL` in `MainActivity.java` and
installing a new APK once.

## How the app itself updates (icon, native code)

The launcher icon and this code live in the APK, which the game update above cannot change. So
`build.sh` also writes `version.json` (versionCode, versionName, size, SHA-256, a one-line note in
Korean and English from `NOTE_KO` / `NOTE_EN`). Each launch the app reads it from the same branch;
if it names a newer versionCode, the app downloads `brickmaster.apk` and checks size, SHA-256,
package name and version code (`AppUpdate.java`). Then:

- Android 12+, with installs from this app allowed ("Allow from this source"): the update is
  installed without asking when the user leaves the app from the game's home screen (never in the
  middle of a run). Android allows this for an app updating itself that declares
  `UPDATE_PACKAGES_WITHOUT_USER_ACTION` and targets a recent SDK (34+ on Android 16, 35+ on 17;
  this app targets 35). Next time the app opens, it is the new version.
- The app asks once, on the home screen, to turn that permission on (again after a week if declined).
- Otherwise (older Android, permission off, or Android asked for a confirmation last time) the home
  screen offers the update and Android shows its confirmation.

The save stays because the signature is the same. A late game download (after the 3.5 s start) that
lands within 30 s is swapped in on the home screen. Settings in the game show the game and app versions.

To ship an app update: raise `VERSION_CODE`, build, and commit `brickmaster.apk` together with
`version.json`. Apps from before v3.5 (versionCode 4) do not have this and need one manual install.

Saves live in the WebView's local storage and are also mirrored to the app's own storage on every
save (`window.__BM_SAVE`, as the Expo shell did), so they survive updates of the game.

## Build

Needs the Android SDK (build-tools 35.0.0, platform android-35) and a JDK; no Gradle.

```
VERSION_CODE=5 VERSION_NAME=3.6 NOTE_KO=... NOTE_EN=... KEYSTORE=/path/to/brickmaster.p12 KS_PASS=... ./build.sh
# -> brickmaster.apk and version.json
```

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
| `AndroidManifest.xml` | app id `com.brickmaster.game`, portrait, internet, vibration, installing its own updates (target SDK 35, set in `build.sh`) |
| `src/com/brickmaster/game/MainActivity.java` | WebView, update download, save bridge, back button, immersive mode, camera cutout insets (`__BM_SAFE`), app update prompt |
| `src/com/brickmaster/game/AppUpdate.java` | app (APK) update: read `version.json`, download and verify, install through PackageInstaller |
| `res/` | launcher icons (adaptive, round, themed monochrome), splash logo, theme |
| `build.sh` | aapt2 -> javac -> d8 -> zipalign -> apksigner |
| `brickmaster.apk` | the signed build to install |
| `version.json` | what installed apps compare against to offer `brickmaster.apk` (written by `build.sh`) |

The icons come from `brickmaster/art/logo.js` with `glossy.js` (SVG) and `brickmaster/art/render.js` (PNG).
