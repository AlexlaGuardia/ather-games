// ── THE TUTORIAL SPINE (BETA M402, Alex 12-03; plan docs/plans/tutorial-spine-2026-12-03.md) ─────────────────────────
// ONE progress record for the whole spine: acts 1-7 as named steps, walked strictly in order (no skipping). PURE: the store
// (spine-store.ts) owns storage, the flag and the quest marker; each act slice moves the spine only through these rules.
//   1 course    Veyra's Travelers Station: the timed + scored course (THIS slice, s1)
//   2 yard      DRIVE to Kael's shipyard (M522: the Courser waits at the Station, Veyra's pass hands the keys): the mailbox (M405), Kael's note, the broken ship (s2)
//   3 courser   drive the Courser back to the Station; Veyra sends the keeper to the Rune Hold gate
//   4 gate      Rune Hold gate -> Greg's Glade (the split)
//   5 champion  Greg sends the keeper to Brightstead's champion
//   6 fold      Greg folds the keeper's garden
//   7 atc       visit the ATC garden (Lingston)
// ★ Behind the flag only (?spine=1 / the owner toggle, spine-store.ts): with it off nothing here is read and the live tutorial
//   is untouched. RULED G5 (Alex 12-03): a course run over par = RUN IT AGAIN; act 1 holds until a run beats par.

import { ACT1_QUEST_COURSE, ACT1_QUEST_COUNTER } from './act1-quest-lines'   // M432 s5 F4, words lark 12-09a (s6)
import { ACT2_QUEST_DRIVE } from './act2-courser-lines'   // BETA M522 (lark 12-09c): 'Drive to the yard.' replaces M521's 'Go to the yard.'
import { T5_QUEST, T7_QUEST, T8_QUEST } from './spine-yard-lines'
import { QUEST_BACK, QUEST_CLIMB, QUEST_DEFEAT, QUEST_FIND } from './spine-champion-lines'
import { ACT4_QUEST_HOLLIS, ACT4_QUEST_GATE, ACT4_QUEST_GREG } from './act4-hollis-lines'   // M523 s3 (lark 12-10a F3, signed)

export const SPINE_KEY = 'open.spine.v1'
export const ACTS = ['course', 'yard', 'courser', 'gate', 'champion', 'fold', 'atc'] as const
export type ActName = typeof ACTS[number]
export type Act = 1 | 2 | 3 | 4 | 5 | 6 | 7
export const actName = (a: Act): ActName => ACTS[a - 1]

/** a course run's verdict, waiting at Veyra's desk: 'slow' = T3 (run again), 'pass' = T2 + T4 (act 2) */
export type Verdict = 'slow' | 'pass'

export interface Spine {
  v: 1
  act: Act
  /** the spine walked to its end (act 7 closed) */
  done: boolean
  /** act 1: T1 heard (Veyra's intro at the desk) */
  intro: boolean
  /** act 1: runs finished, best scored time (s), the last run (s), the verdict owed at the desk (null = none) */
  runs: number
  best: number | null
  last: number | null
  verdict: Verdict | null
  /** act 2 (s2): the yard reached (T5, the mailbox filled), Kael's note read (T7), the broken ship inspected (T8 = the act's end) */
  arrived: boolean
  noteRead: boolean
  inspected: boolean
  /** act 3 (s3): the keeper DROVE the Courser back to the Station (keys in the pack); Gale Haven uncovered on the map (T10 heard) */
  drove: boolean
  galeHaven: boolean
  /** act 3 (M402 s3b, ruling athernyx 8b95b77): the keeper's OWN courser, the one the keys open (not Kael's). Given once, the
   *  first time act 3 runs, parked by Kael's yard gate; where it stands parked (moved each time the keeper gets out in act 3).
   *  null = not given yet. Kept for good: the save says the courser is theirs. */
  courser: CourserSpot | null
  /** act 6 (s6): Greg's starter gifts handed at the fold (draughts, the bundle, the alchemy basics: once); his talk heard to its
   *  close (greg.t6.close, then act 7's by-the-way); the garden pieces reached in turn (0 = the planning table next, 1 = the
   *  grimoire tablet, 2 = the spirit planters, 3 = all three = act 6's end) */
  gifted: boolean
  told: boolean
  piece: number
  /** act 4 (s4): the keeper stepped through the Rune Hold gate into the Glade (the keeper's blood opens it: T11 owed); THE SPLIT
   *  answered at Greg: 'main' = "Take care." (or "Another time.": on to Gale Haven through Greg's garden gate), 'tour' = "Lead on."
   *  (Greg's hub, then the folk: the live Beat 1 + tour carry it) */
  glade: boolean
  split: Split | null
  /** BETA M549 (Alex 12-11 playtest, plan OK'd 05:52): the keeper said goodbye at THE SPLIT ("Take care.", or "Another time." after
   *  the ask) before the tour. Greg is NOT done: the split stays open (null), the marker + quest line go back to Greg ('Talk to
   *  Greg.'), a re-talk re-offers the Ather ask. 'main' is never committed any more: its leg (Gale Haven) was never built, so it
   *  stranded the keeper (act 4 only closes on the tour, spine-champion.ts champEnter). A save from before with split 'main' loads
   *  as parted. */
  parted: boolean
  /** BETA M523 F4 (Magii RULED-AFK athernyx 41acff3, signed bark 'Hollis. Then the gate.' 03i:139): act 4 asks Hollis FIRST, at
   *  his manatech shop (the keeper opened his talk), then the gate. Only the marker's order: the gate itself never refuses. */
  hollis: boolean
  /** act 5 (s5, Brightstead's tower): Greg's ask heard (the map opens Brightstead), the tower's door reached, the roof reached,
   *  the big one on the roof FELL (= act 5's end); `back` = act 6: Greg's greg.t5.back.1-2 heard (once, before the fold) */
  asked: boolean
  found: boolean
  climbed: boolean
  felled: boolean
  back: boolean
  /** act 7 (s7b): Wend's first-sale line heard (the keeper's first sale at the Exchange closed; once) */
  sold: boolean
}
export type Split = 'main' | 'tour'
export interface CourserSpot { x: number; z: number; yaw: number }

export const freshSpine = (): Spine => ({ v: 1, act: 1, done: false, intro: false, runs: 0, best: null, last: null, verdict: null, arrived: false, noteRead: false, inspected: false, drove: false, galeHaven: false, courser: null, gifted: false, told: false, piece: 0, glade: false, split: null, parted: false, hollis: false, asked: false, found: false, climbed: false, felled: false, back: false, sold: false })

export function parseSpine(v: unknown): Spine | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Partial<Spine>
  if (o.v !== 1 || typeof o.act !== 'number' || o.act < 1 || o.act > 7 || !Number.isInteger(o.act)) return null
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null)
  return {
    v: 1, act: o.act as Act, done: o.done === true, intro: o.intro === true,
    runs: num(o.runs) ?? 0, best: num(o.best), last: num(o.last),
    verdict: o.verdict === 'slow' || o.verdict === 'pass' ? o.verdict : null,
    arrived: o.arrived === true, noteRead: o.noteRead === true, inspected: o.inspected === true,
    drove: o.drove === true, galeHaven: o.galeHaven === true, courser: parseCourserSpot(o.courser),
    gifted: o.gifted === true, told: o.told === true, piece: Math.max(0, Math.min(PIECES.length, Math.floor(num(o.piece) ?? 0))),
    glade: o.glade === true, split: o.split === 'tour' ? 'tour' : null, parted: o.parted === true || o.split === 'main', hollis: o.hollis === true,   // M549: an old 'main' = parted
    asked: o.asked === true, found: o.found === true, climbed: o.climbed === true, felled: o.felled === true, back: o.back === true,
    sold: o.sold === true,
  }
}

// ── act 1: the course ────────────────────────────────────────────────────────────────────────────────────────────────
/** par (s, scored time). Jin's graybox number for the M431 v2 loop (station-course.ts: ~109 m of path, 9 plates): a clean
 *  run is ~30-35 s. Alex's call. (s1's slalom was 32.) */
export const COURSE_PAR = 45
/** seconds added per target left standing at the finish (the "scored" half of timed + scored) */
export const MISS_PENALTY = 5
export const scoredTime = (raw: number, missed: number) => Math.round((raw + MISS_PENALTY * Math.max(0, missed)) * 10) / 10
/** `{time}` in Veyra's lines: m:ss.s (build format; @lark) */
export function fmtTime(s: number): string {
  const t = Math.max(0, Math.round(s * 10) / 10), m = Math.floor(t / 60), r = t - m * 60
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`
}

/** the par as the finish line shows it: m:ss (lark 12-03 build labels, SIGNED athernyx 96224c1) */
export function fmtPar(s: number): string {
  const t = Math.max(0, Math.round(s)), m = Math.floor(t / 60), r = t - m * 60
  return `${m}:${r < 10 ? '0' : ''}${r}`
}

/** T1 heard at the desk: the course opens */
export const heardIntro = (s: Spine): Spine => (s.act !== 1 || s.intro ? s : { ...s, intro: true })
/** may a run start? act 1, intro heard, no verdict waiting at the desk */
export const courseOpen = (s: Spine) => s.act === 1 && s.intro && s.verdict === null
/** a run crossed the finish: over par = 'slow' (stays in act 1), at or under par = 'pass'. Ignored unless a run could start. */
export function finishRun(s: Spine, scored: number): Spine {
  if (!courseOpen(s)) return s
  return { ...s, runs: s.runs + 1, last: scored, best: s.best === null ? scored : Math.min(s.best, scored), verdict: scored <= COURSE_PAR ? 'pass' : 'slow' }
}
/** T3's "> Again.": the slow verdict is heard, the course opens again (still act 1) */
export const runAgain = (s: Spine): Spine => (s.act === 1 && s.verdict === 'slow' ? { ...s, verdict: null } : s)
/** M432 s6 (lark 12-09a (e), Alex's ruling): "> Later." = free to leave: the slow verdict is heard the same way, the course and the
 *  berth wait (still act 1, the course open), and the quest line goes back to 'Run the course.' */
export const runLater = (s: Spine): Spine => runAgain(s)
/** M432 s7 (hub 12-09): leaving Veyra's slow-verdict talk without an answer (Esc, or off foot) counts as "> Later.": the same
 *  spine step (runLater) and the page says her course-later line. null = leaving this talk changes nothing. `end` = the talk's
 *  SpineEnd ('again' = T3 slow, the one talk whose last line offers Again / Later). */
export function leaveSpineTalk(s: Spine | null, end: string | undefined): Spine | null {
  if (!s || end !== 'again' || s.act !== 1 || s.verdict !== 'slow') return null
  return runLater(s)
}

// ── act 2: the shipyard (s2) ─────────────────────────────────────────────────────────────────────────────────────────
/** T5: the keeper walks into Kael's yard (he is away); the page fills the mailbox (spine-yard-lines.ts › YARD_MAIL, once per key) */
export const arriveYard = (s: Spine): Spine => (s.act !== 2 || s.arrived ? s : { ...s, arrived: true })
/** T7: Kael's note read and closed: the keeper knows he is gone. Only after the yard was reached. */
export const readNote = (s: Spine): Spine => (s.act !== 2 || !s.arrived || s.noteRead ? s : { ...s, noteRead: true })
/** T8: the broken ship inspected. Only after the note. This is act 2's end condition (advance(s, 2)). */
export const inspectShip = (s: Spine): Spine => (s.act !== 2 || !s.noteRead || s.inspected ? s : { ...s, inspected: true })

// ── act 3: the Courser back to the Station (s3) ──────────────────────────────────────────────────────────────────────
/** how near the Station's desk (m) the Courser must be stopped for 'drove it back' */
export const STATION_REACH = 70
/** may the keeper take the wheel? OFF the spine: always (today's game). ON it: not before act 3 (acts 1-2 are walked; the
 *  keeper has no courser of her own until Kael's keys, ruling 8b95b77); in act 3 only with the Courser keys in the pack (T8: 'Keys are in your pack.'); after act 3, always. */
export function canDrive(s: Spine | null, hasKeys: boolean): boolean {
  if (!s || s.done) return true
  return s.act > 3 || (s.act >= 2 && hasKeys)   // BETA M522 (ruled 2bb64f6): Veyra's pass hands the keys; act 2 = the drive to the yard
}
function parseCourserSpot(v: unknown): CourserSpot | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Partial<CourserSpot>, f = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
  return f(o.x) && f(o.z) && f(o.yaw) ? { x: o.x, z: o.z, yaw: o.yaw } : null
}
/** M402 s3b: the keys' courser becomes the keeper's own, parked at `at`. M522: from act 2 on (at the Station, Veyra's pass hands
 *  the keys; Kael's gate only for a keeper who reaches act 3 without one). Once, never twice
 *  (returns the SAME spine when nothing is new) */
export const grantCourser = (s: Spine, at: CourserSpot): Spine => (s.act < 2 || s.courser ? s : { ...s, courser: { x: at.x, z: at.z, yaw: at.yaw } })
/** M402 s3c: a keeper past act 3 with no courser of her own (an ?spinejump past act 3, or a save from before s3b) is granted it
 *  at the act-3 spot `at` (Kael's yard gate), once. The SAME spine otherwise (acts 1-3: act 3 grants it itself; the spine finished) */
export const lateCourser = (s: Spine, at: CourserSpot): Spine => (s.done || s.act < 4 || s.courser ? s : grantCourser(s, at))
/** BETA M422 (Alex 12-04): the keeper WORE the keys (the Character tab's Keys slot) and her courser came to her: it is hers and stands
 *  at `at` (beside her). Any act once the keys are hers (the act 2 mailbox); the SAME spine when it is already there. */
export function summonCourser(s: Spine, at: CourserSpot): Spine {
  const c = s.courser
  if (c && Math.hypot(at.x - c.x, at.z - c.z) < 0.5 && Math.abs(at.yaw - c.yaw) < 0.05) return s
  return { ...s, courser: { x: at.x, z: at.z, yaw: at.yaw } }
}
/** M402 s3b: the keeper got out: her courser now stands at `at`. Only once she owns one; the SAME spine when it barely moved (< 0.5 m) */
export function parkCourser(s: Spine, at: CourserSpot): Spine {
  const c = s.courser
  if (!c || (Math.hypot(at.x - c.x, at.z - c.z) < 0.5 && Math.abs(at.yaw - c.yaw) < 0.05)) return s
  return { ...s, courser: { x: at.x, z: at.z, yaw: at.yaw } }
}
/** the Courser stopped near the Station with the keeper at the wheel: act 3's drive is done (once) */
export function arriveStation(s: Spine, driving: boolean, distToDesk: number): Spine {
  return s.act !== 3 || s.drove || !driving || !(distToDesk <= STATION_REACH) ? s : { ...s, drove: true }
}
/** BETA M402 s8c: how the continent seats a spine keeper at a LOAD with no ?at= arrival (a reload). Without this the continent's
 *  own start put her AT THE WHEEL: in acts 1-2 that is Kael's car (walked acts), and in act 3 before the drive it skipped T8's
 *  prompt by the Courser. 'on-foot' = step out where the car stands; 'by-courser' = the Courser at Kael's gate, on foot beside
 *  it (s3c: acts 4+ too, by her own parked courser); 'as-ever' = the continent's own start (off the spine, done, act 3 already at
 *  the wheel / driven, acts 4+ with no courser). */
export type SpineLoadStart = 'as-ever' | 'on-foot' | 'by-courser'
export function spineLoadStart(s: Spine | null, wasAtWheel: boolean): SpineLoadStart {
  if (!s || s.done) return 'as-ever'
  if (s.act === 2 && s.courser) return 'by-courser'   // M522 s3: act 2 is the drive (keys at the Station): she stands by her courser where she parked it, at Kael's yard after the drive
  if (s.act < 3) return 'on-foot'
  if (s.act === 3 && !s.drove) return wasAtWheel ? 'as-ever' : 'by-courser'
  if (s.act >= 4) return s.courser ? 'by-courser' : 'as-ever'   // M402 s3c: acts 4+: on foot by her own courser where she parked it
  return 'as-ever'
}
/** BETA M402 s8c: on the spine the continent's road-start card ('The Darter · Ashfeld … Press any key to drive') never shows: it
 *  hid the whole HUD (marker + quest line) after a reload, and its road start is not where a spine keeper stands. As an ?at= arrival. */
export const spineSkipsStartCard = (s: Spine | null): boolean => !!s
/** T10 heard: the map opens on Gale Haven. Returns the SAME spine when nothing is new (the page reveals the map only on a change:
 *  once per keeper). Only after the drive. */
export const openGaleHaven = (s: Spine): Spine => (s.act !== 3 || !s.drove || s.galeHaven ? s : { ...s, galeHaven: true })

// ── act 4: the Rune Hold gate, Greg's Glade, the split (s4; lines shared/spine-gate-lines.ts, the talk ather/spine-greg.ts) ─
/** may the keeper use the Rune Hold gate (the square's Ather gate, a travelers' shortcut into the Glade)? Only ON the spine and
 *  from act 4 (Veyra's T10 sends the keeper there). Off the spine it is not a door (today's game). */
export const gateOpens = (s: Spine | null): boolean => !!s && (s.done || s.act >= 4)
/** glade:arrive: through the gate into the Glade (once; T11 is owed at Greg) */
/** M523 F4: act 4, Hollis's step done (once; the marker + tracker move on to the gate). M523 s3: set when his act-4 talk shows
 *  line 4 (lark 12-10c); with the repair order open (his shop scenes instead) it is set on the door, as s1 had it */
export const metHollis = (s: Spine): Spine => (s.act !== 4 || s.hollis || s.glade ? s : { ...s, hollis: true })
export const throughGate = (s: Spine): Spine => (s.act !== 4 || s.glade ? s : { ...s, glade: true })
/** THE SPLIT answered at Greg (after T12): once, only after the keeper came through the gate. M549: 'main' (a goodbye before the
 *  tour) never closes the split, it only marks the keeper parted (Greg not done, re-talk re-offers the ask); 'tour' closes it. */
export function chooseSplit(s: Spine, which: Split): Spine {
  if (s.act !== 4 || !s.glade || s.split) return s
  if (which === 'main') return s.parted ? s : { ...s, parted: true }
  return { ...s, split: 'tour' }
}

// ── act 6: Greg folds the keeper's garden (s6; lines shared/spine-fold-lines.ts, the talk ather/spine-fold.ts) ─────────
/** the three garden pieces the marker walks after Greg's talk, in order (12-03k 6.2 / 6.3 / 6.5) */
export const PIECES = ['table', 'tablet', 'planters'] as const
export type Piece = typeof PIECES[number]
/** greg.t6.fold.3 finished: the starter gifts are in the pack. Once. */
export const giveFoldGifts = (s: Spine): Spine => (s.act !== 6 || s.gifted ? s : { ...s, gifted: true })
/** greg.t6.close answered (the gifts handed first): the talk is done, the marker walks the garden pieces */
export const heardFoldClose = (s: Spine): Spine => (s.act !== 6 || !s.gifted || s.told ? s : { ...s, told: true })
/** the keeper reached garden piece `p`: only the piece the marker is on, only after the talk, one at a time */
export const reachPiece = (s: Spine, p: Piece): Spine => (s.act !== 6 || !s.told || PIECES[s.piece] !== p ? s : { ...s, piece: s.piece + 1 })

// ── the order ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** has `from` met its own end condition? act 1 = a run under par, heard at the desk (the pass verdict). Later acts: their
 *  slices call advance() at their own end beat, so only being IN the act is asked here. */
const actEnded = (s: Spine, from: Act) => (from === 1 ? s.verdict === 'pass' : from === 2 ? s.inspected : from === 3 ? s.galeHaven : from === 5 ? s.felled : from === 6 ? s.piece >= PIECES.length : true)
/** close act `from` and open the next. Strict: only the CURRENT act can close (no skipping), act 1 only on a pass. */
export function advance(s: Spine, from: Act): Spine {
  if (s.done || s.act !== from || !actEnded(s, from)) return s
  if (from === 7) return { ...s, done: true }
  return { ...s, act: (from + 1) as Act, verdict: null }
}

/** OWNER DEBUG (?spinejump=N, spine-store.ts, for checks): the spine as it stands when act `n` has just begun, every act before
 *  it closed by its own rules (act 1 a pass at par, act 2 the ship inspected, act 3 the drive + Gale Haven). Never a player path. */
export function spineAt(n: Act): Spine {
  let s: Spine = freshSpine()
  if (n > 1) s = { ...s, intro: true, runs: 1, best: COURSE_PAR, last: COURSE_PAR, verdict: 'pass' }
  if (n > 2) s = { ...s, arrived: true, noteRead: true, inspected: true }
  if (n > 3) s = { ...s, drove: true, galeHaven: true }
  if (n > 4) s = { ...s, hollis: true, glade: true, split: 'tour' }
  if (n > 5) s = { ...s, asked: true, found: true, climbed: true, felled: true }
  return { ...s, act: n, verdict: null }
}

// ── the quest marker: what the spine points at now (the store maps a target to a world spot per page) ──────────────────
export type SpineTarget = 'veyra' | 'courser' | 'course-start' | 'course' | 'yard' | 'mailbox' | 'ship' | 'station' | 'hollis' | 'rune-gate' | 'greg-gate' | 'tour' | 'champion' | 'greg' | 'tower-top' | Piece | 'atc'
/** `running` = act 1: a run is under way (the marker follows the course's next gate); act 3: the keeper is at the wheel */
export function spineTarget(s: Spine, running = false): SpineTarget | null {
  if (s.done) return null
  switch (s.act) {
    case 1: return !s.intro || s.verdict ? 'veyra' : running ? 'course' : 'course-start'
    case 2: return !s.arrived ? 'yard' : !s.noteRead ? 'mailbox' : 'ship'
    // s3: T8 'Take the Courser back to Veyra.': on foot the marker is the car; at the wheel (`running`) it is the Station
    case 3: return s.drove ? 'veyra' : running ? 'station' : 'courser'
    // s4: the gate, then Greg (T11-T12, the split), then: main = Greg's garden gate (the Gale Haven leg is a later slice);
    // tour = 'tour', which no page gives a spot: the live Beat 1 hub + tour lead (Greg's hub, then Bonn's marker, M155)
    // M523 F4: Hollis first (a keeper already through the gate never goes back for him)
    case 4: return !s.glade ? (s.hollis ? 'rune-gate' : 'hollis') : !s.split ? 'greg' : s.split === 'main' ? 'greg-gate' : 'tour'
    // s5: Greg (the ask), then the tower's door in Brightstead ('champion'), then its roof (climb, then the big one up there)
    case 5: return !s.asked ? 'greg' : !s.found ? 'champion' : 'tower-top'
    case 6: return !s.told ? 'greg' : PIECES[Math.min(s.piece, PIECES.length - 1)]
    case 7: return 'atc'
  }
}

/** BETA M402 s8d: does the spine LEAD the guide on every page (the old tutorial director's beats yield, even where the spine's
 *  target has no spot on this page: act 5 after the ask points at Brightstead's tower, which no Glade spot names, and the old
 *  'gate-ask' beat put its '!' back over Greg)? On the spine and not finished, EXCEPT act 4's tour (Lead on.: the live Beat 1
 *  hub + tour lead it by design, s4). In the Glade the map's Brightstead stop + the quest line lead instead. */
export function spineLeadsGuide(s: Spine | null): boolean {
  return !!s && !s.done && !(s.act === 4 && s.split === 'tour')
}

/** the quest line the HUD keeps up now (signed QUEST lines, lark 12-03i); null = none (the marker alone leads) */
export function spineQuest(s: Spine, act1 = true): string | null {
  if (s.done) return null
  // M432 s5 F4 + s6: act 1's line (lark 12-09a SIGNED): 'Run the course.' from the briefing on, 'Back to Veyra's counter.' while a
  // verdict waits; a slow run's verdict is cleared once she has answered (> Again. / > Later.), so it reads 'Run the course.' again
  if (s.act === 1) return !act1 || !s.intro ? null : s.verdict ? ACT1_QUEST_COUNTER : ACT1_QUEST_COURSE
  // M521 (walk 2 N2): from her pass talk to the yard the tracker was blank; M522: the drive (lark 12-09c act2:quest-go, signed)
  if (s.act === 2) return !s.arrived ? ACT2_QUEST_DRIVE : !s.noteRead ? T5_QUEST : T7_QUEST
  if (s.act === 3) return T8_QUEST
  // M523 s3 (lark 12-10a F3, signed): act 4 = Hollis's shop, then (his talk's line 4 = metHollis) the old gate; through it, none
  // M536 (walk 4 N1): through the gate, the talk owed = none (Greg's '!' leads); THE SPLIT's main line = Greg's garden gate
  // (placeholder words, @lark); the tour = none (the live Beat 1 hub + tour lead it)
  // M549: a goodbye before the tour (parted, split still open) = 'Talk to Greg.' (signed quest.b1.step.greg), the marker on Greg
  if (s.act === 4) return s.glade ? (!s.split && s.parted ? ACT4_QUEST_GREG : null) : s.hollis ? ACT4_QUEST_GATE : ACT4_QUEST_HOLLIS
  // s5 (12-03k 5.2, signed): find -> climb -> defeat; act 6 until Greg's welcome back: 'Go back to Greg at the Glade.'
  if (s.act === 5) return !s.asked ? null : !s.found ? QUEST_FIND : !s.climbed ? QUEST_CLIMB : QUEST_DEFEAT
  if (s.act === 6 && s.felled && !s.back) return QUEST_BACK
  return null
}

/** the new spine's newborn: who starts at act 1. A keeper who has met Greg, has a garden, or has played the Ather is NOT moved
 *  (they keep the flow they are in). `tut` = the tutorial save (null = none yet). */
export function isSpineNewborn(tut: { live: boolean; folded: boolean; greg: { welcome: boolean }; heard: readonly string[] } | null, playedBefore: boolean): boolean {
  if (playedBefore) return false
  if (!tut) return true
  return tut.live && !tut.folded && !tut.greg.welcome && tut.heard.length === 0
}

// ── BETA M457 (Alex 12-05): THE SPINE IS THE GAME'S OPENING FOR EVERY NEWBORN ───────────────────────────────────────────
// It used to need the device flag (?spine=1), so a plain first visit (incognito, no flag) got the old Glade tutorial in
// Greg's garden. Now the device flag is only an override: '1' = on, '0' = off (the owner's way back to the old tutorial),
// no flag = AUTO: on for a keeper who has a spine (a newborn is given one at birth), off for everyone else, so a returning
// keeper on the old flow plays exactly what they played before.
export type SpineFlag = '1' | '0' | null
/** is the spine on for this keeper? `sandbox` = the owner's spine sandbox (always on); `hasSpine` = a spine is saved for them */
export function spineOnFor(flag: SpineFlag, sandbox: boolean, hasSpine: boolean): boolean {
  if (sandbox || flag === '1') return true
  if (flag === '0') return false
  return hasSpine
}
/** where the Ather page sends a keeper once they are born: 'station' = the Station course on Nyx (spine act 1, the M432
 *  opening), 'stay' = this page (their save decides). A newborn is on the spine unless the device flag says '0'. */
export function newbornRoute(o: { flag: SpineFlag; sandbox: boolean; spine: Pick<Spine, 'act'> | null; newborn: boolean; spinejump: boolean }): 'station' | 'stay' {
  if (o.spinejump) return 'stay'   // the owner's ?spinejump runs first (it reloads)
  if (!o.sandbox && o.flag === '0') return 'stay'
  if (o.spine) return spineOnFor(o.flag, o.sandbox, true) && o.spine.act === 1 ? 'station' : 'stay'
  return o.newborn ? 'station' : 'stay'
}

// ── scene boxes: the keeper's chosen name (Alex, athernyx 96224c1) ──────────────────────────────────────────────────────
/** a signed scene box with 'the Player' put as the keeper's CHOSEN NAME ('Veyra takes Ash in'); no name set yet = the script's
 *  own words. Every scene box of lark 12-03i/k/l goes through this (act 1 T1, act 2's, and the later acts). */
export function sceneFor(scene: string, name: string | null | undefined): string {
  const n = (name ?? '').trim()
  return n ? scene.replace(/\b[Tt]he Player\b/g, n) : scene
}
