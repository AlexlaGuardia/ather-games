# M563 dev tools audit, 2026-12-11 (sprites lane, read-only)

Walked on prod (https://ather.games) as the owner, box browser, 1280x800, with 1920x1080 spot checks on the six
heaviest. Walker: `scripts/m563-dev-tools-walk.mts`. Every non-GET request to the site was ABORTED, so nothing was
saved (it caught two tries: the Look review's `Later`/`Kill` and Game sounds' vote, both one-click saves). Fresh browser
context, Alex's storage untouched. Raw numbers per page: `docs/looks/m563-2026-12-11/walk-*.json`; a shot of every
walked page sits next to them.

## Top 5: the fixes that would most stop Alex hitting walls

1. **Kill the dead `Deploy to Game` button** (hub header on every pixel-era tab + Ctrl-K "Deploy to Game"). It POSTs
   `/shimmer/deploy`, a route that no longer exists: the click can only fail. Shipping is `coord build`. S.
2. **Retire the pixel-era hub tabs** (Craft: Tools / Alchemy / Farming / Resources / Items, Sim: Skills / Mana /
   Day-Night, Spirits: Moves / Evolution). Seven last touched 2026-06-13; they save to `save-map` (pixel tile/TS files)
   and four of their data sources are not read by the open world at all (farming, evolution-config, Mana, Day/Night).
   Items scrolls sideways at 1280 (catalog cut off). Removing them leaves the hub = World + Spirits (Gallery, Fair,
   Animate), which is what Alex actually uses. M (removal + DEV_ARCHIVE rows), Alex picks.
3. **Fold the duplicates**: Animate exists twice (hub `?mode=anim` and `/shimmer/dev/anim`, same `AnimEditor`; the hub
   version drops the hub's own nav, so you land in it with only "<- Shimmer Dev"); Moves exists twice with DIFFERENT
   tools (hub `Moves` = old MovesEditor -> `save-map`; `/shimmer/dev/move-bench` = the live Move Workbench ->
   `move-fx.json`). A tester cannot tell which one the game reads. Keep the route versions, drop the hub copies. S.
4. **Make tuner saves stick across devices**: Hands Tuner, Gun Tuner and Keeper Body save "to this browser" only, then
   "Copy values and paste them to Jin". This is the single biggest source of "needs a new fix": a tune made on one
   machine is gone on the next and needs an agent round trip. One owner route per tuner (pattern: save-moves). M-L.
5. **Creative mode at 1280**: the 3D Fly view was still black 6 s after load at 1280 (the 1920 run drew fine), and the
   panel holds `PUBLISH TO PLAYERS` + History below the fold. It also shows "saved 96 h ago · unpublished changes" on
   The Wilds: a 4-day-old unpublished draft Alex may not know is there. Fix = a sticky Publish strip with the draft age
   in red past 24 h; re-check the black view on the EliteDesk (not the box: it renders the Wilds). S-M.

## Ranked table

| # | Tool (URL / key) | Problem | Severity | Fix | Fold / remove |
|---|---|---|---|---|---|
| 1 | Hub header `Deploy to Game` + Ctrl-K "Deploy to Game" | POSTs `/shimmer/deploy`, route gone (code-confirmed, not clicked) -> dead button | broken | S | remove |
| 2 | Hub `?mode=items` (Item Dev, 32x32 icon pixel editor) | page scrolls 136 px sideways at 1280, catalog cut off right; pixel-era art tool on the live hub | broken | S (or remove) | remove candidate (pixel era, last 08-12) |
| 3 | Creative mode `?mode=terrain` (keys 1-14, B in Build) | 1280: Fly view black at 6 s (1920 OK, unverified on 1280); Publish + History below the fold; 96 h old unpublished draft shown only as small grey text | clunky / possibly broken | S-M | keep (core tool) |
| 4 | `/shimmer/dev/blueprints` Settlement Worktable | 4 console 404s every load (`house-blueprints?id=trade-*`): it asks without `&soft=1`, which the route offers for exactly this | broken (noise) | S | keep |
| 5 | Hands / Guns / Keeper Body tuners | saves live in localStorage only; hand-off = "copy to Jin" | clunky (top wall) | M-L | keep |
| 6 | Hub `?mode=anim` vs `/shimmer/dev/anim` | same AnimEditor twice; hub version loses the hub nav; pose number boxes (x 211-265) run under the 3D view's left edge at 1280 | overlap + clipped | S | FOLD: keep the route, hub tab links to it |
| 7 | Hub `?mode=moves` vs `/shimmer/dev/move-bench` | two different move tools, only the Workbench feeds the game (`move-fx.json`) | overlap (confusing) | S | REMOVE hub Moves |
| 8 | Look review `/shimmer/dev/looks` | Keep / Fix / Later / Kill save on one click, no undo, no confirm on Kill; `?` help buttons are 2x12 px | clunky / risky | S | keep |
| 9 | Game sounds `/shimmer/dev/sounds` | one 62,000 px page, 7,054 controls, 3,846 unlabeled buttons; vote = one-click save | clunky | M (paginate / collapse by area) | fold its table out of Assets (row 10) |
| 10 | Asset ledger `/shimmer/dev/assets` | repeats the whole Game sounds table under "Audio"; 475 unlabeled buttons | overlap | S | FOLD: link to Sounds instead |
| 11 | Hub Craft + Sim tabs (Tools, Alchemy, Farming, Resources, Skills, Mana, Day/Night) + Spirits Evolution | pixel era, 7 untouched since 06-13, save to `save-map`; farming / evolution-config / Mana / Day-Night outputs not imported by the open world (Tools, Skills still are) | unused / stale | M | REMOVE candidates (Alex picks; Tools + Skills data still read) |
| 12 | Moglin looks / Friends / Greg blue (`/shimmer/dev/moglin-looks`, `friends`, `greg-blue`) | full-screen look-glasses with no title and no controls (11-29 one-off A/B shots) | stale | S | FOLD into one "Look glasses" page or REMOVE once ruled |
| 13 | Keeper Body bench | "Doll vs Rayman (11-17)" tab = a settled A/B still on the page | stale | S | remove the tab |
| 14 | Options > Dev > "Choose a birth rune · voxel" (`/shimmer/play3d/birth`) | label says voxel (era removed M214); the page itself: neighbour runes' ghost names ("Life", "Enchant") show through the description text at 1280 and 1920 | clunky | S | relabel; keep page |
| 15 | K = ground-look cycle (open/ather + continent) | a dev A/B hotkey NOT owner-gated: any player can flip the ground look (stored in their localStorage) | leak | S | gate to owner or remove |
| 16 | Spirit Gallery `?mode=spirits` | INSPECTOR column (290 px) shows "No details available"; Size slider + Copy/Reset below the fold at 1280 | clunky | S | collapse the empty inspector |
| 17 | Nolmir dev `/nolmir/dev` | 404 `/nolmir/sprites/shutter.png` | broken (asset) | S | other game, untouched since 09-02 |
| 18 | Vault dev, Nolmir dev, SFX lab | other games, untouched since 2026-09-02 | stale | - | REMOVE candidates if those games are parked |
| 19 | Evolution tab | `x` delete buttons 5x15 px, `+ mod` 27x14 | clunky | S | goes with row 11 |

No page threw a JS error and none scrolled sideways except Items. "Dead" clicks the walker logged on 3D pages (Side /
Behind / Hip / Aim / Sheet...) change only the canvas, so they are NOT counted as dead buttons above.

## Inventory

**Hub `/shimmer/dev`** (index "Live tools" + Ctrl-K palette + `DevBack` on every route), tabs `?mode=`:
World: Creative mode (`terrain`, also `?mode=creative|builder`); Spirits: Gallery, Fair events, Animate, Moves,
Evolution; Craft: Tools, Alchemy, Farming, Resources, Items; Sim: Skills, Mana, Day/Night.

**Routes** (registered in `templates/dev-pages.ts`; last touched): blueprints Settlement Worktable (11-20), folk Folk
Bench (12-11), sky (11-14), keeper-body (12-11), moglins (11-29), moglin-looks (11-29), friends (11-29), greg-blue
(11-29), hands Hands Tuner (12-11), anim (11-29), move-bench Move Workbench (11-29), sounds (12-07), looks Look review
(12-02), assets Asset ledger (11-30), guns Gun Tuner (12-09), gun-kit (12-04), enemies (12-03),
`/shimmer/play3d/birth` (12-10), `/vault/dev`, `/nolmir/dev`, `/nolmir/sfx-lab` (all 09-02).

**In-game owner tools (inventoried from code, NOT walked: walking them means loading Alex's live plot)**:
Options (O / Esc) > Dev tab: Ather tune mode link (`?tune=1`: `]` skips days, `[` wipes the spread, V third person),
continent link, Dev hub link, birth-rune link, Forget birth, Seed grant, Gun grant (lend / take back), Reset Wilds
(owner API), Spine timeline. Workshop build bar: owner-only `blueprint` tool. Spirit panels: AwakenDev "Force" (owner,
bloomed pot). Continent: own-all shipyards flag, G garage. Perf gauge (owner). The old play3d "B map editor" is gone
with the play3d era (M214, DEV_ARCHIVE.md); B now lives inside Creative mode's place mode.

## Not walked / unverified
- In-world owner tools above (Alex's live save; the Wilds may not render in the box browser).
- Editors' inner actions beyond tab-ish buttons (sliders, painting, place mode) were not driven; save paths were
  read from code, never exercised.
- Creative mode 1280 black view: one reading at 6 s on swiftshader. Note: that tab draws the Wilds terrain; it ran
  twice on the box (1280, 1920) before I caught it. Box held; the re-check belongs on the EliteDesk.
