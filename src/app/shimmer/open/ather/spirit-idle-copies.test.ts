// BETA M314 roll-out #3 (the first COPY prop; Alex 11-30 "copies run beside, fade"): Vulnavex's idle_copies (docs/looks/idle-props-2026-11-30,
// tools/build_idle_copies_vulnavex.py). Run: npx tsx src/app/shimmer/open/ather/spirit-idle-copies.test.ts . Drives the REAL body (spirit-rig-body)
// on the shipped glb: the plain idle keeps her two copies away, every 3rd loop plays idle_copies, the copies grow out of her, RUN (legs moving)
// round her clear of her body on the ground, then slide back into her and shrink away; she glances / follows them with her head, her paws
// never move off the idle's, her body = the plain idle outside the pose window, and the swaps do not pop.
// 11-30b (Alex: "her own colours, see-through"): the copies carry HER vertex colours, drawn as a GHOST (ghost glow: her body's emissive,
// see-through, normal blending, not energy). The same run for ARCVEX (#57), VULNORIS (#61) and VULNISK (#65) (Alex 11-30 'one per agent'), built by the same tool.
// 12-12 CROAKAVIS (#93, Alex 11-30 'then Croakavis/Arcet (own rigs)'): ONE copy on her own frog rig (build_idle_copies_croakavis.py), hopping her run
// clip round her; RIGS = what differs per rig (paw bones, copy count, the pose-window sample times; her centre = the build's ellipse zc).
// 12-12 ARCET (#73, the same call): TWO same-sized copies (canon form.arcet.seen) on her own HOVER rig (build_idle_copies_arcet.py): a copy =
// her body + her eyes mesh (wings, antennae), they FLY her run clip (wings beat) a lap round her at her height, the second a beat behind the
// first on one track; the clip is two of her short idle loops; her aura = the copies first, then her lamp (meta lamp_verts). A hoverer's
// asserts: the copies fly level with her (not on the ground), a copy's wing beats (not a paw lifting), her walk stays in the air.
import * as fs from 'fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { makeRigBody, type RigGltf } from './spirit-rig-body'
import { AWAKENED_FORMS } from './spirit-models'
;(globalThis as unknown as { self: unknown }).self = globalThis
let pass = 0; const fails: string[] = []
const ok0 = (c: boolean, m: string) => { if (process.env.V && m.startsWith(process.env.V)) console.log(c ? "ok  " : "BAD ", m); if (c) pass++; else fails.push(m) }
const SPIRITS = ['vulnavex', 'arcvex', 'vulnoris', 'vulnisk', 'croakavis', 'arcet'] as const
type Rig = { paws: RegExp; cpaw: string; outside: number[]; inside: number[]; head: number[]; nc: number; loops: number; hover?: true; centre?: string; parts?: string[]; trail?: true }
const FOX: Rig = { paws: /^b_(fl|fr|hl|hr)_paw$/, cpaw: 'fl_paw', outside: [0.2, 0.4, 4.45, 4.6], inside: [1.2, 2.0, 2.8], head: [1.0, 1.5, 2.0, 2.5, 3.0], nc: 2, loops: 1 }
const RIGS: Record<(typeof SPIRITS)[number], Rig> = { vulnavex: FOX, arcvex: FOX, vulnoris: FOX, vulnisk: FOX,
  croakavis: { paws: /^b_(paw|foot)_[lr]$/, cpaw: 'paw_l', parts: ['body', 'eyes'] /* 12-12: the copy carries her lure (eyes mesh) */, outside: [0.2, 0.4, 5.6, 5.8], inside: [1.6, 2.6, 3.6], head: [1.4, 2.0, 2.6, 3.2, 3.8], nc: 1, loops: 1 },
  // the hover rig: 'paws' = her four wing roots (they hang off her chest: the idle's); cpaw = a copy's fore wing (it BEATS); centre = a copy's hips (her root is on the ground)
  arcet: { paws: /^b_(fw|hw)_[lr]$/, cpaw: 'fw_l', outside: [0.1, 0.25, 4.65, 4.7], inside: [1.5, 2.5, 3.5], head: [1.2, 1.8, 2.4, 3.0, 3.6], nc: 2, loops: 2, hover: true, centre: 'hips', parts: ['body', 'eyes'], trail: true } }   // M314 s3: an afterimage TRAIL behind her, not a lap round her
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
  const NCV = NC * NV   // the copies' vertices (first in her aura; Arcet's lamp after them)
  { // her own colours: every copy vertex colour is one of her body's (the nearest body vertex), and the copy's mean colour = her body's
    const mesh = (n: string) => { let r: THREE.Mesh | null = null; g.scene.traverse(o => { if (o.name === n && (o as THREE.Mesh).isMesh) r = o as THREE.Mesh }); return r as unknown as THREE.Mesh }
    const srcs = (RIG.parts ?? ['body']).map(n => mesh(n).geometry.getAttribute('color')), ac = mesh('aura').geometry.getAttribute('color')
    const keyOf = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => [a.getX(i), a.getY(i), a.getZ(i)].map(x => Math.round(x * 255)).join()
    const body = new Set<string>(); for (const bc of srcs) for (let i = 0; i < bc.count; i++) body.add(keyOf(bc, i))
    let foreign = 0; for (let i = 0; i < NCV; i++) if (!body.has(keyOf(ac, i))) foreign++
    ok(NCV <= ac.count && foreign === 0, `the copies wear HER colours: every copy vertex colour is one of her ${(RIG.parts ?? ['body']).join(' / ')}'s (${foreign} of ${NCV} not)`)
    const mean = (as: (THREE.BufferAttribute | THREE.InterleavedBufferAttribute)[], n?: number) => [0, 1, 2].map(c => { let t = 0, k = 0; for (const a of as) for (let i = 0; i < (n ?? a.count); i++, k++) t += a.getComponent(i, c); return t / k })
    const mb = mean(srcs), ma = mean([ac], NCV), d = Math.max(...mb.map((x, i) => Math.abs(x - ma[i])))
    ok(d < 0.06, `the copies' mean colour = her body's (rgb ${ma.map(x => x.toFixed(2))} vs ${mb.map(x => x.toFixed(2))}, max diff ${d.toFixed(3)})`)
  }
  const T = idle.duration, L = RIG.loops
  ok(Math.abs(vc.duration - L * T) < 1e-3, `idle_copies = ${L} idle loop(s) (${vc.duration.toFixed(3)} s vs idle ${T.toFixed(3)} s)`)
  for (const c of ['walk', 'run', 'idle', 'sit', 'lie']) ok(!g.animations.find(a => a.name === c)!.tracks.some(t => /^b_e\d_/.test(t.name)), `${c}: no copy track (the copies are an idle move only)`)
  const lampM = new THREE.MeshBasicMaterial(), depthM = new THREE.MeshBasicMaterial({ colorWrite: false }), b = makeRigBody(g, look.rig!, { skin: m, glow: m, halo: m, eye: m, lamp: G?.lamp ? lampM : null, ghostDepth: G?.front ? depthM : null, glowHalo: G?.ghost !== undefined ? null : undefined }   /* as spirit-model: a ghost has no outline */, look.glow!.part)
  if (name === 'arcet') { // M314 s2 (12-12): her LAMP shares the aura after the copies; it is drawn as its own SOLID mesh, only the copies are the ghost
    const src = (() => { let r: THREE.Mesh | null = null; g.scene.traverse(o => { if (o.name === 'aura' && (o as THREE.Mesh).isMesh) r = o as THREE.Mesh }); return r as unknown as THREE.Mesh })()
    const gi = src.geometry.userData.ghostIndices as number, all = src.geometry.getIndex()!.count, lm = b.meshes.lamp, am = b.meshes.aura
    ok(gi === meta.ghost_indices && gi === NC * meta.copy_tris * 3 && gi < all, `her glb marks where her lamp starts in the aura (ghostIndices ${gi} = ${NC} copies x ${meta.copy_tris} tris x 3, of ${all})`)
    const li = lm ? Array.from(lm.geometry.getIndex()!.array) : [], ai = Array.from(am.geometry.getIndex()!.array)
    ok(!!lm && lm.material === lampM && li.length === all - gi && Math.min(...li) >= NC * NV, `her lamp is its own mesh in its own (solid) material: ${li.length / 3} tris, every vertex after the copies (lowest ${Math.min(...li)} >= ${NC * NV})`)
    ok(ai.length === gi && Math.max(...ai) < NC * NV && am.material === m, `the ghost aura draws only the copies (${ai.length / 3} tris, highest vertex ${Math.max(...ai)} < ${NC * NV})`)
    ok(!!b.meshes.lampHull && !b.meshes.auraHull, 'her lamp keeps its outline; the ghost copies have none')
    ok(!!G?.lamp && G.lamp.emissive === '#dcf2ff' && G.lamp.lo === 0.35 && G.lamp.hi === 0.7 && G.lamp.hz === 0.35, `her lamp's glow = the one she had before the copies (${JSON.stringify(G?.lamp)})`)
    { // M314 s3: 'fading copies': each copy fainter than the one before (vertex alpha x the ghost opacity), her own lamp + body solid
      const ac = src.geometry.getAttribute('color'), al = KS.map(k => { let t = 0; for (let i = k * NV; i < (k + 1) * NV; i++) t += ac.getW(i); return t / NV })
      ok(al.every((a, k) => k === 0 ? a > 0.95 : a < al[k - 1] - 0.2) && al[NC - 1] > 0.3, `each copy fainter than the one before: vertex alpha ${al.map(a => a.toFixed(2))} x ghost ${G?.ghost} (her body 1)`)
    }
    ok(meta.copy_tris >= 7000, `copies rebuilt at a budget that does not shard from behind (${meta.copy_tris} tris per copy, s1 had 3999)`)
  }
  { // M314 12-12 (Alex: 'the front pass on ALL ghosts'): every ghost copy (fox line, Croakavis, Arcet) draws only its FRONT surface
    const am = b.meshes.aura, dm = b.meshes.auraDepth
    ok(!!G?.front && !!dm && dm.material === depthM && dm.renderOrder === 1 && dm.geometry === am.geometry, `a copy draws only its FRONT surface: a depth-only pass of the copies after her body (renderOrder ${dm?.renderOrder}), not the shards behind it`)
  }
  if (name === 'croakavis') { // M314 12-12 (Alex: 'the copy carries her LURE too'): her lure is in her EYES mesh (all b_lure* weight); the copy holds every lure triangle
    const mesh = (n: string) => { let r: THREE.Mesh | null = null; g.scene.traverse(o => { if (o.name === n && (o as THREE.Mesh).isMesh) r = o as THREE.Mesh }); return r as unknown as THREE.Mesh }
    const sk = mesh('aura') as unknown as THREE.SkinnedMesh, names = sk.skeleton.bones.map(x => x.name)
    const lureW = (geo: THREE.BufferGeometry, i: number, pre: string) => { const sj = geo.getAttribute('skinIndex'), sw = geo.getAttribute('skinWeight'); let w = 0
      for (let c = 0; c < 4; c++) if (new RegExp(`^${pre}lure\\d?$`).test(names[sj.getComponent(i, c)] ?? '')) w += sw.getComponent(i, c); return w }
    const lureTris = (geo: THREE.BufferGeometry, pre: string) => { const ix = geo.getIndex()!, P = geo.getAttribute('position'), out: string[] = []
      for (let t = 0; t < ix.count; t += 3) { const vs = [0, 1, 2].map(k => ix.getX(t + k)); if (vs.every(i => lureW(geo, i, pre) > 0.5)) out.push(vs.map(i => [P.getX(i), P.getY(i), P.getZ(i)].map(x => x.toFixed(4)).join()).sort().join('|')) }
      return out }
    const eyeL = lureTris(mesh('eyes').geometry, 'b_'), copyL = new Set(lureTris(mesh('aura').geometry, 'b_e0_'))
    const missing = eyeL.filter(k => !copyL.has(k)).length
    ok(eyeL.length > 500 && missing === 0 && copyL.size === eyeL.length && meta.lure_tris === eyeL.length, `her copy carries her LURE: all ${eyeL.length} lure triangles of her eyes mesh are in the copy, on the copy's own lure bones (${missing} missing, copy has ${copyL.size}; build ${meta.lure_tris})`)
  }
  const roots = KS.map(k => b.bones.find(x => x.name === `b_e${k}_root`)!), cen = KS.map(k => b.bones.find(x => x.name === `b_e${k}_${RIG.centre ?? 'root'}`)!), cpaw = KS.map(k => b.bones.find(x => x.name === `b_e${k}_${RIG.cpaw}`)!)
  const paws = b.bones.filter(x => RIG.paws.test(x.name)), headB = b.bones.find(x => x.name === 'b_head')!
  ok(roots.every(Boolean) && cpaw.every(Boolean) && paws.length === 4 && NC === RIG.nc && !b.bones.some(x => x.name === `b_e${NC}_root`), `${NC} copy skeleton(s) (b_e<k>_*) + her four paws (${roots.filter(Boolean).length}, ${paws.length})`)
  const aura = b.meshes[look.glow!.part]!, nA = aura.geometry.getAttribute('position').count, nB = b.meshes.body.geometry.getAttribute('position').count
  const NL = (meta.lamp_verts ?? 0) as number
  ok(nA === NC * NV + NL, `aura = the copies${NL ? ' + her lamp' : ''} (${nA} verts = ${NC} x ${NV}${NL ? ` + ${NL}` : ''})`)
  const s = new THREE.Vector3(), v = new THREE.Vector3(), inv = new THREE.Matrix4(), dt = 1 / 30, o = { look: 0, sniff: 0, tilt: 0 }
  type Row = { dz: number[]; dx: number[]; scr: number[]; pq: number; hz: number; blow: number; t: number; sc: number[]; idle: string; jump: number; low: number; r: number[]; cp: number[]; cq: THREE.Quaternion[]; paws: THREE.Vector3[]; head: THREE.Quaternion; body: THREE.Vector3[]; near: number }
  const rows: Row[] = [], prev: THREE.Vector3[] = []
  const bodyBox = new THREE.Box3()
  for (let k = 0; k * dt < (4 + L) * T + 0.2; k++) {
    b.step(dt, 'idle', 0, 1, o); b.root.updateMatrixWorld(true); inv.copy(b.root.matrixWorld).invert()
    const sc = roots.map(r => r.getWorldScale(s).x), r = cen.map(x => { x.getWorldPosition(v).applyMatrix4(inv); return Math.hypot(v.x, v.z - ZC) })
    const cp = cpaw.map(x => x.getWorldPosition(v).applyMatrix4(inv).y), cq = cpaw.map(x => x.quaternion.clone())
    // M314 s3 (Arcet's trail): each copy's centre vs HER centre along her heading (her root +z), its scale vs hers, its pose vs hers (local bone turns)
    const herC = b.bones.find(x => x.name === `b_${RIG.centre ?? 'root'}`)!.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv), hrs = b.root.getWorldScale(new THREE.Vector3()).x
    const cc0 = cen.map(x => x.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv)), dz = cc0.map(q => q.z - herC.z), dx = cc0.map(q => q.x - herC.x)
    const scr = roots.map(r => r.getWorldScale(new THREE.Vector3()).x / hrs)
    let pq = 0; for (const x of b.bones) { const mm = /^b_e\d_(.+)$/.exec(x.name); if (!mm || mm[1] === 'root') continue; const h = b.bones.find(y => y.name === `b_${mm[1]}`); if (h) pq = Math.max(pq, x.quaternion.angleTo(h.quaternion)) }
    for (const r of roots) pq = Math.max(pq, r.quaternion.angleTo(new THREE.Quaternion()))
    let low = 9, near = 9; bodyBox.makeEmpty(); const body: THREE.Vector3[] = []; let jump = 0
    for (let i = 0, j = 0; i < nB; i += 97, j++) { b.at('body', i, v).applyMatrix4(inv); body.push(v.clone()); bodyBox.expandByPoint(v); if (prev[j]) jump = Math.max(jump, v.distanceTo(prev[j])); prev[j] = v.clone() }
    for (let c = 0; c < NC; c++) { if (sc[c] < 0.97 * S) continue
      for (let i = c * NV; i < (c + 1) * NV; i++) { b.at('aura', i, v).applyMatrix4(inv); low = Math.min(low, v.y); near = Math.min(near, bodyBox.distanceToPoint(v)) } }
    rows.push({ dz, dx, scr, pq, hz: herC.z, t: (k + 1) * dt, sc, idle: (b.state() as { idle?: string }).idle ?? '?', jump, low, r, cp, cq, near, blow: bodyBox.min.y,
      paws: paws.map(p => p.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv)), head: headB.getWorldQuaternion(new THREE.Quaternion()), body })
  }
  // loops: idle 0..T, idle T..2T, idle_copies 2T..(2+L)T, idle (2+L)T..(4+L)T
  const inSpan = (a: number, c: number) => rows.filter(r => r.t > a + 0.1 && r.t < c - 0.1)
  const plainA = inSpan(0, 2 * T), vr = inSpan(2 * T, (2 + L) * T), plainB = inSpan((2 + L) * T, (4 + L) * T), mx = (r: Row) => Math.max(...r.sc)
  ok(plainA.every(r => mx(r) < 0.01 && r.idle === 'idle'), `loops 1 + 2: the plain idle, copies away (max scale ${Math.max(...plainA.map(mx)).toFixed(4)})`)
  ok(vr.every(r => r.idle === 'idle_copies'), `loop 3: idle_copies plays its whole loop (${vr.filter(r => r.idle !== 'idle_copies').length} frames not)`)
  const out = vr.filter(r => mx(r) > 0.8 * S).length / vr.length
  ok(out > 0.25 && out < 0.7, `the copies are out for part of it, then gone (${(out * 100).toFixed(0)}% of the loop at full size)`)
  ok(plainB.every(r => mx(r) < 0.01 && r.idle === 'idle'), 'loops 4 + 5: back to the plain idle, copies away')
  const full = vr.filter(r => mx(r) > 0.97 * S)
  for (const c of KS) {
    const f = vr.filter(r => r.sc[c] > 0.97 * S)
    if (RIG.trail) { // M314 s3 (review FAIL s2: the lap round her read as extra creatures): canon 'two same-sized fading copies strung out BEHIND it'
      const mz = Math.max(...f.map(r => r.dz[c])), mx0 = Math.max(...f.map(r => Math.abs(r.dx[c]))), pk = Math.min(...f.map(r => r.dz[c]))
      ok(f.length > 20 && mz < -0.3 && mx0 < 0.05, `copy ${c} sits BEHIND her along her heading whenever it is out: centre ${mz.toFixed(2)} .. ${pk.toFixed(2)} glb along her forward axis (negative), ${mx0.toFixed(3)} glb off her line`)
      ok(Math.abs(pk + (c + 1) * meta.trail.spacing) < 0.08, `copy ${c} strung out to ${pk.toFixed(2)} glb behind her at the trail's peak (${c + 1} x spacing ${meta.trail.spacing})`)
      const sd = Math.max(...f.map(r => Math.abs(r.scr[c] - 1))); ok(sd < 0.05, `copy ${c} is HER size whenever it is out: scale vs hers within ${(sd * 100).toFixed(2)}% (< 5%)`)
      const pq = Math.max(...f.map(r => r.pq)); ok(pq < 0.02, `copy ${c} is in HER pose (her own bone turns; only her hips' bob + dart ${(c + 1) * meta.trail.lag_s} s late): max bone turn vs hers ${pq.toFixed(3)} rad`)
      if (c > 0) { const lag = f.every(r => r.dz[c] < r.dz[c - 1] - 0.3); ok(lag, `copy ${c} hangs further back than copy ${c - 1} every frame (strung out, in order)`) }
    } else ok(f.length > 20 && Math.min(...f.map(r => r.r[c])) > 0.7, `copy ${c} runs ROUND her, clear of her middle (nearest ${Math.min(...f.map(r => r.r[c])).toFixed(2)} glb from her centre)`)
    if (RIG.hover && !RIG.trail) { const qs = f.map(r => r.cq[c]), sw = Math.max(...qs.map(q => Math.max(...qs.map(p => q.angleTo(p))))); ok(sw > 0.5, `copy ${c} FLIES: its fore wing beats (${sw.toFixed(2)} rad swing)`) }
    else { const ys = f.map(r => r.cp[c]); ok(Math.max(...ys) - Math.min(...ys) > 0.04, `copy ${c} RUNS: its front paw lifts and lands (${(Math.max(...ys) - Math.min(...ys)).toFixed(3)} glb)`) }
    const shown = vr.filter(r => r.sc[c] > 0.01), first = shown[0], last = shown[shown.length - 1]
    ok(!!first && !!last && first.r[c] < 0.5 && last.r[c] < 0.5, `copy ${c} peels out of her and fades back INTO her (from ${first?.r[c].toFixed(2)}, ends ${last?.r[c].toFixed(2)} glb from her centre)`)
  }
  const low = Math.min(...full.map(r => r.low)), herLow = Math.min(...plainA.map(r => r.blow))
  if (RIG.hover) ok(low > herLow - 0.2 && low < herLow + 0.3, `the copies FLY level with her (lowest copy vertex ${low.toFixed(3)} glb vs her body's ${herLow.toFixed(3)})`)
  else ok(low > -0.0015 && low < 0.04, `the copies run ON the ground, not through it (lowest copy vertex ${(low * 1000).toFixed(1)} mm glb)`)
  if (!RIG.trail) ok(Math.min(...full.map(r => r.near)) > 0.02, `the copies never run through her (2 cm clear) (nearest copy vertex to her body box ${Math.min(...full.map(r => r.near)).toFixed(3)} glb)`)
  // her body vs the plain idle at the same phase
  const at = (t: number) => rows.reduce((a, r) => Math.abs(r.t - t) < Math.abs(a.t - t) ? r : a)
  // vs the plain idle's 2nd loop at her phase (the 1st loop fades in from rest)
  const dev = (vt: number) => { const a = at(2 * T + vt), c = at(T + vt % T); return Math.max(...a.body.map((p, i) => p.distanceTo(c.body[i]))) }
  const outside = RIG.outside.map(dev), inside = RIG.inside.map(dev)
  ok(Math.max(...outside) < 0.004, `outside the pose window her body = the plain idle (max ${(Math.max(...outside) * 1000).toFixed(2)} mm glb; at ${RIG.outside} s: ${outside.map(x => (x * 1000).toFixed(1))})`)
  ok(Math.min(...inside) > 0.03, `while they run she is POSED (head follows them), not the idle (min body move vs idle ${Math.min(...inside).toFixed(3)} glb)`)
  if (RIG.trail) { // M314 s3: she DARTS forward (her centre along +z), and her wings ride her body (the idle's pose, carried by the dart only)
    const dz = Math.max(...vr.map(r => r.hz - at(r.t - L * T).hz)); ok(dz > 0.15 && dz < meta.trail.dart + 0.01, `she darts forward along her heading (${dz.toFixed(3)} glb; build dart ${meta.trail.dart})`)
    const wd = Math.max(...vr.map(r => { const c = at(r.t - L * T), d = r.hz - c.hz; return Math.max(...r.paws.map((p, i) => Math.hypot(p.x - c.paws[i].x, p.y - c.paws[i].y, p.z - c.paws[i].z - d))) }))
    ok(wd < 0.001, `her wings keep the idle's pose, carried by the dart (max ${(wd * 1000).toFixed(3)} mm glb off it)`)
  } else {
  const hd = RIG.head.map(t => at(2 * T + t).head.angleTo(at(T + t % T).head)); ok(Math.max(...hd) > 0.3, `her head turns to the copies (max head turn vs idle ${Math.max(...hd).toFixed(2)} rad)`)
  }
  const pd = RIG.trail ? 0 : Math.max(...vr.map(r => { const c = at(r.t - L * T); return Math.max(...r.paws.map((p, i) => p.distanceTo(c.paws[i]))) }))
  if (!RIG.trail) ok(pd < 0.001, `her paws stay planted: every paw = the plain idle's the whole loop (max ${(pd * 1000).toFixed(3)} mm glb)`)
  const med = [...rows.map(r => r.jump)].sort((a, c) => a - c)[rows.length >> 1], seam = rows.filter(r => [2, 2 + L].some(l => Math.abs(r.t - l * T) < 2.5 * dt)).map(r => r.jump)
  ok(Math.max(...seam) < Math.max(4 * med, 0.004), `the swaps at the seams do not pop (max per-frame body move there ${Math.max(...seam).toFixed(4)} glb, median ${med.toFixed(4)})`)
  ok(WIN.length === 2, 'pose window read from the build metrics')
  { // M314 copydip (11-30): the 30 fps rows above sit ON the clip's keys and only count full-size copies; the dense probe found the copies
    // dipping 12-17 mm under the floor BETWEEN keys and while a copy grows. Step on, 240 samples per loop (dt T/240, off the 1/30 grid most of
    // the time), through her next idle_copies loop, and test EVERY copy vertex whatever its size.
    const dd = T / 240; let seen = 0, lo = 9, lt = 0, under = 0, far = 0
    const C = look.rig!.cull, reach = new THREE.Box3(), cc = new THREE.Vector3(...(C?.c ?? [0, 0, 0]))
    for (let k = 0; k * dd < (3 + L) * T && !(seen && (b.state() as { idle?: string }).idle !== 'idle_copies'); k++) {
      b.step(dd, 'idle', 0, 1, o); if ((b.state() as { idle?: string }).idle !== 'idle_copies') continue
      seen++; b.root.updateMatrixWorld(true); inv.copy(b.root.matrixWorld).invert(); let fl = 9
      for (let i = 0; i < NCV; i++) { b.at('aura', i, v).applyMatrix4(inv); fl = Math.min(fl, v.y); reach.expandByPoint(v); far = Math.max(far, v.distanceTo(cc)) }
      if (fl < -0.0015) under++
      if (fl < lo) { lo = fl; lt = seen * dd }
    }
    ok(seen > 200 * L, `dense pass: saw her next idle_copies loop (${seen} samples)`)
    if (C && name === 'arcet') { // M314 s2 (12-12): her culling box + ball hold the copies wherever they fly (s1: they flew out of it and popped at a screen edge),
      // and are no looser than the copies need: each face within 0.1 glb of the copies' reach (or of her own pre-copy box, whichever is further)
      const OWN = { min: [-0.79, 1.68, -0.8], max: [0.79, 3.59, 0.72], r: 1.37 }   // her own culling before the copies (echo-strip 11-29 metrics: her body over every clip)
      const mn = [reach.min.x, reach.min.y, reach.min.z], mx2 = [reach.max.x, reach.max.y, reach.max.z]
      const needMin = mn.map((x, k) => Math.min(x, OWN.min[k])), needMax = mx2.map((x, k) => Math.max(x, OWN.max[k]))
      const holds = [0, 1, 2].every(k => C.min[k] <= mn[k] && C.max[k] >= mx2[k]), tight = [0, 1, 2].every(k => C.min[k] >= needMin[k] - 0.1 && C.max[k] <= needMax[k] + 0.1)
      ok(holds, `her culling box holds every copy vertex (box ${JSON.stringify(C.min)}..${JSON.stringify(C.max)}; copies reach ${mn.map(x => x.toFixed(2))}..${mx2.map(x => x.toFixed(2))})`)
      ok(tight, `her culling box is no looser than the copies need (+0.1 glb a face; need ${needMin.map(x => x.toFixed(2))}..${needMax.map(x => x.toFixed(2))})`)
      ok(C.r >= far && C.r <= Math.max(far, OWN.r) + 0.1, `her culling ball holds every copy vertex and is not loose (r ${C.r} vs copies' farthest ${far.toFixed(3)} glb from ${C.c})`)
    }
    if (RIG.hover) ok(lo > herLow - 0.2, `between keys and while they grow the copies stay up level with her (lowest copy vertex ${lo.toFixed(3)} glb at ${lt.toFixed(2)} s, her body ${herLow.toFixed(3)})`)
    else ok(lo >= -0.0015, `between keys and while they grow the copies stay ON the ground (lowest copy vertex ${(lo * 1000).toFixed(2)} mm glb at ${lt.toFixed(2)} s, ${under}/${seen} samples under -1.5 mm)`)
  }
  b.step(dt, 'walk', 0.02, 1, o); b.root.updateMatrixWorld(true); ok(Math.max(...roots.map(r => r.getWorldScale(s).x)) < 0.01, 'walk after a variant: copies away')
  { // hub 11-30: Vulnoris's walk dipped her body 1.66 mm under the floor (878eaa04, m244 bound -1.5 mm): the tool's WALK_LIFT; every one of the four checked, densely (1/8 pace)
    const mv = look.rig!.clipV.walk * dt / 8; let wl = 9
    for (let k = 0; k < 170; k++) { b.step(dt, 'walk', mv, 1, o); if (k < 30) continue; b.root.updateMatrixWorld(true); inv.copy(b.root.matrixWorld).invert(); for (let i = 0; i < nB; i++) wl = Math.min(wl, b.at('body', i, v).applyMatrix4(inv).y) }
    if (RIG.hover) ok(wl > 1.0, `her walk keeps her in the air (lowest body vertex ${wl.toFixed(3)} glb)`)
    else ok(wl >= -0.0015 && wl < 0.01, `her walk keeps her body ON the floor, not through it (lowest body vertex ${(wl * 1000).toFixed(2)} mm glb over 140 frames at 1/8 pace)`)
  }
  b.dispose(); next()
}, e => { console.error(e); process.exit(1) })
}
next()
function done() { console.log(`spirit-idle-copies: ${pass} pass, ${fails.length} fail`); if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) } console.log('ALL PASS') }
