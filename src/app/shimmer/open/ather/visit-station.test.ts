// Run: npx tsx src/app/shimmer/open/ather/visit-station.test.ts   (BETA M404 s2)
// The visiting station (a Glade pad's bench): a craft takes its inputs from the bag, the output lands in the bag, and NOTHING
// is written to the plot (no localStorage write at all from the pure path); a bench opened on a room that is not on the plot
// finds it (liveRoom) instead of crashing; the teacher's starter hand is once and only what is short.
const writes: string[] = []
;(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: () => null, setItem: (k: string) => { writes.push(k) }, removeItem: (k: string) => { writes.push(k) } }
import { visitRoom, visitWorks, visitStation, visitTick, visitTouch, liveRoom, handStarter, isVisitRoom, PAD_FIRST, VISIT_KIND } from './visit-station'
import { stockItemFromBag, stationOf, setStation, makeBaitAt, craftAt, freshWorks, type Works } from './rooms'
import { setFocus, takeOut, runMs, jobById, stockJobs } from './station-queue'
import { benchTabs } from './bench-tabs'
import { give, countOf, BAIT_FROM, type Inv } from '../shared/inventory'
import { parsePads, usePad, TEACH_PADS, type PadId } from './glade-teach-pads'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const bag = (...xs: [string, number][]): Inv => xs.reduce((inv, [id, n]) => give(inv, id, n).inv, { v: 1, slots: Array(24).fill(null) } as Inv)

// 1. a carpentry pad: stock a log from the bag, focus a plank, the keeper works it, collect: the bag lost the log, gained 2 planks
{
  const t0 = 1_000_000
  let w: Works = visitWorks(visitRoom('carpentry')), inv = bag(['goldwood_log', 1])
  const id = w.rooms[0].id
  ok(isVisitRoom(id) && w.rooms.length === 1, 'one phantom room')
  const m = stockItemFromBag(w, id, inv, 'goldwood_log', 1); ok(m.moved === 1, 'the log goes from the bag to the pad store')
  w = m.works; inv = m.inv
  ok(countOf(inv, 'goldwood_log') === 0, 'the bag gave its log')
  w = setStation(w, id, setFocus(stationOf(w.rooms[0]), 'goldwood-plank', 2, t0))
  w = visitTouch(w, 'carpentry', t0)
  const half = visitTick(w, 'carpentry', t0 + 1000); ok(half.made.length === 0, 'nothing made before the run is done')
  const done = visitTick(half.works, 'carpentry', t0 + runMs(jobById('goldwood-plank')!) + 50)
  ok(done.made.some(s => s.id === 'goldwood_plank' && s.n === 2), `the run made 2 planks (${JSON.stringify(done.made)})`)
  const st = visitStation(done.works, 'carpentry'), t = takeOut(st, 'goldwood_plank'), g = give(inv, 'goldwood_plank', t.took)
  ok(countOf(g.inv, 'goldwood_plank') === 2 && g.left === 0, 'collect: 2 planks in the bag')
  ok(!(st.store ?? []).some(s => s.id === 'goldwood_log'), 'the log was spent')
}
// 2. the Rinn pad's first recipe (bait) and the Stone pad's (bricks) through the plain bench helpers
{
  const w = visitWorks(visitRoom('rinnshop')), id = w.rooms[0].id
  const m = makeBaitAt(w, id, bag(['mast', 1]), 'mast')
  ok(!!m && countOf(m.inv, 'bait') === BAIT_FROM.mast && countOf(m.inv, 'mast') === 0, 'bait: the mast from the bag, the bait in the bag')
  const s = visitWorks(visitRoom('stonemason')), c = craftAt(s, s.rooms[0].id, bag(['blankstone', 1]), jobById('stone-brick')!)
  ok(!!c && countOf(c.inv, 'stone_brick') === 3 && countOf(c.inv, 'blankstone') === 0, 'bricks: the blankstone from the bag, 3 bricks in the bag')
}
// 3. the pure path wrote NOTHING to storage (the plot save open.works.v1 included)
ok(writes.length === 0, `no storage write from the visiting station (${writes.join(',')})`)

// 4. THE CRASH: a bench opened on a room that is not in the Works it works on
{
  const plot = freshWorks(), r = visitRoom('cooking')
  let threw = false
  try { stationOf(plot.rooms.find(x => x.id === r.id)!) } catch { threw = true }
  ok(threw, 'the old `find(...)!` path throws on a room off the plot (the crash this fixes)')
  ok(liveRoom(plot, r) === r && !!stationOf(liveRoom(plot, r)), 'liveRoom falls back to the room the panel was opened with')
  ok(setStation(plot, r.id, {}) .rooms.length === 0, 'writing a station the plot does not hold changes nothing on the plot')
  const vw = visitWorks(r); ok(liveRoom(vw, { ...r, store: [{ id: 'x', n: 1 }] }) === vw.rooms[0], 'liveRoom prefers the live copy')
}
// 5. the teacher's starter hand: once, only what is short, nothing for a pad with no first recipe
{
  const h = handStarter(bag(), 'hearth', [])
  ok(countOf(h.inv, 'shimmerscale') === 1 && countOf(h.inv, 'shard_salt') === 1 && h.gave.length === 2, 'Fennel hands a rinn + salt')
  ok(handStarter(bag(), 'hearth', ['hearth']).gave.length === 0, 'only once')
  const part = handStarter(bag(['shard_salt', 4]), 'hearth', [])
  ok(part.gave.length === 1 && part.gave[0].id === 'shimmerscale' && countOf(part.inv, 'shard_salt') === 4, 'only what the bag is short of')
  ok(handStarter(bag(), 'woodwork', [], () => 1).gave.length === 0, 'the pad store counts as having it')
  ok(handStarter(bag(), 'smith', []).gave.length === 0, 'Otto hands nothing (metal binding is a later row)')
}
// 6. every first recipe is real: in its station's lists, and the starter pays exactly one run
for (const [pad, f] of Object.entries(PAD_FIRST)) {
  const kind = VISIT_KIND[pad as PadId]!
  if (f.job === 'bait') { ok(kind === 'rinnshop' && benchTabs(kind).includes('bait') && f.starter.every(c => BAIT_FROM[c.id]), `${pad}: bait from a starter food`); continue }
  const j = jobById(f.job)
  ok(!!j && stockJobs(kind).some(x => x.id === f.job), `${pad}: ${f.job} is a ${kind} job`)
  ok(!!j && j.in.every(c => f.starter.some(s => s.id === c.id && s.n === c.n)) && f.starter.length === j.in.length, `${pad}: the starter pays one run`)
}
ok(benchTabs('carpentry').includes('keeper'), 'the plot bench still has its Moglin tab (the visiting one drops it in the panel)')
ok(TEACH_PADS.every(p => p.pad === 'herb' || VISIT_KIND[p.pad] === p.room), 'every pad but Herb visits its own station kind')
// 7. the pads save keeps the s2 fields; a craft (usePad) keeps the station state
{
  const s = parsePads({ v: 1, used: ['stone', 'bogus'], handed: ['hearth', 'nope'], st: { woodwork: { store: [{ id: 'goldwood_log', n: 1 }] }, zzz: {} } })
  ok(s.used.join() === 'stone' && s.handed?.join() === 'hearth' && !!s.st?.woodwork && !('zzz' in (s.st ?? {})), 'parsePads keeps handed + st, drops junk')
  const u = usePad(s, 'woodwork'); ok(u.fresh && !!u.s.st?.woodwork && u.s.handed?.join() === 'hearth', 'the first craft keeps the station state')
  ok(!usePad(u.s, 'woodwork').fresh, 'the done line fires once')
}
console.log(`visit-station: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
