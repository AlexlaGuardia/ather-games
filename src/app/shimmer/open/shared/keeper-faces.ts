// KEEPER FACES, take 2 (BETA M116, Alex 11-23: "I do like the new eyes and brows" ... "we need OPTIONS for the character
// creation"). The four adult eye + brow sets from the options sheet (docs/looks/keeper-heads-2026-11-23/keeper-heads-options.png,
// proto heads.ts FACES A-D), ported for the live builder. Look.face 0 = Classic (today's head + the Eyes / Brows rows, so an
// old keeper is untouched); 1-4 = a set: almond eyes + brows drawn as decals on the head surface.
// ★ ONE SOURCE PER PROPORTION (BETA M216, Alex 11-26: the chin taper slider read 0 but a face set came with its OWN chin, a
//   double chin): a set is EYES + BROWS only. Head size, chin taper, chin length, eye size / spacing / height are the body
//   bench's dials (keeper-proportions.ts) for every face, Classic or a set. keeper-one-source.test.ts fails if a set (or any
//   part) carries a key a dial owns. The Mouth row still draws the mouth (mouth options are their own next slice).
// ★ GAME-DISTANCE BOOST: at 5 m the adult eyes are a few px and vanish (sprites-M116 note). Each eye (white, iris, pupil,
//   lids, brow) lives in its own group centred on the eye; the eye white's onBeforeRender reads the camera distance and scales
//   that group 1x at <= BOOST_NEAR m up to BOOST_MAX at >= BOOST_FAR m, about the eye's own centre (so it bolds in place and
//   never drifts across the face). The creator preview (close) is always 1x. One frame of lag; costs a few matrix updates.
import * as THREE from 'three'

export const BOOST_NEAR = 2.5, BOOST_FAR = 7, BOOST_MAX = 1.6

/** the head's lower-half shaping, both from the dials: jaw = Chin taper, chin = Chin length */
export interface HeadShape { jaw: number; chin: number }
/** the face's dial adjustments: eye = Eye size (x), gap = Eye spacing (m, each eye out), y = Eye height (m) */
export interface EyeDials { eye: number; gap: number; y: number }
export const NO_EYE_DIALS: EyeDials = { eye: 1, gap: 0, y: 0 }
export interface FaceSet {
  eyeX: number; eyeY: number; eyeW: number; eyeH: number; tilt: number
  lid: number; wing: number; lower: number; iris: number; hi: boolean
  brow: { y: number; w: number; th: number; tilt: number; arch: number }
}
/** index = Look.face - 1 (Soft, Keen, Calm, Strong = sheet A-D, numbers copied from the proto) */
export const FACE_SETS: readonly FaceSet[] = [
  { eyeX: 0.165, eyeY: 0.0, eyeW: 0.15, eyeH: 0.085, tilt: 0.06, lid: 0.022, wing: 0.01, lower: 0, iris: 0.95, hi: true,
    brow: { y: 0.16, w: 0.15, th: 0.02, tilt: 0.06, arch: 0.25 } },
  { eyeX: 0.165, eyeY: 0.0, eyeW: 0.16, eyeH: 0.068, tilt: 0.17, lid: 0.03, wing: 0.035, lower: 0, iris: 1.05, hi: true,
    brow: { y: 0.12, w: 0.16, th: 0.028, tilt: -0.12, arch: 0 } },
  { eyeX: 0.165, eyeY: -0.005, eyeW: 0.145, eyeH: 0.08, tilt: 0.04, lid: 0.04, wing: 0.012, lower: 0.012, iris: 1.0, hi: false,
    brow: { y: 0.17, w: 0.15, th: 0.022, tilt: 0.1, arch: 0.35 } },
  { eyeX: 0.155, eyeY: -0.01, eyeW: 0.125, eyeH: 0.06, tilt: 0.05, lid: 0.03, wing: 0.015, lower: 0.01, iris: 1.05, hi: false,
    brow: { y: 0.105, w: 0.17, th: 0.04, tilt: -0.16, arch: 0 } },
]
export const faceSet = (face: number): FaceSet | null => FACE_SETS[face - 1] ?? null

/** the eye-group scale for a camera distance d (m): 1 near, BOOST_MAX far, smooth between */
export function boostAt(d: number) {
  const t = Math.min(1, Math.max(0, (d - BOOST_NEAR) / (BOOST_FAR - BOOST_NEAR)))
  return 1 + (BOOST_MAX - 1) * t * t * (3 - 2 * t)
}

/** THE head geometry (every face): the sphere with the Chin taper (jaw) drawn in + Chin length (chin) = extra lower face.
 *  Both rounded to the dial step and cached; jaw 0 + chin 0 = the plain sphere `round` itself (no taper, no chin). */
const HEADS = new Map<string, THREE.BufferGeometry>()
export function headShapeGeo(jaw0: number, chin0: number, round: THREE.BufferGeometry) {
  const jaw = Math.round(jaw0 * 100) / 100, chin = Math.round(chin0 * 100) / 100
  if (jaw <= 0 && chin <= 0) return round
  const key = `${jaw}|${chin}`
  let g = HEADS.get(key)
  if (!g) {
    g = new THREE.SphereGeometry(1, 20, 14); const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i); if (y >= 0) continue
      const t = -y, f = 1 - jaw * 0.42 * Math.pow(t, 1.4)
      pos.setXYZ(i, pos.getX(i) * f, y * (1 + jaw * 0.1 + chin), pos.getZ(i) * (1 - jaw * 0.22 * Math.pow(t, 1.4)))
    }
    g.computeVertexNormals(); HEADS.set(key, g)
  }
  return g
}
/** the head surface at face point (x, y), head-local, for a head of size H (radii 0.5H, 0.55H) */
export function surf(H: number, f: HeadShape, x: number, y: number) {
  const rx = H * 0.5, ry = H * 0.55
  let yn = y / ry, fx = 1, fz = 1
  if (yn < 0) { yn = y / (ry * (1 + f.jaw * 0.1 + f.chin)); const t = -yn; fx = 1 - f.jaw * 0.42 * Math.pow(t, 1.4); fz = 1 - f.jaw * 0.22 * Math.pow(t, 1.4) }
  const xn = x / (rx * fx), zn = Math.sqrt(Math.max(0.02, 1 - xn * xn - yn * yn))
  return { z: zn * rx * fz, yaw: Math.atan2(xn, zn) * 0.9, pitch: -Math.atan2(yn, zn) * 0.5 }
}
function almond(w: number, h: number, tilt: number, s: number) {
  const sh = new THREE.Shape(), oy = Math.tan(tilt) * w
  sh.moveTo(0, 0)
  sh.bezierCurveTo(w * 0.2, h * 0.95, w * 0.7, h * 0.95 + oy * 0.6, w, oy)
  sh.bezierCurveTo(w * 0.75, -h * 0.55 + oy * 0.4, w * 0.25, -h * 0.6, 0, 0)
  const g = new THREE.ShapeGeometry(sh, 16); g.translate(-w * 0.5, -oy * 0.5, 0); if (s < 0) g.scale(-1, 1, 1); return g
}
function strip(w: number, th: number, arch: number) {
  const sh = new THREE.Shape(), n = 10, pts: [number, number][] = []
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([(u - 0.5) * w, arch * w * (1 - (2 * u - 1) ** 2) * 0.5]) }
  const tw = (i: number) => th * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, (i / n) * 1.15)))
  pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y + tw(i) * 0.5) : sh.moveTo(x, y + tw(i) * 0.5)))
  for (let i = n; i >= 0; i--) sh.lineTo(pts[i][0], pts[i][1] - tw(i) * 0.5)
  return new THREE.ShapeGeometry(sh)
}
const DISC = new THREE.CircleGeometry(1, 16)
const FLAT2 = new Map<string, THREE.MeshBasicMaterial>()
const flat2 = (c: string) => { let m = FLAT2.get(c); if (!m) { m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); FLAT2.set(c, m) } return m }
const GEOS = new Map<string, THREE.BufferGeometry>()
const memo = (k: string, make: () => THREE.BufferGeometry) => { let g = GEOS.get(k); if (!g) { g = make(); GEOS.set(k, g) } return g }

const _a = new THREE.Vector3(), _b = new THREE.Vector3()
/** Draw face set `face` (1-4) on a head group whose centre is (0,0,0), head size H. brows false = Brows row 'None'.
 *  `shape` = the head's dials (the decals follow the surface), `d` = the eye dials (size, spacing, height). */
export function drawFaceSet(g: THREE.Group, face: number, H: number, hair: string, brows: boolean, shape: HeadShape, d: EyeDials = NO_EYE_DIALS) {
  const set = faceSet(face); if (!set) return
  const f = { ...shape, jaw: Math.round(shape.jaw * 100) / 100, chin: Math.round(shape.chin * 100) / 100 }
  const k = d.eye
  const INKC = '#1c1712', IRIS = '#3b2a1e', LID = '#15100c'
  for (const s of [-1, 1]) {
    const ex = s * (H * set.eyeX + d.gap), ey = H * set.eyeY + d.y, w = H * set.eyeW * k, h = H * set.eyeH * k, c = surf(H, f, ex, ey)
    // the eye group sits on the surface at the eye centre; every part is placed relative to it, so a scale bolds in place
    const eye = new THREE.Group(); eye.name = s < 0 ? 'eye-r' : 'eye-l'; eye.position.set(ex, ey, c.z); g.add(eye)
    const decal = (geo: THREE.BufferGeometry, color: string, x: number, y: number, dz: number, rotZ = 0, sx = 1, sy = 1) => {
      const p = surf(H, f, x, y), m = new THREE.Mesh(geo, flat2(color))
      m.position.set(x - ex, y - ey, p.z - c.z + H * dz); m.rotation.set(p.pitch, p.yaw, rotZ, 'YXZ'); m.scale.set(sx, sy, 1); eye.add(m)
      return m
    }
    const white = decal(memo(`al${face}${s}${H}|${k}`, () => almond(w, h, set.tilt, s)), '#fbf6ee', ex, ey, 0.012)
    white.onBeforeRender = (_r, _s, cam) => {
      const d = cam.getWorldPosition(_a).distanceTo(eye.getWorldPosition(_b)), k = boostAt(d)
      if (Math.abs(eye.scale.x - k) > 0.01) { eye.scale.setScalar(k); eye.updateMatrixWorld(true) }
    }
    const ih = h * set.iris, iw = ih * 0.78, ix = ex - s * w * 0.04, iy = ey - h * 0.05
    decal(DISC, IRIS, ix, iy, 0.02, 0, iw * 0.5, ih * 0.5)
    decal(DISC, '#0d0907', ix, iy, 0.026, 0, iw * 0.24, ih * 0.27)
    if (set.hi) decal(DISC, '#ffffff', ix + s * iw * 0.18, ey + ih * 0.15, 0.032, 0, H * 0.014, H * 0.014)
    decal(memo(`lid${face}${H}|${k}`, () => strip(w * 1.06 + H * set.wing, H * set.lid, 0.22)), LID, ex + s * H * set.wing * 0.5, ey + h * 0.45, 0.036, s * set.tilt * 1.2)
    if (set.lower) decal(memo(`low${face}${H}|${k}`, () => strip(w * 0.6, H * set.lower, -0.12)), '#5a3a2a', ex + s * w * 0.12, ey - h * 0.42, 0.03, s * set.tilt * 0.5)
    if (brows) {
      const bx = s * (H * (set.eyeX + 0.01) + d.gap), by = ey + H * set.brow.y
      decal(memo(`br${face}${H}`, () => strip(H * set.brow.w, H * set.brow.th, set.brow.arch)), hair, bx, by, 0.04, s * set.brow.tilt)
      decal(memo(`bi${face}${H}`, () => strip(H * set.brow.w * 1.06, H * set.brow.th * 1.5, set.brow.arch)), INKC, bx, by, 0.038, s * set.brow.tilt)
    }
  }
}

// ── THE MOUTH ROW (BETA M548, Alex 12-11): the options sheet's five mouths (docs/looks/keeper-heads-2026-11-23/
// mouths-and-torso.png rows 1-5, proto heads.ts drawMouth), first ported for the owner body bench (M116c) and now
// the creator's Mouth row itself. Decals on the head surface like the eyes, so they follow the Chin taper / Chin length. ──
// ★ M548 s1b (reviewer 12-11: the five read too thin, Neutral ~ Closed calm and Slight smile ~ Smirk, gone at 5 m): a wider,
//   bolder, darker lip line; each mouth's SHAPE kept from the sheet, with the pair-splitters pushed: Neutral = the widest flat
//   line, Closed calm = a shorter line + its lower-lip mark; Slight smile = an even curve up at BOTH corners, Smirk = flat on the
//   left, lifted on ONE side with a corner tick. The mouth also takes the eyes' game-distance boost (boostAt, about its centre).
export const MOUTH_LINE = '#2e1611'
/** the mouth's base width and line weight, as fractions of the head size H (s1: 0.1 and 0.017) */
export const MOUTH_W = 0.125, MOUTH_TH = 0.026
/** the lips' tint: the skin pulled toward a muted rose by k */
export const lipOf = (skin: string, k: number) => '#' + new THREE.Color(skin).lerp(new THREE.Color('#8a3a34'), k).getHexString()
/** a tapered stroke of width w along y = w * ys(u), u 0..1 left to right; thickest mid-stroke */
function stroke(w: number, th: number, ys: (u: number) => number, taper = 0.3) {
  const sh = new THREE.Shape(), n = 14, top: [number, number][] = [], bot: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = (u - 0.5) * w, y = w * ys(u), t = th * (taper + (1 - taper) * Math.sin(Math.PI * u)) * 0.5
    top.push([x, y + t]); bot.push([x, y - t])
  }
  top.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)))
  for (let i = n; i >= 0; i--) sh.lineTo(bot[i][0], bot[i][1])
  return new THREE.ShapeGeometry(sh)
}
/** Draw mouth `m` (0-4 = OPT.mouth: Neutral line, Slight smile, Soft full lips, Smirk, Closed calm) at height `my` (head-local)
 *  on a head group centred at (0,0,0), head size H. Returns the meshes it added (the caller tags them). */
export function drawKeeperMouth(g: THREE.Object3D, m: number, H: number, f: HeadShape, skin: string, my: number): THREE.Mesh[] {
  const mw = H * MOUTH_W, th = H * MOUTH_TH, out: THREE.Mesh[] = []
  const decal = (geo: THREE.BufferGeometry, color: string, x: number, y: number, dz: number, rotZ = 0, sx = 1, sy = 1) => {
    const s = surf(H, f, x, y), me = new THREE.Mesh(geo, flat2(color))
    me.position.set(x, y, s.z + H * dz); me.rotation.set(s.pitch, s.yaw, rotZ, 'YXZ'); me.scale.set(sx, sy, 1); g.add(me); out.push(me)
  }
  const sk = (k: string, w: number, t: number, ys: (u: number) => number, taper?: number) => memo(`mk|${k}|${H}`, () => stroke(w, t, ys, taper))
  if (m === 0) decal(sk('neutral', mw * 1.05, th, u => -0.012 * (1 - (2 * u - 1) ** 2), 0.4), MOUTH_LINE, 0, my, 0.02)
  if (m === 1) decal(sk('smile', mw, th, u => 0.13 * (2 * u - 1) ** 2), MOUTH_LINE, 0, my, 0.02)
  if (m === 2) {   // a small closed mouth: an upper + fuller lower lip in a tint of the skin, an ink line between
    const w = mw * 0.5, h = H * 0.03
    const lips = memo(`lips2|${H}`, () => {
      const up = new THREE.Shape()
      up.moveTo(-w, 0); up.bezierCurveTo(-w * 0.6, h * 0.6, -w * 0.25, h * 1.1, 0, h * 0.7); up.bezierCurveTo(w * 0.25, h * 1.1, w * 0.6, h * 0.6, w, 0); up.lineTo(-w, 0)
      return new THREE.ShapeGeometry(up, 8)
    })
    decal(lips, lipOf(skin, 0.55), 0, my, 0.018)
    decal(DISC, lipOf(skin, 0.42), 0, my - H * 0.019, 0.018, 0, w * 0.82, H * 0.022)
    decal(sk('lipline', w * 2.1, th * 0.7, u => -0.04 * (1 - (2 * u - 1) ** 2)), MOUTH_LINE, 0, my, 0.022)
  }
  if (m === 3) {   // flat on the left, the right corner lifted, a small tick at that corner
    decal(sk('smirk', mw * 0.95, th, u => 0.2 * Math.max(0, (u - 0.4) / 0.6) ** 2), MOUTH_LINE, H * 0.006, my, 0.02)
    decal(sk('tick2', H * 0.018, th * 0.45, () => 0, 0.4), MOUTH_LINE, H * 0.006 + mw * 0.5, my + mw * 0.21, 0.02, 1.25)
  }
  if (m === 4) {   // a shorter, softer line + the small lower-lip mark under it
    decal(sk('calm', mw * 0.72, th * 0.9, u => 0.03 * (2 * u - 1) ** 2), MOUTH_LINE, 0, my, 0.02)
    decal(sk('calmlip', mw * 0.38, th * 0.75, u => 0.12 * (2 * u - 1) ** 2, 0.2), lipOf(skin, 0.75), 0, my - H * 0.034, 0.018)
  }
  // the game-distance boost, like the eyes: every mouth mesh scales about the mouth's centre (1x near, BOOST_MAX far)
  if (out.length) {
    const c = new THREE.Vector3(0, my, surf(H, f, 0, my).z), base = out.map(me => ({ p: me.position.clone(), s: me.scale.clone() }))
    let k0 = 1
    out[0].onBeforeRender = (_r, _s, cam) => {
      const d = cam.getWorldPosition(_a).distanceTo(g.localToWorld(_b.copy(c))), k = boostAt(d)
      if (Math.abs(k - k0) <= 0.01) return
      k0 = k
      out.forEach((me, i) => { me.position.copy(base[i].p).sub(c).multiplyScalar(k).add(c); me.scale.copy(base[i].s).multiplyScalar(k); me.updateMatrixWorld(true) })
    }
  }
  return out
}
