// VORANYX serpent skeleton + skins (M427 s3) — run with: npx tsx src/app/voranyx/lib/serpent.test.ts
import {
  SKELETON, SKINS, DEFAULT_SKIN, ELEM_COLOR, BLANK, MARKING, markingFor, elementColor, skinById, beadColor,
  accentColor, hasSideFin, hasSpeckle, headStops, lighten, type Skin,
} from './serpent'
import { drawSerpent } from './serpent-draw'
import { ELEMENTS, makeWorld, player, tick, type Element } from './voranyx'

let pass = 0, fail = 0
function ok(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.error(`  ✗ ${name}`) }
}

// a canvas that records what was drawn
function fakeCtx() {
  const log = { fills: [] as string[], beziers: 0, ellipses: 0, gradients: 0, strokes: [] as string[], head: [] as string[] }
  let fillStyle: unknown = '', strokeStyle: unknown = ''
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(_t, k) {
      if (k === 'fillStyle') return fillStyle
      if (k === 'strokeStyle') return strokeStyle
      if (k === 'fill') return () => { log.fills.push(String(fillStyle)); if (log.gradients) log.head.push(String(fillStyle)) }
      if (k === 'stroke') return () => { log.strokes.push(String(strokeStyle)); if (log.gradients) log.head.push(String(strokeStyle)) }
      if (k === 'bezierCurveTo') return () => { log.beziers++ }
      if (k === 'ellipse') return () => { log.ellipses++ }
      if (k === 'createLinearGradient') return () => { log.gradients++; return { addColorStop() {} } }
      return () => {}
    },
    set(_t, k, v) { if (k === 'fillStyle') fillStyle = v; if (k === 'strokeStyle') strokeStyle = v; return true },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log }
}
function spinePts(n: number, r: number): number[] {
  const out: number[] = []
  for (let i = 0; i < n; i++) out.push(400 - i * r * 0.55, 300 + Math.sin(i * 0.3) * 4, r * (i > n * 0.7 ? 0.5 : 1))
  return out
}

console.log('skeleton')
ok('the ONE skeleton is the crested head (Alex picked sheet B)', SKELETON.head === 'crested')
ok('head wider than the neck', SKELETON.headScale > 1)

console.log('first-node markings')
ok('no first node = no marking', markingFor(null) === 'none')
const want: Record<Element, string> = { mana: 'diamond', storm: 'bolts', earth: 'chevrons', water: 'crescents' }
for (const e of ELEMENTS) ok(`${e} -> ${want[e]}`, markingFor(e) === want[e])
ok('every element has its own marking', new Set(Object.values(MARKING)).size === ELEMENTS.length)
ok('colour mapping kept (blank until the first node, then the element colour)', elementColor(null) === BLANK && ELEMENTS.every((e) => elementColor(e) === ELEM_COLOR[e]))
ok('the game colours are unchanged', ELEM_COLOR.mana === '#37e6ff' && ELEM_COLOR.storm === '#ffd54a' && ELEM_COLOR.earth === '#54ffae' && ELEM_COLOR.water === '#5d9eff')

console.log('skins are data')
ok('four skins ship: default + the sheet\'s banded + speckled + the s5 ringed tier', Object.keys(SKINS).sort().join() === 'banded,default,ringed,speckled')
ok('unknown / missing skin id falls back to default', skinById('nope').id === DEFAULT_SKIN && skinById(null).id === DEFAULT_SKIN && skinById('__proto__').id === DEFAULT_SKIN)
const def = SKINS.default as Skin, band = SKINS.banded as Skin, spk = SKINS.speckled as Skin
ok('default skin = the body in the element colour (today\'s look)', ELEMENTS.every((e) => beadColor(def, ELEM_COLOR[e], 7) === ELEM_COLOR[e]) && accentColor(def, ELEM_COLOR.storm) === ELEM_COLOR.storm)
ok('banded alternates every 3 beads', [0, 1, 2].every((i) => beadColor(band, BLANK, i) === '#2a0f14') && [3, 4, 5].every((i) => beadColor(band, BLANK, i) === '#ff6a2a') && beadColor(band, BLANK, 6) === '#2a0f14')
ok('a skin ignores the element on the body', beadColor(band, ELEM_COLOR.mana, 4) === beadColor(band, ELEM_COLOR.earth, 4))
ok('speckled flecks some beads, not all', [...Array(30).keys()].filter((i) => hasSpeckle(spk, i)).length === 10 && !hasSpeckle(def, 0))
ok('default head is a pale element tint; a skin head is its own', headStops(def, 'mana')[0] === lighten(ELEM_COLOR.mana, 0.75) && headStops(band, 'mana')[0] === lighten('#2a0f14', 0.35))
ok('side fins: every 4th bead, front 80%, not when tiny', hasSideFin(2, 100, 5) && !hasSideFin(3, 100, 5) && !hasSideFin(90, 100, 5) && !hasSideFin(2, 100, 1))

console.log('drawing (fake canvas)')
for (const e of [null, ...ELEMENTS] as (Element | null)[]) {
  const { ctx, log } = fakeCtx()
  const m = drawSerpent(ctx, { pts: spinePts(60, 10), angle: 0, element: e, skin: def, isPlayer: true, hot: false, t: 0, cw: 800, ch: 600 })
  ok(`draws the crested head + reports marking ${m} for first node ${e ?? 'none'}`, m === markingFor(e) && log.beziers >= 2 && log.gradients === 1)
  if (e) ok(`  ${e}: the marking is drawn ON THE HEAD in the element colour`, log.head.includes(ELEM_COLOR[e]))
  else ok('  blank: no element colour on the head', ELEMENTS.every((x) => !log.head.includes(ELEM_COLOR[x])))
}
{
  const { ctx, log } = fakeCtx()
  drawSerpent(ctx, { pts: spinePts(60, 10), angle: 0, element: 'storm', skin: band, isPlayer: false, hot: false, t: 0, cw: 800, ch: 600 })
  ok('banded skin: both band colours on the body', log.fills.includes('#2a0f14') && log.fills.includes('#ff6a2a'))
  ok('banded skin: the head keeps the storm marking', log.head.includes(ELEM_COLOR.storm))
}
{
  const { ctx, log } = fakeCtx()
  drawSerpent(ctx, { pts: spinePts(60, 10), angle: 0, element: 'water', skin: spk, isPlayer: false, hot: false, t: 0, cw: 800, ch: 600 })
  ok('speckled skin: the body + its flecks', log.fills.includes('#16224a') && log.fills.includes('#e8f3ff'))
}
{
  // a head far off screen is culled (the body may still cross the view)
  const { ctx, log } = fakeCtx()
  const pts = spinePts(40, 10); pts[0] = -5000
  drawSerpent(ctx, { pts, angle: 0, element: 'mana', skin: def, isPlayer: false, hot: false, t: 0, cw: 800, ch: 600 })
  ok('off-screen head is culled', log.gradients === 0)
}

console.log('first find in the sim -> marking')
{
  const w = makeWorld(5, 0)
  const p = player(w)!
  ok('a new worm is blank (no marking)', markingFor(p.element) === 'none')
  w.food.push({ x: p.x + Math.cos(p.angle) * 4, y: p.y + Math.sin(p.angle) * 4, kind: 'seed', element: 'earth' })
  tick(w, 1 / 60)
  ok(`first seed (earth) paints the head: ${markingFor(p.element)}`, markingFor(p.element) === 'chevrons')
  w.food.push({ x: p.x + Math.cos(p.angle) * 4, y: p.y + Math.sin(p.angle) * 4, kind: 'seed', element: 'water' })
  tick(w, 1 / 60)
  ok('a second seed of another element does not repaint (FIRST node)', markingFor(p.element) === 'chevrons')
}

console.log(`\nVORANYX serpent: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
