// ── THE GAME OPENING (BETA M432, Alex 12-05): PURE. The keeper spawns at the course's spawn (M431 course.spawn), Veyra beside
// them mid-conversation. The order (signed lark 12-05c revised): open-1 -> open-2 -> MOVE card (clears after a few steps) ->
// open-move-done -> LOOK card (clears once the view has turned a fair way) -> open-look-done -> open-glove -> open-hand ->
// MOREL open-menu + the O card (clears on O, or after a few seconds) -> open-exit-1 -> open-exit-2 as she turns -> she WALKS
// back inside and waits behind her counter. The view (station-open-view.tsx) feeds it the walked metres, the view's turn
// and the O press each frame; the spine's `intro` is set when she turns for the door (the course opens then: the clock still
// starts on the start gate, gap M-G1).
import { OPEN_1, OPEN_2, OPEN_MOVE_DONE, OPEN_LOOK_DONE, OPEN_GLOVE, OPEN_HAND, OPEN_MENU, OPEN_EXIT_1, OPEN_EXIT_2 } from '../shared/station-open-lines'

export type OpenStep = 'open-1' | 'open-2' | 'move' | 'move-done' | 'look' | 'look-done' | 'glove' | 'hand' | 'menu' | 'exit-1' | 'exit-2' | 'walk' | 'done'
export const OPEN_ORDER: readonly OpenStep[] = ['open-1', 'open-2', 'move', 'move-done', 'look', 'look-done', 'glove', 'hand', 'menu', 'exit-1', 'exit-2', 'walk', 'done']
export type Speaker = 'veyra' | 'morel'
/** the spoken line of each step (the move / look steps show a card instead; the menu step shows Morel's line AND the O card) */
export const OPEN_LINE: Partial<Record<OpenStep, { who: Speaker; line: string }>> = {
  'open-1': { who: 'veyra', line: OPEN_1 }, 'open-2': { who: 'veyra', line: OPEN_2 },
  'move-done': { who: 'veyra', line: OPEN_MOVE_DONE }, 'look-done': { who: 'veyra', line: OPEN_LOOK_DONE },
  glove: { who: 'veyra', line: OPEN_GLOVE }, hand: { who: 'veyra', line: OPEN_HAND }, menu: { who: 'morel', line: OPEN_MENU },
  'exit-1': { who: 'veyra', line: OPEN_EXIT_1 }, 'exit-2': { who: 'veyra', line: OPEN_EXIT_2 },
}
export type OpenCard = 'move' | 'look' | 'menu'
export const cardOf = (s: OpenStep): OpenCard | null => (s === 'move' ? 'move' : s === 'look' ? 'look' : s === 'menu' ? 'menu' : null)

/** a few steps: the walked distance (metres, summed frame by frame) that clears the move card */
export const MOVE_M = 3
/** a fair way: the view's summed turn (radians, either way) that clears the look card */
export const LOOK_RAD = 1.2
/** the O card clears on its own after this (seconds), if O is never pressed */
export const MENU_S = 7
/** the O press counts only once Morel's line has been up this long (s) */
export const MENU_MIN_S = 0.8
/** a frame step longer than this is a teleport, not a walk (a check's footTp, a respawn): it never counts as walking */
export const STEP_CAP_M = 1.5
/** how long a spoken line stays up: a beat per word, never under 2.4 s */
export const readS = (line: string) => Math.max(2.4, 1.2 + line.split(/\s+/).length * 0.3)

/** M432 s5 F9: open-1 waits this long (s) after the keeper is stood at the spawn, so the arrival has settled (the M510 newborn
 *  woke mid-sentence under a car prompt and two place toasts) */
export const SETTLE_S = 1.5
/** M432 s5 F3: the beat (s) after the Options panel closes before the next line goes up */
export const HOLD_S = 0.8
/** `hold` > 0: nothing ages and no line shows (the arrival settling, a menu open, or the beat after one closes) */
export interface OpenState { step: OpenStep; t: number; walked: number; turned: number; hold: number }
export const freshOpen = (): OpenState => ({ step: 'open-1', t: 0, walked: 0, turned: 0, hold: SETTLE_S })
const next = (s: OpenState, hold = 0): OpenState => ({ step: OPEN_ORDER[Math.min(OPEN_ORDER.indexOf(s.step) + 1, OPEN_ORDER.length - 1)], t: 0, walked: 0, turned: 0, hold })
/** the line (or card) is held off the screen */
export const held = (s: OpenState) => s.hold > 0

export interface OpenInput { dt: number; /** metres the keeper moved this frame */ moved: number; /** radians the view turned this frame (signed) */ turn: number
  /** O pressed this frame */ o: boolean; /** Veyra reached her counter (the walk step ends) */ home: boolean
  /** M432 s5 F3: the Options panel (or another menu) is open this frame */ menu?: boolean }
/** one frame of the opening */
export function stepOpen(s: OpenState, i: OpenInput): OpenState {
  if (s.step === 'done') return s
  // F3: a menu holds the lines (and the cards' counting) where they are; once it closes, a beat, then on. Her walk goes on.
  if (s.step !== 'walk') {
    if (i.menu) return s.step === 'menu' && i.o && s.t >= MENU_MIN_S ? next(s, HOLD_S) : { ...s, hold: Math.max(s.hold, HOLD_S) }
    if (s.hold > 0) return { ...s, hold: Math.max(0, s.hold - i.dt) }
  }
  const t = s.t + i.dt
  switch (s.step) {
    case 'move': { const walked = s.walked + (i.moved <= STEP_CAP_M ? i.moved : 0); return walked >= MOVE_M ? next(s) : { ...s, t, walked } }
    case 'look': { const turned = s.turned + Math.abs(i.turn); return turned >= LOOK_RAD ? next(s) : { ...s, t, turned } }
    // F3: O opens the menu: the next line waits out the beat (the panel opens a frame later and holds it from there)
    case 'menu': return i.o && t >= MENU_MIN_S ? next(s, HOLD_S) : t >= Math.max(MENU_S, readS(OPEN_MENU)) ? next(s) : { ...s, t }
    case 'walk': return i.home ? next(s) : { ...s, t }
    default: { const l = OPEN_LINE[s.step]; return l && t >= readS(l.line) ? next(s) : { ...s, t } }
  }
}
/** she has turned for the door: the walk is on (exit-2 is said as she turns) */
export const walking = (s: OpenState) => s.step === 'exit-2' || s.step === 'walk' || s.step === 'done'
/** the spine's intro is heard once she turns for the door */
export const introHeard = (s: OpenState) => walking(s)
/** M432 s5 F1: the opening still has a line to say (the course's start gate arms only after) */
export const talking = (s: OpenState) => s.step !== 'walk' && s.step !== 'done'
/** M432 s5 F14: a card's text cut into words and key caps: each quoted control ("W", "Left Stick") is a cap; the signed text,
 *  read straight through with the quotes back on, is unchanged */
export function capParts(card: string): { cap: boolean; text: string }[] {
  const out: { cap: boolean; text: string }[] = []
  const re = /"([^"]+)"/g
  let at = 0, m: RegExpExecArray | null
  while ((m = re.exec(card))) {
    if (m.index > at) out.push({ cap: false, text: card.slice(at, m.index) })
    out.push({ cap: true, text: m[1] }); at = m.index + m[0].length
  }
  if (at < card.length) out.push({ cap: false, text: card.slice(at) })
  return out
}

// ── her walk: from beside the keeper, out of the side door's mouth, in, round the counter's end, to her spot behind it ──
/** the walk's waypoints in the hall frame (s across, t toward the back): the side door is in the LEFT wall (s = +w/2) at t = sideT */
export function walkPathST(w: number, sideT: number, counterW: number, veyraST: readonly [number, number]): [number, number][] {
  const hw = w / 2, inS = Math.max(counterW / 2 + 0.7, hw - 0.9)
  return [[hw + 1.4, sideT], [hw - 0.6, sideT], [Math.min(inS, hw - 0.6), sideT], [Math.min(inS, hw - 0.6), veyraST[1]], [veyraST[0], veyraST[1]]]
}
/** walk `d` metres along a polyline from its start: the point and the heading (atan2(dx, dz): a FolkModel's rotation-y) */
export function alongPath(pts: readonly [number, number][], d: number): { x: number; z: number; yaw: number; end: boolean } {
  let left = Math.max(0, d)
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], L = Math.hypot(bx - ax, bz - az)
    if (left <= L || k === pts.length - 1) {
      const u = L > 0 ? Math.min(1, left / L) : 1
      return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, yaw: Math.atan2(bx - ax, bz - az), end: k === pts.length - 1 && left >= L }
    }
    left -= L
  }
  const [x, z] = pts[pts.length - 1]
  return { x, z, yaw: 0, end: true }
}
/** where she stands at the start: beside the keeper at the spawn, a little ahead and to the side, turned to face them */
export function besideSpawn(sp: { x: number; z: number; yaw: number }): { x: number; z: number; yaw: number } {
  // the walker's yaw: facing (-sin, -cos); her spot = 1.1 m ahead + 1.3 m to the keeper's right
  const fx = -Math.sin(sp.yaw), fz = -Math.cos(sp.yaw), rx = -fz, rz = fx
  const x = sp.x + fx * 1.1 + rx * 1.3, z = sp.z + fz * 1.1 + rz * 1.3
  return { x, z, yaw: Math.atan2(sp.x - x, sp.z - z) }
}
