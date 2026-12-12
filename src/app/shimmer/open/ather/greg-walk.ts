// ── GREG WALKS THE NEWBORN TO BONN (BETA M554, Alex 12-11 yes; lines lark 12-11j, greg-walk-lines.ts) ─────────────────────
// Once Greg has sent the keeper to Bonn (Beat 1's handoff, after 'Lead on.' on the spine), he gets up and WALKS them there
// instead of leaving 227 m of empty walk: through his garden, out along his road, across the Green's edge (not to the arch,
// lark 12-11j) and down Bonn's road into her garden, stopping on the way to say one thing at each stop.
// ★ PURE: the route + the walk's rules. The rig (glade-greg.tsx) walks the legs and runs walkStep each frame on GAME time
//   (its own dt), so a slow box (1-3 fps) slows the rules with the walk; page.tsx starts it and prints the lines.
// ★ The stops, as placed in the Glade at act 4 (Magii build notes #25632; lark: "Jin fits the path"):
//   walk-1 + walk-2 = lark 12-11l (signed, replacing 12-11j's plot-edge + grimoire-stand stops, which act 4 cannot say true):
//     walk-1 on his road where it leaves his garden, gesturing at the open Glade ground beside it (greg-walk-places picks it);
//     walk-2 halfway along the Green's edge, no prop: he speaks of the book to the keeper.
//   walk-3 = on Bonn's road, past the Green, where her garden's mist comes into view (the only mist in the Glade: Greg's own
//     garden is open to its edge); he faces her island. walk-4 = where her road reaches her garden, Bonn in sight; he faces her.
//   walk-handoff = beside Bonn, before her own welcome (page.tsx also says it first if the keeper opens her talk while Greg is
//     with them).
// ★ Rules: Greg walks a little under the keeper's walk. At a stop he waits for the keeper (within STOP_R), faces the thing, says
//   the stop's lines, pauses, walks on. A keeper more than WANDER_R behind him (not ahead) for WAIT_AFTER s: he stops, turns,
//   says walk-wait; still away WAIT2_AFTER s later, walk-wait2 (once a walk). A keeper who runs AHEAD (along the route) is let go:
//   stops they are not at are skipped, and past LETGO_M ahead the walk ends and Greg goes home. No lock, no rubber band.
import type { Pt } from '../shared/folk-path'
import { WALK_FOLLOW_QUEST, type WalkTrigger } from './greg-walk-lines'

export const ESCORT_SPEED = 3.6   // m/s (the keeper walks 4.2, locomotion.ts WALK_SPEED)
export const STOP_R = 12, WANDER_R = 16, BACK_R = 10, WAIT_AFTER = 2.5, WAIT2_AFTER = 8, WAIT_COOLDOWN = 12, AHEAD_M = 6, LETGO_M = 45
/** how long he stands at a stop after its lines (game s per line) */
export const LINE_PAUSE = 2.6
/** M554 s7 (walk 8 N2): before his first step he turns to the keeper and waves (his existing gesture), this long (game s): the set-off cue */
export const SETOFF_CUE = 1.6
/** M554 s7 (walk 8 N3): the handoff waits this long (game s) after the line before it, so walk-4's line has left the log (hud-say
 *  TTL.chat = 10 s) before Bonn's handoff prints: they landed 7 s apart and stacked */
export const HANDOFF_AFTER = 10.5

/** look = what he turns to at the stop; null = the keeper (walk-2 points at nothing: lark 12-11l, no prop) */
export interface WalkStop { id: WalkTrigger; look: Pt | null }
/** legs[i] = the points from the last stop (or his start) to stop i, which ends exactly on stops[i]'s spot */
export interface WalkPlan { legs: Pt[][]; stops: WalkStop[]; route: Pt[] }

/** the Glade's fixed places the plan is built from (glade-cluster GLADE_FRAME: path 0 = Greg's road, the road ending nearest Bonn = hers) */
export interface WalkPlaces {
  /** where Greg stands now */ from: Pt
  /** his road, from his garden's corner to the Green's centre */ gregRoad: readonly Pt[]
  /** Bonn's road, from her garden's corner to the Green's centre */ bonnRoad: readonly Pt[]
  /** the Green's square (the arch stands at its centre) */ middle: { x: number; z: number; half: number }
  bonn: Pt
  /** walk-1 (lark 12-11l): a point on HIS road past his garden, and the open Glade ground beside it he gestures at; absent = no stop 1 */
  open?: { at: Pt; look: Pt }
  /** her island's centre: under the mist */ bonnMist: Pt
  /** the way from `from` to a point in his own garden (round the pond and the houses), null = straight */
  inGarden?: (a: Pt, b: Pt) => Pt[] | null
  /** M554 (walk 8 N8): the last stretch into Bonn's garden. `spot` slides a stop standing on what is placed there (her fence, the pad's
   *  walls) back towards her road's corner to clear ground; `way` = the way between two such points round it (null = straight). Absent = straight lines, as built. */
  inBonns?: { spot: (p: Pt, back: Pt) => Pt; way: (a: Pt, b: Pt) => Pt[] | null; free?: (x: number, z: number) => boolean }
}

/** M554 N7 (walk 9 N3, Alex 12-12 'Greg stops BESIDE Bonn'): the handoff spot stands HAND_SIDE m off her ACROSS the line he walks in
 *  on and HAND_BACK m back toward it, at her shoulder, so the keeper following behind him sees her past him (walk 9: he stopped 2.6 m
 *  in front of her on that line and she was only the '!' over his head). The first side that is clear ground (inBonns.free), else +1. */
export const HAND_SIDE = 2.3, HAND_BACK = 0.6   // smalls 12-12b: 1.7 -> 2.3 (f-bonn-welcome: from a keeper 2.8 m off her, 30 deg round from him, 11.7 -> 13.8 deg off her line)

/** M554 smalls 12-12b (f-bonn-welcome: Greg hidden right behind Bonn, he was already walking home across her back): a walk that reached
 *  its handoff does NOT end at its last line. He stays at her shoulder, facing the keeper, through her welcome; the page ends the walk
 *  when she has been heard (`sent` goes false) and he walks home then. Only a let-go walk (the keeper ran on) ends here. */
export const walkEndsAtDone = (s: WalkState): boolean => s.letGo
export function handSpot(bonn: Pt, from: Pt, free?: (x: number, z: number) => boolean): Pt {
  const L = Math.hypot(bonn.x - from.x, bonn.z - from.z) || 1, ux = (bonn.x - from.x) / L, uz = (bonn.z - from.z) / L
  const side = (sg: number): Pt => ({ x: bonn.x - uz * sg * HAND_SIDE - ux * HAND_BACK, z: bonn.z + ux * sg * HAND_SIDE - uz * HAND_BACK })
  return [side(1), side(-1)].find(p => !free || free(p.x, p.z)) ?? side(1)
}

const inSq = (m: WalkPlaces['middle'], p: Pt) => Math.abs(p.x - m.x) <= m.half && Math.abs(p.z - m.z) <= m.half
const toward = (a: Pt, b: Pt, d: number): Pt => { const L = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: a.x + ((b.x - a.x) / L) * d, z: a.z + ((b.z - a.z) / L) * d } }

/** the walk: Greg's start -> his road (to the Green's edge) -> along the edge -> Bonn's road -> her garden -> beside her */
export function walkPlan(P: WalkPlaces): WalkPlan {
  const gOut = P.gregRoad.filter(p => !inSq(P.middle, p))          // his road, the Green left out (the arch stands at its centre)
  const bIn = [...P.bonnRoad].reverse().filter(p => !inSq(P.middle, p))   // hers, from the Green's edge to her corner
  const corner = bIn[bIn.length - 1]
  const mid = Math.max(1, Math.floor(bIn.length * 0.45))           // walk-3: partway down her road, her mist ahead
  const at = (p: Pt) => P.inBonns?.spot(p, corner) ?? p
  const s3 = bIn[mid], s4 = at(toward(P.bonn, corner, 18)), hand = handSpot(P.bonn, s4, P.inBonns?.free)
  const first = P.inGarden?.(P.from, P.gregRoad[0]) ?? [P.gregRoad[0]]
  // walk-1 (12-11l): on his road where it leaves his garden for open ground; walk-2: anywhere after it, no prop = halfway along
  // the Green's edge, between his road and hers (keeps the stops ~40 m apart)
  const k1 = P.open ? gOut.reduce((b, p, k) => (Math.hypot(p.x - P.open!.at.x, p.z - P.open!.at.z) < Math.hypot(gOut[b].x - P.open!.at.x, gOut[b].z - P.open!.at.z) ? k : b), 0) : -1
  const g1 = gOut[gOut.length - 1], b0 = bIn[0], s2 = { x: (g1.x + b0.x) / 2, z: (g1.z + b0.z) / 2 }
  const head: Pt[][] = [], hs: WalkStop[] = []
  if (k1 >= 0) { head.push([...first, ...gOut.slice(0, k1 + 1)]); hs.push({ id: 'walk-1', look: P.open!.look }) }
  head.push([...(k1 >= 0 ? [] : first), ...gOut.slice(k1 + 1), s2]); hs.push({ id: 'walk-2', look: null })
  const leg3 = bIn.slice(0, mid + 1)
  const leg4 = [...bIn.slice(mid + 1), ...(P.inBonns?.way(corner, s4) ?? [s4])], legH = P.inBonns?.way(s4, hand) ?? [hand]
  const legs = [...head, leg3, leg4, legH]
  return {
    legs,
    stops: [...hs, { id: 'walk-3', look: P.bonnMist }, { id: 'walk-4', look: P.bonn }, { id: 'walk-handoff', look: P.bonn }],
    route: [P.from, ...legs.flat()],
  }
}

/** how far along `route` the nearest point to `p` lies (m) */
export function routeArc(route: readonly Pt[], p: Pt): number {
  let best = Infinity, at = 0, acc = 0
  for (let k = 0; k + 1 < route.length; k++) {
    const a = route[k], b = route[k + 1], vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz, L = Math.sqrt(L2)
    const t = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / L2)) : 0
    const d = Math.hypot(a.x + vx * t - p.x, a.z + vz * t - p.z)
    if (d < best) { best = d; at = acc + t * L }
    acc += L
  }
  return at
}

/** M554 s3: the way home from `p` when the walk ends: back along only the part of `route` he has walked (the segment he stands on,
 *  then each point before it, to its start). s2 reversed the WHOLE route, which starts at Bonn's end: a let-go near his bench sent
 *  him to Bonn and back (EliteDesk run 1211-210115: not home after 40 game s, the next walk began ~190 m out) */
export function homeWay(route: readonly Pt[], p: Pt): Pt[] {
  let best = Infinity, seg = 0
  for (let k = 0; k + 1 < route.length; k++) {
    const a = route[k], b = route[k + 1], vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz
    const t = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / L2)) : 0
    const d = Math.hypot(a.x + vx * t - p.x, a.z + vz * t - p.z)
    if (d < best) { best = d; seg = k }
  }
  return route.slice(0, seg + 1).reverse()
}

export type WalkPhase = 'walk' | 'arrive' | 'stop' | 'done'
export interface WalkState { i: number; phase: WalkPhase; t: number; stopT: number; /** when the last stop's lines began (game s) */ saidT: number; lagT: number | null; waits: 0 | 1 | 2; lastWaitT: number; wait2: boolean; said: WalkTrigger[]; letGo: boolean; /** lark 12-12e: the set-off line has been asked for */ setOff?: boolean }
export const startWalkState = (): WalkState => ({ i: 0, phase: 'walk', t: 0, stopT: 0, saidT: -1e9, lagT: null, waits: 0, lastWaitT: -1e9, wait2: false, said: [], letGo: false })
export interface WalkIn { greg: Pt; keeper: Pt; /** Greg has walked leg `i` to its end */ atStop: boolean }
/** hold = Greg stands (does not walk this frame); face = what he turns to */
export interface WalkOut { s: WalkState; say: WalkTrigger[]; hold: boolean; face: 'keeper' | 'look' | null; /** the set-off cue: he waves at the keeper */ cue?: boolean
  /** lark 12-12e glade:walk-setoff: the walk's FIRST frame of rules (his real set-off: the rig runs no rules while the pack tour holds him), once */ setoff?: boolean }

/** one frame of the walk's rules (`dt` = game seconds) */
export function walkStep(plan: WalkPlan, s0: WalkState, inp: WalkIn, dt: number, lines: (id: WalkTrigger) => number = () => 1): WalkOut {
  if (s0.phase === 'done') return { s: s0, say: [], hold: true, face: null }
  const s: WalkState = { ...s0, t: s0.t + Math.max(0, dt), setOff: true }, say: WalkTrigger[] = []
  const d = Math.hypot(inp.keeper.x - inp.greg.x, inp.keeper.z - inp.greg.z)
  const ahead = routeArc(plan.route, inp.keeper) > routeArc(plan.route, inp.greg) + AHEAD_M
  if (ahead && routeArc(plan.route, inp.keeper) - routeArc(plan.route, inp.greg) > LETGO_M) return { s: { ...s, phase: 'done', letGo: true }, say, hold: true, face: null }
  const next = () => { s.i++; s.phase = s.i >= plan.stops.length ? 'done' : 'walk' }
  // M554 s7: the set-off cue (first SETOFF_CUE game s of the walk, before his first step): he faces the keeper and waves
  if (s.i === 0 && s.phase === 'walk' && s.t <= SETOFF_CUE) return { s, say, hold: true, face: 'keeper', cue: true, ...(s0.setOff ? {} : { setoff: true }) }
  if (s.phase === 'stop') {
    if (s.t - s.stopT >= LINE_PAUSE * lines(plan.stops[s.i].id)) next()
    return { s, say, hold: true, face: 'look' }
  }
  if (s.phase === 'walk' && inp.atStop) s.phase = 'arrive'
  if (s.phase === 'arrive') {
    const id = plan.stops[s.i].id
    if (d <= STOP_R && id === 'walk-handoff' && s.t - s.saidT < HANDOFF_AFTER) return { s, say, hold: true, face: 'look' }   // M554 s7: a beat after walk-4
    if (d <= STOP_R) { say.push(id); s.said = [...s.said, id]; s.phase = 'stop'; s.stopT = s.t; s.saidT = s.t; s.lagT = null; s.waits = 0; return { s, say, hold: true, face: 'look' } }
    if (ahead) { next(); return { s, say, hold: false, face: null } }   // they ran on: this stop is skipped
  }
  // wandered off behind him: he waits, and says so
  const lag = !ahead && d > WANDER_R
  if (lag) {
    s.lagT ??= s.t
    if (s.waits === 0 && s.t - s.lagT >= WAIT_AFTER && s.t - s.lastWaitT >= WAIT_COOLDOWN) { say.push('walk-wait'); s.said = [...s.said, 'walk-wait']; s.waits = 1; s.lastWaitT = s.t }
    else if (s.waits === 1 && !s.wait2 && s.t - s.lastWaitT >= WAIT2_AFTER) { say.push('walk-wait2'); s.said = [...s.said, 'walk-wait2']; s.waits = 2; s.wait2 = true; s.lastWaitT = s.t }
    return { s, say, hold: true, face: 'keeper' }
  }
  if (d <= BACK_R) { s.lagT = null; s.waits = 0 }
  if (s.phase === 'arrive') return { s, say, hold: true, face: 'keeper' }   // at the stop, the keeper near but not yet in range
  if (s.lagT !== null) return { s, say, hold: true, face: 'keeper' }        // coming back: he waits until they are near again
  return { s, say, hold: false, face: null }
}

// ── M554 s7 (walk 8 N5): WHO E TALKS TO ROUND BONN WHILE THE QUEST IS 'Talk to Bonn.' After the handoff Greg stood 2.6 m off Bonn
// with GREG_E_REACH (6 m) and Bonn only the default 3 m, so at 7 m the prompt read `E · talk to Greg` against the quest. While the
// keeper is sent to Bonn and Greg is off his bench (walking them / heading home), he takes no E, and Bonn's reach grows to
// BONN_SENT_REACH (walk 8: the keeper stood 7 m off her after the handoff). Back on his bench he takes E again (M553's re-talk).
export const BONN_SENT_REACH = 9
export function gladeTalkPick(o: { sentToBonn: boolean; gregSeated: boolean; walking: boolean; touring: boolean }): { greg: boolean; bonnReach: number | undefined } {
  const away = o.sentToBonn && !o.gregSeated
  return { greg: !o.touring && !o.walking && !away, bonnReach: o.sentToBonn ? BONN_SENT_REACH : undefined }
}

/** lark 12-12e quest.walk.follow (M510 walk 9 N2): the tracker's line while Greg walks the keeper (glade:walk-start, 'Lead on.') through
 *  the stops = 'Follow Greg.'; at glade:walk-handoff (or when the walk ends: a let-go walks alone) back to the step's own line. */
export const walkQuest = (step: string, walking: boolean, said: readonly { id: string }[]): string =>
  walking && !said.some(x => x.id === 'walk-handoff') ? WALK_FOLLOW_QUEST : step
