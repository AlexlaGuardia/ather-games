// Run: npx tsx src/app/shimmer/open/ather/grimoire-beds.test.ts
// M542 s1: the grimoire's bed order (bloomed beds by first bloom = the roster's 'Bed n', then placed-but-empty beds in placed
// order), the picked bed surviving a list change, the orb zigzag, the lit-bed store and the ?grimoire flag.
import { bedOrder, keepPicked, orbOffset, litBed, setLitBed, subscribeLitBed, grimoireV2On } from './grimoire-beds'
import type { Pots } from './spirit-seeds'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const P = (at: number, bloomed = true) => ({ seed: 'mana_seed_fox' as const, at, v: 2 as const, tends: [], ...(bloomed ? { bloomed: true as const } : {}) })
const pots: Pots = { pb: P(10), 'pa#2': P(30), pa: P(20), 'pc': P(5, false), 'carried:pz': P(1), 'pb#2': P(40) }
// pb first bloom 10, pa first bloom 20; pc only growing (not bloomed) -> placed order; pz carried -> ignored
ok(bedOrder(pots, ['pa', 'pb', 'pc', 'pd']).join() === 'pb,pa,pc,pd', `bloomed beds by first bloom, then placed order (${bedOrder(pots, ['pa', 'pb', 'pc', 'pd']).join()})`)
ok(bedOrder(pots, []).join() === 'pb,pa', 'a bed a spirit calls home is listed even when not placed')
ok(bedOrder({}, ['x', 'y']).join() === 'x,y', 'no blooms: placed order')
ok(bedOrder({}, []).length === 0, 'no beds at all')
ok(!bedOrder(pots, ['pa']).includes('carried:pz') && !bedOrder(pots, ['pa']).includes('pz'), 'a carried pot is no bed')
ok(bedOrder({ late: P(50), early: P(10), mid: P(30) }, ['late']).join() === 'early,mid,late', 'first bloom decides the number, not placed order')
// ties on time break by key, same as the roster
ok(bedOrder({ q: P(5), p: P(5) }, []).join() === 'p,q', 'a tie breaks by key')

ok(keepPicked(['a', 'b'], 'b') === 'b', 'the picked bed stays while it stands')
ok(keepPicked(['a', 'b'], 'z') === 'a', 'a gone bed falls back to bed 1')
ok(keepPicked(['a', 'b'], null) === 'a', 'nothing picked = bed 1')
ok(keepPicked([], 'a') === null, 'no beds = none')

ok(orbOffset(0) === 0 && orbOffset(1) === 22 && orbOffset(2) === 0 && orbOffset(3, 10) === 10, 'the zigzag alternates rails')

let n = 0; const un = subscribeLitBed(() => n++)
setLitBed('pa'); setLitBed('pa'); ok(litBed() === 'pa' && n === 1, 'lighting a bed notifies once (same bed again is no change)')
setLitBed(null); ok(litBed() === null && n === 2, 'unlit'); un(); setLitBed('pb'); ok(n === 2, 'unsubscribed'); setLitBed(null)

ok(grimoireV2On(false, '?grimoire=2'), '?grimoire=2 turns it on')
ok(!grimoireV2On(false, ''), 'off for a player by default')
ok(!grimoireV2On(false, '?grimoire=1'), '?grimoire=1 is off')
ok(grimoireV2On(true, '?spine=0'), 'on for the owner')
ok(!grimoireV2On(true, '?grimoire=1'), 'the owner can force the old panel')

console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
