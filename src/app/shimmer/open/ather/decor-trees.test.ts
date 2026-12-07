// BETA M272 s2: the garden decor trees. Run: npx tsx src/app/shimmer/open/ather/decor-trees.test.ts
import { readFileSync } from 'fs'
import * as THREE from 'three'
import { DECOR_TREES, SCENERY, SCENERY_BY, isSolid, paletteOf, placeableOn, sceneryBoxes, sceneryPlaced, SCENERY_MAPS } from './scenery'
import { DECOR_TREE_IDS, decorTreeBuild, decorTreeGeometry } from './decor-trees'
import { fillerMaterial } from './scenery-filler'
import { cleanProps, type Prop } from '../../world/builder-props'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const P = (id: string, o: Partial<Prop> = {}): Prop => ({ id: 'p1', k: `decor:${id}`, x: 10, z: 20, q: 0, s: 1, ...o })

ok(Object.keys(DECOR_TREES).sort().join() === [...DECOR_TREE_IDS].sort().join() && DECOR_TREE_IDS.length === 4, `the kit's decor trees = the built ones (${DECOR_TREE_IDS.join(', ')})`)
// the names are the canon glossary's, word for word (CANON/glossary.md rows; Alex 11-29, Magii)
let gloss = ''
try { gloss = readFileSync('/root/athernyx/CANON/glossary.md', 'utf8') } catch { console.log('  (no canon checkout here: name check skipped)') }
if (gloss) for (const t of Object.values(DECOR_TREES)) ok(gloss.includes(`| **${t.label}** |`), `${t.label}: the glossary's own name`)
ok(DECOR_TREES.pearlwood.map === 'green' && DECOR_TREES.mirebough.map === 'glade' && DECOR_TREES.prismspine.map === 'sadlands' && DECOR_TREES.tidepalm.map === 'sunshore', 'Pearlwood is the Green\'s, Mirebough the Glade\'s, Prismspine the Sadlands garden\'s, Tidepalm the Sunshore\'s')

let tris = 0
for (const id of DECOR_TREE_IDS) {
  const g = decorTreeBuild(id), again = decorTreeBuild(id), K = SCENERY_BY.get(`decor:${id}`)!, t = DECOR_TREES[id]
  g.computeBoundingBox(); const b = g.boundingBox!, n = g.getAttribute('position').count / 3
  tris += n
  const w = 2 * Math.max(b.max.x, -b.min.x), d = 2 * Math.max(b.max.z, -b.min.z)
  ok(!!K && K.group === 'Trees' && K.label === t.label && K.solid && K.only === t.map, `${id}: a Trees kind in the kit, solid, ${t.map} only`)
  ok(Math.abs(b.max.y - K.h) < 0.06 && Math.abs(w - K.w) < 0.1 && Math.abs(d - K.d) < 0.1 && b.min.y < 0.02 && b.min.y > -0.5, `${id}: built ${w.toFixed(2)} x ${d.toFixed(2)} x ${b.max.y.toFixed(2)}, foot ${b.min.y.toFixed(2)}; says ${K.w} x ${K.d} x ${K.h}`)
  ok(n <= ({ pearlwood: 1500, mirebough: 3500, prismspine: 800, tidepalm: 700 } as Record<string, number>)[id], `${id}: ${n} triangles (phone weight)`)
  const pos = Array.from(g.getAttribute('position').array)
  ok(!!g.getAttribute('color') && !!g.getAttribute('normal') && pos.every(Number.isFinite) && Array.from(again.getAttribute('position').array).join() === pos.join(), `${id}: coloured, lit, finite, the same shape every load`)
  ok(decorTreeGeometry(id) === decorTreeGeometry(id), `${id}: one shared geometry`)
  // the trunk blocks, the crown does not: a keeper walks under the leaves, into the trunk
  const [box] = sceneryBoxes(sceneryPlaced([P(id)], () => 3))
  ok(!!box && Math.abs(box.x1 - box.x0 - t.box.w) < 1e-9 && box.y0 < 3 && Math.abs(box.y1 - 3 - t.box.h) < 1e-9 && t.box.w < K.w / 2, `${id}: blocks by its trunk (${t.box.w} m wide, ${t.box.h} m tall)`)
  ok(sceneryBoxes(sceneryPlaced([P(id, { solid: false })], () => 3)).length === 0 && isSolid(P(id)), `${id}: solid unless the owner toggles it off`)
}
ok(tris < 6500, `each once: ${tris} triangles`)
// M272: PRISMSPINE reads as a rainbow, not a Tensacia (one jade green): many hues in the faces, none of them grey, spines at the crowns
{ const g = decorTreeBuild('prismspine'), c = g.getAttribute('color'), p = g.getAttribute('position'), hues = new Set<number>(), hsl = { h: 0, s: 0, l: 0 }
  let grey = 0, tipsOrange = 0
  for (let k = 0; k < c.count; k += 3) { const q = new THREE.Color(c.getX(k), c.getY(k), c.getZ(k)).getHSL(hsl); if (hsl.s < 0.2) grey++; else hues.add(Math.floor(hsl.h * 12))
    if (p.getY(k) > 4.3 && hsl.h > 0.03 && hsl.h < 0.12 && hsl.s > 0.5) tipsOrange++ }
  ok(hues.size >= 7 && grey === 0, `prismspine: ${hues.size} of 12 hue bands in its faces, ${grey} grey (a rainbow, not one green)`)
  ok(tipsOrange >= 3, `prismspine: orange spines on its crown (${tipsOrange} faces)`)
  const arms = new Set<string>(); for (let k = 0; k < p.count; k++) if (p.getY(k) > 1.8 && Math.hypot(p.getX(k), p.getZ(k)) > 0.5) arms.add(Math.sign(p.getX(k)).toString())
  ok(arms.size === 2, 'prismspine: arms stand up on both sides of the column') }
// M272: TIDEPALM: a pale ringed trunk (brown bands), two crowns of leaves green at the heart and yellow/orange toward the tips, the tips drooping
{ const g = decorTreeBuild('tidepalm'), c = g.getAttribute('color'), p = g.getAttribute('position'), hsl = { h: 0, s: 0, l: 0 }
  let pale = 0, band = 0, leafIn = 0, leafOut = 0, tipLow = 0
  for (let k = 0; k < c.count; k += 3) { new THREE.Color(c.getX(k), c.getY(k), c.getZ(k)).getHSL(hsl); const y = p.getY(k), x = p.getX(k)
    if (y > 0.3 && y < 3 && Math.abs(x - 0.4) < 0.5) { if (hsl.s < 0.4 && hsl.l > 0.45) pale++; else if (hsl.h < 0.1 && hsl.s > 0.5 && hsl.l < 0.25) band++   /* linear colour: pale wood l ~0.5-0.7, bands l ~0.1 */ }
    if (y > 3.2 && hsl.s > 0.4) { if (hsl.h > 0.2) leafIn++; else if (hsl.h < 0.14) leafOut++ } }
  ok(pale > 40 && band > 20, `tidepalm: pale trunk (${pale} faces) ringed in brown (${band})`)
  ok(leafIn > 60 && leafOut > 30, `tidepalm: leaves green (${leafIn}) running to yellow/orange (${leafOut})`)
  g.computeBoundingBox(); for (let k = 0; k < p.count; k++) if (p.getY(k) < 3.6 && Math.hypot(p.getX(k) - 0.95, p.getZ(k)) > 1.3 && p.getY(k) > 2.5) tipLow++
  ok(tipLow > 5, `tidepalm: leaf tips droop below the crowns (${tipLow} points)`) }
// living things stay live (art-medium law): lit by the scene, flat vertex colour, no texture, no glow of its own
{ const m = fillerMaterial(); ok(!m.map && m.vertexColors && m.emissive.getHex() === 0, 'drawn live: the filler material, no baked map, no glow (Mirebough has no glowing tips)') }

// exclusive: each on its own garden map's kit, never another's
for (const map of SCENERY_MAPS) {
  const pal = paletteOf(map).filter(s => s.only && 'decor' in s.model).map(s => s.k).join()   // M335: the Nyx-only register is not a decor tree
  ok(pal === (map === 'glade' ? 'decor:mirebough' : map === 'green' ? 'decor:pearlwood' : ''), `${map} kit decor trees: ${pal || 'none'}`)   // M272 s1b: the Green has its kit
}
ok(placeableOn('glade', 'decor:mirebough') && !placeableOn('wilds', 'decor:mirebough') && !placeableOn('green', 'decor:mirebough') && !placeableOn('glade', 'decor:pearlwood') && !placeableOn('wilds', 'decor:pearlwood') && placeableOn('green', 'decor:pearlwood'), 'Mirebough: the Glade only; Pearlwood: the Green only (its Creative map, M272 s1b)')
ok(SCENERY.filter(s => s.only && s.only !== 'nyx').every(s => 'decor' in s.model) && SCENERY.filter(s => s.only === 'nyx').map(s => s.k).join() === [
  'filler:register', 'filler:station', 'filler:card-table',
  // M431 s1 (69ac3fce): the Station course pieces are Nyx-only props too (start gate, spot, standing + moving target)
  'filler:course-start', 'filler:course-spot', 'filler:course-target', 'filler:course-mover',
].join(), 'only decor trees are garden-exclusive; Nyx keeps its register (M335) + station (M336) + card table (M345) + course pieces (M431)')
// the store keeps one, and the Glade's game draws it where it was put
ok(cleanProps({ props: [P('mirebough', { s: 1.4, q: 1 })] }).length === 1, 'the store accepts a placed Mirebough')
{ const [p] = sceneryPlaced([P('mirebough')], (x, z) => x + z * 0); ok(!!p && p.y === 10, 'it stands on the ground under it') }
console.log(fails ? `\n${fails} FAILED` : '\nall pass'); process.exit(fails ? 1 : 0)
