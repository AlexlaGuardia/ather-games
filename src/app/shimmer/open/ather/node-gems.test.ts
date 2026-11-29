// BETA M272: the four gem mining node models (node-gems.ts). Run: npx tsx src/app/shimmer/open/ather/node-gems.test.ts
import { readFileSync } from 'fs'
import * as THREE from 'three'
import { GEM_KINDS, GEM_NAME, GEM_GLOW, isGemKind, nodeGemBuild, nodeGemGeometry, nodeGemMaterial, STUB_H, DIM_GLOW } from './node-gems'
import { depOf } from './node-trees'
import { crystalDial } from './prospecting'
import { OPEN_ITEMS } from '../shared/inventory'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

ok(GEM_KINDS.join() === 'water,earth,violet,storm' && GEM_KINDS.every(isGemKind) && !isGemKind('raw') && !isGemKind('egg') && !isGemKind('ather'), 'the four gems (water, earth, violet, storm) and only them')
// the names are the game's own (inventory.ts: the bag stones), not new ones
ok(GEM_KINDS.every(k => OPEN_ITEMS[`${k}_crystal`]?.name === GEM_NAME[k]), `names match the bag: ${GEM_KINDS.map(k => GEM_NAME[k]).join(', ')}`)

const hsl = (r: number, g: number, b: number) => new THREE.Color(r, g, b).getHSL({ h: 0, s: 0, l: 0 })
for (const kind of GEM_KINDS) {
  const g = nodeGemBuild(kind), again = nodeGemBuild(kind)
  const pos = g.getAttribute('position') as THREE.BufferAttribute, cut = g.getAttribute('aCut') as THREE.BufferAttribute, glow = g.getAttribute('aGlow') as THREE.BufferAttribute, colr = g.getAttribute('color') as THREE.BufferAttribute
  const tris = pos.count / 3
  // <= 43 gems inside the 230 m ring of any spot (tile parse 11-29): one model out to the fog; 500 tris x 43 = 21.5k at worst
  ok(tris <= 500 && tris >= 150, `${kind}: ${tris} triangles (150..500, both states in the one mesh)`)
  ok(!!cut && !!glow && !!colr && cut.count === pos.count && glow.count === pos.count && [pos, cut].every(a => Array.from(a.array).every(Number.isFinite)), `${kind}: one mesh, two states (full + depleted place per vertex), glow mask, coloured`)
  ok(Array.from(again.getAttribute('position').array).join() === Array.from(pos.array).join() && Array.from(again.getAttribute('aCut').array).join() === Array.from(cut.array).join(), `${kind}: the same shape every build`)
  ok(nodeGemGeometry(kind) === nodeGemGeometry(kind), `${kind}: one shared geometry`)
  // the crystal (aGlow 1) and its rock (aGlow 0)
  let cTop = 0, cutTop = 0, rockTop = 0, rockMoved = 0, crystalV = 0, rockV = 0
  const cr: number[] = [], cg: number[] = [], cb: number[] = []
  for (let k = 0; k < pos.count; k++) {
    if (glow.getX(k) > 0.5) { crystalV++; cTop = Math.max(cTop, pos.getY(k)); cutTop = Math.max(cutTop, cut.getY(k)); cr.push(colr.getX(k)); cg.push(colr.getY(k)); cb.push(colr.getZ(k)) }
    else { rockV++; rockTop = Math.max(rockTop, pos.getY(k)); rockMoved = Math.max(rockMoved, Math.hypot(pos.getX(k) - cut.getX(k), pos.getY(k) - cut.getY(k), pos.getZ(k) - cut.getZ(k))) }
  }
  ok(crystalV > 0 && rockV > 0, `${kind}: crystal on a rock base (${crystalV} crystal / ${rockV} base vertices)`)
  // FULL: a node a keeper notices (the old cluster stood ~1.25 m): 0.9 .. 2 m at node scale 1
  ok(cTop > 0.9 && cTop < 2, `${kind}: full stands ${cTop.toFixed(2)} m`)
  // DEPLETED: cut to short stubs: no higher than its base's top + a stub, and well under a third of full; the base never moves
  ok(cutTop < cTop * 0.35 && cutTop <= rockTop + STUB_H * 1.6 && cutTop > 0.08, `${kind}: depleted stubs top out at ${cutTop.toFixed(2)} m (full ${cTop.toFixed(2)}, base ${rockTop.toFixed(2)})`)
  ok(rockMoved < 1e-6, `${kind}: the rock base is the same in both states`)
  // NEVER grey: the crystal keeps its colour (the same vertex colours in both states, and they read as the gem)
  const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length, R = avg(cr), Gc = avg(cg), B = avg(cb), H = hsl(R, Gc, B)
  if (kind === 'violet') ok(R > 2.5 * Gc && R > 2.5 * B && H.s > 0.5, `Fuli reads RUBY RED (rgb ${[R, Gc, B].map(x => x.toFixed(2))}, sat ${H.s.toFixed(2)})`)
  if (kind === 'earth') ok(Gc > 1.6 * R && Gc > 1.3 * B && H.s > 0.4, `Dinloid reads EMERALD (rgb ${[R, Gc, B].map(x => x.toFixed(2))})`)
  if (kind === 'water') ok(Math.min(R, Gc, B) > 0.5 && H.s < 0.6, `Aqual reads PEARL (milky light, low sat: rgb ${[R, Gc, B].map(x => x.toFixed(2))})`)
  if (kind === 'storm') {
    const warm = cr.filter((r, i) => r > cb[i] * 1.3).length / cr.length
    ok(B > R && B > 0.4 && warm > 0.04 && warm < 0.35, `Rhyloid reads DIAMOND: clear blue (rgb ${[R, Gc, B].map(x => x.toFixed(2))}) with fire inside (${(warm * 100).toFixed(0)}% warm faces)`)
  }
  ok(GEM_GLOW[kind].k > 0 && GEM_GLOW[kind].k <= 0.45, `${kind}: modest light inside (emissive ${GEM_GLOW[kind].k})`)
}

// the shader: slides position -> aCut by aDep; lights ONLY the crystal, dimmed (never out) when worked
const m = nodeGemMaterial('violet'), sh = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms
m.onBeforeCompile(sh, undefined as unknown as THREE.WebGLRenderer)
ok(sh.vertexShader.includes('mix(vec3(position), aCut, aDep)') && sh.vertexShader.includes('attribute float aDep') && !sh.vertexShader.includes('#include <begin_vertex>'), 'material: each vertex slides full -> depleted by the instance aDep')
ok(/totalEmissiveRadiance \*= vGemLit/.test(sh.fragmentShader) && /vGemLit = aGlow \* \(1\.0 - 0\.600 \* aDep\)/.test(sh.vertexShader), 'material: the glow is the crystal\'s only (aGlow), dimming to 0.4 when depleted')
ok(DIM_GLOW > 0.2 && DIM_GLOW < 0.7, `a depleted gem keeps a dim glow (${DIM_GLOW} of full, never out)`)
ok(m.vertexColors && m.flatShading && !m.map && !m.transparent, 'material: flat vertex colour, no texture')

// the two states over time (the tree nodes' depOf over the gem's own reset)
const T = crystalDial('violet').respawnMs
ok(T > 60_000, `Fuli resets in ${Math.round(T / 60000)} min`)
ok(depOf(0, T) === 0 && depOf(T - 100, T) < 0.2 && depOf(T - 2000, T) === 1 && depOf(T / 2, T) === 1, 'a mined gem cuts back to stubs right after (0.7 s) and stays cut')
ok(depOf(1000, T) < 0.1 && depOf(15_000, T) > 0.3 && depOf(15_000, T) < 0.7, 'and regrows smoothly over the timer\'s last 30 s')

// wired: the Wilds' crystal view draws the four gems with the model (and no crag foot under them)
const view = readFileSync(new URL('./crystal-nodes.tsx', import.meta.url), 'utf8')
ok(/<GemMesh key=\{k\}/.test(view) && /!isGemKind\(k\)\)\.map/.test(view) && /!isGemKind\(c\.kind\)\), \[near\]/.test(view), 'crystal-nodes: gems draw as GemMesh, the old cluster + foot skip them')
ok(/depOf\(left, total\)/.test(view) && /crystalDial\(kind\)\.respawnMs/.test(view), 'crystal-nodes: a gem\'s depleted amount follows its own reset timer')

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0)
