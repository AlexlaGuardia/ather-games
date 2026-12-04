// M402 gate model: the Rune Hold gate's facing + arch stones. npx tsx src/app/shimmer/open/continent/spine-gate.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import { archStones, gateFace, GATE_FRAME, SPIRAL } from './spine-gate'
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

console.log(`spine-gate: ${n - fails}/${n}`)
if (fails) process.exit(1)
