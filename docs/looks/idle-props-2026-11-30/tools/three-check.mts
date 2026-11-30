// npx tsx docs/looks/idle-props-2026-11-30/tools/three-check.mts [out.glb] : the idle-prop proof glb read by three's own GLTFLoader (what the
// game uses) and played under AnimationMixer, against the live glb it was built from. 1 every live clip is still there + 'idle_bolts' with
// the idle's length · 2 body / eyes / aura tris and rest positions identical to the live glb (prop = its own small mesh) · 3 in idle_bolts her
// body poses exactly as in idle (the prop is the only change) · 4 nothing (body / eyes / aura / prop) through the ground at any frame (>= -2 mm)
// · 5 the prop is AWAY at the loop seam (each bolt collapsed to its root under her belly) and OUT mid-clip, its tips reaching the ground (<= 6 mm) ·
// 6 the loop is seamless · 7 the plain idle (no bolt tracks) keeps the prop away (bone rest scale) (first frame = last frame for every mesh). Exits 1 on a failed check.
import fs from 'node:fs'; import * as THREE from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
;(globalThis as any).self = globalThis
const here = new URL('..', import.meta.url).pathname, H = 0.49   // glb -> m (her metrics: body top 1.019 glb = 0.50 m)
const OUT = process.argv[2] || here + 'voltowrak-idle-bolts.glb', SRC = here + '../m244-voltowl-2026-11-28/voltowrak-rigged.glb'
const load = (p: string) => new Promise<any>((ok, no) => { const b = fs.readFileSync(p); new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '', ok, no) })
let bad = 0; const check = (n: string, ok: boolean, d: string) => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', n, d) }
const v = new THREE.Vector3(), at = (m: THREE.SkinnedMesh, i: number) => { v.fromBufferAttribute(m.geometry.getAttribute('position') as any, i); m.applyBoneTransform(i, v); return v.clone().applyMatrix4(m.matrixWorld) }
const meshes = (G: any) => { const o: Record<string, THREE.SkinnedMesh> = {}; G.scene.traverse((x: any) => { if (x.isSkinnedMesh) o[x.name] = x }); return o }
const tri = (m?: THREE.SkinnedMesh) => m ? m.geometry.index!.count / 3 : 0
async function main() {
  const G = await load(OUT), L = await load(SRC); G.scene.updateMatrixWorld(true); L.scene.updateMatrixWorld(true)
  const gm = meshes(G), lm = meshes(L), names = G.animations.map((a: any) => a.name), clip = G.animations.find((a: any) => a.name === 'idle_bolts'), idle = G.animations.find((a: any) => a.name === 'idle')
  check('clips', L.animations.every((a: any) => names.includes(a.name)) && !!clip && Math.abs(clip.duration - idle.duration) < 1e-4, `${names.join(' ')} · idle_bolts ${clip?.duration}s vs idle ${idle.duration}s`)
  const same = ['body', 'eyes', 'aura'].every(n => { const a = gm[n].geometry.getAttribute('position').array, b = lm[n].geometry.getAttribute('position').array; return tri(gm[n]) === tri(lm[n]) && a.length === b.length && a.every((x: number, i: number) => x === b[i]) })
  check('her mesh unchanged', same, `body ${tri(gm.body)} (live ${tri(lm.body)}) · eyes ${tri(gm.eyes)} · aura ${tri(gm.aura)} · + prop ${tri(gm.prop)} tris on ${gm.body.skeleton.bones.length} bones (live ${lm.body.skeleton.bones.length})`)
  const mg = new THREE.AnimationMixer(G.scene), ml = new THREE.AnimationMixer(L.scene)
  // LoopOnce + clamp: under the default LoopRepeat setTime(duration) wraps to 0 and the seam check would compare frame 0 with itself
  for (const [m, c] of [[mg, clip], [ml, L.animations.find((a: any) => a.name === 'idle')]] as const) { const a = m.clipAction(c); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play() }
  const N = 75, pv = gm.prop.geometry.getAttribute('position').count
  let lo = 9, poseDiff = 0; const plo: number[] = [], pspan: number[] = [], seam: number[][] = []
  for (let k = 0; k <= N; k++) {
    const tt = clip.duration * k / N; mg.setTime(tt); ml.setTime(tt); G.scene.updateMatrixWorld(true); L.scene.updateMatrixWorld(true)
    for (const m of Object.values(gm)) { const p = m.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++) lo = Math.min(lo, at(m, i).y) }
    for (let i = 0; i < gm.body.geometry.getAttribute('position').count; i += 7) poseDiff = Math.max(poseDiff, at(gm.body, i).distanceTo(at(lm.body, i)))
    const ps = Array.from({ length: pv }, (_, i) => at(gm.prop, i)), si = gm.prop.geometry.getAttribute('skinIndex')
    const bolts = [...new Set(ps.map((_, i) => si.getComponent(i, 0)))].map(j => new THREE.Box3().setFromPoints(ps.filter((_, i) => si.getComponent(i, 0) === j)))
    plo.push(Math.min(...ps.map(q => q.y))); pspan.push(Math.max(...bolts.map(b => b.getSize(new THREE.Vector3()).length())))   // the longest single bolt
    if (k === 0 || k === N) seam.push([...Object.values(gm)].flatMap(m => Array.from({ length: Math.ceil(m.geometry.getAttribute('position').count / 5) }, (_, i) => at(m, i * 5)).flatMap(q => [q.x, q.y, q.z])))
  }
  { mg.stopAllAction(); const a = mg.clipAction(idle); a.play(); let worst = 0
    for (let k = 0; k <= 8; k++) { mg.setTime(idle.duration * k / 9); G.scene.updateMatrixWorld(true); const si = gm.prop.geometry.getAttribute('skinIndex'), ps = Array.from({ length: pv }, (_, i) => at(gm.prop, i))
      for (const j of new Set(ps.map((_, i) => si.getComponent(i, 0)))) worst = Math.max(worst, new THREE.Box3().setFromPoints(ps.filter((_, i) => si.getComponent(i, 0) === j)).getSize(new THREE.Vector3()).length()) }
    check('plain idle keeps the prop away', worst * H < .001, `longest bolt over the live idle ${(worst * H * 1000).toFixed(2)} mm`) }
  check('body pose = idle', poseDiff * H < 1e-4, `max body vertex off the live idle ${(poseDiff * H * 1000).toFixed(3)} mm`)
  check('ground', lo * H >= -0.002, `lowest of body + eyes + aura + prop over ${N + 1} frames ${(lo * H * 1000).toFixed(1)} mm`)
  const out = pspan.map(s => s * H > .05), nOut = out.filter(Boolean).length
  check('prop away at the seam', pspan[0] * H < .001 && pspan[N] * H < .001, `longest bolt at t=0 ${(pspan[0] * H * 1000).toFixed(2)} mm, at t=end ${(pspan[N] * H * 1000).toFixed(2)} mm`)
  check('prop out mid-clip, tips on the ground', nOut >= 10 && nOut < N * .6 && Math.min(...plo.filter((_, k) => out[k])) * H <= .006, `out (longest bolt > 5 cm) ${nOut}/${N + 1} frames, max extent ${(Math.max(...pspan) * H * 100).toFixed(1)} cm, lowest tip ${(Math.min(...plo) * H * 1000).toFixed(1)} mm`)
  const sd = Math.max(...seam[0].map((x, i) => Math.abs(x - seam[1][i])))
  check('seamless loop', sd * H < 5e-4, `first vs last frame max ${(sd * H * 1000).toFixed(3)} mm`)
  console.log(bad ? `FAILED ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0)
}
main()
