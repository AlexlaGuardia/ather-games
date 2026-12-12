// ── GREG WALKS THE NEWBORN TO BONN: the lines (BETA M554; lark 12-11j, SIGNED by Alex 12-11 ALL MAIN, athernyx 102c57f) ──────
// /root/athernyx/CANON/game/shimmer-lines-batch-2026-12-11j.md; walk-1 + walk-2 from lark 12-11l (SIGNED ALL MAIN 12-11, athernyx
// dec7787, shimmer-lines-batch-2026-12-11l.md). Word for word; greg-walk.test.ts reads both canon files.
// The two scene notes (walk start: Greg sets off; handoff: he steps aside) are staging: Greg's rig does them, nothing prints.

export type WalkTrigger = 'walk-1' | 'walk-2' | 'walk-3' | 'walk-4' | 'walk-wait' | 'walk-wait2' | 'walk-handoff'

/** each trigger's MAIN lines, in order (Greg speaks every one) */
export const WALK_LINES: Readonly<Record<WalkTrigger, readonly string[]>> = {
  'walk-1': ['Now then. Ground like this could be yours one day.', 'Not today. Keep it in mind.'],   // lark 12-11l (replaces 12-11j)
  'walk-2': ['A keeper gets a book, in time.', 'Every spirit you meet fills a page.'],   // lark 12-11l (replaces 12-11j)
  'walk-3': ['Past here is the mist. The ground under it is for sale.', 'I take grey matter, and the Hollows leave it about.'],
  'walk-4': ["And here's Bonn's garden. She'll see you right."],
  'walk-wait': ['Wait up, now. This way.'],
  'walk-wait2': ["No hurry. I'll wait."],
  'walk-handoff': ["Bonn, here's a new keeper. Look after them for me."],
}
/** the speaker's name on the message line (the name the quest line and his talk plate use, M553 N1) */
export const WALK_SPEAKER = 'Greg'

// ── lark 12-12e (SIGNED by Alex 12-12 ALL MAIN, athernyx 15493da; M510 walk 9 N2), shimmer-lines-batch-2026-12-12e.md ──────
/** glade:walk-setoff: Greg's line the moment he moves off (once a walk, at his real set-off: after the pack tour if it holds him) */
export const WALK_SETOFF = "Bonn's this way. Come along."
/** quest.walk.follow: the QUEST tracker from his set-off through the stops, back to 'Talk to Bonn.' at the handoff (the HUD draws
 *  the line without 'QUEST: ', as every tracker line) */
export const WALK_FOLLOW_QUEST = 'Follow Greg.'
