// BETA M241 s2 (Alex 11-29): the Planter Box takes a sapling OR ANY FRUIT, and a garden holds 10 / 20 / 30 regular boxes by plot stage;
// the spirit bed is not counted. npx tsx src/app/shimmer/open/ather/planter-cap.test.ts
import { POTTABLE_IDS, isPottable, isBush, plantBox, pickBox, ripe, grownAt, SAPLING_IDS, PLANTER_CAP, PLANTER_STYLES, planterCap } from './planter-box'
import { FRUITS, MOONBERRY, SUNFRUIT, STONEMELON, GREENSCALE_FRUIT } from './cooking'
import { canPlacePiece, freshWorks, planterBoxesStanding, planterBoxCap, plotStageOf, STAGE_ROOMS } from './rooms'
import { plotStage } from './moglins'
import { PLANTER_UI } from './planter-lines'
import { STARTING_SQUARES } from './plot'
import { newInv, give } from '../shared/inventory'
import { BEDS_MAX } from './furniture'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }

// ── every fruit plants, grows a bush, and bears ITS fruit ──
ok(FRUITS.length === 4 && [SUNFRUIT, MOONBERRY, STONEMELON, GREENSCALE_FRUIT].every(f => FRUITS.includes(f)), 'the four locked Wilds fruits')
ok(FRUITS.every(isPottable) && POTTABLE_IDS.length === SAPLING_IDS.length + FRUITS.length, 'the box takes every fruit and every sapling, nothing else')
ok(!isPottable('moonberry_dish') && !isPottable('firewort') && !isPottable('shimmerscale'), 'a non-fruit is refused')
const t0 = 1_000_000
for (const f of FRUITS) {
  const bx = plantBox({}, 'b', f, t0)!
  ok(!!bx && isBush(bx.b), `${f}: plants, grows a bush`)
  ok(!ripe(bx.b, t0) && ripe(bx.b, grownAt(bx.b)), `${f}: bears once grown`)
  const pk = pickBox(bx, 'b', grownAt(bx.b))
  ok(!!pk && pk.give.id === f && pk.give.n === 2, `${f}: the pick gives THAT fruit (${pk?.give.id})`)
}
const sap = plantBox({}, 'b', 'goldwood_sapling', t0)!
ok(!!sap && !isBush(sap.b) && !ripe(sap.b, grownAt(sap.b)), 'a sapling stays decor, never bears')

// ── the cap: 10 / 20 / 30 by stage ──
ok(PLANTER_CAP.join() === '10,20,30' && planterCap(0) === 10 && planterCap(2) === 30, 'cap 10 / 20 / 30')
const rm = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, kind: 'farm', x: 0, z: 0, q: 0, placedAt: 0, doneAt: 1 })) as never
const owned = new Set<string>(STARTING_SQUARES)
const boxes = (n: number, item = 'planter_box') => Array.from({ length: n }, (_, i) => ({ id: `piece-p-${i}`, item, x: -140 + (i % 10) * 2.5, z: 120 + Math.floor(i / 10) * 3, q: 0, placedAt: i }))
const world = (nBoxes: number, nRooms: number, extra: ReturnType<typeof boxes> = []) => ({ ...freshWorks(), rooms: rm(nRooms), pieces: [...boxes(nBoxes), ...extra] })
const bagOf = (item: string) => give(newInv(12), item, 1).inv
const tryPlace = (w: ReturnType<typeof world>, item: string) => canPlacePiece(w, owned, item, -100, 100, 0, bagOf(item))
ok(plotStageOf(world(0, 0)) === 0 && plotStageOf(world(0, STAGE_ROOMS[1])) === 1 && plotStageOf(world(0, STAGE_ROOMS[2])) === 2, 'the stage is the rooms standing (STAGE_ROOMS)')
ok(plotStage(world(0, 4)) === 2, 'moglins.plotStage agrees (it delegates)')
for (const [stage, rooms, cap] of [[0, 0, 10], [1, 2, 20], [2, 4, 30]] as const) {
  ok(planterBoxCap(world(0, rooms)) === cap, `stage ${stage}: cap ${cap}`)
  ok(tryPlace(world(cap - 1, rooms), 'planter_box').ok, `stage ${stage}: box ${cap} of ${cap} sets`)
  const v = tryPlace(world(cap, rooms), 'planter_box')
  ok(!v.ok && (v as { why: string }).why === PLANTER_UI.capped(cap), `stage ${stage}: box ${cap + 1} refused (${(v as { why?: string }).why})`)
}
ok(!tryPlace(world(10, 0), 'planter_tub_round').ok && !tryPlace(world(10, 0), 'planter_box_carved').ok && !tryPlace(world(10, 0), 'planter_box_banded').ok, 'every style counts against the one cap')
ok(world(10, 0, []).pieces.length === 10 && planterBoxesStanding(world(4, 0, boxes(3, 'planter_tub_round'))) === 7, 'styles mixed: counted together')
ok(PLANTER_STYLES.every(s => !tryPlace(world(10, 0), s).ok), 'all styles refused at the cap')
// a standing box may still be moved at the cap (only placing asks)
ok(canPlacePiece(world(10, 0), owned, 'planter_box', -100, 100, 0, undefined, undefined, true).ok, 'a standing box moves at the cap')
// other furniture is not counted
ok(tryPlace(world(10, 0), 'goldwood_stool').ok, 'other furniture still sets at the cap')

// ── the spirit bed is NOT a Planter Box ──
const bed = (i: number) => ({ id: `piece-s-${i}`, item: 'spirit_planter', x: -140 + i * 2.5, z: 150, q: 0, placedAt: i })
const wb = world(0, 0, Array.from({ length: BEDS_MAX - 1 }, (_, i) => bed(i)))
ok(planterBoxesStanding(wb) === 0, '7 spirit beds count 0 Planter Boxes')
ok(tryPlace(world(10, 0, Array.from({ length: 3 }, (_, i) => bed(i))), 'spirit_planter').ok, 'a spirit bed sets while the box cap is full')
ok(tryPlace(world(0, 0, Array.from({ length: 7 }, (_, i) => bed(i))), 'planter_box').ok, 'boxes still set beside 7 beds')

console.log(`${pass}/${pass + fail} pass`); process.exit(fail ? 1 : 0)
