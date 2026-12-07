# Magi: the store app (BETA M393)

A Capacitor 9 Android shell over the LIVE card game. It is not part of the web build: nothing in `src/` imports it, and
the Next build never reads this folder. Plan: `docs/plans/m368-magii-phone-plan.md` §3. Store checklist:
`docs/plans/m393-play-store-checklist.md`. The listing upload set (what goes into the Play console, nothing else) is
`store/`: `feature-graphic-1024x500.png` (= s7 feature 7, Alex's pick), `icon-512.png`, `screenshots/`, `listing/*.txt`;
`store/fallback/` holds feature 1, fallback only. Verify: `python3 tools/art/magii/m393_store_sheet.py mobile/magi/store`.

- `capacitor.config.json`: app id `games.ather.magi` (proposal), name `Magi` (the launcher label; the Play listing
  title is `Magi: Tavern Card Game`, Alex 12-07, set in the console), `server.url` = `https://ather.games/magi`. The app opens the live page, so server routes, sockets and
  accounts keep working and a web deploy updates the app with no store review.
- One identity: `src/lib/magi-app.ts` holds the id/name/URL; `src/lib/magi-app.test.ts` fails if this config drifts from it.
- The M305 desktop-only card cannot catch the app: the gate covers `/shimmer` only (tested with an Android WebView UA).
- Offline: the live page registers Magi's own service worker (`/magi/sw.js`, scope `/magi`), so after one online launch
  the app opens and deals a solo table with no network. `www/index.html` is only the first-launch-offline fallback.
- `android/` is the generated native project (`npx cap add android`), committed so the build box needs no generator step.
  Target/compile SDK 37, min SDK 26 (`android/variables.gradle`), AGP 9.4, Gradle 9.8 (wrapper).

## Building the APK / AAB (NOT on the Hetzner box)

The Hetzner box (8 GB RAM, ~11 GB disk free) has no Android SDK, JDK or Gradle, and must not get them: a Gradle build
wants 2-4 GB of RAM and ~6 GB of SDK + caches beside the live site. Build on the **EliteDesk** (Win11 + WSL2):

Installed and proven 2026-12-07 (M393 s3), all on the **WSL2 Ubuntu 26.04 side** (no Windows admin/UAC, no GUI): JDK at
`/usr/lib/jvm/java-21-openjdk-amd64`, SDK at `/opt/android-sdk` (owned by `ajin`), build as `ajin` in
`/home/ajin/ather-games`. From this box: `/root/cortex/scripts/elitedesk '<cmd>'` runs `<cmd>` as WSL root.

1. One-time install (as WSL root):
   ```
   apt-get install -y openjdk-21-jdk-headless
   mkdir -p /opt/android-sdk/cmdline-tools && cd /tmp
   curl -sSfLo clt.zip https://dl.google.com/android/repository/commandlinetools-linux-17093898_latest.zip
   unzip -q clt.zip -d /tmp/clt && mv /tmp/clt/cmdline-tools /opt/android-sdk/cmdline-tools/latest
   chown -R ajin:ajin /opt/android-sdk
   su - ajin -c '/opt/android-sdk/cmdline-tools/latest/bin/sdkmanager "platform-tools" "platforms;android-37.0" "build-tools;37.0.0"'
   ```
   (cmdline-tools 24 lists packages as `platforms/android-37.0` but still takes the `;` ids; `--licenses` is no longer needed.)
2. Sync (as `ajin`): `cd /home/ajin/ather-games && git pull --ff-only && cd mobile/magi && npm ci && npx cap sync android &&
   echo sdk.dir=/opt/android-sdk > android/local.properties` (local.properties is gitignored; the sync leaves no tracked diff).
3. Debug APK to sideload on a phone:
   `cd android && JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 ANDROID_HOME=/opt/android-sdk ./gradlew assembleDebug --no-daemon`
   -> `android/app/build/outputs/apk/debug/app-debug.apk` (first run ~1.5 min incl. the Gradle 9.8.2 download; ~4.5 MB).
   Verify: `/opt/android-sdk/build-tools/37.0.0/aapt2 dump badging <apk> | grep -E '^(package|minSdk|targetSdk)'` and
   `unzip -p <apk> assets/capacitor.config.json` (server.url must read `https://ather.games/magi`). s3 result: package
   `games.ather.magi`, versionCode 1 / versionName 1.0, minSdk 26, targetSdk 37, compileSdk 37, label `Magi`, debug-signed
   (CN=Android Debug); a copy is kept at `/home/ajin/m393s3/magi-debug-v1.apk`.
4. Signed release bundle (M393 s8, built 2026-12-07). The UPLOAD key lives ONLY on the EliteDesk, never in git:
   keystore `/home/ajin/magi-keys/magi-upload.jks` (alias `magi-upload`, RSA 4096, valid 10000 days), its passwords in
   `/home/ajin/.gradle/gradle.properties` (chmod 600) as `MAGI_UPLOAD_STORE_FILE / _STORE_PASSWORD / _KEY_ALIAS /
   _KEY_PASSWORD`, which `app/build.gradle` reads (no properties = an unsigned bundle). **Alex must back up the .jks AND
   that properties file** to his password store: losing the upload key means a Play support reset. Then:
   `cd android && JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 ANDROID_HOME=/opt/android-sdk ./gradlew bundleRelease --no-daemon`
   -> `android/app/build/outputs/bundle/release/app-release.aab`. Verify with
   `keytool -printcert -jarfile app-release.aab` (CN must be the upload key, not Android Debug). Enrol in Play App Signing
   on the first upload (Play re-signs with its own app key; ours is only the upload key).
5. Bump `versionCode` (`android/app/build.gradle`) on every upload.

## Known gaps (next slices)

- **Google sign-in inside the app WebView is blocked by Google** (`disallowed_useragent`). Sign-in must go out to the
  system browser (`@capacitor/browser` or Custom Tabs) and come back on a verified App Link: that needs
  `https://ather.games/.well-known/assetlinks.json` with the upload/app-signing SHA-256, which needs the Play account.
  Until then the app plays signed-out (solo tables + the local purse).
- App icon = icon A (card back, cursive M), wired s4 by `tools/art/magii/m393_wire_icon.py` (re-run it if the art
  changes). Splash (s8) = icon A's card-back night + the cursive M, written into every `res/drawable*/splash.png` by
  `tools/art/magii/m393_splash.py`; Android 12+ shows the adaptive icon on `windowSplashScreenBackground` (#0E0C18).
- No push yet (Firebase project + `@capacitor/push-notifications`): s2+.
