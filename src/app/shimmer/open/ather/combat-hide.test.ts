// npx tsx src/app/shimmer/open/ather/combat-hide.test.ts
// M406 s3 OPEN-WORLD HIDE: a keeper move whose spec `hides` (Monsoon Veil, Hush) lays a hiding cloud in the Wilds. A keeper inside
// it is lost to Hollows OUTSIDE it (no acquire, a chase drops); a Hollow INSIDE still sees and hits them. The cloud's radius is
// cast.ts openAreaRadius (one rule); it ends at min(areaSecs, HIDE_SECS) (M406 s4, Alex 12-08: 5 s), and leaving it ends the hide at once.
import { newCombat, spawnHollow, stepCombat, fxOn, hiddenFrom, type Terrain, type HideZone } from './combat'
import { runCast, HIDE_SECS } from './combat-casts'
import { castForMove, openAreaRadius } from '../../play3d/cast'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const eye = { x: 0, y: 1.6, z: 0 }, under = { x: 0, y: -1, z: -0.001 }   // aim at the keeper's own feet: the cloud sits on them
const feet = { x: 0, y: 0, z: 0 }
const st = (h: { state: string }): string => h.state   // read fresh: a step changes it behind TS's narrowing
const run = (c: ReturnType<typeof newCombat>, secs: number, at = feet) => { for (let t = 0; t < secs; t += 0.05) stepCombat(c, T, at, 0.05) }

// A. the pure rule
{
  const Z: HideZone = { x: 0, z: 0, r: 3.5, until: 10, moveId: 'monsoon-veil' }
  ok(hiddenFrom([Z], 0, { x: 1, z: 0 }, { x: 10, z: 0 }), 'A. keeper inside, foe outside: hidden')
  ok(!hiddenFrom([Z], 0, { x: 1, z: 0 }, { x: -2, z: 0 }), 'A. keeper inside, foe inside: seen')
  ok(!hiddenFrom([Z], 0, { x: 5, z: 0 }, { x: 10, z: 0 }), 'A. keeper outside: seen')
  ok(!hiddenFrom([Z], 10, { x: 1, z: 0 }, { x: 10, z: 0 }), 'A. an ended cloud hides nobody')
  ok(!hiddenFrom(undefined, 0, { x: 1, z: 0 }, { x: 10, z: 0 }), 'A. no clouds: seen')
  const Z2: HideZone = { x: 3, z: 0, r: 3.5, until: 10, moveId: 'hush' }
  ok(!hiddenFrom([Z, Z2], 0, { x: 2, z: 0 }, { x: 6, z: 0 }), 'A. a foe in ANY cloud holding the keeper sees them')
  ok(hiddenFrom([Z, Z2], 0, { x: 2, z: 0 }, { x: -20, z: 0 }), 'A. two clouds, foe in neither: hidden')
}
// B. Monsoon Veil lays its cloud at openAreaRadius for areaSecs; a cast that does not hide lays none
{
  const c = newCombat(1), mv = castForMove('monsoon-veil')
  runCast(c, T, eye, under, mv)
  ok(c.hides?.length === 1 && Math.abs(c.hides[0].r - openAreaRadius(mv)) < 1e-9, `B. MV cloud r = openAreaRadius (${c.hides?.[0]?.r} vs ${openAreaRadius(mv)})`)
  ok(HIDE_SECS === 5, `B. the hide window is 5 s (Alex 12-08) (${HIDE_SECS})`)
  ok(Math.abs((c.hides?.[0]?.until ?? 0) - 5) < 1e-9, `B. MV hides for 5 s, not its 12 s areaSecs (${c.hides?.[0]?.until})`)
  ok(mv.areaSecs === 12, `B. MV's storm itself still stands areaSecs 12 (${mv.areaSecs})`)
  ok(Math.hypot(c.hides![0].x, c.hides![0].z) < 0.5, 'B. aimed at the feet, the cloud holds the keeper')
  const c2 = newCombat(1); runCast(c2, T, eye, under, castForMove('hush'))
  ok(c2.hides?.length === 1 && Math.abs(c2.hides[0].r - openAreaRadius(castForMove('hush'))) < 1e-9, 'B. Hush lays a hiding cloud too')
  const c3 = newCombat(1); runCast(c3, T, eye, under, castForMove('squall'))
  ok(!c3.hides?.length, 'B. Squall (no hides) lays no hiding cloud')
}
// C. a Hollow OUTSIDE chasing the keeper loses track when the keeper is in the cloud, and cannot re-acquire while it lasts
{
  const c = newCombat(1), h = spawnHollow(c, T, 0, -10); h.state = 'chase'
  run(c, 0.5)
  ok(st(h) === 'chase', `C. control: chasing before the cloud (${h.state})`)
  runCast(c, T, eye, under, castForMove('monsoon-veil'))
  run(c, 0.1)
  ok(st(h) === 'wander', `C. outside Hollow dropped the chase (${h.state})`)
  let acquired = false
  for (let t = 0; t < HIDE_SECS - 0.3; t += 0.05) { stepCombat(c, T, feet, 0.05); if (st(h) !== 'wander' && Math.hypot(h.x, h.z) > (c.hides?.[0]?.r ?? 0)) acquired = true }
  ok(!acquired, 'C. outside Hollow never re-acquired while the cloud stood (keeper well inside notice range)')
  ok(!fxOn(h, 'vulnerable'), 'C. the storm did not strike a Hollow outside it')
}
// D. a Hollow INSIDE the cloud still sees and hits the keeper (and the storm struck it: staggered + vulnerable, as built)
{
  const c = newCombat(1), h = spawnHollow(c, T, 0, -2.5); h.state = 'chase'
  runCast(c, T, eye, under, castForMove('monsoon-veil'))
  ok(fxOn(h, 'staggered') && fxOn(h, 'vulnerable'), 'D. inside Hollow staggered + vulnerable')
  { const c2 = newCombat(1), h2 = spawnHollow(c2, T, 0, -2.5); runCast(c2, T, eye, under, castForMove('monsoon-veil')); run(c2, castForMove('monsoon-veil').landSecs + 0.2, { x: 0, y: 0, z: 30 })
    ok(!fxOn(h2, 'staggered') && fxOn(h2, 'vulnerable'), 'D. the stagger lasts landSecs, the vulnerable the storm') }
  const hp = c.keeper.hp
  let hunted = false
  for (let t = 0; t < 5; t += 0.05) { stepCombat(c, T, feet, 0.05); if (st(h) === 'windup' || st(h) === 'lunge') hunted = true }
  ok(hunted, `D. inside Hollow still wound up on the keeper (${h.state})`)
  ok(c.keeper.hp < hp, `D. inside Hollow still hurt the keeper (${hp} -> ${c.keeper.hp})`)
}
// E. the hide ends at 5 s (M406 s4), well before MV's 12 s storm: tracking resumes; Hush (6 s) is cut to 5 s too
{
  const c = newCombat(1), h = spawnHollow(c, T, 0, -12); h.state = 'wander'
  runCast(c, T, eye, under, castForMove('monsoon-veil'))
  run(c, 5 - 0.5)
  ok(c.hides?.length === 1 && st(h) === 'wander', `E. still hidden at 4.5 s (${c.hides?.length}, ${h.state})`)
  const before = h.state
  run(c, 1.5)
  ok(!c.hides?.length, 'E. the cloud expired out of c.hides')
  ok(before === 'wander' && st(h) !== 'wander', `E. tracking resumed after the cloud (${before} -> ${h.state})`)
  ok((c.clock ?? 0) < castForMove('monsoon-veil').areaSecs - 5, `E. resumed at ${c.clock?.toFixed(1)} s, long before the 12 s storm ends`)
  const c2 = newCombat(1); runCast(c2, T, eye, under, castForMove('hush'))
  ok(Math.abs((c2.hides?.[0]?.until ?? 0) - 5) < 1e-9, `E. Hush hides 5 s (areaSecs ${castForMove('hush').areaSecs}) (${c2.hides?.[0]?.until})`)
}
// F. stepping OUT of the cloud ends the hide at once
{
  const c = newCombat(1), h = spawnHollow(c, T, 0, -12); h.state = 'chase'
  runCast(c, T, eye, under, castForMove('monsoon-veil'))
  run(c, 0.2)
  ok(st(h) === 'wander', `F. lost while inside (${h.state})`)
  run(c, 0.3, { x: 0, y: 0, z: 8 })   // 8 m from the cloud's middle: outside 3.5
  ok(st(h) === 'chase', `F. re-acquired once the keeper left (${h.state})`)
}
// G. a party mate inside the cloud is hidden too: the Hollow takes the visible keeper (me), not the nearer hidden mate
{
  const c = newCombat(1), h = spawnHollow(c, T, 20, 0); h.state = 'chase'
  runCast(c, T, { x: 20, y: 1.6, z: 6 }, under, castForMove('monsoon-veil'))   // the cloud on the mate at (20, 6)
  c.others = [{ id: 'mate', x: 20, y: 0, z: 6 }]
  const me = { x: 20, y: 0, z: -10 }
  const z0 = h.z; run(c, 0.5, me)
  ok(st(h) === 'chase' && h.z < z0 - 0.3, `G. went for the visible keeper, away from the hidden mate (z ${z0} -> ${h.z.toFixed(2)}, ${h.state})`)
  // and with me hidden too (a second cloud), nobody is left: it drops
  runCast(c, T, { x: 20, y: 1.6, z: -10 }, under, castForMove('hush'))
  run(c, 0.1, me)
  ok(st(h) === 'wander', `G. everyone hidden: it drops the chase (${h.state})`)
}
// H. a floater outside loses the keeper too
{
  const c = newCombat(1), h = spawnHollow(c, T, 0, -14, 'floater'); h.state = 'chase'
  runCast(c, T, eye, under, castForMove('monsoon-veil'))
  run(c, 0.2)
  ok(st(h) === 'wander', `H. floater outside dropped the chase (${h.state})`)
}
// I. the decoy (Heat Mirage) still draws them: hiding does not cancel a lure the keeper laid
{
  const c = newCombat(1), h = spawnHollow(c, T, 0, -12); h.state = 'chase'
  runCast(c, T, eye, under, castForMove('monsoon-veil'))
  c.decoy = { x: 0, z: -6, y: 0, until: 100, moveId: 'heat-mirage' }
  run(c, 0.2)
  ok(st(h) === 'chase', `I. decoy still hunted (${h.state})`)
}

console.log(`combat-hide: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
