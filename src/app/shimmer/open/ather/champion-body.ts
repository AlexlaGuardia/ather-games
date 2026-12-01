// THE HOLLOW CHAMPION'S BODY, REWORK LOOK (BETA M357 model slice 1). Pure three, no React. NOT WIRED: the live game still
// draws combat-layer.tsx ChampionBody; this file feeds the look bench (/shimmer/dev/champion) until Alex picks A / B / C.
// CANON design-briefs/hollow-champion.md (RULED 12-01) over design-briefs/hollows.md (LOCKED 11-25):
//   • 2.5-3x keeper height, the keeper fits inside its torso, still almost a person (SIZE)
//   • ROOTED UNTIL ROUSED: it stands in its leak column, fed from below; roused, it tears free and comes; the column STAYS
//   • arms REOPENED: long heavy arms that drag and reach; goop, no claws, no hands with fingers to count
//   • the laws every Hollow keeps: near-black wet grey (hollow-goop.ts's surface, no emissive), a NUCLEUS (densest at the
//     chest, where it gathers), no face / eyes / mouth / kit / glow / gore, always visibly losing itself (sags, drips),
//     the crown of drips kept and GROWN (a slow fall of it off the head and shoulders that never finishes)
// Built the house way (walker-body.ts): a distance field of melted limbs, meshed ONCE by surface nets, plus thread-and-bead
// drips. Shapes are in a NORMALIZED frame (crown of the head = 1, feet / ground on y = 0, +z its front); the caller scales by
// `CHAMP_VARIANTS[v].keepers * keeper height`. Static per (variant, pose) for the look; the rig is the wiring slice's.
import * as THREE from 'three'
import { goopMaterial, sharedGoop } from './hollow-goop'

type V = [number, number, number]
export type ChampVariant = 'A' | 'B' | 'C'
export type ChampPose = 'rooted' | 'free' | 'loose' | 'stump'
/** BETA M357 model s2 (Alex 12-01 ~13:4x): the silhouette the game draws behind ?champ2=1 = C, the mantle */
export const CHAMP2_MODEL: ChampVariant = 'C'
export const CHAMP_VARIANT_IDS: ChampVariant[] = ['A', 'B', 'C']

/** the dials one silhouette is made of (all normalized to its own height) */
export interface ChampShape {
  label: string
  /** height in keeper heights (ruled 2.5-3) */
  keepers: number
  /** shoulder half-width */
  shoulder: number
  /** torso thickness multiplier */
  bulk: number
  /** upper arm / forearm / run-out lengths */
  arm: [number, number, number]
  /** arm radius at the shoulder / the forearm's sag / the run-out's end */
  armR: [number, number, number]
  /** leak column radius at the waist / at the ground */
  column: [number, number]
  /** how far the head hangs forward and down between the shoulders (0 upright .. 1 sunk) */
  hunch: number
  /** how far the upper body stoops forward from the waist (radians) */
  stoop: number
  /** crown of drips: how many, and their longest length */
  crown: number
  crownLen: number
}
export const CHAMP_VARIANTS: Record<ChampVariant, ChampShape> = {
  A: { label: 'A: the reacher', keepers: 2.75, shoulder: 0.2, bulk: 1, arm: [0.3, 0.36, 0.26], armR: [0.045, 0.066, 0.04], column: [0.1, 0.22], hunch: 0.4, stoop: 0.3, crown: 18, crownLen: 0.16 },
  B: { label: 'B: the pillar', keepers: 2.5, shoulder: 0.23, bulk: 1.2, arm: [0.27, 0.29, 0.17], armR: [0.058, 0.085, 0.06], column: [0.15, 0.3], hunch: 0.2, stoop: 0.12, crown: 24, crownLen: 0.2 },
  C: { label: 'C: the mantle', keepers: 3, shoulder: 0.21, bulk: 0.95, arm: [0.33, 0.38, 0.28], armR: [0.04, 0.056, 0.034], column: [0.09, 0.2], hunch: 0.8, stoop: 0.5, crown: 30, crownLen: 0.26 },
}

// ── the field ──
/** a melted limb: a cone with round ends, radius ra at a .. rb at b; `flat` squeezes it front to back */
interface Limb { a: V; b: V; ra: number; rb: number; flat?: number; k: number }
function limb(L: Limb, x: number, y: number, z: number): number {
  const f = L.flat ?? 1, ax = L.a[0], ay = L.a[1], az = L.a[2] * f, bx = L.b[0] - ax, by = L.b[1] - ay, bz = L.b[2] * f - az
  const px = x - ax, py = y - ay, pz = z * f - az, l2 = bx * bx + by * by + bz * bz, t = l2 ? Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l2)) : 0
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (L.ra + (L.rb - L.ra) * t)
}
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
const add = (p: V, q: V): V => [p[0] + q[0], p[1] + q[1], p[2] + q[2]]
const mul = (p: V, s: number): V => [p[0] * s, p[1] * s, p[2] * s]
const unit = (p: V): V => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / l, p[1] / l, p[2] / l] }
/** turn a point about the x axis through (0, py, pz): + leans the top toward +z */
const leanX = (p: V, a: number, py: number, pz: number): V => { const y = p[1] - py, z = p[2] - pz, c = Math.cos(a), s = Math.sin(a); return [p[0], py + y * c - z * s, pz + y * s + z * c] }

/** one drip: a thread and its bead off the skin, pointing `dir` */
export interface Drip { top: V; dir: V; len: number; r: number }
export interface ChampParts { limbs: Limb[]; drips: Drip[]; core: V; head: V; height: number }

/** the limbs + drips of one variant in one pose, scaled so the ROOTED body's crown stands at exactly 1 (so `keepers` is
 *  its true height; torn free it stoops lower). Pure. */
export function championParts(v: ChampVariant, pose: ChampPose): ChampParts {
  const top = partsTop(rawParts(v, 'rooted')), k = 1 / top, sc = (p: V): V => mul(p, k), P = rawParts(v, pose)
  return { limbs: P.limbs.map(l => ({ ...l, a: sc(l.a), b: sc(l.b), ra: l.ra * k, rb: l.rb * k, k: l.k * k })), drips: P.drips.map(d => ({ ...d, top: sc(d.top), len: d.len * k, r: d.r * k })), core: sc(P.core), head: sc(P.head), height: partsTop(P) * k }
}
/** the highest point of a set of limbs (ground = 0) */
export const partsTop = (P: ChampParts): number => P.limbs.reduce((m, l) => Math.max(m, l.a[1] + l.ra, l.b[1] + l.rb), 0)
function rawParts(v: ChampVariant, pose: ChampPose): ChampParts {
  const S = CHAMP_VARIANTS[v], free = pose !== 'rooted', B = S.bulk, sh = S.shoulder
  const up: Limb[] = [], upDrips: Drip[] = [], drips: Drip[] = []
  // (built upright, then STOOPED forward from the waist: the head comes down and out over you)
  // the head: a small dome sunk forward between shoulders that stand higher than it (no neck, no face)
  const head: V = [0, 0.875 - S.hunch * 0.05, 0.06 + S.hunch * 0.06]
  up.push({ a: add(head, [0, 0.01, 0]), b: add(head, [0, -0.02, -0.01]), ra: 0.068, rb: 0.072, k: 0.05 })
  up.push({ a: add(head, [0, -0.03, -0.02]), b: [0, 0.8, -0.02], ra: 0.075, rb: 0.11 * B, k: 0.06 })                  // the dome runs into the yoke
  // the shoulders: two heavy mounds and the yoke between them; behind, the hump the slow fall pours off
  for (const s of [-1, 1]) up.push({ a: [s * sh, 0.865, -0.02], b: [s * sh * 0.92, 0.84, -0.03], ra: 0.085 * B, rb: 0.08 * B, k: 0.07 })
  up.push({ a: [-sh, 0.845, -0.03], b: [sh, 0.845, -0.03], ra: 0.07 * B, rb: 0.07 * B, k: 0.08 })
  up.push({ a: [0, 0.9, -0.07], b: [0, 0.72, -0.09], ra: (0.09 + S.hunch * 0.04) * B, rb: 0.11 * B, flat: 1.15, k: 0.09 })
  // the chest, deep and wide, sagging to a narrower waist; the NUCLEUS a dense swell low in the chest (where it gathers back to)
  const core: V = [0, 0.63, 0.06]
  up.push({ a: [0, 0.83, -0.01], b: [0, 0.64, 0.03], ra: 0.17 * B, rb: 0.14 * B, flat: 1.35, k: 0.1 })
  up.push({ a: core, b: add(core, [0, -0.03, 0.01]), ra: 0.1 * B, rb: 0.095 * B, k: 0.07 })
  up.push({ a: [0, 0.62, 0.03], b: [0, 0.45, 0.0], ra: 0.12 * B, rb: 0.095 * B, flat: 1.2, k: 0.1 })
  // THE CROWN OF DRIPS, grown: thick runs off the dome, the yoke and the hump that never finish falling, threads past them
  const n = S.crown
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + 0.2, ring = i % 2, hx = Math.cos(a), hz = Math.sin(a), onHead = i % 3 !== 2
    const top: V = onHead ? add(head, [hx * 0.052, 0.05 - ring * 0.02, hz * 0.052]) : [hx * sh * 1.05, 0.88 - ring * 0.02, hz * 0.07 - 0.04]
    const len = S.crownLen * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.93 + 0.7))), out = onHead ? 0.45 : 0.3
    up.push({ a: top, b: add(top, [hx * len * out, -len, hz * len * out]), ra: 0.032, rb: 0.017, k: 0.035 })
    upDrips.push({ top: add(top, [hx * len * out, -len + 0.005, hz * len * out]), dir: [hx * 0.15, -1, hz * 0.15], len: len * 0.6, r: 0.009 })
  }
  for (const [x, z, len] of [[0.08, 0.13, 0.08], [-0.1, 0.11, 0.11], [0.02, 0.15, 0.06]] as const) upDrips.push({ top: [x, 0.5, z], dir: [0, -1, 0.05], len, r: 0.01 })
  const stoop = (p: V): V => leanX(p, S.stoop, 0.45, 0)
  const body: Limb[] = up.map(l => ({ ...l, a: stoop(l.a), b: stoop(l.b) }))
  for (const d of upDrips) drips.push({ ...d, top: stoop(d.top) })
  const L: Limb[] = []
  if (!free) {
    // ROOTED: below the waist it does not end; it runs down into a column of grey that flares into the leak
    const [c0, c1] = S.column
    L.push({ a: [0, 0.42, 0], b: [0, 0.16, 0], ra: c0 * B, rb: (c0 + c1) * 0.5 * B, k: 0.1 })
    L.push({ a: [0, 0.16, 0], b: [0, -0.02, 0], ra: (c0 + c1) * 0.5 * B, rb: c1 * B, k: 0.08 })
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.4, r = c1 * (1.05 + 0.3 * Math.sin(i * 2.3))   // roots of it spilling out over the ground
      L.push({ a: [Math.cos(a) * c1 * 0.6, 0.06, Math.sin(a) * c1 * 0.6], b: [Math.cos(a) * r * 1.5, 0.0, Math.sin(a) * r * 1.5], ra: 0.045, rb: 0.02, k: 0.06 }) }
  } else {
    // TORN FREE: the waist pours down into two heavy melting stumps, a spill under them; the torn strands trail back
    for (const s of [-1, 1]) {
      L.push({ a: [s * 0.06, 0.42, 0.0], b: [s * 0.12, 0.2, 0.02], ra: 0.115 * B, rb: 0.1 * B, k: 0.08 })
      L.push({ a: [s * 0.12, 0.2, 0.02], b: [s * 0.15, 0.02, 0.05], ra: 0.1 * B, rb: 0.135 * B, k: 0.06 })
    }
    for (const [x, len, r] of [[-0.05, 0.42, 0.03], [0.04, 0.3, 0.035], [0.1, 0.22, 0.025]] as const)   // strands still reaching back for the column
      L.push({ a: [x, 0.36, -0.08], b: [x * 1.5, 0.3 - len * 0.5, -0.08 - len], ra: r, rb: 0.006, k: 0.05 })
  }
  // the arms: long, heavy, sagging to a sack at the forearm and running out to a blunt end (no hand, nothing to count)
  const [l1, l2, l3] = S.arm, [r1, r2, r3] = S.armR
  for (const s of [-1, 1]) {
    const sp: V = stoop([s * (sh + 0.03), 0.84, -0.02])
    // rooted: both hang, a little forward and out, the ends dragging the ground. Free: the near arm REACHES for you,
    // the far one drags behind
    const reach = free && s > 0
    // M357 model s2: the reaching arm is no trunk: the upper arm drops out of the shoulder, the elbow hangs, the forearm sags
    // under its own weight into a sack that bellies down, and the run-out droops to drag its end (a heavy dragging reach)
    const d1 = unit(reach ? [s * 0.3, -0.85, 0.6] : free ? [s * 0.35, -1, -0.25] : [s * 0.28, -1, 0.12])
    const d2 = unit(reach ? [s * 0.04, 0.05, 1] : free ? [s * 0.15, -1, -0.45] : [s * 0.08, -1, 0.2])
    const d3 = unit(reach ? [-s * 0.08, -1, 0.75] : free ? [s * 0.1, -0.5, -1] : [s * 0.05, -1, 0.35])
    const el = add(sp, mul(d1, l1)), wr = add(el, mul(d2, l2)), end = add(wr, mul(d3, l3))
    body.push({ a: sp, b: el, ra: r1 * B, rb: r1 * 0.85 * B, k: 0.06 })
    if (reach) {   // the forearm bends: it bellies down between elbow and wrist (a sag, not a straight run)
      const mid = add(mul(add(el, wr), 0.5), [0, -0.11, -0.02])   // M357 ooze: Alex 'still reads straight': a deeper belly
      body.push({ a: el, b: mid, ra: r1 * 0.8 * B, rb: r2 * 1.12 * B, k: 0.05 })
      body.push({ a: mid, b: wr, ra: r2 * 1.12 * B, rb: r2 * 0.9 * B, k: 0.05 })
      body.push({ a: add(mid, [0, -r2 * 0.6, 0]), b: add(mid, [0, -r2 * 1.6, 0.01]), ra: r2 * 0.7 * B, rb: r2 * 0.35, k: 0.04 })   // the sack's low lip
      for (let i = 0; i < 6; i++) { const t = i / 5, p = i < 3 ? add(mul(el, 1 - t * 1.6), mul(mid, t * 1.6)) : add(mul(mid, 1 - (t - 0.5) * 2), mul(wr, (t - 0.5) * 2))
        drips.push({ top: add(p, [0, -r2 * B * (i === 2 ? 1.5 : 0.85), 0]), dir: [0, -1, 0.04], len: 0.05 + 0.04 * ((i * 5) % 3), r: 0.009 }) }   // it drips all along the reach
    } else body.push({ a: el, b: wr, ra: r1 * 0.8 * B, rb: r2 * B, k: 0.05 })   // the forearm sags heavier toward its end
    body.push({ a: wr, b: end, ra: r2 * 0.95 * B, rb: r3 * B, k: 0.05 })
    // where an end meets the ground it spreads in a smear (rooted, and the dragged arm)
    if (end[1] < 0.06) body.push({ a: [end[0], 0.01, end[2]], b: [end[0] + s * 0.05, 0.0, end[2] + (free ? -0.12 : 0.1)], ra: r3 * 1.2 * B, rb: r3 * 0.7, k: 0.05 })
    // drips off the forearm and the run-out
    for (let i = 0; i < 3; i++) { const p = add(wr, mul(unit([wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]]), -0.05 * i)); drips.push({ top: add(p, [0, -r2 * B * 0.8, 0]), dir: [0, -1, 0], len: 0.04 + 0.025 * ((i * 7) % 3), r: 0.008 }) }
    if (end[1] > 0.08) drips.push({ top: add(end, [0, -r3, 0]), dir: [0, -1, 0], len: 0.09, r: 0.011 })
  }
  let limbs = body.concat(L)
  // the torn-free body comes forward, leaning into you, its top over its feet; the column stays where it stood
  if (free) {
    const lean = 0.2, lz = 0.36, dy = -0.04
    const mv = (p: V): V => add(leanX(p, lean, 0.05, 0), [0, dy, lz])
    limbs = limbs.map(l => ({ ...l, a: mv(l.a), b: mv(l.b) }))
    for (const d of drips) { d.top = mv(d.top) }
    const bodyN = limbs.length, dripN = drips.length
    // the column it tore out of: still standing in the leak, torn ragged at the top, sagging
    const [c0, c1] = S.column
    limbs.push({ a: [0, 0.34, -0.2], b: [0, 0.14, -0.2], ra: c0 * 0.8 * B, rb: (c0 + c1) * 0.5 * B, k: 0.1 })
    limbs.push({ a: [0, 0.14, -0.2], b: [0, -0.02, -0.2], ra: (c0 + c1) * 0.5 * B, rb: c1 * B, k: 0.08 })
    for (const [x, z, h] of [[0.04, 0.02, 0.1], [-0.05, -0.03, 0.07], [0.0, 0.05, 0.05]] as const)
      limbs.push({ a: [x, 0.34, -0.2 + z], b: [x * 1.6, 0.34 + h, -0.2 + z + 0.05], ra: 0.03, rb: 0.008, k: 0.04 })   // the torn lip
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.4, r = c1 * (1.05 + 0.3 * Math.sin(i * 2.3))
      limbs.push({ a: [Math.cos(a) * c1 * 0.6, 0.06, Math.sin(a) * c1 * 0.6 - 0.2], b: [Math.cos(a) * r * 1.5, 0.0, Math.sin(a) * r * 1.5 - 0.2], ra: 0.045, rb: 0.02, k: 0.06 }) }
    for (const [x, z] of [[-0.03, 0.12], [0.06, 0.05]] as const) drips.push({ top: [x, 0.33, -0.2 + z], dir: [0, -1, 0], len: 0.07, r: 0.01 })
    // M357 model s2: the game moves the body and leaves the column at the node, so it draws them apart. LOOSE = the torn-free body
    // alone, its feet back over the origin; STUMP = the torn column alone, standing on the origin
    const back = (p: V): V => [p[0], p[1], p[2] - lz], fwd = (p: V): V => [p[0], p[1], p[2] + 0.2]
    if (pose === 'loose') return { limbs: limbs.slice(0, bodyN).map(l => ({ ...l, a: back(l.a), b: back(l.b) })), drips: drips.slice(0, dripN).map(d => ({ ...d, top: back(d.top) })), core: back(add(leanX(stoop(core), 0.2, 0.05, 0), [0, -0.04, 0.36])), head: back(mv(stoop(head))), height: 0 }
    if (pose === 'stump') return { limbs: limbs.slice(bodyN).map(l => ({ ...l, a: fwd(l.a), b: fwd(l.b) })), drips: drips.slice(dripN).map(d => ({ ...d, top: fwd(d.top) })), core: [0, 0.2, 0], head: [0, 0.34, 0], height: 0 }
  }
  return { limbs, drips, core: free ? add(leanX(stoop(core), 0.2, 0.05, 0), [0, -0.04, 0.36]) : stoop(core), head: stoop(head), height: 0 }
}

/** how far (x, y, z) is from the skin (below 0 = inside), cut at the ground. Pure. */
export function championField(P: ChampParts, x: number, y: number, z: number): number {
  let d = 9
  for (const l of P.limbs) d = smin(d, limb(l, x, y, z), l.k)
  // slow runs down the skin: the outline melts and never reads crisp
  return Math.max(d + 0.004 * Math.sin(x * 40 + z * 27 + Math.sin(y * 6) * 1.5) * Math.sin(y * 9 + 1), -y)
}

/** the field's box: every limb's, plus its radius */
function bounds(P: ChampParts): { lo: V; hi: V } {
  const lo: V = [9, 0, 9], hi: V = [-9, -9, -9]
  for (const l of P.limbs) for (const p of [l.a, l.b]) { const r = Math.max(l.ra, l.rb) + 0.03; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r) } }
  lo[1] = -0.02; return { lo, hi }
}

const cache = new Map<string, THREE.BufferGeometry>()
/** the skin of one variant in one pose (normalized: crown = 1). Cached. `h` = the grid step (fineness). */
export function championGeometry(v: ChampVariant, pose: ChampPose, h = 0.019): THREE.BufferGeometry {
  const key = `${v}|${pose}|${h}`; let g = cache.get(key)
  if (!g) { g = build(championParts(v, pose), h); cache.set(key, g) }
  return g
}
export function releaseChampionGeometry(): void { for (const g of cache.values()) g.dispose(); cache.clear() }

function build(P: ChampParts, h: number): THREE.BufferGeometry {
  const { lo, hi } = bounds(P), f = (x: number, y: number, z: number) => championField(P, x, y, z)
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k), F = new Float32Array(nx * ny * nz)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)
  const pos: number[] = [], idx: number[] = [], at = new Map<number, number>()
  const n = new THREE.Vector3(), grad = (x: number, y: number, z: number) => { const e = 0.003; return n.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize() }
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0
    const v = (q: number) => F[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) { if (q & b) continue; const A = v(q), B = v(q | b); if ((A < 0) === (B < 0)) continue
      const t = A / (A - B); x += (q & 1) + (b === 1 ? t : 0); y += ((q >> 1) & 1) + (b === 2 ? t : 0); z += (q >> 2) + (b === 4 ? t : 0); c++ }
    if (!c) continue
    let X = lo[0] + (i + x / c) * h, Y = lo[1] + (j + y / c) * h, Z = lo[2] + (k + z / c) * h
    for (let s = 0; s < 2; s++) { const d = f(X, Y, Z); grad(X, Y, Z); X -= n.x * d * 0.8; Y -= n.y * d * 0.8; Z -= n.z * d * 0.8 }
    at.set(id(i, j, k), pos.length / 3); pos.push(X, Math.max(0, Y), Z)
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { const q = [a, b, c, d].map(m => at.get(m)); if (q.some(e => e === undefined)) return; const [p, r, s, u] = q as number[]; if (flip) idx.push(p, s, r, p, u, s); else idx.push(p, r, s, p, s, u) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = F[id(i, j, k)] < 0
    if (a !== F[id(i + 1, j, k)] < 0) quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !a)
    if (a !== F[id(i, j + 1, k)] < 0) quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !a)
    if (a !== F[id(i, j, k + 1)] < 0) quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !a)
  }
  const nor: number[] = []
  for (let q = 0; q < pos.length / 3; q++) { grad(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]); nor.push(n.x, n.y, n.z) }
  for (const D of P.drips) {                 // the hanging drips: a thread and its bead (walker-body.ts's profile)
    const prof: [number, number][] = [[1.3, 0.04], [0.55, -0.12], [0.38, -0.6], [0.95, -0.85], [0.7, -0.96], [0, -1]], R = 6, base = pos.length / 3
    const d = unit(D.dir)
    prof.forEach(([pr, py], a) => { for (let q = 0; q <= R; q++) { const t = q / R * Math.PI * 2
      pos.push(D.top[0] + Math.cos(t) * pr * D.r + d[0] * -py * D.len, D.top[1] + d[1] * -py * D.len, D.top[2] + Math.sin(t) * pr * D.r + d[2] * -py * D.len)
      const ny2 = a >= 3 ? -(a - 2) * 0.4 : 0; n.set(Math.cos(t), ny2, Math.sin(t)).normalize(); nor.push(n.x, n.y, n.z) } })
    for (let a = 0; a < prof.length - 1; a++) for (let q = 0; q < R; q++) { const p = base + a * (R + 1) + q; idx.push(p, p + 1, p + R + 1, p + 1, p + R + 2, p + R + 1) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
  g.computeBoundingBox(); g.computeBoundingSphere()
  return g
}

/** triangles in one skin (the poly budget the bench and the test read) */
export const championTris = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.attributes.position.count) / 3

/** BETA M357 model s2: where a VOLLEY's grey is FLUNG from (normalized, +z its front, the pose's own frame): the crown of drips
 *  first, then the two arm ends, round-robin. Canon: grey flung off the arms or the crown, never spat (no mouth). Pure. */
export function flingPoints(v: ChampVariant, pose: ChampPose): V[] {
  const P = championParts(v, pose), crown = P.drips.filter(d => d.top[1] > P.head[1] - 0.06).sort((a, b) => b.top[1] - a.top[1])
  const pick = (k: number) => crown[Math.floor(k * (crown.length - 1))].top
  const ends = [...P.limbs].filter(l => l.b[1] > 0.2 && l.b[1] < 0.75 && Math.abs(l.b[0]) > CHAMP_VARIANTS[v].shoulder * 0.9).sort((a, b) => b.b[2] - a.b[2])
  const left = ends.find(l => l.b[0] < 0), right = ends.find(l => l.b[0] > 0)
  return [pick(0), left ? left.b : pick(0.3), pick(0.5), right ? right.b : pick(0.7), pick(1)]
}

// ── M357 model s2: THE SURFACE AND THE DRIVE (the game's body behind ?champ2=1) ──
/** what drives the mantle's skin each frame (all 0 = it stands and sags). Normalized-frame metres. */
export interface ChampDrive { t: number; shake: number; tear: number; gather: number; fling: number }
export const champDrive = (): ChampDrive => ({ t: 0, shake: 0, tear: 0, gather: 0, fling: 0 })
/** The champion's surface: THE SAME goop as every Hollow (hollow-goop.ts goopMaterial: near-black GOOP, wet, no emissive, the walker's
 *  wet env of the ground under it, so its highlights borrow the ground's colour). Its own instance only because the skin is DRIVEN
 *  (`drive` is read in the vertex stage: the rouse tremor, the tear, the volley's gather and fling). Hollow law: no emissive, ever; a hit
 *  shows in the body (the drawn knock), never as a glow. */
export function champMaterial(groundHex: string, borrow = true): THREE.MeshStandardMaterial {
  const m = goopMaterial()
  if (borrow) m.envMap = sharedGoop(groundHex, true, 'skin').envMap
  const U = { uT: { value: 0 }, uShake: { value: 0 }, uTear: { value: 0 }, uGather: { value: 0 }, uFling: { value: 0 } }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U)
    sh.vertexShader = 'uniform float uT, uShake, uTear, uGather, uFling;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float hy = transformed.y, up = smoothstep(0.2, 1.0, hy);
      transformed.xz *= 1.0 + 0.018 * sin(uT * 1.6 + hy * 3.0);                       // it breathes and sags, always losing itself
      transformed.x += uShake * up * sin(uT * 53.0 + hy * 21.0);                       // the rouse tremor, worst at the top
      transformed.z += uShake * up * cos(uT * 47.0 + hy * 17.0);
      float waist = max(0.0, 1.0 - abs(hy - 0.33) * 5.0);                             // the TEAR: it heaves up out of its column,
      transformed.y += uTear * 0.07 * smoothstep(0.2, 0.45, hy);                        // the waist drawn thin as it parts
      transformed.xz *= 1.0 - 0.3 * uTear * waist;
      float arm = smoothstep(0.16, 0.3, abs(transformed.x)), crown = smoothstep(0.72, 0.95, hy);
      transformed.y += uGather * 0.07 * arm;                                            // the volley's tell: the grey gathers up the
      transformed.z -= uGather * 0.05 * (arm + crown);                                  // arms and back into the crown
      transformed.z += uFling * 0.09 * (arm + crown);                                   // and is FLUNG off them (no mouth)
      transformed.xz += normalize(transformed.xz + 1e-4) * uFling * 0.04 * crown;`)
  }
  m.customProgramCacheKey = () => 'champ2-drive'
  m.userData.drive = U
  m.userData.setDrive = (d: ChampDrive) => { U.uT.value = d.t; U.uShake.value = d.shake; U.uTear.value = d.tear; U.uGather.value = d.gather; U.uFling.value = d.fling }
  return m
}
/** sRGB-ish luminance of a material's base colour (the test's near-black bound) */
export const champLuma = (m: THREE.MeshStandardMaterial): number => { const c = m.color.clone().convertLinearToSRGB(); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b }

// ── BETA M357 ooze (Alex 12-01 ~14:3x: "for the feet of the champ can't we just do like slime oozing out like it's sprouting from the
// soup"): THE POOL. The rooted mantle has no feet: its column runs down into a pool of its own goop spread over the node (a soup it rises
// out of), the rim slowly creeping. The node's rock sinks under it while the pool is there (moundHidden); torn free, the pool STAYS at the
// node round the torn column (Alex: the column stays) and keeps oozing. Same surface as the body (goopMaterial, no emissive).
/** the pool's dials, normalized (crown = 1; x the champion's height in metres): rim radius, lip height, the meniscus up the column */
export const POOL = { r: 0.64, h: 0.045, inner: 0.1, men: 0.11, menW: 0.08, col: 0.12 }
/** the rim's radius at angle a (lobed: it spilled, it was not poured into a ring). Pure. */
export const poolRim = (a: number): number => POOL.r * (1 + 0.12 * Math.sin(3 * a + 0.5) + 0.07 * Math.sin(7 * a + 1.1) + 0.04 * Math.sin(11 * a + 2.3))
/** the pool's surface height at radius r, angle a (0 past the rim): a thick rounded lip, rising into a meniscus up the column. Pure. */
export function poolHeight(r: number, a: number): number {
  const R = poolRim(a), u = r / R
  if (u >= 1) return 0
  return POOL.h * Math.cbrt(1 - u ** 6) + POOL.men * Math.exp(-Math.max(0, r - POOL.col) / POOL.menW) * (1 - u)
}
const POOL_SEG = 64, POOL_RING = 14
/** the pool's skin (no bottom; a skirt tucks the rim under the ground). `ground(x, z)` = the ground's height under (x, z) relative to the
 *  node, normalized, so the pool lies ON a slope instead of floating off it. Cached only when flat. */
let poolFlat: THREE.BufferGeometry | null = null
export function poolGeometry(ground?: (x: number, z: number) => number): THREE.BufferGeometry {
  if (!ground && poolFlat) return poolFlat
  const pos: number[] = [], idx: number[] = [], W = POOL_SEG + 1
  for (let j = 0; j <= POOL_RING + 1; j++) for (let i = 0; i <= POOL_SEG; i++) {
    const a = i / POOL_SEG * Math.PI * 2, R = poolRim(a), skirt = j > POOL_RING
    const u = skirt ? 1.015 : POOL.inner / R + (1 - POOL.inner / R) * (1 - (1 - j / POOL_RING) ** 1.7)   // rings crowd toward the lip
    const r = u * R, x = Math.cos(a) * r, z = Math.sin(a) * r
    pos.push(x, (skirt ? -0.015 : poolHeight(r, a)) + (ground ? ground(x, z) : 0), z)
  }
  for (let j = 0; j <= POOL_RING; j++) for (let i = 0; i < POOL_SEG; i++) { const p = j * W + i; idx.push(p, p + 1, p + W, p + 1, p + W + 1, p + W) }   // wound to face UP (seen from above)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  // the seam at a = 0 / 2pi: average the two columns' normals so the pool shows no crease there
  const n = g.attributes.normal as THREE.BufferAttribute
  for (let j = 0; j <= POOL_RING + 1; j++) { const p = j * W, q = p + POOL_SEG; for (let k = 0; k < 3; k++) { const m = (n.getComponent(p, k) + n.getComponent(q, k)) / 2; n.setComponent(p, k, m); n.setComponent(q, k, m) } }
  g.computeBoundingBox(); g.computeBoundingSphere()
  if (!ground) poolFlat = g
  return g
}
/** what drives the pool: time (the rim creeps), and the pull (0..1: the tear heaving the soup up after the body) */
export interface PoolDrive { t: number; pull: number }
/** The pool's surface: the same goop as the body (goopMaterial + the walker's wet env), no emissive. DRIVEN in the vertex stage: the rim
 *  slowly creeps out and draws back in lobes that wander round it, the lip swells and slumps; the tear heaves the middle up. */
export function poolMaterial(groundHex: string, borrow = true): THREE.MeshStandardMaterial {
  const m = goopMaterial()
  if (borrow) m.envMap = sharedGoop(groundHex, true, 'skin').envMap
  const U = { uT: { value: 0 }, uPull: { value: 0 } }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U)
    sh.vertexShader = 'uniform float uT, uPull;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float pr = length(transformed.xz), pa = atan(transformed.z, transformed.x);
      float rim = smoothstep(0.22, ${(POOL.r * 0.95).toFixed(3)}, pr);
      float creep = 0.06 * sin(uT * 0.35 + pa * 3.0) + 0.04 * sin(uT * 0.61 - pa * 5.0 + 1.3) + 0.025 * sin(uT * 0.93 + pa * 8.0 + 0.4);
      transformed.xz *= 1.0 + creep * rim;                                               // it creeps out and draws back, never still
      transformed.y += 0.012 * rim * sin(uT * 0.8 + pa * 4.0 + pr * 9.0);   // the lip swells and slumps
      transformed.y += uPull * 0.05 * (1.0 - smoothstep(0.1, 0.4, pr));                   // the TEAR drags the soup up after the body`)
  }
  m.customProgramCacheKey = () => 'champ2-pool'
  m.userData.drive = U
  m.userData.setDrive = (d: PoolDrive) => { U.uT.value = d.t; U.uPull.value = d.pull }
  return m
}
/** the node's rock sinks under the pool: is a reworked champion's pool at this node (rooted there, or torn free with its column left
 *  standing)? Flag off (`root` unset) never. The rock comes back when the champion leaves the page (fell, sank home). Pure. */
export const moundHidden = (champs: readonly { nodeId: string; root?: 0 | 1 }[], nodeId: string): boolean =>
  champs.some(ch => ch.root !== undefined && ch.nodeId === nodeId)
/** the TEAR's strands (node-local normalized): where each leaves the pool, and where on the body it holds (the body's own frame). Pure. */
export const TEAR_STRANDS: readonly { a: number; r: number; at: V }[] = [0.3, 1.5, 2.6, 3.9, 5.1].map((a, i) => ({
  a, r: 0.27 + 0.05 * (i % 2), at: [Math.cos(a) * 0.09, 0.34 + 0.05 * (i % 3), Math.sin(a) * 0.07 - 0.02] as V }))
/** a strand's radius (normalized) through the tear (p 0..1) and after it (sinceTorn s, -1 = not torn): it thins as it stretches; torn
 *  free it holds a beat, then SNAPS (0), each strand on its own beat. Pure. */
export function strandR(i: number, p: number, sinceTorn: number): number {
  if (sinceTorn < 0) return p <= 0 ? 0 : 0.03 * Math.min(1, p / 0.15) * (1 - 0.55 * p)
  const snap = strandSnap(i)
  return sinceTorn >= snap + SNAP_RECOIL ? 0 : sinceTorn >= snap ? 0.006 : 0.03 * 0.45 * (1 - sinceTorn / snap * 0.6)
}
/** when strand i snaps (s after the body tore free), and how long its broken end takes to whip back down into the pool */
export const strandSnap = (i: number): number => 0.3 + i * 0.09
export const SNAP_RECOIL = 0.25
/** how much of a strand's length is drawn from the pool up: all of it until it snaps, then the broken end falls back into the soup. Pure. */
export const strandSpan = (i: number, sinceTorn: number): number => sinceTorn < strandSnap(i) ? 1 : Math.max(0, 1 - (sinceTorn - strandSnap(i)) / SNAP_RECOIL)
