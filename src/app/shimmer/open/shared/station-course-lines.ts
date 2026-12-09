// ── VEYRA'S COURSE, the spine's act 1 lines (BETA M402 s1) ────────────────────────────────────────────────────────────
// ★ SIGNED by Alex 12-03 eve: CANON/game/shimmer-lines-batch-2026-12-03i.md (lark 12-03i, athernyx 08f25d8), WORD FOR WORD.
// Picks: every line MAIN except T4 = ALT. Scene boxes ride the talk bubble's italic line. `{time}` = the run's scored time
// (spine.ts › fmtTime). The '…' continue is the build's label (veyra-lines.ts uses the same), not the script.
// Test: shared/station-course-lines.test.ts reads the canon file.

export interface CourseLine { scene?: string; line: string }

// T1 station:course-intro (4 lines) RETIRED by the signed lark 12-05c (M432 game opening): shared/station-open-lines.ts
/** T1 [trigger: station:course-start] the Player crosses the start line, timer begins */
export const T1_START = "Clock's running."
/** T1 [trigger: station:course-bark] Player talks to Veyra mid-course, or idles at the start */
export const T1_BARK = "I'm not going to hold your hand. Go."

/** T2 Course finish, good result [trigger: station:course-done] */
export const T2_DONE = (time: string): readonly CourseLine[] => [
  { line: `${time}. Not bad.` },
  { scene: "She stamps something in the harbor book and doesn't say what.", line: "The berth's yours." },
]
/** T3 Course finish, poor time, retry [trigger: station:course-slow] (RULED G5: run again) */
export const T3_SLOW = (time: string): readonly CourseLine[] => [
  { line: `${time}. I've seen dockhands do it faster.` },
  { line: 'Again.' },
]
/** T3's choice, the Player's word (the script's `>` line) */
export const T3_AGAIN = 'Again.'
// ── M432 s6, lark 12-09a (e) SIGNED by Alex 12-09 (athernyx 2056657), MAIN, word for word. Alex's ruling: "Later." = free to leave:
// the course and the berth wait, and the quest line keeps 'Run the course.' (spine.ts › runLater). Test: lines-12-09a.test.ts
/** station:course-slow-choice, the Player's second word (the first is T3_AGAIN) */
export const T3_LATER = 'Later.'
/** station:course-later — the Player picks "> Later." */
export const COURSE_LATER = 'Later, then. Par will still be 0:45.'
/** station:counter-prompt — the Player stands at Veyra's counter in the Station (the build's `E · <label>` shape) */
export const COUNTER_PROMPT = 'E · Talk to Veyra'

/** T4 The marker line, ALT (Alex's pick) [trigger: station:marker] directly after T2; arms the quest marker */
export const T4_MARKER: readonly CourseLine[] = [
  { line: "Go see your grandfather. He's been meaning to show you something." },
  { line: "He'll be at the yard. Probably." },
]
/** T4 [trigger: station:marker-bark] Player talks to Veyra again before reaching the yard */
export const T4_BARK = 'Up the mountain road. Still here, are you?'

/** the talk's continue (build label, as veyra-lines.ts) */
export const COURSE_NEXT = '…'
