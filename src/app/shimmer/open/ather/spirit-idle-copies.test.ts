// BETA M314 roll-out #3 (the first COPY prop; Alex 11-30 "copies run beside, fade"): Vulnavex's idle_copies (docs/looks/idle-props-2026-11-30,
// tools/build_idle_copies_vulnavex.py). Run: npx tsx src/app/shimmer/open/ather/spirit-idle-copies.test.ts . Drives the REAL body (spirit-rig-body)
// on the shipped glb: the plain idle keeps her two copies away, every 3rd loop plays idle_copies, the copies grow out of her, RUN (legs moving)
// round her clear of her body on the ground, then slide back into her and shrink away; she glances / follows them with her head, her paws
// never move off the idle's, her body = the plain idle outside the pose window, and the swaps do not pop.
// 11-30b (Alex: "her own colours, see-through"): the copies carry HER vertex colours, drawn as a GHOST (ghost glow: her body's emissive,
// see-through, normal blending, not energy). The same run for ARCVEX (#57), VULNORIS (#61) and VULNISK (#65) (Alex 11-30 'one per agent'), built by the same tool.
// 12-12 CROAKAVIS (#93, Alex 11-30 'then Croakavis/Arcet (own rigs)'): ONE copy on her own frog rig (build_idle_copies_croakavis.py), hopping her run
// clip round her; RIGS = what differs per rig (paw bones, copy count, the pose-window sample times; her centre = the build's ellipse zc).
import * as fs from 'fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { makeRigBody, type RigGltf } from './spirit-rig-body'
import { AWAKENED_FORMS } from './spirit-models'
;(globalThis as unknown as { self: unknown }).self = globalThis
let pass = 0; const fails: string[] = []
const ok0 = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const SPIRITS = ['vulnavex', 'arcvex', 'vulnoris', 'vulnisk', 'croakavis'] as const
const FOX = { paws: /^b_(fl|fr|hl|hr)_paw$/, cpaw: 'fl_paw', outside: [0.2, 0.4, 4.45, 4.6], inside: [1.2, 2.0, 2.8], head: [1.0, 1.5, 2.0, 2.5, 3.0] }
const RIGS: Record<(typeof SPIRITS)[number], typeof FOX> = { vulnavex: FOX, arcvex: FOX, vulnoris: FOX, vulnisk: FOX,
  croakavis: { paws: /^b_(paw|foot)_[lr]$/, cpaw: 'paw_l', outside: [0.2, 0.4, 5.6, 5.8], inside: [1.6, 2.6, 3.6], head: [1.4, 2.0, 2.6, 3.2, 3.8] } }
let si = 0
const next = () => si < SPIRITS.length ? run(SPIRITS[si++]) : done()
function run(name: (typeof SPIRITS)[number]) {
const ok = (c: boolean, m: string) => ok0(c, `${name}: ${m}`)
const look = AWAKENED_FORMS[name], buf = fs.readFileSync(`${__dirname}/../../../../../public${look.url}`)
const meta = JSON.parse(fs.readFileSync(`${__dirname}/../../../../../docs/looks/idle-props-2026-11-30/${name}-idle-copies.json`, 'utf8'))
const WIN = meta.pose_window_s as number[], S = meta.size as number, NV = meta.copy_verts as number, NC = meta.copies as number, ZC = meta.ellipse.zc as number, RIG = RIGS[name]
const KS = [...Array(NC).keys()]
new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '', g0 => {
  const g = g0 as unknown as RigGltf, m = new THREE.MeshBasicMaterial()
  const idle = g.animations.find(a => a.name === 'idle')!, vc = g.animations.find(a => a.name === 'idle_copies')
  const G = look.glow
  ok(!!vc && G?.part === 'aura' && !G.energy && G.ghost !== undefined && G.ghost >= 0.3 && G.ghost <= 0.8, `her glb has idle_copies; her aura (the two copies) is a GHOST of her: see-through, not energy (ghost ${G?.ghost}, energy ${G?.energy})`)
  ok(!!G && G.emissive === look.skin.emissive && G.lo >= look.skin.emissiveI && G.lo <= 0.6 && G.hi === G.lo, `the ghost lights in her body's own colour (emissive ${G?.emissive} ${G?.lo}/${G?.hi} vs body ${look.skin.emissive} ${look.skin.emissiveI}), no pulse`)
  if (!vc) return next()
  { // her own colours: every copy vertex colour is one of her body's (the nearest body vertex), and the copy's mean colour = her body's
    const mesh = (n: string) => { let r: THREE.Mesh | null = null; g.scene.traverse(o => { if (o.name === n && (o as THREE.Mesh).isMesh) r = o as THREE.Mesh }); return r as unknown as THREE.Mesh }
    const bc = mesh('body').geometry.getAttribute('color'), ac = mesh('aura').geometry.getAttribute('color')
    const keyOf = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => [a.getX(i), a.getY(i), a.getZ(i)].map(x => Math.round(x * 255)).join()
    const body = new Set<string>(); for (let i = 0; i < bc.count; i++) body.add(keyOf(bc, i))
    let foreign = 0; for (let i = 0; i < ac.count; i++) if (!body.has(keyOf(ac, i))) foreign++
    ok(foreign === 0, `the copies wear HER colours: every copy vertex colour is one of her body's (${foreign} of ${ac.count} not)`)
    const mean = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => [0, 1, 2].map(c => { let t = 0; for (let i = 0; i < a.count; i++) t += a.getComponent(i, c); return t / a.count })
    const mb = mean(bc), ma = mean(ac), d = Math.max(...mb.map((x, i) => Math.abs(x - ma[i])))
    ok(d < 0.06, `the copies' mean colour = her body's (rgb ${ma.map(x => x.toFixed(2))} vs ${mb.map(x => x.toFixed(2))}, max diff ${d.toFixed(3)})`)
  }
  const T = idle.duration
  ok(Math.abs(vc.duration - T) < 1e-3, `idle_copies = one idle loop (${vc.duration.toFixed(3)} s vs idle ${T.toFixed(3)} s)`)
  for (const c of ['walk', 'run', 'idle', 'sit', 'lie']) ok(!g.animations.find(a => a.name === c)!.tracks.some(t => /^b_e\d_/.test(t.name)), `${c}: no copy track (the copies are an idle move only)`)
  const b = makeRigBody(g, look.rig!, { skin: m, glow: m, halo: m, eye: m }, look.glow!.part)
  const roots = KS.map(k => b.bones.find(x => x.name === `b_e${k}_root`)!), cpaw = KS.map(k => b.bones.find(x => x.name === `b_e${k}_${RIG.cpaw}`)!)
  const paws = b.bones.filter(x => RIG.paws.test(x.name)), headB = b.bones.find(x => x.name === 'b_head')!
  ok(roots.every(Boolean) && cpaw.every(Boolean) && paws.length === 4 && NC === (name === 'croakavis' ? 1 : 2) && !b.bones.some(x => x.name === `b_e${NC}_root`), `${NC} copy skeleton(s) (b_e<k>_*) + her four paws (${roots.filter(Boolean).length}, ${paws.length})`)
  const aura = b.meshes[look.glow!.part]!, nA = aura.geometry.getAttribute('position').count, nB = b.meshes.body.geometry.getAttribute('position').count
  ok(nA === NC * NV, `aura = the copies (${nA} verts = ${NC} x ${NV})`)
  const s = new THREE.Vector3(), v = new THREE.Vector3(), inv = new THREE.Matrix4(), dt = 1 / 30, o = { look: 0, sniff: 0, tilt: 0 }
  type Row = { t: number; sc: number[]; idle: string; jump: number; low: number; r: number[]; cp: number[]; paws: THREE.Vector3[]; head: THREE.Quaternion; body: THREE.Vector3[]; near: number }
  const rows: Row[] = [], prev: THREE.Vector3[] = []
  const bodyBox = new THREE.Box3()
  for (let k = 0; k * dt < 5 * T + 0.2; k++) {
    b.step(dt, 'idle', 0, 1, o); b.root.updateMatrixWorld(true); inv.copy(b.root.matrixWorld).invert()
    const sc = roots.map(r => r.getWorldScale(s).x), r = roots.map(x => { x.getWorldPosition(v).applyMatrix4(inv); return Math.hypot(v.x, v.z - ZC) })
    const cp = cpaw.map(x => x.getWorldPosition(v).applyMatrix4(inv).y)
    let low = 9, near = 9; bodyBox.makeEmpty(); const body: THREE.Vector3[] = []; let jump = 0
    for (let i = 0, j = 0; i < nB; i += 97, j++) { b.at('body', i, v).applyMatrix4(inv); body.push(v.clone()); bodyBox.expandByPoint(v); if (prev[j]) jump = Math.max(jump, v.distanceTo(prev[j])); prev[j] = v.clone() }
    for (let c = 0; c < NC; c++) { if (sc[c] < 0.97 * S) continue
      for (let i = c * NV; i < (c + 1) * NV; i++) { b.at('aura', i, v).applyMatrix4(inv); low = Math.min(low, v.y); near = Math.min(near, bodyBox.distanceToPoint(v)) } }
    rows.push({ t: (k + 1) * dt, sc, idle: (b.state() as { idle?: string }).idle ?? '?', jump, low, r, cp, near,
      paws: paws.map(p => p.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv)), head: headB.getWorldQuaternion(new THREE.Quaternion()), body })
  }
  // loops: idle 0..T, idle T..2T, idle_copies 2T..3T, idle 3T..5T
  const inSpan = (a: number, c: number) => rows.filter(r => r.t > a + 0.1 && r.t < c - 0.1)
  const plainA = inSpan(0, 2 * T), vr = inSpan(2 * T, 3 * T), plainB = inSpan(3 * T, 5 * T), mx = (r: Row) => Math.max(...r.sc)
  ok(plainA.every(r => mx(r) < 0.01 && r.idle === 'idle'), `loops 1 + 2: the plain idle, copies away (max scale ${Math.max(...plainA.map(mx)).toFixed(4)})`)
  ok(vr.every(r => r.idle === 'idle_copies'), `loop 3: idle_copies plays its whole loop (${vr.filter(r => r.idle !== 'idle_copies').length} frames not)`)
  const out = vr.filter(r => mx(r) > 0.8 * S).length / vr.length
  ok(out > 0.25 && out < 0.7, `the copies are out for part of it, then gone (${(out * 100).toFixed(0)}% of the loop at full size)`)
  ok(plainB.every(r => mx(r) < 0.01 && r.idle === 'idle'), 'loops 4 + 5: back to the plain idle, copies away')
  const full = vr.filter(r => mx(r) > 0.97 * S)
  for (const c of KS) {
    const f = vr.filter(r => r.sc[c] > 0.97 * S)
    ok(f.length > 20 && Math.min(...f.map(r => r.r[c])) > 0.7, `copy ${c} runs ROUND her, clear of her middle (nearest ${Math.min(...f.map(r => r.r[c])).toFixed(2)} glb from her centre)`)
    const ys = f.map(r => r.cp[c]); ok(Math.max(...ys) - Math.min(...ys) > 0.04, `copy ${c} RUNS: its front paw lifts and lands (${(Math.max(...ys) - Math.min(...ys)).toFixed(3)} glb)`)
    const shown = vr.filter(r => r.sc[c] > 0.01), first = shown[0], last = shown[shown.length - 1]
    ok(!!first && !!last && first.r[c] < 0.5 && last.r[c] < 0.5, `copy ${c} peels out of her and fades back INTO her (from ${first?.r[c].toFixed(2)}, ends ${last?.r[c].toFixed(2)} glb from her centre)`)
  }
  const low = Math.min(...full.map(r => r.low))
  ok(low > -0.0015 && low < 0.04, `the copies run ON the ground, not through it (lowest copy vertex ${(low * 1000).toFixed(1)} mm glb)`)
  ok(Math.min(...full.map(r => r.near)) > 0.02, `the copies never run through her (2 cm clear) (nearest copy vertex to her body box ${Math.min(...full.map(r => r.near)).toFixed(3)} glb)`)
  // her body vs the plain idle at the same phase
  const at = (t: number) => rows.reduce((a, r) => Math.abs(r.t - t) < Math.abs(a.t - t) ? r : a)
  const dev = (vt: number) => { const a = at(2 * T + vt), c = at(T + vt); return Math.max(...a.body.map((p, i) => p.distanceTo(c.body[i]))) }
  const outside = RIG.outside.map(dev), inside = RIG.inside.map(dev)
  ok(Math.max(...outside) < 0.004, `outside the pose window her body = the plain idle (max ${(Math.max(...outside) * 1000).toFixed(2)} mm glb)`)
  ok(Math.min(...inside) > 0.03, `while they run she is POSED (head follows them), not the idle (min body move vs idle ${Math.min(...inside).toFixed(3)} glb)`)
  const hd = RIG.head.map(t => at(2 * T + t).head.angleTo(at(T + t).head)); ok(Math.max(...hd) > 0.3, `her head turns to the copies (max head turn vs idle ${Math.max(...hd).toFixed(2)} rad)`)
  const pd = Math.max(...vr.map(r => { const c = at(r.t - T); return Math.max(...r.paws.map((p, i) => p.distanceTo(c.paws[i]))) }))
  ok(pd < 0.001, `her paws stay planted: every paw = the plain idle's the whole loop (max ${(pd * 1000).toFixed(3)} mm glb)`)
  const med = [...rows.map(r => r.jump)].sort((a, c) => a - c)[rows.length >> 1], seam = rows.filter(r => [2, 3].some(l => Math.abs(r.t - l * T) < 2.5 * dt)).map(r => r.jump)
  ok(Math.max(...seam) < Math.max(4 * med, 0.004), `the swaps at the seams do not pop (max per-frame body move there ${Math.max(...seam).toFixed(4)} glb, median ${med.toFixed(4)})`)
  ok(WIN.length === 2, 'pose window read from the build metrics')
  { // M314 copydip (11-30): the 30 fps rows above sit ON the clip's keys and only count full-size copies; the dense probe found the copies
    // dipping 12-17 mm under the floor BETWEEN keys and while a copy grows. Step on, 240 samples per loop (dt T/240, off the 1/30 grid most of
    // the time), through her next idle_copies loop, and test EVERY copy vertex whatever its size.
    const dd = T / 240; let seen = 0, lo = 9, lt = 0, under = 0
    for (let k = 0; k * dd < 4 * T && !(seen && (b.state() as { idle?: string }).idle !== 'idle_copies'); k++) {
      b.step(dd, 'idle', 0, 1, o); if ((b.state() as { idle?: string }).idle !== 'idle_copies') continue
      seen++; b.root.updateMatrixWorld(true); inv.copy(b.root.matrixWorld).invert(); let fl = 9
      for (let i = 0; i < nA; i++) fl = Math.min(fl, b.at('aura', i, v).applyMatrix4(inv).y)
      if (fl < -0.0015) under++
      if (fl < lo) { lo = fl; lt = seen * dd }
    }
    ok(seen > 200, `dense pass: saw her next idle_copies loop (${seen} samples)`)
    ok(lo >= -0.0015, `between keys and while they grow the copies stay ON the ground (lowest copy vertex ${(lo * 1000).toFixed(2)} mm glb at ${lt.toFixed(2)} s, ${under}/${seen} samples under -1.5 mm)`)
  }
  b.step(dt, 'walk', 0.02, 1, o); b.root.updateMatrixWorld(true); ok(Math.max(...roots.map(r => r.getWorldScale(s).x)) < 0.01, 'walk after a variant: copies away')
  { // hub 11-30: Vulnoris's walk dipped her body 1.66 mm under the floor (878eaa04, m244 bound -1.5 mm): the tool's WALK_LIFT; every one of the four checked, densely (1/8 pace)
    const mv = look.rig!.clipV.walk * dt / 8; let wl = 9
    for (let k = 0; k < 170; k++) { b.step(dt, 'walk', mv, 1, o); if (k < 30) continue; b.root.updateMatrixWorld(true); inv.copy(b.root.matrixWorld).invert(); for (let i = 0; i < nB; i++) wl = Math.min(wl, b.at('body', i, v).applyMatrix4(inv).y) }
    ok(wl >= -0.0015 && wl < 0.01, `her walk keeps her body ON the floor, not through it (lowest body vertex ${(wl * 1000).toFixed(2)} mm glb over 140 frames at 1/8 pace)`)
  }
  b.dispose(); next()
}, e => { console.error(e); process.exit(1) })
}
next()
function done() { console.log(`spirit-idle-copies: ${pass} pass, ${fails.length} fail`); if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) } console.log('ALL PASS') }
