// ── THE SPINE'S ACT 5: BRIGHTSTEAD'S TOWER (BETA M402 s5; behind ?spine=1) ─────────────────────────────────────────────────
// Plan docs/plans/tutorial-spine-2026-12-03.md act 5 + 'Champion tower = the GENERATOR (M360)'. Lines: lark 12-03k ACT 5, signed
// (shared/spine-champion-lines.ts, word for word).
//   enter  act 4 on the tour (split 'tour') -> act 5 when the tour is DONE (the signed quest.b1.done: glade-tutorial tourDone)
//          AND Otto's pad VISITED (M404 s5, Alex 12-04 ruling A: his teach line heard at the pad counts; binding stays tier 3). The
//          act-4 slice has no spine-level 'tour done' signal yet, so this reads both live saves (read-only). Checked at E on Greg.
//   ask    E at Greg: greg.b2.ask.1-2, t5.ask.3-5, the scene + b2.ask.5, t5.ask.6 > I'll go. / > Not yet. Either answer = the ask
//          heard (Spine.asked): the map opens Brightstead (M403 openMapPlace) + 'Map updated. Brightstead.'; then b2.go / b2.wait.
//          A re-talk while the quest is open = greg.t5.bark.open.
//   tower  Brightstead's tower = the M360 GENERATOR's tower (tower.ts buildTower), stood at the SAME site ?tower=1 uses (near
//          Gregory's waymark, the Wilds arrival: REUSED, not a second one), seeded PER KEEPER (champTowerSeed). The map's
//          Brightstead row becomes a stop that sets the keeper down at its door. Marker: the door ('champion'), then the roof
//          ('tower-top'). Quest: find -> climb -> defeat.
//   fall   the roof's wave, then the big one (roof-boss.ts: the existing Wilds champion + its crumble) falls -> Spine.felled ->
//          act 6 (advance), HUD 'Zone cleared' + 'This ground is clear.' + 'Go back to Greg at the Glade.'; the marker on Greg.
//   back   act 6, first E at Greg: greg.t5.back.1-2 (once, Spine.back), then straight on into act 6's fold talk (spine-fold.ts).
// ★ PURE. Without the flag none of this is read: Brightstead stays a map row with no door and no tower stands.
import type { TalkNode } from '../shared/npc-talk'
import { ANSWERS } from './greg-talk'
import { advance, type Spine } from '../shared/spine'
import type { Tower } from './tower'
import { ASK_SCENE, ASK_SCENE_AT, ASK_SCRIPT, BACK_SCRIPT, CHAMP_LINES, CHOICE_GO, CHOICE_WAIT } from '../shared/spine-champion-lines'

// ── the order ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** act 4 -> 5: on the tour, the tour walked AND Otto's pad done. Anything else = unchanged. */
export function champEnter(s: Spine, tourDone: boolean, ottoDone: boolean): Spine {
  if (s.done || s.act !== 4 || !s.glade || s.split !== 'tour' || !tourDone || !ottoDone) return s
  return advance(s, 4)
}
export const heardAsk = (s: Spine): Spine => (s.act !== 5 || s.asked ? s : { ...s, asked: true })
/** how near (m, flat) the tower's door counts as found */
export const DOOR_REACH = 12
export const reachDoor = (s: Spine, dist: number): Spine => (s.act !== 5 || !s.asked || s.found || !(dist <= DOOR_REACH) ? s : { ...s, found: true })
/** on the roof (a keeper who came up without the door still found the tower) */
export const reachRoof = (s: Spine): Spine => (s.act !== 5 || !s.asked || s.climbed ? s : { ...s, found: true, climbed: true })
/** the big one on the roof fell: act 5 ends -> act 6 (only once asked; never from any other act) */
export function fellBigOne(s: Spine): Spine {
  if (s.done || s.act !== 5 || !s.asked || s.felled) return s
  return advance({ ...s, found: true, climbed: true, felled: true }, 5)
}
export const heardBack = (s: Spine): Spine => (s.act !== 6 || !s.felled || s.back ? s : { ...s, back: true })

/** Brightstead's tower stands for a keeper on the spine once Greg has asked (and stays: the tower is the city's, not the quest's) */
export const champTowerOn = (s: Spine | null): boolean => !!s && s.asked
/** the map's Brightstead row is a stop (travels to the door) while act 5 is open */
export const brightsteadGo = (s: Spine | null): boolean => !!s && !s.done && s.act === 5 && s.asked

// ── the tower, per keeper ────────────────────────────────────────────────────────────────────────────────────────────
/** a keeper's own Brightstead tower seed: FNV-1a of who is playing (the save owner id; anonymous = the chosen name), short,
 *  [a-z0-9-] (tower.ts seeds). Same keeper = same tower on every load and every page. */
export function champTowerSeed(keeper: string | null | undefined): string {
  const k = (keeper ?? '').trim() || 'anon'
  let h = 0x811c9dc5
  for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return `bs-${h.toString(36)}`
}
/** standing on the tower's roof (inside the footprint, at the roof's height) */
export function onTowerRoof(t: Tower, x: number, y: number, z: number): boolean {
  return x >= t.x0 && x <= t.x0 + t.w && z >= t.z0 && z <= t.z0 + t.d && y >= t.roofY - 1.5
}
/** the marker's spots: the door (outside it), the roof's middle (the route's last waypoint) */
export const doorSpot = (t: Tower) => ({ x: t.door.x, z: t.door.z })
export const topSpot = (t: Tower) => { const p = t.route[t.route.length - 1] ?? t.door; return { x: p.x, z: p.z } }

// ── E at Greg ────────────────────────────────────────────────────────────────────────────────────────────────────────
export type SChampSeg = 'ask' | 'go' | 'wait' | 'bark' | 'back'
export interface SChampCursor { seg: SChampSeg; i: number }
/** where E at Greg starts under the spine's act 5 (and act 6's first E: the welcome back); null = not act 5's */
export function spineChampStart(s: Spine | null): SChampCursor | null {
  if (!s || s.done) return null
  if (s.act === 5) return s.asked ? { seg: 'bark', i: 0 } : { seg: 'ask', i: 0 }
  if (s.act === 6 && s.felled && !s.back) return { seg: 'back', i: 0 }
  return null
}
export interface SChampActs {
  go: (c: SChampCursor | null) => void
  /** the ask heard (either answer): Spine.asked + the map opens Brightstead */
  asked: () => void
  /** greg.t5.back.2 answered: Spine.back, then on into act 6's fold talk */
  back: () => void
}
const L = (id: string) => CHAMP_LINES[id]
const bye = (act: SChampActs) => ({ label: ANSWERS.bye, pick: () => act.go(null) })
export function spineChampNode(c: SChampCursor, act: SChampActs): TalkNode {
  if (c.seg === 'ask') {
    const k = Math.max(0, Math.min(c.i, ASK_SCRIPT.length - 1)), line = L(ASK_SCRIPT[k]), scene = k === ASK_SCENE_AT ? ASK_SCENE : undefined
    if (k < ASK_SCRIPT.length - 1) return { line, scene, options: [{ label: ANSWERS.more, pick: () => act.go({ seg: 'ask', i: k + 1 }) }] }
    return { line, options: [
      { label: CHOICE_GO, pick: () => { act.asked(); act.go({ seg: 'go', i: 0 }) } },
      { label: CHOICE_WAIT, pick: () => { act.asked(); act.go({ seg: 'wait', i: 0 }) } },
    ] }
  }
  if (c.seg === 'go') return { line: L('greg.b2.go'), options: [bye(act)] }
  if (c.seg === 'wait') return { line: L('greg.b2.wait'), options: [bye(act)] }
  if (c.seg === 'bark') return { line: L('greg.t5.bark.open'), options: [bye(act)] }
  const k = Math.max(0, Math.min(c.i, BACK_SCRIPT.length - 1)), line = L(BACK_SCRIPT[k])
  if (k < BACK_SCRIPT.length - 1) return { line, options: [{ label: ANSWERS.more, pick: () => act.go({ seg: 'back', i: k + 1 }) }] }
  return { line, options: [{ label: ANSWERS.more, pick: () => act.back() }] }
}
