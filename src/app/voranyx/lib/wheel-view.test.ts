// M544 s4: the wheel floor-cut layout + node states, pure. Run: npx tsx src/app/voranyx/lib/wheel-view.test.ts
import * as W from './wheel'
import * as V from './wheel-view'
import { ELEMENTS, type Element } from './voranyx'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }
const rich = (niche: Element, pts = 999, legacy = 0) => ({ ...W.newWheel(niche, legacy), points: pts })
const buyAll = (w: W.WheelState, ids: string[]) => {
  for (const id of ids) { const r = W.buy(w, id); if (!r.ok) throw new Error(`buy ${id}: ${r.why}`); w = r.w }
  return w
}

// ---- layout ----
for (const niche of ELEMENTS) {
  const L = V.layout(niche)
  ok(`${niche}: every wheel node placed`, L.size === W.NODES.size && [...W.NODES.keys()].every((id) => L.has(id)))
  const own = L.get(W.shedId(niche, 5))!
  ok(`${niche}: own spoke points up`, Math.abs(own.x) < 1e-6 && own.y < -300)
  ok(`${niche}: own niche straight above the hub`, Math.abs(L.get(W.nicheId(niche))!.x) < 1e-6 && L.get(W.nicheId(niche))!.y < 0)
  // no two hollows touch (2 x NODE_R + a 4 px lip)
  const pts = [...L.entries()]
  let minD = Infinity, pair = ''
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const d = Math.hypot(pts[i][1].x - pts[j][1].x, pts[i][1].y - pts[j][1].y)
    if (d < minD) { minD = d; pair = `${pts[i][0]}~${pts[j][0]}` }
  }
  ok(`${niche}: no hollows overlap (min ${minD.toFixed(1)} ${pair})`, minD >= 2 * V.NODE_R + 4)
  ok(`${niche}: everything inside the rim`, pts.every(([, p]) => Math.hypot(p.x, p.y) < V.R_RIM))
}
{
  const L = V.layout('mana')
  // the clockwise neighbour (storm) sits to the right, water to the left
  ok('storm spoke to the right of a mana serpent', L.get(W.shedId('storm', 3))!.x > 200)
  ok('water spoke to the left of a mana serpent', L.get(W.shedId('water', 3))!.x < -200)
  ok('mana-storm junction between them (upper right)', (() => { const p = L.get(W.junctionId('inner', 'mana-storm'))!; return p.x > 0 && p.y < 0 })())
}

// ---- states ----
{
  let w = rich('mana', 0)
  ok('fresh: own niche', V.nodeState(w, W.nicheId('mana')) === 'niche')
  ok('fresh: foreign niche locked', V.nodeState(w, W.nicheId('storm')) === 'locked')
  ok('fresh: foreign shed locked', V.nodeState(w, W.shedId('earth', 1)) === 'locked')
  ok('fresh, 0 pts: shed 1 short', V.nodeState(w, W.shedId('mana', 1)) === 'short')
  ok('fresh: shed 2 far', V.nodeState(w, W.shedId('mana', 2)) === 'far')
  ok('fresh: a far pair junction locked', V.nodeState(w, W.junctionId('inner', 'storm-earth')) === 'locked')
  w = { ...w, points: 5 }
  ok('5 pts: shed 1 open', V.nodeState(w, W.shedId('mana', 1)) === 'open')
  w = buyAll(w, [W.shedId('mana', 1)])
  ok('after a buy: owned', V.nodeState(w, W.shedId('mana', 1)) === 'owned')
  w = buyAll(w, [W.shedId('mana', 1), W.shedId('mana', 1)])
  ok('L3: max', V.nodeState(w, W.shedId('mana', 1)) === 'max')
  ok('next cost of a maxed node is null', V.nextCost(w, W.node(W.shedId('mana', 1))) === null)
}
{
  // shed order gate: M2 at L2 without the M1 shed reads gated
  let w = rich('water')
  w = buyAll(w, [W.shedId('water', 1), W.shedId('water', 2), W.shedId('water', 2)])
  ok('M2 L2 with M1 at L1: owned (a rule holds the L3)', V.nodeState(w, W.shedId('water', 2)) === 'owned')
  const fresh = rich('water')
  const j = W.junctionId('inner', 'water-mana')
  const w2 = buyAll(fresh, [W.shedId('water', 1), W.shedId('water', 2), W.forageId('feed', 'inner', 'water', 'water-mana'), W.forageId('perk', 'inner', 'water', 'water-mana')])
  ok('junction without the seeds: gated', V.nodeState(w2, j) === 'gated')
  const w3 = buyAll({ ...w2, ateSeeds: { ...w2.ateSeeds, mana: 150 } }, [j])
  ok('junction bought: owned', V.nodeState(w3, j) === 'owned')
  ok('the other pair locks once one is bought', V.nodeState(w3, W.junctionId('inner', 'earth-water')) === 'locked')
}
{
  // legacy can't buy a shed
  const w = W.newWheel('earth', 6)
  const q = W.quote(w, W.shedId('earth', 1))
  ok('legacy only: shed refused', !q.ok && q.why === 'points')
  ok('legacy only: refusal reads as legacy', V.legacyRefused(w, W.node(W.shedId('earth', 1)), q.why))
  ok('legacy only: shed reads short', V.nodeState(w, W.shedId('earth', 1)) === 'short')
  const broke = W.newWheel('earth', 0)
  ok('no legacy: not a legacy refusal', !V.legacyRefused(broke, W.node(W.shedId('earth', 1)), 'points'))
}

{
  // s4b: every state reads by shape/fill, distinct from every other
  const keys = Object.keys(V.FACE) as (keyof typeof V.FACE)[]
  const sig = keys.map((k) => V.faceKey(V.FACE[k]))
  ok('s4b: all 7 faces distinct', new Set(sig).size === keys.length)
  const F = V.FACE
  ok('s4b: owned is filled, short/gated/far are not', F.owned.fill === 'element' && F.short.fill !== 'element' && F.gated.fill !== 'element' && F.far.fill !== 'element')
  ok('s4b: only open pulses', keys.filter((k) => F[k].pulse).join() === 'open')
  ok('s4b: open ring is the boldest', keys.every((k) => k === 'open' || F[k].width < F.open.width))
  ok('s4b: gated dashed, short solid', !!F.gated.dash && !F.short.dash)
  ok('s4b: far hollow (no fill)', F.far.fill === 'none')
  ok('s4b: locked small + cut', F.locked.cut && F.locked.r < F.short.r)
  ok('s4b: short, gated, locked differ in more than color', [F.short, F.gated, F.locked].map((f) => [f.r, f.fill, f.dash, f.cut].join()).length === new Set([F.short, F.gated, F.locked].map((f) => [f.r, f.fill, f.dash, f.cut].join())).size)
  ok('s4b: short shows its cost dimmer than open', F.short.costTone === 'dim' && F.open.costTone === 'bright')
}
{
  // s4b: refusal priority: points short is never hidden
  const w = { ...W.newWheel('earth', 6), points: 0 }
  ok('s4b: legacy-only shed: points first, then legacy', V.refusalCodes(w, W.node(W.shedId('earth', 1))).join() === 'points,legacy')
  const broke = W.newWheel('earth', 0)
  ok('s4b: no legacy: points only', V.refusalCodes(broke, W.node(W.shedId('earth', 1))).join() === 'points')
  // a rule refusal while points are short: both, rule first
  let m = rich('water', 999)
  m = buyAll(m, [W.shedId('water', 1), W.shedId('water', 2), W.shedId('water', 2)])
  const m0 = { ...m, points: 0 }
  ok('s4b: shed-order + short: both', V.refusalCodes(m0, W.node(W.shedId('water', 2))).join() === 'shed-order,points')
  ok('s4b: shed-order with points: rule only', V.refusalCodes(m, W.node(W.shedId('water', 2))).join() === 'shed-order')
  ok('s4b: buyable: no refusal', V.refusalCodes(rich('water'), W.node(W.shedId('water', 1))).length === 0)
}

console.log(`\nVORANYX wheel view: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
