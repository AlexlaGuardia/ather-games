# M393: Magi on Google Play, the checklist (s1, 2026-12-07)

Google Play only for now (no Apple). Stack: `mobile/magi` (Capacitor 9 over the live `https://ather.games/magi`,
see its README). Status per line: **HAVE** (done, where) / **MISSING** (dev work, no account needed) /
**NEEDS ALEX** (an account, money, a signature or a call).

## 0. Account (blocks the upload, nothing else)
| Item | Status |
|---|---|
| Google Play developer account, $25 once, identity verification (ID + for a personal account the 12-tester / 14-day closed test before production) | **NEEDS ALEX** |
| Account type: personal vs organization (an org needs a D-U-N-S number; personal accounts must run a closed test with 12+ testers for 14 days before production) | **NEEDS ALEX** (personal is faster; the Discord testers (Envy seat) can be the 12) |
| Developer name + contact email + public address shown on the listing | **NEEDS ALEX** |

## 1. The app binary
| Item | Status |
|---|---|
| Capacitor Android project, app id `games.ather.magi` (proposal), name `Magi` | **HAVE** `mobile/magi` (name = placeholder, see §7) |
| Opens the live `/magi`; the M305 desktop-only card never catches it | **HAVE** (`src/lib/magi-app.test.ts`, WebView UA on /magi = pass) |
| Target API level: Play requires new apps to target the latest-but-one Android API (35 since 2025-08, 36 since 2026-08) | **HAVE** target/compile 37, min 26 (`android/variables.gradle`); re-check the rule at upload |
| AAB (not APK) upload, signed with an upload key, Play App Signing | **MISSING** build on the EliteDesk (README §Building); key **NEEDS ALEX** (he holds it) |
| 64-bit only: pure WebView app, no native libs of ours | **HAVE** |
| Works offline after one launch (Play has no hard rule; it is the "more than a website" answer) | **HAVE** `/magi/sw.js` (proof on the M393 row) |
| Google sign-in inside the WebView is blocked by Google (`disallowed_useragent`) | **MISSING** system-browser sign-in + App Link back; needs `/.well-known/assetlinks.json` with the signing SHA-256 (after the account) |
| App icon (adaptive, 432 px foreground) + splash | **MISSING** Capacitor defaults today; needs Magi art (see §2) |
| Push (turn / table filling) | **MISSING** later slice (Firebase project = **NEEDS ALEX**) |

## 2. Store listing assets
| Item | Spec | Status |
|---|---|---|
| App icon | 512 x 512 PNG, 32-bit, max 1 MB | **MISSING** only the Ather `/icon-512.png` exists; Magi needs its own (Alex art call, or a generated one from the card art) |
| Feature graphic | 1024 x 500 PNG/JPG, no alpha | **MISSING** |
| Phone screenshots | 2-8, 16:9 or 9:16, each side 320-3840 px (1080 x 1920 is safe) | **MISSING** can be shot from prod at 390 x 844 @2x+ (lobby, board, packet open, deck builder); no account needed, next slice |
| 7" / 10" tablet screenshots | optional, only if we declare tablet support | skip |
| Short description | max 80 chars | **NEEDS ALEX** / @lark (player-facing) |
| Full description | max 4000 chars | **NEEDS ALEX** / @lark; the page's own metadata line is the seed: "Play Magi, a tavern card game of sets and stakes. Four elements, seven runes, twenty truths, one winner." |
| Category | Game > Card | **NEEDS ALEX** (one click) |
| Contact email | public on the listing | **NEEDS ALEX** |

## 3. Policy pages
| Item | Status |
|---|---|
| Privacy policy URL | **HAVE** `https://ather.games/privacy` (200, Sept 2026). **MISSING**: it says nothing about Magi's server data (cards, decks, packets, sleeves, store buys, the purse) — a Magi paragraph is owed before upload (legal text, @lark for wording, Alex signs) |
| Account deletion (Play requires an in-app path AND a web URL for apps with accounts) | **HAVE** web: `/privacy` has Delete account (`src/app/privacy/DeleteAccount.tsx`, `/api/auth/account`). **CHECK**: it must delete the magi_* rows too, and the app needs a link to it (lobby/account menu) |
| Terms of service | not required by Play | `/terms` 404s; optional |

## 4. Data safety form (answers from what Magi actually stores)
Collected only when the player signs in (Google); playing signed-out sends nothing personal.
| Data type (Play's names) | Collected | Shared | Purpose | Notes |
|---|---|---|---|---|
| Personal info > Email address | yes (sign-in) | no | Account management | `accounts.email` from Google |
| Personal info > User IDs | yes | no | Account management, App functionality | Google account id (`google_sub`), our `user_id`, the chosen username |
| Personal info > Name | no | | | the username is a handle, not a real name (Play may still class it as User ID) |
| Photos | the Google profile picture URL (`accounts.avatar`) | no | Account management | a URL, not an upload; declare under Personal info > Other if asked |
| App activity > In-app actions / Other user-generated content | yes | no | App functionality | decks, card collection, packets opened, sleeves, store buys, Marks purse moves, table results (`magi_*`, `purse_*`) |
| App activity > Other actions: friends | yes | no | App functionality | `friends` table |
| Location, contacts, financial info, health, messages, files, calendar, device ids | **no** | | | |
| Analytics / ads | **no** | | | no analytics, no ads, no third-party SDK in the shell |
| Encrypted in transit | yes (HTTPS only, `cleartext: false`) | | | |
| User can request deletion | yes (`/privacy` Delete account) | | | |
**NEEDS ALEX**: confirm and submit (the form is signed by the account holder).

## 5. Content rating (IARC questionnaire inputs)
| Question area | Our answer | Note |
|---|---|---|
| Violence / blood / fear / sex / language / drugs | none | a card game; spirit art only |
| Simulated gambling | **YES, likely**: table buy-ins in Marks, winner takes the pot (M345), and packets with random contents | Marks cannot be bought with real money today, which keeps it "simulated" (no real-money gambling). Expect Teen / PEGI 12. |
| Random items bought with in-game currency (loot boxes) | **YES**: packets (Marks only) | the odds line is shown on the packet screen (`src/app/magii/lib/packets.ts` PACKET.odds: gleam 6%, shimmer 1% per card; placeholder numbers) |
| Users interact / chat | **check**: shared tables show other players' names; is there any free-text chat at a table? | answer "users can interact" if names are visible to strangers |
| Shares location / personal info with others | no (username only) | |
| Digital purchases | no today | changes to yes with the Mug token (M491) |
**NEEDS ALEX**: fill + submit (account holder).

## 6. Money
| Item | Status |
|---|---|
| Real money in Magi | none today. Marks are earned only. |
| The Mug token (Alex 12-06, athernyx 55658bf: Magi's PAID currency, phone-only) | **when it ships it MUST be Google Play Billing** inside the Android app (no web checkout, no link out). Needs: a Play Console merchant account (**NEEDS ALEX**: bank + tax), the products defined in the Console, `@capacitor-community` or a Billing plugin, and server-side purchase verification (Play Developer API service account). Blocks M491's Mug half. |
| Odds disclosure for anything random bought with paid currency | **HAVE** for packets (odds line). Must stay on any packet the Mug can buy. |
| Families / Designed for Families | not opting in (target audience 13+ given simulated gambling) | **NEEDS ALEX** confirm target age group |

## 7. Names + words (owed, not invented here)
| Item | Status |
|---|---|
| Store name: "Magi" alone may be taken / not unique on Play; e.g. "Magi: a tavern card game" | **NEEDS ALEX / Magii** |
| Short + full description, What's new text | @lark (player-facing), Alex signs |
| Magi paragraph for `/privacy` | @lark wording, Alex signs |

## 8. Order of operations once the account is open
1. Alex opens the account (personal), verifies ID, sets developer name + email.
2. Lane: icon + feature graphic + screenshots; privacy Magi paragraph; delete-account link in the app.
3. EliteDesk: upload key + `bundleRelease` AAB; Play App Signing; `assetlinks.json` on ather.games; system-browser sign-in.
4. Internal test track (Alex's phone) -> closed test (12 testers x 14 days, personal accounts) -> production review (days).
