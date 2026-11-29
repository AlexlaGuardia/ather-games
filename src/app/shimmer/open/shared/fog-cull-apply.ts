// ── BETA M293 s5: the fog cull applied to one group's direct children (three, no React: fog-cull-apply.test.ts builds it) ─────
import * as THREE from 'three'
import { fogHidden } from './fog-cull'

const box = new THREE.Box3(), sphere = new THREE.Sphere()
/** true when every material under o is fogged (a ShaderMaterial or a fog:false glow is NOT: the fog never paints it out) */
export function fogsAll(o: THREE.Object3D): boolean {
  let all = true
  o.traverse(c => {
    const m = (c as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
    if (!m) return
    for (const x of Array.isArray(m) ? m : [m]) if (!(x as { fog?: boolean }).fog) all = false
  })
  return all
}
/** Judge each direct child of grp on its world bounding sphere: hide it when wholly past `cull` (and every material is fogged),
 *  show it again when it is not, touching `visible` only on children this group hid (`hid`). Returns how many are hidden now. */
export function applyFogCull(grp: THREE.Object3D, eye: THREE.Vector3, cull: number, hid: WeakSet<THREE.Object3D>): number {
  let hidden = 0
  for (const c of grp.children) {
    let hide = false
    if (Number.isFinite(cull)) {
      box.setFromObject(c)
      if (!box.isEmpty()) { box.getBoundingSphere(sphere); hide = fogHidden(sphere.center.distanceTo(eye), sphere.radius, cull) && fogsAll(c) }
    }
    if (hide) { if (c.visible) { c.visible = false; hid.add(c) } }
    else if (hid.has(c)) { c.visible = true; hid.delete(c) }
    if (!c.visible && hid.has(c)) hidden++
  }
  return hidden
}
