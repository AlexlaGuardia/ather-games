// M544 s4: the wheel floor-cut layout + node states, pure. Run: npx tsx src/app/voranyx/lib/wheel-view.test.ts
import * as W from './wheel'
import * as V from './wheel-view'
import { ELEMENTS, type Element } from './voranyx'
import { readFileSync } from 'node:fs'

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

{
  // s4d: 'can buy' = affordable NOW. 0 points + 0 legacy -> no open node anywhere; 0 points + legacy -> every open node is
  // legacy-paid (marked) and costs <= the legacy
  for (const niche of ELEMENTS) {
    let w = rich(niche, 999)
    w = buyAll(w, [W.shedId(niche, 1), W.shedId(niche, 1), W.shedId(niche, 1), W.shedId(niche, 2)])
    const broke = { ...w, points: 0, legacy: 0 }
    const openB = [...W.NODES.keys()].filter((id) => V.nodeState(broke, id) === 'open')
    ok(`s4d ${niche}: 0 points 0 legacy: no open node (${openB.join(',')})`, openB.length === 0)
    ok(`s4d ${niche}: 0 points 0 legacy: payWith null everywhere`, [...W.NODES.keys()].every((id) => V.payWith(broke, id) === null))
    const leg = { ...w, points: 0, legacy: 3 }
    const openL = [...W.NODES.keys()].filter((id) => V.nodeState(leg, id) === 'open')
    ok(`s4d ${niche}: 0 points 3 legacy: some open (forage)`, openL.length > 0)
    ok(`s4d ${niche}: 0 points 3 legacy: every open node legacy-paid + affordable`, openL.every((id) => V.payWith(leg, id) === 'legacy' && (V.nextCost(leg, W.node(id)) ?? 99) <= 3))
    ok(`s4d ${niche}: 0 points 3 legacy: no shed open`, openL.every((id) => W.node(id).kind !== 'shed'))
    ok(`s4d ${niche}: points pay -> 'points'`, V.payWith(rich(niche, 5), W.shedId(niche, 1)) === 'points')
  }
  // level text + wedge
  ok('s4f: levelText partial = signed 12-11h `level 1 of 3`', V.levelText(1, 3) === 'level 1 of 3')
  ok('s4f: levelText full `level 3 of 3`, no arrow', V.levelText(3, 3) === 'level 3 of 3' && !V.levelText(1, 3).includes('→'))
  ok('s4d: unbought wedge', V.unboughtFrac(1, 3) > 0.66 && V.unboughtFrac(1, 3) < 0.67 && V.unboughtFrac(3, 3) === 0 && V.unboughtFrac(0, 2) === 1)
  // hit discs never overlap (min hollow gap is 2*NODE_R+4, asserted above)
  ok('s4d: hit discs fit the closest hollows', 2 * V.HIT_R <= 2 * V.NODE_R + 4)
  // s7b (MOVED from s4d's phone auto-zoom, which cut the root off at 390x700): the wheel opens whole; a tap that misses
  // every hit disc picks the nearest node within TAP_REACH_PX on screen
  ok('s7b: tap reach = half a 24 px target', V.TAP_REACH_PX * 2 === V.MIN_TAP_PX)
  for (const niche of ELEMENTS) {
    const L = V.layout(niche)
    const k = 0.44 // the 390x700 phone cut (~333 px) at zoom 1
    const reach = V.TAP_REACH_PX / k
    // every node, tapped dead centre, is itself; tapped 11 px off on the side away from its nearest neighbour, still itself
    // when that neighbour is >= 2 * 11 px away (its share of the floor reaches that far)
    let allSelf = true, offSelf = true, n = 0
    for (const [id, p] of L) {
      if (V.nearestNode(L, p.x, p.y, reach) !== id) allSelf = false
      let nb: { x: number; y: number } | null = null, nd = Infinity
      for (const [j, q] of L) if (j !== id) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < nd) { nd = d; nb = q } }
      if (!nb || nd * k < 22) continue
      const ux = (p.x - nb.x) / nd, uy = (p.y - nb.y) / nd, off = 11 / k
      n++
      if (V.nearestNode(L, p.x + ux * off, p.y + uy * off, reach) !== id) offSelf = false
    }
    ok(`s7b ${niche}: a dead-centre tap picks every node`, allSelf)
    ok(`s7b ${niche}: an 11 px miss away from the neighbours still picks the node (${n} nodes)`, n > 10 && offSelf)
    // a tap on empty floor past the reach picks nothing (deselect stays possible)
    ok(`s7b ${niche}: a tap past the reach picks nothing`, V.nearestNode(L, 0, V.R_RIM + 40, reach) === null)
  }
  // labels: four own nodes, real wheel nodes, named with signed words (feed / coil / deep coil / spare skin: M557 s2)
  for (const niche of ELEMENTS) {
    const ids = V.labelIds(niche)
    ok(`s4d ${niche}: 4 label nodes on the own wheel`, ids.length === 4 && ids.every((id) => W.NODES.has(id) && W.node(id).el === niche))
    ok(`s4d ${niche}: kinds feed, coil, coil, skin`, ids.map((id) => W.node(id).kind).join() === 'feed,coil,coil,skin')
  }
}
{
  // s4f: the on-wheel names sit off every cup, pip row and price, never on each other, inside the rim, close to their node
  const NAMES: Record<string, string> = { feed: 'storm feed', coil: 'coil', coil2: 'deep coil', skin: 'spare skin' }
  const nm = (id: string) => (W.node(id).kind === 'feed' ? NAMES.feed : W.node(id).kind === 'skin' ? NAMES.skin : W.node(id).tier === 1 ? NAMES.coil : NAMES.coil2)
  const hit = (a: V.Box, b: V.Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
  for (const niche of ELEMENTS) for (const fs of [15, 16, 20, 28]) {
    const spots = V.labelSpots(niche, fs, nm), obs = V.obstacles(niche, fs), L = V.layout(niche)
    // desktop fs is ~15-16 (zoom 1); a zoomed-out phone cut (fs 28) may drop a name that has no clear floor (it stays in the tooltip + panel)
    ok(`s4f ${niche} fs${fs}: all 4 names placed`, fs > 20 || spots.length === 4)
    ok(`s4f ${niche} fs${fs}: no name on a cup, pip row or price`, spots.every((s) => !obs.some((o) => hit(s.box, o))))
    ok(`s4f ${niche} fs${fs}: names never on each other`, spots.every((a, i) => spots.every((b, j) => i === j || !hit(a.box, b.box))))
    ok(`s4f ${niche} fs${fs}: inside the rim`, spots.every((s) => Math.hypot(s.box.x1, s.box.y0) < V.R_RIM && Math.hypot(s.box.x0, s.box.y1) < V.R_RIM))
    ok(`s4f ${niche} fs${fs}: within ${(fs * 6).toFixed(0)} of its node (${spots.map((s) => Math.hypot(s.x - L.get(s.id)!.x, s.y - L.get(s.id)!.y).toFixed(0)).join(',')})`,
      spots.every((s) => Math.hypot(s.x - L.get(s.id)!.x, s.y - L.get(s.id)!.y) <= fs * 6))
    ok(`s4f ${niche} fs${fs}: the leader starts at its own cup's edge`, spots.every((s) => Math.abs(Math.hypot(s.lead[0] - L.get(s.id)!.x, s.lead[1] - L.get(s.id)!.y) - (V.NODE_R + 3)) < 1e-6))
  }
}
{
  // s4d: the legend chips = lark 12-11g SIGNED MAIN, verbatim
  const md = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-11g.md', 'utf8')
  ok('12-11g SIGNED ALL MAIN', /^\*\*SIGNED by Alex 2026-12-11[^\n]*ALL MAIN/.test(md))
  const main = new Map<string, string>()
  for (const r of md.split('\n')) {
    const c = r.split('|').map((x) => x.trim())
    const k = /^`voranyx\.legend\.([a-z]+)`$/.exec(c[1] ?? '')?.[1]
    const m = /^`([^`]+)`/.exec(c[4] ?? '')?.[1]
    if (k && m) main.set(k, m)
  }
  ok(`12-11g: 5 legend rows (${main.size})`, main.size === 5)
  for (const [k, v] of Object.entries(V.LEGEND_WORDS)) ok(`legend.${k} = signed "${main.get(k)}"`, main.get(k) === v)
}

// ---- M544 smalls: the picked node's price clears its brackets (every non-niche node, every niche, pips or not) ----
{
  const fs = 12, g = V.SEL_STROKE
  let bad: string[] = [], moved = 0, n = 0
  for (const niche of ELEMENTS) {
    const L = V.layout(niche)
    for (const node of W.NODES.values()) {
      if (node.kind === 'niche') continue
      const p = L.get(node.id)!
      for (const pips of [true, false]) {
        n++
        const d = V.selCostDist(p, fs, pips), Lr = Math.max(1, p.r), cx = (p.x / Lr) * d, cy = (p.y / Lr) * d
        const box = { x0: cx - 1.6 * fs, x1: cx + 0.7 * fs, y0: cy - 0.55 * fs, y1: cy + 0.5 * fs }
        const br = { x0: -V.SEL_HALF - g, x1: V.SEL_HALF + g, y0: -V.SEL_HALF - g, y1: (pips ? V.SEL_PIP_Y : V.SEL_HALF) + g }
        if (box.x0 < br.x1 && br.x0 < box.x1 && box.y0 < br.y1 && br.y0 < box.y1) bad.push(`${niche}/${node.id}/${pips}`)
        if (d > V.NODE_R + 9 + fs * 0.55 + 1e-9) moved++
        if (d < V.NODE_R + 9 + fs * 0.55 - 1e-9 || d > 90) bad.push(`${node.id} d=${d.toFixed(1)}`)
      }
    }
  }
  ok(`smalls: a picked node's price box clears its bracket frame (${n} cases; ${bad.slice(0, 3).join(' ') || 'clear'})`, bad.length === 0)
  ok(`smalls: the price only moves out where it had to (${moved} of ${n} moved)`, moved > 0)
}

console.log(`\nVORANYX wheel view: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
