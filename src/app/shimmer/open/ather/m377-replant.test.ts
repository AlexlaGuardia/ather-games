// M377 s2 (Alex 12-02: "the moglin will take care of the watering and replanting on all available farming rooms"): when the
// keeper harvests a bed in ANY Farm room and a farmer Moglin is at work, the bed is replanted with the SAME seed (crop + grade),
// one taken from the shared store. No such seed in the store = the bed stays empty (no free seeds). Harvest stays the keeper's.
// Run: npx tsx src/app/shimmer/open/ather/m377-replant.test.ts
import { plantAt, harvestAt, farmFor, freshFarmSave, withFarm, type FarmSave } from './farmroom'
import { seedId, newFarm, DOSE_COST, type Farm, type Grade } from './farming'
import { freshWorks, ROOM_STORE_SLOTS, type Works, type Room } from './rooms'
import { newInv } from '../shared/inventory'
import { farmerAtWork, dutyLine, type MoglinRecord } from './moglins'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const T0 = 50_000_000, LATER = T0 + 10 * 3_600_000
const A: Room = { id: 'farm-a', kind: 'farm', x: 0, z: 0, q: 0, placedAt: 100, doneAt: 101 }
const B: Room = { id: 'farm-b', kind: 'farm', x: 20, z: 0, q: 0, placedAt: 200, doneAt: 201 }
const W = (a?: Room['store']): Works => ({ ...freshWorks(), rooms: [{ ...B }, { ...A, store: a }] })
const st = (w: Works, item: string) => (w.rooms.find(r => r.id === A.id)!.store ?? []).reduce((s, x) => s + (x.id === item ? x.n : 0), 0)
const SG = seedId('goldleaf'), SGB = seedId('goldleaf', 'B'), SGC = seedId('goldleaf', 'C')
// a farm save with bed 0 of `room` growing goldleaf at `grade`, planted at T0 (ready by LATER)
const grown = (w: Works, room: string, grade: Grade = 'D', charge = 0): FarmSave => {
  const f: Farm = { ...newFarm(6), charge }; f.beds[0] = { crop: 'goldleaf', grade, plantedAt: T0, watered: false }
  return withFarm(freshFarmSave(), w, room, f)
}

// 1. harvest in the COPY (B) with a farmer at work: replanted, same seed, store one down vs no replant
{
  const w = W([{ id: SG, n: 1 }]), sv = grown(w, B.id)
  const off = harvestAt(sv, w, B.id, 0, LATER, () => 0.99)
  const on = harvestAt(sv, w, B.id, 0, LATER, () => 0.99, null, true)
  ok(off.ok && farmFor(off.sv, off.works, B.id).beds[0] === null, 'no farmer: the harvested bed stays empty (as before)')
  ok(off.ok && st(off.works, SG) === 3, 'no farmer: store 1 + 2 seeds back = 3')
  const b = on.ok ? farmFor(on.sv, on.works, B.id).beds[0] : null
  ok(!!b && b.crop === 'goldleaf' && b.grade === 'D', `farmer: B's bed replanted with the same seed (got ${JSON.stringify(b)})`)
  ok(!!b && b.plantedAt === LATER && b.watered === false, 'replanted now, not yet watered')
  ok(on.ok && st(on.works, SG) === 2, `farmer: the seed came from the shared store (3 -> 2, got ${on.ok ? st(on.works, SG) : '-'})`)
  ok(on.ok && on.replanted === true && /replanted/.test(on.say), 'the line says the Moglin replanted')
  ok(on.ok && farmFor(on.sv, on.works, A.id).beds.every(x => x === null), 'A untouched by B\'s replant')
}
// 2. harvest in the HOME room (A) replants too
{
  const w = W(), sv = grown(w, A.id)
  const on = harvestAt(sv, w, A.id, 0, LATER, () => 0.99, null, true)
  ok(on.ok && farmFor(on.sv, on.works, A.id).beds[0]?.crop === 'goldleaf' && st(on.works, SG) === 1, 'A: replanted, store 0 + 2 - 1 = 1')
}
// 3. the SAME grade: bed held a B seed; the store's D seeds are not touched
{
  const w = W([{ id: SG, n: 5 }]), sv = grown(w, B.id, 'B')
  const on = harvestAt(sv, w, B.id, 0, LATER, () => 0.99, null, true)
  ok(on.ok && farmFor(on.sv, on.works, B.id).beds[0]?.grade === 'B', 'replanted at the bed\'s own grade (B)')
  ok(on.ok && st(on.works, SG) === 5 && st(on.works, SGB) === 1, 'took one B seed (2 back -> 1), the D seeds untouched')
}
// 4. NO such seed in the store = the bed stays empty: armed, both returned seeds come back one grade up (C), no D anywhere
{
  const w = W(), sv = grown(w, B.id, 'D', DOSE_COST)
  const on = harvestAt(sv, w, B.id, 0, LATER, () => 0, null, true)
  ok(on.ok && farmFor(on.sv, on.works, B.id).beds[0] === null, 'no D seed in the store: the bed stays empty (no free seed)')
  ok(on.ok && st(on.works, SGC) === 2 && st(on.works, SG) === 0 && !on.replanted, 'the C seeds stay in the store, nothing invented')
}
// 5. store full: the seeds went to the composter, none in the store -> stays empty, harvest still ok
{
  const full = Array.from({ length: ROOM_STORE_SLOTS }, (_, i) => ({ id: `junk${i}`, n: 99 }))
  const w = W(full), sv = grown(w, B.id)
  const on = harvestAt(sv, w, B.id, 0, LATER, () => 0.99, null, true)
  ok(on.ok && farmFor(on.sv, on.works, B.id).beds[0] === null, 'store full: no seed reached it, the bed stays empty')
}
// 6. the replanted bed is a real bed: a second harvest later replants again from the store
{
  const w = W(), sv = grown(w, B.id)
  const h1 = harvestAt(sv, w, B.id, 0, LATER, () => 0.99, null, true)
  const h2 = h1.ok ? harvestAt(h1.sv, h1.works, B.id, 0, LATER + 10 * 3_600_000, () => 0.99, null, true) : h1
  ok(h2.ok && farmFor(h2.sv, h2.works, B.id).beds[0]?.crop === 'goldleaf' && st(h2.works, SG) === 2, 'two harvests, two replants: 0 +2 -1 +2 -1 = 2')
}
// 7. planting stays the keeper's own move too (plantAt unchanged)
{
  const w = W([{ id: SG, n: 1 }]), p = plantAt(freshFarmSave(), w, newInv(0), B.id, 2, SG, T0)
  ok(p.ok && st(p.works, SG) === 0, 'keeper planting still draws from the store')
}
// 8. farmerAtWork: a farmer keeping a FINISHED Farm room
{
  const m = (o: Partial<MoglinRecord>): MoglinRecord => ({ id: 'm1', name: 'Pib', home: 's1', grades: { craft: 1, yield: 1, trade: 1 }, dream: '', profession: 'farmer', recruitedAt: 0, room: B.id, acc: 0, ...o } as MoglinRecord)
  const w = W()
  ok(farmerAtWork({ moglins: [m({})] }, w, T0), 'farmer in a built Farm room: at work')
  ok(!farmerAtWork({ moglins: [m({ profession: 'cook' })] }, w, T0), 'a cook does not replant')
  ok(!farmerAtWork({ moglins: [m({ room: undefined })] }, w, T0), 'a farmer with no room is not at work')
  ok(!farmerAtWork({ moglins: [m({ room: 'gone' })] }, w, T0), 'a farmer whose room is gone is not at work')
  ok(!farmerAtWork({ moglins: [m({})] }, { rooms: [{ ...B, doneAt: T0 + 1 }] }, T0), 'a Farm room still building: not at work')
  ok(!farmerAtWork({ moglins: [] }, w, T0), 'no Moglins: no replant')
  ok(/Replants what you harvest/.test(dutyLine(m({}), 'farm')) && /Harvesting is yours/.test(dutyLine(m({}), 'farm')), 'duty line says it replants, harvest is yours')
}
console.log(`m377-replant: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('FAIL', f)
process.exit(fails.length ? 1 : 0)
