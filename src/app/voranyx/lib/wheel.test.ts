// M544 s2: the shared wheel + lives, pure. Run: npx tsx src/app/voranyx/lib/wheel.test.ts
import * as W from './wheel'
import * as L from './lives'
import { ELEMENTS, START_MASS, type Element } from './voranyx'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }
const near = (a: number, b: number, e = 0.006) => Math.abs(a - b) <= e

// a wheel with points to spend
const rich = (niche: Element, pts = 999, legacy = 0) => ({ ...W.newWheel(niche, legacy), points: pts })
const buyAll = (w: W.WheelState, ids: string[]) => {
  for (const id of ids) {
    const r = W.buy(w, id)
    if (!r.ok) throw new Error(`buy ${id}: ${r.why}`)
    w = r.w
  }
  return w
}
const shedUpTo = (w: W.WheelState, n: number) => {
  for (let t = 1; t <= n; t++) w = buyAll(w, [W.shedId(w.niche, t), W.shedId(w.niche, t), W.shedId(w.niche, t)])
  return w
}

// ---- the table (§2a-2e) ----
{
  const counts: Record<string, number> = {}
  for (const n of W.NODES.values()) counts[n.kind] = (counts[n.kind] ?? 0) + 1
  ok('4 niches, 20 sheds, 8 coils', counts.niche === 4 && counts.shed === 20 && counts.coil === 8)
  ok('16 inner + 16 outer forage, 8 junctions', counts.feed + counts.perk === 32 && counts.junction === 8)
  ok('one serpent wheel = 289 + the M557 spare skin 12 = 301 points (§2e)', W.serpentWheelTotal() === 301)
  ok('LEGACY_CAP = floor(20% of 301) = 60, derived from the table (M557 skin moved it from 57)', W.LEGACY_CAP === 60)
  ok('pairs in clockwise order, water-mana never mana-water', W.PAIRS.join() === 'mana-storm,storm-earth,earth-water,water-mana')
  ok('pairOf is order-free', W.pairOf('mana', 'water') === 'water-mana' && W.pairOf('mana', 'earth') === null)
  ok('shed costs sum to 50', W.SHED_COST.flat().reduce((a, b) => a + b, 0) === 50)
  ok('size cap ladder ends at MAX_CAP 5000 (M556 s2)', W.MAX_CAP === 5000 && W.SHED_CAPS[4][2] === W.MAX_CAP && W.BASE_CAP === 300)
  ok('3k+ only from shed 5 L2 (rare): every cap below it is under 3000', W.SHED_CAPS.flat().filter((c) => c >= 3000).join() === '3600,5000')
  ok('cap ladder strictly rises', W.SHED_CAPS.flat().every((c, i, a) => i === 0 ? c > W.BASE_CAP : c > a[i - 1]))
}

// ---- size, sheds, start mass ----
{
  let w = rich('storm')
  ok('fresh: cap 300, start 16, no stage chip', W.sizeCap(w) === 300 && W.startMass(w) === START_MASS && W.stageKey(w) === null)
  w = buyAll(w, [W.shedId('storm', 1)])
  ok('shed 1 L1: cap 380, not a shed yet', W.sizeCap(w) === 380 && W.shedsOf(w) === 0)
  ok('shed 2 L1 opens by adjacency (plan 3b: M1 L1, M2 L1)', W.quote(w, W.shedId('storm', 2)).ok)
  const early = buyAll(w, [W.shedId('storm', 2), W.shedId('storm', 2)])
  ok('cap follows the highest shed level bought', W.sizeCap(early) === 760)
  ok('but shed 2 L3 (the shed) refused before shed 1 is a full shed', W.quote(early, W.shedId('storm', 2)).why === 'shed-order')
  w = buyAll(w, [W.shedId('storm', 1), W.shedId('storm', 1)])
  ok('shed 1 L3: hatchling, start 24, cap 550', W.shedsOf(w) === 1 && W.stageKey(w) === 'voranyx.shed.1' && W.startMass(w) === 24 && W.sizeCap(w) === 550)
  ok('a full shed line cost exactly 4 to here', w.points === 999 - 4)
  w = shedUpTo(rich('storm'), 5)
  ok('shed 5: radiant, start 120, cap 5000, spent 50', W.stageKey(w) === 'voranyx.shed.5' && W.startMass(w) === 120 && W.sizeCap(w) === 5000 && w.points === 999 - 50)
  ok('shed 5 L4 refused (max)', W.quote(w, W.shedId('storm', 5)).why === 'max')
  ok('SHED_START by sheds', W.SHED_START.join() === '16,24,36,54,80,120')
}

// ---- own spoke only, bridges, reachability ----
{
  const w = rich('mana')
  ok('a foreign shed is locked', W.quote(w, W.shedId('storm', 1)).why === 'locked')
  ok('a foreign coil is locked', W.quote(w, W.coilId('earth', 1)).why === 'locked')
  ok('inner forage unreachable before shed 2 L1', W.quote(w, W.forageId('feed', 'inner', 'mana', 'mana-storm')).why === 'unreachable')
  ok('coil unreachable before shed 2 L1', W.quote(w, W.coilId('mana', 1)).why === 'unreachable')
  let v = shedUpTo(w, 1)
  v = buyAll(v, [W.shedId('mana', 2)])
  ok('shed 2 L1 opens coil + both inner arcs', W.quote(v, W.coilId('mana', 1)).ok &&
    W.quote(v, W.forageId('feed', 'inner', 'mana', 'mana-storm')).ok && W.quote(v, W.forageId('feed', 'inner', 'mana', 'water-mana')).ok)
  ok('outer ring still unreachable', W.quote(v, W.forageId('feed', 'outer', 'mana', 'mana-storm')).why === 'unreachable')
  ok('deep coil unreachable before shed 4', W.quote(v, W.coilId('mana', 2)).why === 'unreachable')
  // walk the ring: the junction (looks only) bridges, so the storm side of the arc opens after the mana perk
  ok('storm perk not yet reachable', W.quote(v, W.forageId('perk', 'inner', 'storm', 'mana-storm')).why === 'unreachable')
  v = buyAll(v, [W.forageId('feed', 'inner', 'mana', 'mana-storm'), W.forageId('perk', 'inner', 'mana', 'mana-storm')])
  ok('the unbought junction bridges to the storm perk', W.quote(v, W.forageId('perk', 'inner', 'storm', 'mana-storm')).ok)
  v = buyAll(v, [W.forageId('perk', 'inner', 'storm', 'mana-storm'), W.forageId('feed', 'inner', 'storm', 'mana-storm')])
  ok('the foreign storm shed 2 bridges to the next arc', W.quote(v, W.forageId('feed', 'inner', 'storm', 'storm-earth')).ok)
  ok('forage effects stack', near(W.feedBonus(v, 'storm'), 1.15) && near(W.perkBonus(v, 'mana'), 1.15) && W.feedBonus(v, 'earth') === 1)
  ok('inner forage L1 costs 2, L2 3', W.quote(v, W.forageId('feed', 'inner', 'storm', 'storm-earth')).cost === 2 &&
    W.quote(buyAll(v, [W.forageId('feed', 'inner', 'storm', 'storm-earth')]), W.forageId('feed', 'inner', 'storm', 'storm-earth')).cost === 3)
}

// ---- junctions: niche pairs, 150 seeds, one pair per life, through sheds ----
{
  let w = buyAll(shedUpTo(rich('mana'), 1), [W.shedId('mana', 2)])
  const J = W.junctionId('inner', 'mana-storm'), Jw = W.junctionId('inner', 'water-mana'), Jx = W.junctionId('inner', 'storm-earth')
  ok('a pair not touching your niche is locked', W.quote(w, Jx).why === 'locked')
  w = buyAll(w, [W.forageId('feed', 'inner', 'mana', 'mana-storm'), W.forageId('perk', 'inner', 'mana', 'mana-storm'),
    W.forageId('feed', 'inner', 'mana', 'water-mana'), W.forageId('perk', 'inner', 'mana', 'water-mana')])
  ok('junction refused under 150 storm seeds', W.quote(w, J).why === 'seeds')
  w = { ...w, ateSeeds: { ...w.ateSeeds, storm: 149, water: 150 } }
  ok('149 is not enough', W.quote(w, J).why === 'seeds')
  ok('the gate counts the OTHER element (water 150 opens water-mana)', W.quote(w, Jw).ok)
  w = { ...w, ateSeeds: { ...w.ateSeeds, storm: 150 } }
  ok('150 storm seeds open mana-storm', W.quote(w, J).ok && W.quote(w, J).cost === 5)
  w = buyAll(w, [J])
  ok('first junction fixes the pair', W.fixedPair(w) === 'mana-storm')
  ok('the other pair locks for this life', W.quote(w, Jw).why === 'locked')
  ok('bought junction does not show before a shed', Object.keys(w.shownJunction).length === 0 && L.shownPair(w) === null)
  ok('outer J refused before inner J L2', W.quote(w, W.junctionId('outer', 'mana-storm')).why !== undefined && !W.quote(w, W.junctionId('outer', 'mana-storm')).ok)
  // shed 2 shows it
  w = buyAll(w, [W.shedId('mana', 2), W.shedId('mana', 2)])
  ok('the next shed shows it', w.shownJunction[J] === 1 && L.shownPair(w) === 'mana-storm')
  w = buyAll(w, [J])
  ok('a level bought after shows only at the following shed', w.shownJunction[J] === 1)
  w = buyAll(w, [W.shedId('mana', 3), W.shedId('mana', 3), W.shedId('mana', 3)])
  ok('shed 3 shows L2', w.shownJunction[J] === 2)
  w = buyAll(w, [W.shedId('mana', 4)])
  ok('outer J needs the outer ring walked to it first', W.quote(w, W.junctionId('outer', 'mana-storm')).why === 'unreachable')
  w = buyAll(w, [W.forageId('feed', 'outer', 'mana', 'mana-storm'), W.forageId('perk', 'outer', 'mana', 'mana-storm')])
  ok('outer J buyable, cost 7', W.quote(w, W.junctionId('outer', 'mana-storm')).ok && W.quote(w, W.junctionId('outer', 'mana-storm')).cost === 7)
  ok('outer junction of the other pair stays locked', W.quote(w, W.junctionId('outer', 'water-mana')).why === 'locked')
  const done = shedUpTo(rich('earth'), 5)
  const d2 = { ...done, ateSeeds: { ...done.ateSeeds, storm: 999 } }
  // M559 (M555 finding): this was 'no junction after radiant' (sheds-done), which locked a serpent that shed first out of its
  // second colour for good. Past radiant it stays buyable and shows at once. s2 (Alex, Magii e6f7125): it is NOT a shed.
  const jr = W.junctionId('inner', 'storm-earth')
  const d3 = buyAll(d2, [W.forageId('feed', 'inner', 'earth', 'storm-earth'), W.forageId('perk', 'inner', 'earth', 'storm-earth')])
  ok('a junction after radiant is buyable (no lockout)', W.quote(d3, jr).ok)
  const jb = W.buy(d3, jr)
  ok('past radiant the junction colour shows at once', jb.ok && jb.w.shownJunction[jr] === 1 && L.shownPair(jb.w) === 'storm-earth')
  ok('past radiant a junction is NOT a shed (no shed flag: no shed fx / toast)', jb.ok && jb.shed === false)
  ok('past radiant a junction keeps sheds 5/5, stage radiant, no size growth', jb.ok && W.shedsOf(jb.w) === 5 && W.stageKey(jb.w) === 'voranyx.shed.5'
    && W.sizeCap(jb.w) === W.sizeCap(d3) && W.startMass(jb.w) === W.startMass(d3))
  const jb2 = jb.ok ? W.buy(jb.w, jr) : jb
  ok('its second level past radiant: shows at once, still no shed', jb2.ok && !jb2.shed && jb2.w.shownJunction[jr] === 2 && W.shedsOf(jb2.w) === 5)
  ok('before radiant a junction level still waits for the next shed', (() => {
    const w4 = buyAll({ ...shedUpTo(rich('earth'), 2), ateSeeds: { ...rich('earth').ateSeeds, storm: 999 } }, [W.forageId('feed', 'inner', 'earth', 'storm-earth'), W.forageId('perk', 'inner', 'earth', 'storm-earth')])
    const b = W.buy(w4, jr); return b.ok && !b.shed && !b.w.shownJunction[jr]
  })())
  ok('a shed node bought before radiant is still a plain shed', (() => { const b = W.buy(rich('earth'), W.shedId('earth', 1)); return b.ok && !b.shed })())
}

// ---- M559 junction lockout: sheds-first still reaches the whole wheel ----
{
  const spentOf = (w: W.WheelState) => Object.entries(w.levels).reduce((t, [id, l]) => t + W.node(id).cost.slice(0, l).reduce((a, b) => a + b, 0), 0)
  const greedy = (w: W.WheelState) => { for (let g = 0; g < 400; g++) { const id = [...W.NODES.keys()].find((k) => W.quote(w, k).ok); if (!id) break; const b = W.buy(w, id); if (b.ok) w = b.w } return w }
  for (const el of ELEMENTS) {
    // all five sheds first, THEN the seeds of a second colour arrive (the M555 sheds-first buyer): the wheel still fills
    let w = shedUpTo(rich(el), 5)
    w = greedy(w)
    w = greedy({ ...w, ateSeeds: { mana: 999, storm: 999, earth: 999, water: 999 } })
    ok(`${el}: sheds first, then seeds: the full wheel ${W.serpentWheelTotal()} is bought (was 263 + skin)`, spentOf(w) === W.serpentWheelTotal())
    ok(`${el}: both junctions of one pair at L2, shown`, Object.values(w.shownJunction).filter((l) => l === 2).length === 2)
  }
}

// ---- legacy: buys anything but a shed ----
{
  let w = rich('water', 0, 10)
  ok('legacy cannot buy a shed', W.quote(w, W.shedId('water', 1)).why === 'points')
  w = { ...w, points: 4 }
  w = shedUpTo(w, 1)
  ok('a shed is paid from earned points only', w.points === 0 && w.legacy === 10)
  w = buyAll({ ...w, points: 3 }, [W.shedId('water', 2)])
  const f = W.forageId('feed', 'inner', 'water', 'water-mana')
  const q = W.quote(w, f)
  ok('legacy spent first elsewhere', q.ok && q.fromLegacy === 2 && q.fromPoints === 0)
  w = buyAll(w, [f, W.coilId('water', 1), W.coilId('water', 1)])
  ok('coil from legacy (2+2+3=7 legacy)', w.legacy === 3 && w.points === 1)
  const q2 = W.quote(w, W.coilId('water', 1))
  ok('legacy + points split (L3 coil = 4: 3 legacy + 1 point)', q2.ok && q2.fromLegacy === 3 && q2.fromPoints === 1)
}

// ---- turn by size + coil (§2d) ----
{
  ok('hatchling turns 3.40', near(W.turnRate(16), 3.4))
  ok('mass 36: 2.95', near(W.turnRate(36), 2.95))
  ok('mass 80: 2.51 / coil3 3.11', near(W.turnRate(80), 2.51) && near(W.turnRate(80, 3), 3.11))
  ok('mass 120: 2.29 / coil6 3.39', near(W.turnRate(120), 2.29) && near(W.turnRate(120, 6), 3.39))
  ok('mass 300: 1.84 / coil6 2.72', near(W.turnRate(300), 1.84) && near(W.turnRate(300, 6), 2.72))
  ok('floor 1.60 at 550+', near(W.turnRate(550), 1.6) && near(W.turnRate(3000), 1.6))
  let max = 0
  for (let m = 8; m <= 3000; m += 7) for (let c = 0; c <= 6; c++) max = Math.max(max, W.turnRate(m, c))
  ok('turn NEVER > 3.4 (any mass, any coil)', max <= 3.4 + 1e-9)
  ok('circle = 96 / turn', near(W.turnCircle(16), 96 / 3.4) && Math.round(W.turnCircle(550)) === 60)
  ok('coil levels read from the wheel', W.coilLevels(rich('mana')) === 0)
}

// ---- lives ----
{
  let a = L.newAccount()
  ok('3 slots', a.slots.length === 3)
  ok('name rules', L.validName('Ossel') && L.validName("Ka'ri-Ve") && !L.validName('') && !L.validName('x'.repeat(15)) && !L.validName('A1') && !L.validName('   '))
  const h = L.hatch(a, 0, 'Ossel', 'water', 1000)
  ok('hatch', h.ok)
  a = (h as { a: L.Account }).a
  ok('slot taken', !L.hatch(a, 0, 'Two', 'mana', 0).ok && !L.hatch(a, 3, 'Two', 'mana', 0).ok)
  const life = a.slots[0]!
  ok('pip = 20% of cap (60 at cap 300)', L.pipSize(life.wheel) === 60)
  ok('growth pips cap at 5', L.growthPips(119, life.wheel) === 1 && L.growthPips(5000, life.wheel) === 5 && L.growthPips(0, life.wheel) === 0)
  ok('return chip from 60 s', !L.canReturn(59.9) && L.canReturn(60))
  a = L.endRunReturn(a, 0, { intake: 300, seeds: { storm: 40 }, peak: 120, seconds: 300 })
  const l2 = a.slots[0]!
  ok('a return banks the points + seeds + run', l2.wheel.points === 5 && l2.wheel.ateSeeds.storm === 40 && l2.runs === 1 && l2.timeAlive === 300 && l2.peak === 120)
  // buy shed 1 to a full shed with the banked points, then a fall
  let w = l2.wheel
  for (let i = 0; i < 3; i++) { const r = W.buy(w, W.shedId('water', 1)); if (r.ok) w = r.w }
  a = { ...a, slots: [{ ...l2, wheel: w }, null, null] }
  const before = a.slots[0]!.wheel.points
  a = L.endRunFall(a, 0, { intake: 9999, seeds: { storm: 500 }, peak: 400, seconds: 100 }, 'giant', 5000)
  ok('a fall drops the run points (the life is gone, nothing banked)', a.slots[0] === null && before === 1 && a.slots.every((s) => s === null))
  const c = a.memorial[0]
  ok('memorial card written', c.name === 'Ossel' && c.niche === 'water' && c.sheds === 1 && c.stage === 'voranyx.shed.1' && c.cause === 'giant' && c.runs === 1 && c.peak === 400 && c.timeAlive === 400 && c.hatched === 1000 && c.fell === 5000)
  ok('legacy +1 per shed', a.legacy === 1)
  const h2 = L.hatch(a, 1, 'Ume', 'mana', 6000)
  ok('the next hatch starts from the legacy floor, the pool is not spent', h2.ok && (h2 as { a: L.Account }).a.slots[1]!.wheel.legacy === 1 && (h2 as { a: L.Account }).a.legacy === 1)
  // the cap
  let big = { ...L.newAccount(), legacy: 55 }
  big = L.hatch(big, 0, 'Big', 'earth', 0).ok ? (L.hatch(big, 0, 'Big', 'earth', 0) as { a: L.Account }).a : big
  big = { ...big, slots: [{ ...big.slots[0]!, wheel: shedUpTo(rich('earth'), 5) }, null, null] }
  big = L.endRunFall(big, 0, { intake: 0, seeds: {}, peak: 0, seconds: 1 }, 'rival', 1)
  ok('legacy pool capped at LEGACY_CAP (60)', big.legacy === 60 && L.legacyGrant(big) === 60)
  // memorial keeps the last 50, newest first
  let m = L.newAccount()
  for (let i = 0; i < 55; i++) {
    m = (L.hatch(m, 0, 'N' + 'abcdefghijklmnopqrstuvwxyz'[i % 26], 'mana', i) as { a: L.Account }).a
    m = L.endRunFall(m, 0, { intake: 0, seeds: {}, peak: i, seconds: 1 }, 'coil', i)
  }
  ok('memorial keeps 50, newest first', m.memorial.length === 50 && m.memorial[0].peak === 54 && m.memorial[49].peak === 5)
  // store round trip + garbage
  const mem = new Map<string, string>()
  const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }
  L.save(st, a)
  const back = L.load(st)
  ok('store round trip', JSON.stringify(back) === JSON.stringify(a))
  ok('keys are the plan keys', mem.has('voranyx.lives.v1') && mem.has('voranyx.memorial.v1') && mem.has('voranyx.legacy.v1'))
  mem.set('voranyx.lives.v1', '{oops'); mem.set('voranyx.legacy.v1', '9999')
  const g = L.load(st)
  ok('garbled lives read empty, legacy clamps to the cap', g.slots.every((s) => s === null) && g.legacy === 60)
  ok('cause keys: no void', Object.values(L.CAUSE_KEY).join() === 'voranyx.card.cause.rival,voranyx.card.cause.coil,voranyx.card.cause.giant')
  ok('ELEMENTS untouched', ELEMENTS.join() === 'mana,storm,earth,water')
}

// ---- M557 spare skin node ----
{
  ok('M557: one skin node per element, on the outer ring, 3 levels [3,4,5]', ELEMENTS.every((el) => { const n = W.node(W.skinId(el)); return n.kind === 'skin' && n.ring === 'outer' && n.cost.join() === '3,4,5' }))
  ok('M557: the skin neighbours its shed 4 and its clockwise outer feed', ELEMENTS.every((el, i) => W.ADJ.get(W.skinId(el))!.has(W.shedId(el, 4)) && W.ADJ.get(W.skinId(el))!.has(W.forageId('feed', 'outer', el, W.PAIRS[i]))))
  ok('M557: shed 4 still neighbours the outer feed directly (the skin is no wall)', ELEMENTS.every((el, i) => W.ADJ.get(W.shedId(el, 4))!.has(W.forageId('feed', 'outer', el, W.PAIRS[i]))))
  const w0 = W.newWheel('storm')
  ok('M557: another colour\'s skin is locked', W.isLocked(w0, W.node(W.skinId('mana'))) && !W.isLocked(w0, W.node(W.skinId('storm'))))
  ok('M557: unreachable on a fresh hatch', W.quote(rich('storm'), W.skinId('storm')).why === 'unreachable')
  let w = rich('storm')
  for (let t = 1; t <= 4; t++) { const b = W.buy(w, W.shedId('storm', t)); if (b.ok) w = b.w } // shed nodes 1..4 at L1 (no shed)
  ok('M557: no shed gate: open once shed node 4 is owned at L1, 0 sheds reached', W.shedsOf(w) === 0 && W.quote(w, W.skinId('storm')).ok)
  const b1 = W.buy(w, W.skinId('storm')); ok('M557: L1 bought', b1.ok); if (b1.ok) w = b1.w
  ok('M557: off at L1', !W.skinOn(w))
  const b2 = W.buy(w, W.skinId('storm')); if (b2.ok) w = b2.w
  ok('M557: off at L2 (paid step)', b2.ok && !W.skinOn(w))
  const b3 = W.buy(w, W.skinId('storm')); if (b3.ok) w = b3.w
  ok('M557: on at L3, then full', b3.ok && W.skinOn(w) && W.quote(w, W.skinId('storm')).why === 'max')
  ok('M557: buying the skin is never a shed', b3.ok && !b3.shed && W.shedsOf(w) === 0)
  // legacy CAN pay it (it is not a shed)
  let lw = { ...W.newWheel('water', 20), points: 10 }
  for (let t = 1; t <= 4; t++) { const b = W.buy(lw, W.shedId('water', t)); if (b.ok) lw = b.w }
  const q = W.quote(lw, W.skinId('water'))
  ok('M557: legacy pays the skin', q.ok && q.fromLegacy === 3 && q.fromPoints === 0)
}

console.log(`\nVORANYX wheel+lives: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
