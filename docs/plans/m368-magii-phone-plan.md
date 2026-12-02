# M368 Magii on phones: plan (s1, 2026-12-02)

## 1. What exists today
- **The game:** `/magii` is a full 4-seat rummy card game (draw/discard over 96-card collections, NPC fill, seeded deals).
  Files: `src/app/magii/page.tsx` (lobby + match), `game-board.tsx`, `card-face2.tsx`, `lib/` (engine, npc, table, data).
- **Multiplayer:** `lib/table.ts` opens a socket on SIT DOWN to `/shimmer-ws/table` (the `shimmer-server` service).
  The server stamps every move; each phone replays the same moves over the same deal, so tables cannot drift.
  Party (`lib/party.ts`) picks who sits with you. No public queue/matchmaking yet: empty chairs get NPCs.
- **Sign-in:** Google only (`src/lib/accounts/oauth.ts`). Signed in, your name and user id ride to the table.
- **Marks:** `/magii` pays from `lib/wallet.ts`, one purse per account, but it lives in the BROWSER (localStorage), not on
  the server. The open-world keeper keeps its own Marks in the keeper save. Same coin name, two purses: that is the open
  M345 question, and packs make it urgent (a phone and a PC would each see a different balance).
- **Collections today:** Tavern Standard (free), Wildwood (80 Marks), Aeterna Court (200 Marks). That is the seed of packs.
- **In-world table:** M345/M359: E at a Kindled Mug card table opens `/magii` in a frame (`card-table-view.tsx`);
  the Lantern Well room is behind `?mugroom=1`.
- **Phone today:** the M305 desktop-only card does NOT catch `/magii` (gate is `/shimmer` only, `src/lib/desktop-only.ts`).
  Shot (390x844, iPhone UA, prod): `docs/looks/m368-2026-12-02/a-magii-390.png`. The lobby fits (no sideways scroll),
  but the three deck tiles are squeezed and text wraps word by word. The in-match board on a phone is NOT checked yet.

## 2. Slices, smallest playable first
| # | Slice | Size |
|---|---|---|
| s2 | **Phone match.** Today's match laid out for a 390-wide portrait screen: your hand as a fan at the bottom, tap to draw/discard, the 3 opponents as small badges up top. Same account, same tables, PC and phone can sit at one table. Check at 390 + 1280. | 1 slice (~1 day) |
| s3 | **One purse on the server.** Move Marks (and owned collections) to the account on the server so phone and PC agree and packs can't be faked in the browser. Settles M345. | 1-2 slices |
| s4 | **Packs.** Open a pack (Marks only), reveal animation, cards go to your collection. | 1-2 slices |
| s5 | **Deck builder.** Pick cards from your collection into a legal deck; take it to any table. Needs an engine change (decks are fixed 96 today). | 2 slices |
| s6 | **Quick match.** A public queue: tap PLAY, get seated with real players (either side of the game), NPCs fill after a wait. | 1-2 slices |
| s7 | **Tables + taverns.** Unlockable tables / underground taverns (rules variants, stakes), linked to the in-world Mugs. Waits on canon. | 2+ slices |
| s8 | **Store wrap.** Capacitor app, push, offline deck, store listings. | 2-3 slices + review time |

## 3. Stack: Capacitor (recommended)
- **Capacitor over the Next build**, one app for iOS and Android. The app opens the live `ather.games/magii` (server
  routes, sockets and sign-in need the server, so no static export), plus native plugins.
- **Why not PWA/TWA:** a TWA works for Google Play only, Apple has no equivalent, and a bare web wrapper is exactly what
  Apple 4.2 rejects. Capacitor gives both stores from one codebase and the native bits Apple wants.
- **Store gates to design for now:**
  - **Apple 4.2 (minimum function):** add real app value: push ("your turn", "table filling"), the deck kept offline,
    haptics on draw/discard, a native share for table codes.
  - **Apple 4.8:** we use Google sign-in, so the iOS app MUST also offer Sign in with Apple. Also: Google blocks its
    sign-in inside an app WebView, so sign-in must go through the system browser (Capacitor plugin). Plan both in s3.
  - **Packs:** Marks-bought or earned packs are fine. If packs (or Marks) are ever sold for real money, it must be
    Apple/Google in-app purchase, never a web checkout inside the app.
  - **Loot boxes:** both stores require showing the odds of what a pack can contain, before purchase. Design the pack
    screen with an odds line from day one. Age rating questionnaire will ask about simulated gambling: the table buy-in
    (M345, winner takes all) may raise the rating; keep Marks unbuyable to stay low.
  - **Accounts:** Apple developer $99/year, Google Play $25 once. Apple also needs a privacy policy page + account deletion
    in the app.

## 4. Canon owed (questions for Magii; hub routes them)
1. Packs: what is a pack called in-world, how many cards, what rarities (if any), and is that canon or a UI label?
2. New cards: may packs hold cards beyond the 3 collections (e.g. the "second-form collection" the 12-01 ruling mentions)?
3. Taverns: names and places of the unlockable tables / underground taverns (only the Kindled Mug is canon today).
4. Variants: canon has Speed / Blind / Team / High Stakes Magii (body marked as history). Do any return as table rules?
5. "Either side of the game": is Magii played on the mortal / Crucible side too, and at what kind of table?
6. Collection names on phones: keep Tavern Standard / Wildwood / Aeterna Court as is?

## 5. Alex calls owed
1. OK slice 2 (phone match layout) as the next build?
2. One purse: should the card game and the keeper share ONE Marks balance? (needed before packs)
3. Real money ever? (no = simpler store review + lower age rating)
4. Buy the store accounts (Apple $99/yr, Google $25) when s8 nears, not now.
5. Quick match pairs players from both sides of the game: yes?
