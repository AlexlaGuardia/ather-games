// THE GLADE'S NAMED MOGLINS (BETA M162; looks LOCKED by Alex 11-25, CANON characters/moonwell-folk.md › Look in the game). Pure
// geometry on the Moglin's joints (moglin-model.tsx), the friends' way (friend-figure.ts): each joint MERGED to one vertex-
// coloured toon mesh + one ink hull. The card beats the pictures: no metal (cord + wooden toggles), no tail, never grey.
// A look = colours + `dress` (its clothes, on the body) + what it carries. Faces +Z, feet at y 0, the wearer's left is +x.
import * as THREE from 'three'
import { Mould, buf, turn, tube, band, radAt, type Prof, type V3, type FriendJoint } from './friend-figure'
import type { MoglinAction } from './moglin-model'
import { moglinDials, moglinDialGen, npcInkT, type MoglinDials } from './moglin-dials'   // BETA M303 s1: the bench's shape dials

export type MoglinLook = 'hazel' | 'sax' | 'yarrow' | 'fennel' | 'mallow'
export const MOGLIN_LOOKS: readonly MoglinLook[] = ['hazel', 'sax', 'yarrow', 'fennel', 'mallow']
/** the Glade's folk ids are `moonwell:<name>` (moonwell-glade.ts); nobody else has a look of their own */
export const moglinLook = (id: string): MoglinLook | null => MOGLIN_LOOKS.find(k => id === `moonwell:${k}`) ?? null

export type MoglinJoint = 'body' | 'head' | 'earL' | 'earR' | 'armL' | 'armR' | 'legL' | 'legR'
export interface MoglinFigure {
  joints: Record<MoglinJoint, FriendJoint>
  face: THREE.BufferGeometry; eyes: THREE.BufferGeometry; eyesAt: V3
  /** both paws stay on what it carries */
  holds: { pitch: number; roll: number } | null
  /** 1 = the free leg swing; less under a skirt */
  stride: number
}
/** toon + ink for eight joints, the face lines, the eyes (the plain chibi: 35 drawn) */
export const MOGLIN_LOOK_CALLS = 8 * 2 + 2

type Pose = { roll: number; bob: number; headPitch: number; headRoll: number; earDroop: number; aL: [number, number]; aR: [number, number]; lL: number; lR: number }
/** carrying, the paws stay on the load (a wave frees the waving one); else the pose as it is */
export function holdPose(p: Pose, h: MoglinFigure['holds'], action: MoglinAction): Pose {
  if (!h) return p
  return { ...p, aL: [h.pitch, -h.roll], aR: action === 'wave' ? p.aR : [h.pitch, h.roll] }
}

export const LOOK_COLOR = {
  hazel: { fur: '#b57230', light: '#fff0d2', eye: '#6b3f1c', cloth: '#a98552', clothDark: '#7d5f38', belt: '#5c3820', cord: '#a8855c', toggle: '#7a5230', plank: '#d9ab66', plankEdge: '#a97a3e' },
  sax: { fur: '#cf8a48', light: '#fbf0da', eye: '#7a4a20', cloth: '#a85f30', clothDark: '#7a3a1b', belt: '#4a3528', toggle: '#4f3322', stone: '#fff6e6' },
  yarrow: { fur: '#ffce8c', light: '#fff0d0', eye: '#4a2e1c', cloth: '#84632f', clothDark: '#5f4520', cord: '#96713f', jar: '#c4703a', cork: '#f3d8a6' },
  fennel: { fur: '#c4a548', light: '#fff3d6', eye: '#6b4320', cloth: '#f4ead2', clothDark: '#c9b78e', flour: '#fffdf6', bowl: '#8a5a34', bowlIn: '#5e3b22', batter: '#e9cf94', spoon: '#a06a3c' },
  mallow: { fur: '#d2a15c', light: '#fff4dc', eye: '#6a4222', cloth: '#c79bb8', clothDark: '#9a7190', leather: '#7a5233', leatherDark: '#573823', toggle: '#c9a36a', board: '#c2a36b', mark: '#5a4630' },
} as const
const INK = '#1c1712', NOSE = '#dd7a68', EAR_IN = '#de8474', EAR_DARK = '#4a2a1e', BLUSH = '#ec8a5e'
/** the ink line (M303 s1: times the Outline dial). `dz` = the dials of the figure being built (build() sets it) */
let dz: MoglinDials = moglinDials()
const inkT = () => npcInkT(dz)   // M303 s2: the one NPC line (moglin-dials.ts)
/** fur comes in many locks, so a cheap one */
const LOCK = turn([[0, 0], [0.5, 0.12], [0.4, 0.5], [0, 1]], 0, Math.PI * 2, 4)
// ★ BETA M299 s4 (Alex 11-29: decimate the Moglins ~50%, one Moglin look everywhere): the Moglin's own lighter stock shapes, so
// the friends' shared ones (friend-figure.ts) stay as they are. A ball 10x7 (the friends' 14x10), a soft box 2 a side (4), a
// plain box for the millimetre marks (stitches, claws, tally lines: 12 triangles where the soft box was 192), a 10x8 foot.
const BALL = new THREE.SphereGeometry(1, 10, 7)
const ROUND = (() => { const g = new THREE.BoxGeometry(2, 2, 2, 2, 2, 2), P = g.attributes.position, v = new THREE.Vector3()
  for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k); const q = v.clone().clampScalar(-0.72, 0.72); v.sub(q).normalize().multiplyScalar(0.28).add(q); P.setXYZ(k, v.x, v.y, v.z) }
  g.computeVertexNormals(); return g })()
const NUB = new THREE.BoxGeometry(2, 2, 2)
const BOOTFOOT = (() => { const g = new THREE.SphereGeometry(1, 10, 8), P = g.attributes.position
  for (let k = 0; k < P.count; k++) if (P.getY(k) < -0.15) P.setY(k, -0.15)
  g.computeVertexNormals(); return g })()
const ball = (m: Mould, color: string, pos: V3, scale: V3, rot?: V3, ink = true) => m.add(BALL, color, pos, scale, rot, ink)
/** a unit box for the planks, the stone, the board (Mould.add clones what it is given, so one shared box serves every figure) */
const BOX1 = new THREE.BoxGeometry(1, 1, 1)
/** a ring / a smooth cord through points: built once per figure build, merged by Mould (never drawn as itself) */
function ringGeo(r: number, t: number, rs: number, ts: number) { return new THREE.TorusGeometry(r, t, rs, ts) }
function cordGeo(pts: THREE.Vector3[], seg: number, r: number, rs: number) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rs) }

// ── the head: one surface S(yaw, lat) the mask, eyes, nose and mouth are laid on ────────────────────────────────────────────
const RX = 0.285, RY = 0.222, RZ = 0.225, HC = 0.228
function S(a: number, b: number, lift = 0): V3 {
  const c = Math.pow(Math.max(0, Math.cos(b)), 0.78), s = Math.sin(b)
  const jowl = 1.0 + 0.1 * Math.exp(-(((b + 0.4) / 0.42) ** 2)) - 0.13 * Math.max(0, s)
  const snout = 0.06 * dz.muzzle * Math.exp(-((a / 0.4) ** 2) - ((b + 0.3) / 0.3) ** 2)
  const n = new THREE.Vector3(c * Math.sin(a) / RX, s / RY, c * Math.cos(a) / RZ).normalize().multiplyScalar(lift)
  return [RX * jowl * c * Math.sin(a) + n.x, HC + RY * s + n.y, RZ * c * Math.cos(a) + snout + n.z]
}
function headGeo() {
  const U = 24, V = 14, p: number[] = [], i: number[] = []
  for (let v = 0; v <= V; v++) for (let u = 0; u < U; u++) p.push(...S(u / U * Math.PI * 2, (v / V - 0.5) * Math.PI))
  for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const A = v * U + u, B = v * U + (u + 1) % U, C = A + U, D = B + U; i.push(A, B, C, B, D, C) }
  const g = buf(p, i); g.computeVertexNormals(); return g
}
/** a shape laid on the face: centre (yaw, lat), its reach at each angle */
function patch(a0: number, b0: number, da: number, db: number, lift: number, edge: (th: number) => number = () => 1, seg = 16) {
  const p: number[] = [...S(a0, b0, lift)], i: number[] = [], R = 3
  for (let r = 1; r <= R; r++) for (let k = 0; k < seg; k++) { const th = k / seg * Math.PI * 2, q = r / R * edge(th); p.push(...S(a0 + Math.cos(th) * da * q, b0 + Math.sin(th) * db * q, lift)) }
  for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; i.push(0, 1 + k, 1 + n); for (let r = 0; r < R - 1; r++) { const A = 1 + r * seg + k, B = 1 + r * seg + n; i.push(A, A + seg, B, B, A + seg, B + seg) } }
  const g = buf(p, i); g.computeVertexNormals(); return g
}
/** the pale lower face: from the bridge under the eyes, out across the cheeks, down under the chin */
function maskGeo() {
  const U = 40, V = 4, p: number[] = [], i: number[] = []
  const top = (a: number) => { const q = Math.abs(a); return (q < 0.32 ? -0.1 - q * 0.22 : q < 0.95 ? -0.17 - (q - 0.32) * 0.22 : q < 1.45 ? -0.309 + (q - 0.95) * 0.36 : -0.129 - (q - 1.45) * 0.9) }
  for (let u = 0; u <= U; u++) { const a = (u / U - 0.5) * 3.9, t = top(a) + (u % 2 ? 0.022 : -0.022); for (let v = 0; v <= V; v++) p.push(...S(a, -1.5 + (Math.max(-1.45, t) + 1.5) * v / V, 0.004)) }
  for (let u = 0; u < U; u++) for (let v = 0; v < V; v++) { const A = u * (V + 1) + v, B = A + V + 1; i.push(A, B, A + 1, B, B + 1, A + 1) }
  const g = buf(p, i); g.computeVertexNormals(); return g
}
function line(pts: readonly (readonly [number, number])[], r: number, lift = 0.005, seg = 6) { return cordGeo(pts.map(([a, b]) => new THREE.Vector3(...S(a, b, lift))), seg, r, 4) }
/** a lock of fur: root at `at`, its tip along `dir` */
function lock(m: Mould, color: string, at: V3, dir: V3, len: number, w: number, ink = true) {
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()))
  m.add(LOCK, color, at, [w, len, w * 0.6], [e.x, e.y, e.z], ink)
}
function headParts(C: { fur: string; light: string; eye: string }) {
  const head = new Mould(inkT()), on = new Mould(), eyes = new Mould(), EB = 0.03 + dz.eyeLift, EA = 0.47 + dz.eyeGap, K = dz.eye   // M303 s1: eye dials
  head.add(headGeo(), C.fur).add(maskGeo(), C.light, undefined, undefined, undefined, false)
  for (const s of [-1, 1]) {
    head.add(patch(s * EA, EB + 0.1 * K, 0.3 * K, 0.4 * K, 0.003, th => 1 - 0.06 * Math.cos(th * 2)), C.light, undefined, undefined, undefined, false)
    on.add(patch(s * 0.7, -0.25, 0.21, 0.115, 0.009), BLUSH, undefined, undefined, undefined, false)
    const e = (c: string, da: number, db: number, lift: number, a = 0, b = 0) => eyes.add(patch(s * EA + a * K, EB + b * K, da * K, db * K, lift, undefined, 12), c, undefined, undefined, undefined, false)
    e(INK, 0.222, 0.262, 0.006); e('#fff8ea', 0.2, 0.238, 0.0075); e(C.eye, 0.178, 0.226, 0.009, -s * 0.012); e(INK, 0.142, 0.182, 0.0105, -s * 0.012, 0.02); e('#ffffff', 0.05, 0.064, 0.012, 0.045, 0.1)
    eyes.add(line([[s * (EA + 0.13 * K), EB + 0.19 * K], [s * (EA + 0.23 * K), EB + 0.16 * K], [s * (EA + 0.31 * K), EB + 0.2 * K]], 0.005), INK, undefined, undefined, undefined, false)   // a lash
    on.add(line([[s * 0.36, 0.62], [s * 0.44, 0.66], [s * 0.52, 0.62]], 0.0035), INK, undefined, undefined, undefined, false)
    // the smile's halves, the whiskers
    on.add(line([[0, -0.36], [s * 0.1, -0.43], [s * 0.24, -0.42], [s * 0.34, -0.33]], 0.0055), INK, undefined, undefined, undefined, false)
    for (const [k, b, dy] of [[0, -0.24, 0.02], [1, -0.32, -0.03], [2, -0.4, -0.085]] as const) {
      const p = new THREE.Vector3(...S(s * 0.5, b, 0.004)), q = p.clone().add(new THREE.Vector3(s * 0.13, 0.012 + dy * 0.4, 0.03)), w = p.clone().add(new THREE.Vector3(s * (0.23 - k * 0.02), dy - 0.012, 0.015))
      on.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p, q, w), 5, 0.0028, 3), INK, undefined, undefined, undefined, false)
    }
    // cheek fur, jowl to chin
    for (const [a, b, len] of [[1.5, -0.18, 0.075], [1.72, -0.42, 0.085], [1.45, -0.55, 0.07], [1.7, -0.75, 0.07], [1.4, -0.9, 0.055]] as const) lock(head, a > 1.6 || b > -0.3 ? C.fur : C.light, S(s * a, b, -0.03), [s, -0.75 + b * 0.5, -0.25], len, 0.07)
    for (const [a, b] of [[2.05, -0.3], [2.1, -0.6], [2.5, -0.55]] as const) lock(head, C.fur, S(s * a, b, -0.03), [s * 0.8, -0.8, -0.7], 0.075, 0.07)
  }
  on.add(line([[0, -0.24], [0, -0.36]], 0.0045), INK, undefined, undefined, undefined, false)
  const N = S(0, -0.17)
  head.add(new THREE.SphereGeometry(1, 10, 7), NOSE, [0, N[1], N[2] - 0.004], [0.048, 0.024, 0.026]); head.add(new THREE.ConeGeometry(1, 1, 8), NOSE, [0, N[1] - 0.022, N[2] + 0.002], [0.04, 0.05, 0.022], [Math.PI, 0, 0], false)
  ball(on, '#f6c0b2', [0, N[1] + 0.011, N[2] + 0.015], [0.016, 0.006, 0.005], undefined, false)
  // the crown tuft
  for (let k = -3; k <= 3; k++) lock(head, C.fur, [k * 0.028, HC + RY - 0.022 - k * k * 0.003, 0.02 - (k % 2) * 0.02], [k * 0.3, 1, 0.12], 0.085 - Math.abs(k) * 0.009, 0.05)
  return { head, on, eyes, ey: S(EA, EB)[1] }
}
/** an ear: a broad leaf, its tip up +y (the joint turns it out); pink inside, dark in its inner fold, fur on its top edge */
function ear(C: { fur: string }, s: number) {
  const m = new Mould(inkT()), L = 0.37
  const W: Prof = [[0, -0.02], [0.085, 0.0], [0.118, 0.09], [0.112, 0.16], [0.085, 0.235], [0.045, 0.31], [0.012, 0.36], [0, L]]
  m.add(turn(W, 0, Math.PI * 2, 12), C.fur, [0, 0, -0.01], [1, 1, 0.3], [0, 0, 0])
  const inn = (c: string, dx: number, k: number, z: number, h: number) => m.add(turn(W.map(([r, y]) => [r * k, y * h + 0.035] as const), 0, Math.PI * 2, 10), c, [s * dx, 0, z], [1, 1, 0.22], [0, 0, 0], false)
  inn(EAR_DARK, 0.006, 0.8, 0.008, 0.8); inn(EAR_IN, 0.026, 0.66, 0.0145, 0.82)
  for (let k = 0; k < 4; k++) lock(m, C.fur, [-s * (0.106 - k * 0.022), 0.07 + k * 0.062, -0.008], [-s * 0.3, 1, 0], 0.085 - k * 0.008, 0.032)
  for (let k = 0; k < 2; k++) lock(m, C.fur, [s * (0.104 - k * 0.04), 0.1 + k * 0.1, -0.008], [s * 0.35, 1, 0], 0.07, 0.03)
  for (let k = 0; k < 3; k++) lock(m, C.fur, [-s * (0.06 - k * 0.012), 0.03 + k * 0.045, 0.018], [s * 0.6, 0.8, 0.12], 0.07, 0.03, false)   // the tuft in the fold
  return m
}
/** turned a little outward, so it reads from the side too */
const open = (J: FriendJoint, s: number): FriendJoint => { J.toon.rotateY(s * 0.5); J.ink.rotateY(s * 0.5); return J }

// ── the body every look shares: `wide` its girth (the cloth follows it) ─────────────────────────────────────────────────────
const ZS = 0.9
const TORSO: Prof = [[0.06, 0.09], [0.13, 0.115], [0.163, 0.18], [0.163, 0.25], [0.146, 0.32], [0.118, 0.375], [0.085, 0.41], [0.07, 0.44]]
const grow = (p: Prof, k: number, d = 0): Prof => p.map(([r, y]) => [r * k + d, y])
/** the torso's slice y0..y1, `d` proud of the fur */
function slice(P: Prof, y0: number, y1: number, d: number): Prof { return [[radAt(P, y0) + d, y0], ...P.filter(([, y]) => y > y0 && y < y1).map(([r, y]) => [r + d, y] as const), [radAt(P, y1) + d, y1]] }
const at = (P: Prof, a: number, y: number, d = 0): V3 => { const r = radAt(P, y) + d; return [Math.sin(a) * r, y, Math.cos(a) * r * ZS] }
/** a cloth shell, thick enough to see from inside */
function cloth(m: Mould, pr: Prof, color: string, a0 = 0, a1 = Math.PI * 2) {
  const loop: Prof = [...pr, ...[...pr].reverse().map(([r, y]) => [r - 0.012, y] as const), pr[0]]
  m.add(turn(loop, a0, a1, 18), color, [0, 0, 0], [1, 1, ZS])
  if (a1 - a0 < 6.2) for (const a of [a0, a1]) m.add(cordGeo(pr.map(([r, y]) => new THREE.Vector3(Math.sin(a) * (r - 0.006), y, Math.cos(a) * (r - 0.006) * ZS)), 6, 0.008, 4), color)   // its turned edge
}
/** a row of stitches at height y */
function stitch(m: Mould, pr: Prof, y: number, color: string, a0: number, a1: number, n: number) { for (let k = 0; k < n; k++) { const a = a0 + (k + 0.5) / n * (a1 - a0), p = at(pr, a, y, 0.001); m.add(NUB, color, p, [0.0075, 0.0022, 0.003], [0, a, 0], false) } }
/** a strap over a shoulder, front to back, s = side */
function strap(m: Mould, color: string, s: number, w: number, P: Prof, yf: number, yb: number, x = 0.085) {
  const f = at(P, s * 0.55, yf, 0.008), b = at(P, Math.PI - s * 0.55, yb, 0.008)
  m.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([f, [s * x, 0.37, 0.085], [s * x, 0.402, 0.02], [s * x, 0.385, -0.06], b].map(v => new THREE.Vector3(...v as V3))), 10, w, 5), color)
}
const toggle = (m: Mould, color: string, p: V3) => { ball(m, color, p, [0.017, 0.017, 0.011]); ball(m, INK, [p[0], p[1], p[2] + 0.009], [0.005, 0.005, 0.004], undefined, false) }
/** a cord's hanging end: a twist and its tassel */
function tassel(m: Mould, color: string, p: V3, len: number, lean: number) {
  m.add(tube([[0.009, 0], [0.011, len * 0.5], [0.009, len]], 6), color, [p[0], p[1] - len, p[2]], [1, 1, 1], [0, 0, lean]); ball(m, color, [p[0], p[1] - len, p[2]], [0.013, 0.011, 0.012]); m.add(new THREE.ConeGeometry(0.017, 0.035, 6), color, [p[0], p[1] - len - 0.02, p[2]])
}
/** a closed ribbon laid round the head: its lower / upper edge (lat) at each yaw, `t` proud */
function headBand(lo: (a: number) => number, hi: (a: number) => number, t: number, U = 28) {
  const p: number[] = [], i: number[] = [], K = 5
  for (let u = 0; u <= U; u++) { const a = u / U * Math.PI * 2, b0 = lo(a), b1 = hi(a)
    for (const [b, l] of [[b0, t * 0.7], [(b0 + b1) / 2, t], [b1, t * 0.7], [b1, -0.006], [b0, -0.006]] as const) p.push(...S(a, b, l)) }
  for (let u = 0; u < U; u++) for (let k = 0; k < K; k++) { const A = u * K + k, B = u * K + (k + 1) % K, C = A + K, D = B + K; i.push(A, C, B, B, C, D) }
  const g = buf(p, i); g.computeVertexNormals(); return g
}
/** a tied knot: two loops and two tails, facing +z at `p` */
function bow(m: Mould, color: string, p: V3, k: number, tails = 0.07) {
  for (const s of [-1, 1]) {
    m.add(ROUND, color, [p[0] + s * 0.034 * k, p[1] + 0.006 * k, p[2]], [0.03 * k, 0.019 * k, 0.012 * k], [0, s * 0.25, s * 0.35])
    m.add(ROUND, color, [p[0] + s * 0.02 * k, p[1] - tails * 0.5 * k, p[2] + 0.004], [0.014 * k, tails * 0.55 * k, 0.008 * k], [0.12, 0, s * 0.3])
  }
  ball(m, color, p, [0.016 * k, 0.016 * k, 0.014 * k])
}
interface Look { wide: number; stride: number; holds: MoglinFigure['holds']; dress: (m: Mould, P: Prof) => void; head?: (m: Mould) => void }

const DRESS: Record<MoglinLook, Look> = {
  // canvas apron (bib + shoulder straps, open behind below the belt), a cord belt tied in front; square planks on both paws
  hazel: { wide: 1, stride: 0.6, holds: { pitch: -1.12, roll: 0.12 }, dress: (m, P) => {
    const C = LOOK_COLOR.hazel, SK: Prof = [[0.205, 0.112], [0.195, 0.155], [0.176, 0.215]]
    cloth(m, slice(P, 0.2, 0.352, 0.014), C.cloth); cloth(m, SK, C.cloth, -1.75, 1.75)
    stitch(m, SK, 0.124, C.clothDark, -1.65, 1.65, 26); stitch(m, slice(P, 0.2, 0.352, 0.014), 0.34, C.clothDark, -0.6, 0.6, 9)
    for (const s of [-1, 1]) { strap(m, C.cloth, s, 0.02, P, 0.335, 0.33); toggle(m, C.toggle, at(P, s * 0.56, 0.335, 0.03)) }
    m.add(band(grow(P, 1, 0.014), ZS, () => 0.212, 0.036, 0.012, 20), C.belt)
    const k = at(P, 0.16, 0.212, 0.034)
    for (const [dx, dy, r] of [[-0.024, 0.006, 0.5], [0.022, 0.004, -0.5]] as const) m.add(ringGeo(0.022, 0.008, 5, 10), C.cord, [k[0] + dx, k[1] + dy, k[2]], [1.25, 0.8, 1], [0, 0.15, r])
    ball(m, C.cord, k, [0.016, 0.016, 0.014]); tassel(m, C.cord, [k[0] + 0.004, k[1], k[2] + 0.004], 0.06, 0.05); tassel(m, C.cord, [k[0] + 0.036, k[1], k[2]], 0.048, -0.1)
    // the planks: three square boards, stacked flat
    for (let q = 0; q < 3; q++) {
      const y = 0.283 + q * 0.026, z = 0.228, ry = [0.06, -0.12, 0.16][q]
      m.add(BOX1, q === 1 ? C.plankEdge : C.plank, [0, y, z], [0.195, 0.022, 0.185], [0.04, ry, 0])
      if (q === 2) for (const gx of [-0.05, 0.015, 0.065]) m.add(NUB, C.plankEdge, [gx, y + 0.0115, z], [0.0025, 0.001, 0.078], [0.04, ry, 0], false)
    }
  } },
  // broad; a rust apron worn whole, dark cord round it and slung across his back, a coil at his hip; the squared pale stone
  sax: { wide: 1.14, stride: 0.6, holds: { pitch: -1.05, roll: 0.02 }, dress: (m, P) => {
    const C = LOOK_COLOR.sax, SK: Prof = [[0.232, 0.112], [0.222, 0.155], [0.2, 0.215]], TOP = slice(P, 0.2, 0.362, 0.014)
    cloth(m, TOP, C.cloth); cloth(m, SK, C.cloth); stitch(m, SK, 0.124, C.clothDark, -Math.PI, Math.PI, 40); stitch(m, TOP, 0.35, C.clothDark, -0.6, 0.6, 9)
    for (const s of [-1, 1]) { strap(m, C.cloth, s, 0.026, P, 0.345, 0.345, 0.1); toggle(m, C.toggle, at(P, s * 0.6, 0.345, 0.032)) }
    m.add(band(grow(P, 1, 0.014), ZS, () => 0.212, 0.032, 0.012, 20), C.belt)
    // the sling: right shoulder (-x) to the left hip behind, so it goes round the back half only
    const q: V3[] = [[-0.1, 0.375, 0.07], [-0.11, 0.405, 0.0], [-0.06, 0.36, -0.115], [0.06, 0.28, -0.175], [0.15, 0.22, -0.145], [0.2, 0.205, -0.06]]
    m.add(cordGeo(q.map(v => new THREE.Vector3(...v)), 12, 0.014, 5), C.belt)
    const h = at(P, -1.1, 0.185, 0.045)   // the coil at his right hip
    for (const [dy, r, rx] of [[0, 0.046, 0.2], [0.014, 0.04, -0.15], [-0.016, 0.05, 0.4]] as const) m.add(ringGeo(r, 0.0095, 5, 12), C.belt, [h[0], h[1] + dy, h[2]], [1, 0.55, 1], [rx, -0.9, 0.2])
    m.add(tube([[0.011, 0], [0.013, 0.07]], 6), C.belt, [h[0] + 0.01, h[1] - 0.095, h[2] + 0.025], [1, 1, 1], [0, 0, 0.12])
    const p = at(SK, -0.62, 0.15, 0.004); m.add(ROUND, C.cloth, p, [0.05, 0.036, 0.008], [-0.15, -0.62, 0])   // the pocket
    m.add(BOX1, C.stone, [0, 0.262, 0.242], [0.185, 0.18, 0.062], [-0.08, 0, 0])
  } },
  // a short open vest, a jar in its pocket, a cord belt of corked clay jars
  yarrow: { wide: 0.96, stride: 1, holds: null, dress: (m, P) => {
    const C = LOOK_COLOR.yarrow, V = slice(P, 0.2, 0.395, 0.016), G = 0.6
    const belly = turn(slice(P, 0.125, 0.4, 0.003), -G - 0.15, G + 0.15, 8); m.add(belly, C.light, [0, 0, 0], [1, 1, ZS], [0, 0, 0], false)
    cloth(m, V, C.cloth, G, Math.PI * 2 - G)
    m.add(turn(slice(P, 0.2, 0.232, 0.021), G, Math.PI * 2 - G, 16), C.cloth, [0, 0, 0], [1, 1, ZS]); stitch(m, V, 0.24, C.clothDark, G + 0.06, Math.PI * 2 - G - 0.06, 34)
    for (const s of [-1, 1]) { m.add(ROUND, C.cloth, at(P, s * 0.62, 0.37, 0.018), [0.03, 0.03, 0.009], [-0.5, s * 0.62, s * 0.5]) }
    for (const y of [0.186, 0.172]) m.add(band(grow(P, 1, 0.004), ZS, () => y, 0.014, 0.012, 20), C.cord)
    const jar = (a: number, y: number, k: number, d: number) => { const p = at(P, a, y, d)
      m.add(tube([[0.02 * k, 0], [0.032 * k, 0.015 * k], [0.034 * k, 0.04 * k], [0.02 * k, 0.06 * k], [0.023 * k, 0.07 * k]], 8), C.jar, [p[0], p[1] - 0.06 * k, p[2]])
      m.add(tube([[0.02 * k, 0.066 * k], [0.023 * k, 0.094 * k]], 7), C.cork, [p[0], p[1] - 0.06 * k, p[2]]) }
    for (const a of [-1.05, -0.5, 0.5, 1.05]) jar(a, 0.16, 0.92, 0.042)
    jar(-0.72, 0.34, 0.7, 0.026)   // in the vest
  } },
  // plump; a headscarf, a neckerchief tied in front, a floured apron on the front of her; the bowl in her paws, the big spoon in it
  fennel: { wide: 1.1, stride: 0.7, holds: { pitch: -0.98, roll: 0.06 }, dress: (m, P) => {
    const C = LOOK_COLOR.fennel, BIB = slice(P, 0.2, 0.37, 0.014), SK: Prof = [[0.208, 0.098], [0.203, 0.15], [0.19, 0.215]]
    cloth(m, BIB, C.cloth, -0.62, 0.62); cloth(m, SK, C.cloth, -1.05, 1.05)
    stitch(m, SK, 0.11, C.clothDark, -0.98, 0.98, 16)
    m.add(band(grow(P, 1, 0.006), ZS, () => 0.213, 0.02, 0.012, 20), C.cloth)   // the apron's string
    bow(m, C.cloth, at(P, Math.PI, 0.213, 0.024).map((v, k) => k === 2 ? v - 0.004 : v) as V3, 0.8, 0.06)
    for (const [a, y, w] of [[-0.82, 0.13, 0.02], [0.78, 0.155, 0.016], [0.9, 0.118, 0.012], [-0.45, 0.355, 0.012]] as const) m.add(NUB, C.flour, at(a < -0.5 || a > 0.5 ? SK : BIB, a, y, 0.002), [w, w * 0.8, 0.003], [0, a, 0.4], false)
    // the neckerchief: round her neck, knotted under the chin
    m.add(band(grow(P, 1, 0.012), ZS, a => 0.392 - 0.012 * Math.cos(a), 0.04, 0.018, 20), C.cloth)
    bow(m, C.cloth, [0, 0.368, at(P, 0, 0.37, 0.04)[2]], 1.05, 0.062)
    // the bowl, tipped a little to show, and the spoon standing in it toward her left paw
    const B: V3 = [0, 0.178, 0.262], tip: V3 = [0.2, 0, 0]
    m.add(turn([[0.0, 0], [0.058, 0.004], [0.098, 0.036], [0.117, 0.078], [0.121, 0.106], [0.11, 0.106], [0.104, 0.07], [0.07, 0.03], [0.0, 0.022]], 0, Math.PI * 2, 14), C.bowl, B, [1, 1, 0.9], tip)
    m.add(turn([[0.0, 0.066], [0.1, 0.066]], 0, Math.PI * 2, 12), C.batter, B, [1, 1, 0.9], tip, false)
    m.add(turn([[0.1, 0.066], [0.107, 0.1]], 0, Math.PI * 2, 12), C.bowlIn, B, [1, 1, 0.9], tip, false)
    m.add(tube([[0.011, 0], [0.013, 0.2], [0.016, 0.225]], 6), C.spoon, [0.03, 0.245, 0.262], [1, 1, 1], [0.1, 0, -0.95])
    ball(m, C.spoon, [0.03, 0.247, 0.262], [0.03, 0.012, 0.022], [0.1, 0, -0.95])
  }, head: m => {
    const C = LOOK_COLOR.fennel, tilt = (a: number) => 0.16 * (1 - Math.cos(a))   // lower behind, under the ears' roots
    m.add(headBand(a => 0.7 - tilt(a), a => 1.0 - tilt(a) * 0.8, 0.016), C.cloth)
    m.add(headBand(a => 0.84 - tilt(a) * 0.9, a => 0.86 - tilt(a) * 0.9, 0.0175, 20), C.clothDark, undefined, undefined, undefined, false)   // its fold
    const k = S(Math.PI, 0.5, 0.02); bow(m, C.cloth, [k[0], k[1], k[2] - 0.004], 0.85, 0.07)
  } },
  // a mauve shawl knotted at the throat, open in front; a satchel on its strap at her right hip (a wooden toggle); the tally board in both paws
  mallow: { wide: 1, stride: 0.85, holds: { pitch: -0.8, roll: 0.22 }, dress: (m, P) => {
    const C = LOOK_COLOR.mallow, G = 0.8
    const CAPE: Prof = [[0.176, 0.222], [0.172, 0.262], [0.15, 0.318], [0.118, 0.366], [0.094, 0.402]]
    const shawl = (pr: Prof, color: string, ink = true) => { const loop: Prof = [...pr, ...[...pr].reverse().map(([r, y]) => [r - 0.012, y] as const), pr[0]]; m.add(turn(loop, G, Math.PI * 2 - G, 18), color, [0, 0, 0], [1.2, 1, 0.98], [0, 0, 0], ink) }
    shawl(CAPE, C.cloth)
    for (const a of [G, Math.PI * 2 - G]) m.add(cordGeo(CAPE.map(([r, y]) => new THREE.Vector3(Math.sin(a) * (r - 0.006) * 1.2, y, Math.cos(a) * (r - 0.006) * 0.98)), 6, 0.009, 4), C.cloth)
    for (let k = 0; k < 5; k++) { const a = Math.PI + (k - 2) * 0.42; m.add(cordGeo([[0.105, 0.39], [0.14, 0.34], [0.171, 0.275], [0.177, 0.23]].map(([r, y]) => new THREE.Vector3(Math.sin(a) * (r + 0.001) * 1.2, y, Math.cos(a) * (r + 0.001) * 0.98)), 6, 0.004, 3), C.clothDark, undefined, undefined, undefined, false) }   // its folds
    m.add(band(grow(P, 1, 0.016), ZS, a => 0.396 - 0.014 * Math.cos(a), 0.044, 0.02, 20), C.cloth)   // the roll at her neck
    const kz = at(P, 0, 0.375, 0.046)[2]
    ball(m, C.cloth, [0, 0.374, kz], [0.022, 0.02, 0.018]); m.add(ringGeo(0.011, 0.004, 4, 8), C.clothDark, [0, 0.374, kz + 0.016], [1, 1, 1], [0, 0, 0], false)
    for (const s of [-1, 1]) m.add(ROUND, C.cloth, [s * 0.018, 0.338, kz - 0.004], [0.014, 0.03, 0.008], [0.1, 0, s * 0.35])
    // the satchel at her right hip (-x), its strap over that shoulder
    const b = at(P, -1.5, 0.19, 0.062), yaw = -1.5
    m.add(ROUND, C.leather, b, [0.062, 0.052, 0.03], [0, yaw, 0.05])
    m.add(ROUND, C.leatherDark, [b[0] + Math.sin(yaw) * 0.022, b[1] + 0.022, b[2] + Math.cos(yaw) * 0.022], [0.066, 0.032, 0.016], [0, yaw, 0.05])
    const tg: V3 = [b[0] + Math.sin(yaw) * 0.04, b[1] - 0.002, b[2] + Math.cos(yaw) * 0.04]
    m.add(tube([[0.006, -0.018], [0.008, 0], [0.006, 0.018]], 6), C.toggle, tg, [1, 1, 1], [Math.PI / 2, 0, 0.2]); m.add(ringGeo(0.012, 0.0035, 4, 8), C.leatherDark, tg, [1, 1.3, 1], [0, yaw, 0], false)
    const q: V3[] = [[b[0] + 0.012, b[1] + 0.045, b[2] + 0.05], [-0.186, 0.33, 0.07], [-0.152, 0.398, 0.012], [-0.17, 0.34, -0.085], [b[0] + 0.012, b[1] + 0.045, b[2] - 0.05]]
    m.add(cordGeo(q.map(v => new THREE.Vector3(...v)), 12, 0.011, 5), C.leather, undefined, [1, 1, 1])
    // the tally board: a grid on its top half, three lines under it
    const T0: V3 = [0, 0.255, 0.186], rx = -0.13, R = new THREE.Matrix4().makeRotationX(rx)
    m.add(BOX1, C.board, T0, [0.132, 0.2, 0.014], [rx, 0, 0])
    const on = (x: number, y: number, w: number, h: number) => { const v = new THREE.Vector3(x, y, 0.0076).applyMatrix4(R); m.add(NUB, C.mark, [T0[0] + v.x, T0[1] + v.y, T0[2] + v.z], [w, h, 0.0006], [rx, 0, 0], false) }
    for (let k = 0; k < 5; k++) { on(-0.04 + k * 0.02, 0.042, 0.0013, 0.04); on(0, 0.002 + k * 0.02, 0.041, 0.0013) }
    for (const [y, w] of [[-0.036, 0.038], [-0.054, 0.03], [-0.072, 0.038]] as const) on(0, y, w, 0.0011)
  } },
}
function build(C: { fur: string; light: string; eye: string }, L: Look): MoglinFigure {
  dz = moglinDials()   // M303 s1: the shape dials this figure is baked with
  const wide = L.wide * dz.girth, P = grow(TORSO, wide), body = new Mould(inkT()), HIP = 0.13, SX = 0.128 * wide, SY = 0.35
  body.add(tube(P, 16), C.fur, [0, 0, 0], [1, 1, ZS])
  L.dress(body, P)
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) lock(body, C.fur, [s * 0.14 * wide, 0.15 - k * 0.02, -0.02 + k * 0.03], [s, -0.6, 0], 0.045, 0.04)   // the hips' fur
  const leg = (s: number) => { const m = new Mould(inkT())
    m.add(tube([[0.05, -0.115], [0.056, -0.06], [0.066, 0], [0.05, 0.05]], 8), C.fur)
    m.add(BOOTFOOT, C.fur, [0, -HIP + 0.03, 0.03], [0.064, 0.05, 0.082])
    for (const k of [-1, 1]) m.add(NUB, INK, [k * 0.02, -HIP + 0.04, 0.094], [0.0028, 0.014, 0.012], [-0.5, k * 0.2, 0], false)
    lock(m, C.fur, [s * 0.05, -0.04, 0], [s, -0.8, -0.1], 0.04, 0.035); return m }
  const arm = (s: number) => { const m = new Mould(inkT()), w = 0.9 + (wide - 0.9) * 0.8
    m.add(tube([[0.034 * w, -0.145], [0.046 * w, -0.11], [0.05 * w, -0.05], [0.046 * w, -0.005], [0.03 * w, 0.03]], 8), C.fur)
    ball(m, C.fur, [0, -0.158, 0.004], [0.041, 0.042, 0.043])
    for (const k of [-1, 1]) m.add(NUB, INK, [k * 0.0135, -0.185, 0.026], [0.0024, 0.013, 0.012], [0.6, 0, 0], false)
    for (let k = 0; k < 3; k++) lock(m, C.fur, [s * 0.036, -0.05 - k * 0.035, -0.012], [s, -0.9, -0.5], 0.042, 0.035)
    return m }
  const h = headParts(C); L.head?.(h.head)
  return {
    joints: {
      body: body.joint([0, 0, 0]), head: h.head.joint([0, 0.41, 0]),
      earL: open(ear(C, -1).joint([-0.195, HC + 0.065, -0.02]), -1), earR: open(ear(C, 1).joint([0.195, HC + 0.065, -0.02]), 1),
      armL: arm(-1).joint([-SX, SY, 0.02]), armR: arm(1).joint([SX, SY, 0.02]), legL: leg(-1).joint([-0.078 * wide, HIP, 0]), legR: leg(1).joint([0.078 * wide, HIP, 0]),
    },
    // the eyes' own origin is their height, so a blink squashes them where they are
    face: h.on.toon(), eyes: h.eyes.toon().translate(0, -h.ey, 0), eyesAt: [0, h.ey, 0], holds: L.holds, stride: L.stride,
  }
}
const made = new Map<MoglinLook, MoglinFigure>()
/** M303 s1: the shape dials the cached figures were built with; a bench tweak (setMoglinDials) drops them all */
let madeGen = moglinDialGen()
function fresh() {
  if (madeGen === moglinDialGen()) return
  madeGen = moglinDialGen()
  const old = [...made.values(), ...plainMade.values()]; made.clear(); plainMade.clear()
  // the bench only: free the dropped bodies once the re-render has swapped them out (a module import, so no cycle at load)
  if (old.length && typeof window !== 'undefined') setTimeout(() => { void import('./figure-skin').then(m => old.forEach(m.disposeMoglinSkinned)) }, 2000)
}
/** The figure, built once a page (once per shape-dial set on the bench). */
export function moglinFigure(id: MoglinLook): MoglinFigure { fresh(); let f = made.get(id); if (!f) { f = build(LOOK_COLOR[id], DRESS[id]); made.set(id, f) } return f }

// ── ★ BETA M299 s4: THE PLAIN MOGLIN IS THIS BODY TOO (Alex 11-29: "one unified Moglin look across the game") ─────────────────
// Every Moglin without a look of its own (the Wilds' settlers, plot and workshop Moglins, Lingston's attendants) is the named
// Moglins' body, bare: its own coat (furOf: fur + light), a cream belly, the same head, face, ears, paws and joints, drawn by
// the same three skinned draws (figure-skin.ts moglinSkinned). Its garb props stay in moglin-model.tsx.
/** the plain Moglin's eyes: the brief's "big round dark eyes" */
export const PLAIN_EYE = '#4a2e1c'
const bare = (light: string): Look => ({ wide: 1, stride: 1, holds: null, dress: (m, P) => {
  m.add(turn(slice(P, 0.125, 0.4, 0.003), -0.85 * dz.belly, 0.85 * dz.belly, 8), light, [0, 0, 0], [1, 1, ZS], [0, 0, 0], false)   // the cream belly
} })
const plainMade = new Map<string, MoglinFigure>()
/** The plain Moglin in a coat (fur + light), built once per coat a page. */
export function plainMoglinFigure(tone: { fur: string; light: string }): MoglinFigure {
  fresh()
  const key = `${tone.fur}|${tone.light}`
  let f = plainMade.get(key)
  if (!f) { f = build({ fur: tone.fur, light: tone.light, eye: PLAIN_EYE }, bare(tone.light)); plainMade.set(key, f) }
  return f
}

// ── BETA M385 s3: a Moglin with a look of its own OUTSIDE the Glade (Wend, wend-look.ts) builds on this same body and kit ─────
/** a look: its girth, leg swing, what its paws hold (or a fixed paw pose), its clothes on the body, what it wears on the head */
export type MoglinLookSpec = Look
/** the body every look shares, built with the bench's dials; colours = its coat + eyes */
export const buildMoglinLook = (C: { fur: string; light: string; eye: string }, L: MoglinLookSpec): MoglinFigure => build(C, L)
/** the kit the Glade's looks are dressed with: the head surface S(yaw, lat, lift), the torso helpers, the stock shapes */
export const MOGLIN_KIT = { S, at, slice, grow, cloth, stitch, toggle, tassel, lock, ball, bow, ROUND, NUB, BALL, ZS, INK, HC, headEye: () => ({ EA: 0.47 + dz.eyeGap, EB: 0.03 + dz.eyeLift, K: dz.eye }) } as const
