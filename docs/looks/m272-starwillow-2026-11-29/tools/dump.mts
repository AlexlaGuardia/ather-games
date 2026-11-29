// M272 starwillow look sheet: dump the model (full + pruned) and the FAR version (trunk + open weep cone crown, wilds-scene's far draw)
import { writeFileSync } from 'fs'
import * as THREE from 'three'
import { nodeTreeBuild, NODE_REF, FAR_WIDEN } from '/root/ather-games/src/app/shimmer/open/ather/node-trees.ts'
import { crownOf } from '/root/ather-games/src/app/shimmer/open/ather/forestry.ts'
import { LOOK } from '/root/ather-games/src/app/shimmer/open/ather/wilds-scene.tsx'
const kind = 'starwillow'
const g = nodeTreeBuild(kind)
const P = Array.from(g.getAttribute('position').array), C = Array.from(g.getAttribute('aCut').array), K = Array.from(g.getAttribute('color').array)
const L = LOOK[kind], far = (f: number) => {
  const cr = crownOf({ ...NODE_REF[kind], y: 0, kind }, f), w = L.trunkW
  const t = new THREE.CylinderGeometry(0.24, 0.32, 1, 6).scale(w, cr.trunkH, w).translate(0, cr.trunkH / 2, 0).toNonIndexed()
  const c = new THREE.ConeGeometry(1, 1, 9, 1, true).scale(cr.r * FAR_WIDEN, cr.hh * 2, cr.r * FAR_WIDEN).translate(0, cr.cy, 0).toNonIndexed()
  const tc = new THREE.Color(L.trunk), cc = new THREE.Color(L.crown)
  const pos = [...t.getAttribute('position').array, ...c.getAttribute('position').array]
  const col = [...Array(t.getAttribute('position').count).fill(0).flatMap(() => [tc.r, tc.g, tc.b]), ...Array(c.getAttribute('position').count).fill(0).flatMap(() => [cc.r, cc.g, cc.b])]
  return { P: pos, K: col }
}
writeFileSync(process.argv[2], JSON.stringify({ P, C, K, F: far(1), FC: far(0.55) }))
console.log('model tris', P.length / 9, 'far tris', far(1).P.length / 9)
