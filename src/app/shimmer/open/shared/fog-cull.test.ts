// BETA M293 s5: the shared fog cull. npx tsx src/app/shimmer/open/shared/fog-cull.test.ts
import * as THREE from 'three'
import { FOG_CULL_MARGIN, MOVE_M, CHECK_S, cornerStretch, fogCullDistance, fogHidden, dueCheck } from './fog-cull'
import { applyFogCull, fogsAll } from './fog-cull-apply'
import { DAY, NIGHT } from './sky-palette'
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(c ? '  ok  ' : '  FAIL', m) }

// 1. the threshold is past the fog for EVERY on-screen direction: put a point exactly on the threshold at the frustum corner of
//    a real three camera and read its VIEW DEPTH (what linear fog keys on): it must be >= fogFar.
for (const [w, h] of [[1280, 720], [390, 844], [1920, 1080], [800, 800]]) for (const far of [DAY.fogFar, NIGHT.fogFar]) {
  const cam = new THREE.PerspectiveCamera(75, w / h, 0.05, 900); cam.position.set(10, 50, -20); cam.rotation.set(-0.4, 1.1, 0, 'YXZ'); cam.updateMatrixWorld()
  const d = fogCullDistance(far, cam.fov, cam.aspect, 0)
  let minDepth = Infinity
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 0], [1, 0], [0, 1]]) {
    const dir = new THREE.Vector3(sx, sy, 0.5).unproject(cam).sub(cam.position).normalize()
    const pt = cam.position.clone().addScaledVector(dir, d)
    minDepth = Math.min(minDepth, -pt.applyMatrix4(cam.matrixWorldInverse).z)
  }
  ok(Math.abs(minDepth - far) < 1e-6 * far, `${w}x${h} fog ${far}: the corner point on the threshold sits at depth ${minDepth.toFixed(3)} = fogFar (centre/edges deeper)`)
}
ok(fogCullDistance(200, 75, 1280 / 720) > 371 && fogCullDistance(200, 75, 1280 / 720) < 384, `1280x720 fov 75: cull past ${fogCullDistance(200, 75, 1280 / 720).toFixed(0)} m (not the bare 200)`)
ok(cornerStretch(75, 1) > 1 && cornerStretch(1e-6, 1) - 1 < 1e-9, 'the corner stretch is > 1 and -> 1 for a pin-hole')
ok(fogCullDistance(200, 75, 1) === 200 * cornerStretch(75, 1) + FOG_CULL_MARGIN, 'the default margin is added')
// 2. the decision
const D = 400
ok(!fogHidden(D + 5, 5, D), 'nearest point ON the threshold = drawn')
ok(fogHidden(D + 5.01, 5, D), 'nearest point just past = hidden')
ok(!fogHidden(1000, 700, D), 'a huge sphere reaching back inside = drawn')
ok(!fogHidden(1e6, 1, Infinity) && !fogHidden(NaN, 1, D) && !fogHidden(1000, NaN, D), 'no fog / bad numbers = never hidden')
ok(fogCullDistance(null, 75, 1) === Infinity && fogCullDistance(200, 0, 1) === Infinity && fogCullDistance(200, 75, 0) === Infinity, 'no fog / no camera = Infinity')
// 3. the cadence
ok(!dueCheck(0.1, 1) && dueCheck(CHECK_S, 0) && dueCheck(0, (MOVE_M + 0.1) ** 2), 'checks every CHECK_S, or at once on a long step')
ok(MOVE_M < FOG_CULL_MARGIN, 'a step that does not trigger a re-check stays inside the margin')
// 4. applied to a group's children
const lam = new THREE.MeshLambertMaterial(), sh = new THREE.ShaderMaterial(), box = new THREE.BoxGeometry(2, 2, 2)
const grp = new THREE.Group()
const near = new THREE.Mesh(box, lam); near.position.set(50, 0, 0)
const far = new THREE.Group(); far.position.set(1000, 0, 0); far.add(new THREE.Mesh(box, lam))
const glow = new THREE.Group(); glow.position.set(0, 0, 1000); glow.add(new THREE.Mesh(box, lam), new THREE.Mesh(box, sh))
const own = new THREE.Mesh(box, lam); own.position.set(-1000, 0, 0); own.visible = false   // hidden by its own code, not ours
const empty = new THREE.Group(); empty.position.set(0, 0, -1000)
grp.add(near, far, glow, own, empty); grp.updateMatrixWorld(true)
const hid = new WeakSet<THREE.Object3D>(), eye = new THREE.Vector3(0, 0, 0)
const n1 = applyFogCull(grp, eye, 400, hid)
ok(near.visible && !far.visible && glow.visible && empty.visible, 'near drawn, far hidden, a fog-off material keeps its group drawn, empty untouched')
ok(n1 === 1 && !hid.has(own), 'counts only what it hid')
ok(!fogsAll(glow) && fogsAll(far), 'fogsAll reads every material')
eye.set(900, 0, 0); applyFogCull(grp, eye, 400, hid)
ok(far.visible && !hid.has(far), 'walk up to it: shown again')
ok(!own.visible, 'never shows a child it did not hide')
eye.set(0, 0, 0); applyFogCull(grp, eye, Infinity, hid)
ok(far.visible, 'no fog: everything drawn')
console.log(fails ? `fog-cull: ${fails} FAIL` : 'fog-cull: all pass'); process.exit(fails ? 1 : 0)
