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

Saves live in the WebView's local storage and are also mirrored to the app's own storage on every
save (`window.__BM_SAVE`, as the Expo shell did), so they survive updates of the game.

## Build

Needs the Android SDK (build-tools 35.0.0, platform android-35) and a JDK; no Gradle.

```
KEYSTORE=/path/to/brickmaster.p12 KS_PASS=... ./build.sh     # -> brickmaster.apk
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
| `AndroidManifest.xml` | app id `com.brickmaster.game`, portrait, internet and vibration |
| `src/com/brickmaster/game/MainActivity.java` | WebView, update download, save bridge, back button, immersive mode, camera cutout insets (`__BM_SAFE`) |
| `res/` | launcher icons (adaptive, round, themed monochrome), splash logo, theme |
| `build.sh` | aapt2 -> javac -> d8 -> zipalign -> apksigner |
| `brickmaster.apk` | the signed build to install |

The icons come from `brickmaster/art/logo.js` (SVG) and `brickmaster/art/render.js` (PNG).
