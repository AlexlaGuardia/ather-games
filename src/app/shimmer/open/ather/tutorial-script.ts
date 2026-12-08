// ── THE TUTORIAL SCRIPT (BETA M251 s2; docs/tutorial-script.md Part B, SIGNED by Alex 11-28 07:5x) ───────────────────────────
// The 24 beats of First Steps in order, each with the ONE guide it shows. The director (shared/tut-guide.ts + the Ather page)
// asks `currentBeat` and every guide (the 3D '!', the trail, the grimoire arrow, the dial glow) draws only when it is the
// current beat's; the compass glare, Greg's diamond, the map pins and every other journal line are held while the script runs.
// ★ No new save of its own: every beat's exit is read off the tutorial's save (glade-tutorial.ts Tut) + a little context
//   (the zone, the map cutscene, the grimoire arrow's own save). The current beat = the first in order not done, so a reload
//   resumes where it was, and a beat the keeper went past (the skip path) reads done.
// ★ PURE. Lines are cited by id in the doc; the director never says a word itself.
import { firstStepsOn, stopDone, skipOwed, skipStep, SKIP_GIVERS, type SkipGiver, type Stop, type Tut, TOUR, GUIDES, FRIENDS, GIFTS, freshTut } from './glade-tutorial'
import { GREG_MAP_CUTSCENE } from './greg-map-cutscene'

export type GuideKind = 'bang' | 'trail' | 'arrow' | 'dial' | 'none'
export type TargetAt = 'greg' | 'gate' | 'stone' | 'settlement' | 'bigone' | 'garden' | 'ottostone'   // M504: ottostone = the level-1 stone the game seeds beside Otto (glade-nodes.ts withOttoStone)
export type Target = { at: TargetAt } | { at: 'stop'; stop: Stop } | { at: 'slot'; item: string } | { at: 'dial' }
export type Camera = 'play' | 'talk' | 'cutscene'
export interface Ctx {
  /** where the keeper stands ('plot' = their garden, 'other' = the continent / anywhere else) */
  zone: 'glade' | 'wilds' | 'plot' | 'other'
  /** Greg's map cutscene is playing now */
  cutscene: boolean
  /** Greg's map cutscene has played to its end (or was skipped) since Greg's talk began */
  mapSeen: boolean
  /** the grimoire's first-time arrow is retired (shared/first-arrow.ts, its own save) */
  arrowDone: boolean
}
export interface Beat {
  n: number
  id: string
  /** the zone the beat's target stands in ('any' = no target) */
  zone: 'glade' | 'wilds' | 'any'
  guide: { kind: GuideKind; target?: Target }
  /** a talk beat whose talk was closed half-way: the '!' leads back to the speaker (the talk itself shows no pointer) */
  away?: { kind: 'bang'; target: Target }
  camera: Camera
  /** a cutscene the beat starts, by id (shared/cutscene.ts) */
  cutscene?: string
  /** where in Greg's talk the beat's cutscene starts: the talk cursor (glade-greg-talk.ts TutCursor) about to show this line */
  startsAt?: { b: string; i: number }
  done: (t: Tut, c: Ctx) => boolean
  /** M504: a skip tool quest's TRY step (tool in hand, not yet tried) draws this guide instead (Otto's: the '!' on his stone) */
  try?: { giver: SkipGiver; guide: { kind: 'bang'; target: Target } }
}

const STOP_BEATS: Beat[] = TOUR.filter(s => s !== 'bonn').map((stop, k) => ({
  n: 10 + k, id: `tour-${stop}`, zone: 'glade' as const, guide: { kind: 'bang' as const, target: { at: 'stop' as const, stop } }, camera: 'play' as const,
  done: (t: Tut) => stopDone(t, stop),
}))
const m70Past = (t: Tut, ...s: Tut['m70'][]) => s.includes(t.m70)
/** M72 (BETA M251 s2b): the skip path's two tool quests, Bonn's pruner then Otto's spike (glade-tutorial.ts skipOwed), between the
 *  settlement's thanks and home. ONE guide each: the '!' on the giver, through the hand-over and the try (the tree / stone stands
 *  beside them). They read done for every keeper who had the tour's gift talk, so the walk-through path never sees them.
 *  Numbered 21.1 / 21.2: Part B's 24 keep their numbers. */
const SKIP_BEATS: Beat[] = SKIP_GIVERS.map((f: SkipGiver, k) => ({
  n: 21 + (k + 1) / 10, id: `tool-${f}`, zone: 'glade' as const, guide: { kind: 'bang' as const, target: { at: 'stop' as const, stop: f } }, camera: 'play' as const,
  done: (t: Tut) => !skipOwed(t, f),
  // M504 (Alex RULED 12-08): Otto's try step points at the level-1 stone the game seeds beside him, not at Otto
  ...(f === 'otto' ? { try: { giver: f, guide: { kind: 'bang' as const, target: { at: 'ottostone' as const } } } } : {}),
}))
export const SKIP_IDS = SKIP_BEATS.map(b => b.id)

const BEATS: Beat[] = [
  { n: 1, id: 'wake', zone: 'glade', guide: { kind: 'bang', target: { at: 'greg' } }, camera: 'play', done: t => t.greg.welcome },
  { n: 2, id: 'greg-talk', zone: 'glade', guide: { kind: 'none' }, away: { kind: 'bang', target: { at: 'greg' } }, camera: 'talk', done: t => t.greg.moglins && t.greg.spirits },
  // (beat 3, the grimoire arrow, MOVED by M282 s2 to 23.1-23.2: the grimoire is handed once the garden is folded)
  { n: 4, id: 'wilds-ask', zone: 'glade', guide: { kind: 'none' }, away: { kind: 'bang', target: { at: 'greg' } }, camera: 'talk', done: (t, c) => t.greg.wilds || c.cutscene || c.mapSeen },
  { n: 5, id: 'map', zone: 'any', guide: { kind: 'none' }, camera: 'cutscene', cutscene: GREG_MAP_CUTSCENE, startsAt: { b: 'wilds', i: 1 }, done: (t, c) => t.greg.wilds || c.mapSeen },
  { n: 6, id: 'wilds-lines', zone: 'glade', guide: { kind: 'none' }, away: { kind: 'bang', target: { at: 'greg' } }, camera: 'talk', done: t => t.greg.wilds },
  // M351 s1: the guided walkthrough's first block (walkthrough.ts W1-W5, lock-step: I -> pack -> Journal -> the one quest). No pointer
  // while it runs; walking on to Bonn without it (an old save mid-tour) passes it.
  { n: 6.5, id: 'walk', zone: 'glade', guide: { kind: 'none' }, camera: 'play', done: t => t.walk?.pack === 'done' || t.gifts.includes('pruner') || t.heard.includes('bonn') },
  // M351 s1: a TRAIL to Bonn (its head carries the '!'): W5 tells the keeper the quest they follow lights a trail (was 'bang')
  { n: 7, id: 'bonn', zone: 'glade', guide: { kind: 'trail', target: { at: 'stop', stop: 'bonn' } }, camera: 'play', done: t => t.gifts.includes('pruner') || t.heard.includes('bonn') },
  // the dial: its own beat once the pruner is lit; walking on to Hazel without it passes it (nobody is stuck on a glow)
  { n: 8, id: 'dial', zone: 'any', guide: { kind: 'dial', target: { at: 'dial' } }, camera: 'play', done: t => t.dial === 'done' || stopDone(t, 'hazel') },
  { n: 9, id: 'bonn-rest', zone: 'glade', guide: { kind: 'none' }, away: { kind: 'bang', target: { at: 'stop', stop: 'bonn' } }, camera: 'talk', done: t => t.heard.includes('bonn') },
  ...STOP_BEATS,                                                                                              // 10-16
  { n: 17, id: 'gate-ask', zone: 'glade', guide: { kind: 'bang', target: { at: 'greg' } }, camera: 'play', done: t => t.b2 === 'accepted' || t.m70 !== 'none' },
  { n: 18, id: 'gate', zone: 'glade', guide: { kind: 'bang', target: { at: 'gate' } }, camera: 'play', done: (t, c) => t.m70 !== 'none' || c.zone === 'wilds' },
  { n: 19, id: 'chamomile', zone: 'wilds', guide: { kind: 'bang', target: { at: 'settlement' } }, camera: 'play', done: t => t.m70 !== 'none' },
  { n: 20, id: 'bigone', zone: 'wilds', guide: { kind: 'trail', target: { at: 'bigone' } }, camera: 'play', done: t => m70Past(t, 'down', 'thanked') },
  { n: 21, id: 'thanks', zone: 'wilds', guide: { kind: 'trail', target: { at: 'settlement' } }, camera: 'play', done: t => t.m70 === 'thanked' },
  ...SKIP_BEATS,                                                                                              // 21.1-21.2 (M72)
  { n: 22, id: 'home', zone: 'glade', guide: { kind: 'bang', target: { at: 'greg' } }, camera: 'play', done: t => t.fs === 'done' },
  { n: 23, id: 'fold', zone: 'glade', guide: { kind: 'none' }, away: { kind: 'bang', target: { at: 'greg' } }, camera: 'talk', done: t => t.folded },
  // M282 s2: the grimoire beat, first in the chain the moment the garden is folded (greg.grimoire.1-4; handed on .2, where the
  // talk pins the hotbar arrow on its slot), then the arrow's own free-play beat once the talk closes; never armed = nothing owed
  { n: 23.1, id: 'grimoire-talk', zone: 'glade', guide: { kind: 'none' }, away: { kind: 'bang', target: { at: 'greg' } }, camera: 'talk', done: t => t.gifts.includes('grimoire') },
  // M282 s3: Greg's seed bag (greg.seeds), run on from grimoire.4; owed only while it is half-heard (a keeper who walked off)
  { n: 23.15, id: 'seeds-talk', zone: 'glade', guide: { kind: 'none' }, away: { kind: 'bang', target: { at: 'greg' } }, camera: 'talk', done: t => t.bag !== 'owed' },
  // M282 s4: Greg's spirit bed (greg.bed), run on from greg.seeds.react; owed to a live keeper whose seed bag is done until handed
  { n: 23.17, id: 'bed-talk', zone: 'glade', guide: { kind: 'none' }, away: { kind: 'bang', target: { at: 'greg' } }, camera: 'talk', done: t => !(t.live && t.bag === 'done' && t.bed !== 'done') },
  { n: 23.2, id: 'grimoire', zone: 'any', guide: { kind: 'arrow', target: { at: 'slot', item: 'grimoire_pedestal' } }, camera: 'play', done: (t, c) => c.arrowDone || !t.gifts.includes('grimoire') },
  { n: 24, id: 'garden', zone: 'glade', guide: { kind: 'bang', target: { at: 'garden' } }, camera: 'play', done: t => t.folded && t.garden !== 'owed' },
]
/** The skip path (M72): a keeper who went out through the gate and took Chamomile's ask (or downed the big one unasked) is past
 *  every Glade beat before it: they read done, and the director picks up at the settlement. */
const pastGate = (t: Tut) => t.m70 !== 'none'
export const SCRIPT: readonly Beat[] = BEATS.map(b => (b.n <= 17 ? { ...b, done: (t: Tut, c: Ctx) => pastGate(t) || b.done(t, c) } : b))
export const BEAT_IDS = SCRIPT.map(b => b.id)
/** The ONE start path for a beat's cutscene (M251 s3a's runner): the beat whose cutscene starts at this talk cursor, or null. */
export const cutsceneAt = (c: { b: string; i: number } | null): Beat | null => (c ? SCRIPT.find(b => b.cutscene && b.startsAt?.b === c.b && b.startsAt.i === c.i) ?? null : null)

/** The script runs: a tutorial keeper from the first wake until they step into the garden Greg folded (beat 24). A legacy
 *  keeper, and every save from before M251 that already has its garden, never sees it. */
export const directorOn = (t: Tut | null): boolean => !!t && t.live && (firstStepsOn(t) || (t.fs === 'done' && (!t.folded || t.garden === 'owed')))

export function currentBeat(t: Tut | null, c: Ctx): Beat | null {
  if (!t || !directorOn(t)) return null
  const b = SCRIPT.find(b => !b.done(t, c)) ?? null
  return b?.try && skipStep(t, b.try.giver) === 'try' ? { ...b, guide: b.try.guide } : b
}

/** The guide to draw NOW, in this zone: the beat's own when its target is here; across the gate it points the way (in the Glade
 *  at a Wilds beat: the '!' on the gate; in the Wilds at a Glade beat: the trail to Greg's waymark stone). Nowhere else. */
/** `talking` = a talk / panel / cutscene has the screen: no pointer at all. Otherwise a talk beat left half-way points back (`away`). */
export function guideHere(b: Beat | null, c: Ctx, talking = false): { kind: GuideKind; target?: Target } {
  if (!b || talking) return { kind: 'none' }
  const g = b.away ?? b.guide
  if (b.zone === 'any' || b.zone === c.zone) return g
  if (c.zone === 'glade' && b.zone === 'wilds') return { kind: 'bang', target: { at: 'gate' } }
  if (c.zone === 'wilds' && b.zone === 'glade') return { kind: 'trail', target: { at: 'stone' } }
  return { kind: 'none' }
}

/** DEBUG (?tut=debug) + the skip path's shape: the save as it stands when beat `id` has just begun, every beat before it done.
 *  The grimoire arrow (beat 23.2) and the big one's node are not in Tut: the page retires the arrow and picks the node. */
export function seedTutAt(id: string): Tut | null {
  const n = SCRIPT.find(b => b.id === id)?.n
  if (!n) return null
  if (SKIP_IDS.includes(id)) {   // M72: a skipper, back from the settlement's thanks with no tour behind them; Otto's waits on Bonn's
    const s = { ...freshTut(), m70: 'thanked' as const, m70node: null, gifts: ['m70pack' as const] }
    return id === 'tool-otto' ? { ...s, gifts: [...s.gifts, 'pruner' as const], skip: { bonn: 'done' as const } } : s
  }
  let t: Tut = freshTut()
  const at = (k: number, f: (t: Tut) => Tut) => { if (n > k) t = f(t) }
  at(1, t => ({ ...t, greg: { ...t.greg, welcome: true } }))
  at(2, t => ({ ...t, greg: { ...t.greg, moglins: true, spirits: true } }))
  at(6, t => ({ ...t, greg: { ...t.greg, wilds: true }, met: [] }))
  at(6.5, t => ({ ...t, walk: { pack: 'done' } }))   // M351 s1
  at(7, t => ({ ...t, gifts: [...t.gifts, 'pruner'] }))
  at(8, t => ({ ...t, dial: 'done' }))
  at(9, t => ({ ...t, heard: [...t.heard, 'bonn'] }))
  for (const b of STOP_BEATS) at(b.n, t => {
    const s = (b.guide.target as { stop: Stop }).stop
    if ((GUIDES as readonly string[]).includes(s)) return { ...t, met: [...(t.met ?? []), s as (typeof GUIDES)[number]] }
    const f = s as (typeof FRIENDS)[number], gift = f === 'otto' ? 'spike' : f === 'tess' ? 'seeds' : 'rinquest'
    return { ...t, heard: [...t.heard, f], gifts: [...t.gifts, gift] }
  })
  at(17, t => ({ ...t, b2: 'accepted' }))
  at(19, t => ({ ...t, m70: 'open' }))
  at(20, t => ({ ...t, m70: 'down' }))
  at(21, t => ({ ...t, m70: 'thanked', gifts: [...t.gifts, 'm70pack'] }))
  at(22, t => ({ ...t, fs: 'done' }))
  at(23, t => ({ ...t, folded: true, garden: 'owed' }))
  at(23.1, t => ({ ...t, gifts: [...t.gifts, 'grimoire'], bag: 'owed' }))   // M282 s2 (+ s3: grimoire.4 runs on into the seed bag)
  at(23.15, t => ({ ...t, bag: 'done' }))   // M282 s3
  at(23.17, t => ({ ...t, bed: 'done' }))   // M282 s4
  t = { ...t, gifts: [...new Set(t.gifts)].filter(g => GIFTS.includes(g) || g === 'm70pack') }
  return t
}
