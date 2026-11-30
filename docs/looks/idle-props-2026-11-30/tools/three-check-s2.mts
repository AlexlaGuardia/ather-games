// npx tsx docs/looks/idle-props-2026-11-30/tools/three-check-s2.mts [glb] : M314 s2, the WIRED voltowrak-rigged.glb (default public/) read by
// three's own GLTFLoader and played under AnimationMixer against the m244 glb it was built from. s1's checks, with two MOVED by the pose:
// 'body pose = idle' is now 'body = idle OUTSIDE the pose window' + 'posed in it' (crouch + wing flare), and the bolts live in her aura mesh
// (after her own aura vertices, which are unchanged). New: 'feet planted' (every vertex on a foot bone stays where the idle puts it).
import fs from 'node:fs'; import * as THREE from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
;(globalThis as any).self = globalThis
const R = new URL('../../../../', import.meta.url).pathname, H = 0.49
const OUT = process.argv[2] || R + 'public/open/spirits/voltowrak-rigged.glb', SRC = R + 'docs/looks/m244-voltowl-2026-11-28/voltowrak-rigged.glb', WIN = [1.85, 5.8]
const load = (p: string) => new Promise<any>((ok, no) => { const b = fs.readFileSync(p); new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '', ok, no) })
let bad = 0; const check = (n: string, ok: boolean, d: string) => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', n, d) }
const v = new THREE.Vector3(), at = (m: THREE.SkinnedMesh, i: number) => { v.fromBufferAttribute(m.geometry.getAttribute('position') as any, i); m.applyBoneTransform(i, v); return v.clone().applyMatrix4(m.matrixWorld) }
const meshes = (G: any) => { const o: Record<string, THREE.SkinnedMesh> = {}; G.scene.traverse((x: any) => { if (x.isSkinnedMesh) o[x.name] = x }); return o }
const tri = (m?: THREE.SkinnedMesh) => m ? m.geometry.index!.count / 3 : 0
async function main() {
  const G = await load(OUT), L = await load(SRC); G.scene.updateMatrixWorld(true); L.scene.updateMatrixWorld(true)
  const gm = meshes(G), lm = meshes(L), names = G.animations.map((a: any) => a.name), clip = G.animations.find((a: any) => a.name === 'idle_bolts'), idle = G.animations.find((a: any) => a.name === 'idle')
  check('clips', L.animations.every((a: any) => names.includes(a.name)) && !!clip && Math.abs(clip.duration - idle.duration) < 1e-4 && !gm.prop, `${names.join(' ')} · idle_bolts ${clip?.duration}s vs idle ${idle.duration}s · meshes ${Object.keys(gm).join(' ')}`)
  const NA = lm.aura.geometry.getAttribute('position').count, gp = gm.aura.geometry.getAttribute('position'), lp = lm.aura.geometry.getAttribute('position')
  const same = ['body', 'eyes'].every(n => { const a = gm[n].geometry.getAttribute('position').array, b = lm[n].geometry.getAttribute('position').array; return tri(gm[n]) === tri(lm[n]) && a.length === b.length && a.every((x: number, i: number) => x === b[i]) })
    && Array.from(lp.array as Float32Array).every((x, i) => x === (gp.array as Float32Array)[i]) && Array.from(lm.aura.geometry.index!.array).every((x, i) => x === gm.aura.geometry.index!.array[i])
  check('her mesh unchanged', same, `body ${tri(gm.body)} · eyes ${tri(gm.eyes)} · aura ${tri(lm.aura)} first, + bolts ${tri(gm.aura) - tri(lm.aura)} tris in it (${gp.count - NA} verts) on ${gm.body.skeleton.bones.length} bones (live ${lm.body.skeleton.bones.length})`)
  const si = gm.aura.geometry.getAttribute('skinIndex'), bv = Array.from({ length: gp.count - NA }, (_, i) => NA + i), bj = [...new Set(bv.map(i => si.getComponent(i, 0)))]
  const longest = () => Math.max(...bj.map(j => new THREE.Box3().setFromPoints(bv.filter(i => si.getComponent(i, 0) === j).map(i => at(gm.aura, i))).getSize(new THREE.Vector3()).length()))
  const bones = gm.body.skeleton.bones, footB = new Set(bones.map((b, i) => /^b_foot_/.test(b.name) ? i : -1).filter(i => i >= 0))
  const bs = gm.body.geometry.getAttribute('skinIndex'), bw = gm.body.geometry.getAttribute('skinWeight'), feet: number[] = []
  for (let i = 0; i < bs.count; i++) for (let k = 0; k < 4; k++) if (footB.has(bs.getComponent(i, k)) && bw.getComponent(i, k) > 0.5 && at(gm.body, i).y * H < .015) feet.push(i)   // her soles: on a foot bone, within 1.5 cm of the ground
  const mg = new THREE.AnimationMixer(G.scene), ml = new THREE.AnimationMixer(L.scene)
  for (const [m, c] of [[mg, clip], [ml, L.animations.find((a: any) => a.name === 'idle')]] as const) { const a = m.clipAction(c); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play() }
  const N = 150; let lo = 9, offOut = 0, offIn = 0, footOff = 0, wingUp = 0; const plo: number[] = [], pspan: number[] = [], seam: number[][] = []
  const wl = G.scene.getObjectByName('b_wing4_l'), wll = L.scene.getObjectByName('b_wing4_l'), w1 = new THREE.Vector3(), w2 = new THREE.Vector3()
  for (let k = 0; k <= N; k++) {
    const tt = clip.duration * k / N; mg.setTime(tt); ml.setTime(tt); G.scene.updateMatrixWorld(true); L.scene.updateMatrixWorld(true)
    for (const m of Object.values(gm)) { const p = m.geometry.getAttribute('position'); for (let i = 0; i < p.count; i += 2) lo = Math.min(lo, at(m, i).y) }
    let d = 0; for (let i = 0; i < gm.body.geometry.getAttribute('position').count; i += 5) d = Math.max(d, at(gm.body, i).distanceTo(at(lm.body, i)))
    if (tt < WIN[0] || tt > WIN[1]) offOut = Math.max(offOut, d); else offIn = Math.max(offIn, d)
    for (const i of feet) footOff = Math.max(footOff, at(gm.body, i).distanceTo(at(lm.body, i)))
    wingUp = Math.max(wingUp, wl!.getWorldPosition(w1).y - wll!.getWorldPosition(w2).y)
    plo.push(Math.min(...bv.map(i => at(gm.aura, i).y))); pspan.push(longest())
    if (k === 0 || k === N) seam.push([...Object.values(gm)].flatMap(m => Array.from({ length: Math.ceil(m.geometry.getAttribute('position').count / 5) }, (_, i) => at(m, i * 5)).flatMap(q => [q.x, q.y, q.z])))
  }
  { mg.stopAllAction(); const a = mg.clipAction(idle); a.play(); let worst = 0
    for (let k = 0; k <= 8; k++) { mg.setTime(idle.duration * k / 9); G.scene.updateMatrixWorld(true); worst = Math.max(worst, longest()) }
    check('plain idle keeps the bolts away', worst * H < .001, `longest bolt over the live idle ${(worst * H * 1000).toFixed(2)} mm`) }
  check('body = idle outside the pose window', offOut * H < 5e-4, `max body vertex off the live idle before ${WIN[0]} s / after ${WIN[1]} s: ${(offOut * H * 1000).toFixed(3)} mm`)
  check('posed on the strike', offIn * H > .03 && wingUp * H > .05, `max body vertex off the idle in the window ${(offIn * H * 100).toFixed(1)} cm, wing tip raised ${(wingUp * H * 100).toFixed(1)} cm`)
  check('feet planted', footOff * H < .003, `${feet.length} foot vertices, max off the idle's ${(footOff * H * 1000).toFixed(2)} mm`)
  check('ground', lo * H >= -0.002, `lowest of every mesh over ${N + 1} frames ${(lo * H * 1000).toFixed(1)} mm`)
  const out = pspan.map(s => s * H > .05), nOut = out.filter(Boolean).length
  check('bolts away at the seam', pspan[0] * H < .001 && pspan[N] * H < .001, `longest bolt at t=0 ${(pspan[0] * H * 1000).toFixed(2)} mm, at t=end ${(pspan[N] * H * 1000).toFixed(2)} mm`)
  check('bolts out mid-clip, tips on the ground', nOut >= 20 && nOut < N * .6 && Math.min(...plo.filter((_, k) => out[k])) * H <= .006, `out ${nOut}/${N + 1} frames, max ${(Math.max(...pspan) * H * 100).toFixed(1)} cm, lowest tip ${(Math.min(...plo) * H * 1000).toFixed(1)} mm`)
  const sd = Math.max(...seam[0].map((x, i) => Math.abs(x - seam[1][i])))
  check('seamless loop', sd * H < 5e-4, `first vs last frame max ${(sd * H * 1000).toFixed(3)} mm`)
  console.log(bad ? `FAILED ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0)
}
main()
