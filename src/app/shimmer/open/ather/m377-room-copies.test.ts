// M377 (Alex 12-02): two Farm rooms on one plot are TWO farms: each its own beds + composter; the store is ONE, shared;
// a farmer Moglin waters every copy; an old save (one farm, each copy its own store) migrates with nothing lost.
// Run: npx tsx src/app/shimmer/open/ather/m377-room-copies.test.ts
import { plantAt, harvestAt, feedAt, seedsReach, adoptFarm, freshFarmSave, farmFor, homeOf, withFarm, farmsByRoom, withFarms, storeRoomOf, poolFarmStores, grantStarter, type FarmSave } from './farmroom'
import { seedId, cropId, newFarm, plant, type Farm } from './farming'
import { freshWorks, ROOM_STORE_SLOTS, stockRoomFromBag, type Works, type Room } from './rooms'
import { newInv, give, countOf } from '../shared/inventory'
import { tick, type Village, type MoglinRecord } from './moglins'
import { settle, freshWater, plumbingOf } from './water'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const T0 = 50_000_000, H = 3_600_000
const A: Room = { id: 'farm-a', kind: 'farm', x: 0, z: 0, q: 0, placedAt: 100, doneAt: 101 }
const B: Room = { id: 'farm-b', kind: 'farm', x: 20, z: 0, q: 0, placedAt: 200, doneAt: 201 }
// B listed FIRST in the save: the store holder / home must go by age (placedAt), not save order
const W = (a?: Room['store'], b?: Room['store']): Works => ({ ...freshWorks(), rooms: [{ ...B, store: b }, { ...A, store: a }] })
const st = (w: Works, id: string, item: string) => (w.rooms.find(r => r.id === id)!.store ?? []).reduce((s, x) => s + (x.id === item ? x.n : 0), 0)
const planted = (f: Farm) => f.beds.filter(Boolean).length

// 1. plant in A, B stays empty
{
  const w = W([{ id: seedId('goldleaf'), n: 3 }])
  const p = plantAt(freshFarmSave(), w, newInv(0), A.id, 0, seedId('goldleaf'), T0)
  ok(p.ok, 'plant in A')
  if (p.ok) {
    ok(planted(farmFor(p.sv, p.works, A.id)) === 1, 'A has the planted bed')
    ok(planted(farmFor(p.sv, p.works, B.id)) === 0, 'B stays empty after planting in A')
    // plant in B too, from the SAME store
    const q = plantAt(p.sv, p.works, p.inv, B.id, 0, seedId('goldleaf'), T0)
    ok(q.ok && planted(farmFor(q.sv, q.works, B.id)) === 1 && planted(farmFor(q.sv, q.works, A.id)) === 1, 'B planted from the shared store, A unchanged')
    ok(q.ok && st(q.works, A.id, seedId('goldleaf')) === 1, 'both plantings drew from the one store (3 -> 1)')
    // harvest in B lands in the shared store; A's bed still growing
    if (q.ok) {
      const h = harvestAt(q.sv, q.works, B.id, 0, T0 + 5 * 60_000, () => 0.99)
      ok(h.ok && st(h.works, A.id, cropId('goldleaf')) === 1 && st(h.works, B.id, cropId('goldleaf')) === 0, 'B harvest lands in the shared store (on the oldest room)')
      ok(h.ok && farmFor(h.sv, h.works, B.id).beds[0] === null && farmFor(h.sv, h.works, A.id).beds[0] !== null, 'harvest in B leaves A\'s bed')
    }
  }
}
// 2. compost in B, A unchanged
{
  const bag = give(newInv(0), 'goldwood_log', 12).inv, at = bag.slots.findIndex(s => s?.id === 'goldwood_log')
  const f = feedAt(freshFarmSave(), W(), B.id, bag, at, 12)
  ok(f.fed === 12 && farmFor(f.sv, W(), B.id).charge === 12, 'B composter fed 12')
  ok(farmFor(f.sv, W(), A.id).charge === 0, 'A composter untouched by feeding B')
}
// 3. the store is shared: stock from either room lands in the one store; seedsReach agrees from both
{
  const inv = give(newInv(0), seedId('ather_wheat'), 4).inv
  const m = stockRoomFromBag(W(), storeRoomOf(W(), B.id)!.id, inv, { hotbar: true })
  ok(m.moved === 4 && st(m.works, A.id, seedId('ather_wheat')) === 4, 'stock via B lands in the shared store')
  ok(storeRoomOf(W(), A.id)!.id === A.id && storeRoomOf(W(), B.id)!.id === A.id, 'one store holder: the oldest Farm room')
  const n = (id: string) => seedsReach(m.works, id, newInv(0)).find(s => s.id === seedId('ather_wheat'))?.n
  ok(n(A.id) === 4 && n(B.id) === 4, 'both rooms see the same store')
  const sm: Room = { id: 'smith-1', kind: 'smith', x: 40, z: 0, q: 0, placedAt: 1, doneAt: 2 }
  ok(storeRoomOf({ rooms: [sm, A] }, sm.id)!.id === sm.id, 'other kinds keep their own store')
  // the starter packet of a SECOND farm goes nowhere new: once per garden
  const g1 = grantStarter(freshFarmSave(), W(), A.id)
  ok(g1.given && !grantStarter(g1.sv, g1.works, B.id).given, 'starter once per garden')
}
// 4. migration: an old-shaped save (one farm, no home/rooms) + two copies each with their own store
{
  let f = newFarm(6)
  for (const i of [0, 2, 5]) { const p = plant(f, i, seedId('goldleaf', 'B'), T0 - 1000 * i); if (p.ok) f = p.farm }
  const old = JSON.parse(JSON.stringify({ v: 1, farm: { ...f, charge: 27 }, starter: true }))
  const sv = adoptFarm(old)
  const w = W([{ id: seedId('goldleaf'), n: 5 }], [{ id: cropId('ather_wheat'), n: 7 }, { id: 'goldwood_log', n: 2 }])
  ok(homeOf(sv, w) === A.id, 'old save: home = the oldest farm room')
  ok(JSON.stringify(farmFor(sv, w, A.id)) === JSON.stringify({ ...f, charge: 27 }), 'old save: every bed + the charge land on the original room')
  ok(planted(farmFor(sv, w, B.id)) === 0 && farmFor(sv, w, B.id).charge === 0, 'old save: the copy starts empty')
  ok(sv.starter === true, 'old save: starter flag kept')
  const p = poolFarmStores(w)!
  ok(!!p && st(p, A.id, seedId('goldleaf')) === 5 && st(p, A.id, cropId('ather_wheat')) === 7 && st(p, A.id, 'goldwood_log') === 2, 'old stores pour into the shared one')
  ok(!!p && (p.rooms.find(r => r.id === B.id)!.store ?? []).length === 0, 'the copy\'s store is emptied into it')
  ok(poolFarmStores(p) === null, 'pooling twice changes nothing')
  // a shared store with no room: what does not fit STAYS on the copy (nothing lost)
  const full = Array.from({ length: ROOM_STORE_SLOTS }, (_, i) => ({ id: `x${i}`, n: 1 }))
  const pf = poolFarmStores(W(full.slice(0, ROOM_STORE_SLOTS - 1), [{ id: 'goldwood_log', n: 3 }, { id: 'stone', n: 4 }]))!
  const total = (ws: Works, id: string) => ws.rooms.reduce((s, r) => s + (r.store ?? []).reduce((a, x) => a + (x.id === id ? x.n : 0), 0), 0)
  ok(!!pf && total(pf, 'goldwood_log') === 3 && total(pf, 'stone') === 4 && (pf.rooms.find(r => r.id === B.id)!.store ?? []).length === 1, 'a full shared store leaves the rest on the copy')
  // a write pins the home; the round trip through the save keeps both rooms
  const sv2 = withFarm(sv, w, B.id, { ...newFarm(6), charge: 5 })
  const back = adoptFarm(JSON.parse(JSON.stringify(sv2)))
  ok(back.home === A.id && farmFor(back, w, B.id).charge === 5 && farmFor(back, w, A.id).charge === 27, 'save round trip keeps each room\'s own farm')
  // the home room taken down: its beds are kept and go to the next Farm room without beds of its own (never dropped)
  const C: Room = { ...B, id: 'farm-c', placedAt: 300 }
  ok(farmFor(back, { rooms: [B, C] }, C.id).charge === 27, 'home taken down: its beds pass to a farm with none of its own')
}
// 5. the farmer waters EVERY copy (Alex 12-02 scope add)
{
  const lily = (): Farm => { let f = newFarm(6); for (let i = 0; i < 2; i++) { const p = plant(f, i, seedId('ather_lily'), T0); if (p.ok) f = p.farm } return f }
  const w: Works = { v: 1, rooms: [A, B], chests: [], pieces: [{ id: 't0', item: 'water_tap', x: 0, z: 10, q: 0, placedAt: 0 }, { id: 'k0', item: 'water_tank', x: 0, z: 14, q: 0, placedAt: 0 }] }
  const water = settle(settle(freshWater(T0 - 10 * H), plumbingOf(w.pieces), T0 - 10 * H), plumbingOf(w.pieces), T0)
  const farmer: MoglinRecord = { id: 'm1', name: 'Pib', home: 's1', grades: { craft: 1, yield: 5, trade: 1 }, dream: '', profession: 'farmer', recruitedAt: 0, room: A.id, acc: 0 }
  const v: Village = { v: 1, moglins: [farmer], lastTick: T0 }
  let sv: FarmSave = withFarm(withFarm(freshFarmSave(), w, A.id, lily()), w, B.id, lily())
  const before = farmsByRoom(sv, w)
  const t = tick(v, w, T0 + H, { farms: before, water })
  const wat = (id: string) => t.grounds!.farms[id].beds.filter(b => b?.watered).length
  ok(t.tended === 4 && wat(A.id) === 2 && wat(B.id) === 2, `farmer in A waters both copies (A ${wat(A.id)}, B ${wat(B.id)}, tended ${t.tended})`)
  sv = withFarms(sv, w, before, t.grounds!.farms)
  ok(farmFor(sv, w, B.id).beds[1]!.watered && farmFor(sv, w, A.id).beds[1]!.watered, 'written back per room')
  // round robin: 2 tends (rare farmer, 25 min) = one bed in EACH room, not both in A
  const t2 = tick(v, w, T0 + 25 * 60_000, { farms: farmsByRoom(withFarm(withFarm(freshFarmSave(), w, A.id, lily()), w, B.id, lily()), w), water })
  const w2 = (id: string) => t2.grounds!.farms[id].beds.filter(b => b?.watered).length
  ok(t2.tended === 2 && w2(A.id) === 1 && w2(B.id) === 1, `round robin: one bed per room per turn (A ${w2(A.id)}, B ${w2(B.id)}, tended ${t2.tended})`)
}
// 6. the farmer's own room has nothing growing: it still waters the copy
{
  const w: Works = { v: 1, rooms: [A, B], chests: [], pieces: [{ id: 't0', item: 'water_tap', x: 0, z: 10, q: 0, placedAt: 0 }, { id: 'k0', item: 'water_tank', x: 0, z: 14, q: 0, placedAt: 0 }] }
  const water = settle(settle(freshWater(T0 - 10 * H), plumbingOf(w.pieces), T0 - 10 * H), plumbingOf(w.pieces), T0)
  let fb = newFarm(6); const pb = plant(fb, 3, seedId('ather_lily'), T0); if (pb.ok) fb = pb.farm
  const farmer: MoglinRecord = { id: 'm1', name: 'Pib', home: 's1', grades: { craft: 1, yield: 5, trade: 1 }, dream: '', profession: 'farmer', recruitedAt: 0, room: A.id, acc: 0 }
  const t = tick({ v: 1, moglins: [farmer], lastTick: T0 }, w, T0 + H, { farms: { [A.id]: newFarm(6), [B.id]: fb }, water })
  ok(t.tended === 1 && t.grounds!.farms[B.id].beds[3]!.watered, 'empty own room: the copy still gets watered')
}
console.log(`m377-room-copies: ${pass}/${fails.length}`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
void countOf
