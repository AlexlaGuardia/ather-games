// ── BETA M272: THE FOUR GEM MINING NODES, BUILT IN CODE (the tree nodes' pattern, node-trees.ts). Alex-locked art (Magii #19767):
// /root/athernyx/assets/nodes/locked/gem-{aqual,dinloid,fuli,rhyloid}.png; the depleted look = ref-gem-depleted-stubs.png (rough ref).
//   Aqual   (kind water)  = PEARL: a wide fan of milky white points, blushed pink and sky blue, small points at the foot, on a pale
//                            sandstone slab beside a little pool.
//   Dinloid (kind earth)  = EMERALD: tall narrow green points standing up close together out of brown rubble, a small teal pool.
//   Fuli    (kind violet) = RUBY RED (as in game): one big ruby point with five small ones round its foot, in a ring of grey blocks.
//   Rhyloid (kind storm)  = DIAMOND: clear pale-blue points with fire (amber, gold) inside, packed on a dark rock mound.
// Rule (Alex): ONE MESH, TWO STATES. Depleted = every point cut to a short flat stub with a dim glow, still in colour, then it regrows.
// NEVER grey, never dead. How (as the trees): every vertex carries its FULL place (`position`) and its DEPLETED place (`aCut`), and
// the shader mixes them by the instance's 0..1 `aDep`; `aGlow` marks crystal (1) vs rock (0), so only the crystal is lit from within,
// and the glow dims (never out) as aDep rises. Flat vertex colour, no textures; same shape every load (seeded).
// node-gems.test.ts holds the budget and the two states. Counts (M272 gems, tile parse 11-29): 1083 gems over the Wilds, <= 43 inside
// the 230 m ring of any spot -> ONE model out to the fog, no near/far.
import * as THREE from 'three'
import { join, paint, rng } from './scenery-filler'
import { bakeAO } from '../shared/bake-ao'

type G = THREE.BufferGeometry
/** the four gem kinds (prospecting.ts CrystalKind ids) and their canon names */
export const GEM_KINDS = ['water', 'earth', 'violet', 'storm'] as const
export type GemKind = typeof GEM_KINDS[number]
export const GEM_NAME: Readonly<Record<GemKind, string>> = { water: 'Aqual', earth: 'Dinloid', violet: 'Fuli', storm: 'Rhyloid' }
export const isGemKind = (k: string): k is GemKind => (GEM_KINDS as readonly string[]).includes(k)
const col = (hex: string) => new THREE.Color(hex)
const LIGHT = new THREE.Vector3(-0.35, 0.85, 0.4).normalize()
const UP = new THREE.Vector3(0, 1, 0)
/** a stub's height (m at node scale 1): the depleted points stand this tall, a hair taller for a big point */
export const STUB_H = 0.24

/** each kind's emissive (the light inside) and how strong; modest: crystal glints, it does not lamp */
export const GEM_GLOW: Readonly<Record<GemKind, { glow: string; k: number }>> = {
  water: { glow: '#fff1f6', k: 0.28 }, earth: { glow: '#2ad07a', k: 0.32 }, violet: { glow: '#ff3a3a', k: 0.4 }, storm: { glow: '#a8d4ff', k: 0.3 },
}

interface Pt { at: [number, number]; h: number; r: number; tx: number; tz: number }
interface Look { dark: string; mid: string; pale: string; tints?: string[]; fire?: string[] }

/** one crystal point: a six-sided prism with a pointed top, its foot at the origin along +y, tilted, set at `at` (y 0).
 *  aCut: everything above the stub height is drawn down to it (the shoulder ring + tip become a flat, slightly narrower top),
 *  so a cut point is a flat-topped stub, never a squashed spike. A small point (h < 0.3) is cut to nothing (into its foot). */
function point(r: () => number, p: Pt, L: Look): G {
  const sides = 6, h1 = p.h * 0.76, rot = r() * Math.PI
  const ring = (rad: number, y: number) => Array.from({ length: sides }, (_, i) => { const a = rot + i / sides * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad) })
  const B = ring(p.r * 0.86, -0.12), S = ring(p.r, h1), T = new THREE.Vector3(0, p.h, 0)
  const tri: THREE.Vector3[] = []
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; tri.push(B[i], S[i], S[j], B[i], S[j], B[j], S[i], T, S[j]) }
  const g = new THREE.BufferGeometry().setFromPoints(tri)
  const tint = (k: number) => (L.tints ? col(L.tints[k % L.tints.length]) : null)
  paint(g, (c, n, k) => {
    // lit facets: dark under, mid, pale toward the light; the top facets (the tip) are the brightest (and become the cut face)
    const t = n.dot(LIGHT), top = c.y > h1 - 0.01
    let q = t < 0 ? col(L.dark).lerp(col(L.mid), 1 + t) : col(L.mid).lerp(col(L.pale), Math.min(1, t * 1.2))
    if (top) q.lerp(col(L.pale), 0.55)
    const ti = tint(k); if (ti && (k % 3 === 0)) q.lerp(ti, 0.5)
    if (L.fire && !top && k % 4 === 1 && c.y < h1 * 0.8) q.lerp(col(L.fire[(k >> 2) % L.fire.length]), 0.6)   // the fire inside (Rhyloid)
    return q.multiplyScalar(0.95 + r() * 0.1)
  })
  // place: tilt, then move to its spot; the cut is computed in the point's own frame, then placed the same way
  const place = new THREE.Matrix4().makeTranslation(p.at[0], 0, p.at[1]).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.tx, 0, p.tz)))
  const pos = g.getAttribute('position') as THREE.BufferAttribute, cut = pos.clone(), v = new THREE.Vector3()
  const small = p.h < 0.3, sh = STUB_H * (0.8 + Math.min(1.2, p.r / 0.18) * 0.35)
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k)
    if (small) v.set(v.x * 0.05, Math.min(v.y, 0) - 0.02, v.z * 0.05)   // gone into its foot
    else if (v.y > sh) { const s = v.y >= p.h - 1e-4 ? 0 : 0.82; v.set(v.x * s, sh + (v.y >= p.h - 1e-4 ? 0.015 : 0), v.z * s) }
    cut.setXYZ(k, v.x, v.y, v.z)
  }
  cut.applyMatrix4(place); pos.applyMatrix4(place)
  g.setAttribute('aCut', cut)
  g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(pos.count).fill(1), 1))
  return g
}
/** a rock of the base (not crystal: no glow, the same in both states) */
function rock(r: () => number, at: [number, number, number], size: [number, number, number], rotY: number, hex: string, pale: string, detail = 0): G {
  const g0 = new THREE.DodecahedronGeometry(1, detail), p = g0.getAttribute('position'), push = new Map<string, number>(), v = new THREE.Vector3()
  for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const id = [v.x, v.y, v.z].map(n => n.toFixed(3)).join(); let m = push.get(id); if (m === undefined) { m = 0.86 + r() * 0.24; push.set(id, m) } p.setXYZ(k, v.x * m, v.y * m, v.z * m) }
  g0.scale(...size).rotateY(rotY).translate(...at)
  return still(paint(g0, (_c, n) => col(hex).lerp(col(pale), Math.max(0, n.dot(LIGHT))).multiplyScalar(0.92 + r() * 0.12)))
}
/** a flat little pool (no glow, same in both states) */
function pool(r: () => number, at: [number, number], rad: number, sx: number, hex: string): G {
  const g = new THREE.CircleGeometry(rad, 7).rotateX(-Math.PI / 2).scale(sx, 1, 1).translate(at[0], 0.035, at[1])
  return still(paint(g, () => col(hex).multiplyScalar(0.96 + r() * 0.06)))
}
function still(g: G): G {
  g.setAttribute('aCut', (g.getAttribute('position') as THREE.BufferAttribute).clone())
  g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count), 1)); return g
}
/** a fan of points round a centre: n points, heights h0..h1 (tallest at the centre), leaning out with their distance */
function fan(r: () => number, n: number, spread: number, h0: number, h1: number, r0: number, r1: number, lean: number): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + r() * 0.4, d = spread * Math.sqrt((i + 0.4) / n), k = 1 - d / (spread || 1)
    const x = Math.cos(a) * d, z = Math.sin(a) * d
    out.push({ at: [x, z], h: h0 + (h1 - h0) * k * (0.8 + r() * 0.3), r: r0 + (r1 - r0) * k, tx: z * lean * (0.8 + r() * 0.4), tz: -x * lean * (0.8 + r() * 0.4) })
  }
  return out
}

// the looks (colours from the locked sheets)
const LOOK: Readonly<Record<GemKind, Look>> = {
  water: { dark: '#b9b2c4', mid: '#ece8ee', pale: '#ffffff', tints: ['#f7bfd8', '#bfdcff', '#f9e6c8'] },   // pearl: milky white, pink / blue blush
  earth: { dark: '#0a4a2a', mid: '#18934f', pale: '#78eba0' },                                            // emerald
  violet: { dark: '#6e0716', mid: '#c41a30', pale: '#ff6a48' },                                           // ruby red, orange-hot facets
  storm: { dark: '#4a78c4', mid: '#94c0f2', pale: '#e6f3ff', fire: ['#ffb43c', '#ff7a2a', '#ffe070'] },     // diamond: clear blue, fire inside
}

function aqual(): G {
  const r = rng(19767 + 101), L = LOOK.water, parts: G[] = []
  // the slab: a wide pale sandstone block, a couple of loose rocks on its rim
  parts.push(rock(r, [0, -0.04, 0], [0.9, 0.1, 0.72], 0.3, '#d2c2a4', '#f4e8d0', 0))
  parts.push(rock(r, [0.78, 0.08, 0.35], [0.24, 0.18, 0.2], 1.1, '#8c7f72', '#bdb0a0'), rock(r, [-0.7, 0.06, 0.45], [0.18, 0.12, 0.16], 0.4, '#8c7f72', '#bdb0a0'))
  parts.push(pool(r, [-0.3, 0.62], 0.26, 1.5, '#8cc8ec'))
  // the fan: the big points wide and leaning out, then a skirt of small ones at the foot (they go into the foot when worked)
  for (const p of fan(r, 9, 0.42, 0.55, 1.3, 0.1, 0.17, 0.75)) parts.push(point(r, { ...p, at: [p.at[0] + 0.05, p.at[1] - 0.12] }, L))
  for (let i = 0; i < 5; i++) { const a = -0.6 + i * 0.45 + r() * 0.2; parts.push(point(r, { at: [Math.cos(a) * 0.5, Math.sin(a) * 0.38 + 0.1], h: 0.18 + r() * 0.08, r: 0.06, tx: Math.sin(a) * 0.5, tz: -Math.cos(a) * 0.5 }, L)) }
  return lift(join(parts), 0.05)   // on the slab
}
function dinloid(): G {
  const r = rng(19767 + 102), L = LOOK.earth, parts: G[] = []
  // brown rubble round the foot, a small teal pool in front
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + r() * 0.4, d = 0.42 + r() * 0.1; parts.push(rock(r, [Math.cos(a) * d, 0.0, Math.sin(a) * d], [0.19 + r() * 0.07, 0.13 + r() * 0.04, 0.17 + r() * 0.06], r() * 3, '#6e5238', '#a68562')) }
  parts.push(pool(r, [0.15, 0.62], 0.2, 1.3, '#4fc0a8'))
  // tall narrow points standing up close together (little lean)
  for (const p of fan(r, 8, 0.24, 0.7, 1.7, 0.09, 0.15, 0.55)) parts.push(point(r, p, L))
  return join(parts)
}
function fuli(): G {
  const r = rng(19767 + 103), L = LOOK.violet, parts: G[] = []
  // the ring of grey blocks (petals) round the foot
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3, d = 0.5; parts.push(rock(r, [Math.cos(a) * d, 0.0, Math.sin(a) * d], [0.25, 0.15, 0.21], -a, '#7f7a74', '#c9c3ba')) }
  // the one big ruby point, then five small ones round its foot, leaning out
  parts.push(point(r, { at: [0, 0], h: 1.5, r: 0.3, tx: 0.04, tz: -0.05 }, L))
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.9 + r() * 0.3, d = 0.24 + r() * 0.05; parts.push(point(r, { at: [Math.cos(a) * d, Math.sin(a) * d], h: 0.42 + r() * 0.3, r: 0.09 + r() * 0.03, tx: Math.sin(a) * 0.45, tz: -Math.cos(a) * 0.45 }, L)) }
  return join(parts)
}
function rhyloid(): G {
  const r = rng(19767 + 104), L = LOOK.storm, parts: G[] = []
  // the dark rock mound (a big low rock and three smaller ones), a few tufts left out (no plants: they are scenery's)
  parts.push(rock(r, [0, 0.0, 0], [0.62, 0.22, 0.55], 0.5, '#625b55', '#a49c92', 0))
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.7, d = 0.55; parts.push(rock(r, [Math.cos(a) * d, 0.04, Math.sin(a) * d], [0.2, 0.14, 0.18], r() * 3, '#625b55', '#a49c92')) }
  // the cluster packed on the mound's top
  for (const p of fan(r, 8, 0.28, 0.6, 1.25, 0.1, 0.16, 0.6)) parts.push(point(r, { ...p, at: [p.at[0], p.at[1]] }, L))
  return lift(join(parts), 0.1)   // the cluster stands ON the mound (out of its top)
}
/** stand the crystal (aGlow 1) on its base: lift it by dy in both states */
function lift(g: G, dy: number): G {
  const pos = g.getAttribute('position') as THREE.BufferAttribute, cut = g.getAttribute('aCut') as THREE.BufferAttribute, gl = g.getAttribute('aGlow')
  for (let k = 0; k < pos.count; k++) if (gl.getX(k) > 0.5) { pos.setY(k, pos.getY(k) + dy); cut.setY(k, cut.getY(k) + dy) }
  g.computeBoundingBox(); g.computeBoundingSphere(); return g
}

const MAKE: Readonly<Record<GemKind, () => G>> = { water: aqual, earth: dinloid, violet: fuli, storm: rhyloid }
const made = new Map<GemKind, G>()
/** one geometry per gem kind, built once and shared (a view that adds an instanced attribute CLONES it; never dispose this one) */
/** M286 s2: the baked contact shade on the ROCK base only (the crystal, aGlow 1, keeps its colour: never grey, never dimmed) */
export const NODE_GEM_AO = { radius: 0.22, under: 0.25 } as const
const built = (kind: GemKind): G => { const g = MAKE[kind](), gl = g.getAttribute('aGlow'); return bakeAO(g, { ...NODE_GEM_AO, skip: i => gl.getX(i) > 0.5 }) }
export function nodeGemGeometry(kind: GemKind): G { let g = made.get(kind); if (!g) { g = built(kind); made.set(kind, g) } return g }
/** a fresh build (tests: the same shape every time) */
export const nodeGemBuild = (kind: GemKind): G => built(kind)

/** the material for a gem kind: flat vertex colour, lit live; slides each vertex from `position` to `aCut` by the instance's `aDep`;
 *  the kind's emissive lights only the crystal (aGlow) and dims to DIM_GLOW of itself when fully worked (never out). */
export const DIM_GLOW = 0.4
export function nodeGemMaterial(kind: GemKind): THREE.MeshLambertMaterial {
  const G0 = GEM_GLOW[kind]
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: col(G0.glow), emissiveIntensity: G0.k })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aCut;\nattribute float aDep;\nattribute float aGlow;\nvarying float vGemLit;')
      .replace('#include <begin_vertex>', `vec3 transformed = mix(vec3(position), aCut, aDep);\nvGemLit = aGlow * (1.0 - ${(1 - DIM_GLOW).toFixed(3)} * aDep);`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGemLit;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vGemLit;')
  }
  m.customProgramCacheKey = () => 'node-gem-dep'
  return m
}
