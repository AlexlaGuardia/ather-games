// npx tsx docs/looks/biped-bear-2026-12-01/tools/three-check.mts (s3 copy of the s2 check, ONE change in check 5: it judges the frames where the
// sole vertex it TRACKS stands at its own rest height (flat on the ground), where s2 took any frame where any of 40 sole vertices touched: at
// toe-off the ball still touches while the tracked heel vertex has lifted, so s2 judged a lifted vertex as planted. Same 3 mm, same >= 8 frames) : the biped bear glbs read by three's own GLTFLoader (what the game uses),
// played under AnimationMixer. Per glb: 1 the five clip names the game plays · 2 tris body + aura <= 19000 (the line's budget, eyes excluded)
// · 3 nothing of her (body / eyes / aura) through the ground in any clip (>= -2 mm) · 4 walk + run: both soles touch the ground (each foot's
// lowest <= 3 mm) and the feet alternate (left / right lead swaps) · 5 the walk's planted sole holds still against the ground it walks on.
// Exits 1 on a failed check.
import fs from 'node:fs'; import * as THREE from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
;(globalThis as any).self = globalThis
const dir = process.env.BIPED_DIR || new URL('../glb/', import.meta.url).pathname, H = 0.70
const load = (p: string) => new Promise<any>((ok, no) => { const b = fs.readFileSync(p); new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '', ok, no) })
let bad = 0; const check = (n: string, ok: boolean, d: string) => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', n, d) }
const v = new THREE.Vector3(), at = (m: THREE.SkinnedMesh, i: number) => { v.fromBufferAttribute(m.geometry.getAttribute('position') as any, i); m.applyBoneTransform(i, v); return v.clone().applyMatrix4(m.matrixWorld) }
const forms = process.argv.slice(2).length ? process.argv.slice(2) : ['tidebrok', 'hibernyx', 'tidebvex']
async function main() {
  for (const f of forms) {
    const G = await load(dir + f + '-biped.glb'); G.scene.updateMatrixWorld(true)
    const names = G.animations.map((a: any) => a.name); check(f + ' clips', ['idle', 'walk', 'run', 'sit', 'lie'].every(c => names.includes(c)), names.join(' '))
    const mesh: Record<string, THREE.SkinnedMesh> = {}; G.scene.traverse((o: any) => { if (o.isSkinnedMesh) mesh[o.name] = o })
    const tri = (n: string) => mesh[n] ? (mesh[n].geometry.index!.count / 3) : 0
    check(f + ' tris', tri('body') + tri('aura') <= 19000, `body ${tri('body')} + aura ${tri('aura')} (eyes ${tri('eyes')})`)
    const body = mesh.body, sk = body.skeleton, pos = body.geometry.getAttribute('position'), J = body.geometry.getAttribute('skinIndex'), W = body.geometry.getAttribute('skinWeight')
    const sole: Record<string, number[]> = { l: [], r: [] }
    for (const s of ['l', 'r']) { const ids = ['leg_' + s + '_mt', 'leg_' + s + '_paw'].map(b => sk.bones.findIndex(x => x.name === 'b_' + b))
      for (let i = 0; i < pos.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (ids.includes(J.getComponent(i, k))) w += W.getComponent(i, k); if (w > .99 && pos.getY(i) < .03) sole[s].push(i) } }
    const mix = new THREE.AnimationMixer(G.scene)
    for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
      const clip = G.animations.find((a: any) => a.name === c); mix.stopAllAction(); mix.clipAction(clip).reset().play()
      let lo = 9; const fl = { l: 9, r: 9 }, lead: number[] = []; const N = 32, track: THREE.Vector3[][] = []
      for (let k = 0; k < N; k++) {
        mix.setTime(clip.duration * k / N); G.scene.updateMatrixWorld(true)
        for (const m of Object.values(mesh)) { const p = m.geometry.getAttribute('position'); for (let i = 0; i < p.count; i += (m.name === 'body' ? 1 : 3)) lo = Math.min(lo, at(m, i).y) }
        const z: Record<string, number> = {}
        for (const s of ['l', 'r'] as const) { let y = 9, zz = 0; for (const i of sole[s]) { const q = at(body, i); y = Math.min(y, q.y); zz += q.z / sole[s].length } fl[s] = Math.min(fl[s], y); z[s] = zz }
        lead.push(z.l - z.r); track.push(sole.l.slice(0, 40).map(i => at(body, i)))
      }
      check(`${f} ${c} ground`, lo * H >= -0.002, `lowest ${(lo * H * 1000).toFixed(1)} mm`)
      if (c === 'walk' || c === 'run') {
        check(`${f} ${c} soles touch`, fl.l * H <= .003 && fl.r * H <= .003, `left sole lowest ${(fl.l * H * 1000).toFixed(1)} mm, right ${(fl.r * H * 1000).toFixed(1)} mm`)
        check(`${f} ${c} feet alternate`, Math.max(...lead) > .03 && Math.min(...lead) < -.03, `left-minus-right lead ${Math.min(...lead).toFixed(3)} .. ${Math.max(...lead).toFixed(3)} glb`)
      }
      if (c === 'walk') {   // ground speed = the clip's planted sole speed: stride (2 x reach) over the stance; the sole on the ground must move back at it steadily
        const y0 = pos.getY(sole.l[0]), ys = track.map(t => t[0].y - y0), st = ys.map((y, k) => [y, k] as const).filter(([y]) => y * H < .002).map(([, k]) => k)
        const dz = st.slice(1).map((k, j) => (track[k][0].z - track[st[j]][0].z) / (k - st[j])), mean = dz.reduce((a, b) => a + b, 0) / Math.max(1, dz.length)
        const dev = Math.max(0, ...dz.map(d => Math.abs(d - mean))) * H * 1000
        check(`${f} walk planted sole steady`, st.length >= 8 && mean < 0 && dev < 3, `${st.length}/${N} frames on the ground, sole moves back ${(mean * H * 1000).toFixed(1)} mm/frame, worst step off it ${dev.toFixed(1)} mm`)
      }
    }
  }
  console.log(bad ? `FAILED ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0)
}
main()
