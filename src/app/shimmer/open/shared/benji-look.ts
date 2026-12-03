// BENJI, GROWN (M385 s1, from M383): the ATC's keeper at the Lingston counter, BUILT AS A KEEPER the way Bonn / Otto / Tess
// are (friend-looks.ts: a Look + dials + a KeeperDress, then buildKeeper; mergeKeeper + poseKeeper work on him unchanged, so
// he idles and talks like every keeper). CANON design-briefs/benji.md (Magii a355eb3): the book look (spirit-tales-refs/
// benji-canon.png) aged to mid-late 20s like grown Bonn. ★ LOOK NOT LOCKED until Alex yays the sheet
// (docs/looks/benji-2026-12-03/sheet.jpg); NOT WIRED: nothing in the game imports this file yet.
//
// What the KeeperDress already carries: dark eyes, spiky black hair, pointed ears, the dark purple scarf (worn long), the
// pale shirt (the torso), leather gloves (the mitten hands), brown boots (the feet), the belt. What dressBenji() adds on the
// built figure, every piece placed off the torso the dials already sized (so the dials move them with it): the leather
// WAISTCOAT open at the front, the SHOULDER GUARD on his left, OLIVE TROUSERS below the belt, the fingertips out of the
// FINGERLESS gloves + the ARM WRAP, a LEDGER + an appraiser's LOUPE on the belt, and STRIXEN on his right shoulder.
// ★ Strixen is never collared, tethered or jessed (the collar broke in Benji #2): the owl is a body with nothing round it.
import * as THREE from 'three'
import { DEFAULT_LOOK, type Look } from './keeper-look'
import { proportionsFor, type Proportions } from './keeper-proportions'
import { TORSO_SHAPES, TORSO_STARTS, BELT } from './keeper-bodies'
import { buildKeeper, EAR, type KeeperBody, type KeeperDress } from './keeper-figure'

export const BENJI_COLOR = {
  skin: '#e2b48c', hair: '#17141a', iris: '#3a2a22', shirt: '#e6dcc2', scarf: '#5a2a6e',
  vest: '#7a4a26', vestEdge: '#5a3418', guard: '#8a5630', trouser: '#6b6a3a', boot: '#6e4326', glove: '#6a4226', wrap: '#9a7a52',
  belt: '#4e3019', brass: '#c9a24a', ledger: '#5b3a22', page: '#efe6cf',
  owl: '#c9c7d9', owlBelly: '#e3e1ea', owlWing: '#a4a2bd', owlDisc: '#eeedf3', owlEye: '#b9c3c6', owlBeak: '#6a5a4c', owlMark: '#f1ead2',
} as const

const C = BENJI_COLOR
export const BENJI = {
  sex: 'M' as const,
  // frame Medium (average height, lean: torsoW below 1), torso A male, head B male (the wedge eyes + half-smile = the book's
  // level, watchful look), scarf Long Tail (worn longer), belt Level buckle, ears Pointed (Alkin)
  look: { ...DEFAULT_LOOK, ears: 1, frame: 1, torso: 0, head: 3, scarfStyle: 1, belt: 0 } as Look,
  dress: { skin: C.skin, hair: C.hair, iris: C.iris, top: C.shirt, hand: C.glove, foot: C.boot, belt: C.belt, scarf: C.scarf, hairStyle: 'Spiky' } as KeeperDress,
  dials: { torsoW: 0.92, torsoD: 0.95 } as Partial<Proportions>,
  notes: ['pointed ear tips', 'spiky messy black hair', 'dark eyes', 'dark purple scarf, the one strong colour', 'leather waistcoat',
    'shoulder guard on one side', 'fingerless gloves + arm wrap', 'olive trousers', 'ledger + loupe on the belt', 'Strixen on the shoulder, never collared'],
}
export const benjiProportions = (): Proportions => ({ ...proportionsFor(BENJI.look), ...TORSO_STARTS[BENJI.look.torso], ...BENJI.dials })

/** Benji's keeper body: buildKeeper on his record, then his dress pass. Merge it (mergeKeeper) like any keeper. */
export function buildBenji(): KeeperBody {
  const k = buildKeeper(BENJI.look, benjiProportions(), BENJI.dress)
  dressBenji(k)
  return k
}

type V3 = [number, number, number]
/** the keeper's own toon ramp + ink, read off the built figure (so the pieces share its materials: no extra programs or draws) */
function materialsOf(g: THREE.Object3D) {
  let ramp: THREE.Texture | null = null, ink: THREE.Material | null = null
  g.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material & { gradientMap?: THREE.Texture | null }; if (!m || Array.isArray(m)) return
    if (!ramp && (m as THREE.MeshToonMaterial).isMeshToonMaterial) ramp = m.gradientMap ?? null
    if (!ink && (m as THREE.MeshBasicMaterial).isMeshBasicMaterial && m.side === THREE.BackSide) ink = m })
  const TOON = new Map<string, THREE.MeshToonMaterial>()
  const toon = (c: string) => { let m = TOON.get(c); if (!m) { m = new THREE.MeshToonMaterial({ color: c, gradientMap: ramp }); TOON.set(c, m) } return m }
  return { toon, ink: ink ?? new THREE.MeshBasicMaterial({ color: 0x1c1712, side: THREE.BackSide }) }
}

const SPH = new THREE.SphereGeometry(1, 18, 12), BOX = new THREE.BoxGeometry(1, 1, 1)
const RING = new THREE.TorusGeometry(1, 0.22, 8, 22)
/** a hair lock (the keeper's lathe petal): root at the origin, tip up +y */
const HAIR_LOCK = new THREE.LatheGeometry([[0, 0], [0.5, 0.05], [0.55, 0.22], [0.45, 0.5], [0.25, 0.78], [0.08, 0.95], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 10)

export function dressBenji(k: KeeperBody) {
  const g = k.group, body = g.getObjectByName('body')!, torso = body.children[0] as THREE.Mesh
  const { toon, ink } = materialsOf(g)
  const put = (host: THREE.Object3D, geo: THREE.BufferGeometry, color: string, pos: V3, scale: V3, rot?: V3, withInk = true, inkK = 1.07) => {
    const m = new THREE.Mesh(geo, toon(color)); m.position.set(...pos); m.scale.set(...scale); if (rot) m.rotation.set(...rot); host.add(m)
    if (withInk) { const o = new THREE.Mesh(geo, ink); o.position.copy(m.position); o.scale.copy(m.scale).multiplyScalar(inkK); o.rotation.copy(m.rotation); host.add(o) }
    return m
  }
  // the torso's own frame: base y, length TB, half-width tw, depth td (lathe radius 0.22 x the dials)
  const base = torso.position.y, TB = torso.scale.y, tw = torso.scale.x, td = torso.scale.z
  const prof = TORSO_SHAPES[BENJI.look.torso].prof, R = 0.22
  const rAt = (y: number) => { for (let i = 1; i < prof.length; i++) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; if (y >= y0 && y <= y1) return y1 === y0 ? r1 : r0 + (r1 - r0) * (y - y0) / (y1 - y0) } return y < prof[0][1] ? prof[0][0] : prof[prof.length - 1][0] }
  const slice = (y0: number, y1: number, out: number, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / n; return new THREE.Vector2(rAt(y) * R * out, y) })
  const at = (y: number, a: number, out = 1): V3 => [Math.sin(a) * rAt(y) * R * out * tw, base + y * TB, Math.cos(a) * rAt(y) * R * out * td]

  // OLIVE TROUSERS: the torso below the belt, a hair proud of it (the floating-limb rig has no legs: the trousers are its hips)
  const beltY = BELT.at
  put(body, new THREE.LatheGeometry(slice(0, beltY + 0.01, 1.025), 24), C.trouser, [0, base, 0], [tw, TB, td])
  // the WAISTCOAT: belt to the shoulders, open down the front (the shirt shows in the gap), a darker edge down both fronts
  const gap = 0.36, vTop = 0.86
  put(body, new THREE.LatheGeometry(slice(beltY - 0.02, vTop, 1.05), 24, gap, Math.PI * 2 - gap * 2), C.vest, [0, base, 0], [tw, TB, td], undefined, false)
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: 9 }, (_, i) => { const y = beltY - 0.02 + (vTop - beltY + 0.02) * i / 8, [x, yy, z] = at(y, s * gap, 1.06); return new THREE.Vector3(x, yy, z) })
    put(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.012, 6), C.vestEdge, [0, 0, 0], [1, 1, 1], undefined, false)
    for (const y of [0.42, 0.56]) put(body, SPH, C.brass, at(y, s * (gap + 0.18), 1.08), [0.011, 0.011, 0.007], undefined, false)   // two buttons a side
  }
  // the SHOULDER GUARD on his LEFT (+x, the book's side): a leather cap over the shoulder, a brass stud
  const gy = 0.9, [gx, gyw, gz] = at(gy, Math.PI / 2, 0.92)
  put(body, new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), C.guard, [gx * 0.95, gyw, gz], [0.11, 0.075, 0.1], [0, 0, -1.05])
  put(body, SPH, C.brass, [gx * 1.22, gyw - 0.005, gz + 0.03], [0.012, 0.012, 0.012], undefined, false)
  // a CROSS-STRAP from the guard down to the right hip, a buckle on it
  { const pts = [0, 0.25, 0.5, 0.75, 1].map(t => { const y = 0.86 - t * (0.86 - beltY - 0.04), a = (1 - t) * 0.9 - t * 0.75, [x, yy, z] = at(y, a, 1.1); return new THREE.Vector3(x, yy, z) })
    put(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.014, 6), C.belt, [0, 0, 0], [1, 1, 1], undefined, false)
    const b = at(0.62, 0.25, 1.13); put(body, BOX, C.brass, b, [0.03, 0.026, 0.006], [0, 0.25, 0.5], false) }

  // the LEDGER (his left hip, a small bound book) + the LOUPE (his right hip, a brass ring with a lens, on a short cord)
  const belt = body.getObjectByName('belt')
  const by = belt ? belt.position.y : base + TB * beltY
  { const a = 0.62, [x, , z] = at(beltY, a, 1.2)
    put(body, BOX, C.ledger, [x, by - 0.075, z], [0.075, 0.1, 0.03], [0, a, 0])
    put(body, BOX, C.page, [x, by - 0.026, z - Math.cos(a) * 0.002], [0.066, 0.006, 0.024], [0, a, 0], false)   // the pages' top edge
    put(body, BOX, C.belt, [x, by - 0.06, z + Math.cos(a) * 0.018], [0.08, 0.012, 0.005], [0, a, 0], false) }
  { const a = -0.55, [x, , z] = at(beltY, a, 1.18)
    put(body, new THREE.CylinderGeometry(1, 1, 1, 10), C.belt, [x, by - 0.035, z], [0.004, 0.05, 0.004], undefined, false)
    put(body, RING, C.brass, [x, by - 0.075, z + 0.004], [0.022, 0.022, 0.03], [0, a, 0])
    put(body, new THREE.CircleGeometry(1, 14), '#cfe3e6', [x + Math.sin(a) * 0.006, by - 0.075, z + Math.cos(a) * 0.006], [0.018, 0.018, 1], [0, a, 0], false) }

  // FINGERLESS GLOVES + the ARM WRAP: bare fingertips out of each mitten's lower front, a wrapped band at the wrist
  for (const name of ['hand-l', 'hand-r'] as const) {
    const h = g.getObjectByName(name); if (!h) continue
    const m = h.children[0] as THREE.Mesh, sx = m.scale.x, sy = m.scale.y, sz = m.scale.z, s = name === 'hand-l' ? 1 : -1
    for (const k of [-1, 0, 1]) put(h, SPH, C.skin, [m.position.x + k * sx * 0.38 - s * sx * 0.1, m.position.y - sy * 0.78, m.position.z + sz * 0.45], [sx * 0.24, sy * 0.24, sz * 0.3], undefined, false)
    put(h, SPH, C.skin, [m.position.x - s * sx * 0.78, m.position.y - sy * 0.25, m.position.z + sz * 0.55], [sx * 0.24, sy * 0.3, sz * 0.3], undefined, false)   // the thumb
    put(h, RING, C.wrap, [m.position.x, m.position.y + sy * 0.72, m.position.z], [sx * 0.86, sz * 0.86, sy * 0.9], [Math.PI / 2, 0, 0], false)
    put(h, RING, C.wrap, [m.position.x, m.position.y + sy * 0.92, m.position.z], [sx * 0.72, sz * 0.72, sy * 0.7], [Math.PI / 2, 0, 0.3], false)
  }

  // STRIXEN on his RIGHT shoulder (-x): a full-grown Athowl, as strixen-canon.png (pale lavender-grey, ear tufts, the eye mark
  // on the brow, big dark eyes in pale discs, a dusky beak), perched by choice: talons on the shoulder, nothing round its neck
  const owl = new THREE.Group(); owl.name = 'strixen'
  // out past the head's edge (a keeper's head is wider than his shoulders), talons on the scarf's shoulder, a touch behind
  const head = g.getObjectByName('head')!, headR = 0.575 * 0.5 * head.scale.x, [, oy] = at(0.97, 0, 1)
  owl.position.set(-(headR + 0.085), oy - 0.03, -0.04); owl.rotation.y = 0.25; owl.userData.strixen = { collar: false }; body.add(owl)
  const O = 0.115   // the owl's body radius
  put(owl, SPH, C.owl, [0, O * 1.05, 0], [O, O * 1.12, O * 0.92])                                  // the body
  put(owl, SPH, C.owlBelly, [0, O * 0.95, O * 0.42], [O * 0.72, O * 0.85, O * 0.55], undefined, false)
  for (const s of [-1, 1]) put(owl, SPH, C.owlWing, [s * O * 0.88, O * 1.0, -O * 0.05], [O * 0.32, O * 0.82, O * 0.62], [0.12, 0, s * 0.18])   // the folded wings
  const hy = O * 2.25, HR = O * 0.95
  put(owl, SPH, C.owl, [0, hy, 0], [HR * 1.05, HR * 0.9, HR * 0.92])                                // the head
  for (const s of [-1, 1]) {
    put(owl, EAR, C.owl, [s * HR * 0.72, hy + HR * 0.75, -HR * 0.05], [HR * 0.42, HR * 0.85, HR * 0.24], [0, 0, -s * 0.65])   // the ear tufts
    put(owl, SPH, C.owlDisc, [s * HR * 0.42, hy - HR * 0.05, HR * 0.62], [HR * 0.42, HR * 0.42, HR * 0.24], undefined, false)
    put(owl, SPH, C.owlEye, [s * HR * 0.42, hy - HR * 0.05, HR * 0.74], [HR * 0.27, HR * 0.27, HR * 0.14], undefined, false)
    put(owl, SPH, '#141214', [s * HR * 0.42, hy - HR * 0.05, HR * 0.8], [HR * 0.2, HR * 0.2, HR * 0.12], undefined, false)
    put(owl, SPH, '#ffffff', [s * HR * 0.42 + HR * 0.06, hy + HR * 0.06, HR * 0.9], [HR * 0.055, HR * 0.055, HR * 0.03], undefined, false)
    for (const t of [-1, 0, 1]) put(owl, new THREE.ConeGeometry(1, 1, 6), C.owlBeak, [s * O * 0.32 + t * O * 0.1, O * 0.04, O * 0.58], [O * 0.06, O * 0.18, O * 0.06], [Math.PI / 2 + 0.6, 0, 0], false)   // the talons, gripping
  }
  put(owl, new THREE.ConeGeometry(1, 1, 8), C.owlBeak, [0, hy - HR * 0.3, HR * 0.86], [HR * 0.13, HR * 0.32, HR * 0.12], [Math.PI - 0.35, 0, 0])   // the beak, down
  put(owl, RING, C.owlMark, [0, hy + HR * 0.42, HR * 0.8], [HR * 0.17, HR * 0.1, HR * 0.08], [-0.5, 0, 0], false)     // the eye mark on the brow
  put(owl, SPH, '#6d6a80', [0, hy + HR * 0.42, HR * 0.84], [HR * 0.05, HR * 0.05, HR * 0.03], [-0.5, 0, 0], false)
  // the HAIR: the Spiky set is a small crown; the book's is big, messy and untamed. More spikes round the crown and the sides,
  // and a ragged fringe over the brow, on the head's own 'hair' group (so the hair dials move them with it)
  const hg = head.getObjectByName('hair')
  if (hg) {
    const HR = 0.575 * 0.5, HV = 0.575 * 0.55, up = new THREE.Vector3(0, 1, 0)
    const spike = (az: number, pol: number, len: number, wid: number, tilt: number, droop = 0) => {
      const n = new THREE.Vector3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az))
      const root = new THREE.Vector3(n.x * HR * 0.96, n.y * HV * 0.96, n.z * HR * 0.96)
      const dir = n.clone().multiplyScalar(1 - droop).add(new THREE.Vector3(0, -droop, 0)).add(new THREE.Vector3(Math.cos(az) * tilt, 0, -Math.sin(az) * tilt)).normalize()
      const m = put(hg, HAIR_LOCK, C.hair, [root.x, root.y, root.z], [wid, len, wid * 0.5])
      m.quaternion.setFromUnitVectors(up, dir); (hg.children[hg.children.length - 1] as THREE.Mesh).quaternion.copy(m.quaternion)
    }
    for (let i = 0; i < 12; i++) if (Math.abs(Math.abs(-Math.PI + (i + 0.5) * Math.PI * 2 / 12) - Math.PI / 2) > 0.4) spike(-Math.PI + (i + 0.5) * Math.PI * 2 / 12, 0.95 + (i % 3) * 0.1, 0.17 + (i * 7 % 4) * 0.025, 0.085, (i % 2 ? 0.35 : -0.35), 0.1)   // the ring of side spikes
    for (let i = 0; i < 6; i++) spike(-Math.PI + i * Math.PI / 3 + 0.4, 0.55, 0.2 + (i % 3) * 0.03, 0.09, i % 2 ? 0.4 : -0.3)                                      // the crown
    for (const [az, len, t] of [[-0.55, 0.15, -0.3], [-0.2, 0.18, 0.2], [0.15, 0.16, -0.25], [0.5, 0.15, 0.3]] as const) spike(az, 0.5, len, 0.075, t, 0.85)   // the fringe, falling over the brow
  }
  // the POINTED EAR TIPS (Alkin): the keeper's own ears sit inside his hair cap, so a pair of tips stands out past it, tipped up and back
  for (const s of [-1, 1]) put(head, EAR, C.skin, [s * 0.575 * 0.5 * 1.02, 0.03, -0.01], [0.05, 0.14, 0.03], [-0.35, 0, s * -0.95])
  g.userData.benji = { strixen: true, collar: false }
}
