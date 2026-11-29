// BETA M273 s3: the workroom idlers (workroom-idlers.ts). Run: npx tsx src/app/shimmer/open/ather/workroom-idlers.test.ts
import { IDLE, areaOf, idlersOf, startIdle, stepIdle, useSpots, alcAnchor, farmAnchor, roomLocal, alcCrafted, craftCount, type Box2, type IdlerId } from './workroom-idlers'
import { freshWorks, toWorld, wallsOf, type Works, type Room } from './rooms'
import { FURNITURE } from './furniture'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
let seed = 11; const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }

const desk = { id: 'd1', item: 'alc_desk', x: 10, z: 20, q: 0, placedAt: 1 }
const still = { id: 's1', item: 'alc_still', x: 12.5, z: 20, q: 0, placedAt: 1 }
const farm: Room = { id: 'farm-1', kind: 'farm', x: -10, z: 5, q: 1, placedAt: 0, doneAt: 0 }
const W = (over: Partial<Works>): Works => ({ ...freshWorks(), ...over })
const NOW = 1000

// who shows: earned AND the room standing
ok(idlersOf(['sporeling', 'drifthorn'], W({}), NOW).length === 0, 'no room: nothing shows')
ok(idlersOf([], W({ pieces: [desk], rooms: [farm] }), NOW).length === 0, 'no Mana\'mal: nothing shows')
ok(JSON.stringify(idlersOf(['sporeling', 'drifthorn', 'dustwhisker'], W({ pieces: [desk] }), NOW)) === JSON.stringify([{ id: 'sporeling', at: 'alc' }]), 'Sporeling with a desk, Dustwhisker without a Farm')
ok(idlersOf(['dustwhisker', 'tuskroot'], W({ rooms: [{ ...farm, doneAt: NOW + 5 }] }), NOW).length === 0, 'a Farm still rising: nobody yet')
ok(idlersOf(['dustwhisker', 'tuskroot', 'sporehound'], W({ rooms: [farm], pieces: [still] }), NOW).length === 3, 'Farm pair + Sporehound by a Still')
ok(alcAnchor(W({ pieces: [still, desk] }))?.id === 'd1', 'the Desk is the table they settle by')
ok(alcAnchor(W({ pieces: [still] }))?.id === 's1', 'no Desk: any piece of the set')
ok(farmAnchor(W({ rooms: [{ ...farm, kind: 'cooking' }] }), NOW) === null, 'a cooking room is not a Farm')

// roomLocal inverts toWorld for every quarter turn
for (const q of [0, 1, 2, 3]) { const r = { x: 3, z: -4, q }, w = toWorld(r, 1.3, 2.4), l = roomLocal(r, w.x, w.z); ok(Math.abs(l.lx - 1.3) < 1e-9 && Math.abs(l.lz - 2.4) < 1e-9, `roomLocal q${q}`) }

// walks: every frame clear, near the station, the alchemy pair never in a use spot
const walk = (id: IdlerId, w: Works, solid: Box2[], frames: number, craftAt = -1) => {
  const a = areaOf(id, w, solid, NOW)!; let m = startIdle(id, a, rand)!; let bad = 0, maxD = 0, span = 0, danced = 0
  const x0 = m.x, z0 = m.z
  for (let i = 0; i < frames; i++) {
    m = stepIdle(id, m, 0.05, rand, a, i === craftAt)!
    if (!a.clear(m.x, m.z)) bad++
    if (m.dance > 0) danced++
    maxD = Math.max(maxD, Math.hypot(m.x - a.anchor.x, m.z - a.anchor.z)); span = Math.max(span, Math.hypot(m.x - x0, m.z - z0))
  }
  return { a, m, bad, maxD, span, danced }
}
{
  const w = W({ pieces: [desk, still] })
  for (const id of ['sporeling', 'sporehound'] as const) {
    const r = walk(id, w, [], 4000, 1000)
    ok(r.bad === 0, `${id}: ${r.bad} frames off clear ground`)
    ok(r.maxD <= IDLE.alc.rMax + 1e-9, `${id}: strayed ${r.maxD.toFixed(2)} m from the table`)
    ok(r.span > 0.3, `${id}: never moved (${r.span.toFixed(2)})`)
    ok(r.danced >= IDLE.dance / 0.05 - 2 && r.danced <= IDLE.dance / 0.05 + 2, `${id}: danced ${r.danced} frames on one craft`)
    for (const s of useSpots(w)) ok(!r.a.clear(s.x, s.z), `${id}: a use spot is idle ground`)
  }
  const hound = walk('sporehound', w, [], 4000), ling = walk('sporeling', w, [], 4000)
  ok(hound.span >= ling.span * 0.8, `Sporehound roams at least as wide as Sporeling (${hound.span.toFixed(2)} vs ${ling.span.toFixed(2)})`)
  // the desk's own footprint is never idle ground
  const a = areaOf('sporeling', w, [], NOW)!
  ok(!a.clear(desk.x, desk.z) && !a.clear(desk.x + FURNITURE.alc_desk.w / 2 - 0.05, desk.z), 'inside the desk is idle ground')
  // something solid next to the desk keeps it off
  const wall: Box2 = { x0: desk.x - 3, x1: desk.x + 3, z0: desk.z - 2.5, z1: desk.z - 0.8 }
  const r = walk('sporeling', w, [wall], 3000)
  ok(r.bad === 0 && r.m.z > wall.z1, 'a wall behind the desk: it stays out of it')
  // no dance off the alchemy set
  const f = walk('dustwhisker', W({ rooms: [farm] }), [], 2000, 500)
  ok(f.danced === 0, 'the Farm pair does not dance on a craft')
}
{
  // the Farm: each in its own back corner, off the aisle, clear of the beds and the walled room's walls
  for (const q of [0, 1, 2, 3]) {
    const r0 = { ...farm, q }, w = W({ rooms: [r0] }), solid = wallsOf(r0)
    for (const id of ['dustwhisker', 'tuskroot'] as const) {
      const r = walk(id, w, solid, 3000)
      const l = roomLocal(r0, r.m.x, r.m.z), side = id === 'dustwhisker' ? -1 : 1
      ok(r.bad === 0, `${id} q${q}: ${r.bad} frames off clear ground`)
      ok(l.lx * side >= IDLE.farm.x0 && l.lz >= 1.95 + IDLE.bodyR - 1e-9 && l.lz <= 2.85 - IDLE.bodyR + 1e-9, `${id} q${q}: at local (${l.lx.toFixed(2)}, ${l.lz.toFixed(2)})`)
      ok(!r.a.clear(toWorld(r0, 0, 0.4).x, toWorld(r0, 0, 0.4).z), `${id} q${q}: the aisle / use spot is idle ground`)
    }
  }
}
// a piece placed where it stands: it is somewhere clear next frame
{
  const w = W({ pieces: [desk] }), a = areaOf('sporeling', w, [], NOW)!, m = startIdle('sporeling', a, rand)!
  const a2 = areaOf('sporeling', w, [{ x0: m.x - 0.5, x1: m.x + 0.5, z0: m.z - 0.5, z1: m.z + 0.5 }], NOW)!
  const n = stepIdle('sporeling', m, 0.05, rand, a2)!
  ok(a2.clear(n.x, n.z), 'moved off ground that turned solid')
}
// the pulse
{ const c = craftCount(); alcCrafted(); alcCrafted(); ok(craftCount() === c + 2, 'alcCrafted counts') }

console.log(fails.length ? `FAIL ${fails.length}\n  ${fails.join('\n  ')}` : `workroom-idlers: ${pass} pass`)
process.exit(fails.length ? 1 : 0)
