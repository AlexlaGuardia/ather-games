// SIGNED LINES, WORD FOR WORD: athernyx CANON/game/shimmer-lines-batch-2026-11-30a.md (Alex 11-30, all MAIN; athernyx 6a0424f).
// Items 1-3 + 5 + the @lark-marker sweep T1-T8 + her bag-full fix. 4a/4b live in cooking.ts (play-M112s4).
// lines-batch-30a.test.ts diffs every one against the canon file. Pure data: no React, no three.

/** 1. Fuli Powder's bag line (open-world `fuli_powder` + legacy `mana_infusion` in sprites/items.ts) */
export const FULI_POWDER_BLURB = 'Fuli, ground ruby red, with a sharp little bite. It gives a dish Mana.'
/** 2. Shard Salt */
export const SHARD_SALT_BLURB = 'A Raw Mana Shard, ground to salt. Every kitchen recipe takes a pinch.'
/** 3. Shelfsmoke Glaze (`potent_earth_infusion`) */
export const SHELFSMOKE_GLAZE_BLURB = 'Dark gold, thick and smoky. A dish brushed with it tastes of Earth and a long, slow fire.'
/** 5. Options > Quality sub-line; `tier` is shown only while Auto is picked (null = left out). M310 12-01: second sentence =
 *  lark batch 2026-12-01a item 1 MAIN (UNSIGNED draft, built per Magii; swap on sign). High no longer adds grass. */
export const qualitySubLine = (tier: string | null) => `Auto picks for your machine${tier ? ` (now ${tier})` : ''}. High draws more trees and a longer view.`

/** T1 the blank sigil */
export const SIGIL_BLANK_BLURB = 'Blank, and waiting on a tune. Idris cuts the runes at the Enchant Temple.'
/** T2 / T3 / T3b the Spirit Bed tend toasts (T3 is shared with the owner's hasten) */
export const TEND_REFUSED = 'This bed is tended for today. Come back tomorrow.'
export const bloomedToast = (name: string) => `A new ${name} has bloomed.`
export const TENDED = 'Tended. It will bloom a little sooner.'
/** T4 the growing block's last line (the first three stay as built) */
export const tendAgainIn = (t: string) => `Tend again in about ${t}`
/** T5 forage on a full bag (the spot stays unpicked) */
export const forageBagFull = (fruit: string) => `Your bag is full. The ${fruit} will wait.`
/** T7 the Anemonyx's moment, and her bag-full toast (the offered comma-splice fix) */
export const ANEMONYX_GIFT = 'The Anemonyx bows. A Mana Seed comes down on the wind, to you.'
export const ANEMONYX_BAG_FULL = 'Your bag is full. Make room, and she will wait the day.'
/** T8 the Mana Seed's bag line */
export const SEED_BLURB_LINE = 'The Anemonyx let it go, already sure what it will be. Plant it in a Spirit Bed.'
