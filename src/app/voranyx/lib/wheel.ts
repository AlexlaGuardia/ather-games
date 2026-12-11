// VORANYX life game (M544 s2): the ONE SHARED WHEEL, pure. No UI, nothing in the live game imports this yet.
// Plan: docs/plans/m544-voranyx-mobile-plan.md v2 §2 (Alex calls 12-11, all (a): legacy = account-wide floor capped
// at 20% of one serpent's wheel, legacy never buys a shed, ONE second-colour pair per life).
//
// Shape: 4 spokes (ELEMENTS order: mana N, storm E, earth S, water W). Spoke = niche -> shed 1..5, coil off shed 2,
// deep coil off shed 4. Inner ring joins the spokes at shed 2, outer ring at shed 4. Each ring arc A->B (clockwise)
// reads: shed2/4(A) - A feed - A perk - junction(A-B) - B perk - B feed - shed2/4(B).
// Locked nodes are BRIDGES: not buyable, but adjacency passes through them, so the whole ring stays walkable.
import { ELEMENTS, START_MASS, SPEED, TURN_RATE, bodyRadius, type Element, type Forage } from './voranyx'

export type Ring = 'inner' | 'outer'
export type NodeKind = 'niche' | 'shed' | 'coil' | 'feed' | 'perk' | 'junction' | 'skin'

export interface WheelNode {
  id: string
  kind: NodeKind
  el: Element // the spoke a spoke node hangs on, or the element a forage node is flavoured by
  ring?: Ring // forage + junction nodes
  tier?: number // shed 1..5 · coil 1 (coil) / 2 (deep coil)
  pair?: Pair // junctions
  cost: readonly number[] // cost per level (index 0 = L1)
}

// a pair = the two neighbours of one arc, in clockwise order (`water-mana`, never `mana-water`)
export type Pair = 'mana-storm' | 'storm-earth' | 'earth-water' | 'water-mana'
export const PAIRS: readonly Pair[] = ELEMENTS.map((a, i) => `${a}-${ELEMENTS[(i + 1) % 4]}` as Pair)
export const pairOf = (a: Element, b: Element): Pair | null =>
  PAIRS.find((p) => p === `${a}-${b}` || p === `${b}-${a}`) ?? null
export const pairElements = (p: Pair): [Element, Element] => p.split('-') as [Element, Element]
export const PAIR_KEY: Record<Pair, string> = {
  'mana-storm': 'voranyx.pair.manastorm',
  'storm-earth': 'voranyx.pair.stormearth',
  'earth-water': 'voranyx.pair.earthwater',
  'water-mana': 'voranyx.pair.watermana',
}

// ---- §2a shed line (the plan's "Molt"; signed node name `shed`) ----
export const SHED_COST: readonly (readonly number[])[] = [[1, 1, 2], [2, 2, 3], [3, 3, 4], [4, 4, 5], [5, 5, 6]]
// M556 s2 (Alex 12-11): the cap raised 3000 -> 5000 so 3k+ is reachable but rare. Only shed 5 moved (was [2150, 2450, 3000]):
// one even step (x1.38) per level up from shed 4 L3's 1900, so 3k+ needs shed 5 L2 (3600), and the full 5000 the last level.
export const MAX_CAP = 5000
export const SHED_CAPS: readonly (readonly number[])[] = [
  [380, 460, 550], [650, 760, 880], [1000, 1150, 1300], [1480, 1680, 1900], [2600, 3600, MAX_CAP],
]
export const BASE_CAP = 300 // no shed level bought
export const SHED_START: readonly number[] = [START_MASS, 24, 36, 54, 80, 120] // start mass by sheds reached 0..5
export const SHEDS = 5
// ---- §2d coil ----
export const COIL_COST: readonly (readonly number[])[] = [[2, 3, 4], [3, 4, 5]]
export const COIL_STEP = 0.08
export const TURN_FLOOR = 1.6
// ---- §2b forage ----
export const FORAGE_COST: Record<Ring, readonly number[]> = { inner: [2, 3], outer: [3, 4] }
export const FEED_STEP = 0.15 // +15% mass from that element's seeds per level
export const PERK_STEP: Record<Element, number> = { mana: 0.15, storm: 0.15, earth: 0.2, water: 0.1 }
// ---- §2c junctions ----
export const JUNCTION_COST: Record<Ring, readonly number[]> = { inner: [5, 6], outer: [7, 8] }
export const JUNCTION_SEEDS = 150 // seeds of the second element eaten in this serpent's life (canon: "keeps eating")
// ---- M557 spare skin (canon world/voranyx.md › The spare skin, RULED 12-11): one per element on the OUTER ring, beside
// its shed 4, 3 levels like a shed (L1 + L2 paid steps, the skin works only at L3). No shed gate (hub 12-11), legacy CAN pay
// it (not a shed). Cost in line with the outer forage [3, 4]: [3, 4, 5].
export const SKIN_COST: readonly number[] = [3, 4, 5]

const spokeId = (kind: 'niche' | 'shed' | 'coil', el: Element, tier = 0) =>
  kind === 'niche' ? `niche:${el}` : `${kind}:${el}:${tier}`
export const nicheId = (el: Element) => spokeId('niche', el)
export const shedId = (el: Element, n: number) => spokeId('shed', el, n)
export const coilId = (el: Element, n: 1 | 2) => spokeId('coil', el, n)
export const forageId = (kind: 'feed' | 'perk', ring: Ring, el: Element, p: Pair) => `${kind}:${ring}:${p}:${el}`
export const junctionId = (ring: Ring, p: Pair) => `junction:${ring}:${p}`
export const skinId = (el: Element) => `skin:${el}`

function build(): { nodes: Map<string, WheelNode>; adj: Map<string, Set<string>> } {
  const nodes = new Map<string, WheelNode>()
  const adj = new Map<string, Set<string>>()
  const add = (n: WheelNode) => { nodes.set(n.id, n); adj.set(n.id, new Set()) }
  const link = (a: string, b: string) => { adj.get(a)!.add(b); adj.get(b)!.add(a) }
  for (const el of ELEMENTS) {
    add({ id: nicheId(el), kind: 'niche', el, cost: [] })
    for (let t = 1; t <= SHEDS; t++) {
      add({ id: shedId(el, t), kind: 'shed', el, tier: t, cost: SHED_COST[t - 1] })
      link(t === 1 ? nicheId(el) : shedId(el, t - 1), shedId(el, t))
    }
    add({ id: coilId(el, 1), kind: 'coil', el, tier: 1, cost: COIL_COST[0] })
    add({ id: coilId(el, 2), kind: 'coil', el, tier: 2, cost: COIL_COST[1] })
    link(shedId(el, 2), coilId(el, 1))
    link(shedId(el, 4), coilId(el, 2))
    add({ id: skinId(el), kind: 'skin', el, ring: 'outer', cost: SKIN_COST })
    link(shedId(el, 4), skinId(el))
  }
  ELEMENTS.forEach((a, i) => {
    const b = ELEMENTS[(i + 1) % 4]
    const p = PAIRS[i]
    for (const ring of ['inner', 'outer'] as const) {
      const hub = ring === 'inner' ? 2 : 4
      const chain = [
        shedId(a, hub),
        forageId('feed', ring, a, p), forageId('perk', ring, a, p),
        junctionId(ring, p),
        forageId('perk', ring, b, p), forageId('feed', ring, b, p),
        shedId(b, hub),
      ]
      add({ id: chain[1], kind: 'feed', el: a, ring, cost: FORAGE_COST[ring] })
      add({ id: chain[2], kind: 'perk', el: a, ring, cost: FORAGE_COST[ring] })
      add({ id: chain[3], kind: 'junction', el: a, ring, pair: p, cost: JUNCTION_COST[ring] })
      add({ id: chain[4], kind: 'perk', el: b, ring, cost: FORAGE_COST[ring] })
      add({ id: chain[5], kind: 'feed', el: b, ring, cost: FORAGE_COST[ring] })
      for (let k = 1; k < chain.length; k++) link(chain[k - 1], chain[k])
      if (ring === 'outer') link(skinId(a), chain[1]) // the spare skin sits on the ring between shed 4 and this feed
    }
  })
  return { nodes, adj }
}
const G = build()
export const NODES: ReadonlyMap<string, WheelNode> = G.nodes
export const ADJ: ReadonlyMap<string, ReadonlySet<string>> = G.adj
export const node = (id: string): WheelNode => {
  const n = NODES.get(id)
  if (!n) throw new Error(`no wheel node ${id}`)
  return n
}
export const maxLevel = (n: WheelNode) => (n.kind === 'niche' ? 1 : n.cost.length)
export const costOf = (n: WheelNode, toLevel: number) => n.cost[toLevel - 1]

// ---- what ONE life can buy (§2e) and the legacy cap derived from it (§3a) ----
// own spoke (sheds + coils) + every forage node + ONE pair's two junctions. The niche is free.
export function serpentWheelTotal(): number {
  const sum = (n: WheelNode) => n.cost.reduce((a, b) => a + b, 0)
  const el = ELEMENTS[0]
  let t = 0
  for (const n of NODES.values()) {
    if (n.kind === 'feed' || n.kind === 'perk') t += sum(n)
    else if ((n.kind === 'shed' || n.kind === 'coil' || n.kind === 'skin') && n.el === el) t += sum(n)
  }
  t += sum(node(junctionId('inner', PAIRS[0]))) + sum(node(junctionId('outer', PAIRS[0])))
  return t
}
export const LEGACY_SHARE = 0.2
export const LEGACY_CAP = Math.floor(LEGACY_SHARE * serpentWheelTotal())

// ---- one serpent's wheel ----
export interface WheelState {
  niche: Element
  levels: Record<string, number> // node id -> level owned (niche implied 1)
  ateSeeds: Record<Element, number> // LIFETIME seeds eaten per element (banked on Return only)
  shownJunction: Record<string, number> // junction levels visible on the body (snapshot taken at each shed)
  legacy: number // unspent legacy points granted at hatch (never buys a shed)
  points: number // unspent earned points
}

export const emptySeeds = (): Record<Element, number> => ({ mana: 0, storm: 0, earth: 0, water: 0 })
export function newWheel(niche: Element, legacyGrant = 0): WheelState {
  return { niche, levels: {}, ateSeeds: emptySeeds(), shownJunction: {}, legacy: legacyGrant, points: 0 }
}
export const levelOf = (w: WheelState, id: string) => (id === nicheId(w.niche) ? 1 : w.levels[id] ?? 0)

// sheds reached = shed nodes owned at L3
export function shedsOf(w: WheelState): number {
  let s = 0
  while (s < SHEDS && levelOf(w, shedId(w.niche, s + 1)) >= 3) s++
  return s
}
export function sizeCap(w: WheelState): number {
  for (let t = SHEDS; t >= 1; t--) {
    const l = levelOf(w, shedId(w.niche, t))
    if (l > 0) return SHED_CAPS[t - 1][l - 1]
  }
  return BASE_CAP
}
export const startMass = (w: WheelState) => SHED_START[shedsOf(w)]
// the stage chip key (`voranyx.shed.N`), null before the first shed (the blank thread in its niche colour)
export const stageKey = (w: WheelState): string | null => (shedsOf(w) ? `voranyx.shed.${shedsOf(w)}` : null)

// the one second-colour pair this life has fixed (the first junction level bought fixes it), or null
export function fixedPair(w: WheelState): Pair | null {
  for (const [id, l] of Object.entries(w.levels)) {
    const n = NODES.get(id)
    if (l > 0 && n?.kind === 'junction') return n.pair!
  }
  return null
}
// the second element of a pair, seen from this serpent's niche
export const otherOf = (p: Pair, niche: Element): Element => pairElements(p).find((e) => e !== niche)!

// is this node locked for THIS serpent (it can never buy it this life)? Locked nodes are bridges.
export function isLocked(w: WheelState, n: WheelNode): boolean {
  if (n.kind === 'niche') return n.el !== w.niche
  if (n.kind === 'shed' || n.kind === 'coil' || n.kind === 'skin') return n.el !== w.niche // the skin: own colour only
  if (n.kind === 'junction') {
    if (!pairElements(n.pair!).includes(w.niche)) return true // only the 2 pairs that touch your niche
    const fixed = fixedPair(w)
    return fixed !== null && fixed !== n.pair // one pair per life
  }
  return false
}

// a bridge passes adjacency without being owned: every locked node, and every junction (a junction is looks only,
// so an unbought one of your own pair must not wall your forage off: plan §2 "the whole ring stays walkable")
export const isBridge = (w: WheelState, n: WheelNode) => isLocked(w, n) || n.kind === 'junction'

// reachable: some neighbour (through bridges) is owned at L1+
export function isReachable(w: WheelState, id: string): boolean {
  const seen = new Set([id])
  const q = [...ADJ.get(id)!]
  while (q.length) {
    const x = q.shift()!
    if (seen.has(x)) continue
    seen.add(x)
    if (levelOf(w, x) >= 1) return true
    if (isBridge(w, node(x))) for (const y of ADJ.get(x)!) q.push(y)
  }
  return false
}

export type BuyRefusal =
  | 'locked' | 'max' | 'unreachable' | 'shed-order' | 'seeds' | 'sheds-done' | 'junction-inner' | 'points'

export interface BuyQuote { ok: boolean; why?: BuyRefusal; cost: number; fromLegacy: number; fromPoints: number }

export function quote(w: WheelState, id: string): BuyQuote {
  const n = node(id)
  const lvl = levelOf(w, id)
  const no = (why: BuyRefusal): BuyQuote => ({ ok: false, why, cost: 0, fromLegacy: 0, fromPoints: 0 })
  if (n.kind === 'niche' || isLocked(w, n)) return no('locked')
  if (lvl >= maxLevel(n)) return no('max')
  // canon: a second colour comes out THROUGH a shed. M559 (M555 finding): a junction was refused once all five sheds were
  // taken, so a serpent that shed first lost its second colour for good (wheel 263 of 289). Past radiant it stays buyable
  // and shows at once, but it is NOT a shed (Alex, Magii e6f7125: every shed = bigger + bolder), see buy(). `sheds-done`
  // stays in the type + lines, unused.
  if (lvl === 0 && !isReachable(w, id)) return no('unreachable')
  // the next shed node opens by adjacency (plan §3b: M1 L1 -> M2 L1), but the sheds themselves come in order:
  // a node's L3 (the shed) needs the node before it at L3
  if (n.kind === 'shed' && lvl === 2 && n.tier! > 1 && levelOf(w, shedId(w.niche, n.tier! - 1)) < 3) return no('shed-order')
  if (n.kind === 'junction') {
    if (n.ring === 'inner' && w.ateSeeds[otherOf(n.pair!, w.niche)] < JUNCTION_SEEDS) return no('seeds')
    if (n.ring === 'outer' && levelOf(w, junctionId('inner', n.pair!)) < 2) return no('junction-inner')
  }
  const cost = costOf(n, lvl + 1)
  // legacy never buys a shed (sheds stay earned); elsewhere legacy is spent first
  const fromLegacy = n.kind === 'shed' ? 0 : Math.min(w.legacy, cost)
  const fromPoints = cost - fromLegacy
  if (fromPoints > w.points) return no('points')
  return { ok: true, cost, fromLegacy, fromPoints }
}

// buy one level. Returns the new state (pure) or the refusal.
export function buy(w: WheelState, id: string): { ok: true; w: WheelState; shed: boolean } | { ok: false; why: BuyRefusal } {
  const q = quote(w, id)
  if (!q.ok) return { ok: false, why: q.why! }
  const before = shedsOf(w)
  const nw: WheelState = {
    ...w,
    levels: { ...w.levels, [id]: levelOf(w, id) + 1 },
    legacy: w.legacy - q.fromLegacy,
    points: w.points - q.fromPoints,
  }
  const shed = shedsOf(nw) > before
  // M559 s2 (Alex, Magii e6f7125): past radiant a junction level is NOT a shed (sheds stay 5/5, no size, no shed fx/toast);
  // no shed is left to bring it out, so its colour shows at once
  const showNow = NODES.get(id)!.kind === 'junction' && before >= SHEDS
  // a shed brings out every junction level bought since the last one (canon: through sheds)
  if (shed || showNow) nw.shownJunction = Object.fromEntries(
    Object.entries(nw.levels).filter(([k, l]) => l > 0 && NODES.get(k)?.kind === 'junction'),
  )
  return { ok: true, w: nw, shed }
}

// ---- effects ----
export function feedBonus(w: WheelState, el: Element): number {
  let l = 0
  for (const [id, v] of Object.entries(w.levels)) { const n = NODES.get(id); if (n?.kind === 'feed' && n.el === el) l += v }
  return 1 + FEED_STEP * l
}
export function perkBonus(w: WheelState, el: Element): number {
  let l = 0
  for (const [id, v] of Object.entries(w.levels)) { const n = NODES.get(id); if (n?.kind === 'perk' && n.el === el) l += v }
  return 1 + PERK_STEP[el] * l
}
// M559: what the sim reads (LifeDive.forage): every element's feed + perk multiplier for this serpent
export function forageOf(w: WheelState): Forage {
  const feed = {} as Record<Element, number>
  const perk = {} as Record<Element, number>
  for (const el of ELEMENTS) { feed[el] = feedBonus(w, el); perk[el] = perkBonus(w, el) }
  return { feed, perk }
}
// M557: the spare skin works only once its third level is bought
export const SKIN_ON_LEVEL = 3
export const skinOn = (w: WheelState) => levelOf(w, skinId(w.niche)) >= SKIN_ON_LEVEL
export const coilLevels = (w: WheelState) => levelOf(w, coilId(w.niche, 1)) + levelOf(w, coilId(w.niche, 2))

// §2d turn rule, at CURRENT mass: big serpents turn wider, coil buys it back, never past a fresh hatchling's 3.4
export function turnRate(mass: number, coil = 0): number {
  const size = Math.min(1, bodyRadius(START_MASS) / bodyRadius(mass)) ** 0.6
  const base = Math.max(TURN_FLOOR, TURN_RATE * size)
  return Math.min(TURN_RATE, base * (1 + COIL_STEP * coil))
}
export const turnCircle = (mass: number, coil = 0) => SPEED / turnRate(mass, coil)
