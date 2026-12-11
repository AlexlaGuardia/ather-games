// M544 s4c: the 20 shed looks + 4 pair layers (data) and the look a life wears. Run: npx tsx src/app/voranyx/lib/stage-looks.test.ts
import * as W from './wheel'
import { STAGE_LOOKS, PAIR_LAYERS, lifeLook, lookOfStage, previewLook, type StageLook } from './stage-looks'
import { drawSerpent } from './serpent-draw'
import { SKINS, ELEM_COLOR, lighten, darken, type Skin } from './serpent'
import { createHash } from 'node:crypto'

const PINNED = 'df2610e2b2ce4c5d21e02be77948fcf2bc4105d4'
import { ELEMENTS, type Element } from './voranyx'
import { LINES } from './lines'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }

// ---- the 20 looks ----
const all = ELEMENTS.flatMap((el) => STAGE_LOOKS[el])
ok('20 stage looks (4 elements x 5 stages)', all.length === 20 && ELEMENTS.every((el) => STAGE_LOOKS[el].length === 5))
ok('ids unique', new Set(all.map((l) => l.id)).size === 20)
ok('stages run 1..5 per element', ELEMENTS.every((el) => STAGE_LOOKS[el].every((l, i) => l.stage === i + 1 && l.element === el)))
// Alex's rule: the longer you play the cooler it looks: no feature ever goes away, and every stage adds one
const GROW: (keyof StageLook)[] = ['markScale', 'collar', 'crestFins', 'crestLen', 'band', 'ridge', 'motifSize', 'core', 'glow', 'flecks', 'halo', 'tailRays']
for (const el of ELEMENTS) {
  const ls = STAGE_LOOKS[el]
  for (let i = 1; i < ls.length; i++) {
    const a = ls[i - 1], b = ls[i]
    // flecks is a rhythm (every N): present-or-not is what grows
    const v = (l: StageLook, k: keyof StageLook) => (k === 'flecks' ? (l.flecks ? 1 : 0) : (l[k] as number))
    ok(`${el} ${b.stage}: keeps every feature of ${a.stage}`, GROW.every((k) => v(b, k) >= v(a, k)))
    ok(`${el} ${b.stage}: adds something over ${a.stage}`, GROW.some((k) => v(b, k) > v(a, k)))
  }
}
// the signed stage words name what each stage adds
const at = (s: number) => STAGE_LOOKS.mana[s - 1]
ok('ridged = the first ridge', at(1).ridge === 0 && at(2).ridge > 0)
ok('marked = the element mark down the body', at(2).motif === 'none' && at(3).motif === 'diamond')
ok('glowing = the light inside', at(3).core === 0 && at(4).core > 0)
ok('radiant = the halo + flecks', at(4).halo === 0 && at(5).halo > 0 && at(5).flecks > 0)
ok('stage words are the signed ones', ['hatchling', 'ridged', 'marked', 'glowing', 'radiant'].every((w, i) => LINES[`voranyx.shed.${i + 1}` as keyof typeof LINES] === w))
// the four lines read apart at the same stage (not by colour alone)
const sig = (l: StageLook) => [l.motif, l.bandLen, l.ridgeEvery, l.motifEvery, l.motifSize].join('|')
for (let s = 3; s <= 5; s++) ok(`stage ${s}: 4 element looks differ by pattern`, new Set(ELEMENTS.map((el) => sig(STAGE_LOOKS[el][s - 1]))).size === 4)
ok('4 pair layers, one per pair, each its own pattern', W.PAIRS.every((p) => PAIR_LAYERS[p].pair === p) && new Set(W.PAIRS.map((p) => PAIR_LAYERS[p].pattern.join(''))).size === 4)
ok('every pair pattern carries both colours', W.PAIRS.every((p) => PAIR_LAYERS[p].pattern.includes(0) && PAIR_LAYERS[p].pattern.includes(1)))
ok('stage 0 = no stage look (the blank thread, today)', lookOfStage(previewLook('mana', 0)) === null && lookOfStage(null) === null)

// ---- the look a life wears: through sheds only ----
const buyAll = (w: W.WheelState, ids: string[]) => {
  for (const id of ids) { const r = W.buy(w, id); if (!r.ok) throw new Error(`buy ${id}: ${r.why}`); w = r.w }
  return w
}
let w: W.WheelState = { ...W.newWheel('water'), points: 999, ateSeeds: { ...W.emptySeeds(), mana: 150 } }
ok('fresh: stage 0, no pair', JSON.stringify(lifeLook(w)) === JSON.stringify({ niche: 'water', stage: 0, pair: null, second: null, pairLevel: 0 }))
const s1 = W.shedId('water', 1), s2 = W.shedId('water', 2), s3 = W.shedId('water', 3), J = W.junctionId('inner', 'water-mana'), J2 = W.junctionId('outer', 'water-mana')
w = buyAll(w, [s1, s1, s1])
ok('shed 1: stage 1 (hatchling), start mass 24', lifeLook(w).stage === 1 && W.startMass(w) === 24 && W.stageKey(w) === 'voranyx.shed.1')
w = buyAll(w, [s2, W.forageId('feed', 'inner', 'water', 'water-mana'), W.forageId('perk', 'inner', 'water', 'water-mana'), J])
ok('J L1 bought: NO layer before the next shed', lifeLook(w).pair === null && lifeLook(w).pairLevel === 0)
w = buyAll(w, [s2, s2])
const k2 = lifeLook(w)
ok('shed 2 brings it out: water-mana, second = mana, layer 1', k2.stage === 2 && k2.pair === 'water-mana' && k2.second === 'mana' && k2.pairLevel === 1)
w = buyAll(w, [J])
ok('J L2 bought: still layer 1 until shed 3', lifeLook(w).pairLevel === 1)
w = buyAll(w, [W.shedId('water', 3), W.shedId('water', 3), W.shedId('water', 3)])
ok('shed 3: layer 2 (bands)', lifeLook(w).pairLevel === 2 && lifeLook(w).stage === 3)
// J' needs the outer ring (shed 4) reachable: walk it
w = buyAll(w, [W.shedId('water', 4), W.forageId('feed', 'outer', 'water', 'water-mana'), W.forageId('perk', 'outer', 'water', 'water-mana'), J2, W.shedId('water', 4), W.shedId('water', 4)])
ok('shed 4: J\' L1 shows = layer 3 (head marking)', lifeLook(w).pairLevel === 3 && lifeLook(w).stage === 4)
w = buyAll(w, [J2, W.shedId('water', 5), W.shedId('water', 5), W.shedId('water', 5)])
ok('radiant: layer 4 (the two-colour pattern)', lifeLook(w).pairLevel === 4 && lifeLook(w).stage === 5)
void s3

// ---- the draw: flag off (no look / stage 0) draws EXACTLY what it drew before; a stage changes it ----
function recCtx() {
  const log: string[] = []
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(_t, k) {
      if (k === 'createLinearGradient') return (...a: unknown[]) => { log.push(`grad ${a.join(',')}`); return { addColorStop: (o: number, c: string) => log.push(`stop ${o} ${c}`) } }
      return (...a: unknown[]) => { log.push(`${String(k)}(${a.map((x) => (typeof x === 'number' ? x.toFixed(4) : String(x))).join(',')})`) }
    },
    set(_t, k, v) { log.push(`${String(k)}=${typeof v === 'number' ? v.toFixed(4) : String(v)}`); return true },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log }
}
const spine = (n: number, r: number) => { const p: number[] = []; for (let i = 0; i < n; i++) p.push(400 - i * r * 0.9, 300 + Math.sin(i * 0.3) * 20, r * (1 - 0.4 * i / n)); return p }
const draw = (el: Element, look: ReturnType<typeof previewLook> | null | undefined, skin: Skin = SKINS.default as Skin) => {
  const { ctx, log } = recCtx()
  drawSerpent(ctx, { pts: spine(40, 8), angle: 0, element: el, skin, isPlayer: true, hot: false, t: 1, cw: 800, ch: 600, ...(look === undefined ? {} : { look }) })
  return log.join('\n')
}
for (const el of ELEMENTS) {
  const base = draw(el, undefined)
  ok(`${el}: look null = the arcade draw, byte for byte`, draw(el, null) === base)
  ok(`${el}: stage 0 = the arcade draw`, draw(el, previewLook(el, 0)) === base)
  for (let s = 1; s <= 5; s++) ok(`${el} stage ${s} draws differently`, draw(el, previewLook(el, s)) !== base)
}
ok('a banded arcade skin with no look is untouched by the look code', draw('storm', undefined, SKINS.banded as Skin) === draw('storm', null, SKINS.banded as Skin))
// each look is its own picture: all 20 + the pair layers distinct
const pics = new Set<string>()
for (const el of ELEMENTS) for (let s = 1; s <= 5; s++) pics.add(draw(el, previewLook(el, s)))
ok('20 distinct stage pictures', pics.size === 20)
for (const p of W.PAIRS) {
  const [a] = W.pairElements(p)
  const layers = [0, 1, 2, 3, 4].map((k) => draw(a, previewLook(a, 5, k ? p : null, k)))
  ok(`${p}: each of the 4 layers changes the picture`, new Set(layers).size === 5)
}
ok('layer 1 colours the crest with the second colour', draw('water', previewLook('water', 2, 'water-mana', 1)).includes('fillStyle=rgb(') &&
  draw('water', previewLook('water', 2, 'water-mana', 1)) !== draw('water', previewLook('water', 2)))

// pinned: the no-look draw of every element x arcade skin, recorded off the pre-s4c serpent-draw.ts (HEAD 2be44548 hashed
// identical); any drift in the arcade/rival draw turns this red
{
  let all = ''
  for (const el of ELEMENTS) for (const sk of Object.values(SKINS)) all += draw(el, undefined, sk as Skin)
  const h = createHash('sha1').update(all).digest('hex')
  ok(`arcade draw pinned (${h})`, h === PINNED)
}
// layer 1: the side fins take the second colour (mana's, on a water serpent)
ok('layer 1: side fins in the second colour', draw('water', previewLook('water', 2, 'water-mana', 1)).includes(`fillStyle=${lighten(ELEM_COLOR.mana, 0.1)}`) &&
  !draw('water', previewLook('water', 2)).includes(`fillStyle=${lighten(ELEM_COLOR.mana, 0.1)}`))

// ---- M544 s4e: every early stage a visible step at RUN size (review: hatchling/ridged too subtle) ----
ok('s4e hatchling = the first body mark (a collar), no shed has none', ELEMENTS.every((el) => STAGE_LOOKS[el][0].collar > 0) && lookOfStage(previewLook('mana', 0)) === null)
ok('s4e ridged fins are big at run size (>= 1 bead radius)', ELEMENTS.every((el) => STAGE_LOOKS[el][1].ridge >= 1))
ok('s4e head mark bolder from the first shed (>= 1.25)', ELEMENTS.every((el) => STAGE_LOOKS[el][0].markScale >= 1.25))
// the collar strokes a band across the neck: two strokes at the collar bead's position only once hatched
const count = (log: string, needle: string) => log.split('\n').filter((l) => l === needle).length
for (const el of ELEMENTS) {
  const hc = `strokeStyle=${lighten(ELEM_COLOR[el], 0.78)}`
  ok(`s4e ${el}: hatchling strokes the pale collar, no shed does not`, count(draw(el, previewLook(el, 1)), hc) === 1 && count(draw(el, previewLook(el, 0)), hc) === 0)
  // ridged: the bright fin colour (no pair) appears; hatchling has none
  const rc = `fillStyle=${lighten(ELEM_COLOR[el], 0.72)}`
  ok(`s4e ${el}: ridged draws the bright fins, hatchling does not`, count(draw(el, previewLook(el, 2)), rc) > 4 && count(draw(el, previewLook(el, 1)), rc) === 0)
  // marked: a contrasting mark (dark fill + pale rim), not only a darker bead
  const mk = draw(el, previewLook(el, 3))
  ok(`s4e ${el}: marked draws dark marks with a pale rim`, mk.includes(`fillStyle=${darken(ELEM_COLOR[el], 0.78)}`) && mk.includes(`strokeStyle=${lighten(ELEM_COLOR[el], 0.7)}`))
}
// the marks sit ON TOP of the body: every ridge fin is drawn after the last bead (a run's 0.55 r overlap buried them)
{
  const lg = draw('earth', previewLook('earth', 2)).split('\n')
  const lastBead = lg.lastIndexOf('strokeStyle=rgba(4,4,10,0.4)'), firstFin = lg.indexOf(`fillStyle=${lighten(ELEM_COLOR.earth, 0.72)}`)
  ok(`s4e marks drawn after every bead (${firstFin} > ${lastBead})`, firstFin > lastBead && lastBead > 0)
}
// pair layer 1 at RUN read: the dorsal fins take the full second colour (not a tint of the niche)
for (const p of W.PAIRS) {
  const [a, b] = W.pairElements(p)
  const l1 = draw(a, previewLook(a, 2, p, 1))
  ok(`s4e ${p} layer 1: dorsal fins in the second colour`, count(l1, `fillStyle=${ELEM_COLOR[b]}`) > 4 && count(draw(a, previewLook(a, 2)), `fillStyle=${ELEM_COLOR[b]}`) === 0)
}

console.log(`stage-looks: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
