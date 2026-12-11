// ── THE SPINE'S ACT 4: Rune Hold gate, Greg's Glade, THE SPLIT (BETA M402 s4) ─────────────────────────────────────────
// ★ SIGNED by Alex 12-03 eve: CANON/game/shimmer-lines-batch-2026-12-03i.md (lark 12-03i ACT 4, T11 = MAIN) and
// shimmer-lines-batch-2026-12-03k.md (4b.1 greg.t4.hub.open, MAIN), WORD FOR WORD. Ather side: no em dashes, label `Keeper`.
// Greg never names Kael (G6). Test: shared/spine.test.ts reads both canon files and diffs every line here.
// "Lead on." hands into the live Beat 1 hub (glade-tutorial-lines.ts greg.b1.*, the same signed lines 12-03k 4b.2-4b.4 salvages).

/** T11 [glade:arrive] */
export const T11_SCENE = 'The glade stops. The spirits stare. Greg, mid-sentence to Blue, turns round.'
export const T11 = ['Well. A keeper.', "This is a surprise, and I'm afraid it's no time to be discovering anything in these parts."] as const
/** [glade:where-bound] + the keeper's one answer */
export const WHERE_BOUND = 'Where were you bound?'
export const WHERE_ANSWER = 'Gale Haven.'
/** T12 [glade:galehaven]; its scene follows the second line */
// ★ lark 12-11a (SIGNED by Alex 12-11, ALL MAIN, athernyx 322f1eb): T12[1], T12_SCENE, TAKECARE_BARK, STAY_NO_LINE replace the 03i
// 'right there' / 'Past him' lines (the arch is ~175 m off, past the pond). Test: shared/lines-12-11a.test.ts diffs them vs the canon file.
export const T12 = ['Gale Haven. Good choice. Fine people to haggle with.', "If you know the way, my garden's gate is past the pond. Follow the glow."] as const
export const T12_SCENE = 'Far off, past the pond, an arch of stone and leaf glows. It hums.'
/** [glade:split] THE SPLIT: the first option is the main line */
export const SPLIT_MAIN = 'Take care.'
export const SPLIT_ASK = 'What is this place?'
/** T13 [glade:takecare] */
export const T13 = ['And you. Mind the road.', 'Blue says goodbye.'] as const
export const T13_SCENE = 'The arch brightens. Past it, the way on.'
/** [glade:takecare-bark] talking to Greg again before stepping through */
export const TAKECARE_BARK = "The gate's past the pond. Don't let me keep you."
/** T14 [glade:what-place]; its scene follows the third line */
export const T14 = ['Ah. This is the Ather.', 'It was a place where spirits roamed freely and were seen everywhere.', 'Something is amiss now. The Moglin settlements have been overrun by terrible creatures.'] as const
export const T14_SCENE = 'Greg looks at Blue, and Blue looks at the ground.'
/** [glade:stay] + its two answers */
export const STAY = 'If you insist on staying a bit longer, there are a few keepers I would like you to meet.'
export const STAY_YES = 'Lead on.'
export const STAY_NO = 'Another time.'
/** [glade:stay-no] rejoins T13 (the main line) */
export const STAY_NO_LINE = 'Of course. The gate is past the pond.'
/** ★ lark 12-11c (SIGNED by Alex 12-11, ALL MAIN, athernyx 020f6ec): Greg's NOT-DONE branch (a goodbye before the Ather ask,
 *  Spine.parted). (a) T13 plays with NO scene there (T13_SCENE stays the done-path line); (b) glade:stay-no after "Another time.";
 *  (c) the re-talk opener (seg 'again'). Nobody points at the gate. Test: shared/lines-12-11c.test.ts diffs them vs the canon file. */
export const T13_SCENE_PARTED: string | null = null
export const STAY_NO_PARTED = "Of course. There's more to tell when you're ready."
export const AGAIN_OPENER = 'Back again. Good. I never finished telling you.'
/** 12-03k 4b.1 [glade:lead] fires once, then the hub's choices (the live Beat 1: greg.b1.choice.a / .b) */
export const HUB_OPEN = 'Ask what you like, Keeper. I will answer what I can.'

/** the Rune Hold gate's prompt on the continent (functional UI label, @lark: no signed gate line yet) */
export const GATE_PROMPT = 'Step through the gate'
