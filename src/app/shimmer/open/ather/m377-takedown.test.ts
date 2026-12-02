// M377 s3 (Alex 12-02: "they sacrifice the plant, with maybe a warning in case they missed it"): Erase on a Farm room whose
// beds hold something asks first; empty beds (or any other room) = no ask. Confirmed = the room's beds go with it, never onto
// another Farm room. Run: npx tsx src/app/shimmer/open/ather/m377-takedown.test.ts
import { plantsIn, dropFarmRoom, downAskLine, farmFor, freshFarmSave, withFarm, homeOf, type FarmSave } from './farmroom'
import { newFarm, type Farm } from './farming'
import { freshWorks, type Works, type Room } from './rooms'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const A: Room = { id: 'farm-a', kind: 'farm', x: 0, z: 0, q: 0, placedAt: 100, doneAt: 101 }
const B: Room = { id: 'farm-b', kind: 'farm', x: 20, z: 0, q: 0, placedAt: 200, doneAt: 201 }
const C: Room = { id: 'farm-c', kind: 'farm', x: 40, z: 0, q: 0, placedAt: 300, doneAt: 301 }
const K: Room = { id: 'cook-1', kind: 'cooking', x: 0, z: 20, q: 0, placedAt: 50, doneAt: 51 }
const W: Works = { ...freshWorks(), rooms: [{ ...B }, { ...A }, { ...C }, { ...K }] }
const without = (id: string): Works => ({ ...W, rooms: W.rooms.filter(r => r.id !== id) })
const beds = (n: number, charge = 0): Farm => { const f: Farm = { ...newFarm(6), charge }; for (let i = 0; i < n; i++) f.beds[i] = { crop: 'goldleaf', grade: 'D', plantedAt: 1, watered: i === 0 }; return f }
const filled = (f: Farm) => f.beds.filter(Boolean).length

// 1. the warning decision
{
  const sv = withFarm(withFarm(freshFarmSave(), W, A.id, beds(2)), W, B.id, beds(1))
  ok(plantsIn(sv, W, A.id) === 2, `home A, 2 beds growing -> warn (got ${plantsIn(sv, W, A.id)})`)
  ok(plantsIn(sv, W, B.id) === 1, 'copy B, 1 bed growing -> warn')
  ok(plantsIn(sv, W, C.id) === 0, 'copy C never worked (empty beds) -> no warning')
  ok(plantsIn(withFarm(sv, W, B.id, beds(0, 40)), W, B.id) === 0, 'empty beds with a charged composter -> no warning')
  ok(plantsIn(sv, W, K.id) === 0, 'a Cooking room -> no warning')
  ok(plantsIn(sv, W, 'gone') === 0, 'a room not standing -> no warning')
  ok(plantsIn(freshFarmSave(), W, A.id) === 0, 'a fresh garden -> no warning')
  ok(/^2 beds in the Herb Pad still have plants/.test(downAskLine('Herb Pad', 2)) && /lost/.test(downAskLine('Herb Pad', 2)), 'the ask names the count, the room and the loss')
  ok(/^1 bed in the Herb Pad still has a plant/.test(downAskLine('Herb Pad', 1)), 'one bed reads singular')
}
// 2. confirmed: a COPY's beds go with it; the other rooms keep theirs
{
  const sv = withFarm(withFarm(freshFarmSave(), W, A.id, beds(2)), W, B.id, beds(3))
  const d = dropFarmRoom(sv, W, B.id), w2 = without(B.id)
  ok(!d.rooms?.[B.id], 'B\'s entry is gone from the save')
  ok(filled(farmFor(d, w2, A.id)) === 2, 'A keeps its 2 plants')
  ok(filled(farmFor(d, w2, C.id)) === 0, 'C does not inherit B\'s plants')
}
// 3. confirmed: the HOME room's beds go with it, never shown on the next Farm room
{
  const sv: FarmSave = withFarm(withFarm(freshFarmSave(), W, A.id, beds(4)), W, B.id, beds(1))
  ok(homeOf(sv, W) === A.id, 'A is home')
  const d = dropFarmRoom(sv, W, A.id), w2 = without(A.id)
  ok(filled(farmFor(d, w2, C.id)) === 0, `C (the next home) starts empty, A's plants are lost (got ${filled(farmFor(d, w2, C.id))})`)
  ok(filled(farmFor(d, w2, B.id)) === 1, 'B keeps its own plant')
  ok(d.starter === sv.starter, 'the starter flag stays (once per garden)')
}
// 4. not a Farm room: nothing in the farm save changes
{
  const sv = withFarm(freshFarmSave(), W, A.id, beds(2))
  ok(dropFarmRoom(sv, W, K.id) === sv, 'taking down a Cooking room leaves the farm save as is')
  ok(dropFarmRoom(sv, W, C.id) === sv, 'an untouched copy: save as is')
}
console.log(`m377-takedown: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
