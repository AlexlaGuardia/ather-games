// ── BETA M272: THE PRUNING TREE NODES, BUILT IN CODE. First: GOLDWOOD (Alex-locked art: /root/athernyx/assets/nodes/locked/goldwood.png,
// Magii #19767). Rule (Alex): ONE MESH, TWO STATES. The depleted state lives in the model: a pruned tree thins to a smaller crown with
// cut ends and buds, alive and in colour, NEVER bare or grey (grey is the greying, a different canon thing), then grows back to full.
// How: every vertex carries its FULL place (`position`) and its PRUNED place (`aCut`); the scene's shader mixes them by a per-tree 0..1
// (`aDep`, instanced), so the whole kind stays ONE draw call however many stand, and a regrow is a smooth slide between the two.
// Flat vertex colour, lit live, no texture (canon game/vault.md art-medium law). Same shape every load (seeded).
// node-trees.test.ts holds the budget (nodes are many: ~250 goldwoods inside the 230 m draw ring) and the two states' sizes.
import * as THREE from 'three'
import { join, paint, rng } from './scenery-filler'

type G = THREE.BufferGeometry
type V = [number, number, number]
const col = (hex: string) => new THREE.Color(hex)
const UP = new THREE.Vector3(0, 1, 0)
const LIGHT = new THREE.Vector3(-0.35, 0.85, 0.4).normalize()
const I = new THREE.Matrix4()

/** the reference tree the model is built at (a mid goldwood: crownOf gives trunk 2.8, crown 2.4 .. 2.4 + 2 hh, radius r) */
export const GOLD_REF = { tall: 8, r: 2 } as const
/** a tree's own size from the reference: x/z by its radius, y by its overall height (crownOf's numbers, so the aim still fits) */
export function goldScale(t: { tall: number; r: number }): { sx: number; sy: number } {
  const top = (tall: number) => 2.4 + 2 * tall * 0.3
  return { sx: t.r / GOLD_REF.r, sy: top(t.tall) / top(GOLD_REF.tall) }
}

/** M272 shimmeroak: each modelled kind's reference size (the size its model is built at; crownOf's generic branch for both) */
export const NODE_REF: Readonly<Record<string, { tall: number; r: number }>> = { goldwood: GOLD_REF, shimmeroak: { tall: 9, r: 2.6 } }
/** a tree's own scale for its kind's model (crownOf's numbers against the kind's reference) */
export function nodeScale(kind: string, t: { tall: number; r: number }): { sx: number; sy: number } {
  const R = NODE_REF[kind] ?? GOLD_REF, top = (tall: number) => 2.4 + 2 * tall * 0.3
  return { sx: t.r / R.r, sy: top(t.tall) / top(R.tall) }
}
/** NEAR / FAR (M272 shimmeroak: ~13k per Wilds tile, 26x goldwood): a kind listed here draws its model only inside this many metres of
 *  the keeper and the old trunk + crown (60 tris, the model's colours) beyond. A kind not listed draws the model out to the fog. */
export const NODE_NEAR_R: Readonly<Record<string, number>> = { shimmeroak: 55 }
export const nearROf = (kind: string): number | undefined => NODE_NEAR_R[kind]
/** the FAR crown is crownOf's ellipsoid widened to the model's own spread (the model's crown is ~1.45x crownOf's r), so the swap at NEAR_R
 *  keeps the silhouette */
export const FAR_WIDEN = 1.45

/** a piece: painted once at its base shape, then placed FULL by `full` and PRUNED by `cut` (same vertices, so one topology) */
function piece(g: G, full: THREE.Matrix4 = I, cut: THREE.Matrix4 = full): G {
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  const a = pos.clone(); a.applyMatrix4(cut)
  pos.applyMatrix4(full)
  g.setAttribute('aCut', a); return g
}
/** a tapered limb a -> b (open ends), a hair longer so joints never gap */
function limb(a: V, b: V, r0: number, r1: number, sides: number): G {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), len = d.length() * 1.06
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1, true).translate(0, len / 2 - len * 0.03, 0)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); return g.translate(A.x, A.y, A.z)
}
/** a jittered low ball (each shared point pushed once, so no cracks) */
function lump(r: () => number, rad: number, jit: number, sy: number): G {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.getAttribute('position'), push = new Map<string, number>(), v = new THREE.Vector3()
  for (let k = 0; k < p.count; k++) {
    v.fromBufferAttribute(p, k); const id = [v.x, v.y, v.z].map(n => n.toFixed(3)).join()
    let m = push.get(id); if (m === undefined) { m = 1 - jit + r() * jit * 2; push.set(id, m) }
    p.setXYZ(k, v.x * m * rad, v.y * m * rad * sy, v.z * m * rad)
  }
  return g
}
const shade = (r: () => number, dark: string, mid: string, pale: string) => {
  const D = col(dark), M = col(mid), P = col(pale)
  return (_c: THREE.Vector3, n: THREE.Vector3) => { const t = n.dot(LIGHT), q = t < 0 ? D.clone().lerp(M, 1 + t) : M.clone().lerp(P, t * t); return q.multiplyScalar(0.94 + r() * 0.12) }
}
/** scale about a point, then move by d */
const about = (at: V, s: number, d: V = [0, 0, 0], sy = s) =>
  new THREE.Matrix4().makeTranslation(at[0] + d[0], at[1] + d[1], at[2] + d[2]).multiply(new THREE.Matrix4().makeScale(s, sy, s)).multiply(new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]))

// ── GOLDWOOD: a stout grey-brown trunk on flared roots that forks into four limbs, under a broad round crown of warm gold leaf clumps,
//    deeper amber underneath and bright yellow on top. PRUNED: the outer clumps are cut back to small gold buds at the limb ends, each
//    limb shows a pale cut face, and what is left of the crown is a smaller gold heart. Still gold, still alive.
const G_BARK = '#6c6156', G_BARK_PALE = '#a3968a', G_CUT = '#ecd9a4', G_CUT_RING = '#b89a62'
const G_DARK = '#c8800f', G_MID = '#f0b81c', G_PALE = '#ffe766'
/** the four limbs: from the fork to the tip (the tip is where an outer clump sits, and where the cut face shows when pruned) */
const G_LIMBS: { tip: V }[] = [{ tip: [2.05, 3.85, 0.4] }, { tip: [-1.95, 3.75, 0.55] }, { tip: [0.35, 4.0, 2.0] }, { tip: [-0.4, 4.1, -1.9] }]
const FORK: V = [0.02, 2.45, 0.02]
function goldwood(): G {
  const r = rng(19767)
  const bark = (g: G) => paint(g, (c, n) => { const t = Math.max(0, Math.min(1, 0.42 + n.dot(LIGHT) * 0.6)), stripe = 0.5 + 0.5 * Math.sin(Math.atan2(c.z, c.x) * 4 + c.y * 1.7)
    return col(G_BARK).lerp(col(G_BARK_PALE), t * (0.65 + stripe * 0.35)).multiplyScalar(0.93 + r() * 0.14) })
  const parts: G[] = []
  // the trunk: two tapering lengths with a lean, then the fork
  const trunk: V[] = [[0, -0.25, 0], [0.08, 1.35, -0.04], FORK]
  for (let i = 0; i < 2; i++) parts.push(piece(bark(limb(trunk[i], trunk[i + 1], i ? 0.46 : 0.62, i ? 0.34 : 0.46, 6))))
  // roots: six flared cones lying out from the foot
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + 0.3 + r() * 0.4, l = 1.25 + r() * 0.5
    parts.push(piece(bark(new THREE.ConeGeometry(0.28 + r() * 0.08, l, 4).rotateZ(Math.PI / 2 - 0.2).translate(-l / 2 + 0.15, 0.04, 0).rotateY(a))))
  }
  // the four limbs, fork -> a bend -> the tip; each tip gets a cut face (hidden in its clump when full, shown when pruned)
  const cap = new THREE.Vector3()
  for (const { tip } of G_LIMBS) {
    const mid: V = [FORK[0] + (tip[0] - FORK[0]) * 0.45, FORK[1] + (tip[1] - FORK[1]) * 0.62, FORK[2] + (tip[2] - FORK[2]) * 0.45]
    parts.push(piece(bark(limb(FORK, mid, 0.26, 0.18, 5))), piece(bark(limb(mid, tip, 0.18, 0.13, 5))))
    // the cut face: a short pale disc square to the limb at its end, rings darker round the rim
    const d = new THREE.Vector3(...tip).sub(new THREE.Vector3(...mid)).normalize()
    cap.set(...tip).addScaledVector(d, 0.02)
    const disc = paint(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 6, 1, false), (c, n) => Math.abs(n.y) > 0.9 ? col(G_CUT).multiplyScalar(0.96 + r() * 0.06) : col(G_CUT_RING))
    disc.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)).translate(cap.x, cap.y, cap.z)
    parts.push(piece(disc, about([cap.x, cap.y, cap.z], 0.001), I))   // FULL: shrunk to a point inside the clump; PRUNED: the cut face
  }
  // the crown. The HEART (three big clumps over the fork) shrinks and settles a little when pruned; the OUTER clumps (one per limb tip,
  // a ring between them, the cap on top) are cut back to small buds: the limb-tip ones onto their tip, the rest into the heart.
  const leaf = shade(r, G_DARK, G_MID, G_PALE)
  const heart: { at: V; r: number }[] = [{ at: [0.15, 4.75, 0.1], r: 1.55 }, { at: [-0.6, 4.4, -0.4], r: 1.35 }, { at: [0.55, 4.35, -0.5], r: 1.3 }]
  for (const h of heart) parts.push(piece(paint(lump(r, h.r, 0.12, 0.85).translate(...h.at), leaf), I, about(h.at, 0.8, [0, -0.35, 0])))
  for (const { tip } of G_LIMBS) {
    const at: V = [tip[0] * 1.08, tip[1] + 0.3, tip[2] * 1.08]
    // the bud: on the top of the limb a little short of its end, so the cut face at the end stays in view
    const bud: V = [FORK[0] + (tip[0] - FORK[0]) * 0.78, FORK[1] + (tip[1] - FORK[1]) * 0.86 + 0.2, FORK[2] + (tip[2] - FORK[2]) * 0.78]
    parts.push(piece(paint(lump(r, 1.15 + r() * 0.2, 0.14, 0.82).translate(...at), leaf), I, about(at, 0.28, [bud[0] - at[0], bud[1] - at[1], bud[2] - at[2]])))
  }
  const ring: { at: V; r: number }[] = [
    { at: [1.55, 5.35, -1.3], r: 1.2 }, { at: [-1.6, 5.25, 1.35], r: 1.15 }, { at: [1.6, 5.15, 1.5], r: 1.1 }, { at: [-1.5, 5.4, -1.4], r: 1.15 },
    { at: [2.15, 4.55, -0.9], r: 0.95 }, { at: [-2.1, 4.45, -0.6], r: 0.95 }, { at: [0.05, 6.15, 0.0], r: 1.3 },
  ]
  for (const o of ring) parts.push(piece(paint(lump(r, o.r, 0.14, 0.82).translate(...o.at), leaf), I, about(o.at, 0.16, [-o.at[0] * 0.55, -1.2, -o.at[2] * 0.55])))
  return join(parts)
}

// ── SHIMMEROAK (locked art: /root/athernyx/assets/nodes/locked/shimmeroak.png): a thick red-brown trunk on spread roots, forking low into
//    five spreading limbs under a broad dome of puffy yellow-green leaf clumps, deep green underneath and sunny lime on top. PRUNED (the
//    ref-shimmeroak-pruned sheet): the dome opens up, the outer clumps cut back to small green buds on the limbs, a pale cut face at each
//    limb end, a smaller green heart left on top. Still green, still alive. Budget: ~13k per Wilds tile, so <= 400 tris (near only).
const S_BARK = '#5c3b26', S_BARK_PALE = '#a07452', S_CUT = '#ead6ab'
const S_DARK = '#44731e', S_MID = '#9cc232', S_PALE = '#eef06a'
const S_FORK: V = [0.05, 3.0, 0.0]
const S_LIMBS: { tip: V }[] = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * Math.PI * 2 + 0.35 + (i % 2) * 0.18, h = 2.45 + (i % 3) * 0.12
  return { tip: [Math.cos(a) * h, 4.55 + ((i * 7) % 3) * 0.18, Math.sin(a) * h] as V } })
function shimmeroak(): G {
  const r = rng(19767 + 2)
  const bark = (g: G) => paint(g, (c, n) => { const t = Math.max(0, Math.min(1, 0.4 + n.dot(LIGHT) * 0.6)), stripe = 0.5 + 0.5 * Math.sin(Math.atan2(c.z, c.x) * 5 + c.y * 2.3)
    return col(S_BARK).lerp(col(S_BARK_PALE), t * (0.55 + stripe * 0.45)).multiplyScalar(0.92 + r() * 0.16) })
  const parts: G[] = []
  const trunk: V[] = [[0, -0.25, 0], [0.1, 1.6, -0.06], S_FORK]
  for (let i = 0; i < 2; i++) parts.push(piece(bark(limb(trunk[i], trunk[i + 1], i ? 0.56 : 0.78, i ? 0.42 : 0.56, 6))))
  for (let k = 0; k < 5; k++) {   // roots: five open flared cones
    const a = k / 5 * Math.PI * 2 + r() * 0.5, l = 1.4 + r() * 0.5
    parts.push(piece(bark(new THREE.ConeGeometry(0.34 + r() * 0.08, l, 4, 1, true).rotateZ(Math.PI / 2 - 0.22).translate(-l / 2 + 0.2, 0.05, 0).rotateY(a))))
  }
  const cap = new THREE.Vector3()
  for (const { tip } of S_LIMBS) {
    const mid: V = [S_FORK[0] + (tip[0] - S_FORK[0]) * 0.45, S_FORK[1] + (tip[1] - S_FORK[1]) * 0.7, S_FORK[2] + (tip[2] - S_FORK[2]) * 0.45]
    parts.push(piece(bark(limb(S_FORK, mid, 0.3, 0.2, 4))), piece(bark(limb(mid, tip, 0.2, 0.14, 4))))
    // the cut face: a pale five-sided disc square to the limb end (a point inside the clump when full)
    const d = new THREE.Vector3(...tip).sub(new THREE.Vector3(...mid)).normalize()
    cap.set(...tip).addScaledVector(d, 0.04)
    const disc = paint(new THREE.CircleGeometry(0.17, 5).rotateX(-Math.PI / 2), () => col(S_CUT).multiplyScalar(0.95 + r() * 0.08))
    disc.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)).translate(cap.x, cap.y, cap.z)
    parts.push(piece(disc, about([cap.x, cap.y, cap.z], 0.001), I))
  }
  const leaf = shade(r, S_DARK, S_MID, S_PALE)
  // the heart (over the fork): shrinks and settles when pruned
  const heart: { at: V; r: number }[] = [{ at: [0.1, 6.7, 0.05], r: 1.65 }, { at: [-0.75, 5.75, -0.5], r: 1.45 }, { at: [0.7, 5.7, 0.55], r: 1.45 }]
  for (const h of heart) parts.push(piece(paint(lump(r, h.r, 0.13, 0.82).translate(...h.at), leaf), I, about(h.at, 0.72, [0, -0.85, 0])))
  // the outer clumps at the limb tips: cut back to small buds a little short of the cut face
  for (const { tip } of S_LIMBS) {
    const at: V = [tip[0] * 1.08, tip[1] + 0.45, tip[2] * 1.08]
    const bud: V = [S_FORK[0] + (tip[0] - S_FORK[0]) * 0.74, S_FORK[1] + (tip[1] - S_FORK[1]) * 0.8 + 0.22, S_FORK[2] + (tip[2] - S_FORK[2]) * 0.74]
    parts.push(piece(paint(lump(r, 1.3 + r() * 0.2, 0.14, 0.8).translate(...at), leaf), I, about(at, 0.26, [bud[0] - at[0], bud[1] - at[1], bud[2] - at[2]])))
  }
  // the upper ring between the tips: folded into the heart
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + 0.8, at: V = [Math.cos(a) * 1.75, 6.4 + (i % 2) * 0.25, Math.sin(a) * 1.75]
    parts.push(piece(paint(lump(r, 1.2, 0.14, 0.8).translate(...at), leaf), I, about(at, 0.16, [-at[0] * 0.6, -1.4, -at[2] * 0.6])))
  }
  return join(parts)
}

const MAKE: Readonly<Record<string, () => G>> = { goldwood, shimmeroak }
/** the limbs (one cut face each) per modelled kind (tests) */
export const NODE_LIMBS: Readonly<Record<string, number>> = { goldwood: G_LIMBS.length, shimmeroak: S_LIMBS.length }
/** the tree kinds drawn as a model (the others still draw wilds-scene's trunk + crown) */
export const NODE_TREE_MODELS = Object.keys(MAKE)
export const hasNodeModel = (kind: string) => kind in MAKE
const made = new Map<string, G>()
/** one geometry per kind, built once and shared (a view that adds an instanced attribute CLONES it; never dispose this one) */
export function nodeTreeGeometry(kind: string): G { const f = MAKE[kind]; if (!f) throw new Error(`no node tree ${kind}`); let g = made.get(kind); if (!g) { g = f(); made.set(kind, g) } return g }
/** a fresh build (tests: the same shape every time) */
export const nodeTreeBuild = (kind: string): G => { const f = MAKE[kind]; if (!f) throw new Error(`no node tree ${kind}`); return f() }

// ── the two states over time (pure: forestry.ts keeps the timers, the scene reads this) ─────────────────────────────────────────────
/** the cut-back takes this long right after a prune (the crown visibly thins) */
export const CUT_MS = 700
/** a regrow slides back to full over the LAST part of the timer: this long, or a quarter of it for a short timer */
export const REGROW_MS = 30_000
/** 0 = full, 1 = pruned. `left` = ms until regrown (0 = whole), `total` = the kind's dial regrow time (a longer timer reads as cut). */
export function depOf(left: number, total: number): number {
  if (!(left > 0)) return 0
  const since = total - left, ramp = Math.min(REGROW_MS, total / 4)
  const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
  // a timer LONGER than the kind's dial (a Glade keeper node's 24 h, keeper-nodes.ts) has no known prune moment: already cut back
  return Math.min(since < 0 ? 1 : smooth(since / CUT_MS), smooth(left / ramp))
}

/** the material for a node-tree kind: the filler's flat vertex-colour Lambert, taught to slide each vertex from `position` to `aCut`
 *  by the instance's `aDep`. One per mesh is fine (same program, cached by three). */
export function nodeTreeMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aCut;\nattribute float aDep;')
      .replace('#include <begin_vertex>', 'vec3 transformed = mix(vec3(position), aCut, aDep);')
  }
  m.customProgramCacheKey = () => 'node-tree-dep'
  return m
}
