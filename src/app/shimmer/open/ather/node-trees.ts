// ── BETA M272: THE PRUNING TREE NODES, BUILT IN CODE. First: GOLDWOOD (Alex-locked art: /root/athernyx/assets/nodes/locked/goldwood.png,
// Magii #19767). Rule (Alex): ONE MESH, TWO STATES. The depleted state lives in the model: a pruned tree thins to a smaller crown with
// cut ends and buds, alive and in colour, NEVER bare or grey (grey is the greying, a different canon thing), then grows back to full.
// How: every vertex carries its FULL place (`position`) and its PRUNED place (`aCut`); the scene's shader mixes them by a per-tree 0..1
// (`aDep`, instanced), so the whole kind stays ONE draw call however many stand, and a regrow is a smooth slide between the two.
// Flat vertex colour, lit live, no texture (canon game/vault.md art-medium law). Same shape every load (seeded).
// node-trees.test.ts holds the budget (nodes are many: ~250 goldwoods inside the 230 m draw ring) and the two states' sizes.
import * as THREE from 'three'
import { join, paint, rng } from './scenery-filler'
import { crownOf, type TreeKind } from './forestry'
import { bakeAO } from '../shared/bake-ao'
import { levers } from '../shared/quality'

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
export const NODE_REF: Readonly<Record<string, { tall: number; r: number }>> = { goldwood: GOLD_REF, shimmeroak: { tall: 9, r: 2.6 }, starwillow: { tall: 7.1, r: 2.1 }, dawnwood: { tall: 11.6, r: 3.4 }, tensacia: { tall: 10.5, r: 3.08 } }   // tensacia: every placed node is glade-nodes nodeTree (7.5 x 1.4, 2.2 x 1.4)
/** a tree's own scale for its kind's model (crownOf's numbers against the kind's reference; the starwillow's crown has its own law there) */
export function nodeScale(kind: string, t: { tall: number; r: number }): { sx: number; sy: number } {
  const R = NODE_REF[kind] ?? GOLD_REF, k = (kind in NODE_REF ? kind : 'goldwood') as TreeKind
  const top = (tall: number) => { const c = crownOf({ y: 0, tall, r: 1, kind: k }); return c.cy + c.hh }
  return { sx: t.r / R.r, sy: top(t.tall) / top(R.tall) }
}
/** NEAR / FAR (M272 shimmeroak: ~13k per Wilds tile, 26x goldwood): a kind listed here draws its model only inside this many metres of
 *  the keeper and the old trunk + crown (60 tris, the model's colours) beyond. A kind not listed draws the model out to the fog. */
/** M308: goldwood's near radius (Alex 11-30 tried ?goldnear=50: "the 50m looks good"); ?goldnear=<m> still overrides */
export const GOLD_NEAR_DEFAULT = 50
export const NODE_NEAR_R: Readonly<Record<string, number>> = { shimmeroak: 80, starwillow: 80, goldwood: GOLD_NEAR_DEFAULT }   // starwillow: up to ~425 inside the draw ring
/** `?treenear=<metres>` (clamped 20..200) overrides every kind's near radius, read from the page URL by nearROf (wilds-scene calls it per kind). */
export const NEAR_OVERRIDE_MIN = 20, NEAR_OVERRIDE_MAX = 200
export const parseTreeNear = (search: string): number | undefined => {
  const m = /[?&]treenear=([^&]*)/.exec(search); if (!m) return undefined
  const v = Number(m[1]); return Number.isFinite(v) && m[1] !== '' ? Math.min(NEAR_OVERRIDE_MAX, Math.max(NEAR_OVERRIDE_MIN, v)) : undefined
}
/** M308 (the Springs view over the 400k tris budget): goldwood draws its 528-tri model out to the fog, ~150 trees = ~79k tris there.
 *  `?goldnear=<metres>` (clamped like ?treenear) gives goldwood the same NEAR / FAR as shimmeroak + starwillow: the model inside it, the
 *  old trunk + round crown beyond. The default is GOLD_NEAR_DEFAULT (50, Alex's call); this param overrides it. */
export const parseGoldNear = (search: string): number | undefined => {
  const m = /[?&]goldnear=([^&]*)/.exec(search); if (!m) return undefined
  const v = Number(m[1]); return Number.isFinite(v) && m[1] !== '' ? Math.min(NEAR_OVERRIDE_MAX, Math.max(NEAR_OVERRIDE_MIN, v)) : undefined
}
/** M310: the quality tier's multiplier on the table (Low = 1 = the table exactly; High raises it, capped at NEAR_OVERRIDE_MAX).
 *  An explicit ?goldnear / ?treenear is a pin and wins over the tier. */
export const nearROf = (kind: string, search?: string, mul: number = levers().treeNearMul): number | undefined => {
  let q = search
  if (q === undefined) try { if (typeof window !== 'undefined') q = window.location.search } catch { /* no URL: the table */ }
  const table = NODE_NEAR_R[kind] === undefined ? undefined : mul === 1 ? NODE_NEAR_R[kind] : Math.min(NEAR_OVERRIDE_MAX, NODE_NEAR_R[kind] * mul)
  const base = (kind === 'goldwood' && q ? parseGoldNear(q) : undefined) ?? table; if (base === undefined) return undefined
  return (q ? parseTreeNear(q) : undefined) ?? base
}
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

// ── STARWILLOW (locked art: /root/athernyx/assets/nodes/locked/starwillow.png): a slim golden-brown trunk that twists up in an S and forks
//    into five arching limbs, each whipping out and over at its end; long strands of yellow leaf hang from the limbs and the whips, their
//    tips paler and brighter (the willow's faint glow at the tips, canon item text; vertex colour only, no emissive). PRUNED: the whips
//    are cut off at the limb ends (a pale cut face each), their strands drawn in to small yellow buds there, the other strands cut back
//    to short tufts, the little top crown smaller. Still yellow, still alive. ~400 to 950 per Wilds tile, so <= 400 tris and near only.
const W_BARK = '#7a5a30', W_BARK_PALE = '#b88f52', W_CUT = '#efdcaa'
const W_DARK = '#8f8a12', W_MID = '#cfc52a', W_PALE = '#f2ec66', W_TIP = '#fff7a6'
const W_FORK: V = [0.1, 4.2, 0.0]
/** five limbs: fork -> mid -> tip (the cut point), then a whip out and over to `end` (the part a prune takes) */
const W_LIMBS: { mid: V; tip: V; end: V }[] = [0, 1, 2, 3, 4].map(i => {
  const a = i / 5 * Math.PI * 2 + 0.5 + (i % 2) * 0.22, c = Math.cos(a), s = Math.sin(a), hi = 5.55 + ((i * 3) % 4) * 0.12
  return { mid: [c * 0.85 + 0.1, 5.15 + (i % 2) * 0.15, s * 0.85] as V, tip: [c * 1.9 + 0.1, hi, s * 1.9] as V, end: [c * 3.25 + 0.1, hi - 0.4, s * 3.25] as V }
})
/** a hanging strand: two stacked three-sided cones from `top` straight down `len` m, the lower (the tip) paler and brighter */
function strand(r: () => number, top: V, len: number, w: number, sway: number): G {
  const [x, y, z] = top, a0 = r() * Math.PI * 2, mid: V = [x + Math.cos(a0) * sway, y - len * 0.72, z + Math.sin(a0) * sway]
  const cone = (at: V, rad: number, to: V) => { const p: number[] = []
    for (let k = 0; k < 3; k++) { const u = (k / 3) * Math.PI * 2 + a0, v = ((k + 1) / 3) * Math.PI * 2 + a0
      p.push(at[0] + Math.cos(u) * rad, at[1], at[2] + Math.sin(u) * rad, to[0], to[1], to[2], at[0] + Math.cos(v) * rad, at[1], at[2] + Math.sin(v) * rad) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g }
  const upper = paint(cone(top, w, mid), (_c, n) => { const t = n.dot(LIGHT); return col(W_MID).lerp(t < 0 ? col(W_DARK) : col(W_PALE), Math.min(1, Math.abs(t))).multiplyScalar(0.94 + r() * 0.12) })
  const tipTop: V = [mid[0], mid[1] + len * 0.08, mid[2]], end: V = [mid[0] + Math.cos(a0) * sway * 0.4, y - len, mid[2] + Math.sin(a0) * sway * 0.4]
  const lower = paint(cone(tipTop, w * 0.8, end), () => col(W_TIP).multiplyScalar(1.02 + r() * 0.08))
  return join([upper, lower])
}
function starwillow(): G {
  const r = rng(19767 + 3)
  const bark = (g: G) => paint(g, (c, n) => { const t = Math.max(0, Math.min(1, 0.42 + n.dot(LIGHT) * 0.6)), stripe = 0.5 + 0.5 * Math.sin(Math.atan2(c.z, c.x) * 3 + c.y * 3.1)
    return col(W_BARK).lerp(col(W_BARK_PALE), t * (0.55 + stripe * 0.45)).multiplyScalar(0.93 + r() * 0.14) })
  const parts: G[] = []
  // the trunk: an S twist in three lengths up to the fork
  const trunk: V[] = [[0, -0.25, 0], [0.32, 1.45, 0.12], [-0.12, 2.95, -0.08], W_FORK]
  const tr = [0.42, 0.3, 0.25, 0.2]
  for (let i = 0; i < 3; i++) parts.push(piece(bark(limb(trunk[i], trunk[i + 1], tr[i], tr[i + 1], 5))))
  for (let k = 0; k < 4; k++) {   // roots: four open three-sided cones lying out from the foot
    const a = k / 4 * Math.PI * 2 + 0.4 + r() * 0.5, l = 1.0 + r() * 0.45
    parts.push(piece(bark(new THREE.ConeGeometry(0.24, l, 3, 1, true).rotateZ(Math.PI / 2 - 0.25).translate(-l / 2 + 0.12, 0.04, 0).rotateY(a))))
  }
  const cap = new THREE.Vector3(), gone = (at: V) => about(at, 0.001)
  for (const L of W_LIMBS) {
    parts.push(piece(bark(limb(W_FORK, L.mid, 0.17, 0.12, 4))), piece(bark(limb(L.mid, L.tip, 0.12, 0.085, 4))))
    // the whip out and over: cut away by a prune (shrinks onto the tip)
    parts.push(piece(bark(limb(L.tip, L.end, 0.085, 0.04, 3)), I, gone(L.tip)))
    // the cut face at the limb end (a point inside the whip's foot when full)
    const d = new THREE.Vector3(...L.tip).sub(new THREE.Vector3(...L.mid)).normalize()
    cap.set(...L.tip).addScaledVector(d, 0.03)
    const disc = paint(new THREE.CircleGeometry(0.12, 5).rotateX(-Math.PI / 2), () => col(W_CUT).multiplyScalar(0.95 + r() * 0.08))
    disc.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)).translate(cap.x, cap.y, cap.z)
    parts.push(piece(disc, about([cap.x, cap.y, cap.z], 0.001), I))
    // strands on the whip (the long outer curtain): drawn in to small buds on the cut limb end
    for (const f of [0.45, 0.9]) {
      const top: V = [L.tip[0] + (L.end[0] - L.tip[0]) * f, L.tip[1] + (L.end[1] - L.tip[1]) * f - 0.05, L.tip[2] + (L.end[2] - L.tip[2]) * f]
      const len = top[1] - 2.25 - r() * 0.5, bud: V = [L.tip[0] - d.x * 0.25, L.tip[1] + 0.1, L.tip[2] - d.z * 0.25]
      parts.push(piece(strand(r, top, len, 0.1, 0.12), I, about(top, 0.1, [bud[0] - top[0], bud[1] - top[1], bud[2] - top[2]])))
    }
    // strands on the limb itself: cut back to short tufts where they hang
    for (const f of [0.35, 0.8]) {
      const top: V = [L.mid[0] + (L.tip[0] - L.mid[0]) * f, L.mid[1] + (L.tip[1] - L.mid[1]) * f - 0.06, L.mid[2] + (L.tip[2] - L.mid[2]) * f]
      const len = top[1] - 2.6 - r() * 0.6
      parts.push(piece(strand(r, top, len, 0.1, 0.1), I, about(top, 1, [0, 0, 0], 0.22)))
    }
  }
  // the little top crown over the fork: two leaf lumps that shrink and settle when pruned, with a ring of strands under them
  const leaf = shade(r, W_DARK, W_MID, W_PALE)
  // a slim leader up from the fork carries a small leafy tuft at the top (the art's crown is branch tips, not a ball)
  // the leader and two short top twigs, each ending in a leaf tip; a prune takes the top off (they settle down into the fork)
  const LEAD: V = [0.05, 7.35, 0.1], lowered = about(W_FORK, 1, [0, 0, 0], 0.55)
  parts.push(piece(bark(limb(W_FORK, LEAD, 0.15, 0.05, 4)), I, lowered))
  for (const [k, tw] of ([[0, [0.75, 7.0, 0.45]], [1, [-0.65, 6.85, -0.4]]] as [number, V][])) {
    const from: V = [0.05, 6.1 + k * 0.15, 0.1]
    parts.push(piece(bark(limb(from, tw, 0.06, 0.035, 3)), I, lowered))
    parts.push(piece(strand(r, tw, 1.2, 0.08, 0.05), I, about(tw, 0.5, [-tw[0] * 0.5, -1.6, -tw[2] * 0.5])))
  }
  parts.push(piece(paint(lump(r, 0.28, 0.2, 1.6).translate(LEAD[0], LEAD[1] + 0.2, LEAD[2]), leaf), I, about(LEAD, 0.8, [0, -1.4, 0])))
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2, rr = i % 2 ? 0.55 : 0.95, top: V = [Math.cos(a) * rr + 0.05, 6.1 + (i % 2) * 0.5, Math.sin(a) * rr + 0.1]
    parts.push(piece(strand(r, top, top[1] - 2.4 - r() * 0.6, 0.09, 0.1), I, about(top, 0.9, [-top[0] * 0.2, -1.0, -top[2] * 0.2], 0.2)))
  }
  return join(parts)
}

// ── DAWNWOOD (locked art: /root/athernyx/assets/nodes/locked/dawnwood.png): an ancient giant. A huge gnarled grey-brown trunk, a second
//    strand twisting round it, on wide flared roots; it splits high into six heavy limbs that reach OUT (the low ones near level, the high
//    ones up) under a broad, flat-topped dome of amber-gold leaf, deep orange underneath and sunlit yellow on top (warmer and wider than
//    the goldwood). PRUNED: the outer clumps cut back to small amber buds on the limbs, a pale cut face at each limb end, the dome folded
//    into a smaller heart. Still amber, still alive. Few per tile (<= ~245, <= ~72 inside the 230 m ring): ONE model out to the fog, <= 600.
const D_BARK = '#5a514b', D_BARK_PALE = '#a09485', D_BARK_DEEP = '#3c342f', D_CUT = '#f0d9a2'
const D_DARK = '#c0620e', D_MID = '#eda52a', D_PALE = '#ffdc62'
const D_FORK: V = [0.05, 4.6, 0.0]
/** six limbs: fork -> mid -> tip (the cut point); even = low and long (near level), odd = high and shorter */
const D_LIMBS: { mid: V; tip: V }[] = [0, 1, 2, 3, 4, 5].map(i => {
  const a = i / 6 * Math.PI * 2 + 0.25 + (i % 3) * 0.12, c = Math.cos(a), s = Math.sin(a), low = i % 2 === 0
  const R = low ? 3.75 : 2.7, h = low ? 6.35 : 7.85
  return { mid: [c * R * 0.42, 4.6 + (h - 4.6) * 0.62, s * R * 0.42] as V, tip: [c * R, h, s * R] as V }
})
function dawnwood(): G {
  const r = rng(19767 + 4)
  // grey-brown bark with deep vertical furrows (the art's fluted, twisting trunk)
  const bark = (g: G) => paint(g, (c, n) => { const t = Math.max(0, Math.min(1, 0.4 + n.dot(LIGHT) * 0.6)), furrow = 0.5 + 0.5 * Math.sin(Math.atan2(c.z, c.x) * 7 + c.y * 0.9)
    return col(D_BARK_DEEP).lerp(col(D_BARK), 0.35 + furrow * 0.65).lerp(col(D_BARK_PALE), t * furrow * 0.7).multiplyScalar(0.93 + r() * 0.14) })
  const parts: G[] = []
  const trunk: V[] = [[0, -0.3, 0], [0.18, 1.7, -0.12], [-0.12, 3.3, 0.12], D_FORK]
  const tr = [1.2, 0.78, 0.6, 0.52]
  for (let i = 0; i < 3; i++) parts.push(piece(bark(limb(trunk[i], trunk[i + 1], tr[i], tr[i + 1], 7))))
  // the second strand twisting up round the trunk (half buried in it: the bulge reads as the gnarl)
  const tw: V[] = [[0.8, -0.1, 0.25], [-0.25, 1.9, 0.72], [-0.5, 3.9, -0.25]]
  for (let i = 0; i < 2; i++) parts.push(piece(bark(limb(tw[i], tw[i + 1], i ? 0.36 : 0.46, i ? 0.26 : 0.36, 5))))
  for (let k = 0; k < 7; k++) {   // roots: seven long open flared cones, splayed wide (the art's root skirt)
    const a = k / 7 * Math.PI * 2 + 0.2 + r() * 0.4, l = 2.1 + r() * 0.6
    parts.push(piece(bark(new THREE.ConeGeometry(0.66 + r() * 0.1, l, 5, 1, true).rotateZ(Math.PI / 2 - 0.3).translate(-l / 2 + 0.55, 0.58, 0).rotateY(a))))
  }
  const cap = new THREE.Vector3()
  for (const L of D_LIMBS) {
    parts.push(piece(bark(limb(D_FORK, L.mid, 0.4, 0.27, 5))), piece(bark(limb(L.mid, L.tip, 0.27, 0.17, 4))))
    // the cut face: a pale five-sided disc square to the limb end (a point inside its clump when full)
    const d = new THREE.Vector3(...L.tip).sub(new THREE.Vector3(...L.mid)).normalize()
    cap.set(...L.tip).addScaledVector(d, 0.04)
    const disc = paint(new THREE.CircleGeometry(0.21, 5).rotateX(-Math.PI / 2), () => col(D_CUT).multiplyScalar(0.95 + r() * 0.08))
    disc.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)).translate(cap.x, cap.y, cap.z)
    parts.push(piece(disc, about([cap.x, cap.y, cap.z], 0.001), I))
  }
  const leaf = shade(r, D_DARK, D_MID, D_PALE)
  // the heart (over the fork): a broad flat lump on top and three round it; shrinks and settles when pruned
  const heart: { at: V; r: number }[] = [{ at: [0.05, 9.7, 0.0], r: 2.3 }, ...[0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2 + 0.6; return { at: [Math.cos(a) * 1.35, 8.55, Math.sin(a) * 1.35] as V, r: 2.0 } })]
  for (const h of heart) parts.push(piece(paint(lump(r, h.r, 0.12, 0.86).translate(...h.at), leaf), I, about(h.at, 0.74, [-h.at[0] * 0.3, -1.25, -h.at[2] * 0.3])))
  // the outer clumps at the limb tips: cut back to small buds on the limb, short of the cut face
  for (const L of D_LIMBS) {
    const at: V = [L.tip[0] * 1.14, L.tip[1] + 0.3, L.tip[2] * 1.14]
    const bud: V = [D_FORK[0] + (L.tip[0] - D_FORK[0]) * 0.74, D_FORK[1] + (L.tip[1] - D_FORK[1]) * 0.8 + 0.3, D_FORK[2] + (L.tip[2] - D_FORK[2]) * 0.74]
    parts.push(piece(paint(lump(r, 1.75 + r() * 0.2, 0.12, 0.9).translate(...at), leaf), I, about(at, 0.27, [bud[0] - at[0], bud[1] - at[1], bud[2] - at[2]])))
  }
  // the upper dome between the tips: folded into the heart
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + 0.45, rr = i % 2 ? 2.35 : 3.0, at: V = [Math.cos(a) * rr, 9.15 + (i % 3) * 0.3, Math.sin(a) * rr]
    parts.push(piece(paint(lump(r, 1.55, 0.12, 0.9).translate(...at), leaf), I, about(at, 0.16, [-at[0] * 0.6, -1.6, -at[2] * 0.6])))
  }
  return join(parts)
}

// ── TENSACIA (locked art: /root/athernyx/assets/nodes/locked/tensacia.png; canon: emerald green bark, the Greenscale its fruit): a
//    twisting S trunk of green bark (jade, paler on the lit side) on pale flared roots, forking into five limbs that rise and spread under
//    an open, rounded crown of deep green leaf clumps with big single leaves standing out of its edge (the art reads leaf by leaf), and
//    three Greenscales (green, of overlapping scales) hanging from the limbs. PRUNED: the outer clumps and the edge leaves cut back to
//    small green buds on the limbs, a pale cut face at each limb end, a smaller green heart left on top; the Greenscales still hang.
//    Still green, still alive. Placed by hand only (a World Builder node, no zone grows it: a cove of a few): ONE model out to the fog, <= 600.
//    Not a Prismspine (the Sadlands decor tree: rainbow, cactus-like): one green, round leaf, a real trunk.
const T_BARK = '#3f8a62', T_BARK_PALE = '#a3d2b0', T_BARK_DEEP = '#22553a', T_ROOT = '#b3ad84', T_CUT = '#e6efc4'
const T_DARK = '#2a6414', T_MID = '#4fa82e', T_PALE = '#9edc5c', T_LEAF = '#8fd65a', T_SCALE = '#3c8f22', T_SCALE_PALE = '#86c84a'
const T_FORK: V = [0.15, 5.0, 0.05]
/** five limbs: fork -> mid -> tip (the cut point), rising and spreading (the art's open crown on bare limbs) */
const T_LIMBS: { mid: V; tip: V }[] = [0, 1, 2, 3, 4].map(i => {
  const a = i / 5 * Math.PI * 2 + 0.4 + (i % 2) * 0.2, c = Math.cos(a), s = Math.sin(a), R = 2.55 + (i % 3) * 0.2, h = 7.7 + ((i * 2) % 3) * 0.3
  return { mid: [T_FORK[0] + c * R * 0.4, 5.0 + (h - 5.0) * 0.55, T_FORK[2] + s * R * 0.4] as V, tip: [T_FORK[0] + c * R, h, T_FORK[2] + s * R] as V }
})
/** a big single leaf: a diamond folded along its midrib, faced both ways (4 tris), base at `at`, pointing along `dir` */
function leafCard(r: () => number, at: V, dir: THREE.Vector3, len: number, wid: number, hex: string): G {
  const d = dir.clone().normalize(), side = new THREE.Vector3().crossVectors(d, UP); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize()
  const up = new THREE.Vector3().crossVectors(side, d).normalize(), A = new THREE.Vector3(...at), tip = A.clone().addScaledVector(d, len)
  const mid = A.clone().addScaledVector(d, len * 0.45).addScaledVector(up, -wid * 0.25), L = mid.clone().addScaledVector(side, wid / 2), R2 = mid.clone().addScaledVector(side, -wid / 2)
  const p = [A, L, tip, A, tip, R2, A, tip, L, A, R2, tip].flatMap(v => [v.x, v.y, v.z])
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  return paint(g, (_c, n) => col(hex).multiplyScalar(0.8 + Math.max(0, n.dot(LIGHT)) * 0.35 + r() * 0.08))
}
function tensacia(): G {
  const r = rng(19767 + 5)
  // green bark with long twisting grooves (the art's spiralled trunk), paler on the lit side
  const bark = (g: G) => paint(g, (c, n) => { const t = Math.max(0, Math.min(1, 0.4 + n.dot(LIGHT) * 0.6)), groove = 0.5 + 0.5 * Math.sin(Math.atan2(c.z, c.x) * 3 - c.y * 1.3)
    return col(T_BARK_DEEP).lerp(col(T_BARK), 0.4 + groove * 0.6).lerp(col(T_BARK_PALE), t * groove * 0.6).multiplyScalar(0.93 + r() * 0.14) })
  const parts: G[] = []
  // the trunk: an S twist in three lengths up to the fork (its foot as wide as the walker's bump box, forestry TRUNK.tensacia)
  const trunk: V[] = [[0, -0.3, 0], [0.22, 1.05, 0.08], [0.2, 2.25, 0.04], [-0.12, 3.6, -0.08], T_FORK]
  const tr = [1.0, 0.7, 0.56, 0.46, 0.36]
  for (let i = 0; i < 4; i++) parts.push(piece(bark(limb(trunk[i], trunk[i + 1], tr[i], tr[i + 1] * 1.04, 7))))
  // roots: six pale flared cones splayed out from the foot (the art's root skirt, sandy under the green)
  const root = (g: G) => paint(g, (_c, n) => col(T_ROOT).lerp(col(T_BARK_PALE), Math.max(0, n.dot(LIGHT)) * 0.3).multiplyScalar(0.9 + r() * 0.14))
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + 0.25 + r() * 0.4, l = 2.5 + r() * 0.5
    parts.push(piece(root(new THREE.ConeGeometry(0.5 + r() * 0.1, l, 5, 1, true).rotateZ(Math.PI / 2 + 0.22).translate(-l / 2 + 0.8, 0.42, 0).rotateY(a))))
  }
  const cap = new THREE.Vector3()
  for (const L of T_LIMBS) {
    parts.push(piece(bark(limb(T_FORK, L.mid, 0.27, 0.18, 4))), piece(bark(limb(L.mid, L.tip, 0.18, 0.11, 4))))
    // the cut face: a pale five-sided disc square to the limb end (a point inside its clump when full)
    const d = new THREE.Vector3(...L.tip).sub(new THREE.Vector3(...L.mid)).normalize()
    cap.set(...L.tip).addScaledVector(d, 0.03)
    const disc = paint(new THREE.CircleGeometry(0.14, 5).rotateX(-Math.PI / 2), () => col(T_CUT).multiplyScalar(0.95 + r() * 0.08))
    disc.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)).translate(cap.x, cap.y, cap.z)
    parts.push(piece(disc, about([cap.x, cap.y, cap.z], 0.001), I))
  }
  // three Greenscales hanging under the mid limbs on short stalks: green, of overlapping scales (rings of pale and deep); a prune leaves them
  for (const i of [0, 2, 3]) {
    const L = T_LIMBS[i], at: V = [L.mid[0] + (L.tip[0] - L.mid[0]) * 0.3, L.mid[1] + (L.tip[1] - L.mid[1]) * 0.3 - 0.75, L.mid[2] + (L.tip[2] - L.mid[2]) * 0.3]
    parts.push(piece(bark(limb([at[0], at[1] + 0.75, at[2]], [at[0], at[1] + 0.25, at[2]], 0.03, 0.03, 3))))
    parts.push(piece(paint(new THREE.OctahedronGeometry(0.3, 0).scale(1, 1.35, 1).translate(...at), c => col(T_SCALE).lerp(col(T_SCALE_PALE), 0.5 + 0.5 * Math.sin((c.y - at[1]) * 14)).multiplyScalar(0.94 + r() * 0.1))))
  }
  const leaf = shade(r, T_DARK, T_MID, T_PALE)
  // the heart (over the fork): three clumps that shrink and settle when pruned
  const heart: { at: V; r: number }[] = [{ at: [0.2, 10.6, 0.05], r: 1.7 }, { at: [-0.65, 8.95, -0.5], r: 1.35 }, { at: [0.8, 8.9, 0.55], r: 1.35 }]
  for (const h of heart) parts.push(piece(paint(lump(r, h.r, 0.13, 0.82).translate(...h.at), leaf), I, about(h.at, 0.72, [-h.at[0] * 0.3, -1.3, -h.at[2] * 0.3])))
  // the outer clumps at the limb tips: cut back to small buds on the limb, short of the cut face
  for (const L of T_LIMBS) {
    const at: V = [L.tip[0] * 1.12, L.tip[1] + 0.35, L.tip[2] * 1.12]
    const bud: V = [T_FORK[0] + (L.tip[0] - T_FORK[0]) * 0.74, T_FORK[1] + (L.tip[1] - T_FORK[1]) * 0.8 + 0.22, T_FORK[2] + (L.tip[2] - T_FORK[2]) * 0.74]
    parts.push(piece(paint(lump(r, 1.3 + r() * 0.15, 0.14, 0.82).translate(...at), leaf), I, about(at, 0.26, [bud[0] - at[0], bud[1] - at[1], bud[2] - at[2]])))
  }
  // the upper ring between the tips: folded into the heart
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + 0.9, at: V = [Math.cos(a) * 1.85 + 0.15, 9.95 + (i % 2) * 0.3, Math.sin(a) * 1.85]
    parts.push(piece(paint(lump(r, 1.2, 0.14, 0.82).translate(...at), leaf), I, about(at, 0.16, [-at[0] * 0.6, -1.5, -at[2] * 0.6])))
  }
  // big single leaves standing out of the crown's edge (the art's leaf-by-leaf read): drawn in to buds on the limbs when pruned
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + r() * 0.2, el = -0.35 + ((i * 5) % 7) / 7 * 1.15, rr = 3.6 - Math.max(0, el) * 1.2
    const at: V = [Math.cos(a) * rr * Math.cos(el) + 0.15, 9.0 + Math.sin(el) * 2.3, Math.sin(a) * rr * Math.cos(el)]
    const dir = new THREE.Vector3(Math.cos(a), 0.35 + el * 0.6, Math.sin(a))
    const L = T_LIMBS[Math.round((((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - 0.4) / (Math.PI * 2) * 5 + 5) % 5]
    const bud: V = [T_FORK[0] + (L.tip[0] - T_FORK[0]) * 0.7, T_FORK[1] + (L.tip[1] - T_FORK[1]) * 0.75 + 0.3, T_FORK[2] + (L.tip[2] - T_FORK[2]) * 0.7]
    parts.push(piece(leafCard(r, at, dir, 1.35 + r() * 0.35, 0.9, i % 3 ? T_LEAF : T_MID), I, about(at, 0.2, [bud[0] - at[0], bud[1] - at[1], bud[2] - at[2]])))
  }
  return join(parts)
}

const MAKE: Readonly<Record<string, () => G>> = { goldwood, shimmeroak, starwillow, dawnwood, tensacia }
/** the limbs (one cut face each) per modelled kind (tests) */
export const NODE_LIMBS: Readonly<Record<string, number>> = { goldwood: G_LIMBS.length, shimmeroak: S_LIMBS.length, starwillow: W_LIMBS.length, dawnwood: D_LIMBS.length, tensacia: T_LIMBS.length }
/** the tree kinds drawn as a model (the others still draw wilds-scene's trunk + crown) */
export const NODE_TREE_MODELS = Object.keys(MAKE)
export const hasNodeModel = (kind: string) => kind in MAKE
const made = new Map<string, G>()
/** one geometry per kind, built once and shared (a view that adds an instanced attribute CLONES it; never dispose this one) */
/** M286 s2: the baked contact shade at the trunk foot + roots (metres up the reference tree) and the crown's undersides */
export const NODE_TREE_AO = { radius: 1.1, under: 0.35 } as const
const built = (f: () => G): G => bakeAO(f(), NODE_TREE_AO)
export function nodeTreeGeometry(kind: string): G { const f = MAKE[kind]; if (!f) throw new Error(`no node tree ${kind}`); let g = made.get(kind); if (!g) { g = built(f); made.set(kind, g) } return g }
/** a fresh build (tests: the same shape every time) */
export const nodeTreeBuild = (kind: string): G => { const f = MAKE[kind]; if (!f) throw new Error(`no node tree ${kind}`); return built(f) }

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
