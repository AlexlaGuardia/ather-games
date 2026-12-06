# Arcade lineup look pass (2026-12-06)

Prod `https://ather.games`, box browser, 1280x800 (desktop) + the catalog at 390x844. Shots in
`docs/looks/arcade-lineup-2026-12-06/` (contact sheet: `contact-sheet.jpg`), made by
`scripts/arcade-lineup-look.mts`. Every page loaded 200 with 0 page errors.

Method note: headless Chromium answers `hover:none / pointer:none`, so a plain 1280 shot shows the TOUCH
deck (sticks, D-pads). The script injects ArcadeCabinet's `@media (hover: hover) and (pointer: fine)` block
(same as `scripts/m427-voranyx-audit.mts`), so the shots show what a desktop visitor sees (keybind plate).
Lucernyx + Gravitar are `back-room` (owner-only), shot through `/owner?key=`.

Policy judged against: one shared hall, every game a CABINET in it, identity = cabinet skin (marquee,
trim/glow keyed to the game's palette, its own screen), no bespoke worlds, hall-bg dim under cards.

## Contact sheet

| Game | Shot | Look | Why |
|---|---|---|---|
| Catalog (1280) | catalog-1280.png | 3 | Hall + card art read as one arcade, but taglines/PLAY/star are near-invisible and card art brightness swings from neon (Dewdrop, Squall) to black (Updraft, Seedfall, Vault). |
| Catalog (390) | catalog-390.png | 3 | Same cards one column; same contrast problem. |
| Mana'nana | game-manana.png | 3 | Handsome on its own, but it is not a cabinet: full-bleed purple, rounded glass buttons, other font. Reads as a different site. |
| Rekindle | game-rekindle.png | 2 | No title screen: opens on a sparse level map (5 dots on black), no art, no START. Weakest public first screen with Vault. |
| Ward | game-ward.png | 4 | Best scene art in the lineup (spires, ring). Cabinet is taller than 800: header and footer touch/cut at the viewport edges. |
| Updraft | game-updraft.png | 2 | Screen is ~95% black behind the title; one faint red line. Nothing says "flight". |
| Seedfall | game-seedfall.png | 3 | Only cabinet with its own accent (mint). Scene is dark and muddy; orange beam on the left edge reads as a glitch. |
| Voranyx | game-voranyx.png | 4 | Rich, lit scene (sun, worms). Busy title block (4 lines + legend + skins row); housing touches the top edge. |
| Driftling | game-driftling.png | 4 | Lively underwater scene. Copy still says "touch and drag" / "drag the stick" on desktop (@lark). |
| Squall | game-squall.png | 4 | Purple storm tunnel is distinct and strong. Same cyan chrome as everyone. |
| Dewdrop | game-dewdrop.png | 4 | Strong maze + Dewbear art; title block sits on a busy board (lower contrast). |
| Vault | game-vault.png | 2 | No title screen: opens on a 7-row locked-stage list. Reads like a settings page, not a cabinet. |
| Atherdash | game-atherdash.png | 4 | Good lane perspective + element legend. Upper third of the screen is empty black. |
| Lucernyx (back-room) | game-lucernyx.png | 2 | No title screen: straight onto a checkers board. Page `<title>` falls back to "Ather: an open world". |
| Gravitar (back-room) | game-gravitar.png | 2 | Not in ArcadeCabinet at all: no gold housing, no hall, no MENU (own "← ARCADE" link). Page `<title>` also falls back to Ather. |

Cross-cutting: 9 of 11 public cabinets glow the SAME cyan (`#37e6ff` / `#37d4e6`), so beyond the screen art
nothing tells the cabinets apart, and the hall around every cabinet renders as flat black (cabinet-hall.webp
at brightness 0.32 under a 62-82% dim), so "one shared hall" does not read on any game page. There is no
marquee anywhere: the title is a 14 px line inside the housing.

## Ranked visual fixes (code-built only, no paid gens, no hero art)

1. **One accent per game, one source** (M). Add `accent` to `GameEntry` in `src/lib/games.ts`, take it from
   each card.webp's dominant glow (Mana'nana amber, Rekindle ember, Ward ice-cyan, Updraft red-orange,
   Seedfall mint, Voranyx sun-orange, Driftling teal, Squall violet, Dewdrop aqua, Vault gold, Atherdash
   red, ...). Feed it to `ArcadeCabinet accent=` in every `src/app/<game>/page.tsx` and to
   `StartButton`/mode chips in `src/app/_components/ArcadeStart.tsx`. Biggest identity win for the least art.
2. **A lit marquee on the housing** (M). `src/app/_components/ArcadeCabinet.tsx`: a `title` prop renders a
   marquee band above the screen (title in the accent, gold frame, soft top glow); pages drop their tiny
   duplicate header title. This is the "marquee" the policy names and no game has.
3. **Let the hall show around the cabinet** (S). `ArcadeCabinet.tsx`: cabinet-hall.webp brightness 0.32 ->
   ~0.5 and the dim layer 0.62/0.82 -> ~0.45/0.7 (keep the blur that hides the gen's fake text). Today
   every game floats in black and the shared hall is invisible.
4. **Title/attract screens for Rekindle, Vault (and Lucernyx)** (M). Same overlay every other cabinet uses
   (title in accent, one line, mode chips, START, "or press Enter") over a live scene, in front of the level
   map / stage list. `src/app/rekindle/page.tsx`, `src/app/vault/page.tsx`, `src/app/lucernyx/page.tsx`.
5. **Fit the cabinet inside 1280x800** (S). Ward and Voranyx housings touch/cut the viewport edge (Ward's
   header and footer clip). `src/lib/arcade/fit.ts` (`DESKTOP_RESERVE`) + Ward's `maxWidth`; add a check
   assert: housing rect inside the viewport with >= 8 px margin, every cabinet.
6. **Catalog card legibility** (S). `src/app/arcade/_components/CatalogGrid.tsx`: replace the flat 55% tint
   with a bottom scrim gradient under the text, tagline `text-faint/60` -> ~/85, PLAY badge and pin star
   up from /45 and /30. Today the taglines are unreadable over Dewdrop/Squall/Rekindle art.
7. **Even out card art brightness** (S). `CatalogGrid.tsx`: per-id `brightness()` / opacity map so the neon
   cards (Dewdrop, Squall, Mana'nana) come down and the black ones (Updraft, Seedfall, Vault) come up;
   once #1 lands, a 1 px accent border + accent glow on hover gives each card its trim.
8. **Give Updraft's screen something to look at** (S/M). `src/app/updraft/page.tsx`: draw the attract scene
   behind the title (the spark, two or three void gates, the rising light) instead of the near-black field.
   Same idea, smaller, for Atherdash's empty top third and Seedfall's edge beam.
9. **Mana'nana into a cabinet** (L, needs Alex). House its title screen in `ArcadeCabinet` (accent `#f0a526`)
   and keep its board styling inside the screen, or write down that Mana'nana is the one exempt flagship.
   `src/app/manana/page.tsx`. Today it is the one game that does not look like the same arcade.
10. **Blur the catalog's hall-bg** (S). `src/app/arcade/all/layout.tsx`: the generated side cabinets show
    fake, garbled marquee text at full sharpness; add the same `blur(3px) saturate(0.6)` the game hall
    uses. Stays dim under the cards.

Not ranked (back-room, owner-only): Gravitar into `ArcadeCabinet` (`src/app/gravitar/page.tsx`); add
`layout.tsx` metadata for `/lucernyx` and `/gravitar` so their tab titles stop saying "Ather: an open world".

Copy (not visual, for @lark): desktop-only cabinets still say touch words: Driftling "touch and drag to swim"
/ "drag the stick to swim", Updraft "tap to beat your wings", Ward "tap the sky", Voranyx "drag the stick".

Weakest three (public): **Vault, Rekindle, Updraft**. Back-room Lucernyx and Gravitar score as low.

## Re-score 04:50 (M481, sprites-M481)

Prod, box browser, 1280x800 with the page's REAL desktop CSS (ArcadeCabinet's `@media (hover: hover) and (pointer: fine)`
body copied out of the page and applied, as `scripts/m462-cabinet-check.mts` does; logged `desktopCss=true` on every
cabinet) + the catalog at 390x844. Shots + contact sheet: `docs/looks/m481-2026-12-06/`, made by
`scripts/m481-lineup-rescore.mts`. Every page 200, 0 page errors. Landed since 00:45: M462 (registry accents, lit
marquee, brighter hall), M468 (catalog legibility + art brightness + blurred hall-bg, Ward/Voranyx fit), M464/M470/M477
(Rekindle, Vault, Lucernyx title cards), M472/M475 (Atherdash sky, Updraft scene), M473 (desktop side panel), M478.

| Game | 00:45 | 04:50 | Why |
|---|---|---|---|
| Catalog (1280) | 3 | 4 | Taglines, PLAY and the star now read; art brightness evened out; hall-bg blurred. Still one empty "next game" slot. |
| Catalog (390) | 3 | 4 | Same fixes in one column; cards read cleanly. |
| Mana'nana | 3 | 3 | Unchanged: still not a cabinet (Alex's call, excluded). |
| Rekindle | 2 | 4 | Real title card over the lit machine scene, amber marquee + START. The side panel holds only SND: a dead column. |
| Ward | 4 | 4 | Fits now, ice marquee. The only keyboard cabinet with no desktop key plate (fixed below); footer copy says "tap the sky" (@lark). |
| Updraft | 2 | 4 | The light-column scene fixed the black screen; pink START. Hint under START was unreadable (fixed below). |
| Seedfall | 3 | 3 | Mint cabinet reads; edge beam + muddy scene unchanged (Seedfall look/feel = Alex's call). |
| Voranyx | 4 | 4 | Fits, orange cabinet; title block still busy (4 lines + legend + skins row). |
| Driftling | 4 | 4 | Lively scene, teal cabinet; copy still says "touch and drag" / "drag the stick" (@lark pending). |
| Squall | 4 | 4 | Violet cabinet + storm; fine. |
| Dewdrop | 4 | 4 | Indigo cabinet, strong maze; copy over the Dewbear art looks busy but measures fine (tagline 6.7:1). Hint under START was unreadable (fixed below). |
| Vault | 2 | 4 | Title card over the crossing scene, gold START. Top 40% of the screen is empty dark (world M480 is in vault/**). |
| Atherdash | 4 | 5 | Sky + rings fill the old empty top third; red cabinet; best screen in the lineup now. |
| Lucernyx (back-room) | 2 | 4 | Title card with the lantern; real tab title. |
| Gravitar (back-room) | 2 | 3 | In the cabinet now (gold housing, marquee, MENU). Tab title still "Ather: an open world" (play's M479 files). |

Cross-cutting now: every cabinet has its own lit marquee + accent, the hall reads around the housing, and every
public game opens on a title card. What still hurts on EVERY cabinet: (a) the START hint line ("or press Enter",
"then tap to fly") was rgba(accent, 0.5) at 9 px and near-invisible on the pink/red/amber cabinets; (b) the M473 side
panel is mostly empty below the key plate (a dark column ~60% of the housing height); (c) inactive mode chips
("daily #340") at /55 sit dim (in-screen cyan, part of the accent-unification call, excluded).

Measured before building (`scripts/m481-readability-check.mts`: contrast against the p90 background behind the text,
read with the text hidden): every START hint failed, 1.59 (Updraft) to 3.70 (Seedfall); Dewdrop's tagline/best line
PASSED at 6.7/10.2 (the eye was wrong: the art behind is busy, not bright), so Dewdrop drops back to 4 and gets no fix;
key-plate labels pass at ~4.65; Ward is the one keyboard cabinet with NO desktop key plate.

Fixes built (M481, S): **1. START hint legible** (`src/app/_components/ArcadeStart.tsx`: accent at 0.9 + a dark halo,
every cabinet at once). **2. Ward desktop key plate** (`ArcadeKeyPlate` exported from
`src/app/_components/ArcadeControls.tsx`, same markup the other cabinets render; Ward shows `click · bloom` +
`Esc / P · pause`, words already in the lineup; desktop only, 390 unchanged).

Next candidates: the empty side-panel column (a layout call: fill it with the game's key art / best list, or let the
screen take the width back); Vault's empty top band (after M480); Gravitar `layout.tsx` metadata; Voranyx title block.
