// BETA M303 s2: npx tsx src/app/shimmer/open/shared/folk-figure.test.ts
// The folk are on the NPC builder: 3 skinned draws (not ~2 a part), the one NPC ink line (the bench's Outline dial), the old
// crown + eye line held, one body for every folk (variety = colour + garb), a warm palette (never grey), and Greg still shorter.
import * as THREE from 'three'
import { readFileSync } from 'fs'
import { folkFigure, FOLK_TORSO, FOLK_FRAME, FOLK_WORK, FOLK_CASING, folkHandAt, folkCasingAt } from './folk-figure'
import { folkLook, FOLK_HEIGHT, FOLK_EYE_Y, folkInk, figureMats, poseFolk, type FolkLook, type FolkAction } from './folk-model'
import { figureMats as friendMats } from './friend-model'
import { figureSkinned, FIGURE_SKINNED_CALLS } from './figure-skin'
import { gregFigure } from './greg-figure'
import { NPC_INK, npcInkT, DEFAULT_MOGLIN_DIALS } from './moglin-dials'
let n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { console.error('✗ ' + m); process.exitCode = 1 } }
const IDS = Array.from({ length: 40 }, (_, k) => [`keeper:p${k}`, `clerk${k}`, `smith:${k * 7}`]).flat()
const looks = IDS.map(folkLook)
// draws: three skinned meshes (toon / ink / flat) for any folk
const f = folkFigure(looks[0]), g = figureSkinned(f)
ok(FIGURE_SKINNED_CALLS === 3 && !!g.toon && !!g.ink && !!g.flat, 'three skinned draws a folk')
ok(folkFigure(looks[0]) === f, 'built once a look')
const tris = (x: THREE.BufferGeometry) => x.index!.count / 3
ok(tris(g.toon) >= 6000 && tris(g.toon) <= 15000, `toon ${tris(g.toon)} triangles: inside the ~10-15k a figure budget`)
for (const x of [g.toon, g.ink, g.flat]) ok([...x.attributes.position.array].every(Number.isFinite), 'finite')
// one body: every folk's torso + legs are the same shape whatever the look (variety is colour + garb)
const bare = (L: FolkLook) => ({ ...L, apron: null, vest: undefined, hat: 'none' as const, beard: false })
const span = (x: THREE.BufferGeometry) => { x.computeBoundingBox(); const b = x.boundingBox!; return [b.min.x, b.min.y, b.max.x, b.max.y].map(v => v.toFixed(4)).join() }
ok(new Set(looks.map(L => span(folkFigure(bare(L)).joints.legL.toon))).size === 1, 'one leg for every folk')
ok(new Set(looks.map(L => tris(folkFigure(bare(L)).joints.body.toon))).size === 1, 'one torso for every folk')
ok(new Set(looks.map(L => tris(folkFigure(L).joints.body.toon))).size > 1, 'garb varies (apron / vest)')
// proportions: the old rig's crown + eye line, so talk cameras and tags hold; Greg still the short one
ok(Math.abs(f.crown - FOLK_HEIGHT) < 0.05, `crown ${f.crown.toFixed(3)} by FOLK_HEIGHT ${FOLK_HEIGHT.toFixed(3)}`)
ok(Math.abs(1.47 + f.eyesAt[1] - FOLK_EYE_Y) < 0.02, 'the eye line where the talk camera looks')
ok(gregFigure().crown < f.crown * 0.92, 'Greg shorter than the folk')
ok(Math.max(...FOLK_TORSO.map(([r]) => r)) < 0.25, 'the folk torso is not Greg\'s round belly')
// ink: the one NPC colour, and the one line = 7.5 mm x the bench's Outline dial (measured: the hull stands that far proud)
ok(NPC_INK === '#1c1712' && folkInk().color.getHexString() === '1c1712' && folkInk().side === THREE.BackSide, 'the one NPC ink')
ok(Math.abs(npcInkT(DEFAULT_MOGLIN_DIALS) - 0.0075) < 1e-9 && Math.abs(npcInkT({ ...DEFAULT_MOGLIN_DIALS, ink: 2 }) - 0.015) < 1e-9, 'Outline dial x 7.5 mm')
const neck = f.joints.body; neck.toon.computeBoundingBox(); neck.ink.computeBoundingBox()
const proud = neck.ink.boundingBox!.max.x - neck.toon.boundingBox!.max.x
ok(Math.abs(proud - npcInkT()) < 0.002, `the hull stands ${(proud * 1000).toFixed(1)} mm proud`)
ok(figureMats() === friendMats(), 'one set of figure materials for every NPC')
ok(figureMats().toon instanceof THREE.MeshToonMaterial && figureMats().toon.vertexColors && figureMats().flat instanceof THREE.MeshBasicMaterial, 'toon on vertex colours + an unlit face pass')
// palette: warm earth, never grey (every colour a look draws has some warmth: red over blue, or clearly saturated)
const grey = (hex: string) => {   // sRGB HSL straight from the hex (no colour management in the way)
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2
  const sat = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); return sat < 0.12 || b > r + 0.02 }
const bad = new Set<string>()
for (const L of looks) for (const k of ['skin', 'hair', 'shirt', 'trouser', 'boot', 'apron', 'hatColor'] as const) { const v = L[k]; if (typeof v === 'string' && grey(v)) bad.add(`${k} ${v}`) }
ok(bad.size === 0, `warm, never grey: ${[...bad].join(', ')}`)
// the renderer: no per-part meshes left, the skinned figure drawn
const src = readFileSync(new URL('./folk-model.tsx', import.meta.url), 'utf8')
ok(!/function Part\(/.test(src) && /folkFigure\(look\)/.test(src) && /jointSkinned\(geo\.ink, folkInk\(\)/.test(src), 'FolkModel draws the skinned figure')
// ── M535 s2: Hollis (option A): a lens in the eye + a casing in both hands, only his look; the work pose bends at the hip, eases up in a talk
{
  const H = folkLook('hollis'), plain = { ...H, lens: undefined, casing: undefined }
  ok(!!H.lens && !!H.casing && looks.every(l => !l.lens && !l.casing) && !folkLook('veyra').casing && !folkLook('gregory').lens, 'lens + casing: Hollis only')
  const hf = figureSkinned(folkFigure(H)), pf = figureSkinned(folkFigure(plain))
  ok(tris(hf.toon) > tris(pf.toon) + 40, `his lens + casing are built (${tris(pf.toon)} -> ${tris(hf.toon)} toon tris)`)
  const c = folkCasingAt(), d = (h: number[]) => Math.hypot(h[0] - c[0], h[1] - c[1], h[2] - c[2])
  const hr = folkHandAt(1, FOLK_WORK.ARM, FOLK_WORK.IN), hl = folkHandAt(-1, FOLK_WORK.ARM, FOLK_WORK.IN)
  ok(d(hr) < 0.11 && d(hl) < 0.11 && Math.abs(hr[0] + hl[0]) < 1e-9, `both mittens on the casing (${d(hr).toFixed(3)} m, ${d(hl).toFixed(3)} m)`)
  const frontZ = 0.2 * FOLK_FRAME.ZS
  // M535 s3 (review: 'a small grey lump'): the drum reads at street distance (s2's was r 0.066), and it rests ON the mittens (its foot at their height)
  ok(FOLK_CASING.R >= 0.09 && FOLK_CASING.H >= 0.16, `the casing is big enough to read (r ${FOLK_CASING.R}, h ${FOLK_CASING.H})`)
  ok(Math.abs(c[1] - FOLK_CASING.H / 2 - hr[1]) < 0.03 && Math.hypot(hr[0] - c[0], hr[2] - c[2]) < FOLK_CASING.R, `its foot sits on the mittens (foot ${(c[1] - FOLK_CASING.H / 2).toFixed(3)}, hands ${hr[1].toFixed(3)})`)
  ok(c[2] > frontZ + 0.06 && c[1] > FOLK_FRAME.HIP + 0.1 && c[1] < FOLK_FRAME.SH, `held in front of the chest, out of the body (z ${c[2].toFixed(2)}, y ${c[1].toFixed(2)})`)
  // the hand math agrees with three's own joint chain (arm rotation XYZ (a,0,s*i) then the inner splay)
  const arm = new THREE.Object3D(), inner = new THREE.Object3D(), tip = new THREE.Object3D()
  arm.position.set(FOLK_FRAME.ARM_X, FOLK_FRAME.SH, 0); arm.rotation.set(FOLK_WORK.ARM, 0, FOLK_WORK.IN); inner.rotation.z = 0.12; tip.position.set(0, -0.575, 0)
  arm.add(inner); inner.add(tip); arm.updateMatrixWorld(true); const w = tip.getWorldPosition(new THREE.Vector3())
  ok(Math.hypot(w.x - hr[0], w.y - hr[1], w.z - hr[2]) < 1e-9, 'folkHandAt = the rig\'s own joint chain')
  const J = () => ({ body: new THREE.Object3D(), head: new THREE.Object3D(), eyes: new THREE.Object3D(), armL: new THREE.Object3D(), armR: new THREE.Object3D(), legL: new THREE.Object3D(), legR: new THREE.Object3D() })
  const j = J(), run = (a: FolkAction, k: number) => { for (let i = 0; i < k; i++) poseFolk(j, a, i / 60, 0.3) }
  const hipW = () => { const leg = new THREE.Object3D(); leg.position.set(0, FOLK_FRAME.HIP, 0); j.body.add(leg); j.body.updateMatrixWorld(true); const v = leg.getWorldPosition(new THREE.Vector3()); j.body.remove(leg); return v }
  run('work', 120)
  ok(Math.abs(j.body.rotation.x - FOLK_WORK.LEAN) < 0.01 && j.head.rotation.x > 0.3, `bent over: torso ${j.body.rotation.x.toFixed(2)} rad, head down ${j.head.rotation.x.toFixed(2)}`)
  ok(Math.abs(j.legL.rotation.x + j.body.rotation.x) < 1e-9 && Math.abs(j.legR.rotation.x + j.body.rotation.x) < 1e-9, 'the legs stay plumb under the bend')
  const hw = hipW(); ok(Math.abs(hw.z) < 1e-9 && Math.abs(hw.y - FOLK_FRAME.HIP) < 0.01, `the bend turns about the hip (hip at ${hw.y.toFixed(3)}, ${hw.z.toFixed(4)})`)
  ok(Math.abs(j.armL.rotation.x - FOLK_WORK.ARM) < 1e-9 && Math.abs(j.armR.rotation.x - FOLK_WORK.ARM) < 0.04, 'both arms forward on the casing')
  run('lookup', 3); ok(j.body.rotation.x > FOLK_WORK.LIFT_LEAN + 0.1, 'the look-up eases (not a cut)')
  run('lookup', 120)
  ok(j.body.rotation.x < 0.08 && j.head.rotation.x < 0 && Math.abs(j.armL.rotation.x - FOLK_WORK.ARM) < 1e-9, `looks up: torso ${j.body.rotation.x.toFixed(2)}, head ${j.head.rotation.x.toFixed(2)}, the casing still in his hands`)
  run('idle', 200); ok(j.body.rotation.x === 0 && j.body.position.z === 0, 'back to idle: no lean left')
  const o = J(); o.body.position.z = 0.7; poseFolk(o, 'idle', 1, 0); poseFolk(o, 'talk', 1, 0)
  ok(o.body.position.z === 0.7 && o.body.rotation.x === 0, 'a rig that never leans: its root untouched')
}
// ── M535 s5: Hollis on his RULED look (CANON/design-briefs/hollis-look.md, Alex + Magii 12-10): read the brief, then the look
{
  let brief = ''; try { brief = readFileSync('/root/athernyx/CANON/design-briefs/hollis-look.md', 'utf8') } catch { /* canon not on this box */ }
  if (brief) ok(/LOCKED 2026-12-10/.test(brief) && /patched work vest/.test(brief) && /Goggles/.test(brief) && /Clean-shaven/.test(brief) && /hangs on a cord/.test(brief) && /never a leather-apron smith/.test(brief), 'the brief this look follows is the locked one')
  const H = folkLook('hollis')
  ok(H.apron === null && !!H.vest && !!H.patch && !!H.pockets, 'a patched work vest with pockets, no apron')
  ok(!H.beard && !!H.messy && !!H.goggles && !!H.cord && !!H.rolled, 'clean-shaven, messy hair, goggles up, the lens on its cord, sleeves rolled')
  ok((H.build?.girth ?? 1) < 0.92 && (H.build?.height ?? 1) >= 1, `thin + wiry (girth ${H.build?.girth}), not short`)
  ok(looks.every(l => !l.goggles && !l.cord && !l.patch && !l.rolled && !l.messy) && !folkLook('gregory').goggles && !folkLook('veyra').goggles, 'his garb is his alone')
  const bare = { ...H, goggles: undefined, cord: undefined, patch: undefined, pockets: undefined, rolled: undefined, messy: undefined }
  const hf = figureSkinned(folkFigure(H)), bf = figureSkinned(folkFigure(bare))
  ok(tris(hf.toon) > tris(bf.toon) + 200, `goggles + vest kit + cord + roll + messy locks are built (${tris(bf.toon)} -> ${tris(hf.toon)} toon tris)`)
  const vt = tris(figureSkinned(folkFigure(folkLook('veyra'))).toon); ok(tris(hf.toon) < vt * 1.15, `within 15% of the most dressed folk, Veyra (${tris(hf.toon)} vs ${vt} toon tris)`)
}
console.log(`${n} asserts${process.exitCode ? ' (FAILED)' : ''}`)
