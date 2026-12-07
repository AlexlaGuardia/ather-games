# Magi: the store app (BETA M393)

A Capacitor 9 Android shell over the LIVE card game. It is not part of the web build: nothing in `src/` imports it, and
the Next build never reads this folder. Plan: `docs/plans/m368-magii-phone-plan.md` §3. Store checklist:
`docs/plans/m393-play-store-checklist.md`.

- `capacitor.config.json`: app id `games.ather.magi` (proposal), name `Magi` (placeholder until Alex/Magii settle the
  store name), `server.url` = `https://ather.games/magi`. The app opens the live page, so server routes, sockets and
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

1. Install JDK 21 and Android Studio (or the command-line tools: `platform-tools`, `platforms;android-37`,
   `build-tools;37.x`). Set `ANDROID_HOME`.
2. `git pull`, then `cd mobile/magi && npm ci && npx cap sync android`.
3. Debug APK to sideload on a phone: `cd android && ./gradlew assembleDebug` ->
   `android/app/build/outputs/apk/debug/app-debug.apk`.
4. Store upload (needs the Play account first): create an UPLOAD key (`keytool -genkeypair ... -keystore magi-upload.jks`),
   keep it OFF git (this folder's `.gitignore` drops `*.jks` / `*.keystore`) and in Alex's password store, enrol in Play
   App Signing, then `./gradlew bundleRelease` -> `android/app/build/outputs/bundle/release/app-release.aab`.
5. Bump `versionCode` (`android/app/build.gradle`) on every upload.

## Known gaps (next slices)

- **Google sign-in inside the app WebView is blocked by Google** (`disallowed_useragent`). Sign-in must go out to the
  system browser (`@capacitor/browser` or Custom Tabs) and come back on a verified App Link: that needs
  `https://ather.games/.well-known/assetlinks.json` with the upload/app-signing SHA-256, which needs the Play account.
  Until then the app plays signed-out (solo tables + the local purse).
- App icon + splash are Capacitor defaults; Magi's own 512 icon is owed (checklist).
- No push yet (Firebase project + `@capacitor/push-notifications`): s2+.
