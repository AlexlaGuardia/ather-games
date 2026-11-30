// BETA M308: the void haze (void-look.tsx, one mesh per tile) rides the shared fog cull (shared/fog-cull.ts), so a tile's haze wholly
// past the fog stops drawing (Springs view 11-30: ~130k of its 554k tris were haze layers on tiles a kilometre off, fully faded).
//   npx tsx src/app/shimmer/open/ather/m308-haze-cull.test.ts
import * as THREE from 'three'
import { readFileSync } from 'fs'
import { hazeMaterial } from './void-look'
import { applyFogCull, fogsAll } from '../shared/fog-cull-apply'
import { fogCullDistance } from '../shared/fog-cull'
import { DAY } from '../shared/sky-palette'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const mat = hazeMaterial()
// hiding it is invisible only because the haze fades to NOTHING by fogFar: colour and alpha both times the fog fade
ok(mat.fog === true && /fade = 1\.0 - smoothstep\(fogNear, fogFar, vFogDepth\)/.test(mat.fragmentShader) && /vec4\(col \* fade, a \* fade\)/.test(mat.fragmentShader), 'the haze is fogged: colour and alpha fade to 0 by fogFar (so past the fog it draws nothing)')
const plane = (x: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), mat); m.position.set(x, 0, z); return m }
ok(fogsAll(plane(0, 0)), 'fogsAll: the haze counts as fogged (a fog:false ShaderMaterial would never be hidden)')
const cull = fogCullDistance(DAY.fogFar, 55, 16 / 9), eye = new THREE.Vector3(0, 2, 0)
const grp = new THREE.Group(), near = plane(0, 150), far = plane(0, 1000); grp.add(near, far); grp.updateMatrixWorld(true)
const hid = new WeakSet<THREE.Object3D>()
ok(applyFogCull(grp, eye, cull, hid) === 1 && near.visible && !far.visible, `a tile's haze wholly past ${cull.toFixed(0)} m is hidden, the near one stays`)
eye.set(0, 2, 900); applyFogCull(grp, eye, cull, hid)
ok(far.visible, 'walk up to it: the far haze shows again')
const src = readFileSync(new URL('./wilds-scene.tsx', import.meta.url), 'utf8')
ok(/<FogCull><VoidHaze W=\{W\} off=\{off\} \/><\/FogCull>/.test(src), 'wilds-scene: every tile\'s VoidHaze sits inside <FogCull>')
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0)
