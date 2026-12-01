// BETA M361 (Alex 12-01: "i want to see how many hollows we can get in the wilds as it is now to have a base number").
// A STRESS-TEST flag, ?hollowtest=N, and nothing else: OFF without the flag, and with it the Wilds keep N Hollows round the
// keeper (today's bodies, today's AI, today's packs) instead of the strays' 7 / 11, topped back up as they fall, so a frame can
// be read at N = 12 / 24 / 48 / 96 / 150. Solo only (a party runs the real rules), no champion wakes, and the keeper does not go
// down (a harness, not balance: the reading must not end in a revive). ★ PURE: combat-layer.tsx does the wiring.
import { spawnHollow, groupPack, PACK, FLOATER, type Combat, type CombatEvent, type Terrain, type HollowKind } from './combat'

/** the most a test may ask for (a typo of 1500 must not hang a page). 500 since 12-01 (Alex: find the limit); the ring is NOT widened
 *  for it: today's ring places 500 (hollow-test.test, flat and half-blocked ground), so every N is read at the same reach. */
export const HOLLOWTEST_MAX = 500
/** where the test bodies rise: inside the notice range, out of arm's reach, so they are in view and close in */
export const RING = { min: 14, max: 38 } as const
/** the keeper's hp under the flag (no reading ends in a revive) */
export const TEST_HP = 1e6

/** ?hollowtest=N -> N (1..HOLLOWTEST_MAX), anything else -> 0 = off */
export function hollowTestN(search: string): number {
  const v = new URLSearchParams(search).get('hollowtest')
  if (v === null || !/^\d+$/.test(v)) return 0
  return Math.min(HOLLOWTEST_MAX, Number(v))
}

/** the readings the layer keeps under the flag (checks read them: __ather.hollowTest) */
export interface HollowTestStats { n: number; have: number; spawned: number; simMs: number[]; popMs: number }
export const newTestStats = (n: number): HollowTestStats => ({ n, have: 0, spawned: 0, simMs: [], popMs: 0 })
export function noteSim(S: HollowTestStats, ms: number) { S.simMs.push(ms); if (S.simMs.length > 240) S.simMs.shift() }

/** Keep N Hollows round (kx, kz): shamblers in today's packs with today's floater share (poolers left out: they pool into one
 *  body, so N would not hold). Returns how many it spawned. `rand` is the caller's (the layer passes Math.random). */
export function testTopUp(c: Combat, T: Terrain, kx: number, kz: number, n: number, rand: () => number = Math.random): number {
  const may = (x: number, z: number) => T.walkable(x, z) && Number.isFinite(T.heightAt(x, z))
  let have = c.hollows.length, made = 0
  for (let tries = 0; have < n && tries < n * 3; tries++) {
    const a = rand() * Math.PI * 2, r = RING.min + rand() * (RING.max - RING.min)
    const x = kx + Math.cos(a) * r, z = kz + Math.sin(a) * r
    if (!may(x, z)) continue
    const want = Math.min(n - have, PACK.min + Math.floor(rand() * (PACK.max - PACK.min + 1)))
    const ids: number[] = []
    let floaters = 0
    for (let mt = 0; ids.length < want && mt < want * 4; mt++) {
      const ma = rand() * Math.PI * 2, mr = ids.length ? 1 + rand() * PACK.spread : 0
      const mx = x + Math.cos(ma) * mr, mz = z + Math.sin(ma) * mr
      if (!may(mx, mz)) continue
      const kind: HollowKind = floaters < PACK.floaters && rand() < FLOATER.share ? 'floater' : 'shambler'
      if (kind === 'floater') floaters++
      ids.push(spawnHollow(c, T, mx, mz, kind).id)
    }
    have += ids.length; made += ids.length
    if (ids.length) groupPack(c, ids)
  }
  return made
}

/** the harness half: the keeper stays up (set once, refilled each top-up) */
export function holdKeeper(c: Combat) { c.keeper.maxHp = TEST_HP; c.keeper.hp = TEST_HP }

/** A stress test PAYS NOTHING (it is a public URL flag): what the page hears of the fight under ?hollowtest. No grey-matter pickup,
 *  and no kill counts (a kill's spirit growth, page.tsx onCombat): every hit reads as a hit, never a kill. The layer's own looks
 *  and sounds read the sim's events before this, so the fight looks and sounds the same. Off (n = 0) = the events as they are. */
export function unpaid(evs: CombatEvent[], n: number): CombatEvent[] {
  if (!n) return evs
  return evs.filter(e => e.kind !== 'pickup').map(e => e.kind === 'hit' && e.killed ? { ...e, killed: false } : e)
}

/** p-th percentile of a list (0..1) */
export function pct(v: readonly number[], p: number): number {
  if (!v.length) return 0
  const s = [...v].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]
}
