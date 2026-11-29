// BETA M300 s2 (Alex 11-29): scarves are ONE list offered to every keeper, saved scarves keep their index, and scarf-2 is a
// genuinely new shape (no longer scarf-0 mirrored). Run: npx tsx src/app/shimmer/open/shared/keeper-scarves.test.ts
import * as THREE from 'three'
import { CREATOR_ROWS, DEFAULT_LOOK, GENDERS, OPT, parseLook, pickCreator, randomLook, packLook, unpackLook } from './keeper-look'
import { SCARF_STYLES, drawScarf, type ScarfStyle } from './keeper-bodies'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// 1. ONE list: the creator's Scarf row is OPT.scarfStyle (six), one shape per option, and it is the same for either Gender
const row = CREATOR_ROWS.find(r => r.id === 'scarf')!
ok(row.opts === OPT.scarfStyle && OPT.scarfStyle.length === 6 && SCARF_STYLES.length === 6, 'one list: the Scarf row is not the six OPT.scarfStyle shapes')
ok(!OPT.scarfStyle.some(n => /male|female/i.test(n)) && !SCARF_STYLES.some(s => /(^|-)[MF]$|male|female/i.test(s.tag)), 'one list: a scarf label / tag still carries a male / female split')
for (let g = 0; g < GENDERS.length; g++) for (let i = 0; i < 6; i++) {
  const l = pickCreator(pickCreator(DEFAULT_LOOK, 'gender', g), 'scarf', i)
  ok(l.scarfStyle === i, `gender ${GENDERS[g]}: scarf ${i} not offered (got ${l.scarfStyle})`)
  ok(pickCreator(l, 'gender', 1 - g).scarfStyle === i, `gender flip ${GENDERS[g]} -> other moved scarf ${i}`)
}
// randomLook draws all six for either gender
for (const g of [0, 1]) {
  const seen = new Set<number>(); let s = 7 + g
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  for (let k = 0; k < 400; k++) seen.add(randomLook(pickCreator(DEFAULT_LOOK, 'gender', g), rnd).scarfStyle)
  ok(seen.size === 6, `randomLook (start gender ${g}): rolled ${seen.size} of the 6 scarves`)
}

// 2. MAPPING: a saved keeper keeps its scarf. The saved index already is the one list (0-5 for every torso), so every
//    (torso, scarfStyle) pair loads unchanged, through parseLook and through the presence pack; a pre-s2b save with no
//    scarfStyle row still lands on its torso's own scarf (index = torso), as before.
for (let t = 0; t < OPT.torso.length; t++) for (let i = 0; i < 6; i++) {
  const l = parseLook({ ...DEFAULT_LOOK, torso: t, scarfStyle: i })!
  ok(l.scarfStyle === i && l.torso === t, `mapping: torso ${t} scarf ${i} loaded as ${l.scarfStyle}`)
  ok(unpackLook(packLook(l))!.scarfStyle === i, `mapping: torso ${t} scarf ${i} lost in the pack`)
}
for (let t = 0; t < OPT.torso.length; t++) ok(parseLook({ v: 1, torso: t })!.scarfStyle === t, `mapping: an old save (torso ${t}, no scarfStyle) no longer lands on scarf ${t}`)

// 3. THE NEW SHAPE: scarf-2's front silhouette differs from scarf-0 mirrored. Instrument: every scarf part's world box,
//    projected on the front plane (x, y) and rasterised on a fixed grid; IoU of the two masks. The instrument is proven on
//    the OLD scarf-2 (thick, knot on the other side, one stub: scarf-0's near-mirror), which must read as the same shape.
type Mask = Uint8Array
const N = 64, X0 = -0.3, X1 = 0.3, Y0 = 0.7, Y1 = 1.3
function mask(st: ScarfStyle, mirror: boolean): Mask {
  const g = new THREE.Group()
  const put = (o: THREE.Object3D, geo: THREE.BufferGeometry, _c: string, pos: [number, number, number], sc: [number, number, number], rot?: [number, number, number] | null) => {
    const m = new THREE.Mesh(geo); m.position.set(...pos); m.scale.set(...sc); if (rot) m.rotation.set(...rot); o.add(m); return m
  }
  const saved = (SCARF_STYLES as ScarfStyle[])[0]; (SCARF_STYLES as ScarfStyle[])[0] = st
  try { drawScarf(g, put, 0, '#fff', 1.1, 1, 1) } finally { (SCARF_STYLES as ScarfStyle[])[0] = saved }
  g.updateMatrixWorld(true)
  const out = new Uint8Array(N * N), v = new THREE.Vector3()
  for (const m of g.children as THREE.Mesh[]) {   // each part's projected vertex hull, as its xy box
    const pos = m.geometry.attributes.position; let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity
    for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld); const x = mirror ? -v.x : v.x; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, v.y); d = Math.max(d, v.y) }
    for (let iy = 0; iy < N; iy++) for (let ix = 0; ix < N; ix++) {
      const x = X0 + (ix + 0.5) * (X1 - X0) / N, y = Y0 + (iy + 0.5) * (Y1 - Y0) / N
      if (x >= a && x <= b && y >= c && y <= d) out[iy * N + ix] = 1
    }
  }
  return out
}
const iou = (p: Mask, q: Mask) => { let i = 0, u = 0; for (let k = 0; k < p.length; k++) { i += p[k] & q[k]; u += p[k] | q[k] } return u ? i / u : 1 }
const OLD_SCARF_2: ScarfStyle = { tag: 'old-left-flap', wrap: 'thick', knot: -1, tails: [{ kind: 'stub', from: 'knot' }] }
const m0r = mask(SCARF_STYLES[0], true)
const same = iou(m0r, mask(SCARF_STYLES[0], true)), oldIou = iou(m0r, mask(OLD_SCARF_2, false)), newIou = iou(m0r, mask(SCARF_STYLES[2], false))
// both sides of the bound: the instrument calls the old near-mirror the SAME shape, and the new one a DIFFERENT one
ok(same === 1, `instrument: scarf-0 vs itself IoU ${same}`)
ok(oldIou >= 0.75, `instrument: the old scarf-2 (scarf-0 mirrored) should read as the same shape, IoU ${oldIou.toFixed(3)}`)
ok(newIou < 0.6, `new shape: scarf-2 vs scarf-0 mirrored IoU ${newIou.toFixed(3)} (not a new silhouette)`)
// and the new shape is not a copy / mirror of ANY other scarf either
for (let j = 0; j < 6; j++) if (j !== 2) for (const mir of [false, true]) {
  const v = iou(mask(SCARF_STYLES[j], mir), mask(SCARF_STYLES[2], false))
  ok(v < 0.75, `new shape: scarf-2 reads as scarf-${j}${mir ? ' mirrored' : ''} (IoU ${v.toFixed(3)})`)
}
console.log(`IoU scarf-0 mirrored vs: old scarf-2 ${oldIou.toFixed(3)}, new scarf-2 ${newIou.toFixed(3)}`)

console.log(`${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log('  FAIL ' + f)
if (fails.length) process.exit(1)
