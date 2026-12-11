// ── THE TUTORIAL '!' (BETA M212, Alex 11-26: 'a 3d "!" over the quest targets head to kind of guide the player during the
// tutorial') ─ PURE. The First Steps line (ather/first-steps.ts) points at the CURRENT step's target in each zone (Greg, the tour
// stop, the gate; in the Wilds the stone / the settlement / the big one). The '!' stands over the one in THIS zone: one at a time,
// it moves when the step does (the entry is re-posted), and it is gone with the line once First Steps is done.
// It sits WITH M63's compass glare + trail (quest-guide.tsx draws both), never instead of them.
import { FIRST_STEPS_ID } from '../ather/first-steps'
import type { JournalEntry, Zone } from './journal'

/** metres over the target's ground: clears Greg's head (~1.8 m) and a friend's */
export const BANG_Y = 2.75
/** the '!' grows a little with distance: scale 1 within ~14 m, up to BANG_MAX_SCALE (3) at its show range. */
export const BANG_NEAR = 14, BANG_MAX_SCALE = 3
export const bangScale = (dist: number) => Math.min(BANG_MAX_SCALE, Math.max(1, dist / BANG_NEAR))
/** M350 s3 (Alex 12-01 21:57 /looks: "the exclamation mark shouldn't be visible from there.. once the player gets closer (50m) the
 *  mark appears over the target's head"): the '!' shows ONLY within BANG_SHOW m of the keeper. It fades in over the last BANG_FADE m
 *  at the edge (no pop). From further off the compass's one glaring First Steps mark still points the way (journal.ts hold.mark).
 *  Undoes the s2 far-grow (cap 18 + no fog, read across ~225 m). 1 = full, 0 = hidden. */
export const BANG_SHOW = 50, BANG_FADE = 8
export const bangAlpha = (dist: number) => Math.min(1, Math.max(0, (BANG_SHOW - dist) / BANG_FADE))

/** M535 s6 (Hollis's act-4 talk: the '!' stood over his shop sign's words): while a talk bubble is up (npc-face talkAt) within
 *  BANG_TALK_R m (x/z) of the '!' spot, the '!' steps aside: you found who it pointed at, and it would sit over them (and their sign)
 *  in the talk view. It comes back when the bubble goes (the step not done yet). The tutorial already does this beat by beat
 *  (its talk beats carry guide 'none'); this covers every talk the spine's trail points at. */
export const BANG_TALK_R = 3
export const bangTalkHides = (spot: { x: number; z: number }, talk: { x: number; z: number } | null) => !!talk && Math.hypot(talk.x - spot.x, talk.z - spot.z) < BANG_TALK_R

/** M535 s7 (Alex look 12-11: from the street the '!' over Hollis stood ON his shop sign's words, 'THE MAN!CH SHOP'): a sign near a '!'
 *  spot registers its top edge here (setBangClear, from the view that draws it); a '!' within `r` m (x/z) of it rides over that top
 *  instead of BANG_Y, its lowest point (the dot's rim, grown with distance, plus the bob) BANG_CLEAR_GAP m above the edge. It stands
 *  at the spot (in front of the board), so from the ground it projects above the board's top too. */
export interface BangClear { x: number; z: number; r: number; top: number }
export const BANG_CLEAR_GAP = 0.15, BANG_DOT_RIM = 0.17, BANG_BOB = 0.12
const clears = new Map<string, BangClear>()
export const setBangClear = (key: string, c: BangClear | null) => { if (c) clears.set(key, c); else clears.delete(key) }
export const bangClears = (): BangClear[] => [...clears.values()]
/** the '!' group's y (before the bob): BANG_Y over the ground, or over any registered sign it stands at */
export function bangBaseY(groundY: number, spot: { x: number; z: number }, scale: number, cl: readonly BangClear[] = bangClears()): number {
  let y = groundY + BANG_Y
  for (const c of cl) if (Math.hypot(spot.x - c.x, spot.z - c.z) < c.r) y = Math.max(y, c.top + BANG_CLEAR_GAP + BANG_DOT_RIM * scale + BANG_BOB)
  return y
}

export function bangSpot(entries: readonly JournalEntry[], zone: Zone): { x: number; z: number } | null {
  const e = entries.find(x => x.id === FIRST_STEPS_ID && !x.struck)
  if (!e) return null
  const at = [...(e.where ? [e.where] : []), ...(e.also ?? [])].find(w => w.zone === zone)
  return at ? { x: at.x, z: at.z } : null
}
