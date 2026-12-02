// BETA M315: ONE Erase (erase-target.ts) and a room taken down whole (rooms.ts takeDownRoom). Run: npx tsx src/app/shimmer/open/ather/m315-erase.test.ts
import { place, freshWorks, ROOMS, footprint, takeDownRoom, TABLE_ITEM, type Works, type Room, type Piece } from './rooms'
import { eraseTargetAt, eraseBox, eraseName } from './erase-target'
import { STARTING_SQUARES } from './plot'
import { newInv, give, countOf } from '../shared/inventory'
import { freshBank, bankCount } from './garden-bank'
import { FURNITURE } from './furniture'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const owned = new Set<string>(STARTING_SQUARES)
const P = { x: -100, z: 100 }
const rich = give(newInv(12), 'goldwood_log', 60).inv
const pl = place(freshWorks(), owned, rich, 'rinnshop', P.x, P.z, 0, 1000)!
ok(!!pl, 'setup: a Rinnshop placed')
const cost = ROOMS.rinnshop.cost[0].n, room = pl.room
ok(countOf(pl.inv, 'goldwood_log') === 60 - cost, 'setup: the room took its logs')

// 1. a room under the point = the room; its box is its footprint
const tR = eraseTargetAt(pl.works, 0, P.x + 1, P.z + 1)
ok(tR?.kind === 'room' && tR.id === room.id, `a tap on the room's floor aims at the room (${JSON.stringify(tR)})`)
const fb = footprint('rinnshop', room.x, room.z, room.q), eb = tR && eraseBox(pl.works, 0, tR)
ok(!!eb && eb.x0 === fb.x0 && eb.x1 === fb.x1 && eb.z0 === fb.z0 && eb.z1 === fb.z1, 'the red box is the room footprint')
ok(!!tR && eraseName(pl.works, tR) === 'Rinn Pad', 'named by its pad (M378)')
ok(eraseTargetAt(pl.works, 0, P.x + 30, P.z + 30) === null, 'nothing there = null')
ok(eraseTargetAt(pl.works, 1, P.x + 1, P.z + 1) === null, 'upstairs never aims at a ground room')

// 2. take it down: cost + store + goods back to the bag; the room is gone
const stocked: Works = { ...pl.works, rooms: pl.works.rooms.map(r => (r.id === room.id ? { ...r, store: [{ id: 'goldleaf', n: 3 }], out: [{ id: 'rinstick', n: 2 }] } : r)) as Room[] }
const td = takeDownRoom(stocked, room.id, pl.inv, freshBank(), 64)
ok(!!td && td.works.rooms.length === 0, 'the room is gone')
ok(!!td && countOf(td.inv, 'goldwood_log') === 60, `every log is back in the bag (${td && countOf(td.inv, 'goldwood_log')})`)
ok(!!td && countOf(td.inv, 'goldleaf') === 3 && countOf(td.inv, 'rinstick') === 2, 'its store and its finished goods come back too')
ok(!!td && td.banked === 0, 'nothing needed the bank')
ok(takeDownRoom(stocked, 'no-such', pl.inv, freshBank(), 64) === null, 'no such room = null')

// 3. a full bag: the rest into the bank; a full bag AND no bank = nothing moves
let full = newInv(12); for (let i = 0; i < 64 && full.slots.some(s => !s); i++) full = give(full, 'blankstone', 1000).inv
const tb = takeDownRoom(stocked, room.id, full, freshBank(), 64)
ok(!!tb && tb.banked > 0 && !!tb.bank && bankCount(tb.bank, 'goldwood_log') === cost, `a full bag sends it to the bank (${tb && tb.banked})`)
ok(takeDownRoom(stocked, room.id, full, null, 64) === null, 'a full bag and no bank: the room stands')
ok(takeDownRoom(stocked, room.id, full, freshBank(), 0) === null, 'a full bag and a full bank: the room stands (all or nothing)')

// 4. a placed piece in the room wins over the room; the planning table is never a target
const stool = Object.keys(FURNITURE).find(k => k === 'goldwood_stool') ?? Object.keys(FURNITURE)[0]
const pc: Piece = { id: 'piece-x', item: stool, x: P.x - 2, z: P.z - 1, q: 0, placedAt: 1 }
const withPiece: Works = { ...pl.works, pieces: [pc] }
const tP = eraseTargetAt(withPiece, 0, pc.x, pc.z)
ok(tP?.kind === 'piece' && tP.id === 'piece-x', `a piece in the room is aimed before the room (${JSON.stringify(tP)})`)
const table: Works = { ...pl.works, pieces: [{ ...pc, id: 'tbl', item: TABLE_ITEM }] }
ok(eraseTargetAt(table, 0, pc.x, pc.z)?.kind === 'room', 'the planning table is never erased (the room under it is)')
const planned: Works = { ...pl.works, planned: [{ ...pc, id: 'pl-1', item: 'goldwood_slab' }] }
if (FURNITURE.goldwood_slab) ok(eraseTargetAt(planned, 0, pc.x, pc.z)?.kind === 'planned', 'a planned piece is aimed before a placed one')

// 5. walls: a door / window / plain piece by its kind; a column on a corner first
const walls: Works = { ...freshWorks(), walls: { 'h,0,0': { mat: 'goldwood' }, 'h,1,0': { mat: 'goldwood', kind: 'door' }, 'h,2,0': { mat: 'goldwood', kind: 'door' }, 'h,3,0': { mat: 'goldwood', kind: 'window' } }, cols: { '5,0': { mat: 'brick' } } as Works['cols'], decks: { '0,3': { pat: 'planks', col: '#fff' } } as Works['decks'] }
ok(eraseTargetAt(walls, 0, 0.5, 0.1)?.kind === 'wall', 'a plain wall piece')
ok(eraseTargetAt(walls, 0, 1.5, 0.1)?.kind === 'door', 'a door')
ok(eraseTargetAt(walls, 0, 3.5, -0.1)?.kind === 'window', 'a window')
ok(eraseTargetAt(walls, 0, 5.1, 0.1)?.kind === 'column', 'a column')
ok(eraseTargetAt(walls, 0, 0.5, 3.5)?.kind === 'floor', 'a cell of open floor')
ok(eraseTargetAt(walls, 0, 0.5, 0.7) === null, 'past the wall reach = nothing')

console.log(`m315-erase: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log('  ✗ ' + f)
process.exit(fails.length ? 1 : 0)
