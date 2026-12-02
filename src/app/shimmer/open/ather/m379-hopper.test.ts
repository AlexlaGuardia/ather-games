// M379 (Alex 12-02): each Herb Pad's composter has a HOPPER, three slots you leave items in; they feed the composter as its
// charge is spent (farming.ts topUp, called after every harvest, on a deposit and on load: the charge only drops at a harvest,
// so that is "as it's used", away included). DEADFALL, the carpenter Moglin's idle yield, is its intended fuel: LOCKED below.
// Run: npx tsx src/app/shimmer/open/ather/m379-hopper.test.ts
import { harvestAt, farmFor, freshFarmSave, withFarm, toHopper, fromHopper, hopperOf, adoptFarm, roomLeft, type FarmSave } from './farmroom'
import { newFarm, compost, topUp, COMPOST_PER_ITEM, CHARGE_CAP, DOSE_COST, HOPPER_SLOTS, type Farm } from './farming'
import { freshWorks, takeDownRoom, ROOM_STORE_SLOTS, ROOMS, type Works, type Room } from './rooms'
import { newInv, give, countOf, itemDef, type Inv } from '../shared/inventory'
import { tick, type MoglinRecord } from './moglins'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const T0 = 50_000_000, LATER = T0 + 10 * 3_600_000
const A: Room = { id: 'farm-a', kind: 'farm', x: 0, z: 0, q: 0, placedAt: 100, doneAt: 101 }
const B: Room = { id: 'farm-b', kind: 'farm', x: 20, z: 0, q: 0, placedAt: 200, doneAt: 201 }
const W: Works = { ...freshWorks(), rooms: [{ ...A }, { ...B }] }
const DF = 'deadfall'
const bagWith = (id: string, n: number): Inv => give(newInv(12), id, n).inv
const slotOf = (inv: Inv, id: string) => inv.slots.findIndex(s => s?.id === id)
/** leave n of `id` (put in a fresh bag first) in the hopper of `room` */
const leave = (sv: FarmSave, room: string, id: string, n: number) => { const inv = bagWith(id, n); return toHopper(sv, W, room, inv, slotOf(inv, id), n) }
const ripe = (f: Farm): Farm => ({ ...f, beds: f.beds.map(() => ({ crop: 'goldleaf' as const, grade: 'D' as const, plantedAt: T0, watered: false })) })
const hopN = (sv: FarmSave, room: string, id = DF) => hopperOf(sv, W, room).filter(s => s.id === id).reduce((a, s) => a + s.n, 0)

// ── 0. THE DEADFALL LOCK (Alex 12-02: "the dead fallen garbage loot from the carpentry moglin is the perfect fuel for the
//    composter; I'd like to make this happy accident a thing so we don't change it by accident"). If a change makes the
//    composter judge items, deadfall MUST stay in, at today's value. Change these only with Alex's say-so.
{
  ok(COMPOST_PER_ITEM === 1, `the composter's per-item value is pinned at 1 (got ${COMPOST_PER_ITEM})`)
  const c = compost(newFarm(6), [{ id: DF, n: 1 }])
  ok(c.farm.charge === 1 && c.refused.length === 0, `deadfall is accepted by the composter at 1 charge each (got ${c.farm.charge}, refused ${JSON.stringify(c.refused)})`)
  const c10 = compost(newFarm(6), [{ id: DF, n: DOSE_COST }])
  ok(c10.farm.charge === DOSE_COST, `${DOSE_COST} deadfall = one dose (got ${c10.farm.charge})`)
  const h = leave(freshFarmSave(), A.id, DF, 5)
  ok(h.moved === 5 && h.fed === 5 && farmFor(h.sv, W, A.id).charge === 5, `deadfall left in the hopper reaches the composter (moved ${h.moved}, fed ${h.fed})`)
  ok(itemDef(DF).name === 'Deadfall', 'deadfall is a real item (shared/inventory.ts)')
  // and it is the carpenter's idle yield, into the Woodwork Pad's store (moglins.ts tick)
  const carp: Room = { id: 'carp', kind: 'carpentry', x: 40, z: 0, q: 0, placedAt: 1, doneAt: 1 }
  const mog: MoglinRecord = { id: 'm', name: 'm', home: 'tuckbank', grades: { craft: 1, yield: 1, trade: 1 }, dream: '', profession: 'carpenter', room: 'carp', recruitedAt: 0 }
  const t = tick({ v: 1, moglins: [mog], lastTick: 0 }, { ...freshWorks(), rooms: [carp] }, 3_600_000, undefined, () => 0.99)
  const got = (t.works.rooms.find(r => r.id === 'carp')!.store ?? []).filter(s => s.id === DF).reduce((a, s) => a + s.n, 0)
  ok(got > 0 && (t.made[DF] ?? 0) === got, `a carpenter Moglin's idle hour lands deadfall in the Woodwork Pad's store (got ${got})`)
}

// 1. the hopper feeds the composter AS IT IS USED: a full composter + deadfall waiting; each armed harvest refills the dose
{
  const f0: Farm = { ...ripe(newFarm(6)), charge: CHARGE_CAP, hopper: [{ id: DF, n: 25 }] }
  let sv = withFarm(freshFarmSave(), W, A.id, f0), w = W
  const seen: { charge: number; hop: number }[] = []
  for (let i = 0; i < 6; i++) {
    const m = harvestAt(sv, w, A.id, i, LATER, () => 0.99)
    ok(m.ok, `harvest ${i} goes through`)
    if (!m.ok) break
    sv = m.sv; w = m.works
    seen.push({ charge: farmFor(sv, w, A.id).charge, hop: hopN(sv, A.id) })
  }
  // 25 deadfall: harvests 1-2 refill to full (hopper 15, 5), harvest 3 drains it (charge 45), then it falls as before
  ok(JSON.stringify(seen.map(x => x.charge)) === JSON.stringify([50, 50, 45, 35, 25, 15]), `charge per harvest refilled from the hopper (got ${seen.map(x => x.charge)})`)
  ok(JSON.stringify(seen.map(x => x.hop)) === JSON.stringify([15, 5, 0, 0, 0, 0]), `hopper drains only by what was spent (got ${seen.map(x => x.hop)})`)
  ok(farmFor(sv, w, A.id).hopper === undefined, 'an empty hopper leaves no stub in the save')
}

// 2. it STOPS when empty and never eats past the cap; an unused composter takes nothing from it
{
  ok(topUp({ ...newFarm(6), charge: CHARGE_CAP, hopper: [{ id: DF, n: 3 }] }).hopper?.[0].n === 3, 'a full composter takes nothing: the hopper keeps all 3')
  const f = topUp({ ...newFarm(6), charge: 47, hopper: [{ id: 'crop:goldleaf:D', n: 2 }, { id: DF, n: 9 }] })
  ok(f.charge === CHARGE_CAP && f.hopper?.length === 1 && f.hopper[0].id === DF && f.hopper[0].n === 8, `first slot first, only what it eats (got ${JSON.stringify(f)})`)
  const e = { ...newFarm(6), charge: 3 }
  ok(topUp(e) === e, 'no hopper = the same farm back')
}

// 3. leaving items: only what the composter eats goes in now; the rest waits; three slots; the overflow stays in the bag
{
  const sv0 = withFarm(freshFarmSave(), W, A.id, { ...newFarm(6), charge: 45 })
  const m = leave(sv0, A.id, DF, 20)
  ok(m.moved === 20 && m.fed === 5 && farmFor(m.sv, W, A.id).charge === CHARGE_CAP && hopN(m.sv, A.id) === 15, `20 left: 5 eaten at once, 15 wait (got fed ${m.fed}, hopper ${hopN(m.sv, A.id)})`)
  ok(countOf(m.inv, DF) === 0, 'the bag gave up all 20')
  // anything the composter takes today stays takeable: a crop, a seed, a log
  let sv = m.sv
  for (const id of ['crop:goldleaf:D', 'goldwood_log']) { const r = leave(sv, A.id, id, 4); ok(r.moved === 4, `${id} goes into the hopper`); sv = r.sv }
  ok(hopperOf(sv, W, A.id).length === HOPPER_SLOTS, `three slots in use (got ${hopperOf(sv, W, A.id).length})`)
  const full = leave(sv, A.id, 'seed:goldleaf:D', 2)
  ok(full.moved === 0 && full.sv === sv && countOf(full.inv, 'seed:goldleaf:D') === 2, 'a 4th kind is refused: nothing moves, the bag keeps it')
  // take a slot back to the bag
  const back = fromHopper(sv, W, A.id, newInv(12), 0)
  ok(back.moved === 15 && countOf(back.inv, DF) === 15 && hopN(back.sv, A.id) === 0 && hopperOf(back.sv, W, A.id).length === 2, 'clicking a slot takes it back to the bag')
}

// 4. per pad: each Herb Pad its own hopper and composter
{
  const sv0 = withFarm(withFarm(freshFarmSave(), W, A.id, { ...ripe(newFarm(6)), charge: CHARGE_CAP }), W, B.id, { ...newFarm(6), charge: CHARGE_CAP })
  const m = leave(sv0, B.id, DF, 12)
  ok(hopN(m.sv, B.id) === 12 && hopN(m.sv, A.id) === 0, 'deadfall left on pad B sits in B\'s hopper, not A\'s')
  const h = harvestAt(m.sv, W, A.id, 0, LATER, () => 0.99)
  ok(h.ok && farmFor(h.sv, h.works, A.id).charge === CHARGE_CAP - DOSE_COST, 'A\'s harvest spends A\'s dose; B\'s hopper does not refill it')
  ok(h.ok && hopN(h.sv, B.id) === 12 && farmFor(h.sv, h.works, B.id).charge === CHARGE_CAP, 'B untouched')
}

// 5. a harvest whose store is full still overflows into the composter first (the hopper never makes a harvest refused)
{
  const stuffed: Works = { ...W, rooms: [{ ...A, store: Array.from({ length: ROOM_STORE_SLOTS }, (_, k) => ({ id: `junk_${k}`, n: 1 })) }, { ...B }] }
  const sv = withFarm(freshFarmSave(), stuffed, A.id, { ...ripe(newFarm(6)), charge: CHARGE_CAP - 5, hopper: [{ id: DF, n: 40 }] })
  const h = harvestAt(sv, stuffed, A.id, 0, LATER, () => 0.99)
  ok(h.ok, `full store + hopper waiting: the harvest still lands in the composter (${h.ok ? h.say : h.why})`)
  ok(h.ok && farmFor(h.sv, h.works, A.id).charge === CHARGE_CAP, 'and the hopper tops the rest up')
}

// 6. taking the pad down pays the hopper back like the store: bag, then bank, all or nothing
{
  const sv = withFarm(freshFarmSave(), W, B.id, { ...newFarm(6), charge: CHARGE_CAP, hopper: [{ id: DF, n: 30 }, { id: 'goldwood_log', n: 2 }] })
  const r = takeDownRoom(W, B.id, newInv(12), null, 0, hopperOf(sv, W, B.id))
  ok(!!r && countOf(r.inv, DF) === 30, `the hopper's deadfall comes back to the bag (got ${r ? countOf(r.inv, DF) : 'refused'})`)
  ok(!!r && countOf(r.inv, 'goldwood_log') === ROOMS.farm.cost.find(c => c.id === 'goldwood_log')!.n + 2, 'the hopper\'s logs on top of the pad\'s cost')
  // a full bag and no bank: the pad stands, nothing lost
  let fullBag = newInv(12); for (let k = 0; k < 40; k++) fullBag = give(fullBag, `junk_${k}`, 1).inv
  ok(takeDownRoom(W, B.id, fullBag, null, 0, hopperOf(sv, W, B.id)) === null, 'no room for the hopper = refused (all or nothing)')
}

// 7. save: an old save (no hopper) loads unchanged; a hopper round-trips; junk is dropped alone
{
  const old = { v: 1, farm: { beds: [null, null, null, null, null, null], charge: 12 }, starter: true }
  const a = adoptFarm(JSON.parse(JSON.stringify(old)))
  ok(JSON.stringify(a) === JSON.stringify(old), `an old save loads unchanged, empty hopper (got ${JSON.stringify(a)})`)
  const withH: FarmSave = withFarm(freshFarmSave(), W, B.id, { ...newFarm(6), charge: CHARGE_CAP, hopper: [{ id: DF, n: 7 }] })
  const rt = adoptFarm(JSON.parse(JSON.stringify(withH)))
  ok(hopN(rt, B.id) === 7, 'a hopper survives the save')
  const junk = adoptFarm({ v: 1, starter: false, farm: { beds: [], charge: CHARGE_CAP, hopper: [{ id: DF, n: 4 }, { id: 3, n: 2 }, { id: 'x', n: -1 }, null] } })
  ok(JSON.stringify(junk.farm.hopper) === JSON.stringify([{ id: DF, n: 4 }]), `junk stacks dropped alone (got ${JSON.stringify(junk.farm.hopper)})`)
  const room = adoptFarm({ v: 1, starter: false, farm: { beds: [], charge: 40, hopper: [{ id: DF, n: 4 }] } })
  ok(room.farm.charge === 44 && !room.farm.hopper, 'on load it feeds whatever room the composter has')
  ok(roomLeft(room.farm) === CHARGE_CAP - 44, 'roomLeft still reads the charge')
}

console.log(`m379-hopper: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
