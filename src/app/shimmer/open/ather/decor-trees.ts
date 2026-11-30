// ── BETA M272 s2: THE GARDEN DECOR TREES, BUILT IN CODE (Alex-locked art: /root/athernyx/assets/decor-trees/locked/*.png, Magii #19760).
// Each tree belongs to ONE garden map (scenery.ts DECOR_TREES, placeableOn) and is placed by hand in Creative; nothing auto-places it.
// Living things stay live (canon game/vault.md art-medium law): no baked texture, no pre-render. Flat colours in the vertices, lit live
// by the scene, the filler's ONE material (scenery-filler.ts), so a kind is one draw call however many stand. Static: no rig, one state.
// Same shape every load (seeded). decor-trees.test.ts holds each to its listed size and its triangle budget.
import * as THREE from 'three'
import { join, paint, rng, tone } from './scenery-filler'
import { bakeAO } from '../shared/bake-ao'
import { NODE_TREE_AO } from './node-trees'

type G = THREE.BufferGeometry
type V = [number, number, number]
const col = (hex: string) => new THREE.Color(hex)
const UP = new THREE.Vector3(0, 1, 0)

/** a tapered round limb from a to b (open ends; the next limb or an orb covers the joint), a hair longer so joints never gap */
function limb(a: V, b: V, r0: number, r1: number, sides: number): G {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), len = d.length() * 1.08
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1, true).translate(0, len / 2 - len * 0.04, 0)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); return g.translate(A.x, A.y, A.z)
}
/** a chain of limbs through the points, radius easing r0 -> r1 */
function bough(pts: V[], r0: number, r1: number, sides: number): G[] {
  const rad = (i: number) => r0 + (r1 - r0) * i / (pts.length - 1)
  // a ball at every bend, so a turning bough never shows a crack
  return [...pts.slice(1).map((p, i) => limb(pts[i], p, rad(i), rad(i + 1), sides)), ...pts.slice(1, -1).map((p, i) => new THREE.IcosahedronGeometry(rad(i + 1) * 1.04, 0).translate(...p))]
}
/** flared roots: cones lying out from the foot, a little under the ground */
function roots(r: () => number, n: number, len: number, rad: number, lift: number, seed0: number): G[] {
  const out: G[] = []
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2 + seed0 + r() * 0.5, l = len * (0.75 + r() * 0.5)
    out.push(new THREE.ConeGeometry(rad * (0.8 + r() * 0.4), l, 5).rotateZ(Math.PI / 2 - 0.16).translate(-l / 2 + rad * 0.2, lift, 0).rotateY(a))
  }
  return out
}
/** a jittered ball, each point pushed in or out once (no cracks), squashed by sy */
function lump(r: () => number, rad: number, detail: number, jit: number, sy = 1): G {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'), push = new Map<string, number>(), v = new THREE.Vector3()
  for (let k = 0; k < p.count; k++) {
    v.fromBufferAttribute(p, k); const id = [v.x, v.y, v.z].map(n => n.toFixed(3)).join()
    let m = push.get(id); if (m === undefined) { m = 1 - jit + r() * jit * 2; push.set(id, m) }
    p.setXYZ(k, v.x * m * rad, v.y * m * rad * sy, v.z * m * rad)
  }
  return g
}
/** shade a ball by how its face meets the light (up and a little toward the viewer's left): dark under, pale crown */
const LIGHT = new THREE.Vector3(-0.35, 0.85, 0.4).normalize()
function shadeBall(g: G, r: () => number, dark: string, mid: string, pale: string): G {
  const D = col(dark), M = col(mid), P = col(pale)
  return paint(g, (_c, n) => { const t = n.dot(LIGHT), q = t < 0 ? D.clone().lerp(M, 1 + t) : M.clone().lerp(P, t * t); return q.multiplyScalar(0.94 + r() * 0.12) })
}
/** a pointed leaf: a flattened diamond pointing out along +x, then turned */
function leaf(r: () => number, len: number, hex: string, pitch: number, yaw: number, at: V): G {
  return tone(new THREE.OctahedronGeometry(len / 2, 0).scale(1, 0.12, 0.45).translate(len / 2, 0, 0).rotateZ(pitch).rotateY(yaw).translate(...at), hex, r, 0.14)
}

// ── PEARLWOOD (the Green): white wood, a short trunk on flared roots that forks into four limbs, each holding up one round green orb
//    with a few leaves tucked under it. Nobody trims it: the orbs are grown round (lumpy, never a clipped sphere).
const P_WOOD = '#e9e3d6', P_WOOD_DARK = '#c8bfae', P_LEAF = '#74b23e'
const P_ORBS: { at: V; r: number }[] = [
  { at: [0.02, 2.45, 0.18], r: 0.72 }, { at: [-1.3, 2.75, 0.02], r: 0.66 }, { at: [1.28, 3.15, -0.1], r: 0.66 }, { at: [-0.08, 3.85, -0.22], r: 0.62 },
]
function pearlwood(): G {
  const r = rng(272)
  const wood = (g: G) => paint(g, (c, n) => col(P_WOOD_DARK).lerp(col(P_WOOD), Math.max(0, Math.min(1, 0.45 + n.dot(LIGHT) * 0.6))).multiplyScalar(0.96 + r() * 0.08))
  const limbs = [
    ...bough([[0, -0.15, 0], [0.04, 0.7, 0.02], [0.06, 1.35, 0.04]], 0.3, 0.2, 8),
    ...bough([[0.06, 1.3, 0.04], [0.02, 1.85, 0.12], [0.02, 2.0, 0.16]], 0.18, 0.13, 7),
    ...bough([[0.02, 1.35, 0.03], [-0.55, 1.85, 0.02], [-1.0, 2.25, 0.02], [-1.2, 2.4, 0.02]], 0.14, 0.08, 6),
    ...bough([[0.08, 1.3, 0.02], [0.6, 1.9, -0.04], [1.0, 2.5, -0.08], [1.18, 2.8, -0.1]], 0.14, 0.08, 6),
    ...bough([[0.02, 1.95, 0.14], [-0.12, 2.7, -0.08], [-0.06, 3.15, -0.18], [-0.07, 3.35, -0.2]], 0.12, 0.07, 6),
    ...bough([[0.08, 1.15, 0.03], [0.5, 1.32, 0.12], [0.95, 1.5, 0.18]], 0.06, 0.03, 5),   // the bare side twig with its own leaves
  ].map(wood)
  const feet = roots(r, 6, 0.85, 0.15, 0.02, 0.4).map(wood)
  const orbs = P_ORBS.map(o => shadeBall(lump(r, o.r, 2, 0.06, 0.96), r, '#a3c062', '#cfe38f', '#f6f8dc').translate(...o.at))
  const leaves: G[] = []
  for (const o of P_ORBS) for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + r() * 1.5; leaves.push(leaf(r, 0.3, P_LEAF, -0.5, a, [o.at[0] + Math.cos(a) * o.r * 0.5, o.at[1] - o.r * 0.78, o.at[2] - Math.sin(a) * o.r * 0.5])) }
  for (let k = 0; k < 4; k++) leaves.push(leaf(r, 0.24, P_LEAF, 0.4 - k * 0.15, -0.3 + k * 0.9, [0.95, 1.5, 0.18]))
  return join([...limbs, ...feet, ...orbs, ...leaves])
}

// ── MIREBOUGH (the Glade): a large swamp tree. A thick brown trunk that twists up from wide sprawling roots, a broad dome of turquoise
//    leaf clumps, and long hanging leafy strands all round it. No glowing tips (it must never read as a Starwillow).
const M_BARK = '#7a5534', M_BARK_DARK = '#563a22', M_ROOT = '#8d6a45'
function mirebough(): G {
  const r = rng(19760)
  const bark = (g: G) => paint(g, (c, n) => { const t = Math.max(0, Math.min(1, 0.4 + n.dot(LIGHT) * 0.6)), stripe = 0.5 + 0.5 * Math.sin(Math.atan2(c.z, c.x) * 3 + c.y * 2.2)
    return col(M_BARK_DARK).lerp(col(M_BARK), t * (0.7 + stripe * 0.3)).multiplyScalar(0.92 + r() * 0.16) })
  const trunk = bough([[0, -0.2, 0], [0.16, 0.75, 0.07], [0.22, 1.55, 0.1], [0.02, 2.35, -0.07], [0.12, 3.15, 0.07], [0.03, 4.3, 0]], 0.8, 0.42, 9).map(bark)
  const arms: G[] = []
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3, R = 2.1 + r() * 0.5
    arms.push(...bough([[0.02, 3.9, 0], [Math.cos(a) * R * 0.5, 4.75, Math.sin(a) * R * 0.5], [Math.cos(a) * R, 5.2 + r() * 0.3, Math.sin(a) * R]], 0.3, 0.12, 6).map(bark)) }
  const feet = roots(r, 9, 1.7, 0.3, 0.04, 0.1).map(g => paint(g, (c, n) => col(M_BARK_DARK).lerp(col(M_ROOT), Math.max(0, Math.min(1, 0.5 + n.dot(LIGHT) * 0.5))).multiplyScalar(0.92 + r() * 0.16)))
  // the dome: a crown clump, an inner ring, an outer ring that hangs lower
  const clumps: { at: V; r: number }[] = [{ at: [0, 6.25, 0], r: 1.8 }]
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.6; clumps.push({ at: [Math.cos(a) * 1.5, 6.15 + r() * 0.35, Math.sin(a) * 1.5], r: 1.25 + r() * 0.2 }) }
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + r() * 0.3; clumps.push({ at: [Math.cos(a) * 2.75, 5.35 + r() * 0.35, Math.sin(a) * 2.75], r: 1.15 + r() * 0.25 }) }
  const crown = clumps.map(c => shadeBall(lump(r, c.r, 1, 0.14, 0.72), r, '#2c7a70', '#4dab97', '#a9dcae').translate(...c.at))
  // the strands: long thin leafy ribbons hanging from under the dome, notched so they read as leaves strung on a vine
  const strands: G[] = [], TOP = col('#62bda4'), LOW = col('#2f8a80')
  for (let k = 0; k < 58; k++) {
    const a = k * 2.39996 + r() * 0.3, R = 1.1 + 2.75 * Math.sqrt((k + 0.5) / 58), top = 5.55 - Math.max(0, R - 2) * 0.45 + r() * 0.2, len = 1.9 + r() * 1.6, segs = 5
    const g = new THREE.CylinderGeometry(0.1, 0.05, len, 3, segs, true).translate(0, -len / 2, 0), p = g.getAttribute('position'), push = new Map<string, number>()
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), row = Math.round(-y / len * segs), id = [p.getX(i), y, p.getZ(i)].map(n => n.toFixed(3)).join()
      let m = push.get(id); if (m === undefined) { m = row % 2 ? 1.7 : 0.75; push.set(id, m) }
      const t = -y / len; p.setXYZ(i, p.getX(i) * m + t * t * 0.18, y, p.getZ(i) * m) }
    strands.push(paint(g, c => TOP.clone().lerp(LOW, Math.max(0, Math.min(1, -c.y / len))).multiplyScalar(0.92 + r() * 0.16)).rotateY(-a).translate(Math.cos(a) * R, top, Math.sin(a) * R))
  }
  return join([...trunk, ...arms, ...feet, ...crown, ...strands])
}

/** a tube through the points, one ring per point (radius rad[i], cross-section squashed by w x t), rings carried along the path with no
 *  twist; closed by a fan to `tip` when given. Faces come out side by side (2 per side per segment, then the fan), so a painter can read
 *  which side and which segment a face is from its index. Open at the foot: the ground or a trunk covers it. */
function tube(pts: V[], rad: number[], sides: number, tip?: V, w = 1, t = 1, pinch = 1): G {
  const P = pts.map(p => new THREE.Vector3(...p)), T = P.map((p, i) => P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize())
  let N = new THREE.Vector3().crossVectors(UP, T[0]); if (N.lengthSq() < 1e-6) N.set(1, 0, 0); N.normalize()
  const pos: number[] = [], idx: number[] = []
  P.forEach((p, i) => {
    N = N.clone().sub(T[i].clone().multiplyScalar(N.dot(T[i]))).normalize(); const B = new THREE.Vector3().crossVectors(N, T[i])
    for (let k = 0; k < sides; k++) { const a = k / sides * Math.PI * 2, m = rad[i] * (k % 2 ? pinch : 1)
      pos.push(...p.clone().addScaledVector(N, Math.cos(a) * m * w).addScaledVector(B, Math.sin(a) * m * t).toArray()) }
  })
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides
    idx.push(a, a + sides, b, b, a + sides, b + sides) }
  if (tip) { const c = pos.length / 3, l = (P.length - 1) * sides; pos.push(...tip); for (let k = 0; k < sides; k++) idx.push(l + k, c, l + (k + 1) % sides) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g
}
/** a colour ramp: t 0..1 through the stops, evenly spaced */
function ramp(stops: string[], t: number): THREE.Color {
  const s = Math.max(0, Math.min(1, t)) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(s)); return col(stops[i]).lerp(col(stops[i + 1]), s - i)
}

// ── PRISMSPINE (the Sadlands garden): a cactus-like tree, a tall ribbed column with six arms that leave it, bend and stand up beside it.
//    Rainbow: every column and arm runs its own band of colours from foot to crown (teal, green, gold, orange, pink, violet, blue), ribs
//    shown light and dark, a tuft of orange spines on every crown. Many hues in one tree (a Tensacia is one jade-green).
//    Colour stops run crown -> foot, as the art reads them.
const PS_ARMS: { x: number; z: number; join: number; top: number; r: number; hues: string[] }[] = [
  { x: -0.6, z: -0.12, join: 2.15, top: 3.55, r: 0.26, hues: ['#9a62d6', '#5f8fe0', '#4cc4bd', '#e8d64a'] },
  { x: -1.02, z: 0.08, join: 1.6, top: 2.85, r: 0.29, hues: ['#3d8fe6', '#4cc4bd', '#f0d24a', '#f08a3a'] },
  { x: -0.36, z: 0.5, join: 1.05, top: 1.9, r: 0.25, hues: ['#f39a3c', '#f07a5a', '#e2559a'] },
  { x: 0.32, z: 0.46, join: 1.0, top: 2.05, r: 0.25, hues: ['#3d8fe6', '#56c6b6', '#d6e05a'] },
  { x: 0.68, z: -0.06, join: 2.25, top: 3.7, r: 0.27, hues: ['#e85aa8', '#f2a04a', '#f0d24a', '#4cc4a0'] },
  { x: 1.02, z: 0.05, join: 1.45, top: 2.35, r: 0.27, hues: ['#3d8fe6', '#56c6b6', '#f0d24a', '#f39a3c'] },
]
const PS_TRUNK = { r: 0.33, top: 4.4, hues: ['#e85aa8', '#f2a04a', '#9fd6a0', '#4cc4b4', '#3fa0c8', '#3a7fc4'] }
function prismspine(): G {
  const r = rng(19752), parts: G[] = []
  // a column painted by height along its own span, ribs (alternate sides) light/dark, lit from the scene's side
  const paintCol = (g: G, y0: number, y1: number, hues: string[], sides: number) => paint(g, (c, n, k) => {
    const rib = Math.floor(k / 2) % sides % 2 ? 0.9 : 1.06, lit = 0.92 + Math.max(0, n.dot(LIGHT)) * 0.2
    return ramp(hues, (y1 - c.y) / (y1 - y0)).multiplyScalar(rib * lit * (0.96 + r() * 0.08))
  })
  const spines = (at: V, rr: number) => { for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + r() * 0.8
    parts.push(tone(new THREE.ConeGeometry(0.035, 0.22, 3, 1, true).rotateZ(-0.55).rotateY(a).translate(at[0] + Math.cos(a) * rr * 0.3, at[1] + 0.06, at[2] - Math.sin(a) * rr * 0.3), '#f08a2a', r, 0.2)) } }
  // the column: wide at the foot, a rounded crown
  const tr = PS_TRUNK.r, ty = PS_TRUNK.top
  parts.push(paintCol(tube([[0, -0.15, 0], [0, 0.75, 0], [0, 1.6, 0], [0, 2.45, 0], [0, 3.25, 0], [0, ty - tr * 0.75, 0], [0, ty - tr * 0.18, 0]], [tr * 1.12, tr * 1.02, tr, tr * 0.98, tr * 0.97, tr * 0.95, tr * 0.62], 10, [0, ty, 0], 1, 1, 0.88), -0.15, ty, PS_TRUNK.hues, 10))
  spines([0, ty, 0], tr)
  // the arms: out from the column a little below where they bend up, then straight up to a rounded crown
  for (const A of PS_ARMS) {
    const ar = A.r, d = Math.hypot(A.x, A.z), ux = A.x / d, uz = A.z / d, o = (s: number, y: number): V => [ux * s, y, uz * s]
    const up = (f: number): V => [A.x, A.join + ar * 0.9 + (A.top - ar * 1.7 - A.join) * f, A.z]
    const pts: V[] = [o(tr * 0.35, A.join - 0.05), o(d - ar * 0.9, A.join - 0.08), up(0), up(0.5), up(1), [A.x, A.top - ar * 0.2, A.z]]
    parts.push(paintCol(tube(pts, [ar * 0.9, ar, ar, ar, ar * 0.98, ar * 0.62], 8, [A.x, A.top, A.z], 1, 1, 0.9), A.join - ar, A.top, A.hues, 8))
    spines([A.x, A.top, A.z], ar)
  }
  return join(parts)
}

// ── TIDEPALM (the Sunshore garden): a palm. A pale trunk ringed with brown bands that leans out and swings back in an S on flared
//    orange-brown roots, then splits into two crowns of long drooping fan leaves, green at the heart, yellow along them, orange at the tips.
const TP_PATH: V[] = [[0, -0.15, 0], [0.22, 0.55, 0.02], [0.5, 1.3, 0.04], [0.58, 1.95, 0.04], [0.4, 2.55, 0.02], [0.2, 3.05, 0], [0.38, 3.7, -0.02], [0.9, 4.2, -0.04]]
const TP_CROWNS: { at: V; n: number; len: number }[] = [{ at: [0.95, 4.26, -0.04], n: 12, len: 1.85 }, { at: [-0.72, 3.5, 0.08], n: 11, len: 1.65 }]
function tidepalm(): G {
  const r = rng(19762), parts: G[] = []
  // the trunk: the path resampled into bands, each a long pale stretch under a short brown collar that stands a touch proud
  const along = (s: number): V => { const f = s * (TP_PATH.length - 1), i = Math.min(TP_PATH.length - 2, Math.floor(f)), u = f - i, a = TP_PATH[i], b = TP_PATH[i + 1]
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] }
  const BANDS = 8, pts: V[] = [], rad: number[] = [], brown: boolean[] = [], R = (s: number) => 0.33 - 0.15 * s
  for (let k = 0; k <= BANDS; k++) { const s = k / BANDS; pts.push(along(s)); rad.push(R(s)); if (k < BANDS) { const c = s + 0.8 / BANDS; pts.push(along(c)); rad.push(R(c) * 1.1); brown.push(false, true) } }
  const SIDES = 7, BAND = col('#8a5a36'), PALE = col('#efe7d6'), SHADE = col('#c9bca4')
  parts.push(paint(tube(pts, rad, SIDES), (_c, n, k) => brown[Math.floor(k / 2 / SIDES)] ? BAND.clone().multiplyScalar(0.85 + Math.max(0, n.dot(LIGHT)) * 0.3)
    : SHADE.clone().lerp(PALE, Math.max(0, Math.min(1, 0.45 + n.dot(LIGHT) * 0.6))).multiplyScalar(0.96 + r() * 0.08)))
  // the second crown's arm, off the trunk's last bend
  const arm = TP_CROWNS[1].at
  parts.push(tone(tube([along(0.66), [-0.2, 3.35, 0.06], arm], [0.17, 0.14, 0.12], 6), '#d9cdb6', r, 0.12))
  parts.push(...roots(r, 6, 1.0, 0.18, 0.03, 0.2).map(g => paint(g, (_c, n) => col('#8a5532').lerp(col('#c9834e'), Math.max(0, Math.min(1, 0.5 + n.dot(LIGHT) * 0.5))).multiplyScalar(0.94 + r() * 0.12))))
  // the leaves: long blades, flat across, rising a little from the crown then drooping to the tip; upper ones droop least
  const HUE = ['#3c7a2c', '#6fa733', '#c3d342', '#eec04a', '#e98f34']
  for (const C of TP_CROWNS) for (let k = 0; k < C.n + 2; k++) {
    const up = k >= C.n, a = up ? k * 2.1 + 0.5 : k / C.n * Math.PI * 2 + r() * 0.35, L = C.len * (up ? 0.5 : 0.82 + r() * 0.3), droop = up ? -0.1 : 0.22 + r() * 0.4
    const dx = Math.cos(a), dz = -Math.sin(a), o = (out: number, y: number): V => [C.at[0] + dx * out, C.at[1] + y, C.at[2] + dz * out]
    const blade = up ? [o(0, 0), o(L * 0.35, L * 0.45), o(L * 0.65, L * 0.6)] : [o(0, 0), o(L * 0.45, L * 0.24), o(L * 0.92, L * (0.08 - droop))]
    const tip = blade.pop()!, green = r() < 0.35
    parts.push(paint(tube(blade, [0.07, 0.27], 4, tip, 1, 0.12), c => {
      const d = Math.hypot(c.x - C.at[0], c.y - C.at[1], c.z - C.at[2]) / L
      return ramp(green ? HUE.slice(0, 3) : HUE, d * 1.2).multiplyScalar(0.92 + r() * 0.14)
    }))
  }
  return join(parts)
}

const MAKE: Readonly<Record<string, () => G>> = { pearlwood, mirebough, prismspine, tidepalm }
export const DECOR_TREE_IDS = Object.keys(MAKE)
const made = new Map<string, G>()
/** one geometry per tree, built once and shared (never dispose it from a view) */
/** M286 s2: the same baked contact shade as the node trees (trunk foot + roots, crown undersides) */
const built = (f: () => G): G => bakeAO(f(), NODE_TREE_AO)
export function decorTreeGeometry(id: string): G { const f = MAKE[id]; if (!f) throw new Error(`no decor tree ${id}`); let g = made.get(id); if (!g) { g = built(f); made.set(id, g) } return g }
/** a fresh build (tests: the same shape every time) */
export const decorTreeBuild = (id: string): G => { const f = MAKE[id]; if (!f) throw new Error(`no decor tree ${id}`); return built(f) }
