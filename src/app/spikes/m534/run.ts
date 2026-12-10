// ── BETA M534 (b) RENDER SPIKE: can the browser draw a 90-keeper Crucible? THROWAWAY, owner-only, linked from nowhere. ─────────
// Loaded only by /spikes/m534 (page.tsx: owner cookie or 404). Touches no game state, no storage, no network beyond its own chunk.
// The scene: the REAL Crucible City (buildCrucible, the same one instanced box mesh + Lambert the game draws, CRUCIBLE_AIR fog),
// N REAL keepers (buildKeeper + mergeKeeper with the grip dress, a held gun off gunProp riding hand-r, the clip player
// stepPlayer + applyClipPose: the exact path a peer's figure takes) running / turning / stopping to aim, each firing at ~1 shot/s
// (muzzle flash + tracer). The sun shadow as the game sets it (PCF, 1024 = the 'low' tier map).
//   ?n=90            keepers
//   &mode=game       every keeper a full figure, every tracer / flash its own mesh (how the game draws today)
//   &mode=batched    keepers past &far= m (default 40) are drawn as INSTANCES of 4 template figures (rigid-part instancing: the
//                    keeper rig is rigid parts, so per-part instance matrices reproduce the clip pose exactly), no far shadows;
//                    tracers + flashes are 2 InstancedMeshes
//   &mode=lod        (M534 d) = batched + the far instances use a DECIMATED keeper (three SimplifyModifier at load, &ratio= of the
//                    verts kept, default 0.15 = ~2.7 k tris vs ~25 k) + far keepers re-pose at HALF RATE (each far keeper on alternate
//                    frames, its last instance matrices reused in between) + a far keeper's own hidden figure is not posed at all
//   &cam=high        (default since d) camera 27 m up INSIDE the NE chamber (the City is roofed by the Dawn floor at 30 m, and the
//                    24 m chamber walls hide a chamber from the street), looking down its length; keepers spawn in that chamber in view; &cam=street = part (b)'s player-height camera in the centre street
//   &gpu=webgpu      three's WebGPURenderer (three/webgpu) instead of WebGLRenderer; reports which backend it got
//   &secs=60 &warm=5 measure window / warm-up (s)
// Result: window.__m534 = { done, ...numbers } (scripts/m534-render-spike.mts reads it).
import * as THREE from 'three'
import { SimplifyModifier } from 'three/examples/jsm/modifiers/SimplifyModifier.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildCrucible, CRUCIBLE_SEED } from '../../shimmer/open/ather/crucible-map'
import { CRUCIBLE_AIR } from '../../shimmer/open/ather/crucible-zone'
import { buildKeeper, type KeeperBody } from '../../shimmer/open/shared/keeper-figure'
import { mergeKeeper } from '../../shimmer/open/shared/keeper-merge'
import { gunProp } from '../../shimmer/open/shared/held-gun-prop'
import { DEFAULT_LOOK, randomLook } from '../../shimmer/open/shared/keeper-look'
import { proportionsFor } from '../../shimmer/open/shared/keeper-proportions'
import { newPlayer, restPose, stepPlayer, type ClipPlayer, type ClipPose } from '../../shimmer/open/shared/keeper-clips'
import { applyClipPose } from '../../shimmer/open/shared/keeper-figure-view'

type R = { render: (s: THREE.Scene, c: THREE.Camera) => void; setSize: (w: number, h: number) => void; setPixelRatio: (r: number) => void
  shadowMap: { enabled: boolean; type: THREE.ShadowMapType }; info: { render: Record<string, number>; memory: Record<string, number> }; domElement: HTMLCanvasElement }

const TINT: Record<string, string> = { floor: '#8d8f94', outer: '#a6a8ad', door: '#6f6a62', wall: '#9a9ca1', ruin: '#7c7f86', stair: '#b9b4a6',
  landing: '#c7b98f', core: '#b3a27c', deck: '#8d8f94', rail: '#c7b98f', cover: '#7c7f86', pillar: '#a6a8ad', dais: '#b3a27c', throne: '#c9b46a',
  plinth: '#9a9ca1', vaultdoor: '#7a5233', pedestal: '#c9b46a', crate: '#7d705e', lintel: '#8f9196', column: '#9fa1a6', rubble: '#6d6a66',
  vat: '#5e5b57', vatrim: '#9c8a52', stall: '#8a7b63', awning: '#6c645a', pad: '#888' }

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const pct = (a: number[], p: number) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] }
const med = (a: number[]) => pct(a, 0.5)

// the camera stands as a player at the arena's centre street; every keeper runs inside its view wedge (the worst case: all on screen)
const HIGH = new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('cam') !== 'street'
const CAM = HIGH ? new THREE.Vector3(110, 27, -30) : new THREE.Vector3(0, 4, 6), LOOK = HIGH ? new THREE.Vector3(110, 0, -110) : new THREE.Vector3(0, 0.5, -50)
const Z0 = -8, Z1 = -130, HALF_TAN = 0.85 * 1.19
function wedgePoint(r: () => number) {
  if (HIGH) { const z = -48 + (-194 + 48) * Math.sqrt(r()), w = Math.min(84, (CAM.z - z) * 1.0); return new THREE.Vector3(CAM.x + (r() * 2 - 1) * w, 0, z) }   // inside the NE chamber
  const z = Z0 + (Z1 - Z0) * Math.sqrt(r()), w = (CAM.z - z) * HALF_TAN; return new THREE.Vector3((r() * 2 - 1) * w, 0, z) }

interface Keeper { host: THREE.Group; body: KeeperBody; gun: THREE.Group; pl: ClipPlayer; pose: ClipPose; scratch: ClipPose
  pos: THREE.Vector3; yaw: number; target: THREE.Vector3; state: 'run' | 'aim'; left: number; nextShot: number; tpl: number; acc: number; cache: Float32Array | null }

// M534 d: a decimated copy of one keeper mesh (normals dropped so mergeVertices can weld the faceted seams, colours kept, normals rebuilt)
function decimate(src: THREE.BufferGeometry, ratio: number): THREE.BufferGeometry {
  const g = src.clone(); g.deleteAttribute('normal'); if (g.attributes.uv) g.deleteAttribute('uv')
  const m = mergeVertices(g, 1e-4), nv = m.attributes.position.count
  const s = new SimplifyModifier().modify(m, Math.floor(nv * (1 - ratio)))
  s.computeVertexNormals(); return s
}
const triCount = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3

export async function runSpike(root: HTMLElement, status: (s: string) => void) {
  const q = new URLSearchParams(location.search)
  const N = Math.max(1, Math.min(200, Number(q.get('n') ?? 90)))
  const MODE: 'game' | 'batched' | 'lod' = q.get('mode') === 'batched' ? 'batched' : q.get('mode') === 'lod' ? 'lod' : 'game'
  const LOD = MODE === 'lod', RATIO = Number(q.get('ratio') ?? 0.15)
  const GPU = q.get('gpu') === 'webgpu' ? 'webgpu' : 'webgl', SECS = Number(q.get('secs') ?? 60), WARM = Number(q.get('warm') ?? 5), FAR = Number(q.get('far') ?? 40)
  const SHOTS_PER_S = Number(q.get('rate') ?? 1)
  const out: Record<string, unknown> = { done: false, n: N, mode: MODE, gpu: GPU, secs: SECS, far: FAR, rate: SHOTS_PER_S, cam: HIGH ? 'high' : 'street' }
  ;(window as unknown as { __m534: unknown }).__m534 = out
  const W = 1280, H = 800

  // ── renderer ──
  let renderer: R
  if (GPU === 'webgpu') {
    out.navigatorGpu = typeof (navigator as { gpu?: unknown }).gpu !== 'undefined'
    try {
      const ad = await (navigator as unknown as { gpu?: { requestAdapter: () => Promise<{ info?: Record<string, string> } | null> } }).gpu?.requestAdapter()
      out.adapter = ad ? { vendor: ad.info?.vendor, architecture: ad.info?.architecture, device: ad.info?.device, description: ad.info?.description } : null
    } catch (e) { out.adapter = 'error: ' + String(e).slice(0, 120) }
    const { WebGPURenderer } = await import('three/webgpu')
    const r = new WebGPURenderer({ antialias: true, powerPreference: 'high-performance' })
    await r.init()
    const be = (r as unknown as { backend: { isWebGPUBackend?: boolean; isWebGLBackend?: boolean } }).backend
    out.backend = be.isWebGPUBackend ? 'webgpu' : be.isWebGLBackend ? 'webgl2-fallback' : 'unknown'
    renderer = r as unknown as R
  } else {
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    r.debug.checkShaderErrors = false   // as the game ships (M44)
    const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info')
    out.glRenderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    out.backend = 'webgl2'
    renderer = r as unknown as R
  }
  renderer.setPixelRatio(1); renderer.setSize(W, H)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap   // r3f shadows='percentage'
  root.appendChild(renderer.domElement)

  // ── the arena: the game's own Crucible City, one instanced mesh ──
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(CRUCIBLE_AIR.bg); scene.fog = new THREE.Fog(CRUCIBLE_AIR.bg, CRUCIBLE_AIR.fogNear, CRUCIBLE_AIR.fogFar)
  const camera = new THREE.PerspectiveCamera(75, W / H, 0.05, 900); camera.position.copy(CAM); camera.lookAt(LOOK)
  const c = buildCrucible(CRUCIBLE_SEED, { x: 0, z: 0, y: 0 })
  const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0.5, 0.5, 0.5)
  const city = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertMaterial({ flatShading: true }), c.parts.length)
  { const o = new THREE.Object3D(), col = new THREE.Color()
    c.parts.forEach((p, i) => { o.position.set(p.x0, p.y0, p.z0); o.scale.set(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0); o.updateMatrix(); city.setMatrixAt(i, o.matrix); city.setColorAt(i, col.set(TINT[p.kind] ?? '#888')) }) }
  city.castShadow = city.receiveShadow = true; city.computeBoundingSphere(); scene.add(city)
  out.cityParts = c.parts.length
  scene.add(new THREE.HemisphereLight('#e9e4d8', '#3d3b37', 1.1), new THREE.AmbientLight(0xffffff, 0.25))
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.copy(LOOK).add(new THREE.Vector3(60, 120, 40)); sun.target.position.copy(LOOK)
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 }); sun.shadow.camera.updateProjectionMatrix()
  scene.add(sun, sun.target)

  // ── keepers: the game's figure, N of them ──
  status(`building ${N} keepers`)
  const r = rng(534), GUN = 'backbone'
  const looks = Array.from({ length: N }, () => randomLook(DEFAULT_LOOK, r))
  const build = (look: typeof DEFAULT_LOOK) => {
    const body = mergeKeeper(buildKeeper(look, proportionsFor(look), { grip: true }))
    const gun = gunProp(GUN); gun.rotation.y = Math.PI; body.group.add(gun)
    const host = new THREE.Group(); host.add(body.group)
    return { host, body, gun }
  }
  const seatGun = (k: { body: KeeperBody; gun: THREE.Group }) => { const h = k.body.group.getObjectByName('hand-r'); if (h) k.gun.position.set(h.position.x, h.position.y + 0.02, h.position.z + 0.06) }
  const keepers: Keeper[] = looks.map((look, i) => {
    const b = build(look), pos = wedgePoint(r)
    b.host.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true })
    scene.add(b.host)
    return { ...b, pl: newPlayer('run'), pose: restPose(), scratch: restPose(), pos, yaw: r() * Math.PI * 2, target: wedgePoint(r),
      state: 'run', left: 2 + r() * 4, nextShot: r() * 2, tpl: i % 4, acc: 0, cache: null }
  })
  let meshesPerKeeper = 0; keepers[0].host.traverse(o => { if ((o as THREE.Mesh).isMesh) meshesPerKeeper++ })
  out.meshesPerKeeper = meshesPerKeeper

  // ── batched: 4 template figures, every mesh of each an InstancedMesh (N capacity); far keepers write instance matrices ──
  type Tpl = { host: THREE.Group; body: KeeperBody; gun: THREE.Group; meshes: THREE.Mesh[]; inst: THREE.InstancedMesh[]; n: number }
  const tpls: Tpl[] = []
  const tl0 = performance.now(); let fullTris = 0, lodTris = 0
  if (MODE !== 'game') for (let t = 0; t < 4; t++) {
    const b = build(looks[t]); const meshes: THREE.Mesh[] = []
    b.host.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh) })
    const inst = meshes.map(m => { const geo = LOD ? decimate(m.geometry, RATIO) : m.geometry
      if (t === 0) { fullTris += triCount(m.geometry); lodTris += triCount(geo) }
      const im = new THREE.InstancedMesh(geo, m.material, N); im.count = 0; im.frustumCulled = false; im.castShadow = false; scene.add(im); return im })
    tpls.push({ ...b, meshes, inst, n: 0 })
  }
  if (MODE !== 'game') Object.assign(out, { trisPerKeeper: fullTris, farTrisPerKeeper: lodTris, lodBuildMs: Math.round(performance.now() - tl0) })
  let tick = 0

  // ── shots: muzzle flash (60 ms) + tracer (120 m/s, 0.45 s) ──
  const flashGeo = new THREE.OctahedronGeometry(0.18, 0), tracerGeo = new THREE.BoxGeometry(0.04, 0.04, 1.4)
  const flashMat = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  const tracerMat = new THREE.MeshBasicMaterial({ color: '#ffe8a8', fog: false })
  type Shot = { p: THREE.Vector3; d: THREE.Vector3; age: number; flash: boolean }
  const shots: Shot[] = []
  const POOL = Math.ceil(N * SHOTS_PER_S * 0.6) + 16
  let pooled: THREE.Mesh[] = [], pooledF: THREE.Mesh[] = [], tracerIM: THREE.InstancedMesh | null = null, flashIM: THREE.InstancedMesh | null = null
  if (MODE === 'game') {
    pooled = Array.from({ length: POOL }, () => { const m = new THREE.Mesh(tracerGeo, tracerMat); m.visible = false; scene.add(m); return m })
    pooledF = Array.from({ length: POOL }, () => { const m = new THREE.Mesh(flashGeo, flashMat); m.visible = false; scene.add(m); return m })
  } else {
    tracerIM = new THREE.InstancedMesh(tracerGeo, tracerMat, POOL); flashIM = new THREE.InstancedMesh(flashGeo, flashMat, POOL)
    for (const im of [tracerIM, flashIM]) { im.count = 0; im.frustumCulled = false; scene.add(im) }
  }
  let shotsFired = 0
  const tmpQ = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, 1), tmpM = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), tmpV = new THREE.Vector3()

  // ── the frame ──
  function step(dt: number, now: number) {
    for (const t of tpls) t.n = 0
    tick++
    for (let ki = 0; ki < keepers.length; ki++) {
      const k = keepers[ki]
      k.left -= dt
      if (k.state === 'run') {
        const dx = k.target.x - k.pos.x, dz = k.target.z - k.pos.z, d = Math.hypot(dx, dz)
        if (d < 1.5) k.target = wedgePoint(r)
        const want = Math.atan2(dx, dz); let dy = want - k.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy))
        k.yaw += Math.sign(dy) * Math.min(Math.abs(dy), 5 * dt)
        k.pos.x += Math.sin(k.yaw) * 6 * dt; k.pos.z += Math.cos(k.yaw) * 6 * dt
        if (k.left <= 0) { k.state = 'aim'; k.left = 1 + r() * 1.5 }
      } else {
        k.yaw += Math.sin(now * 0.002 + k.tpl) * 1.2 * dt   // turning on the spot while aiming
        if (k.left <= 0) { k.state = 'run'; k.left = 2 + r() * 4 }
      }
      k.host.position.set(k.pos.x, 0, k.pos.z); k.host.rotation.set(0, k.yaw, 0)
      const isFar = MODE !== 'game' && tmpV.set(k.pos.x, 1, k.pos.z).distanceTo(CAM) > FAR
      // lod: a far keeper re-poses on alternate frames (its parity), with the dt it skipped; a near one every frame
      k.acc += dt
      const repose = !LOD || !isFar || !k.cache || (tick + ki) % 2 === 0
      if (repose) { stepPlayer(k.pl, k.state === 'run' ? 'run' : 'aim', 1, k.acc, k.pose, k.scratch); k.acc = 0 }
      if (!LOD || !isFar) { applyClipPose(k.body.group, k.pose); seatGun(k) }   // lod: a hidden far figure is not posed
      // shots (more while aiming): ~SHOTS_PER_S on average
      k.nextShot -= dt
      if (k.nextShot <= 0) {
        k.nextShot = (k.state === 'aim' ? 0.5 : 1.5) / SHOTS_PER_S * (0.5 + r())
        const d = new THREE.Vector3(Math.sin(k.yaw), 0.01, Math.cos(k.yaw)).normalize()
        const p = new THREE.Vector3(k.pos.x, 1.15, k.pos.z).addScaledVector(d, 0.7)
        shots.push({ p, d, age: 0, flash: true }); shotsFired++
      }
      // batched: far = an instance of its template figure, posed by this keeper's clip
      if (MODE !== 'game') {
        const far = isFar
        k.host.visible = !far
        if (!far) k.cache = null
        else {
          const t = tpls[k.tpl]
          if (repose) {
            t.host.position.copy(k.host.position); t.host.rotation.copy(k.host.rotation)
            applyClipPose(t.body.group, k.pose); seatGun(t)
            t.host.updateMatrixWorld(true)
            if (LOD) { if (!k.cache) k.cache = new Float32Array(t.meshes.length * 16); for (let j = 0; j < t.meshes.length; j++) k.cache.set(t.meshes[j].matrixWorld.elements, j * 16) }
            else for (let j = 0; j < t.meshes.length; j++) t.inst[j].setMatrixAt(t.n, t.meshes[j].matrixWorld)
          }
          if (LOD) for (let j = 0; j < t.meshes.length; j++) (t.inst[j].instanceMatrix.array as Float32Array).set(k.cache!.subarray(j * 16, j * 16 + 16), t.n * 16)
          t.n++
        }
      }
    }
    for (const t of tpls) for (const im of t.inst) { im.count = t.n; im.instanceMatrix.needsUpdate = true }
    // advance + draw the shots
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.age += dt; s.p.addScaledVector(s.d, 120 * dt); if (s.age > 0.45) shots.splice(i, 1) }
    let nt = 0, nf = 0
    for (const s of shots) {
      tmpQ.setFromUnitVectors(FWD, s.d)
      if (nt < POOL) {
        if (MODE === 'game') { const m = pooled[nt]; m.visible = true; m.position.copy(s.p); m.quaternion.copy(tmpQ) }
        else tracerIM!.setMatrixAt(nt, tmpM.compose(s.p, tmpQ, ONE))
        nt++
      }
      if (s.age < 0.06 && nf < POOL) {
        if (MODE === 'game') { const m = pooledF[nf]; m.visible = true; m.position.copy(s.p).addScaledVector(s.d, -s.age * 120) }
        else flashIM!.setMatrixAt(nf, tmpM.compose(tmpV.copy(s.p).addScaledVector(s.d, -s.age * 120), tmpQ, ONE))
        nf++
      }
    }
    if (MODE === 'game') { for (let i = nt; i < POOL; i++) pooled[i].visible = false; for (let i = nf; i < POOL; i++) pooledF[i].visible = false }
    else { tracerIM!.count = nt; flashIM!.count = nf; tracerIM!.instanceMatrix.needsUpdate = flashIM!.instanceMatrix.needsUpdate = true }
    return { nt, nf }
  }

  // ── estimated GPU-resident bytes (WebGL exposes no real number): unique vertex/index/instance buffers + shadow map + framebuffers ──
  function gpuBytes() {
    const seen = new Set<unknown>(); let b = 0
    const add = (a: { array?: ArrayLike<number> & { byteLength?: number } } | null | undefined) => { if (a?.array && !seen.has(a)) { seen.add(a); b += a.array.byteLength ?? 0 } }
    scene.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh) return
      const g = m.geometry; if (!seen.has(g)) { seen.add(g); for (const k in g.attributes) add(g.attributes[k] as THREE.BufferAttribute); add(g.index) }
      const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) { add(im.instanceMatrix); add(im.instanceColor) }
    })
    const geo = b, shadow = 1024 * 1024 * 4, fb = W * H * 4 * (4 /* MSAA color */ + 4 /* MSAA depth */ + 1 /* resolve */)
    return { geoMB: +(geo / 2 ** 20).toFixed(1), shadowMB: +(shadow / 2 ** 20).toFixed(1), fbMB: +(fb / 2 ** 20).toFixed(1), totalMB: +((geo + shadow + fb) / 2 ** 20).toFixed(1) }
  }

  // ── run: warm, then measure SECS of frames (rAF intervals), draw calls + triangles from renderer.info each frame ──
  status(`running ${MODE} ${GPU} n=${N}`)
  const iv: number[] = [], cpu: number[] = [], calls: number[] = [], tris: number[] = [], tracersLive: number[] = []
  let last = 0, t0 = 0, shotsAtStart = -1, frameNo = 0, measuring = false, tm0 = 0
  const info = renderer.info.render
  await new Promise<void>(resolve => {
    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60
      const a = performance.now()
      const s = step(dt, now)
      renderer.render(scene, camera)
      const b = performance.now()
      if (!t0) t0 = now
      frameNo++; out.frame = frameNo; out.measuring = measuring
      // the window opens after WARM s AND 30 frames (the first frames compile shaders); the interval INTO the first measured frame is not counted
      if (!measuring && (now - t0) / 1000 > WARM && frameNo > 30) { measuring = true; tm0 = now; shotsAtStart = shotsFired }
      else if (measuring) {
        iv.push(now - last)
        cpu.push(b - a); calls.push(info.drawCalls ?? info.calls ?? 0); tris.push(info.triangles ?? 0); tracersLive.push(s.nt)
      }
      last = now
      if (measuring && (now - tm0) / 1000 > SECS) { resolve(); return }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
  const nearNow = keepers.filter(k => k.host.visible).length
  Object.assign(out, {
    frames: iv.length, fps: +(iv.length / (iv.reduce((x, y) => x + y, 0) / 1000)).toFixed(1),
    p50: +med(iv).toFixed(1), p95: +pct(iv, 0.95).toFixed(1), p99: +pct(iv, 0.99).toFixed(1), cpuP50: +med(cpu).toFixed(2), cpuP95: +pct(cpu, 0.95).toFixed(2),
    calls: med(calls), callsMax: Math.max(...calls), tris: med(tris), trisMax: Math.max(...tris), tracers: med(tracersLive),
    shotsPerS: +((shotsFired - shotsAtStart) / ((last - tm0) / 1000)).toFixed(1), nearAtEnd: MODE !== 'game' ? nearNow : N,
    gpuEst: gpuBytes(), threeMem: { ...renderer.info.memory }, jsHeapMB: mem ? +(mem.usedJSHeapSize / 2 ** 20).toFixed(1) : null,
    done: true,
  })
  status(`done: ${out.fps} fps`)
  // draw a few more frames, then STOP (an uncapped loop left running starves Page.captureScreenshot: the first edesk run hung on it)
  // M534 d: the shot is read off the canvas IN the task that drew it (no preserveDrawingBuffer needed), so the harness never needs
  // Page.captureScreenshot (which hung on the edesk in (b)); out.shot = a jpeg data URL
  let l2 = 0, more = 5
  const idle = (now: number) => { const dt = l2 ? Math.min((now - l2) / 1000, 0.1) : 1 / 60; l2 = now; step(dt, now); renderer.render(scene, camera)
    if (more === 5) { try { out.shot = renderer.domElement.toDataURL('image/jpeg', 0.8) } catch (e) { out.shot = 'error: ' + String(e).slice(0, 80) } }
    if (--more > 0) requestAnimationFrame(idle) }
  requestAnimationFrame(idle)
}
