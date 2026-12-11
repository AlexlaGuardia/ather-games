// M116 face sets. Run: npx tsx src/app/shimmer/open/shared/keeper-faces.test.ts
import * as THREE from 'three'
import { FACE_SETS, BOOST_MAX, BOOST_NEAR, BOOST_FAR, boostAt, faceSet, MOUTH_W, MOUTH_TH } from './keeper-faces'
import { buildKeeper } from './keeper-figure'
import { OPT, DEFAULT_LOOK, PACK_KEYS, ROWS, packLook, unpackLook, parseLook, headForOldFace, type Look } from './keeper-look'
import { proportionsFor } from './keeper-proportions'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const meshes = (g: THREE.Object3D) => { let n = 0; g.traverse(o => { if ((o as THREE.Mesh).isMesh) n++ }); return n }

// the option row
ok(OPT.face.length === 5 && OPT.face[0] === 'Classic' && FACE_SETS.length === 4, 'face: Classic + the sheet\'s four sets (A-D)')
ok(DEFAULT_LOOK.face === 0 && faceSet(0) === null && faceSet(1) === FACE_SETS[0] && faceSet(9) === null, 'face: default / index mapping wrong')
// an OLD keeper (saved before the face row) keeps its face: parses to Classic, and its build is today's build exactly
const { face: _drop, ...oldSave } = { ...DEFAULT_LOOK, eyes: 3, brows: 1 }
const old = parseLook(oldSave)!
ok(old.face === 0, 'old save: did not read as Classic')
const a = buildKeeper(old), b = buildKeeper({ ...old, face: 0 })
ok(meshes(a.group) === meshes(b.group) && a.headY === b.headY && a.height === b.height, 'Classic: build differs')
const pc = proportionsFor(old), headA = a.group.getObjectByName('head')!
ok(headA.scale.x === (pc.headW !== 1 || pc.headH !== 1 ? pc.headW : 1), 'Classic: head size is not the model\'s own dial')
// M548: the Classic head's Eyes row now draws the sheet's sets: Eyes i = FACE_SETS[i], the same meshes as old face i + 1
ok(!!a.group.getObjectByName('eye-l') && !!a.group.getObjectByName('eye-r'), 'Classic: the Eyes row drew no eye groups')
const eyeSig = (l: Look) => { const out: string[] = []; buildKeeper(l).group.getObjectByName('eye-l')!.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; out.push([m.position.x, m.position.y, b.max.x - b.min.x, b.max.y - b.min.y, m.scale.x, m.scale.y].map(v => v.toFixed(4)).join(',')) } }); return out.join('|') }
const eyeSigs = [0, 1, 2, 3].map(e => eyeSig({ ...DEFAULT_LOOK, eyes: e }))
for (let e = 0; e < 4; e++) ok(eyeSigs[e] === eyeSig({ ...DEFAULT_LOOK, face: e + 1 }), `Classic eyes ${e}: not face set ${e + 1}`)
ok(new Set(eyeSigs).size === 4, 'Classic eyes: the four options do not each draw a different eye')
// a face set: the MODEL's own head dials on all 6 models (M216: no universal head of its own), two eye groups, Brows None hides only the brows
for (const frame of [0, 1, 2]) for (const torso of [0, 1]) for (let face = 1; face <= 4; face++) {
  const lk = { ...DEFAULT_LOOK, frame, torso, face } as Look, k = buildKeeper(lk), h = k.group.getObjectByName('head')!, pm = proportionsFor(lk)
  ok(h.scale.x === (pm.headW !== 1 || pm.headH !== 1 ? pm.headW : 1) && h.scale.y === (pm.headW !== 1 || pm.headH !== 1 ? pm.headH : 1), `head dials: model ${frame}/${torso} face ${face} not the model's own size`)
  ok(!!k.group.getObjectByName('eye-l') && !!k.group.getObjectByName('eye-r'), `face ${face}: eyes missing`)
}
const withB = buildKeeper({ ...DEFAULT_LOOK, face: 2 }), noB = buildKeeper({ ...DEFAULT_LOOK, face: 2, brows: 2 })
ok(meshes(withB.group.getObjectByName('eye-l')!) - meshes(noB.group.getObjectByName('eye-l')!) === 2, 'brows None: did not drop exactly the brow + its ink')
// the game-distance boost: 1x close, BOOST_MAX far, monotone between
ok(boostAt(0.5) === 1 && boostAt(BOOST_NEAR) === 1 && boostAt(BOOST_FAR) === BOOST_MAX && boostAt(40) === BOOST_MAX, 'boost: ends wrong')
let mono = true; for (let d = BOOST_NEAR; d < BOOST_FAR; d += 0.25) if (boostAt(d + 0.25) < boostAt(d)) mono = false
ok(mono && boostAt(5) > 1.2, 'boost: not rising, or too weak at 5 m (the vanishing distance)')
// ... and the eye white's hook applies it: a far camera scales the eye group, a near one puts it back
const k = buildKeeper({ ...DEFAULT_LOOK, face: 1 }); k.group.updateMatrixWorld(true)
const eye = k.group.getObjectByName('eye-l')!, white = eye.children[0] as THREE.Mesh
const cam = new THREE.PerspectiveCamera(); cam.position.set(0, 1.4, 6); cam.updateMatrixWorld(true)
white.onBeforeRender(null as never, null as never, cam, null as never, null as never, null as never)
const far = eye.scale.x
cam.position.set(0, 1.4, 1.2); cam.updateMatrixWorld(true)
white.onBeforeRender(null as never, null as never, cam, null as never, null as never, null as never)
ok(far > 1.3 && eye.scale.x === 1, `boost hook: far ${far.toFixed(2)}, near ${eye.scale.x}`)
// presence pack: frozen order, the face rides at the end, a pack one row short (an older client) still reads
ok(PACK_KEYS.length === ROWS.length && new Set(PACK_KEYS).size === ROWS.length && ROWS.every(r => PACK_KEYS.includes(r.key)), 'pack: keys and rows disagree')
ok(PACK_KEYS.slice(-4).join() === 'face,head,scarfStyle,belt', 'pack: face, head (M216 s2a), scarfStyle + belt (s2b) must be appended last, in that order')
const lk = { ...DEFAULT_LOOK, face: 3, eyes: 2 }
ok(JSON.stringify(unpackLook(packLook(lk))) === JSON.stringify(lk), 'pack: face lost in the round trip')
const short = unpackLook(packLook(lk).slice(0, -3))   // a pre-s2a client: no head, scarfStyle, belt
// M216 s2a: the missing tail is now the head row: an M116 client's face set lands on the same-letter head (hub call 11-27)
ok(!!short && short.face === 3 && short.eyes === 2 && short.head === headForOldFace(3, lk.torso) && short.head === 5, 'pack: an older client\'s pack (no head) did not read onto its face\'s head')
const s2a = unpackLook(packLook({ ...lk, torso: 1 }).slice(0, -2))   // a pre-s2b client: lands on its torso's scarf + belt
ok(!!s2a && s2a.scarfStyle === 1 && s2a.belt === 3, 'pack: a pre-s2b pack did not land on its torso\'s scarf + belt')
ok(unpackLook(packLook(lk) + '0') === null, 'pack: an over-long pack read')

// M548 s1b: the five mouths READ (reviewer 12-11: too thin; Neutral ~ Closed calm, Slight smile ~ Smirk; gone at 5 m)
{
  const mouthOf = (m: number) => {
    const head = buildKeeper({ ...DEFAULT_LOOK, mouth: m }).group.getObjectByName('head')!
    return head.children.filter(c => c.userData.mouth && (c as THREE.Mesh).isMesh) as THREE.Mesh[]
  }
  const H = 0.5 * 1.15
  const ends = (me: THREE.Mesh) => {   // the stroke's left- and right-most vertex y, mesh-local
    const pos = me.geometry.attributes.position; let l = 0, r = 0, lx = Infinity, rx = -Infinity
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); if (x < lx) { lx = x; l = pos.getY(i) } if (x > rx) { rx = x; r = pos.getY(i) } }
    return { l, r, w: rx - lx }
  }
  const lineHex = (me: THREE.Mesh) => (me.material as THREE.MeshBasicMaterial).color.getHexString()
  const lum = (hex: string) => { const c = new THREE.Color('#' + hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b }
  const [neu, smile, lips, smirk, calm] = [0, 1, 2, 3, 4].map(mouthOf)
  ok(MOUTH_W * H >= 0.12 * H && MOUTH_TH >= 0.024, 'mouth: line not wider / bolder than s1 (0.1 / 0.017 of H)')
  ok(lum(lineHex(neu[0])) < lum('4a2620') * 0.75, 'mouth: lip line not darker than s1 #4a2620')
  const n0 = ends(neu[0]), c0 = ends(calm[0])
  ok(neu.length === 1 && n0.w >= H * 0.12, `Neutral: one wide line (w ${(n0.w / H).toFixed(3)}H)`)
  ok(calm.length === 2 && n0.w > c0.w * 1.3, 'Closed calm: not a clearly shorter line than Neutral')
  ok(calm[1].position.y < calm[0].position.y - H * 0.02 && lineHex(calm[1]) !== lineHex(calm[0]) && ends(calm[1]).w >= H * 0.04,
    'Closed calm: no visible lower-lip mark under the line')
  const s0 = ends(smile[0]), k0 = ends(smirk[0])
  ok(Math.abs(s0.l - s0.r) < H * 0.002 && s0.l > H * 0.012, 'Slight smile: corners not evenly up')
  ok(k0.r - k0.l > H * 0.018 && smirk.length === 2 && smirk[1].position.x > 0, 'Smirk: not lifted on ONE side (right) with its tick')
  ok(lips.length === 3, 'Soft full lips: upper + lower lip + line')
  // the game-distance boost: 1x at the creator's distance, BOOST_MAX far, about the mouth's centre
  const g = buildKeeper({ ...DEFAULT_LOOK, mouth: 3 }).group; g.updateMatrixWorld(true)
  const ms = g.getObjectByName('head')!.children.filter(c => c.userData.mouth) as THREE.Mesh[]
  const w0 = ms[0].scale.x, cam = new THREE.PerspectiveCamera()
  const fire = (z: number) => { cam.position.set(0, 1.2, z); cam.updateMatrixWorld(true); ms[0].onBeforeRender(null as never, null as never, cam, null as never, null as never, null as never) }
  fire(1.2); ok(Math.abs(ms[0].scale.x - w0) < 1e-6, 'mouth boost: not 1x close')
  fire(12); ok(Math.abs(ms[0].scale.x / w0 - BOOST_MAX) < 0.02 && Math.abs(ms[1].scale.x / w0 - BOOST_MAX) < 0.02, 'mouth boost: not BOOST_MAX far (all meshes)')
}

console.log(`keeper-faces: ${pass} pass, ${fails.length} fail`)
if (fails.length) { console.log(fails.join('\n')); process.exit(1) }
