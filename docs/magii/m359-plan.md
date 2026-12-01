# M359: the Kindled Mug in focus, Magii in the game, the card art rework

Alex 12-01 ~14:4x: *"bring the kindled mug into focus and the magii table .. this brings the magii game to the game with a
rework on the card art"*. s1 (assets-M359s1) = audit + plan + card-art look sheet. No game code changed in s1.

Canon read (read-only): `world/rune-hold.md` › The Kindled Mug, ★ NO BASEMENT (08-26), the four regulars (07-30),
★ THE REGULARS' WEEK (09-27), ★ NO INTERIOR OPENS (08-24); `game/magii.md`; `design-briefs/letter-glyphs.md` (11-16);
`design-briefs/spirits.json`.

---

## 1. Where the Mug and Magii are today

| Surface | What a keeper meets | Code |
|---|---|---|
| **Nyx continent** (the default region, `continent` = `NYX_REGION`) | Rune Hold's code-built core stands at the landing. The Kindled Mug is a storefront door (`kind: 'tavern'`). **E opens a ShopPanel that says "closed for now"**: no cards there. | `open/towns/rune-hold-core.ts`, `open/business/doors.ts:17`, `open/business/shop-panel.tsx` |
| **Nyx clear** (owner preview `?nyxclear=1`, M323) | Rune Hold is cleared **whole**: the Mug's building and its door go dark until they move onto Alex's own builds. | `world/nyx-clear.ts` (`whole: ['rune-hold']`) |
| **M345 card table prop** (Nyx kit, "Card table") | Placed in the World Builder; E = "Sit down" opens **/magii in an iframe** over the world, Leave/Esc gets up. Prod game leg owed: no table is published yet. | `world/prop-roles.ts` (`filler:card-table`, role `cards`, `MAGII_DEED`), `open/continent/card-table-view.tsx` |
| **/magii** (own page) | Solo vs 3 NPCs, or a party table (netplay, seeded deal + relayed moves). Collection picker (Tavern Standard free; Wildwood 80, Aeterna Court 200 Marks). | `src/app/magii/*`, `src/lib/party.ts` |
| Elsewhere | Home "Places" card and the /room door both link to /magii; play3d's old Rune Hold has the Mug front shut. | `src/app/page.tsx:27`, `src/app/room/page.tsx:27` |

So: **the Mug is a closed door on a town that is being cleared, and Magii is a separate site reached through an iframe.**
Nothing in the world says "this is where the card game lives".

## 2. Findings that shape the rework (all need a call before s2 ships them)

1. **LICENCE (most urgent).** The live Magii art was made with **FLUX.2 [dev]**: `akatskii-web/generate_spirits.py` and
   `generate_runes.py` both pin `MODEL = "black-forest-labs/flux-2-dev"`, and their outputs are the 40+ `public/magii/spirits/*`
   and the 20 `public/magii/runes*/*` the card face draws. [dev] = non-commercial licence (memory: art licensing). It is live on
   ather.games today. **The rework replaces it**; the look sheet's art is commercial (below). `card.webp` / `tavern-*.webp` /
   `elements*` origin not traced in s1 (no generator found); s2 checks them.
2. **CANON DRIFT: the deck.** `game/magii.md` (Jan 2026) says **80 cards, 7 runes (Barrier, Bolt, Flow, Ember, Pulse, Root,
   Veil), 20 element+rune truths, a Trade Hand + Double Down**, element colours Mana violet / **Storm blue / Earth brown /
   Water teal**. The build plays **96-card collections over the 20-rune matrix names (Barrier, Lightning, Stone, Mist ...) x a
   spirit species, rummy draw/discard, Triad/spectrum**, colours Storm gold / Earth green / Water blue. → **Magii rules which
   deck is canon** before the card set is generated (the art count depends on it: 20 truths vs 20 runes x 3 spirits x
   collections). The sheet uses the build's existing card names and canon's colours; no new words.
3. **CANON DEFECT, trivial:** `engine.ts:41 NPC_NAMES = ['Renna', 'Dorik', 'Sable']`. Canon retired "Sable" 07-30; the four are
   **Renna, Dorik, Brenn, Mabry** (and `townsfolk.ts` already has them + their week). Fix in s2.
4. **TWO PURSES.** Magii pays into the site wallet (`src/lib/wallet.ts`, `ather:save:wallet`, 100-Mark welcome stake, a win
   faucet that never takes Marks). The open world spends `open/trade.ts` Ledger marks. A keeper who wins at the table cannot
   spend it on Nyx. **Alex call** (already open on M345).
5. **Rune glyphs exist in canon now.** `design-briefs/letter-glyphs.md` (ruled 11-16) built all 20 rune glyphs as code SVGs
   (`public/open/icons/letter-*.svg`). Magii's Diablo-stone rune PNGs predate them and read as a different world. The rework uses
   the canon glyphs: one rune language from the runesmith to the card table.
6. **Spirit look.** The live card art is each spirit's *element variant* (`turtle_mana` ...), which were second-form concepts
   (spirits.json `stage2_concept_dir`). Second forms are now separate creatures (Alex 11-26). The sheet draws the **locked base
   forms** (`athernyx/assets/baseforms`, kontext-pro = commercial) and carries the element in the frame / ink / light instead.
   Whether a card ever shows a second form = Magii.

## 3. The path: "Magii lives at the Mug"

**Recommended: the Mug is a place Alex builds with props, and the table IS the door.** Reasons: Rune Hold is being cleared for
Alex's own builds (M322/M323); the card table prop already works (M345); canon says the Mug's interior is *one warm room* with the
Magii table and that the Mug opens *"when the cabinet pays Marks"* (the table now pays Marks). A code-built enterable interior
would be a second Mug beside the one Alex places, and fights ★ NO INTERIOR OPENS until Magii re-rules it.
The other road (an enterable code-built tavern room behind the Mug's door) is listed for Alex's pick, not built.

| Slice | What | Done-check (desktop 1280) |
|---|---|---|
| **s2 art set + canon fix** | On Alex's A/B/C pick (+ Magii's deck ruling): generate the full set via `tools/art/magii/` (kontext-pro off the locked base forms), Card face rebuilt in CSS/SVG with the canon letter glyphs, behind `?cards2=1`; `NPC_NAMES` -> Brenn/Mabry; retire the flux-2-dev files once flag flips. | magii.test + a card-face check: every card in every collection resolves art + glyph; no `/magii/spirits` or `runes-sm` request with the flag on. |
| **s3 sit down in-world** | The card table opens the Magii board **as a component in the world's HUD frame** (Hearth), not an iframe of the site page; the world dims behind, the keeper is seated (pose), Leave gets up. Empty chairs = **the regulars at the table today** (`REGULARS_WEEK`: Mabry always, the others by weekday), named per canon. | game leg: E at a published table, board renders in-page (no iframe), opponents = that day's regulars, Esc stands. |
| **s4 chord mates at one table** | A table's id (its prop key) is the party room: mates in the same chord who walk up see the seat taken and "Sit down" joins that table's deal; NPCs fill what is left. Uses the existing `table.ts` relay. | 2-browser check: A sits, B (chorded) sits at the same prop, both see one deal and each other's discards. |
| **s5 one purse** | After Alex's call: Magii winnings land in the keeper's Ledger marks (or the two are bridged). | win at the table -> HUD Marks rise by the prize. |
| **s6 the Mug, placed** | A "Kindled Mug" builder kit (hearth, heavy tables, 2-3 card tables, the cabinet as a prop) so Alex can stamp the room where he wants it; the storefront zone tag `kindled-mug` points E at its tables. Placement = Alex. | builder leg: kit pieces place + publish; game leg: E at a stamped table sits down. |

Player-facing words so far are M345's ("Card table", "Sit down", "Leave (Esc)"); every new line (regulars' table talk, the
join prompt) goes to **@lark**.

## 4. Card art: the look sheet

`docs/looks/m359-2026-12-01/sheet.png` (+ `sheet.jpg`). Same 4 existing cards in each row: **Mana Barrier (turtle), Storm
Lightning (fox), Earth Stone (axolotl), Water Mist (owl)**, at 250 px and at the table's real 96x132.

**Today's card, what is weak:** a square painting radial-masked into a dark slot (cream paper fades into black, muddy at 96 px);
the same stone-rune PNG twice and no name, so a card is read only by squinting at the rune; element colour is a 2 px hairline;
rune stones don't match the game's rune glyphs; the art is non-commercial.

| | Direction | Frame / layout | Illustration | Reads at 96 px |
|---|---|---|---|---|
| **A** | **Tavern Deck** | walnut border, parchment face, arched window, the rune name on an element-colour ribbon, the in-game letter tablet in two corners | the locked painted base forms as they are (cosy storybook, matches the books) | ribbon colour + name: best |
| **B** | **House Print** | cream stock, double ruled frame and everything in the element's ink, glyph as an ink stamp | the base forms redrawn as woodcut engravings (kontext-pro) | ink colour carries the element; art lightest |
| **C** | **Living Light** | full-bleed, slim gilt frame, lit glyph, name on a dark sash | the base forms on night, glowing in their element's light (kontext-pro; recolours the creature) | strong on the dark table; recolour is a canon-look question |

Pipeline (s1): `tools/art/magii/card_look_gen.py` (8 kontext-pro calls ~$0.32, outputs not committed) +
`card_look_compose.py` (PIL mock; the shipped frame is CSS/SVG). No flux-dev anywhere.

## 5. Open calls

- **Alex:** pick card art **A / B / C** (or a mix: e.g. A's frame with C on the dark table); the Mug path (**props + builder
  kit** (recommended) vs an enterable code-built tavern room); one purse or two.
- **Magii:** which Magii deck is canon (magii.md's 7 runes / 80 cards / Trade Hand vs the built 20-rune x spirit collections and
  rummy play); element colours (canon Storm blue / Earth brown vs build gold / green); may a card show an element-tinted spirit
  (C) or second forms; does the Mug's interior open now that the table pays Marks.
- **@lark:** nothing new in s1. Card faces carry only existing rune + element names.
