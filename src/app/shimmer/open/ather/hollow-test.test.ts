// npx tsx src/app/shimmer/open/ather/hollow-test.test.ts
// BETA M361: the ?hollowtest=N stress flag. Off without it; with it N Hollows round the keeper, kept at N; the layer only wires it.
import { readFileSync } from 'node:fs'
import { newCombat, stepCombat, spawnHollow, fire, PACK, type Terrain, type Combat, type CombatEvent } from './combat'
import { hollowTestN, testTopUp, holdKeeper, pct, unpaid, RING, HOLLOWTEST_MAX, TEST_HP } from './hollow-test'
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
ok(HOLLOWTEST_MAX === 500 && hollowTestN('?hollowtest=500') === 500 && hollowTestN('?hollowtest=501') === 500 && hollowTestN('?hollowtest=201') === 201, 'up to 500 (hub 12-01: find the limit), clamped past it')

// the top-up: exactly N, in the ring, packs, no poolers
for (const n of [12, 24, 48, 96, 150, 300, 500]) {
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
{ // 500 on half-blocked ground (a stripe of water every other 4 m): still all 500, inside today's ring
  const c = newCombat(8), HALF = { heightAt: () => 0, walkable: (x: number) => Math.floor(x / 4) % 2 === 0 } as unknown as Terrain
  ok(testTopUp(c, HALF, 0, 0, 500, rand) === 500 && c.hollows.every(h => Math.hypot(h.x, h.z) <= RING.max + 1 + PACK.spread), 'N=500 on half-blocked ground: all placed, ring unwidened') }
{ // unwalkable ground: none
  const c = newCombat(5), NO = { heightAt: () => 0, walkable: () => false } as unknown as Terrain
  ok(testTopUp(c, NO, 0, 0, 12, rand) === 0, 'no walkable ground = no bodies')
}
{ const c = newCombat(6); holdKeeper(c); ok(c.keeper.hp === TEST_HP && c.keeper.maxHp === TEST_HP, 'the keeper held up') }
ok(pct([5, 1, 3, 2, 4], 0.5) === 3 && pct([], 0.9) === 0 && pct([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.95) === 10, 'pct')

// M361 no farm: ?hollowtest is a public URL, so it PAYS NOTHING. Kills under c.noPay leave no grey matter; the page hears no kill
// and no pickup. Flag off = exactly as before (drops + kill credit). Each kill path: a round, a hit taken to 0 outside the step, a burn.
function killRun(noPay: boolean, how: 'round' | 'sweep' | 'burn'): { c: Combat; evs: CombatEvent[] } {
  const c = newCombat(11); c.noPay = noPay; const evs: CombatEvent[] = []
  const feet = { x: 0, y: 0, z: 0 }
  for (let i = 0; i < 3; i++) { const h = spawnHollow(c, FLAT, -2 + i * 2, 6, 'shambler'); h.state = 'stagger'; h.t = 5 }
  for (let f = 0; f < 90; f++) {
    if (f === 2) for (const h of c.hollows) {
      if (how === 'sweep') h.hp = 0
      if (how === 'burn') { h.hp = 0.001; h.fx = { burning: 3 } }
    }
    if (how === 'round' && f % 20 === 2 && c.hollows.length) { const h = c.hollows[0]; h.hp = 1; c.keeper.reloading = 0; c.keeper.ammo = c.gun.clip; c.keeper.sinceShot = 99; fire(c, { x: 0, y: 1.5, z: 0 }, { x: h.x, y: h.y + 0.85 - 1.5, z: h.z }) }
    stepCombat(c, FLAT, feet, 1 / 60); evs.push(...c.events)
  }
  return { c, evs }
}
for (const how of ['round', 'sweep', 'burn'] as const) {
  const on = killRun(true, how), off = killRun(false, how)
  const killsOff = off.evs.filter(e => e.kind === 'hit' && e.killed).length, killsOn = on.evs.filter(e => e.kind === 'hit' && e.killed).length
  ok(killsOff > 0 && off.c.drops.length > 0, `${how}, flag off: kills (${killsOff}) leave grey matter (${off.c.drops.length})`)
  ok(killsOn === killsOff, `${how}, flag on: the same kills in the sim (${killsOn}/${killsOff}): the measurement is unchanged`)
  ok(on.c.drops.length === 0, `${how}, flag on: no grey matter (${on.c.drops.length})`)
  ok(unpaid(on.evs, 12).every(e => !(e.kind === 'hit' && e.killed) && e.kind !== 'pickup'), `${how}, flag on: the page hears no kill, no pickup`)
}
{ const evs: CombatEvent[] = [{ kind: 'hit', id: 1, head: true, killed: true }, { kind: 'pickup', amount: 3 }, { kind: 'hurt', amount: 2 }, { kind: 'hit', id: 2, head: false, killed: false }]
  ok(unpaid(evs, 0) === evs, 'unpaid, flag off: the very same events')
  const u = unpaid(evs, 24)
  ok(u.length === 3 && u[0].kind === 'hit' && !u[0].killed && u[0].head && u[1].kind === 'hurt' && u[2].kind === 'hit', 'unpaid, flag on: kill -> hit, pickup gone, the rest kept')
  ok(evs[0].kind === 'hit' && evs[0].killed, 'unpaid leaves the sim\'s own events alone (the layer\'s looks read them)') }
{ // every Hollow-kill drop goes through dropGrey (a new raw push would pay under the flag)
  const K = readFileSync(new URL('./combat.ts', import.meta.url), 'utf8'), CC = readFileSync(new URL('./combat-casts.ts', import.meta.url), 'utf8')
  ok((K.match(/c\.drops\.push\(/g) ?? []).length === 1 && /if \(!c\.noPay\) c\.drops\.push\(/.test(K), 'combat.ts: one drop push, inside dropGrey')
  ok(!/drops\.push\(/.test(CC) && /if \(killed\) dropGrey\(/.test(CC), 'combat-casts.ts: a cast kill drops through dropGrey') }

// the wiring: off without the flag (every hook reads HT.n first), solo only, no champion under it
const L = readFileSync(new URL('./combat-layer.tsx', import.meta.url), 'utf8')
ok(/hollowTestN\(window\.location\.search\)/.test(L), 'the layer reads the flag from its url')
ok(/if \(HT\.n && !net\.current\.share\)/.test(L), 'the top-up runs only under the flag, solo')
ok(/else if \(!HT\.n && (!SPF\.s && )?!C\.remote && !C\.champ/.test(L), 'no champion wakes under the flag')
ok(/const simAt = HT\.n \? performance\.now\(\) : 0/.test(L), 'the sim is timed only under the flag')
ok(/C\.noPay = HT\.n > 0/.test(L), 'M361: the sim pays no grey matter under the flag')
ok(/onEvents\(unpaid\(.*, HT\.n( \|\| \(SPF\.s \? 1 : 0\))?\)\)/.test(L), 'M361: the page hears the fight through unpaid')
console.log(`hollow-test: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
