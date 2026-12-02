// M377 s4 (hub review 12-02): the Herb Pads share ONE store, held by the OLDEST pad (farmroom.ts storeRoomOf). Taking that pad
// down while other pads stand must lose nothing from the store (Alex agreed to lose growing plants, NOT crops and seeds).
// Finding: Erase (rooms.ts takeDownRoom) pays the room's store + its cost back to the BAG, what the bag cannot hold into the
// garden BANK, ALL OR NOTHING (bag + bank cannot take every stack = the pad stands). So the store is never dropped; the next
// oldest pad becomes the store holder and shows its OWN stacks ('Left on this pad'), never the old holder's, never a mix.
// Run: npx tsx src/app/shimmer/open/ather/m377-store-holder.test.ts
import { takeDownRoom, freshWorks, ROOMS, type Works, type Room } from './rooms'
import { storeRoomOf, dropFarmRoom, freshFarmSave } from './farmroom'
import { newInv, give, countOf, type Inv } from '../shared/inventory'
import { freshBank, putIn, bankCount, type Bank } from './garden-bank'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const A: Room = { id: 'farm-a', kind: 'farm', x: 0, z: 0, q: 0, placedAt: 100, doneAt: 101 }
const B: Room = { id: 'farm-b', kind: 'farm', x: 20, z: 0, q: 0, placedAt: 200, doneAt: 201 }
const C: Room = { id: 'farm-c', kind: 'farm', x: 40, z: 0, q: 0, placedAt: 300, doneAt: 301 }
const STORE = [{ id: 'crop:goldleaf:D', n: 7 }, { id: 'seed:goldleaf:D', n: 5 }, { id: 'seed:goldleaf:B', n: 2 }]
const LEFT_B = [{ id: 'seed:goldleaf:C', n: 3 }]   // B's own 'Left on this pad' stacks
const W: Works = { ...freshWorks(), rooms: [{ ...B, store: LEFT_B.map(s => ({ ...s })) }, { ...A, store: STORE.map(s => ({ ...s })) }, { ...C }] }
const ids = [...STORE, ...LEFT_B].map(s => s.id)
const held = (inv: Inv, bank: Bank | null, w: Works, id: string) =>
  countOf(inv, id) + (bank ? bankCount(bank, id) : 0) + w.rooms.reduce((n, r) => n + (r.store ?? []).filter(s => s.id === id).reduce((a, s) => a + s.n, 0), 0)
const before = (inv: Inv, bank: Bank | null) => Object.fromEntries(ids.map(id => [id, held(inv, bank, W, id)]))

// 0. setup: A (oldest) holds the shared store, B and C read A's
ok(storeRoomOf(W, A.id)?.id === A.id && storeRoomOf(W, B.id)?.id === A.id && storeRoomOf(W, C.id)?.id === A.id, 'setup: the oldest pad A holds the store for every pad')

// 1. A taken down, room in the bag: every store stack survives (bag), count conserved, B becomes the holder with ONLY its own stacks
{
  const inv = newInv(12), bank = freshBank(), was = before(inv, bank)
  const r = takeDownRoom(W, A.id, inv, bank, 64)
  ok(!!r, 'the holder comes down (bag has room)')
  if (r) {
    ok(!r.works.rooms.some(x => x.id === A.id), 'A is gone')
    for (const id of ids) ok(held(r.inv, r.bank, r.works, id) === was[id], `${id}: count conserved (${was[id]} -> ${held(r.inv, r.bank, r.works, id)})`)
    for (const s of STORE) ok(countOf(r.inv, s.id) === s.n, `${s.id}: all ${s.n} in the bag`)
    ok(r.banked === 0, 'nothing needed the bank')
    ok(countOf(r.inv, 'goldwood_log') === ROOMS.farm.cost[0].n, 'the pad\'s logs came back too')
    ok(storeRoomOf(r.works, B.id)?.id === B.id && storeRoomOf(r.works, C.id)?.id === B.id, 'the next oldest pad B is now the store holder')
    ok(JSON.stringify(r.works.rooms.find(x => x.id === B.id)?.store) === JSON.stringify(LEFT_B), 'B\'s store = its own left stacks, untouched')
    // the beds go with A (s3 dropFarmRoom), the store does not ride on that path
    ok(JSON.stringify(dropFarmRoom(freshFarmSave(), W, A.id)).includes('store') === false, 'dropFarmRoom never touches a store')
  }
}
// 2. bag full: the store spills into the garden bank, still every stack
{
  let inv = newInv(12)
  for (let i = 0; i < 60; i++) { const g = give(inv, 'goldwood_log', 999); inv = g.inv; if (g.left > 0) break }
  const was = before(inv, freshBank())
  const r = takeDownRoom(W, A.id, inv, freshBank(), 64)
  ok(!!r && r.banked > 0, `bag full: the rest goes to the bank (banked ${r?.banked})`)
  if (r) for (const id of ids) ok(held(r.inv, r.bank, r.works, id) === was[id], `bag full, ${id}: count conserved`)
}
// 3. bag AND bank full: refused, nothing moves, the holder stands with its store
{
  let inv = newInv(12)
  for (let i = 0; i < 60; i++) { const g = give(inv, 'goldwood_log', 999); inv = g.inv; if (g.left > 0) break }
  let bank = freshBank(); for (let i = 0; i < 4; i++) bank = putIn(bank, 4, 'goldwood_log', 999).bank
  ok(takeDownRoom(W, A.id, inv, bank, 4) === null, 'bag + bank full: refused (null), so A stands with its whole store')
  ok(takeDownRoom(W, A.id, inv, null, 4) === null, 'bag full, no bank: refused')
}
// 4. the LAST pad (holder of its own store): the same rule, store to the bag
{
  const solo: Works = { ...freshWorks(), rooms: [{ ...A, store: STORE.map(s => ({ ...s })) }] }
  const r = takeDownRoom(solo, A.id, newInv(12), freshBank(), 64)
  ok(!!r && STORE.every(s => countOf(r.inv, s.id) === s.n), 'the last pad: its whole store comes back to the bag')
}

console.log(`m377-store-holder: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
