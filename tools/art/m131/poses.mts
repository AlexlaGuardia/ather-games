// BETA M131 s2: the look sheet's poses. Skins the SHIPPED glb with the game's own rig + poseRoot (rootwalker-model.ts) and writes
// each pose's skinned mesh as JSON for poses_glb.py (-> glb -> render.py game row). npx tsx tools/art/m131/poses.mts <out_dir>
import * as fs from 'fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ROOT_RIG } from '../../../src/app/shimmer/open/ather/rootwalker-rig'
import { makeRootRig, poseRoot, prepareRootGeo, STRIKE_SNAP, type RootPoseIn } from '../../../src/app/shimmer/open/ather/rootwalker-model'
;(globalThis as unknown as { self: unknown }).self = globalThis
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true })
const POSES: [string, RootPoseIn][] = [
  ['rest', { t: 0, speed: 0 }], ['walk-a', { t: 0.35, speed: 0.9 }], ['walk-b', { t: 1.25, speed: 0.9 }],
  ['slam-windup', { t: 0, speed: 0, act: 'slam', windup: 0.9 }], ['slam-strike', { t: 0, speed: 0, act: 'slam', strike: STRIKE_SNAP + 0.2 }],
  ['snatch', { t: 0, speed: 0, act: 'snatch', windup: 1 }], ['settle-half', { t: 0, speed: 0, settle: 0.45 }], ['settle', { t: 0, speed: 0, settle: 1 }],
]
const buf = fs.readFileSync(`public${ROOT_RIG.glb}`)
new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '', gl => {
  const geo = prepareRootGeo(gl.scene), n = geo.getAttribute('position').count, col = geo.getAttribute('color'), v = new THREE.Vector3()
  const rig = makeRootRig(geo, new THREE.MeshBasicMaterial())
  for (const [name, P] of POSES) {
    poseRoot(rig, P); rig.mesh.updateMatrixWorld(true); rig.mesh.skeleton.update()
    const pos: number[] = []; for (let i = 0; i < n; i++) { rig.mesh.getVertexPosition(i, v); pos.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)) }
    const c: number[] = []; for (let i = 0; i < n; i++) c.push(Math.round(col.getX(i) * 255), Math.round(col.getY(i) * 255), Math.round(col.getZ(i) * 255))
    fs.writeFileSync(`${out}/${name}.json`, JSON.stringify({ pos, idx: Array.from(geo.index!.array), col: c }))
    console.log(name)
  }
}, e => { console.log(e); process.exit(1) })
