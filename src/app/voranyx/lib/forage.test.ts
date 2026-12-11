// M559: the wheel's forage nodes in the run sim (plan §2b; fx lines signed lark 12-11f). One block per node family:
// feed (every element) and the four perks (mana mote pull, storm bubble catch, earth dross grazer, water wide mouth).
// Each dives through the real path (wheel -> life-run diveOf -> makeWorld -> tick). Run: npx tsx src/app/voranyx/lib/forage.test.ts
import * as W from './wheel'
import * as R from './life-run'
import type { Life } from './lives'
import { makeWorld, player, tick, magnetReach, bodyRadius, SEED_MASS, DROSS_MASS, MAGNET_R, type World, type Element, type FoodItem } from './voranyx'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e
const DT = 1 / 60

const lifeOf = (niche: Element, levels: Record<string, number>): Life =>
  ({ name: 'T', hatched: 0, wheel: { ...W.newWheel(niche), levels }, peak: 0, timeAlive: 0, runs: 0 })
// a dive with exactly these node levels; the player still at the origin heading +x, nothing else to eat
const dive = (niche: Element, levels: Record<string, number> = {}): World => {
  const w = makeWorld(11, 1, R.diveOf(lifeOf(niche, levels)))
  w.food = []
  const p = player(w)!
  p.x = 0; p.y = 0; p.angle = p.target = 0; p.angVel = 0; p.stasisT = 999
  p.trail = Array.from({ length: p.trail.length }, (_, i) => (i % 2 === 0 ? -6 * (i >> 1) : 0))
  const o = w.wyrms.find((x) => !x.isPlayer)!; o.x = 4000; o.y = 4000; o.trail = o.trail.map((v, i) => (i % 2 ? 4000 : 4000 - i))
  return w
}
// the mass one food item at the head gives the player in one frame
const gainOf = (w: World, f: Omit<FoodItem, 'x' | 'y'>) => { const p = player(w)!; w.food.push({ x: p.x + 3, y: p.y, ...f }); return tick(w, DT).gain }
const feedIn = (el: Element, p: W.Pair) => W.forageId('feed', 'inner', el, p)
const feedOut = (el: Element, p: W.Pair) => W.forageId('feed', 'outer', el, p)
const perkIn = (el: Element, p: W.Pair) => W.forageId('perk', 'inner', el, p)

// ---- the dive carries the multipliers ----
{
  const d = R.diveOf(lifeOf('mana', { [feedIn('mana', 'mana-storm')]: 2, [perkIn('earth', 'earth-water')]: 1 }))
  ok('diveOf carries forage', !!d.forage && near(d.forage.feed.mana, 1.3) && near(d.forage.perk.earth, 1.2))
  ok('an empty wheel dives at x1 everywhere', Object.values(R.diveOf(lifeOf('mana', {})).forage!.feed).every((v) => v === 1))
}

// ---- feed: that element's seeds feed more (+15% a level; inner and outer stack) ----
for (const el of ['mana', 'storm', 'earth', 'water'] as Element[]) {
  const pr = W.PAIRS.find((p) => p.startsWith(el))!
  const w = dive(el, { [feedIn(el, pr)]: 2, [feedOut(el, pr)]: 1 })
  const other: Element = el === 'mana' ? 'storm' : 'mana'
  ok(`feed ${el}: its seed gives 3 x 1.45`, near(gainOf(w, { kind: 'seed', element: el }), SEED_MASS * 1.45))
  ok(`feed ${el}: another colour's seed stays 3`, near(gainOf(w, { kind: 'seed', element: other }), SEED_MASS))
  ok(`feed ${el}: dross untouched`, near(gainOf(w, { kind: 'dross' }), DROSS_MASS))
}
ok('no feed node: a seed gives 3', near(gainOf(dive('mana'), { kind: 'seed', element: 'mana' }), SEED_MASS))

// ---- perk earth (dross grazer): dross +20% a level, not the fallen's bubbles ----
{
  const w = dive('earth', { [perkIn('earth', 'earth-water')]: 2 })
  ok('dross grazer L2: dross gives 1.4', near(gainOf(w, { kind: 'dross' }), DROSS_MASS * 1.4))
  ok('dross grazer: a fallen bubble stays 1', near(gainOf(w, { kind: 'dross', fallen: true }), DROSS_MASS))
  ok('no perk: dross gives 1', near(gainOf(dive('earth'), { kind: 'dross' }), DROSS_MASS))
}

// ---- perk storm (bubble catch): the fallen's mana bubbles +15% a level ----
{
  const w = dive('storm', { [perkIn('storm', 'storm-earth')]: 1, [W.forageId('perk', 'outer', 'storm', 'mana-storm')]: 1 })
  ok('bubble catch x2 levels: a fallen bubble gives 1.3', near(gainOf(w, { kind: 'dross', fallen: true }), DROSS_MASS * 1.3))
  ok('bubble catch: plain dross stays 1', near(gainOf(w, { kind: 'dross' }), DROSS_MASS))
  // a real fall spills bubbles: a rival driven head-first into the player's body leaves `fallen` food
  const w2 = dive('storm')
  const o = w2.wyrms.find((x) => !x.isPlayer)!
  o.mass = o.grown = 60; o.stasisT = 999
  o.trail = Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? -60 : 30 + 6 * (i >> 1)))
  o.x = -60; o.y = 30; o.angle = o.target = -Math.PI / 2
  const p = player(w2)!
  p.trail = Array.from({ length: 80 }, (_, i) => (i % 2 === 0 ? -6 * (i >> 1) : 0))
  let fell = false
  for (let k = 0; k < 90 && !fell; k++) { o.target = o.angle; p.target = 0; tick(w2, DT); fell = !o.alive }
  const spill = w2.food.filter((f) => f.fallen)
  ok('a fallen rival spills bubbles marked fallen (one per grown point)', fell && spill.length >= 40 && spill.every((f) => f.kind === 'dross'))
}

// ---- perk water (wide mouth): eat radius +10% a level ----
{
  const p0 = player(dive('water'))!
  const r0 = bodyRadius(p0.grown) + 9
  const at = r0 * 1.05 // past a plain mouth, inside a wide one
  const lay = (w: World) => { const p = player(w)!; w.food.push({ x: p.x, y: p.y + at, kind: 'dross' }); return tick(w, DT).ate }
  ok('wide mouth L1: eats a dross at 1.05 x the plain reach', lay(dive('water', { [perkIn('water', 'water-mana')]: 1 })) === 1)
  ok('no perk: that dross is out of reach', lay(dive('water')) === 0)
}

// ---- perk mana (mote pull): magnet reach +15% a level, the player only ----
{
  const w = dive('mana', { [perkIn('mana', 'mana-storm')]: 2 })
  const p = player(w)!
  const rival = w.wyrms.find((x) => !x.isPlayer)!
  ok('mote pull L2: magnet reach 260 x 1.3', near(magnetReach(w, p), MAGNET_R * 1.3))
  ok('rivals keep the plain reach', magnetReach(w, rival) === MAGNET_R)
  const pull = (w: World) => { const p = player(w)!; p.magnetT = 10; w.food.push({ x: p.x, y: p.y + MAGNET_R * 1.2, kind: 'dross' }); const y0 = w.food[0].y; tick(w, DT); return y0 - w.food[0].y }
  ok('mote pull: a dross at 1.2 x reach is drawn in', pull(dive('mana', { [perkIn('mana', 'mana-storm')]: 2 })) > 1)
  ok('no perk: it stays put', pull(dive('mana')) === 0)
}

// ---- rivals have no wheel: the player's nodes never feed them ----
{
  const w = dive('mana', { [feedIn('mana', 'mana-storm')]: 2, [perkIn('mana', 'mana-storm')]: 2, [W.forageId('perk', 'inner', 'earth', 'earth-water')]: 2 })
  const o = w.wyrms.find((x) => !x.isPlayer)!
  o.stasisT = 999
  const m0 = o.mass
  w.food.push({ x: o.x + 2, y: o.y, kind: 'seed', element: 'mana' }, { x: o.x - 2, y: o.y, kind: 'dross' })
  tick(w, DT)
  ok('a rival eating a mana seed + a dross gains 4, not the player\'s 5.3', near(o.mass - m0, SEED_MASS + DROSS_MASS, 0.05))
}

// ---- the run's gross intake (what the pips count) takes the bonus ----
{
  const life = lifeOf('mana', { [feedIn('mana', 'mana-storm')]: 2 })
  const w = makeWorld(11, 0, R.diveOf(life)); w.food = []
  const p = player(w)!
  let run = R.newRun(0, 0, p.mass)
  for (let i = 0; i < 10; i++) { w.food.push({ x: p.x + 3, y: p.y, kind: 'seed', element: 'mana' }); run = R.feed(run, tick(w, DT), p.mass) }
  ok('ten mana seeds bank 39 intake, not 30', near(run.intake, 10 * SEED_MASS * 1.3, 1e-6))
}

// ---- the arcade has no wheel ----
{
  const w = makeWorld(11, 0); w.food = []
  ok('arcade: no forage, a seed gives 3', w.forage === undefined && near(gainOf(w, { kind: 'seed', element: 'mana' }), SEED_MASS))
}

// ---- M559 s2 (Alex, Magii e6f7125): past radiant a junction is NOT a shed: the dive it feeds is no bigger ----
{
  let wh: W.WheelState = { ...W.newWheel('water'), points: 999 }
  for (let t = 1; t <= 5; t++) for (let k = 0; k < 3; k++) { const b = W.buy(wh, W.shedId('water', t)); if (b.ok) wh = b.w }
  wh = { ...wh, ateSeeds: { ...wh.ateSeeds, mana: 999 } }
  for (const id of [W.forageId('feed', 'inner', 'water', 'water-mana'), W.forageId('perk', 'inner', 'water', 'water-mana')]) { const b = W.buy(wh, id); if (b.ok) wh = b.w }
  const life0: Life = { name: 'T', hatched: 0, wheel: wh, peak: 0, timeAlive: 0, runs: 0 }
  const jb = W.buy(wh, W.junctionId('inner', 'water-mana'))
  ok('radiant serpent buys its junction', jb.ok)
  if (jb.ok) {
    const d0 = R.diveOf(life0), d1 = R.diveOf({ ...life0, wheel: jb.w })
    ok('no shed: the buy returns shed=false (no shed fx / toast)', jb.shed === false)
    ok('no shed: sheds stay 5 / 5', W.shedsOf(jb.w) === 5)
    ok('no size growth: the dive\'s start mass + cap are unchanged', d1.startMass === d0.startMass && d1.cap === d0.cap)
    ok('the colour shows at once (shown pair water-mana)', jb.w.shownJunction[W.junctionId('inner', 'water-mana')] === 1)
  }
}

console.log(`forage.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
