// ── Arena movesets — the canon kits driving the Keeper's Arena (2026-07-22) ─────
//
// The cinematic-battle port: each fighter carries its REAL 4-move kit (engine/moves.ts,
// names canon per CANON/game/moves.md — the one registry) instead of anonymous melee
// bumping. A move is a timed ACTION — windup → execute → recover — with a range, a
// cooldown (replacing PP for real-time), live element effectiveness, and accuracy-vs-agi
// resolved as a VISIBLE dodge (the target sidesteps; nothing whiffs silently).
//
// The 7 states are the 7 choreography verbs the playback renderer performs:
//   solid=strike · compact=shield · expanding=wave · ignite=burst
//   flow=current · scatter=disruption · bind=lock
//
// Everything here is PURE + deterministic (all randomness through the arena rng) so the
// whole fight can be pre-scripted at mount and replayed identically — sim-first, same
// discipline as every cabinet.

import type { Spirit } from '../spirits/spirit'
import {
  getMovesForSpirit, getEffectiveness, effectivenessLabel, hasSTAB, toBattleElement,
  type Move, type MoveState, type StatusId, type BattleElement,
} from './moves'

// ── dials ───────────────────────────────────────────────────────────────────────
export const DMG_SCALE = 1.0          // global damage knob
export const STAB_MULT = 1.15         // same-element move bonus
export const HEAVY_POWER = 60         // power ≥ this ⇒ telegraphed heavy (danger ring, interruptible read)
export const DODGE_AGI_SLOPE = 0.003  // per point of agi difference
export const HIT_FLOOR = 0.55         // even wild swings connect sometimes
export const HIT_CEIL = 0.98          // nothing is a guaranteed hit
export const SIDESTEP = 0.9           // dodge displacement (floor units)
export const STAGE_MULT = 0.22        // per stat stage (±3 cap)

// A stat drop riding a DAMAGING move is a SECONDARY effect and rolls like one — the same way
// `effect` already rolls against effectChance. A dedicated status move (power 0) is the whole
// point of the move, so it still lands every time.
//
// Why this exists: foe stat changes used to apply unconditionally on every hit. `quake_dust`
// (55 power, lv22, pwr-1 AND agi-1) therefore put a foe at 34% power and 34% agility inside
// three hits — at STAGE_MULT 0.22 the -3 floor is 1 - 0.66. That made a spirit one level past
// a learn threshold literally unbeatable, and it read as a "level cliff" because learn levels
// and level gaps move together. It was never level scaling: with levelEdge disabled entirely
// the cliff was unchanged, and a +4 gap that crosses no learn level is perfectly winnable.
export const SECONDARY_STAT_CHANCE = 30
// Sudden-death ramp — a STALEMATE BACKSTOP, not a pacing knob. Keep it barely visible.
//
// ★ DO NOT TUNE TTK WITH THIS (learned the hard way 2026-07-23). The pacing pass first
// shortened fights by moving this to 14s/+16%/s, because it was the one lever that cut
// long fights without disturbing guard, HP or the win-rate bands. Every oracle band went
// green and Alex rejected it on sight: "it's almost like it forced it, with a super crit
// — it's ramping up the damage as the battle progresses." He was right. At that slope a
// hit at 40s is 5.2x an opening hit, so fights stop being won by the fighters and start
// being ended by the clock. The oracle measures WHEN a fight ends, never WHY — a metric
// this knob can satisfy while destroying the feel, which is exactly the trap.
//
// Pacing belongs in HP_MULT (flat: every hit matters the same at 5s and 45s). Left at the
// long-standing 25s/+5%, where a duel finishes before the ramp starts (1.00x), a party
// fight sees ~1.4x, and only a true high-guard grind reaches ~2x — the case it exists for.
export const TIRE_AT = 25             // sudden-death: after this many seconds…
export const TIRE_RAMP = 0.05         // …damage climbs per second (spirits tire; no stall-fests)

// per-state action profile: range (0 = self/cast-in-place), aoe radius (0 = single target)
const STATE_PROFILE: Record<MoveState, { range: number; aoe: number }> = {
  solid:     { range: 1.1, aoe: 0 },
  compact:   { range: 0,   aoe: 0 },
  expanding: { range: 2.4, aoe: 1.4 },
  ignite:    { range: 1.6, aoe: 0 },
  flow:      { range: 1.4, aoe: 0 },   // flow damage moves are close currents; pure buffs are self-range anyway
  scatter:   { range: 2.0, aoe: 0 },
  bind:      { range: 1.8, aoe: 0 },
}
/** M409: a move state's AREA (the aoe radius above, 0 = single target). The Move Workbench's SHOCKWAVE RING reads this same
 *  number for its radius, so the ring a player sees is the area the arena hits (move-fx.ts moveArea). */
export const stateAoe = (s: MoveState): number => STATE_PROFILE[s]?.aoe ?? 0

export interface ArenaMove {
  id: string; name: string
  element: BattleElement; state: MoveState
  power: number; accuracy: number
  windup: number; recover: number; cd: number
  range: number; aoe: number
  heavy: boolean
  effect?: StatusId; effectChance?: number
  selfEffect?: StatusId; selfEffectChance?: number
  statChanges?: Move['statChanges']
  cdLeft: number
}

/** Move → real-time arena action. Cooldown replaces PP: strong + scarce ⇒ long clock. */
export function toArenaMove(mv: Move): ArenaMove {
  const status = mv.power === 0
  const prof = STATE_PROFILE[mv.state]
  const range = status && (!mv.effect || mv.statChanges?.every(c => c.target === 'self')) ? 0 : prof.range
  let windup = status ? 0.55 : 0.5 + (mv.power / 100) * 1.1
  if (mv.priority > 0) windup *= 0.65      // priority moves strike FAST
  if (mv.priority < 0) windup *= 1.3
  return {
    id: mv.id, name: mv.name, element: mv.element, state: mv.state,
    power: mv.power, accuracy: mv.accuracy,
    windup,
    recover: status ? 0.3 : 0.35 + (mv.power / 100) * 0.5,
    cd: 2.2 + mv.power * 0.03 + Math.max(0, 30 - mv.pp) * 0.08,
    range, aoe: prof.aoe,
    heavy: mv.power >= HEAVY_POWER,
    effect: mv.effect, effectChance: mv.effectChance,
    selfEffect: mv.selfEffect, selfEffectChance: mv.selfEffectChance,
    statChanges: mv.statChanges,
    cdLeft: 0,
  }
}

/** A spirit's live arena kit — its canon 4-move pool as timed actions. */
export function kitForSpirit(sp: Spirit): ArenaMove[] {
  const kit = getMovesForSpirit(sp.species, sp.element, sp.level, sp.bond).map(toArenaMove)
  // Every kit carries a telegraphed SIGNATURE swing. The absolute HEAVY_POWER bar only
  // clears at higher levels — below it, no move in the whole matchup is heavy, and the
  // telegraph→react→interrupt loop (the Keeper thesis, the danger rings, brace, flash)
  // silently ceases to exist. Found 2026-07-31: the arena oracle's keeper-skill band had
  // been red since real kits landed (86b2753) for exactly this reason. Promote the kit's
  // strongest damaging move — strong + SLOW: the stretch is what makes it readable.
  if (!kit.some(m => m.heavy)) {
    const top = kit.filter(m => m.power > 0).sort((a, b) => b.power - a.power || b.windup - a.windup)[0]
    if (top) { top.heavy = true; top.windup *= 1.2; top.recover *= 1.1 }
  }
  return kit
}

// ── canon status effects (shimmer-battles.md §5), real-time timers ───────────────
export interface StatusState {
  ignitionT: number      // DOT — burning mana
  regenT: number         // heal over time
  crystallized: boolean  // brittle: grd -20%, next hit +25% then clears
  fortifyT: number       // grd +25% but slowed (locked in place)
  surgeT: number         // rattled: incoming +15%
  erosionT: number       // a random stat stage crumbles every 2s
  erosionTick: number
  anchorT: number        // rooted: no movement, no dodging
}
export const freshStatus = (): StatusState => ({
  ignitionT: 0, regenT: 0, crystallized: false, fortifyT: 0, surgeT: 0, erosionT: 0, erosionTick: 0, anchorT: 0,
})

const STATUS_DUR: Record<StatusId, number> = {
  ignition: 6, regen: 6, crystallize: 0, fortify: 5, surge: 4, erosion: 6, anchor: 3,
}

export interface StageState { pwr: number; grd: number; agi: number }
export const freshStages = (): StageState => ({ pwr: 0, grd: 0, agi: 0 })
export const stageMult = (stage: number) => 1 + STAGE_MULT * Math.max(-3, Math.min(3, stage))

export function applyStatus(st: StatusState, id: StatusId) {
  if (id === 'crystallize') { st.crystallized = true; return }
  if (id === 'ignition') st.ignitionT = Math.max(st.ignitionT, STATUS_DUR.ignition)
  else if (id === 'regen') st.regenT = Math.max(st.regenT, STATUS_DUR.regen)
  else if (id === 'fortify') st.fortifyT = Math.max(st.fortifyT, STATUS_DUR.fortify)
  else if (id === 'surge') st.surgeT = Math.max(st.surgeT, STATUS_DUR.surge)
  else if (id === 'erosion') { st.erosionT = Math.max(st.erosionT, STATUS_DUR.erosion); st.erosionTick = 2 }
  else if (id === 'anchor') st.anchorT = Math.max(st.anchorT, STATUS_DUR.anchor)
}

// ── move selection — instinct, not menus ────────────────────────────────────────
// The spirit reads the fight: sustain when hurt, shield the incoming heavy, otherwise
// throw its best answer to the foe's element. Small rng jitter keeps replays from
// feeling robotic across DIFFERENT fights while staying deterministic per seed.
//
// AI tiers grade DECISION QUALITY, never stats (bosses are stronger because they read
// the fight better, not because their numbers cheat):
//   wild     — instinct: nearest target, loose scoring, late heals
//   trained  — focuses the weakest foe, steadier scoring
//   champion — trained + near-perfect move scoring, earlier sustain, reliable shields
export type ArenaAITier = 'wild' | 'trained' | 'champion'

export interface ChooserView {
  hpFrac: number
  stages: StageState
  fortified: boolean
  incomingHeavy: boolean          // an enemy heavy is winding at me
  targetElement: BattleElement
  targetAnchored: boolean
  defending: boolean              // stance === 'defend' ⇒ no damage windups, kit turns supportive
  tier: ArenaAITier
}

const TIER_JITTER: Record<ArenaAITier, number> = { wild: 0.2, trained: 0.1, champion: 0.02 }

export function chooseMove(kit: ArenaMove[], v: ChooserView, rng: () => number): ArenaMove | null {
  const ready = kit.filter(m => m.cdLeft <= 0)
  if (!ready.length) return null

  // 1) hurt → the kit's sustain (a flow heal / regen move). Champions don't wait until desperate.
  if (v.hpFrac < (v.tier === 'champion' ? 0.55 : 0.45)) {
    const heal = ready.find(m => m.selfEffect === 'regen' && m.power === 0)
    if (heal) return heal
  }
  // 2) a heavy bearing down → raise the shield. Champions always take the read; instinct
  //    skips it when already stacked.
  if (v.incomingHeavy && !v.fortified && (v.tier === 'champion' || v.stages.grd < 2)) {
    const shield = ready.find(m => m.state === 'compact')
    if (shield) return shield
  }
  if (v.defending) {
    // defend stance: supportive casts only — shields, currents, self-buffs; never a damage windup
    const support = ready.filter(m => m.power === 0).filter(m => !selfBuffMaxed(m, v))
    return support[0] ?? null
  }
  // 3) damage moves, scored by what actually bites this foe
  const dmg = ready.filter(m => m.power > 0)
  if (dmg.length) {
    const j = TIER_JITTER[v.tier]
    let best: ArenaMove | null = null, bs = -1
    for (const m of dmg) {
      const s = m.power
        * getEffectiveness(m.element, v.targetElement)
        * (1 - j / 2 + rng() * j)
      if (s > bs) { bs = s; best = m }
    }
    return best
  }
  // 4) nothing but status left — cast it if it still does something
  const status = ready.filter(m => !selfBuffMaxed(m, v))
  return status[0] ?? null
}

function selfBuffMaxed(m: ArenaMove, v: ChooserView): boolean {
  if (!m.statChanges || m.power > 0 || m.effect) return false
  const selfOnly = m.statChanges.every(c => c.target === 'self')
  if (!selfOnly) return false
  // every stat this buff raises is already at +2 or better → skip it
  return m.statChanges.every(c => (v.stages[c.stat as keyof StageState] ?? 0) >= 2)
}

// ── hit resolution helpers ──────────────────────────────────────────────────────
/** Chance for attacker (agi a) to land on defender (effective agi d). Anchored foes can't dodge. */
export function hitChance(accuracy: number, atkAgi: number, defAgi: number, defAnchored: boolean): number {
  if (defAnchored) return 1
  const p = accuracy / 100 + (atkAgi - defAgi) * DODGE_AGI_SLOPE
  return Math.max(HIT_FLOOR, Math.min(HIT_CEIL, p))
}

/** Raw pre-guard damage for a move at sim-time `t` (past TIRE_AT the ramp kicks in — spirits tire, no stall-fests). */
export function moveDamage(atk: number, pwrStage: number, m: ArenaMove, atkElement: BattleElement, defElement: BattleElement, t: number): { base: number; eff: number; label: 'super' | 'weak' | 'neutral' } {
  const eff = getEffectiveness(m.element, defElement)
  const stab = hasSTAB(atkElement, m.element) ? STAB_MULT : 1
  const tire = 1 + Math.max(0, t - TIRE_AT) * TIRE_RAMP
  const base = atk * (m.power / 100) * DMG_SCALE * eff * stab * stageMult(pwrStage) * tire
  return { base, eff, label: effectivenessLabel(eff) }
}

export { getEffectiveness, effectivenessLabel, hasSTAB, toBattleElement }
export type { MoveState, StatusId, BattleElement }
