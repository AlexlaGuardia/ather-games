# Voranyx: the phone app shell (BETA M544 s6b)

A Capacitor 9 Android shell over the LIVE life game, the same pattern as `mobile/magi` (M393; read its README for the
build box details). Not part of the web build: nothing in `src/` imports this folder. Plan: `docs/plans/m544-voranyx-mobile-plan.md` §5/§6.

- `capacitor.config.json`: app id `games.ather.voranyx`, name `Voranyx`, `server.url` = `https://ather.games/voranyx?lives=1`
  (the life game; the site stays desktop-only for Ather, M305 only gates `/shimmer`). Identity lives in
  `src/lib/voranyx-app.ts`; `src/lib/voranyx-app.test.ts` fails if this folder drifts from it, if a Magi id/key leaks in,
  or if the M305 card would catch an Android WebView UA on `/voranyx`.
- Portrait locked (`android:screenOrientation="portrait"`). The touch HUD turns on by itself (a coarse pointer).
- **Debug builds only.** No upload key, no release signing config, no store listing: the store side is Alex's.
- Icon + splash = a code-drawn PLACEHOLDER (cyan coil ring on the void), `tools/art/voranyx/m544_app_icon.py`.
- No offline worker yet: `www/index.html` shows only when the live page cannot be reached.

## Building the debug APK (EliteDesk, WSL2, as `ajin`; JDK + SDK already there from M393 s3)

```
cd /home/ajin/ather-games && git pull --ff-only && cd mobile/voranyx && npm ci && npx cap sync android &&
echo sdk.dir=/opt/android-sdk > android/local.properties
cd android && JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 ANDROID_HOME=/opt/android-sdk ./gradlew assembleDebug --no-daemon
```
-> `android/app/build/outputs/apk/debug/app-debug.apk`. Verify:
`/opt/android-sdk/build-tools/37.0.0/aapt2 dump badging <apk> | grep -E '^(package|minSdk|targetSdk|application-label)'` and
`unzip -p <apk> assets/capacitor.config.json` (server.url must read `https://ather.games/voranyx?lives=1`).
