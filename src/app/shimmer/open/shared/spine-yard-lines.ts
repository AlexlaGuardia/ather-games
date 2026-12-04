// ── KAEL'S SHIPYARD, the spine's act 2 lines (BETA M402 s2) ───────────────────────────────────────────────────────────
// ★ SIGNED by Alex 12-03 eve: CANON/game/shimmer-lines-batch-2026-12-03i.md (lark 12-03i, athernyx 08f25d8), WORD FOR WORD,
// every line MAIN. Rulings athernyx 45a85bc / af389ff: Kael wrote the note before he left; it sits in his yard's mailbox (mortal
// mail = Station post) and REPLACES both 11-22 papers (no second paper in any yard text). Scene boxes go through spine.ts ›
// sceneFor (the keeper's chosen name for 'the Player'). Test: shared/spine.test.ts reads the canon file.
import type { Delivery } from './mailbox'

/** T5 [trigger: yard:arrive] the Player first enters the shipyard; Kael is not there */
export const T5_SCENE = 'Tools laid out on a bench. The ship sits in the slip, and the ship is in pieces.'
export const T5_NARRATION = 'Nobody home. He comes and goes.'
/** T5 [trigger: yard:quest-look] */
export const T5_QUEST = 'Look around the yard.'

/** T6 [trigger: yard:mailbox-prompt] the Player nears the mailbox */
export const T6_PROMPT = "Mailbox. Something's in it."
/** T6 [trigger: yard:mailbox-open] first open */
export const T6_SCENE = 'A charred rifle, a ring of keys, and a folded note with a name on it in a square hand.'
export const T6_RIFLE = "Kael's Charred Rifle"
export const T6_KEYS = 'Courser keys'
export const T6_NOTE = "A note, in Kael's hand."

/** T7 Kael's note (MAIN; the ALT is retired). Paragraphs, then the signature. */
export const T7_NOTE: readonly string[] = [
  "If you're reading this, I'm not back yet.",
  'Heard something at the Fallen Cap. Something out there. I went to look.',
  "The ship's a mess. It's yours, with the rifle and the Courser. She pulls left.",
  'Veyra will ask where. Tell her you don\'t know.',
]
export const T7_SIGN = '— Kael'
/** T7 item description (inventory) */
export const T7_DESC = 'A note from Kael. He left it in the mailbox.'
/** T7 [trigger: yard:note-read] after the note closes */
export const T7_QUEST = "Kael's gone. Find out what's wrong with the ship."

/** T8 [trigger: yard:ship-highlight] */
export const T8_PROMPT = 'The ship. Take a look.'
/** T8 [trigger: yard:ship-inspect] once */
export const T8_SCENE = 'Burnt plates, a cracked hull, a gap where a part should sit.'
export const T8_NARRATION = "It's not going anywhere like this."
/** T8 [trigger: yard:quest-return] */
export const T8_QUEST = 'Take the Courser back to Veyra. Tell her.'
/** T8 [trigger: yard:courser-prompt] (act 3's driving slice) */
export const T8_COURSER = 'Your Courser. Keys are in your pack.'

/** the courser keys' item id (s2: no key item existed; a plain bag item, stack 1) */
export const COURSER_KEYS = 'courser_keys'
/** the mailbox's three, in T6's order. Keys are the dedupe keys (deliver is idempotent per key: a re-run never doubles them). */
export const MAIL_RIFLE = 'spine:kael-rifle', MAIL_KEYS = 'spine:courser-keys', MAIL_NOTE = 'spine:kael-note'
export const YARD_MAIL: readonly Delivery[] = [
  { key: MAIL_RIFLE, title: T6_RIFLE, attach: [{ id: 'charred-rifle', n: 1 }] },
  { key: MAIL_KEYS, title: T6_KEYS, attach: [{ id: COURSER_KEYS, n: 1 }] },
  { key: MAIL_NOTE, title: T6_NOTE, body: [...T7_NOTE, T7_SIGN].join('\n\n') },
]
