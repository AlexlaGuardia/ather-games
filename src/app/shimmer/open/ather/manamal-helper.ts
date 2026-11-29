// ── BETA M273 s1 (sprites, 2026-11-29): THE MANA'MAL COMES ON CUE (Forestry first) ───────────────────────────────────────────
// Alex 11-29 (CUT SIGNED 07:2x): a keeper's Mana'mals no longer walk beside her (the trio is the company). A STREAK of one
// skill calls that skill's Mana'mal (only once she has earned one: 15 lesser / 100 true, shared/companion.ts, unchanged):
//   · 5 actions of the skill inside 60 s = she WALKS IN from ~20 m out (never pops in beside you)
//   · she gathers that skill's drops off the ground, 5 at a time, and carries them to your feet (into the bag, as a pick-up)
//   · while she is within 15 m: +10% drop chance on that skill
//   · 20 s after your last action she finishes what she carries, wanders off and is gone out of view
// Canon (Magii [RULED] athernyx 1954ff7): coming on cue = the bond showing (manamals.md:363); the bonus = bond gifts (:364).
// ★ PURE: no React, no loot store, no socket. The view (manamal-helper-view.tsx) hands it the loot near the keeper and the
//   claim / pay hands of ground-loot.ts; she HOLDS a drop with a claim (memory only) and it leaves the save only when paid.
// s1 = pruning (Forestry). The other skills + the Green hangout are s2.
import type { CompanionId } from '../shared/companion'

export const HELPER = {
  /** actions of the skill... */ STREAK_N: 5,
  /** ...inside this window call her */ STREAK_MS: 60_000,
  /** ms after the last action she stays */ STAY_MS: 20_000,
  /** m from the keeper the bonus reaches */ BONUS_R: 15,
  /** the drop-chance bonus (x1.1) */ BONUS: 0.1,
  /** drops she carries at a time */ CARRY_N: 5,
  /** m out she sets off from when called */ ARRIVE_M: 20,
  /** m from the keeper she is gone at (out of view, past the arrival ring) */ GONE_M: 24,
  /** m from the keeper she gathers drops in */ GATHER_R: 15,
  /** m: close enough to a drop to pick it up / to the keeper to hand over */ REACH_M: 0.7, HAND_M: 1.6,
  /** m she waits from the keeper when there is nothing to carry */ IDLE_M: 2.6,
  /** m/s: her walk, and her trot when far (never faster than the keeper's walk, 4.2) */ WALK: 2.4, TROT: 4.0, TROT_PAST: 6,
  /** ms a drop lies before she takes it (ground-loot LOOT_REST_MS: it is seen to fall) */ REST_MS: 600,
  /** the keeper this far away in one frame = travelled: she is gone at once */ JUMP_M: 40,
} as const

export type Phase = 'away' | 'arriving' | 'working' | 'leaving'
export interface Helper {
  phase: Phase
  who: CompanionId | null
  x: number; z: number; yaw: number; v: number
  /** action times not yet spent on a call */ acts: number[]
  /** the last action while she is out (ms) */ last: number
  /** loot ids in her arms */ held: string[]
  /** the drop she walks to */ aim: string | null
  /** where she walks off to */ out: { x: number; z: number } | null
  /** drops she has put in the bag this visit / ever (checks) */ carried: number; trips: number
}
export const newHelper = (): Helper => ({ phase: 'away', who: null, x: 0, z: 0, yaw: 0, v: 0, acts: [], last: 0, held: [], aim: null, out: null, carried: 0, trips: 0 })

export type XZ = { x: number; z: number }
const dist = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z)

/** the actions inside the window (oldest dropped) */
export const inWindow = (acts: readonly number[], now: number) => acts.filter(t => now - t < HELPER.STREAK_MS && t <= now)

/** One action of her skill (a finished prune). `who` = the Mana'mal this keeper earned for the skill (null = none: nobody comes).
 *  Out already: she stays on (the 20 s start over; walking off, she turns back). Away: a streak calls her from ARRIVE_M out. */
export function noteAction(h: Helper, now: number, keeper: XZ, who: CompanionId | null, rand: () => number = Math.random): Helper {
  if (!who) return { ...h, acts: [] }
  if (h.phase !== 'away') return { ...h, last: now, phase: h.phase === 'leaving' ? 'arriving' : h.phase, out: null }
  const acts = [...inWindow(h.acts, now), now]
  if (acts.length < HELPER.STREAK_N) return { ...h, acts }
  const a = rand() * Math.PI * 2, x = keeper.x + Math.sin(a) * HELPER.ARRIVE_M, z = keeper.z + Math.cos(a) * HELPER.ARRIVE_M
  return { ...newHelper(), phase: 'arriving', who, x, z, yaw: Math.atan2(keeper.x - x, keeper.z - z), last: now, trips: h.trips, carried: h.carried }
}

/** Is the bonus on: she is out (not walking off) and within BONUS_R of the keeper. */
export const bonusOn = (h: Helper, keeper: XZ) => (h.phase === 'arriving' || h.phase === 'working') && dist(h, keeper) <= HELPER.BONUS_R
/** The drop-chance multiplier for her skill's roll now. */
export const dropMult = (h: Helper, keeper: XZ) => (bonusOn(h, keeper) ? 1 + HELPER.BONUS : 1)

/** a chance with the bonus, capped at 1 */
export const boosted = (p: number, mult: number) => Math.min(1, p * mult)

export interface Drop { id: string; x: number; z: number; at: number }
export interface Hands {
  /** hold a drop (ground-loot claimLoot as her); false = gone or someone else has it */ claim: (id: string) => boolean
  /** her drops into the bag at the keeper's feet (payLoot as her; what does not fit is set down there) */ pay: (ids: string[]) => void
  /** let go of drops (left the place / travelled): they lie where they lay */ release: (ids: string[]) => void
}

/** a step toward `to`: walk, trot when far; returns the new spot + facing + speed */
function walk(h: Helper, to: XZ, dt: number, stop = 0): Pick<Helper, 'x' | 'z' | 'yaw' | 'v'> & { there: boolean } {
  const dx = to.x - h.x, dz = to.z - h.z, d = Math.hypot(dx, dz)
  if (d <= stop + 1e-6) return { x: h.x, z: h.z, yaw: h.yaw, v: 0, there: true }
  const v = d > HELPER.TROT_PAST ? HELPER.TROT : HELPER.WALK, step = Math.min(d - stop, v * dt)
  return { x: h.x + (dx / d) * step, z: h.z + (dz / d) * step, yaw: Math.atan2(dx, dz), v, there: d - step <= stop + 1e-6 }
}

/** One frame. `drops` = her skill's drops lying in this place (the view filters to tree loot). */
export function tickHelper(h: Helper, now: number, dt: number, keeper: XZ, drops: readonly Drop[], hands: Hands, prevKeeper?: XZ): Helper {
  if (h.phase === 'away') return h
  // travelled (a waymark, a zone hop): her drops lie where they lay and she is gone
  if (prevKeeper && dist(prevKeeper, keeper) > HELPER.JUMP_M) { if (h.held.length) hands.release(h.held); return { ...newHelper(), trips: h.trips, carried: h.carried, acts: [] } }
  const stayOver = now - h.last > HELPER.STAY_MS
  if (h.phase === 'leaving') {
    const out = h.out ?? awayFrom(h, keeper)
    const w = walk(h, out, dt)
    if (dist(w, keeper) >= HELPER.GONE_M || w.there) return { ...newHelper(), trips: h.trips, carried: h.carried }
    return { ...h, ...w, out }
  }
  if (h.phase === 'arriving') {
    const w = walk(h, keeper, dt, HELPER.IDLE_M + 1)
    return { ...h, ...w, phase: w.there ? 'working' : 'arriving' }
  }
  // working: carry a full armful, or the last of it when nothing else lies about / her time is up
  const held = h.held.filter(id => drops.some(d => d.id === id))   // paid by the keeper's own pull meanwhile? then it is gone from her arms
  const free = stayOver ? [] : drops.filter(d => !held.includes(d.id) && now - d.at >= HELPER.REST_MS && dist(d, keeper) <= HELPER.GATHER_R)
  if (held.length && (held.length >= HELPER.CARRY_N || !free.length)) {
    const w = walk(h, keeper, dt, HELPER.HAND_M)
    if (w.there) { hands.pay(held); return { ...h, ...w, held: [], aim: null, carried: h.carried + held.length, trips: h.trips + 1 } }
    return { ...h, ...w, held }
  }
  if (free.length) {
    const aimed = free.find(d => d.id === h.aim) ?? [...free].sort((a, b) => dist(a, h) - dist(b, h))[0]
    const w = walk(h, aimed, dt, HELPER.REACH_M * 0.5)
    if (dist(w, aimed) <= HELPER.REACH_M) {
      if (hands.claim(aimed.id)) return { ...h, ...w, held: [...held, aimed.id], aim: null }
      return { ...h, ...w, held, aim: null }   // someone else has it (the keeper's pull): the next one
    }
    return { ...h, ...w, held, aim: aimed.id }
  }
  if (stayOver) return { ...h, held: [], aim: null, phase: 'leaving', out: awayFrom(h, keeper), v: 0 }
  // nothing to do: wait near the keeper
  const w = dist(h, keeper) > HELPER.IDLE_M + 1.5 ? walk(h, keeper, dt, HELPER.IDLE_M) : { x: h.x, z: h.z, yaw: Math.atan2(keeper.x - h.x, keeper.z - h.z), v: 0 }
  return { ...h, x: w.x, z: w.z, yaw: w.yaw, v: w.v, held, aim: null }
}

/** where she wanders off to: straight on away from the keeper, out past GONE_M */
export function awayFrom(h: XZ, keeper: XZ): XZ {
  let dx = h.x - keeper.x, dz = h.z - keeper.z, d = Math.hypot(dx, dz)
  if (d < 1e-3) { dx = 0; dz = 1; d = 1 }
  const k = (HELPER.GONE_M + 2) / d
  return { x: keeper.x + dx * k, z: keeper.z + dz * k }
}

/** The Forestry Mana'mal this keeper has earned, the true one first (null = none yet). */
export function forestryHelperOf(met: readonly CompanionId[]): CompanionId | null {
  return met.includes('rootback') ? 'rootback' : met.includes('drifthorn') ? 'drifthorn' : null
}

// ── the one live helper on this page (the view ticks it; the page notes actions and asks for the bonus) ──
// ★ HER CLOCK IS THE FRAME CLOCK (the view adds each frame's capped dt), not Date.now: the 60 s streak, the 20 s stay and her
//   walk all run on the one clock the prune's channel runs on, so a slow frame rate (a phone at 5 fps, a hidden tab) cannot
//   send her off before she has walked her round (the first prod check, swiftshader: wall time ran ~3x ahead of her steps).
let live: Helper = newHelper()
let clock = 0
export const helperClock = () => clock
export const advanceHelperClock = (dtS: number) => { clock += Math.max(0, Math.min(0.25, dtS)) * 1000 }
let bonusRolls = 0
export const helperNow = () => live
export const setHelperNow = (h: Helper) => { live = h }
/** the page, on a finished prune */
export function notePrune(keeper: XZ, who: CompanionId | null, now = clock) { live = noteAction(live, now, keeper, who) }
/** the page, as a prune's roll is made: the multiplier (and a count of rolls made with the bonus on, for the check) */
export function pruneMult(keeper: XZ): number { const m = dropMult(live, keeper); if (m > 1) bonusRolls++; return m }
export const bonusRollCount = () => bonusRolls
export const _resetHelper = () => { live = newHelper(); bonusRolls = 0 }
