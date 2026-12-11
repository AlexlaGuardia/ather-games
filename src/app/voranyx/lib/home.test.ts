// M544 home: the awake pick, slot placement, the memorial ranking, the den layout.
// Run: npx tsx src/app/voranyx/lib/home.test.ts
import * as H from './home'
import * as L from './lives'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }

let a = L.newAccount()
ok('no serpent: nothing selected', H.pickSelected(a.slots, null) === null)
const h1 = L.hatch(a, 1, 'Tamsk', 'storm', 1)
if (h1.ok) a = h1.a
ok('first living slot is picked', H.pickSelected(a.slots, null) === 1)
ok('an empty prev falls to the first living', H.pickSelected(a.slots, 0) === 1)
const h0 = L.hatch(a, 0, 'Ossel', 'water', 2)
if (h0.ok) a = h0.a
ok('a living prev is kept', H.pickSelected(a.slots, 1) === 1)
ok('prev 0 kept', H.pickSelected(a.slots, 0) === 0)

ok('awake slot 1 -> centre, 0 left, 2 right', H.placeSlots(3, 1).join() === 'left,center,right')
ok('awake slot 2 -> 0 left, 1 right', H.placeSlots(3, 2).join() === 'left,right,center')
ok('awake slot 0', H.placeSlots(3, 0).join() === 'center,left,right')
ok('none alive: slot 0 hatch spot in the centre', H.placeSlots(3, null).join() === 'center,left,right')

const card = (name: string, peak: number, sheds: number, fell: number): L.MemorialCard =>
  ({ name, niche: 'mana', sheds, stage: null, pair: null, peak, timeAlive: 1, runs: 1, cause: 'coil', hatched: 0, fell })
const ranked = H.rankMemorial([card('Ithe', 512, 2, 5), card('Coss', 301, 1, 4), card('Maro', 640, 4, 3), card('Ulka', 188, 0, 2), card('Fenn', 512, 3, 1)])
ok('ranked by peak, then sheds (the sheet order)', ranked.map((c) => c.name).join() === 'Maro,Fenn,Ithe,Coss,Ulka')
const tie = H.rankMemorial([card('B', 100, 1, 9), card('A', 100, 1, 3)])
ok('a true tie: the earlier fall first', tie.map((c) => c.name).join() === 'A,B')
const src = [card('x', 1, 0, 1), card('y', 2, 0, 2)]
H.rankMemorial(src)
ok('ranking does not reorder the stored memorial', src[0].name === 'x')

const sq = H.homeLayout(560, 560)
ok('square screen: the wide layout, 600 units tall', !sq.portrait && sq.H === 600 && Math.abs(sq.k - 560 / 600) < 1e-9)
ok('square: the spots read left < centre < right', sq.spot.left.x < sq.spot.center.x && sq.spot.center.x < sq.spot.right.x)
ok('square: name above the status, status above the serpents, dive below them', sq.name < sq.r2 && sq.r2 < sq.spot.left.y - 50 && sq.spot.center.y < sq.dive.y)
ok('square: wheel left of dive, memorial right, both inside', sq.wheel.x < sq.dive.x && sq.mem.x > sq.dive.x && sq.wheel.x > 0 && sq.mem.x < sq.W)
const pt = H.homeLayout(390, 844)
ok('390x844: the locked portrait frame', pt.portrait && Math.abs(pt.k - 1) < 1e-9 && pt.dive.y === 656 && pt.name === 252)

console.log(`home.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
