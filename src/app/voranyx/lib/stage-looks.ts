// VORANYX stage looks (M544 s4c): the 20 shed looks (4 elements x 5 signed stages) + the 4 second-colour pair layers,
// as DATA over the one crested skeleton (serpent.ts). serpent-draw.ts reads a LifeLook and draws it; nothing here
// touches a canvas. Plan: docs/plans/m544-voranyx-mobile-plan.md §2a (stages) + §2c (junctions = the second colour).
// Canon: a fed Voranyx sheds and comes out bigger, markings BOLDER (athernyx 4c7c62a); a second colour comes out
// THROUGH sheds, in crest, fins, bands (d244de4). So both read off the wheel's shed snapshot: shedsOf + shownJunction,
// never the levels bought since (a bought junction level shows at the NEXT shed). Alex's rule: the longer you have
// played, the cooler it looks: every stage keeps all of the one before and adds one feature (tested).
import { ELEMENTS, type Element } from './voranyx'
import { MARKING, type Marking } from './serpent'
import { NODES, SHEDS, otherOf, shedsOf, type Pair, type WheelState } from './wheel'

// what the body wears: the life's stage + the second colour shown so far
export interface LifeLook {
  niche: Element
  stage: number // sheds reached 0..5 (0 = the blank thread in its niche colour: today's look)
  pair: Pair | null // the second-colour pair on the body (null = none shown yet)
  second: Element | null // the pair's other element, seen from the niche
  pairLevel: number // 0..4 shown layers: 1 crest + fins · 2 body bands · 3 head marking · 4 two-colour pattern
}

// one stage look for one element. Sizes are in units of the bead / head radius.
export interface StageLook {
  id: string // `<element>.<stage>`
  element: Element
  stage: number // 1..5
  markScale: number // the crown marking (bolder each stage)
  collar: number // 0..1 the first body mark: a pale collar ring behind the head [hatchling+] (M544 s4e)
  crestFins: number // per side
  crestLen: number // crest fin length
  band: number // 0..1: darkness of the alternate body bands (0 = no bands)
  bandLen: number // beads per band
  ridge: number // dorsal ridge spike size (0 = none) [ridged+]
  ridgeEvery: number
  motif: Marking | 'none' // the element's mark repeated down the body [marked+]
  motifEvery: number
  motifSize: number
  core: number // 0..1 the inner light down the spine [glowing+]
  glow: number // halo glow multiplier on the spine stroke
  flecks: number // a light fleck every N beads (0 = none) [radiant]
  halo: number // 0..1 the crown halo [radiant]
  tailRays: number
}

// per element, the rhythm of its pattern (so the four lines read apart at the same stage, not only by colour). Counts
// are in beads at the IN-RUN spacing (a run lays beads 0.55 body radii apart: page.tsx BEAD_STEP), M544 s4e.
const RHYTHM: Record<Element, { bandLen: number; ridgeEvery: number; motifEvery: number; motifSize: number; flecks: number }> = {
  mana: { bandLen: 3, ridgeEvery: 3, motifEvery: 4, motifSize: 0.9, flecks: 4 }, // a diamond lattice
  storm: { bandLen: 2, ridgeEvery: 4, motifEvery: 3, motifSize: 0.95, flecks: 3 }, // tight zigzag strikes
  earth: { bandLen: 4, ridgeEvery: 2, motifEvery: 4, motifSize: 1.0, flecks: 5 }, // heavy plates, a full ridge
  water: { bandLen: 3, ridgeEvery: 3, motifEvery: 5, motifSize: 1.0, flecks: 4 }, // slow ripples
}

function stageLook(el: Element, s: number): StageLook {
  const k = RHYTHM[el]
  return {
    id: `${el}.${s}`,
    element: el,
    stage: s,
    markScale: [1, 1.25, 1.35, 1.45, 1.55, 1.7][s],
    collar: [0, 1, 1, 1, 1, 1][s],
    crestFins: [3, 3, 4, 4, 5, 5][s],
    crestLen: [1, 1.1, 1.3, 1.4, 1.5, 1.65][s],
    band: [0, 0.32, 0.38, 0.42, 0.45, 0.48][s],
    bandLen: k.bandLen,
    ridge: s >= 2 ? [0, 0, 1.0, 1.08, 1.15, 1.25][s] : 0,
    ridgeEvery: k.ridgeEvery,
    motif: s >= 3 ? MARKING[el] : 'none',
    motifEvery: k.motifEvery,
    motifSize: s >= 3 ? k.motifSize * [0, 0, 0, 1, 1.05, 1.12][s] : 0,
    core: [0, 0, 0, 0, 0.5, 0.65][s],
    glow: [1, 1.05, 1.15, 1.25, 1.5, 1.8][s],
    flecks: s >= 5 ? k.flecks : 0,
    halo: s >= 5 ? 0.55 : 0,
    tailRays: [5, 5, 5, 6, 6, 7][s],
  }
}

export const STAGE_LOOKS: Readonly<Record<Element, readonly StageLook[]>> = Object.fromEntries(
  ELEMENTS.map((el) => [el, Array.from({ length: SHEDS }, (_, i) => stageLook(el, i + 1))]),
) as Record<Element, StageLook[]>

// the 4 second-colour pair layers. A pair's two colours are the elements' own (ELEM_COLOR); what is pair DATA is the
// two-colour pattern of the 4th layer (J' L2): which beads take the second colour in the body motif, so each pair
// carries its own rhythm whichever side's niche it grew from.
export interface PairLayer {
  pair: Pair
  pattern: readonly (0 | 1)[] // per motif in turn: 0 = the niche's dark tone, 1 = the second colour (repeats)
}
export const PAIR_LAYERS: Readonly<Record<Pair, PairLayer>> = {
  'mana-storm': { pair: 'mana-storm', pattern: [1, 0] }, // alternate, a crackle
  'storm-earth': { pair: 'storm-earth', pattern: [1, 1, 0] }, // two struck, one held
  'earth-water': { pair: 'earth-water', pattern: [1, 0, 0] }, // a seam in the stone
  'water-mana': { pair: 'water-mana', pattern: [0, 1, 1, 0] }, // a swell
}

export const lookOfStage = (look: LifeLook | null | undefined): StageLook | null =>
  look && look.stage > 0 ? STAGE_LOOKS[look.niche][Math.min(SHEDS, look.stage) - 1] : null

// the look a life wears in a run: the stage from the sheds, the second colour from the SHED snapshot only
export function lifeLook(w: WheelState): LifeLook {
  let pair: Pair | null = null, pairLevel = 0
  for (const [id, l] of Object.entries(w.shownJunction)) {
    const n = NODES.get(id)
    if (!n || n.kind !== 'junction' || l <= 0) continue
    pair = n.pair!
    pairLevel += Math.min(2, l) // inner J gives layers 1-2, outer J' layers 3-4 (J' needs J L2: they stack in order)
  }
  return { niche: w.niche, stage: shedsOf(w), pair, second: pair ? otherOf(pair, w.niche) : null, pairLevel: Math.min(4, pairLevel) }
}

// a look for the sheet / previews (no wheel): stage + an optional pair at a layer count
export function previewLook(niche: Element, stage: number, pair: Pair | null = null, pairLevel = 0): LifeLook {
  const second = pair ? otherOf(pair, niche) : null
  return { niche, stage, pair, second, pairLevel: pair ? pairLevel : 0 }
}
