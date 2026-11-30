// SIGNED LINES, WORD FOR WORD: athernyx CANON/game/shimmer-lines-batch-2026-11-30b.md (Alex 11-30, all MAIN).
// Item 1 (World Builder tab + hint), item 2 (Grilled Rinn with Nightbead), item 3 (M315 planning menu P3/P4/P9/P10).
// lines-batch-30b.test.ts diffs every one against the canon file. Pure data: no React, no three.

/** Z4 the ZoneBuilder parts tab for the wall-top group */
export const ZB_ROOFS_TAB = 'Roofs + ceilings'
/** Z7 the ZoneBuilder hint tail while the ghost is anchored */
export const ZB_ANCHOR_HINT = ' · it lands flush on the outlined part'

/** 2. Grilled Rinn with Nightbead (its own entry; cooking.ts appends FEED) */
export const GRILLED_NIGHTBEAD_BLURB = 'Grilled Rinn with Aqual Sauce and a scatter of Nightbeads, sweet then tart. Water, and a little more bond.'
/** ★ G1's prepared variant (same file, G1: "If the grid's Mana ruling holds and Jin adds a Mana slot"), word for word: Nightbead =
 *  Mana (Magii #20554 RULED-AFK 074b3c2) and the dish now steeps a Mana slot (M112 dist-nightbead), so THIS is what ships. Lark's;
 *  the canon file says it still wants Alex's nod. */
export const GRILLED_NIGHTBEAD_MANA_BLURB = 'Grilled Rinn with Aqual Sauce and a scatter of Nightbeads, sweet then tart. Water, a touch of Mana, and a little more bond.'

/** P3 the picked-tool chip tooltip */
export const TOOL_CHIP_TITLE = 'Click to put the tool away'
/** P4 the Erase hint with nothing aimed */
export const ERASE_IDLE_HINT = 'Point at what you built and it lights up red · click takes it away · drag along walls for a run'
/** P9 a room taken down, some of it banked */
export const roomDownBanked = (name: string) => `${name} taken down. Its logs and everything in it are in your bag, and what did not fit is in the bank.`
/** P10 a room refused: bag and bank cannot hold it */
export const roomRefused = (name: string) => `Your bag and bank cannot hold everything in the ${name}. It stays standing.`
