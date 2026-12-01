// npx tsx src/app/shimmer/open/ather/hollow-test.test.ts
// BETA M361: the ?hollowtest=N stress flag. Off without it; with it N Hollows round the keeper, kept at N; the layer only wires it.
import { readFileSync } from 'node:fs'
import { newCombat, stepCombat, PACK, type Terrain } from './combat'
import { hollowTestN, testTopUp, holdKeeper, pct, RING, HOLLOWTEST_MAX, TEST_HP } from './hollow-test'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const FLAT = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
let s = 7; const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }

// the url
ok(hollowTestN('') === 0, 'no flag = off')
ok(hollowTestN('?hollows2=1') === 0, 'another flag = off')
ok(hollowTestN('?hollowtest=48') === 48, '?hollowtest=48 = 48')
ok(hollowTestN('?hour=1&hollowtest=96&x=1') === 96, 'among other flags')
ok(hollowTestN('?hollowtest=0') === 0, '0 = off')
ok(hollowTestN('?hollowtest=abc') === 0 && hollowTestN('?hollowtest=-5') === 0 && hollowTestN('?hollowtest=1e3') === 0, 'junk = off')
ok(hollowTestN('?hollowtest=1500') === HOLLOWTEST_MAX, `clamped to ${HOLLOWTEST_MAX}`)

// the top-up: exactly N, in the ring, packs, no poolers
for (const n of [12, 24, 48, 96, 150]) {
  const c = newCombat(3)
  const made = testTopUp(c, FLAT, 10, -5, n, rand)
  ok(made === n && c.hollows.length === n, `N=${n}: ${c.hollows.length} bodies`)
  ok(c.hollows.every(h => { const d = Math.hypot(h.x - 10, h.z + 5); return d >= RING.min - 1 - PACK.spread && d <= RING.max + 1 + PACK.spread }), `N=${n}: all round the keeper`)
  ok(c.hollows.every(h => h.kind !== 'pooler'), `N=${n}: no poolers (they pool, N would not hold)`)
  ok(c.hollows.every(h => h.pack !== undefined), `N=${n}: every body in a pack`)
  const packs = new Map<number, number>(); for (const h of c.hollows) if (h.kind === 'floater') packs.set(h.pack!, (packs.get(h.pack!) ?? 0) + 1)
  ok([...packs.values()].every(v => v <= PACK.floaters), `N=${n}: at most ${PACK.floaters} floater a pack (today's mix)`)
}
{ // kept at N: a fallen few are put back, a full ring gets nothing
  const c = newCombat(4); testTopUp(c, FLAT, 0, 0, 24, rand)
  ok(testTopUp(c, FLAT, 0, 0, 24, rand) === 0, 'full = nothing added')
  c.hollows.splice(0, 5)
  ok(testTopUp(c, FLAT, 0, 0, 24, rand) === 5 && c.hollows.length === 24, 'five fell, five back')
  for (let i = 0; i < 120; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, 1 / 60)
  ok(c.hollows.length === 24, 'the real step keeps them (no cull inside the ring)')
}
{ const c = newCombat(9); ok(testTopUp(c, FLAT, 0, 0, 12, () => 0.01) === 12 && c.hollows.some(h => h.kind === 'floater') && c.hollows.some(h => h.kind === 'shambler'), 'floaters among shamblers') }
{ // unwalkable ground: none
  const c = newCombat(5), NO = { heightAt: () => 0, walkable: () => false } as unknown as Terrain
  ok(testTopUp(c, NO, 0, 0, 12, rand) === 0, 'no walkable ground = no bodies')
}
{ const c = newCombat(6); holdKeeper(c); ok(c.keeper.hp === TEST_HP && c.keeper.maxHp === TEST_HP, 'the keeper held up') }
ok(pct([5, 1, 3, 2, 4], 0.5) === 3 && pct([], 0.9) === 0 && pct([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.95) === 10, 'pct')

// the wiring: off without the flag (every hook reads HT.n first), solo only, no champion under it
const L = readFileSync(new URL('./combat-layer.tsx', import.meta.url), 'utf8')
ok(/hollowTestN\(window\.location\.search\)/.test(L), 'the layer reads the flag from its url')
ok(/if \(HT\.n && !net\.current\.share\)/.test(L), 'the top-up runs only under the flag, solo')
ok(/else if \(!HT\.n && !C\.remote && !C\.champ/.test(L), 'no champion wakes under the flag')
ok(/const simAt = HT\.n \? performance\.now\(\) : 0/.test(L), 'the sim is timed only under the flag')
console.log(`hollow-test: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
