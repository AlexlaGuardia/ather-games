// BETA M314 roll-out #2: Luminthar's idle_forks (her stripped lightning forks summoned, crackled, put away; docs/looks/idle-props-2026-11-30,
// tools/build_idle_forks_luminthar.py). Run: npx tsx src/app/shimmer/open/ather/spirit-idle-forks.test.ts . Drives the REAL body (spirit-rig-body)
// on the shipped glb: the plain idle keeps the forks away, every 3rd loop plays idle_forks (two idle loops long), the forks strike onto her floor
// (her hover low) and never through it, her body = the plain idle outside the pose window, posed in it, and the swaps do not pop.
import * as fs from 'fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { makeRigBody, type RigGltf } from './spirit-rig-body'
import { AWAKENED_FORMS } from './spirit-models'
;(globalThis as unknown as { self: unknown }).self = globalThis
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const look = AWAKENED_FORMS.luminthar, buf = fs.readFileSync(`${__dirname}/../../../../../public${look.url}`), LOW = look.rig!.hover!.low
const WIN = [0.88, 4.25]   // the pose window (build_idle_forks_luminthar.py)
new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '', g0 => {
  const g = g0 as unknown as RigGltf, m = new THREE.MeshBasicMaterial()
  const idle = g.animations.find(a => a.name === 'idle')!, vc = g.animations.find(a => a.name === 'idle_forks')
  ok(!!vc && look.glow?.part === 'aura' && look.glow.energy === true, 'her glb has idle_forks; her aura (forks merged in) glows as energy')
  if (!vc) return done()
  const T = idle.duration
  ok(Math.abs(vc.duration - 2 * T) < 1e-3, `idle_forks = two of her idle loops (${vc.duration.toFixed(3)} s vs idle ${T.toFixed(3)} s)`)
  const b = makeRigBody(g, look.rig!, { skin: m, glow: m, halo: m, eye: m }, look.glow!.part)
  const forks = b.bones.filter(x => /^b_fork\d$/.test(x.name)), s = new THREE.Vector3(), v = new THREE.Vector3(), inv = new THREE.Matrix4(), dt = 1 / 30, o = { look: 0, sniff: 0, tilt: 0 }
  ok(forks.length === 7, `seven fork bones (${forks.length})`)
  const aura = b.meshes[look.glow!.part]!, nA = aura.geometry.getAttribute('position').count, nB = b.meshes.body.geometry.getAttribute('position').count
  const rows: { t: number; sc: number; idle: string; jump: number; tip: number; body: THREE.Vector3[] }[] = [], prev: THREE.Vector3[] = []
  for (let k = 0; k * dt < 3 * T + 2 * T + 1.5 * T; k++) {
    b.step(dt, 'idle', 0, 1, o); b.root.updateMatrixWorld(true); inv.copy(b.root.matrixWorld).invert()
    let sc = 0; for (const f of forks) { f.getWorldScale(s); sc = Math.max(sc, s.x) }
    let tip = 9; for (let i = 282; i < nA; i += 3) tip = Math.min(tip, b.at('aura', i, v).applyMatrix4(inv).y)
    let jump = 0; const body: THREE.Vector3[] = []
    for (let i = 0, j = 0; i < nB; i += 97, j++) { b.at('body', i, v).applyMatrix4(inv); body.push(v.clone()); if (prev[j]) jump = Math.max(jump, v.distanceTo(prev[j])); prev[j] = v.clone() }
    rows.push({ t: (k + 1) * dt, sc, idle: (b.state() as { idle?: string }).idle ?? '?', jump, tip, body })
  }
  // loops: idle 0..T, idle T..2T, idle_forks 2T..4T, idle 4T..5T
  const inSpan = (a: number, c: number) => rows.filter(r => r.t > a + 0.1 && r.t < c - 0.1)
  const plainA = inSpan(0, 2 * T), vr = inSpan(2 * T, 4 * T), plainB = inSpan(4 * T, 5 * T)
  ok(plainA.every(r => r.sc < 0.01 && r.idle === 'idle'), `loops 1 + 2: the plain idle, forks away (max scale ${Math.max(...plainA.map(r => r.sc)).toFixed(4)})`)
  ok(vr.every(r => r.idle === 'idle_forks'), `loop 3: idle_forks plays its whole 2-loop length (${vr.filter(r => r.idle !== 'idle_forks').length} frames not)`)
  const out = vr.filter(r => r.sc > 0.9).length / vr.length
  ok(out > 0.25 && out < 0.6, `the forks are out for part of it, then put away (${(out * 100).toFixed(0)}% of the clip at full size)`)
  ok(plainB.every(r => r.sc < 0.01 && r.idle === 'idle'), 'loop 4: back to the plain idle, forks away')
  const tipLow = Math.min(...vr.filter(r => r.sc > 0.9).map(r => r.tip))
  ok(tipLow >= LOW - 0.002 && tipLow < LOW + 0.03, `the strike lands ON her floor (hover low ${LOW}), never through it (lowest fork tip ${tipLow.toFixed(4)} glb)`)
  // her body vs the plain idle at the same phase: identical outside the pose window, posed inside it
  const at = (t: number) => rows.reduce((a, r) => Math.abs(r.t - t) < Math.abs(a.t - t) ? r : a)
  const dev = (vt: number) => { const a = at(2 * T + vt), c = at(vt % T + (vt % T < 0.2 ? T : 0)); return Math.max(...a.body.map((p, i) => p.distanceTo(c.body[i]))) }
  const outside = [0.3, 0.6, 4.4, 4.6].map(dev), inside = [1.4, 1.8, 2.4].map(dev)
  ok(Math.max(...outside) < 0.004, `outside the pose window her body = the plain idle (max ${(Math.max(...outside) * 1000).toFixed(2)} mm glb)`)
  ok(Math.min(...inside) > 0.03, `on the strike she is POSED, not the idle (min body move vs idle ${Math.min(...inside).toFixed(3)} glb)`)
  const med = [...rows.map(r => r.jump)].sort((a, c) => a - c)[rows.length >> 1], seam = rows.filter(r => [2, 4].some(l => Math.abs(r.t - l * T) < 2.5 * dt)).map(r => r.jump)
  ok(Math.max(...seam) < Math.max(4 * med, 0.004), `the swaps at the seams do not pop (max per-frame body move there ${Math.max(...seam).toFixed(4)} glb, median ${med.toFixed(4)})`)
  b.step(dt, 'walk', 0.02, 1, o); ok(true, 'walk after a variant')
  b.dispose(); done()
}, e => { console.error(e); process.exit(1) })
function done() { console.log(`spirit-idle-forks: ${pass} pass, ${fails.length} fail`); if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) } }
