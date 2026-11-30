// SIGNED LINES, WORD FOR WORD: athernyx CANON/game/shimmer-lines-batch-2026-11-30c.md (Alex 11-30, all MAIN).
// Item 1 (the shop panel, M316), item 2 (Nightbead Jam blurb + toast, the amended 4b line), item 3 (the concert greets: wired in
// continent/concerts.ts, pinned there), item 4 (the album crystal's name, renamed Sorbz by batch 11-30d: M333). lines-batch-30c.test.ts diffs
// every one against the canon file. Pure data: no React, no three.

/** S3/S4/S5 card buttons */
export const buyN = (n: number) => `Buy ${n}`
export const sellN = (n: number) => `Sell ${n}`
/** S7 tile price + card line; `money` is the shop's own formatter (dewls or Marks) */
export const shortLabel = (money: string) => `${money} short`
/** S8 the empty side card */
export const SHOP_PICK = 'Pick something to see it up close.'
/** S10 the empty Sell tab */
export const SHOP_EMPTY_SELL = 'Nothing in your bag they buy.'

/** 2a Nightbead Jam blurb (its own entry; inventory.ts appends the house FEED sentence) */
export const NIGHTBEAD_JAM_BLURB = 'Nightbeads boiled down with a pinch of Shard Salt, dark and sweet. Mana, and a little more bond.'
/** 2b the toast after making a preserve */
export const preserveMadeToast = (name: string) => `${name}, set and cooling. Feed it to a garden spirit.`
/** 2d the signed 4b line, amended */
export const NIGHTBEAD_RAW_BLURB = 'Little gel sacs that burst sweet, then tart. Feed it to a spirit, or cook it into a dish.'

/** 4 the album item: the Song Crystal is RETIRED (Magii 3b012cd, Alex 11-30); lark 11-30d D1/D2 (SIGNED) renames it the SORBZ. On a tile
 *  or card: `Sorbz · <album>`; in a line: `a Sorbz`. The item, its Cradle and every line: shared/sorbz.ts (BETA M333). */
export { SORBZ } from '../shared/sorbz'
