// ── BRIGHTSTEAD'S TOWER, the spine's act 5 lines (BETA M402 s5) ──────────────────────────────────────────────────────────
// ★ SIGNED by Alex 12-03 eve: CANON/game/shimmer-lines-batch-2026-12-03k.md (lark 12-03k) › ACT 5, WORD FOR WORD, every line
// MAIN. Guards held by the script: no "champion" on screen (Greg says "the big one"), no "gate". Test:
// shared/spine-champion.test.ts reads the canon file and diffs every id.

/** 5.1 [trigger: talk to Greg once the tour is done; fires once] the ask, in order (the scene box stands before greg.b2.ask.5) */
export const CHAMP_LINES: Readonly<Record<string, string>> = {
  'greg.b2.ask.1': 'Now then. You have met everybody. Good.',
  'greg.b2.ask.2': 'I have a favour to ask, and it may be a little dangerous.',
  'greg.t5.ask.3': 'Brightstead is a Moglin city, tall and shining. There are three towers in its first zone.',
  'greg.t5.ask.4': 'The big one holds one of them. Find it, climb it, and put the big one down.',
  'greg.t5.ask.5': 'I am too old and too slow for a tower.',
  'greg.b2.ask.5': 'Lucky you came armed. I would not have said that once.',
  'greg.t5.ask.6': 'Brightstead is on your map now.',
  /** [after > I'll go.] */
  'greg.b2.go': 'Thank you, Keeper. Blue and I will be right here.',
  /** [after > Not yet.] */
  'greg.b2.wait': 'No rush. Find me when you are ready.',
  /** 5.3 [talk to Greg while the quest is open] */
  'greg.t5.bark.open': 'Go on, Keeper. Brightstead is waiting on you.',
  /** 5.4 [talk to Greg after zone:cleared; fires once] */
  'greg.t5.back.1': 'You did it. I could tell by the way Blue stood up.',
  'greg.t5.back.2': 'Now then. I think it is time you had ground of your own.',
}
export const ASK_SCRIPT = ['greg.b2.ask.1', 'greg.b2.ask.2', 'greg.t5.ask.3', 'greg.t5.ask.4', 'greg.t5.ask.5', 'greg.b2.ask.5', 'greg.t5.ask.6'] as const
export const BACK_SCRIPT = ['greg.t5.back.1', 'greg.t5.back.2'] as const
/** the scene box (salvaged greg.b2.ask.4 scene, 11-22) shown with greg.b2.ask.5 */
export const ASK_SCENE = "Greg's eyes go to the sidearm at the keeper's side, and stay there a moment."
export const ASK_SCENE_AT = ASK_SCRIPT.indexOf('greg.b2.ask.5')
/** the two answers on greg.t5.ask.6 */
export const CHOICE_GO = "I'll go."
export const CHOICE_WAIT = 'Not yet.'
/** [trigger: map:unlock-brightstead | the ask is heard; fires with .go or .wait] */
export const MAP_BRIGHTSTEAD = 'Map updated. Brightstead.'
/** 5.2 quest log */
export const QUEST_FIND = 'Find the tower the big one holds.'
export const QUEST_CLIMB = 'Climb to the top.'
export const QUEST_DEFEAT = 'Defeat the big one.'
export const QUEST_BACK = 'Go back to Greg at the Glade.'
/** lark 12-04a quest.t5.title, SIGNED MAIN (athernyx 8b95b77): act 5's quest title (the compass mark's name while the spine guides act 5) */
export const QUEST_T5_TITLE = 'Climb Brightstead'
/** 5.4 [trigger: zone:cleared | the big one falls; HUD toast, once] */
export const ZONE_CLEARED = 'Zone cleared'
export const GROUND_CLEAR = 'This ground is clear.'
