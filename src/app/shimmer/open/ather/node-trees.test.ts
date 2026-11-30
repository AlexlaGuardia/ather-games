// BETA M272: the pruning tree node models (goldwood first). Run: npx tsx src/app/shimmer/open/ather/node-trees.test.ts
import { readFileSync } from 'fs'
import * as THREE from 'three'
import { NODE_TREE_MODELS, nodeTreeBuild, nodeTreeGeometry, nodeTreeMaterial, depOf, CUT_MS, REGROW_MS, goldScale, GOLD_REF, hasNodeModel, NODE_REF, NODE_LIMBS, nodeScale, nearROf, FAR_WIDEN, parseTreeNear } from './node-trees'
import type { TreeKind } from './forestry'
import { crownOf, TREE_KINDS, TRUNK } from './forestry'
import { TREE_DIAL } from './gather-dials'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

ok(NODE_TREE_MODELS.join() === 'goldwood,shimmeroak,starwillow,dawnwood,tensacia' && TREE_KINDS.every(k => hasNodeModel(k)) && !hasNodeModel('aqual'), `built: ${NODE_TREE_MODELS.join(', ')} (the rest still draw trunk + crown)`)
const box = (a: THREE.BufferAttribute) => new THREE.Box3().setFromBufferAttribute(a)
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b
for (const kind of NODE_TREE_MODELS) {
  const g = nodeTreeBuild(kind), again = nodeTreeBuild(kind)
  const pos = g.getAttribute('position') as THREE.BufferAttribute, cut = g.getAttribute('aCut') as THREE.BufferAttribute, colr = g.getAttribute('color') as THREE.BufferAttribute
  const tris = pos.count / 3
  // nodes are many (~250 goldwoods inside the 230 m ring): far under the brief's 1.5k so the Wilds stays inside 400k tris @1280
  // shimmeroak is ~13k per Wilds tile (26x goldwood): it stays <= 400 and only draws near (nearROf)
  // starwillow: up to ~425 inside the draw ring on a springs tile, so near/far like shimmeroak: a near-only kind stays <= 400
  const cap = nearROf(kind) !== undefined && kind !== 'goldwood' ? 400 : 600   // goldwood (528, M308) is near-only since the 50 m default but is the many-node kind: its own 600 cap
  ok(tris <= cap, `${kind}: ${tris} triangles (<= ${cap}, both states in the one mesh)`)
  ok(!!cut && cut.count === pos.count && !!colr && Array.from(pos.array).every(Number.isFinite) && Array.from(cut.array).every(Number.isFinite), `${kind}: one mesh, two states (every vertex has a full place and a pruned place), coloured`)
  ok(Array.from(again.getAttribute('position').array).join() === Array.from(pos.array).join() && Array.from(again.getAttribute('aCut').array).join() === Array.from(cut.array).join(), `${kind}: the same shape every build`)
  ok(nodeTreeGeometry(kind) === nodeTreeGeometry(kind), `${kind}: one shared geometry`)
  // FULL fits crownOf at the reference size (so the aim ellipsoid, the stream and the prompt still meet the drawn crown)
  const F = box(pos), C = box(cut), cr = crownOf({ ...NODE_REF[kind], y: 0, kind: kind as TreeKind })
  ok(Math.abs(F.max.y - (cr.cy + cr.hh)) < 0.3 && F.min.y < 0 && F.min.y > -0.6, `${kind}: full stands 0 .. ${F.max.y.toFixed(2)} m (crownOf top ${(cr.cy + cr.hh).toFixed(2)})`)
  const fw = F.max.x - F.min.x, cw = C.max.x - C.min.x
  ok(fw > 2 * cr.r * 1.2 && fw < 2 * cr.r * 1.8, `${kind}: full crown ${fw.toFixed(2)} m wide (round and broad, like the art)`)
  // PRUNED: a SMALLER crown (lower, narrower), the trunk and roots untouched
  ok(C.max.y < F.max.y - 1 && C.max.y > F.max.y * 0.6, `${kind}: pruned crown top ${C.max.y.toFixed(2)} m (< full ${F.max.y.toFixed(2)}, still a crown)`)
  ok(cw < fw * 0.85, `${kind}: pruned ${cw.toFixed(2)} m wide < full ${fw.toFixed(2)}`)
  let still = 0, low = 0
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 2) { low++; if (Math.abs(pos.getX(i) - cut.getX(i)) + Math.abs(pos.getY(i) - cut.getY(i)) + Math.abs(pos.getZ(i) - cut.getZ(i)) < 1e-6) still++ }
  ok(low > 0 && still === low, `${kind}: trunk + roots stay put when pruned (${still}/${low} low vertices)`)
  // IN COLOUR, NEVER GREY (Alex: grey is the greying, a different canon thing): the pruned tree's visible crown keeps its gold. Every
  // vertex keeps its colour (one mesh), so check the pruned state's upper half is gold-saturated, and its leaves never wash out.
  let gold = 0, up = 0, sat = 0
  for (let i = 0; i < pos.count; i++) {
    if (cut.getY(i) < 3.2) continue
    const r = colr.getX(i), gg = colr.getY(i), b = colr.getZ(i), mx = Math.max(r, gg, b), mn = Math.min(r, gg, b)
    if (mx - mn < 0.001 && mx < 0.001) continue
    up++; sat += mx > 0 ? (mx - mn) / mx : 0; if (r > b * 2 && gg > b * 1.5 && lum(r, gg, b) > 0.15) gold++
  }
  ok(up > 0 && gold / up > 0.6 && sat / up > 0.5, `${kind}: pruned crown in colour (${(100 * gold / up).toFixed(0)}% gold faces, mean saturation ${(sat / up).toFixed(2)})`)
  // the leaf really is cut back: the pruned crown shows well under the full leaf area (<= 0.6x) (not just moved in)
  let leafF = 0, leafC = 0
  for (let i = 0; i < pos.count; i += 3) {
    const r = colr.getX(i), gg = colr.getY(i), b = colr.getZ(i); if (!(r > b * 2 && gg > b * 1.5)) continue
    const tri = (A: THREE.BufferAttribute) => new THREE.Triangle(new THREE.Vector3().fromBufferAttribute(A, i), new THREE.Vector3().fromBufferAttribute(A, i + 1), new THREE.Vector3().fromBufferAttribute(A, i + 2)).getArea()
    leafF += tri(pos); leafC += tri(cut)
  }
  ok(leafF > 0 && leafC < leafF * 0.6, `${kind}: pruned leaf area ${leafC.toFixed(1)} m2 < 0.6x the full ${leafF.toFixed(1)} m2 (cut back, not just drawn in)`)
  // the cut faces: hidden (a point) when full, a pale disc when pruned
  let caps = 0
  for (let i = 0; i < pos.count; i += 3) { const fa = new THREE.Triangle(new THREE.Vector3().fromBufferAttribute(pos, i), new THREE.Vector3().fromBufferAttribute(pos, i + 1), new THREE.Vector3().fromBufferAttribute(pos, i + 2)).getArea(), ca = new THREE.Triangle(new THREE.Vector3().fromBufferAttribute(cut, i), new THREE.Vector3().fromBufferAttribute(cut, i + 1), new THREE.Vector3().fromBufferAttribute(cut, i + 2)).getArea(); if (fa < 1e-6 && ca > 1e-3) caps++ }
  ok(caps >= NODE_LIMBS[kind] * 5, `${kind}: ${caps} cut-face triangles show only when pruned (${NODE_LIMBS[kind]} limbs)`)
}
// sizes: a tree's own scale from crownOf's numbers
{ const a = goldScale(GOLD_REF), b = goldScale({ tall: 6.5, r: 2.6 }); ok(a.sx === 1 && a.sy === 1 && b.sx > 1 && b.sy < 1, 'goldScale: the reference is 1, a short wide tree draws short and wide') }
for (const kind of NODE_TREE_MODELS) { const a = nodeScale(kind, NODE_REF[kind]); ok(a.sx === 1 && a.sy === 1, `nodeScale(${kind}): its own reference draws at 1 (per-kind sizes)`) }
{ const s = nodeScale('shimmeroak', GOLD_REF); ok(s.sx < 1 && s.sy < 1, 'nodeScale: a goldwood-sized shimmeroak draws smaller than the shimmeroak reference') }
// NEAR / FAR: shimmeroak draws its model only close (13k per tile would blow the budget), goldwood out to the fog
{ const n = nearROf('starwillow'); ok(n !== undefined && n >= 60 && n <= 100, `starwillow near radius ${n} m (60..100: hundreds per tile; raised 55 to 80 by Alex)`) }
// STARWILLOW reads as a weeping willow: long strands hang from the limbs (full), cut back to short tufts and buds (pruned), tips brighter
{ const g = nodeTreeBuild('starwillow'), pos = g.getAttribute('position') as THREE.BufferAttribute, cut = g.getAttribute('aCut') as THREE.BufferAttribute, colr = g.getAttribute('color') as THREE.BufferAttribute
  // hanging leaf = leaf-coloured faces (yellow, not bark) whose lowest point is well under the fork: count them full vs pruned
  const yellow = (i: number) => { const r = colr.getX(i), gg = colr.getY(i), b = colr.getZ(i); return r > 0.45 && gg > 0.4 && b < r * 0.55 && Math.abs(r - gg) < 0.35 }
  let hangF = 0, hangC = 0, tipL = 0, tipN = 0, midL = 0, midN = 0
  for (let i = 0; i < pos.count; i += 3) {
    if (!yellow(i)) continue
    const lowF = Math.min(pos.getY(i), pos.getY(i + 1), pos.getY(i + 2)), lowC = Math.min(cut.getY(i), cut.getY(i + 1), cut.getY(i + 2))
    if (lowF < 3.2) hangF++
    if (lowC < 3.2) hangC++
    const L = lum(colr.getX(i), colr.getY(i), colr.getZ(i)); if (lowF < 3.6) { tipL += L; tipN++ } else { midL += L; midN++ }
  }
  ok(hangF >= 60, `starwillow: ${hangF} leaf faces hang below 3.2 m when full (the weeping curtain)`)
  ok(hangC <= hangF * 0.1, `starwillow: pruned, the curtain is cut back (${hangC} leaf faces still hang low)`)
  ok(tipN > 0 && midN > 0 && tipL / tipN > (midL / midN) * 1.1, `starwillow: strand tips brighter than the leaf above (${(tipL / tipN).toFixed(2)} vs ${(midL / midN).toFixed(2)})`)
  let lowLeaf = 0; for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 2 && yellow(i - (i % 3))) lowLeaf++
  ok(lowLeaf === 0, 'starwillow: no strand reaches below 2 m (walkers pass under the curtain\'s hem)') }
// DAWNWOOD: few per tile (<= ~245, <= ~72 inside the 230 m ring), so ONE model out to the fog (no near/far), and it reads as the old
// giant: a trunk far thicker than the goldwood's, a crown wider than it is tall-above-the-fork, warmer (more orange) leaf than the goldwood
{ ok(nearROf('dawnwood') === undefined, 'dawnwood: one model out to the fog (few per tile, no near/far)')
  const g = nodeTreeBuild('dawnwood'), pos = g.getAttribute('position') as THREE.BufferAttribute, colr = g.getAttribute('color') as THREE.BufferAttribute
  // a trunk's ring radius in a height band holding only its first trunk joint (dawnwood's at 1.7 m, over its roots' rise; goldwood's at 1.35 m: no root, no strand)
  const trunkR = (gg: THREE.BufferGeometry, lo: number, hi: number) => { const p = gg.getAttribute('position') as THREE.BufferAttribute, sec = new Array(3).fill(0)
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > lo && y < hi) { const k = Math.floor(((Math.atan2(p.getZ(i), p.getX(i)) / (2 * Math.PI)) + 1) * 3) % 3; sec[k] = Math.max(sec[k], Math.hypot(p.getX(i), p.getZ(i))) } }
    return Math.min(...sec) }   // the narrowest side (the twist strand bulges one side only)
  const dR = trunkR(g, 1.65, 1.8), gR = trunkR(nodeTreeBuild('goldwood'), 1.2, 1.5)
  ok(dR > gR * 1.6, `dawnwood: trunk ${dR.toFixed(2)} m out at its first joint (> 1.6x goldwood's ${gR.toFixed(2)}: the ancient thick trunk)`)
  const F = box(pos), w = F.max.x - F.min.x, above = F.max.y - 4.6
  ok(w > above * 1.4, `dawnwood: crown ${w.toFixed(2)} m wide over ${above.toFixed(2)} m above the fork (broad and spreading, like the art)`)
  const hue = (gg: THREE.BufferGeometry) => { const p = gg.getAttribute('position') as THREE.BufferAttribute, c = gg.getAttribute('color') as THREE.BufferAttribute; let s = 0, n = 0
    for (let i = 0; i < p.count; i++) { if (p.getY(i) < 5.5) continue; const R = c.getX(i), G2 = c.getY(i), B = c.getZ(i); if (R > B * 2 && G2 > B * 1.5) { s += G2 / R; n++ } } return n ? s / n : 1 }
  const dh = hue(g), gh = hue(nodeTreeBuild('goldwood'))
  // pruned, a dawnwood keeps a fifth of its leaf: the outer clumps go to buds and the dome folds into the heart
  const cut = g.getAttribute('aCut') as THREE.BufferAttribute; let lf = 0, lc = 0
  for (let i = 0; i < pos.count; i += 3) { const R = colr.getX(i), G2 = colr.getY(i), B = colr.getZ(i); if (!(R > B * 2 && G2 > B * 1.5)) continue
    const ar = (A: THREE.BufferAttribute) => new THREE.Triangle(new THREE.Vector3().fromBufferAttribute(A, i), new THREE.Vector3().fromBufferAttribute(A, i + 1), new THREE.Vector3().fromBufferAttribute(A, i + 2)).getArea(); lf += ar(pos); lc += ar(cut) }
  ok(lc < lf * 0.3 && lc > lf * 0.08, `dawnwood: pruned keeps ${(100 * lc / lf).toFixed(0)}% of its leaf (8..30%: a smaller heart + buds, never bare)`)
  ok(colr.count === pos.count && dh < gh - 0.03, `dawnwood: leaf warmer than goldwood's (green/red ${dh.toFixed(3)} < ${gh.toFixed(3)})`) }
// TENSACIA: placed by hand only (a World Builder node, no zone grows it), so ONE model out to the fog; canon emerald green bark (not the
// goldwood's grey-brown); a foot as wide as the walker's bump box; three Greenscales hanging in both states; a GREEN crown (greener than the
// yellow-green shimmeroak) of one hue (never a rainbow: the Prismspine is the Sadlands' rainbow decor tree, must not read alike)
{ ok(nearROf('tensacia') === undefined, 'tensacia: one model out to the fog (placed by hand: a cove of a few)')
  const g = nodeTreeBuild('tensacia'), pos = g.getAttribute('position') as THREE.BufferAttribute, cut = g.getAttribute('aCut') as THREE.BufferAttribute, colr = g.getAttribute('color') as THREE.BufferAttribute
  // bark = the trunk band 1.2..4.4 m within 0.9 m of the axis (no leaf, no fruit there): green-dominant, a mid jade not black
  let bN = 0, bG = 0, footR = 0; const sec = new Array(6).fill(0)
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), d = Math.hypot(pos.getX(i), pos.getZ(i))
    if (y > 1.2 && y < 4.4 && d < 0.9) { bN++; const R = colr.getX(i), G2 = colr.getY(i), B = colr.getZ(i); if (G2 > R * 1.6 && G2 > B * 1.2 && G2 > 0.05) bG++ }
    if (y < 0 && d < 1.6) { const k = Math.floor(((Math.atan2(pos.getZ(i), pos.getX(i)) / (2 * Math.PI)) + 1) * 6) % 6; sec[k] = Math.max(sec[k], d) } }
  footR = Math.min(...sec)   // the trunk foot ring (below the root skirt, which starts over the ground), its narrowest side
  ok(bN > 0 && bG / bN > 0.8, `tensacia: emerald green bark (${bG}/${bN} trunk vertices green-dominant)`)
  ok(footR >= TRUNK.tensacia && footR < TRUNK.tensacia * 2, `tensacia: trunk foot ${footR.toFixed(2)} m out (>= the walker box ${TRUNK.tensacia}, so the bump lines up with the drawn trunk)`)
  // Greenscales: the octahedron fruit, green, hanging under the limbs; a prune leaves them (they do not move)
  let fruitF = 0, fruitStill = 0
  for (let i = 0; i < pos.count; i += 3) { const y = pos.getY(i); if (y < 5.2 || y > 6.9) continue
    const R = colr.getX(i), G2 = colr.getY(i), B = colr.getZ(i); if (!(G2 > R * 1.5 && G2 > B * 2.5)) continue
    const d = Math.hypot(pos.getX(i), pos.getZ(i)); if (d < 0.6) continue
    fruitF++; if (Math.abs(pos.getY(i) - cut.getY(i)) < 1e-6 && Math.abs(pos.getX(i) - cut.getX(i)) < 1e-6) fruitStill++ }
  ok(fruitF >= 24 && fruitStill === fruitF, `tensacia: the Greenscales hang under the limbs (${fruitF} fruit faces, ${fruitStill} still when pruned)`)
  // crown hue: green/red over the leaf (upper, leaf-coloured faces) greener than the shimmeroak's, and one green (spread of hue small)
  const hues = (gg: THREE.BufferGeometry) => { const p = gg.getAttribute('position') as THREE.BufferAttribute, c = gg.getAttribute('color') as THREE.BufferAttribute, h: number[] = []
    for (let i = 0; i < p.count; i++) { if (p.getY(i) < 6) continue; const R = c.getX(i), G2 = c.getY(i), B = c.getZ(i); if (R > B * 2 && G2 > B * 1.5) h.push(Math.atan2(G2 - R, G2 - B)) } return h }
  const th = hues(g), sh = hues(nodeTreeBuild('shimmeroak')), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
  ok(th.length > 200 && mean(th) > mean(sh) + 0.15, `tensacia: crown greener than the shimmeroak's (hue ${mean(th).toFixed(2)} vs ${mean(sh).toFixed(2)})`)
  const spread = Math.max(...th) - Math.min(...th)
  ok(spread < 0.9, `tensacia: one green crown, no rainbow (leaf hue spread ${spread.toFixed(2)} rad; the Prismspine is the rainbow one)`) }
{ const n = nearROf('shimmeroak'); ok(n !== undefined && n >= 60 && n <= 100 && nearROf('goldwood') === 50 && FAR_WIDEN > 1.2 && FAR_WIDEN < 1.7, `shimmeroak near radius ${n} m (60..100), goldwood 50 m, far crown widened x${FAR_WIDEN}`) }

// the two states over time
const T = TREE_DIAL.goldwood.respawnMs
ok(depOf(0, T) === 0 && depOf(-5, T) === 0, 'whole (no timer) = full')
ok(depOf(T, T) === 0 && depOf(T - CUT_MS / 2, T) > 0.2 && depOf(T - CUT_MS / 2, T) < 0.8 && depOf(T - CUT_MS, T) === 1, 'right after a prune the crown cuts back over CUT_MS')
ok(depOf(T / 2, T) === 1, 'mid-timer: pruned')
ok(depOf(24 * 3600_000 - 1000, T) === 1 && depOf(24 * 3600_000, T) === 1, 'a Glade keeper node\'s 24 h timer (longer than the dial) reads pruned, not full')
const ramp = Math.min(REGROW_MS, T / 4)
ok(depOf(ramp / 2, T) > 0.2 && depOf(ramp / 2, T) < 0.8 && depOf(1, T) < 0.01 && depOf(ramp, T) === 1, `it regrows over the timer's last ${ramp / 1000} s, smoothly`)
let mono = true; for (let l = ramp; l > 0; l -= ramp / 50) if (depOf(l - ramp / 50, T) > depOf(l, T) + 1e-9) mono = false
ok(mono, 'the regrow only ever grows')
// the material slides by the instance's aDep (onBeforeCompile), lit live, no texture, no glow
{ const m = nodeTreeMaterial(), sh = { vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '' } as unknown as THREE.WebGLProgramParametersWithUniforms
  m.onBeforeCompile(sh, undefined as unknown as THREE.WebGLRenderer)
  ok(sh.vertexShader.includes('attribute float aDep') && sh.vertexShader.includes('mix(vec3(position), aCut, aDep)') && m.vertexColors && !m.map && m.emissive.getHex() === 0, 'material: mixes position -> aCut by aDep; vertex colour, no map, no glow') }
// the Wilds draws it: one instanced mesh for the kind (was trunk + crown = 2), the pruned amount per tree
{ const src = readFileSync(new URL('./wilds-scene.tsx', import.meta.url), 'utf8')
  ok(/hasNodeModel\(kind\)/.test(src) && /setAttribute\('aDep'/.test(src) && /depOf\(left, TREE_DIAL\[kind\]\.respawnMs\)/.test(src), 'wilds-scene: a modelled kind draws ONE instanced mesh with a per-tree aDep from the forestry timer')
  ok(/lod="near"/.test(src) && /lod="far"/.test(src) && /\(lod === 'near' && d2 > N2\) \|\| \(lod === 'far' && d2 <= N2\)/.test(src) && /hasNodeModel\(kind\) && lod !== 'far'/.test(src), 'wilds-scene: a kind with a near radius draws the model near and the trunk + crown far, never both for one tree')
  ok(/cut && lod !== 'far' \? -0\.15 : 0/.test(src), 'wilds-scene: a far pruned shimmeroak stays in colour (smaller, never washed grey)') }

{ ok(parseTreeNear('') === undefined && parseTreeNear('?a=1') === undefined && parseTreeNear('?treenear=') === undefined && parseTreeNear('?treenear=x') === undefined, '?treenear: absent / empty / junk = no override')
  ok(parseTreeNear('?treenear=120') === 120 && parseTreeNear('?a=1&treenear=95') === 95, '?treenear=N sets the near radius')
  ok(parseTreeNear('?treenear=5') === 20 && parseTreeNear('?treenear=900') === 200, '?treenear clamps to 20..200') }
// M308: goldwood near radius defaults to 50; ?goldnear=<m> overrides
{ ok(nearROf('goldwood', '') === 50 && nearROf('goldwood', '?treenear=70') === 70 && nearROf('goldwood', '?goldnear=x') === 50, 'goldwood: default near radius 50 (Alex 11-30); ?treenear overrides, junk ?goldnear keeps the default')
  ok(nearROf('goldwood', '?goldnear=60') === 60 && nearROf('goldwood', '?goldnear=5') === 20 && nearROf('goldwood', '?goldnear=x') === 50, '?goldnear=N sets goldwood\'s near radius (clamped 20..200, junk = default)')
  ok(nearROf('goldwood', '?goldnear=60&treenear=40') === 40, '?treenear overrides a ?goldnear goldwood like every near kind')
  ok(nearROf('starwillow', '?goldnear=30') === 80 && nearROf('dawnwood', '?goldnear=30') === undefined, '?goldnear touches goldwood only') }
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0)
