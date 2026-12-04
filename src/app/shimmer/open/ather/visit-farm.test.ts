// Run: npx tsx src/app/shimmer/open/ather/visit-farm.test.ts   (BETA M404 s3)
// The Herb pad's visiting farm: its bed is keyed to the PAD (pads save fm.herb), never to a plot room id, and never written to
// the garden farm save (open.farm.v1); Tess hands one seed once; the quick (tutorial) bed grows in PAD_LESSON_MS; harvest lands
// in the bag; the done line fires on the first harvest only.
const writes: string[] = []
;(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: () => null, setItem: (k: string) => { writes.push(k) }, removeItem: (k: string) => { writes.push(k) } }
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { padFarm, padPlant, padHarvest, padBed, handSeed, bagSeeds, parsePadFarm, PAD_SEED, PAD_LESSON_MS, PAD_BEDS } from './visit-farm'
import { parsePads, freshPads, padSays, padLine, type PadsSave } from './glade-teach-pads'
import { adoptFarm, FARM_KEY } from './farmroom'
import { CROPS, seedId, cropId } from './farming'
import { give, countOf, SLOTS, type Inv } from '../shared/inventory'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const bag = (...xs: [string, number][]): Inv => xs.reduce((inv, [id, n]) => give(inv, id, n).inv, { v: 1, slots: Array(24).fill(null) } as Inv)
const T0 = 1_000_000

// 1. Tess's seed: once, only to a keeper with no seed and an empty bed
{
  const h = handSeed(freshPads(), bag())
  ok(h.gave.length === 1 && h.gave[0].id === PAD_SEED && countOf(h.inv, PAD_SEED) === 1 && h.s.handed?.includes('herb'), 'Tess hands one goldleaf seed')
  ok(handSeed(h.s, bag()).gave.length === 0, 'only once (handed)')
  ok(handSeed(freshPads(), bag([seedId('ather_wheat'), 2])).gave.length === 0, 'a keeper holding a seed gets none')
  const full: Inv = { v: 1, slots: Array(SLOTS).fill(null).map((_, i) => ({ id: `junk_${i}`, n: 1 })) }
  const f = handSeed(freshPads(), full); ok(f.gave.length === 0 && !f.s.handed, 'a full bag: nothing handed, not marked (asks again next open)')
}
// 2. plant -> grow (the tutorial shortcut) -> harvest -> bag + done line once
let s: PadsSave = freshPads(), inv = handSeed(s, bag()).inv
s = handSeed(s, bag()).s
{
  ok(padSays(s, 'herb').text === padLine('tess.b1.teach'), 'teach line before the first harvest')
  const p = padPlant(s, inv, PAD_SEED, T0); ok(p.ok, 'plants the handed seed')
  if (p.ok) { s = p.s; inv = p.inv }
  ok(countOf(inv, PAD_SEED) === 0 && padFarm(s).farm.beds[0]?.crop === 'goldleaf' && padFarm(s).quick === true, 'the seed left the bag, the bed is quick')
  ok(!padPlant(s, bag([PAD_SEED, 1]), PAD_SEED, T0).ok, 'one bed: a second planting is refused')
  ok(padBed(padFarm(s), T0 + PAD_LESSON_MS - 1000).phase < 3 && !padHarvest(s, inv, T0 + PAD_LESSON_MS - 1000, () => 0).ok, 'not ready before the lesson time')
  ok(padBed(padFarm(s), T0 + PAD_LESSON_MS / 2).phase === 2, 'halfway = Growing')
  const full: Inv = { v: 1, slots: Array(SLOTS).fill(null).map((_, i) => ({ id: `junk_${i}`, n: 1 })) }
  ok(!padHarvest(s, full, T0 + PAD_LESSON_MS, () => 0).ok && padFarm(s).farm.beds[0], 'a full bag refuses, the bed stays ready')
  const h = padHarvest(s, inv, T0 + PAD_LESSON_MS, () => 0)
  ok(h.ok && h.fresh === true, 'ready at the lesson time; the first harvest is fresh (done line)')
  if (h.ok) { s = h.s; inv = h.inv }
  ok(countOf(inv, cropId('goldleaf')) === 1 && countOf(inv, PAD_SEED) === 2, 'the crop + 2 seeds land in the bag')
  ok(padSays(s, 'herb').text === padLine('mallow.b1.done') && padFarm(s).farm.beds[0] === null, 'Mallow says the done line, bed empty')
  // after the lesson: the crop's own time, and no second done line
  const p2 = padPlant(s, inv, PAD_SEED, T0 * 2); ok(p2.ok && !p2.s.fm?.herb?.quick, 'after the first harvest a planting is not quick')
  if (p2.ok) {
    ok(!padHarvest(p2.s, p2.inv, T0 * 2 + PAD_LESSON_MS, () => 0).ok, 'not quick: not ready at the lesson time')
    const h2 = padHarvest(p2.s, p2.inv, T0 * 2 + CROPS.goldleaf.growMs, () => 0); ok(h2.ok && !h2.fresh, 'ready at its crop time; the done line fires once')
  }
}
// 3. keyed to the PAD, never the plot: the save carries fm.herb, the pure path writes no storage, the home farm reads the same
{
  ok(writes.length === 0, 'the pure path wrote no localStorage key at all')
  ok(Object.keys(s.fm ?? {}).join() === 'herb' && !JSON.stringify(s).includes('"rooms"'), 'the bed rides the pads save under fm.herb, no room id')
  const home = JSON.stringify({ v: 1, farm: { beds: [{ crop: 'goldleaf', grade: 'D', plantedAt: 5, watered: false }, null, null, null, null, null], charge: 0 }, starter: true })
  const before = JSON.stringify(adoptFarm(JSON.parse(home)))
  let q = handSeed(freshPads(), bag()); let st = q.s, iv = q.inv
  const a = padPlant(st, iv, PAD_SEED, T0); if (a.ok) { st = a.s; iv = a.inv }
  padHarvest(st, iv, T0 + PAD_LESSON_MS, () => 0)
  ok(JSON.stringify(adoptFarm(JSON.parse(home))) === before && home.includes('"plantedAt":5'), 'the home farm save is untouched')
  const round = parsePads(JSON.parse(JSON.stringify(st)))
  ok(round.fm?.herb?.farm.beds[0]?.crop === 'goldleaf' && round.fm.herb.quick === true && round.fm.herb.farm.beds.length === PAD_BEDS, 'the pad bed survives a save round-trip')
  ok(parsePadFarm({ farm: { beds: [{ crop: 'nope' }] } })?.farm.beds[0] === null && parsePadFarm('junk') === null, 'junk = an empty bed, never a crash')
  ok(!parsePads({ v: 1, used: [], fm: { herb: 7 } }).fm, 'a junk fm is dropped')
  // the view never writes the garden farm save
  const view = readFileSync(join(__dirname, 'glade-teach-pads-view.tsx'), 'utf8'), mod = readFileSync(join(__dirname, 'visit-farm.ts'), 'utf8')
  const code = (t: string) => t.split('\n').filter(l => !l.trim().startsWith('//')).join('\n')
  ok(![view, mod].map(code).some(t => /saveFarmSave|setFarm\b|FARM_KEY|FarmPanel|gardenKey|from '\.\/farm-room'|from '\.\/farmroom'/.test(t)) && FARM_KEY === 'open.farm.v1', 'neither the pad view nor visit-farm touches the garden farm save or FarmPanel')
}
ok(bagSeeds(bag([seedId('goldleaf', 'C'), 1], ['goldwood_log', 3])).map(x => x.id).join() === 'seed:goldleaf:C', 'bagSeeds: graded seeds only')
console.log(`visit-farm: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
