// VORANYX life game (M544 s3): one dive of a named serpent, as the desktop page plays it behind ?lives=1.
// Pure: the page feeds it the sim's tick events + world time; it answers when the return chip shows, when the 3 s sink is
// done, and hands lives.ts the RunResult. Plan: docs/plans/m544-voranyx-mobile-plan.md v2 §3, §4 (Return).
import type { Element, LifeDive, TickEvents } from './voranyx'
import { RETURN_AT, RETURN_SINK, growthPips, type Cause, type Life, type RunResult } from './lives'
import { coilLevels, forageOf, sizeCap, skinOn, startMass } from './wheel'
import { SILT_SIM } from './silt'

export interface LifeRun {
  slot: number
  t0: number // world time the dive began
  intake: number // gross mass eaten this run
  seeds: Partial<Record<Element, number>>
  peak: number
  sinkAt: number | null // world time the return was pressed (the 3 s sink), null = not sinking
}

// M559: + the forage/perk multipliers (plan §2b). M557: + the spare skin (bought to L3). s5: the dive also carries its coil levels (turn rule §2d) and the solo Silt (rival archetypes + hazards, lib/silt.ts)
export const diveOf = (life: Life): LifeDive =>
  ({ startMass: startMass(life.wheel), cap: sizeCap(life.wheel), niche: life.wheel.niche, coil: coilLevels(life.wheel), sim: SILT_SIM, skin: skinOn(life.wheel), forage: forageOf(life.wheel) })

export const newRun = (slot: number, t0: number, startPeak: number): LifeRun =>
  ({ slot, t0, intake: 0, seeds: {}, peak: startPeak, sinkAt: null })

// one sim frame: count what the player ate (gross, before the cap) and its peak
export function feed(r: LifeRun, ev: Pick<TickEvents, 'gain' | 'seedEls'>, mass: number): LifeRun {
  if (!ev.gain && !ev.seedEls.length && mass <= r.peak) return r
  const seeds = { ...r.seeds }
  for (const el of ev.seedEls) seeds[el] = (seeds[el] ?? 0) + 1
  return { ...r, intake: r.intake + Math.max(0, ev.gain), seeds, peak: Math.max(r.peak, mass) }
}

export const runSeconds = (r: LifeRun, t: number) => Math.max(0, t - r.t0)
// the return chip: from 60 s of run time, and not once the sink has begun
export const returnShown = (r: LifeRun, t: number) => r.sinkAt === null && runSeconds(r, t) >= RETURN_AT
// s3b: whole seconds left before the return chip opens (0 = open); the HUD counts it down
export const returnIn = (r: LifeRun, t: number) => Math.max(0, Math.ceil(RETURN_AT - runSeconds(r, t)))
export const startSink = (r: LifeRun, t: number): LifeRun => (returnShown(r, t) ? { ...r, sinkAt: t } : r)
export const sinking = (r: LifeRun) => r.sinkAt !== null
// 0..1 through the sink (the serpent fades down as it goes)
export const sinkProgress = (r: LifeRun, t: number) => (r.sinkAt === null ? 0 : Math.min(1, (t - r.sinkAt) / RETURN_SINK))
export const sinkDone = (r: LifeRun, t: number) => r.sinkAt !== null && t - r.sinkAt >= RETURN_SINK

export const resultOf = (r: LifeRun, t: number): RunResult => ({ intake: r.intake, seeds: r.seeds, peak: Math.round(r.peak), seconds: runSeconds(r, t) })
// the growth bar's pips this run (what a return would bank)
export const runPips = (r: LifeRun, life: Life) => growthPips(r.intake, life.wheel)

// the sim's fall -> the card's cause. The arena edge is a sleeping giant (`the void` retired, 12-11d), and so is a giant's
// coil in the open (s5). The sim has no own-coil fall yet (the arcade never let a head strike its own body).
export const causeOf = (c: TickEvents['cause']): Cause => (c === 'edge' || c === 'giant' ? 'giant' : 'rival')
