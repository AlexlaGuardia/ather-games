// npx tsx src/app/shimmer/open/ather/combat-bolts.test.ts
// BETA M442 CAST BOLTS TRAVEL (Alex 12-05: "make it so i can tune the speed of projectiles... the move itself doesnt match the hit").
// A projectile cast is a real bolt: it leaves on the cast, flies at its Speed, strikes on ARRIVAL (a Hollow that steps out of the path
// is missed), chains hop when it lands, its reach is the move's own whatever the speed, and a grapple bolt that catches nothing
// comes back with the line it flew (the page latches along it).
import { newCombat, spawnHollow, fxOn, type Terrain, type Hollow } from './combat'
import { runCast, stepBolts, boltReach, boltSpeedOf, launchBolt } from './combat-casts'
import { castForMove } from '../../play3d/cast'
import { benchCastSpec, cleanEntry, boltSpeedOf as benchSpeed, isBoltKeeper, benchTravel, BOLT_SPEED, defaultEntry, previewSchedule, type MoveFxEntry } from '../shared/move-fx'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const eye = { x: 0, y: 1.6, z: 0 }
/** aim at a Hollow standing at (x, z): its cast hit sphere's centre */
const at = (h: Hollow) => { const cy = h.y + 1.05, dx = h.x - eye.x, dy = cy - eye.y, dz = h.z - eye.z, l = Math.hypot(dx, dy, dz); return { x: dx / l, y: dy / l, z: dz / l } }
const lone = (z: number) => { const c = newCombat(1); const h = spawnHollow(c, T, 0, z); h.state = 'wander'; return { c, h } }
/** step until the bolt arrives; the arrival and the clock it arrived at */
function fly(c: ReturnType<typeof newCombat>, dt = 0.02, max = 2000) {
  let t = 0
  for (let i = 0; i < max && c.bolts?.length; i++) { t += dt; const r = stepBolts(c, T, dt); if (r.length) return { ...r[0], t } }
  return null
}
const slow = (id: string, boltSpeed: number) => ({ ...castForMove(id), boltSpeed })

// FLIGHT: the cast only launches; the bolt is where speed x time says, and nothing is struck in flight
{
  const { c, h } = lone(-12), hp = h.hp
  const r = runCast(c, T, eye, at(h), slow('ice-dart', 6))
  ok(!!r && r.launched !== undefined && r.hit === 0 && c.bolts?.length === 1, `ice dart did not launch a bolt (${JSON.stringify(r)})`)
  ok(h.hp === hp && !fxOn(h, 'slowed'), 'the Hollow was struck the moment the bolt left')
  for (let i = 0; i < 50; i++) stepBolts(c, T, 0.02)   // 1 s at 6 m/s
  const b = c.bolts![0]
  ok(!!b && Math.abs(b.went - 6) < 1e-6, `after 1 s at 6 m/s the bolt flew ${b?.went}`)
  ok(h.hp === hp, 'struck before the bolt reached it')
}
// HIT ON ARRIVAL: it lands about when distance / speed says (12 m less the body's radius at 6 m/s ~ 1.85 s), not before
{
  const { c, h } = lone(-12), hp = h.hp
  runCast(c, T, eye, at(h), slow('ice-dart', 6))
  const a = fly(c)
  ok(!!a && a.hit.hit === 1 && h.hp < hp && fxOn(h, 'slowed'), `the slow bolt never struck (${JSON.stringify(a?.hit)})`)
  ok(!!a && a.t > 1.7 && a.t < 2.05, `arrival at ${a?.t.toFixed(2)} s (want ~1.85 s)`)
  ok(!!a && Math.abs(a.hit.z - -11.3) < 0.3, `struck at z ${a?.hit.z.toFixed(2)} (want the body's front, ~-11.3)`)
  ok(!c.bolts?.length, 'a bolt that struck is still flying')
  // the same cast at the move's own speed (52 m/s) lands ~8.7x sooner
  const { c: c2, h: h2 } = lone(-12); runCast(c2, T, eye, at(h2), castForMove('ice-dart')); const b2 = fly(c2)
  ok(!!b2 && b2.hit.hit === 1 && b2.t < 0.3, `at its own speed it took ${b2?.t.toFixed(2)} s`)
}
// MISS: a Hollow that steps out of the path before the bolt gets there is not struck; the bolt goes on to its reach
{
  const { c, h } = lone(-12), hp = h.hp
  runCast(c, T, eye, at(h), slow('ice-dart', 6))
  for (let i = 0; i < 50; i++) stepBolts(c, T, 0.02)
  h.x = 2.5   // it steps aside while the bolt is 6 m short
  const a = fly(c)
  ok(!!a && a.hit.hit === 0 && h.hp === hp && !fxOn(h, 'slowed'), `the dodged bolt still struck (${JSON.stringify(a?.hit)})`)
  // and one that steps INTO the path is struck
  const { c: c2, h: h2 } = lone(-12); const off = spawnHollow(c2, T, 3, -8); off.state = 'wander'
  runCast(c2, T, eye, at(h2), slow('ice-dart', 6))
  for (let i = 0; i < 25; i++) stepBolts(c2, T, 0.02)
  off.x = 0; const hp0 = off.hp; const a2 = fly(c2)
  ok(!!a2 && a2.hit.hit === 1 && off.hp < hp0 && h2.hp === h2.hp, 'a Hollow stepping into the path was not struck first')
}
// CHAIN HOP TIMING: Forked Bolt's hops happen when the bolt LANDS (disarmed on all three), never while it flies
{
  const c = newCombat(1); const a = spawnHollow(c, T, 0, -12), b = spawnHollow(c, T, 3, -13), d = spawnHollow(c, T, 6, -14)
  for (const h of [a, b, d]) h.state = 'wander'
  runCast(c, T, eye, at(a), slow('forked-bolt', 8))
  for (let i = 0; i < 50; i++) stepBolts(c, T, 0.02)   // 8 m out, 3 m short
  ok(!fxOn(a, 'disarmed') && !fxOn(b, 'disarmed') && !fxOn(d, 'disarmed'), 'a hop landed before the bolt did')
  const r = fly(c)
  ok(!!r && r.hit.hit === 3 && r.hit.to?.length === 2 && fxOn(a, 'disarmed') && fxOn(b, 'disarmed') && fxOn(d, 'disarmed'), `forked bolt on arrival: ${r?.hit.hit} struck, hops ${r?.hit.to?.length}`)
  ok(!!r && 1 + r.t > 1.25 && 1 + r.t < 1.5, `the hops came at ${(1 + (r?.t ?? 0)).toFixed(2)} s (the bolt needs ~1.35 s)`)
}
// REACH IS THE MOVE'S OWN: the Speed knob changes when, never how far
{
  const sp = castForMove('ice-dart'), reach = boltReach(sp)
  ok(Math.abs(reach - sp.projSpeed * sp.projLife) < 1e-9, `ice dart reach ${reach}`)
  ok(boltReach(castForMove('drowning-grasp')) === 8, 'a short canon bolt is not drawn at least 8 m')
  const ends: { z: number; t: number }[] = []
  for (const v of [8, 52, 140]) { const c = newCombat(1); runCast(c, T, eye, { x: 0, y: 0, z: -1 }, slow('ice-dart', v)); const a = fly(c, 0.01, 4000); ends.push({ z: a?.hit.z ?? NaN, t: a?.t ?? NaN }) }
  ok(ends.every(e => Math.abs(-e.z - reach) < 1e-6), `ends at ${ends.map(e => e.z.toFixed(2))} (want all -${reach})`)
  ok(Math.abs(ends[0].t - reach / 8) < 0.02 && Math.abs(ends[2].t - reach / 140) < 0.02, `flight times ${ends.map(e => e.t.toFixed(2))}`)
  ok(boltSpeedOf(castForMove('ice-dart')) === 52 && boltSpeedOf(slow('ice-dart', 9)) === 9 && boltSpeedOf(slow('ice-dart', 0)) === 52, 'speed: saved, else projSpeed')
}
// THE GROUND STOPS IT: a bolt aimed into the ground lands there, short of its reach, a body in front of that spot is still struck
{
  const c = newCombat(1); runCast(c, T, eye, { x: 0, y: -0.4, z: -1 }, castForMove('ice-dart')); const a = fly(c)
  ok(!!a && a.hit.hit === 0 && Math.abs(a.hit.y) < 0.05 && a.hit.z > -4.5 && a.hit.z < -3.5, `into the ground: landed at ${JSON.stringify(a?.hit)}`)
}
// TIDAL ARMS: a bolt that catches a Hollow yanks it toward the keeper ON ARRIVAL; one that catches nothing comes back hit 0 with the
// line it flew (eye + dir), which the page's grapple latches along (page.tsx onCast -> grapple.aim)
{
  const { c, h } = lone(-10), z0 = h.z
  const dir = at(h); runCast(c, T, eye, dir, castForMove('tidal-arms'))
  ok(h.z === z0, 'yanked before the bolt arrived')
  const a = fly(c)
  ok(!!a && a.hit.hit === 1 && Math.abs(h.z - (z0 + 5)) < 0.05, `tidal arms on arrival: hit ${a?.hit.hit}, z ${h.z.toFixed(2)} (want ${z0 + 5})`)
  const c2 = newCombat(1), d2 = { x: 0.6, y: 0, z: -0.8 }; runCast(c2, T, eye, d2, castForMove('tidal-arms')); const m = fly(c2)
  ok(!!m && m.hit.hit === 0 && m.spec.grapple && !!m.hit.eye && !!m.hit.dir && Math.abs(m.hit.dir.x - 0.6) < 1e-9 && Math.abs(m.hit.dir.z + 0.8) < 1e-9 && m.hit.eye.z === 0,
    `a grapple bolt at nothing did not come back with its line (${JSON.stringify(m?.hit)})`)
  ok(!!m && Math.abs(Math.hypot(m.hit.x, m.hit.z) - boltReach(castForMove('tidal-arms'))) < 1e-6, 'the grapple bolt stopped short of / past its reach')
}
// many in flight at once, each its own clock; a dead Hollow is flown through
{
  const c = newCombat(1); const h = spawnHollow(c, T, 0, -10); h.hp = 0
  launchBolt(c, eye, at(h), slow('ice-dart', 20)); launchBolt(c, eye, { x: 0, y: 0, z: -1 }, slow('ice-dart', 40))
  ok(c.bolts?.length === 2, 'two bolts are not both in flight')
  const first = fly(c); ok(!!first && first.hit.hit === 0, 'a bolt struck a dead Hollow')
}
// THE WORKBENCH SPEED KNOB (move-fx): saved on a keeper projectile move only, in bounds, and the game's spec carries it
{
  ok(isBoltKeeper('keeper:ice-dart') && isBoltKeeper('keeper:tidal-arms') && !isBoltKeeper('keeper:squall') && !isBoltKeeper('spirit:ice-dart'), 'which moves are bolts')
  const e: MoveFxEntry = { ...defaultEntry('keeper:ice-dart', ''), boltSpeed: 9 }
  const sp = benchCastSpec(castForMove('ice-dart'), k => k === 'keeper:ice-dart' ? e : null)
  ok(sp.boltSpeed === 9 && sp.projSpeed === 52 && boltReach(sp) === boltReach(castForMove('ice-dart')), `benchCastSpec: ${sp.boltSpeed} / ${sp.projSpeed}`)
  ok(benchCastSpec(castForMove('ice-dart'), () => defaultEntry('keeper:ice-dart', '')).boltSpeed === undefined, 'an unsaved speed still set one')
  ok(cleanEntry({ ...e, boltSpeed: 999 }, 'keeper:ice-dart').boltSpeed === BOLT_SPEED.max && cleanEntry({ ...e, boltSpeed: 9.4 }, 'keeper:ice-dart').boltSpeed === 9, 'clean: bounds / step')
  ok(cleanEntry({ ...e, boltSpeed: 9 }, 'keeper:squall').boltSpeed === undefined, 'a non-bolt move kept a speed')
  ok(benchSpeed('keeper:ice-dart', null) === 52 && benchSpeed('keeper:ice-dart', e) === 9, 'bench speed: saved, else own')
  // the bench preview crosses at that speed: 6 m at 9 m/s = 0.67 s, its last (arrival) burst then
  const tr = benchTravel('keeper:ice-dart', e, 6)!, sch = previewSchedule('projectile', 2, 0.9, tr)
  ok(Math.abs(tr - 6 / 9) < 1e-9 && Math.abs(sch[sch.length - 1].t - tr) < 1e-9, `bench travel ${tr}, arrival burst at ${sch[sch.length - 1].t}`)
  ok(benchTravel('keeper:squall', e, 6) === undefined, 'a non-bolt got a bench travel')
}

console.log(`combat-bolts: ${pass}/${fail}`)
if (fail) process.exit(1)
