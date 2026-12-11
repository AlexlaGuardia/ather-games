// M402 gate model: the Rune Hold gate's facing + arch stones. npx tsx src/app/shimmer/open/continent/spine-gate.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import * as THREE from 'three'
import { archStones, gateFace, gateInFrame, GATE_FRAME, GATE_IN, GATE_REACH, SPIRAL } from './spine-gate'
let n = 0, fails = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log('✗', m) } }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e

// facing: local +z turns toward the nearest road point (three.js rotation-y maps +z to (sin, cos))
const at = { x: 255, z: 53 }
const f = gateFace(at, [{ pts: [[255, 90], [300, 300]] }, { pts: [[245, 45, 3.5], [200, 0]] }])
ok(near(Math.sin(f), (245 - 255) / Math.hypot(10, 8)) && near(Math.cos(f), (45 - 53) / Math.hypot(10, 8)), `faces the nearest road point (${f})`)
ok(near(gateFace(at, [{ pts: [[255, 53.2]] }, { pts: [[285, 53]] }]), Math.PI / 2), 'a point within 0.5 m of the centre is not a road in')
ok(gateFace(at, [{ pts: [[255 + 81, 53]] }]) === 0, 'no road within 80 m: faces 0')
ok(gateFace(at, []) === 0, 'no roads: faces 0')

// arch: 9 voussoirs over a half circle, the middle one the keystone, the ends sitting on the posts
const px = GATE_FRAME.half + GATE_FRAME.post / 2
const st = archStones(px)
ok(st.length === 9 && st.filter(s => s.key).length === 1 && st[4].key, 'nine stones, one keystone in the middle')
ok(st.every(s => near(Math.hypot(s.x, s.y), px)), 'every stone on the arch radius (inner face meets the posts\' inner faces)')
ok(st.every(s => s.y > 0) && near(st[4].x, 0) && near(st[4].y, px), 'a half circle over the springing line, keystone at the crown')
ok(st.every((s, i) => near(s.x, -st[8 - i].x)), 'symmetric')
ok(near(st[4].rot, 0), 'the keystone sits level')
ok(st[0].w * 9 / 0.94 > Math.PI * px - 1e-6, 'stones cover the arc')
// the spiral fits inside the opening: under the crown's inner face, between the posts
ok(SPIRAL.r < GATE_FRAME.half && GATE_FRAME.plinth + SPIRAL.y + SPIRAL.r < GATE_FRAME.plinth + GATE_FRAME.postH + GATE_FRAME.half, 'the spiral stands inside the frame')
ok(SPIRAL.y - SPIRAL.r > 0.5, 'the spiral clears the plinth (a keeper walks into it)')

// the stand-in ring is gone; the gate draws the model + spiral
const src = readFileSync(join(__dirname, 'spine-gate.tsx'), 'utf8')
ok(!/ringGeometry/.test(src), 'no stand-in ring')
ok(/<GateModel spiral=\{spiral\} \/>/.test(src) && /name="spine-gate-spiral"/.test(src), 'the model + spiral are drawn')
const page = readFileSync(join(__dirname, 'page.tsx'), 'utf8')
ok(/<SpineGate [^>]*face=\{runeGateFace\}/.test(page), 'the page passes the road-facing angle')

// BETA M546 (walk-5 N5): the E prompt shows only with the gate in frame (or the keeper standing in it)
{
  const cam = new THREE.PerspectiveCamera(70, 1280 / 800, 0.1, 2000)
  cam.position.set(0, 1.6, 0); cam.lookAt(0, 1.6, -10); cam.updateMatrixWorld(); cam.updateProjectionMatrix()
  const pr = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).project(cam)
  ok(gateInFrame(pr(0, 2.2, -5)), 'a gate 5 m ahead is in frame')
  ok(!gateInFrame(pr(0, 2.2, 5)), 'a gate 5 m BEHIND is not (projection flips it into view: z rules it out)')
  ok(!gateInFrame(pr(-5, 2.2, 0.5)), 'a gate off to the side (90 deg) is not')
  ok(gateInFrame(pr(-2, 2.2, -5)), 'a gate a little left of centre is')
  ok(GATE_IN < GATE_REACH && GATE_IN >= 2, 'standing in the gate still shows it (the inner zone sits inside the reach)')
}
console.log(`spine-gate: ${n - fails}/${n}`)
if (fails) process.exit(1)
