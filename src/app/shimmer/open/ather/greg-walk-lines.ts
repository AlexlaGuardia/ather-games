// ── GREG WALKS THE NEWBORN TO BONN: the lines (BETA M554; lark 12-11j, SIGNED by Alex 12-11 ALL MAIN, athernyx 102c57f) ──────
// /root/athernyx/CANON/game/shimmer-lines-batch-2026-12-11j.md. Word for word; greg-walk-lines.test.ts reads the canon file.
// The two scene notes (walk start: Greg sets off; handoff: he steps aside) are staging: Greg's rig does them, nothing prints.

export type WalkTrigger = 'walk-1' | 'walk-2' | 'walk-3' | 'walk-4' | 'walk-wait' | 'walk-wait2' | 'walk-handoff'

/** each trigger's MAIN lines, in order (Greg speaks every one) */
export const WALK_LINES: Readonly<Record<WalkTrigger, readonly string[]>> = {
  'walk-1': ['Now then. This ground is yours.', 'Not much yet, but it will take whatever you plant.'],
  'walk-2': ['That book on the stand is your grimoire.', 'Go and meet a spirit, and it will have a page for them.'],
  'walk-3': ['Past here is the mist. The ground under it is for sale.', 'I take grey matter, and the Hollows leave it about.'],
  'walk-4': ["And here's Bonn's garden. She'll see you right."],
  'walk-wait': ['Wait up, now. This way.'],
  'walk-wait2': ["No hurry. I'll wait."],
  'walk-handoff': ["Bonn, here's a new keeper. Look after them for me."],
}
/** the speaker's name on the message line (the name the quest line and his talk plate use, M553 N1) */
export const WALK_SPEAKER = 'Greg'
