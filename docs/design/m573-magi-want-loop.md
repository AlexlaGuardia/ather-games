# M573 · Magi: the WANT loop (design sheet)

Rows M573 + M574 (player card, §4b) · lane magi · agent magi-M573 · 2026-12-12 · DESIGN ONLY (no code, no economy change).
Alex 12-09: *"there has to be a want."* Alex 12-12 picked: **(A) a Collection Book + Daily Errands** as the core come-back loop, and **(B) a Bridge to Ather** (same account, same engine).
Guard rails: power = choice, not damage (nothing here makes a card stronger: rewards are cosmetic, collection or convenience). Cozy pace. Every player-facing word below is a **placeholder for @lark**. No new lore: canon gaps are listed in §4 for Magii.
Mockups (390x844, M570/M571 hub look): `docs/looks/m573-2026-12-12/`.

---

## 0. The finding that shapes everything

**Marks are ONE purse across Magi and Ather** (`lib/accounts/purse.ts`, M368: one coin across every game). The Ather side pays far more: the tycoon's steady rate is ~65,000 Marks/hour (purse.ts cap notes) while Magi's whole price list is 10-200 Marks. So:

- For anyone who plays Ather, **Marks cannot be a Magi want**: they can already buy every packet and single they like, in minutes. A Book that fills by buying packets is a Book they can buy out on day one.
- For a phone-only player, Marks are real (a free table pays ~10-35 per game).

So the loop below pays mostly in things **Marks cannot buy** (Book rewards, row/page picks, errand packets above a daily buy cap), and Q1 in §6 asks Alex for the one economy call that keeps the Book a want for Ather players too: **a daily cap on packets bought with Marks**.

---

## 1. What exists today (the Magi economy in one table)

| Thing | Sources (in) | Sinks (out) | Code |
|---|---|---|---|
| **Marks** (one purse, Ather + Magi) | Table payout: every seat 10; winner + 0.3 x score (score capped 300, so <= +90) + the pot (buy-in x 4). Daily streak day 3 = 20, day 6 = 40. **All of Ather** (tycoon, contracts, Exchange sales). | Table buy-in 10 / 50 / 100 (Free = 0). Packet 25. Daily single 10 plain / 50 gleam / 100 shimmer. Sleeve 100. Collection unlock Wildwood 80, Lantern Court 200. All of Ather's shops. | `purse-rules.ts`, `purse.ts`, `store.ts`, `packets.ts`, `data.ts` |
| **Packets** | Buy for 25 Marks (no cap). Daily streak: day 1, 2, 4, 5 = 1, day 7 = 2 (6 a week on a full streak; a missed day resets to day 1). | Opened at once: 5 cards. | `packets.ts`, `keep.ts`, `magi-daily.ts` |
| **Cards** (60 distinct in the pool, 3 finishes) | Packet: 5 uniform pool cards, each gleam 3% / shimmer 0.5%. Store: 10 singles a day (one buy each), gleam 6% / shimmer 1.5% of slots. House deck (Tavern Standard, 24 x4) always lent as the starter. | **None.** Dupes have no use (a deck needs each card once; x4 is automatic). | `magi-collection.ts` (`magi_cards`: card, finish, n) |
| **Sleeves** (card backs) | Buy once, 100 Marks (4 colours + Classic free). | Equip one. | `magi-store.ts` |
| **Mug token** (paid, phone only, RULED 12-06) | Not built (`Tokens ?` in the HUD). Canon: real money buys it; jukebox season pass; 4 packet machines. | Not built. | CANON_GAPS M491 |
| **Games finished** | Every settled table. | Unlocks taverns: The Fallen Cap 0, The Slack Sail 5, The Mooring Post 15. | `magi-taverns.ts` |

**Collections:** Tavern Standard, Wildwood, Lantern Court, 24 cards each (4 elements x 2 runes x 3 spirits). **72 slots, 60 distinct cards**: Lantern Court shares 12 cards with Tavern Standard (Lightning, Tempest, Magma, Mist rows).
**Already a want:** the daily packet + 7-day streak (M503), tavern unlocks (M392), shinies (M512). **Missing:** a visible *goal* the cards add up to, a use for dupes, and a reason to come back that is not just "claim".

---

## 2. The Collection Book

**Where:** the Cards tab gets a two-way switch at the top, **Decks | Book** (mockup a). The Book is a **page per collection** (3 pages, 24 slots each), laid out exactly like the deck grid players already know (4 element blocks, 2 rune rows x 3), so it reads at a glance.

**A slot is filled** when the account OWNS that card in any finish (pulled from a packet, bought in the store, or granted by a reward). Shared cards fill their slot on BOTH pages (a Lightning Fox counts in Tavern Standard and Lantern Court). Recommendation: the **house deck does not fill the Book** (it is lent, not owned), so Tavern Standard starts empty like the others (Q3).
**Missing slot:** a dark silhouette of the spirit with a `?` (the player sees what to chase). **Gleam / Shimmer** owned: the slot wears its finish border. **Dupes:** a small `x2` on the slot.

### The reward ladder (per page)

| Step | What completes | Reward (cosmetic / collection only) |
|---|---|---|
| **Row** (x4 per page) | all 6 cards of one element on that page | **Pick one of those 6 cards in Shimmer** (Alex's own example; mockup b). A finish only: plays the same. |
| **Page** (x3) | all 24 | a **table felt** in that page's colour (your hosted tables use it) + the **Bridge reward** (§4; mockup d) |
| **Shine tally** (per page) | gleam/shimmer cards owned on the page: 6 / 12 / 24 | a page **corner frame** on your Player card at 6, a page-themed **sleeve** at 12, a gold-edged page at 24 (long chase, never required) |
| **Book** | all 60 distinct | a **gold Book** badge on your Player card + one unique sleeve |

Rewards are claimed by tapping the gold `Claim` chip on the row (mockup a, Mana row), never auto-granted silently; a Cards-tab badge says one is waiting (mockup c, tab bar).

### Dupes: Swap spares (the bad-luck guard)

A **spare** = any copy beyond the first (per card, any finish counted separately). **5 spares swap for 1 missing card of your choice** (plain), on any page. Spares chip top-right of the Book (mockup a). This gives dupes a use without a new currency (the spares ARE the cards; Q2). Gleam/Shimmer spares count as 1 spare each (recommendation: they are worth more as shine, so the UI asks before swapping one).

**Pace (Monte Carlo, 2,000 runs, today's 5-card uniform packet over the 60-card pool):**

| Goal | Packets, no swaps (median / p90) | With 5-for-1 swaps |
|---|---|---|
| one element row (6) | 27 / 49 | 10 / 12 |
| one page (24) | 43 / 65 | 17 / 19 |
| whole Book (60) | 54 / 75 | 24 / 26 |

Without swaps the last cards are a slog (p90 49 packets for one row). With swaps, on FREE packets alone (full streak 6/week + errands 7/week = ~13/week): a row in under a week, a page in ~1.5 weeks, the whole plain Book in ~2 weeks; a player who misses days or skips errands takes 2-3x that. A phone-only player buying with table Marks (~1.4 games per packet) gets a page in ~25 games. The plain Book is meant to be reachable; the **long chase is the shine tally** (a specific gleam is ~1 in 2,000 pulled cards, a shimmer ~1 in 12,000, so gleam/shimmer come mostly from the daily store, row picks and luck). If Alex wants the plain Book slower, the lever is the swap rate (4 / 5 / 6) or a weekly cap on swaps, never the odds.

---

## 3. Daily Errands

**Where:** the **Play tab**, right under the Daily packet panel (mockup c): both are daily, both are "what to do today". The tavern hero shrinks to fit.

**Shape:** 3 errands a day (store day: midnight New York, same as the daily singles and streak). Each shows progress + its reward. **One free swap per day** (the `⟳` on an unfinished errand: replace it with another from the pool). **Cozy:** an unfinished errand carries over one day (the board never holds more than 6; Q6), so a missed day is not lost. Finish all three = **+1 packet** (bar at the panel's foot).

**The pool (15, existing actions only).** Every one is something the table, store or Cards tab already does; nothing new to build in the game itself. Errands that need an unlocked tavern are only dealt to players who have found it.

| # | Errand (placeholder words) | Uses | Size |
|---|---|---|---|
| 1 | Finish 3 games | any table | S |
| 2 | Win a game | any table | M |
| 3 | Call Magi once | engine `callMagii` | M |
| 4 | Win holding a {Element} set (Water, Storm, Earth or Mana) | a scored set of that element in the winning hand | L |
| 5 | Make a Triad (three of the same card) | engine set type `triad` | M |
| 6 | Make a Spectrum of {Rune} | engine set type `spectrum` | M |
| 7 | Double down and finish the game | double-down phase | M |
| 8 | Take 3 cards from a discard pile | `drawFromDiscard` | S |
| 9 | Finish 3 games at The Fallen Cap | tavern tables (M392) | S |
| 10 | Play a game at The Slack Sail (found players only) | tavern tables | M |
| 11 | Sit at a table with a real player | quick match (M391); dealt only when someone was online in the last hour | L |
| 12 | Host a game with your own deck | Cards tab active deck (M511) | S |
| 13 | Open a packet | packets (M389) | S |
| 14 | Buy a single from the daily store | store (M491) | S |
| 15 | Send a table chat phrase | table chat (M543) | S |

**Reward sizes against today's prices:** S = **+15 Marks** (a bit more than a lost game's 10, below a packet's 25), M = **+25 Marks** (one packet's price), L = **+40 Marks** (a gleam single is 50). All three = **+1 packet**, which is the real want: with Q1's daily buy cap, an errand packet is a packet a Mark-rich player *cannot* buy. A full day = ~60-90 Marks + 1 packet; a week ~7 packets, about the same as a full streak, so errands double the free-packet rate without touching the odds.

**Trust:** errand progress is counted on the server at table settle (the same moment the purse pays), from the table summary the client already sends (score is already client-named and server-capped). Rewards are small and capped per day, so a forged summary is worth at most one day's errands. Errand 13/14 are counted from the server's own packet/store rows.

---

## 4. The Bridge to Ather (same account, same engine)

What is ALREADY bridged: the **account** (one Google sign-in), the **Marks** (one purse), the **engine** (the card table in Ather's Mug, `card-table-view.tsx` / the Lantern Well room M345/M359, plays the same Magi). What must NOT cross: **Mug tokens, the store and the packet machines are PHONE ONLY** (RULED 12-06, CANON_GAPS M491), and nothing can carry card power either way.

### Option B1 (recommended first): **a card table for your plot** (Magi -> Ather)
Completing a Book page sends a **card table** to the keeper's bag in Ather (mockup d); placed on the plot it is a working Magi table (the prop role `cards` already exists: E sits you down), so friends who visit can play there. One per page = 3 table styles (the page's felt colour).
- *Needs from canon:* is a Magi table on the home plot just furniture, or a **Keepsake** (canon: the cozy-side object set on the home plot to mark a deed; its sources today are the Showings and the delves; capped display)? "Trophy" is barred on the cozy side (Lazerin's collared trophies), so the word is not available.
- *Needs from the economy:* none (no Marks move). Needs the Ather furniture list to accept a granted item.

### Option B2: **your spirit on your sleeve** (Ather -> Magi)
The keeper's own spirit in Ather (species + element + form, `spirit-keeper-look.ts`) unlocks a **sleeve** in Magi showing that spirit; it changes when she evolves. The reverse arrow: playing Ather makes your Magi table look like *you*.
- *Needs from canon:* may a keeper's own spirit appear on a card back? (Magi cards already draw spirit forms; spirits are not catchable or ownable, so the sleeve must read as a likeness, never as owning her.)
- *Needs from the economy:* none. Needs a sleeve that is drawn, not a fixed colour (new art path).

### Option B3: **errands that cross** (both ways)
One of the 3 daily errands may be an Ather errand for desktop players ("Play a hand at the Kindled Mug's table"), and Ather deeds (a Showing, a delve, the Thistledown carnival) grant a Magi **packet**. 
- *Needs from canon:* none new if the errand text names only canon places/deeds.
- *Needs from the economy:* the packet grant must sit above Q1's daily buy cap (else it is just Marks again). Risk: it makes the phone game want the desktop game, which may not suit a phone-first launch.

### Questions for Magii (canon)
1. **The Book:** is the collection book an in-world object (needs a canon word), or a plain UI label ("Book")?
2. **"Errands":** fine as a plain UI label next to canon's "the keeper's first errand" and *the Long Errand* (a ship)? Or another word?
3. **B1:** a page-complete card table on the home plot: furniture, or a **Keepsake** (a new Keepsake source beside the Showings and delves)?
4. **B2:** may a keeper's own spirit appear on a Magi sleeve?
5. Does anyone *give* errands in the world (e.g. a tavern keeper), or stay a UI list with no speaker? (Recommendation: no speaker, so no new NPC.)

---

## 4b. The PLAYER CARD (row M574, Alex 12-12, folded in here)

Alex, verbatim: *"each player should have a magi card that displays the players avatar and background on the card with a few stats on the player and then three badges that they unlocked and pick to display.. this card is like to be public to anyone that clicks the player's name in a game"*. Mockup: `e-player-card-m574-390.jpg` (shows the spirit-portrait avatar (b) on the Slack Sail background; its top-left chip should read the avatar source, not "Keeper look").

**What it is:** a card-shaped panel (5:7, same frame grammar as a Magi card) with the player's **avatar** in a round portrait, a **background** behind it, the player's name, **4 stats**, and **3 badges** the player picked. Opened by tapping a player's name (seat name tag) at any table, and from the Social tab's friend list. Your own card opens from the Player banner on the Play tab.

**Avatar (where it comes from):**
- **(a) Keeper look** (recommended default when one exists): the same account's Ather keeper (`shared/keeper-look.ts`, made in the keeper creator), rendered as a portrait. This is a free Bridge: Ather players show up in Magi as themselves.
- **(b) A spirit portrait** from the Magi card art the player owns (`/magii/spirits/{spirit}_{element}.png`): the choice for phone-only players with no keeper, and an option for anyone. Owned-only makes the Book feed the avatar list.
- Never a photo or upload (no moderation path exists).

**Background:** picked from ones unlocked: the three **tavern hero arts** (found taverns only: The Fallen Cap, The Slack Sail, The Mooring Post), plus each **completed Book page's felt** (§2). So taverns and the Book both feed it.

**Stats (data that exists or is one column away):**
| Stat | Source today | Server-true? |
|---|---|---|
| Games | `purse_tables` settled count (the tavern unlock already uses it) | yes |
| Book {n}/60 | `magi_cards` distinct owned | yes |
| Wins | client card save (`statsRef.wins`); the server settle knows `won` but does not store it | needs one column at settle |
| Best score | client card save (`highScore`); the server caps the named score | needs one column at settle |
| (alt) Home tavern | the highest found tavern, or a pick | yes |

Recommendation: Games, Wins, Book, Best. A public card must only show **server-kept** numbers (a client save is editable), so wins + best get recorded at settle before the card ships (build slice m1).

**Badges (3 shown, picked from unlocked):** each is one of the rewards this sheet already defines, so the card is where the want *shows*:
| Badge | Unlocked by |
|---|---|
| {Element} row (x4 per page) | Book row complete (§2) |
| {Page} complete (x3) | Book page complete |
| Shine 6 / 12 / 24 (per page) | Book shine tally |
| Gold Book | all 60 |
| 7-day streak | a full daily-packet streak (M503) |
| Errand count 10 / 50 / 100 | errands finished (§3) |
| Tavern found (x3) | the tavern unlock (M392) |
| Card table placed | Bridge B1 (§4): placed your page's table on your Ather plot |
| Keeper | Bridge: avatar set from your Ather keeper |
No badge for Marks, money or Mug tokens spent (nothing you can buy shows on the card). M394 ranked bands/stars stay off it until the Road exists (canon words: Travelers Path, stars, bands; that row will add them).

**Where you pick:** **Social tab** gets a "Your card" block at the top (preview + Avatar / Background / Badges pickers); the Play tab's Player banner opens the same. Badges picker = grid of unlocked badges, tap to place in slot 1-3, locked ones shown dim with their unlock line (that is a second want list).

**What others see:** exactly the card: name, avatar, background, the 4 stats, the 3 picked badges, and an **Add friend** button (Social M571 friends exist read-only; adding needs its own slice). Nothing else: no collection list, no Marks, no tokens, no deck.

**Privacy:** public by default (Alex). Hidden always: account email / Google name (show the in-game name only), Marks balance, tokens, online status beyond "at this table". One toggle in the picker: **Hide my stats** (card still shows avatar, background, badges). Regulars (NPC seats) get no card (tap does nothing, or a plain name tag).

**Canon / Magii questions (M574):** (6) is "badge" fine as a plain UI word, given canon's "Star (Magi badge)" means the ranked bands' badges (glossary)? If it collides, another word for these. (7) Does the player card itself need a canon word, or is "Player card" plain UI?

**Alex questions (M574):** see Q9-Q10 in §6.

**Build slices (M574):** m1 server records wins + best at settle (one column each, test); m2 `magi_profile` gains avatar / background / badges[3] + a public read `/api/magi/card/{player}` returning only the card fields; m3 the card sheet at the table (tap a seat name) + own card from the Player banner; m4 the Social-tab picker; m5 @lark words.

---

## 5. Where each lives (UI)

| Feature | Tab | Mockup |
|---|---|---|
| Book (pages, rows, spares swap, claim chips) | **Cards**: new `Decks / Book` switch at the top; Decks = today's tab unchanged | `a-cards-book-390.jpg` |
| Row reward (pick a Shimmer) | **Cards**: sheet over the Book | `b-row-complete-pick-390.jpg` |
| Errands (3 a day, swap, all-3 packet) | **Play**: under Daily packet; hero shrinks | `c-play-errands-390.jpg` |
| Page complete + Bridge reward | **Cards**: sheet over the Book; the Ather item lands in the keeper's bag | `d-page-complete-bridge-390.jpg` |
| "A reward is waiting" | tab badge on **Cards** (★) | visible in mockup c |
| Player card (M574): open | tap a seat name at a table; own card from the Play tab's Player banner | `e-player-card-m574-390.jpg` |
| Player card: pick avatar / background / badges | **Social** tab, "Your card" block at the top | (not mocked) |

Store, Taverns, Social unchanged. M394 (Magi ROAD, ranked) stays LAST and separate; the Book never uses the Road's canon words (Travelers Path, stars, bands).

---

## 6. Questions for Alex (pick one each)

1. **The shared purse** makes Marks worthless as a Magi want for Ather players. (a) **cap packets bought with Marks at 5 a day** (free packets from streak/errands/rewards ignore the cap) ★ · (b) raise Magi prices toward the 1k floor · (c) leave it
2. **Dupes:** (a) **5 spares swap for 1 missing card** ★ · (b) 4 for 1 (faster) · (c) no swaps (pure luck; a row takes ~27 packets)
3. **House deck in the Book:** (a) **no, only owned cards fill it** ★ · (b) Tavern Standard starts full
4. **Row reward:** (a) **pick one card of the row in Shimmer** ★ · (b) an element sleeve · (c) Marks
5. **Errand pay:** (a) **Marks each (15/25/40) + 1 packet for all three** ★ · (b) packet progress only (3 errands = 1 packet) · (c) Marks only
6. **Missed errands:** (a) **carry over one day** ★ · (b) fresh 3 every day, misses lost
7. **Bridge first:** (a) **card table for your plot (page complete)** ★ · (b) your spirit's sleeve · (c) errands that cross
8. **Gleam/Shimmer in the Book:** (a) **a shine tally per page with small rewards** ★ · (b) separate gleam and shimmer pages (3x the Book)

9. **Player card avatar:** (a) **Ather keeper look if you have one, else a spirit portrait you own** ★ · (b) spirit portraits only · (c) keeper only (phone-only players get a default)
10. **Player card stats:** (a) **Games, Wins, Book, Best + a "Hide my stats" toggle** ★ · (b) same, always shown · (c) badges only, no numbers

★ = recommendation.

---

## 7. Build plan (slices, after Alex's answers)

| Slice | What | Size |
|---|---|---|
| **s1 Book read-only** | Cards tab `Decks / Book` switch; 3 pages from `getCollection` (filled / silhouette / finish border / x2); page + row progress. No rewards. Check: 390 + 1280, signed in/out. | S |
| **s2 Book rewards** | `magi_book_claims` (user, reward id) PK = claim once; row pick-a-Shimmer, page felt, shine tally; Cards badge. Server grants through `grantPacketInTx`-style paths in one tx. Unit tests + mutation. | M |
| **s3 Spares swap** | server swap (debit 5 spare copies, grant 1 chosen missing card) in one tx; refusal lines; check. | S |
| **s4 Errands** | pure `errands.ts` (pool, day seed per account, carry-over, swap) + `magi_errands` table; progress counted at table settle + packet/store rows; Play-tab panel; all-3 packet. | M |
| **s5 Packet buy cap** (if Q1a) | per-day count on `magi_packets` bought; free grants exempt. | S |
| **s6 Bridge B1** | page complete grants the plot card table into the keeper's Ather bag (furniture list + prop role `cards`); owner-flagged first. Waits on Magii Q3. | M |
| **s7 @lark pass** | every placeholder in §2-§5 to @lark; wire signed lines with a canon-reading test. | S |

Words owed to @lark (all placeholders here): Book, Decks, Spares {n} · Swap, Page reward, Shine {n} / {m}, Claim, {n} to go, {Element} row complete, Pick one card. You get it in Shimmer., Shimmer is a finish only. The card plays the same., Take {card} in Shimmer, Later, PAGE COMPLETE, {n} / 24 cards in your Book, Table felt, Your hosted tables use it., Card table for your plot, Waits in your bag. Friends who visit can sit and play., Cosmetic only. Nothing here makes a card stronger., Collect both, Errands, New in {t}, All three done: +1 packet, the 15 errand lines (§3), IN MAGI, IN ATHER · SAME ACCOUNT. M574: Player card, Your card, Avatar, Background, Badges, Keeper look, Home tavern: {tavern}, GAMES, WINS, BOOK, BEST, Hide my stats, Add friend, Close, every badge name in §4b.
