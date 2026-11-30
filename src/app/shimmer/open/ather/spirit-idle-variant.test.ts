// BETA M314 s2: idle variants (`idle_<x>` clips: a stripped prop comes back, then is put away) play every IDLE_EVERY-th idle loop.
// Run: npx tsx src/app/shimmer/open/ather/spirit-idle-variant.test.ts . Drives the REAL body (spirit-rig-body) on the shipped Voltowrak glb.
import * as fs from 'fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { IDLE_EVERY, idleVariant } from './spirit-rig'
import { makeRigBody, type RigGltf } from './spirit-rig-body'
import { VOLTOWL_AWAKENED } from './spirit-models'
;(globalThis as unknown as { self: unknown }).self = globalThis
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
// 1. the schedule, pure
ok(IDLE_EVERY === 3 && [0, 1, 2, 3, 4, 5, 6, 7, 8].map(l => idleVariant(l, 1)).join() === '-1,-1,0,-1,-1,0,-1,-1,0', `one variant: every 3rd loop (${[0, 1, 2, 3, 4, 5].map(l => idleVariant(l, 1))})`)
ok([2, 5, 8, 11].map(l => idleVariant(l, 2)).join() === '0,1,0,1' && idleVariant(4, 2) === -1, 'two variants take turns')
ok([0, 1, 2, 3].every(l => idleVariant(l, 0) === -1), 'no variants: always the plain idle')
// 2. the real body on her shipped glb
const look = VOLTOWL_AWAKENED.voltowrak, buf = fs.readFileSync(`${__dirname}/../../../../../public${look.url}`)
new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '', g0 => {
  const g = g0 as unknown as RigGltf, m = new THREE.MeshBasicMaterial()
  ok(g.animations.some(a => a.name === 'idle_bolts') && look.glow?.part === 'aura' && look.glow.energy === true, 'her glb has idle_bolts, her aura (bolts merged in) glows as energy')
  const b = makeRigBody(g, look.rig!, { skin: m, glow: m, halo: m, eye: m }, look.glow!.part), T = g.animations.find(a => a.name === 'idle')!.duration
  const bolt = b.bones.find(x => x.name === 'b_bolt0')!, s = new THREE.Vector3(), dt = 1 / 30, o = { look: 0, sniff: 0, tilt: 0 }
  const rows: { t: number; sc: number; idle: string; jump: number }[] = [], v = new THREE.Vector3(), prev: THREE.Vector3[] = []
  for (let k = 0; k * dt < 4.2 * T; k++) {
    b.step(dt, 'idle', 0, 1, o); b.root.updateMatrixWorld(true); bolt.getWorldScale(s)
    let jump = 0; for (let i = 0, j = 0; i < b.meshes.body.geometry.getAttribute('position').count; i += 97, j++) { b.at('body', i, v); if (prev[j]) jump = Math.max(jump, v.distanceTo(prev[j])); prev[j] = v.clone() }
    rows.push({ t: (k + 1) * dt, sc: s.y, idle: (b.state() as { idle?: string }).idle ?? '?', jump })
  }
  const loopOf = (t: number) => Math.floor(t / T), inLoop = (l: number) => rows.filter(r => loopOf(r.t) === l && r.t - l * T > 0.1 && (l + 1) * T - r.t > 0.1)
  ok([0, 1].every(l => inLoop(l).every(r => r.sc < 0.01 && r.idle === 'idle')), `loops 1 + 2: the plain idle, bolts away (max ${Math.max(...[0, 1].flatMap(l => inLoop(l).map(r => r.sc))).toFixed(4)})`)
  ok(inLoop(2).every(r => r.idle === 'idle_bolts') && Math.max(...inLoop(2).map(r => r.sc)) > 1.6, `loop 3: idle_bolts at full weight, the bolts strike to the ground (y stretch ~1.8; max bolt y scale ${Math.max(...inLoop(2).map(r => r.sc)).toFixed(2)})`)
  ok(inLoop(3).every(r => r.sc < 0.01 && r.idle === 'idle'), 'loop 4: back to the plain idle, bolts away')
  const med = [...rows.map(r => r.jump)].sort((a, c) => a - c)[rows.length >> 1], seam = rows.filter(r => [1, 2, 3].some(l => Math.abs(r.t - l * T) < 2.5 * dt)).map(r => r.jump)
  ok(Math.max(...seam) < Math.max(4 * med, 0.004), `the swap at a seam does not pop (max per-frame body move there ${Math.max(...seam).toFixed(4)} glb, median ${med.toFixed(4)})`)
  b.step(dt, 'walk', 0.02, 1, o); ok(true, 'walk after a variant')
  b.dispose()
  console.log(`spirit-idle-variant: ${pass} pass, ${fails.length} fail`); if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
}, e => { console.error(e); process.exit(1) })
