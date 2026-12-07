// ── BETA M153 s1a+: THE FILLER SCENERY, BUILT IN CODE (Alex: generic filler is code). Geometry only; sizes + solidity: scenery.ts FILLER.
// Low-poly, faceted, flat colours in the vertices: one geometry per kind and ONE material for all of them, so a kind is one draw call
// however many stand. Every piece stands with its foot a little under y 0, so a slope shows no gap. Same shape every load (seeded).
// scenery-filler.test.ts holds each to its size and its triangle budget.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bakeAO } from '../shared/bake-ao'

type G = THREE.BufferGeometry
/** a seeded 0..1 stream, so a piece never changes between loads */
export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const lin = (hex: string) => new THREE.Color(hex)
/** flat colour per FACE: `pick(centre, normal, n)` */
export function paint(g0: G, pick: (c: THREE.Vector3, n: THREE.Vector3, k: number) => THREE.Color): G {
  const g = g0.index ? g0.toNonIndexed() : g0; g.deleteAttribute('uv'); g.computeVertexNormals()
  const p = g.getAttribute('position'), col = new Float32Array(p.count * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3()
  for (let k = 0; k < p.count; k += 3) {
    a.fromBufferAttribute(p, k); b.fromBufferAttribute(p, k + 1); c.fromBufferAttribute(p, k + 2)
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize()
    const q = pick(a.add(b).add(c).divideScalar(3), n, k / 3)
    for (let i = 0; i < 3; i++) { col[(k + i) * 3] = q.r; col[(k + i) * 3 + 1] = q.g; col[(k + i) * 3 + 2] = q.b }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g
}
/** one colour, each face a touch lighter or darker */
export function tone(g: G, hex: string, r: () => number, spread = 0.12): G { const base = lin(hex); return paint(g, () => base.clone().multiplyScalar(1 - spread / 2 + r() * spread)) }
export const join = (gs: G[]): G => { const g = mergeGeometries(gs); gs.forEach(x => x.dispose()); if (!g) throw new Error('filler: merge'); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g }
const box = (w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, ry = 0): G => new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z)

// ── rocks: an icosphere with its points pushed in and out, squashed, cut flat by the ground; the big one is three stones. Top faces moss.
function stone(r: () => number, w: number, d: number, h: number, sink: number, moss: boolean, detail = 1): G {
  const g0 = new THREE.IcosahedronGeometry(1, detail), p = g0.getAttribute('position'), push = new Map<string, number>(), v = new THREE.Vector3()
  for (let k = 0; k < p.count; k++) {   // the same point is many vertices: one push per point, so no cracks
    v.fromBufferAttribute(p, k); const id = [v.x, v.y, v.z].map(n => n.toFixed(3)).join()
    let m = push.get(id); if (m === undefined) { m = 0.78 + r() * 0.34; push.set(id, m) }
    v.multiplyScalar(m); p.setXYZ(k, v.x, v.y, v.z)
  }
  g0.computeBoundingBox(); const b = g0.boundingBox!, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3())
  g0.translate(-c.x, -b.min.y, -c.z).scale(w / s.x, (h + sink) / s.y, d / s.z).translate(0, -sink, 0)
  const grey = lin('#a59e92'), dark = lin('#8a8378'), green = lin('#80994f')
  return paint(g0, (f, n) => { const t = Math.max(0, Math.min(1, f.y / h)), q = dark.clone().lerp(grey, 0.35 + t * 0.65).multiplyScalar(0.92 + r() * 0.16); return moss && n.y > 0.72 && f.y > h * 0.55 && r() < 0.7 ? q.lerp(green, 0.6) : q })
}
function rock(size: 's' | 'm' | 'l'): G {
  const r = rng({ s: 11, m: 29, l: 47 }[size])
  if (size === 's') return join([stone(r, 0.5, 0.42, 0.3, 0.14, false)])
  if (size === 'm') return join([stone(r, 1.2, 1, 0.8, 0.4, true), stone(r, 0.46, 0.4, 0.24, 0.14, false, 0).translate(0.5, 0, 0.36)])
  return join([stone(r, 2, 1.75, 1.75, 0.48, true), stone(r, 1.1, 1, 0.8, 0.4, true).rotateY(0.8).translate(0.85, 0, 0.5), stone(r, 0.6, 0.5, 0.35, 0.15, false, 0).translate(-0.8, 0, 0.7)])
}

// ── logs: bark round, pale ends with a ring
const BARK = '#735a39', CUT = '#b48d58', RING = '#8f6b3e'
function round(r: () => number, rad0: number, rad1: number, len: number, sides: number, segs: number, rough: number): G {   // along y, 0..len
  const g0 = new THREE.CylinderGeometry(rad1, rad0, len, sides, segs, true), p = g0.getAttribute('position'), push = new Map<string, number>()
  for (let k = 0; k < p.count; k++) { const id = [p.getX(k), p.getY(k), p.getZ(k)].map(n => n.toFixed(3)).join(); let m = push.get(id); if (m === undefined) { m = 1 - rough + r() * rough; push.set(id, m) }; p.setXYZ(k, p.getX(k) * m, p.getY(k) + len / 2, p.getZ(k) * m) }
  return g0
}
function cap(r: () => number, rad: number, sides: number, y: number, up: boolean): G[] {
  const disc = (q: number, dy: number, hex: string) => tone(new THREE.CircleGeometry(q, sides).rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate(0, y + (up ? dy : -dy), 0), hex, r, 0.06)
  return [disc(rad, 0, CUT), disc(rad * 0.62, 0.006, RING), disc(rad * 0.46, 0.012, CUT)]
}
function logFallen(): G {
  const r = rng(71), R = 0.27
  const parts = [tone(round(r, R, R * 0.86, 2.4, 9, 4, 0.1), BARK, r, 0.22), ...cap(r, R * 0.95, 9, 0.02, false), ...cap(r, R * 0.82, 9, 2.38, true)]
  const body = join(parts).rotateZ(-Math.PI / 2).translate(-1.2, R * 0.82, 0)
  const twig = tone(round(r, 0.075, 0.05, 0.32, 6, 1, 0.05), BARK, r, 0.2).rotateX(0.75).rotateZ(-0.3).translate(0.35, R * 1.45, 0.1)
  const tip = tone(new THREE.CircleGeometry(0.05, 6).rotateX(-Math.PI / 2).translate(0, 0.32, 0), CUT, r, 0.05).rotateX(0.75).rotateZ(-0.3).translate(0.35, R * 1.45, 0.1)
  const moss = [[-0.7, 0.34], [-0.25, 0.26], [0.75, 0.3]].map(([x, w]) => tone(new THREE.IcosahedronGeometry(0.2, 0).scale(w / 0.2, 0.22, 0.75).translate(x, R * 1.72, 0.02), '#80994f', r, 0.2))
  return join([body, twig, tip, ...moss])
}
function stump(): G {
  const r = rng(83), parts = [tone(round(r, 0.36, 0.28, 0.55, 9, 2, 0.08).translate(0, -0.1, 0), BARK, r, 0.22), ...cap(r, 0.27, 9, 0.445, true)]
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + r() * 0.5; parts.push(tone(new THREE.ConeGeometry(0.12, 0.44, 5).rotateZ(2.0).translate(-0.34, 0.07, 0).rotateY(a), BARK, r, 0.2)) }
  return join(parts)
}

// ── post-and-rail fence. A straight piece is FENCE_LEN long and ends on a post each end; a neighbour's post is the same post, so the
//    two run on as one fence (scenery.ts ends + endSnap put them there). Posts are square and true: two in one place show as one.
export const FENCE_LEN = 2
const WOOD = ['#a07e54', '#97764a']
const post = (x: number, z: number): G => join([paint(new THREE.BoxGeometry(0.15, 1.35, 0.15).translate(x, 0.375, z), (f, n) => lin(n.y > 0.5 ? CUT : Math.abs(n.x) > 0.5 ? '#8c6c45' : '#866641')), paint(new THREE.ConeGeometry(0.106, 0.08, 4).rotateY(Math.PI / 4).translate(x, 1.09, z), () => lin('#a5834f'))])
function rails(r: () => number, len: number): G[] {   // from x 0 to len
  return [0.42, 0.82].map((y, k) => tone(box(len, 0.12, 0.07, len / 2, y, 0), WOOD[k], r, 0.1))
}
function fence(): G { const r = rng(5); return join([post(-1, 0), post(1, 0), ...rails(r, FENCE_LEN).map(g => g.translate(-1, 0, 0))]) }
function fenceCorner(): G { const r = rng(6); return join([post(0, 0), post(1, 0), post(0, 1), ...rails(r, 1), ...rails(r, 1).map(g => g.rotateY(-Math.PI / 2))]) }
// ── M335 s1: a shop's CASH REGISTER (props as POI: a placed one is a storefront's counter, world/prop-roles.ts). A plank counter with a
//    lighter top, and on it an iron till on a brass base: a slanted key face and a drawer toward the keeper (+z), a brass card up top.
function register(): G {
  const r = rng(13), slant = (w: number, h: number, d: number, x: number, y: number, z: number, rx: number) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z)
  const parts = [tone(box(1.3, 0.92, 0.58, 0, 0.46, 0), '#7a5a36', r, 0.08), tone(box(1.4, 0.06, 0.68, 0, 0.95, 0), '#a5834f', r, 0.05)]
  for (const x of [-0.42, 0, 0.42]) parts.push(tone(box(0.36, 0.7, 0.02, x, 0.46, 0.3), '#6b4e2e', r, 0.06))   // the front's panels
  parts.push(tone(box(0.5, 0.08, 0.4, 0.28, 1.02, -0.02), '#b08a3c', r, 0.05), tone(box(0.46, 0.22, 0.26, 0.28, 1.17, -0.08), '#3e4a3f', r, 0.06),
    tone(slant(0.44, 0.03, 0.2, 0.28, 1.14, 0.1, 0.55), '#2f3830', r, 0.05), tone(box(0.4, 0.06, 0.02, 0.28, 1.03, 0.19), '#8f6e2c', r, 0.05),
    tone(box(0.3, 0.13, 0.035, 0.28, 1.34, -0.17), '#c49a46', r, 0.04))
  return join(parts)
}
// ── M336 s2: the TRAVELERS STATION as a piece (props as POI 'station', world/prop-roles.ts): a flagstone pad, two posts toward the back
//    (-z), a crossbeam with a planked board under it (no words yet: a texture pass) and a brass lamp; the keeper comes from +z.
function station(): G {
  const r = rng(19), parts = [tone(box(2.6, 0.1, 1.6, 0, 0.05, 0), '#8c8a82', r, 0.08)]
  for (const x of [-0.65, 0.65]) for (const z of [-0.4, 0.4]) parts.push(tone(box(1.24, 0.02, 0.76, x, 0.11, z), '#9c9a91', r, 0.07))   // its flagstones
  for (const x of [-1.05, 1.05]) parts.push(tone(box(0.18, 2.45, 0.18, x, 1.3, -0.4), '#6b4e2e', r, 0.08))
  parts.push(tone(box(2.5, 0.16, 0.2, 0, 2.48, -0.4), '#5c4228', r, 0.06), tone(box(1.9, 0.56, 0.07, 0, 2.05, -0.38), '#a5834f', r, 0.06),
    tone(box(1.98, 0.05, 0.09, 0, 2.34, -0.38), '#866641', r, 0.05), tone(box(1.98, 0.05, 0.09, 0, 1.76, -0.38), '#866641', r, 0.05),
    tone(box(0.16, 0.22, 0.16, 1.05, 2.25, -0.2), '#c49a46', r, 0.04), tone(box(0.1, 0.12, 0.1, 1.05, 2.22, -0.2), '#f0d27a', r, 0.02))
  return join(parts)
}
// ── M345 s2: the CARD TABLE (props as POI 'cards', world/prop-roles.ts): a square plank table on one pedestal with a green baize top,
//    the deck in the middle, a card dealt at each seat and a block stool at each side (12 boxes: the kit's triangle budget). Blocks at
//    the table only (the stools are walkable).
function cardTable(): G {
  const r = rng(23), parts = [tone(box(1.1, 0.06, 1.1, 0, 0.77, 0), '#7a5a36', r, 0.06), tone(box(0.92, 0.012, 0.92, 0, 0.806, 0), '#2f5a3c', r, 0.05),
    tone(box(0.2, 0.74, 0.2, 0, 0.37, 0), '#6b4e2e', r, 0.08),
    tone(box(0.09, 0.04, 0.13, 0, 0.832, 0, 0, 0.3), '#e9dfc6', r, 0.03)]   // the deck
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, cx = Math.sin(a), cz = Math.cos(a)
    parts.push(tone(box(0.09, 0.006, 0.13, cx * 0.32, 0.815, cz * 0.32, 0, a + 0.2), '#e9dfc6', r, 0.03),   // a dealt card
      tone(box(0.38, 0.46, 0.38, cx * 0.91, 0.23, cz * 0.91, 0, a), '#a5834f', r, 0.06))   // its stool
  }
  return join(parts)
}
// ── a blank sign: a post, a planked board, no words
function sign(boards: readonly string[] = ['#a5834f', '#ad8b57', '#9c7b49']): G {
  const r = rng(9), parts = [tone(box(0.13, 1.85, 0.13, 0, 0.625, -0.02), '#866641', r, 0.1)]
  for (let k = 0; k < 3; k++) parts.push(tone(box(1.1, 0.185, 0.06, (k - 1) * 0.012, 1.0 + k * 0.2, 0.075, (k - 1) * 0.008), boards[k], r, 0.05))
  for (const x of [-0.42, 0.42]) parts.push(tone(box(0.075, 0.6, 0.035, x, 1.2, 0.118), '#7a5d3a', r, 0.06))
  return join(parts)
}

// ── plants: three-sided tapered blades (a blade has volume, so it lights from every side); a blade leans out and droops
function blade(r: () => number, len: number, w: number, lean: number, yaw: number, x: number, z: number, hex: string, tipHex: string): G {
  const g0 = new THREE.CylinderGeometry(0.001, w, len, 3, 2, true).translate(0, len / 2 - 0.06, 0), p = g0.getAttribute('position'), a = lin(hex), b = lin(tipHex)
  for (let k = 0; k < p.count; k++) { const t = Math.max(0, p.getY(k) / len); p.setX(k, p.getX(k) + lean * len * t * t); p.setY(k, p.getY(k) * (1 - Math.abs(lean) * 0.22 * t)) }
  const s = 0.94 + r() * 0.12
  return paint(g0, f => a.clone().lerp(b, Math.max(0, Math.min(1, f.y / len))).multiplyScalar(s)).rotateY(yaw).translate(x, 0, z)
}
function ring(r: () => number, n: number, rad: number, f: (k: number, a: number, x: number, z: number) => G[]): G[] {
  const out: G[] = []
  for (let k = 0; k < n; k++) { const a = k * 2.39996 + r() * 0.4, q = rad * Math.sqrt((k + 0.4) / n); out.push(...f(k, a, Math.cos(a) * q, Math.sin(a) * q)) }
  return out
}
function grass(): G { const r = rng(17); return join(ring(r, 22, 0.24, (k, a, x, z) => [blade(r, 0.5 + r() * 0.32, 0.04, 0.22 + r() * 0.4, -a, x, z, '#6a9a3f', k % 3 ? '#a6cf62' : '#c2dc7c')])) }
function reeds(): G {
  const r = rng(23)
  const stems = ring(r, 9, 0.36, (k, a, x, z) => {
    const h = 1.1 + r() * 0.5, tilt = 0.03 + r() * 0.07, out: G[] = [tone(new THREE.CylinderGeometry(0.014, 0.02, h + 0.2, 4, 1, true).translate(0, (h - 0.2) / 2, 0), '#86a657', r, 0.1)]
    if (k % 4 !== 3) out.push(tone(new THREE.CylinderGeometry(0.042, 0.046, 0.24, 6).translate(0, h - 0.04, 0), '#8a5a33', r, 0.16), tone(new THREE.ConeGeometry(0.012, 0.14, 4).translate(0, h + 0.15, 0), '#8a9a52', r, 0.1))
    return out.map(g => g.rotateZ(-tilt).rotateY(-a).translate(x, 0, z))
  })
  const leaves = ring(r, 17, 0.38, (_k, a, x, z) => [blade(r, 0.8 + r() * 0.5, 0.042, 0.12 + r() * 0.3, -a + r(), x, z, '#648c47', '#adc96e')])
  return join([...stems, ...leaves])
}
/** petals round a button; each head faces up and a little out */
function flowers(petal: string, heart: string, seed: number): G {
  const r = rng(seed)
  const heads = ring(r, 8, 0.27, (_k, a, x, z) => {
    const h = 0.22 + r() * 0.2, s = 0.85 + r() * 0.35, out: G[] = [tone(new THREE.CylinderGeometry(0.009, 0.012, h + 0.05, 3, 1, true).translate(0, (h - 0.05) / 2, 0), '#5c8a3c', r, 0.1)]
    const head: G[] = []
    for (let p = 0; p < 5; p++) head.push(tone(new THREE.OctahedronGeometry(0.058, 0).scale(1, 0.32, 0.66).rotateZ(0.28).translate(0.062, 0.012, 0).rotateY(p / 5 * Math.PI * 2), petal, r, 0.1))
    head.push(tone(new THREE.OctahedronGeometry(0.034, 0).scale(1, 0.7, 1).translate(0, 0.02, 0), heart, r, 0.1))
    out.push(...head.map(g => g.scale(s, s, s).rotateZ(-0.35).translate(0, h, 0)))
    return out.map(g => g.rotateY(-a).translate(x, 0, z))
  })
  const leaves = ring(r, 14, 0.3, (_k, a, x, z) => [blade(r, 0.22 + r() * 0.12, 0.04, 0.5 + r() * 0.4, -a, x, z, '#5f8f40', '#9cc962')])
  return join([...heads, ...leaves])
}

// ── M168 s2: water lilies (y 0 = the water's surface): round notched pads with a pale rim and a low skirt; a cup of pointed petals
function pad(r: () => number, rad: number, x: number, z: number, yaw: number): G[] {
  const notch = 0.5, n = 13, top = new THREE.CircleGeometry(rad, n, notch / 2, Math.PI * 2 - notch).rotateX(-Math.PI / 2), p = top.getAttribute('position')
  for (let k = 1; k < p.count; k++) { const m = 0.96 + r() * 0.06; p.setXYZ(k, p.getX(k) * m, 0.026 + r() * 0.008, p.getZ(k) * m) }
  p.setY(0, 0.016)
  const rim: number[] = []
  for (let k = 1; k < p.count - 1; k++) { const a = [p.getX(k), p.getY(k), p.getZ(k)], b = [p.getX(k + 1), p.getY(k + 1), p.getZ(k + 1)], s = 0.93; rim.push(...a, a[0] * s, -0.03, a[2] * s, ...b, ...b, a[0] * s, -0.03, a[2] * s, b[0] * s, -0.03, b[2] * s) }
  const skirt = new THREE.BufferGeometry(); skirt.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3)); skirt.setAttribute('normal', new THREE.Float32BufferAttribute(rim.length, 3)); skirt.setAttribute('uv', new THREE.Float32BufferAttribute(rim.length / 3 * 2, 2))
  return [tone(top, '#5f9a56', r, 0.2), tone(skirt, '#9cc46c', r, 0.08)].map(g => g.rotateY(yaw).translate(x, 0, z))
}
function lilyPads(): G { const r = rng(53); return join([[0.5, -0.4, 0.12], [0.4, 0.5, -0.3], [0.33, 0.42, 0.46], [0.24, -0.1, -0.5], [0.17, -0.02, 0.66]].flatMap(([q, x, z], k) => pad(r, q, x, z, k * 2.1 + r()))) }
function waterLily(): G {
  const r = rng(59), petals = (n: number, len: number, up: number, hex: string, off: number) => Array.from({ length: n }, (_, k) => tone(new THREE.OctahedronGeometry(len / 2, 0).scale(1, 0.22, 0.5).translate(len / 2, 0, 0).rotateZ(up).translate(0.02, 0.05, 0).rotateY((k + off) / n * Math.PI * 2), hex, r, 0.08))
  return join([...pad(r, 0.45, 0, 0, 0.6), ...petals(9, 0.26, 0.42, '#e9b9cf', 0), ...petals(7, 0.24, 0.95, '#f7e6ee', 0.5), tone(new THREE.OctahedronGeometry(0.055, 0).translate(0.02, 0.1, 0), '#e6c877', r, 0.1)])
}

// ── M431 s1 (Alex 12-07 "set up the obstacle course myself in creative"): the STATION COURSE's pieces, placed on Nyx in the World
//    Builder (graybox, the course view's own colours). The game draws its live course from them (station-course.ts coursePieces), not these.
function courseStart(): G {
  const r = rng(71), parts = [tone(box(2.4, 0.06, 2.4, 0, 0.03, 0), '#3fae6a', r, 0.06)]
  for (const x of [-1.2, 1.2]) parts.push(tone(box(0.2, 2.8, 0.2, x, 1.4, 0), '#3b3530', r, 0.06))
  parts.push(tone(box(2.6, 0.3, 0.08, 0, 2.7, 0), '#3fae6a', r, 0.04))
  return join(parts)
}
function courseSpot(): G {
  const r = rng(73)
  return join([tone(box(2, 0.06, 2, 0, 0.03, 0), '#e0b23c', r, 0.06), tone(box(0.15, 2.2, 0.15, 0, 1.1, -0.9), '#3b3530', r, 0.06), tone(box(0.6, 0.35, 0.04, 0.3, 2.0, -0.9), '#e0b23c', r, 0.04)])
}
function courseTarget(moving: boolean): G {
  const r = rng(moving ? 79 : 83), parts = [tone(box(0.08, 0.85, 0.08, 0, 0.425, 0), '#3b3530', r, 0.06), tone(box(0.62, 0.9, 0.05, 0, 1.25, 0), moving ? '#e8c9b8' : '#e8dcc2', r, 0.04),
    tone(box(0.3, 0.3, 0.02, 0, 1.25, 0.035), '#8c2f24', r, 0.04)]
  if (moving) parts.push(tone(box(2, 0.04, 0.3, 0, 0.02, 0), '#c8553d', r, 0.04))   // its track: it runs side to side along this
  return join(parts)
}

const MAKE: Readonly<Record<string, () => G>> = {
  'rock-small': () => rock('s'), 'rock-medium': () => rock('m'), 'rock-large': () => rock('l'),
  'lily-pads': lilyPads, 'water-lily': waterLily, 'log-fallen': logFallen, stump, fence, 'fence-corner': fenceCorner, register, station, 'card-table': cardTable, sign: () => sign(), reeds, 'grass-tall': grass,
  // M332: the three radio studios' signs (the sign's shape, each studio's board colour; the words are owed: a texture pass)
  'studio-lastdark': () => sign(['#33456e', '#3b4e7a', '#2d3d62']), 'studio-duskfall': () => sign(['#a8622c', '#b56d33', '#9a5826']), 'studio-deep-night': () => sign(['#4a2a4a', '#553154', '#3f2440']),
  'course-start': courseStart, 'course-spot': courseSpot, 'course-target': () => courseTarget(false), 'course-mover': () => courseTarget(true),   // M431 s1
  'flowers-white': () => flowers('#f4f1e6', '#e8b93c', 31), 'flowers-yellow': () => flowers('#f2c63d', '#9a5f22', 37), 'flowers-violet': () => flowers('#9a78d6', '#f0d27a', 41),
}
export const FILLER_IDS = Object.keys(MAKE)
/** M286 s2: baked contact shade per piece (metres above the ground it reaches); plants and water lilies keep their colour untouched */
export const FILLER_AO: Readonly<Record<string, number>> = { 'rock-small': 0.18, 'rock-medium': 0.35, 'rock-large': 0.6, 'log-fallen': 0.3, stump: 0.25, fence: 0.3, 'fence-corner': 0.3, sign: 0.3, register: 0.3, station: 0.3, 'card-table': 0.3, 'studio-lastdark': 0.3, 'studio-duskfall': 0.3, 'studio-deep-night': 0.3 }
export function fillerGeometry(id: string): G { const f = MAKE[id]; if (!f) throw new Error(`no filler piece ${id}`); const g = f(), r = FILLER_AO[id]; return r ? bakeAO(g, { radius: r }) : g }
let mat: THREE.MeshLambertMaterial | null = null
export const fillerMaterial = () => (mat ??= new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
/** M168: a tilted fence's own shear: y climbs along its x and z */
export const tiltMatrix = (t: readonly [number, number] | undefined, m = new THREE.Matrix4()) => m.set(1, 0, 0, 0, t?.[0] ?? 0, 1, t?.[1] ?? 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)
