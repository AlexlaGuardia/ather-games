// VORANYX life game (M544 s2): named lives, runs, falls, the memorial hall and the legacy pool. Pure, no UI;
// nothing in the live game imports this yet. Plan: docs/plans/m544-voranyx-mobile-plan.md v2 §1, §3, §4.
// Device-level store (the mobile app has no keeper). If these keys ever live on the site, add them to
// KEEPER_KEY_SPECS + OWNERS first.
import { ELEMENTS, type Element } from './voranyx'
import {
  LEGACY_CAP, NODES, PAIR_KEY, SHEDS, emptySeeds, newWheel, shedsOf, sizeCap, stageKey,
  type Pair, type WheelState,
} from './wheel'
import type { Store } from './progress'

export const SLOTS = 3
export const MEMORIAL_KEEP = 50
export const LIVES_KEY = 'voranyx.lives.v1'
export const MEMORIAL_KEY = 'voranyx.memorial.v1'
export const LEGACY_KEY = 'voranyx.legacy.v1'
export const RETURN_AT = 60 // s of run time before the return chip shows
export const RETURN_SINK = 3 // s sink, still hittable
export const PIPS = 5 // growth bar pips per run = max points per run
export const PIP_SHARE = 0.2 // 1 pip = gross intake equal to 20% of the CURRENT size cap

export interface Life {
  name: string
  hatched: number // epoch ms
  wheel: WheelState
  peak: number // peak length over every run
  timeAlive: number // s, every run
  runs: number // runs survived (ended in a return)
}
export interface Account {
  slots: (Life | null)[]
  memorial: MemorialCard[] // newest first
  legacy: number // account-wide pool, capped at LEGACY_CAP
}
export type Cause = 'rival' | 'coil' | 'giant' // `the void` is retired: the arena edge is a sleeping giant
export const CAUSE_KEY: Record<Cause, string> = {
  rival: 'voranyx.card.cause.rival',
  coil: 'voranyx.card.cause.coil',
  giant: 'voranyx.card.cause.giant',
}
export interface MemorialCard {
  name: string
  niche: Element
  sheds: number
  stage: string | null // `voranyx.shed.N` key, null = the blank thread
  pair: Pair | null // the second colour SHOWN at the end (bought after the last shed = never shown)
  peak: number
  timeAlive: number
  runs: number
  cause: Cause
  hatched: number
  fell: number
}
// what one run hands back to the life
export interface RunResult {
  intake: number // gross mass eaten this run
  seeds: Partial<Record<Element, number>> // seeds eaten this run, by element
  peak: number // peak length this run
  seconds: number
}

export const newAccount = (): Account => ({ slots: Array(SLOTS).fill(null), memorial: [], legacy: 0 })

// name: 1-14 chars, letters / space / - / '
const NAME_RE = /^[\p{L} '-]{1,14}$/u
export const validName = (s: string) => NAME_RE.test(s) && s.trim().length > 0

// the free points a new hatch starts from (a floor, not spent by hatching)
export const legacyGrant = (a: Account) => Math.min(a.legacy, LEGACY_CAP)

export function hatch(a: Account, slot: number, name: string, niche: Element, now: number):
  { ok: true; a: Account } | { ok: false; why: 'slot' | 'taken' | 'name' | 'niche' } {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS) return { ok: false, why: 'slot' }
  if (a.slots[slot]) return { ok: false, why: 'taken' }
  if (!validName(name)) return { ok: false, why: 'name' }
  if (!ELEMENTS.includes(niche)) return { ok: false, why: 'niche' }
  const life: Life = { name: name.trim(), hatched: now, wheel: newWheel(niche, legacyGrant(a)), peak: 0, timeAlive: 0, runs: 0 }
  const slots = a.slots.slice()
  slots[slot] = life
  return { ok: true, a: { ...a, slots } }
}

export const pipSize = (w: WheelState) => PIP_SHARE * sizeCap(w)
export const growthPips = (intake: number, w: WheelState) => Math.max(0, Math.min(PIPS, Math.floor(intake / pipSize(w))))
export const canReturn = (runSeconds: number) => runSeconds >= RETURN_AT

// a return: the serpent lives, the run's points and seeds are banked
export function endRunReturn(a: Account, slot: number, r: RunResult): Account {
  const life = a.slots[slot]
  if (!life) return a
  const seeds = { ...life.wheel.ateSeeds }
  for (const el of ELEMENTS) seeds[el] += Math.max(0, r.seeds[el] ?? 0)
  const wheel: WheelState = { ...life.wheel, points: life.wheel.points + growthPips(r.intake, life.wheel), ateSeeds: seeds }
  const slots = a.slots.slice()
  slots[slot] = {
    ...life, wheel, peak: Math.max(life.peak, r.peak), timeAlive: life.timeAlive + r.seconds, runs: life.runs + 1,
  }
  return { ...a, slots }
}

// the pair whose layers are on the body now (shown only through a shed)
export function shownPair(w: WheelState): Pair | null {
  for (const [id, l] of Object.entries(w.shownJunction)) if (l > 0) return NODES.get(id)?.pair ?? null
  return null
}

// a fall: hardcore. The run's points and seeds die with it, the life and its wheel are gone, a memorial card is
// written, and its sheds feed the legacy (+1 per shed reached, the pool capped at LEGACY_CAP)
export function endRunFall(a: Account, slot: number, r: RunResult, cause: Cause, now: number): Account {
  const life = a.slots[slot]
  if (!life) return a
  const sheds = shedsOf(life.wheel)
  const card: MemorialCard = {
    name: life.name,
    niche: life.wheel.niche,
    sheds,
    stage: stageKey(life.wheel),
    pair: shownPair(life.wheel),
    peak: Math.max(life.peak, r.peak),
    timeAlive: life.timeAlive + r.seconds,
    runs: life.runs,
    cause,
    hatched: life.hatched,
    fell: now,
  }
  const slots = a.slots.slice()
  slots[slot] = null
  return {
    slots,
    memorial: [card, ...a.memorial].slice(0, MEMORIAL_KEEP),
    legacy: Math.min(LEGACY_CAP, a.legacy + Math.min(SHEDS, sheds)),
  }
}

export const pairKey = (p: Pair | null) => (p ? PAIR_KEY[p] : null)

// ---- store ----
export function save(s: Store, a: Account) {
  s.setItem(LIVES_KEY, JSON.stringify(a.slots))
  s.setItem(MEMORIAL_KEY, JSON.stringify(a.memorial))
  s.setItem(LEGACY_KEY, String(a.legacy))
}
const parse = <T>(s: Store, k: string): T | null => { try { const v = s.getItem(k); return v ? JSON.parse(v) : null } catch { return null } }
const okLife = (x: unknown): x is Life => {
  const l = x as Life
  return !!l && typeof l.name === 'string' && !!l.wheel && ELEMENTS.includes(l.wheel.niche) && typeof l.wheel.levels === 'object'
}
export function load(s: Store): Account {
  const a = newAccount()
  const slots = parse<unknown[]>(s, LIVES_KEY)
  if (Array.isArray(slots)) for (let i = 0; i < SLOTS; i++) {
    const l = slots[i]
    if (okLife(l)) a.slots[i] = { ...l, wheel: { ...newWheel(l.wheel.niche), ...l.wheel, ateSeeds: { ...emptySeeds(), ...l.wheel.ateSeeds } } }
  }
  const mem = parse<MemorialCard[]>(s, MEMORIAL_KEY)
  if (Array.isArray(mem)) a.memorial = mem.filter((c) => c && typeof c.name === 'string').slice(0, MEMORIAL_KEEP)
  const lg = parse<number>(s, LEGACY_KEY)
  a.legacy = Math.max(0, Math.min(LEGACY_CAP, Math.floor(Number(lg) || 0)))
  return a
}
