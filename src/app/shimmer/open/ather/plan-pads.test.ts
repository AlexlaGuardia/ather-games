// BETA M531 (Alex 12-10, plan first / pay on build): a Pad set from the builder joins the PLAN (works.plannedRooms): nothing paid,
// no scaffolding; the plan card bills it, Cancel drops it, Build pays it once and starts its raise then.
// Run: npx tsx src/app/shimmer/open/ather/plan-pads.test.ts
import { cancelPlan, hasDraft, planSpot } from './plan-draft'
import { billOfAll, buildAll } from './plot-bom'
import { billWithStore, buildWithStore } from './plot-store-bill'
import { planRoom, unplanRoom, plannedRoomAt, roomsAndPlanned, roomsOfKind, canPlace, place, raised, adoptPlannedRooms, loadWorks, saveWorks, ROOMS, ROOMS_PER_KIND, type Works } from './rooms'
import { eraseTargetAt, eraseName, eraseBox } from './erase-target'
import { planCardHead } from './plan-ui'
import { newInv, give, countOf } from '../shared/inventory'
import { STARTING_SQUARES } from './plot'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const own = new Set(STARTING_SQUARES)
const base = (): Works => ({ v: 1, rooms: [], chests: [], pieces: [] })
let X = NaN, Z = 0
find: for (let z = -150; z < 150; z++) for (let x = -150; x < 150; x++) if ([0, 9].every(d => canPlace(base(), own, 'rinnshop', x + d, z, 0).ok)) { X = x; Z = z; break find }
ok(Number.isFinite(X), 'a spot for two Pads on the starting squares')
const bag = (n: number) => give(newInv(), 'goldwood_log', n).inv
const LOGS = ROOMS.rinnshop.cost[0].n
const T0 = 1_000_000, T1 = 5_000_000

// planning one: nothing paid, nothing raising
const a = planRoom(base(), own, 'rinnshop', X, Z, 0, T0); if ('why' in a) throw new Error(a.why)
let w = a.works
ok(w.rooms.length === 0 && w.plannedRooms!.length === 1 && w.plannedRooms![0].kind === 'rinnshop', 'planned, not standing')
ok(!('placedAt' in w.plannedRooms![0]) && !('doneAt' in w.plannedRooms![0]), 'no raise timer on a planned Pad')
ok(hasDraft(w), 'a planned Pad is a plan (Cancel / Edit show)')
ok(planSpot(w, 0)?.x === X && planSpot(w, 0)?.z === Z, 'Edit flies to it')
// its ground is held
ok(!canPlace(w, own, 'farm', X + 1, Z, 0).ok && 'why' in planRoom(w, own, 'farm', X + 1, Z, 0, T0), 'a second Pad over the planned one is refused')
ok(canPlace(w, own, 'farm', X + 9, Z, 0).ok, 'beside it is fine')
ok(plannedRoomAt(w, X, Z)?.id === w.plannedRooms![0].id && plannedRoomAt(w, X + 30, Z) === null, 'the planned Pad under a point')
// the cap counts planned ones
{ let c = base(); for (let i = 0; i < ROOMS_PER_KIND; i++) c = { ...c, plannedRooms: [...(c.plannedRooms ?? []), { id: `p${i}`, kind: 'farm' as const, x: 500 + i * 20, z: 500, q: 0 }] }
  ok(roomsAndPlanned(c, 'farm') === ROOMS_PER_KIND && roomsOfKind(c, 'farm') === 0 && !canPlace(c, own, 'farm', X, Z, 0).ok && canPlace(c, own, 'rinnshop', X, Z, 0).ok, 'ROOMS_PER_KIND counts planned Pads') }
// the bill
const short = billOfAll(w, bag(LOGS - 1), null)
ok(!short.empty && !short.ok && short.lines.some(l => l.id === 'goldwood_log' && l.n === LOGS) && short.pads.length === 1 && short.pads[0].id === 'rinnshop', `the bill holds the Pad's ${LOGS} logs and names it`)
ok(!buildAll(w, bag(LOGS - 1), null, T1).ok, 'one log short: no Build')
ok(billWithStore(w, bag(LOGS), null).ok && billWithStore(w, bag(LOGS), null).pads[0].n === 1, 'the store bill carries it too')
ok(/1 pad/i.test(planCardHead(short)) && !/0 m/.test(planCardHead(short)), `card head '${planCardHead(short)}'`)
// cancel: gone, nothing back, nothing spent
{ const c = cancelPlan(w); ok(!('plannedRooms' in c) && c.rooms.length === 0 && !hasDraft(c), 'Cancel plan: the Pad is gone, nothing stands') }
// erase
{ const t = eraseTargetAt(w, 0, X, Z); ok(t?.kind === 'plannedRoom' && eraseName(w, t!) === 'Rinn Pad (planned)' && !!eraseBox(w, 0, t!), `Erase aims at the planned Pad (${JSON.stringify(t)})`)
  ok(!('plannedRooms' in unplanRoom(w, w.plannedRooms![0].id)), 'Erase takes it off; the last one leaves no list') }
// build: paid once, raise starts at Build
{ const r = buildAll(w, bag(LOGS + 3), null, T1); if (!r.ok) throw new Error(r.why)
  ok(countOf(r.inv, 'goldwood_log') === 3, `paid once: ${countOf(r.inv, 'goldwood_log')} logs left (3)`)
  ok(r.works.rooms.length === 1 && !('plannedRooms' in r.works) && r.raised.length === 1, 'the planned Pad stands, the plan is empty')
  const room = r.works.rooms[0]
  ok(room.placedAt === T1 && room.doneAt === T1 + ROOMS.rinnshop.raiseMs && room.shell === true && !raised(room, T1 + 1), 'its raise starts at Build, not at planning')
  ok(billOfAll(r.works, bag(0), null).empty, 'nothing left to pay')
  const s = buildWithStore(w, bag(LOGS), null, T1); ok(s.ok && s.raised.length === 1, 'Build with the store raises it too') }
// a move: the old one comes off
{ const id = w.plannedRooms![0].id, m = planRoom(w, own, 'rinnshop', X + 1, Z, 0, T0 + 5, id); ok(!('why' in m) && m.works.plannedRooms!.length === 1 && m.works.plannedRooms![0].x === X + 1, 'moving a planned Pad onto its own ground') }
// buy-now (outside planning) unchanged
{ const p = place(base(), own, bag(LOGS), 'rinnshop', X, Z, 0, T0, null); ok(!!p && countOf(p.inv, 'goldwood_log') === 0 && p.room.doneAt === T0 + ROOMS.rinnshop.raiseMs, 'place() still pays at once outside planning') }
// save + adopt
ok(adoptPlannedRooms([{ id: 'x', kind: 'farm', x: 1, z: 2, q: 5 }, { id: 'y', kind: 'nope', x: 1, z: 1 }, null, { id: 'z', kind: 'farm', x: NaN, z: 1 }]).length === 1 && adoptPlannedRooms('x').length === 0, 'adopt keeps good planned Pads only')
{ const mem: Record<string, string> = {}; (globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v } } as Storage
  saveWorks(w); const back = loadWorks(); ok(back.plannedRooms?.length === 1 && back.plannedRooms[0].id === w.plannedRooms![0].id, 'a planned Pad survives a reload') }

console.log(`plan-pads: ${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('  FAIL ' + f)
if (fails.length) process.exit(1)
