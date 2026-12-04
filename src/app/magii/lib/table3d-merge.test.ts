// BETA M413 s2a: the 3D table's keepers are MERGED (keeper-merge.ts) and look the same. run: npx tsx src/app/magii/lib/table3d-merge.test.ts
// For each of the four table looks, built plain vs built + mergeKeeper: the same triangles (count, world-space box, per-colour
// triangle area), the movers poseKeeper moves still there, and the draws fall to a budget (the whole scene <= 80 calls).
import * as THREE from 'three'
import { readFileSync } from 'fs'
import { buildKeeper, poseKeeper } from '../../shimmer/open/shared/keeper-figure'
import { mergeKeeper, meshCount, KEEPER_MOVERS } from '../../shimmer/open/shared/keeper-merge'
import { TABLE_LOOKS, SEATS } from './table3d'

let fail = 0, n = 0
const check = (m: string, c: boolean, d = '') => { n++; if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }

/** world-space triangles of a figure: total count, the box, and triangle area summed per (colour, side) so a moved or recoloured part shows */
function tally(g: THREE.Object3D) {
  g.updateMatrixWorld(true)
  let tris = 0; const box = new THREE.Box3(), area = new Map<string, number>()
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), col = new THREE.Color()
  g.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return
    const mat = m.material as THREE.MeshBasicMaterial, geo = m.geometry, P = geo.attributes.position, C = geo.attributes.color, I = geo.index
    const cnt = I ? I.count : P.count
    for (let i = 0; i < cnt; i += 3) {
      const ix = [0, 1, 2].map(k => I ? I.getX(i + k) : i + k)
      a.fromBufferAttribute(P, ix[0]).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(P, ix[1]).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(P, ix[2]).applyMatrix4(m.matrixWorld)
      box.expandByPoint(a).expandByPoint(b).expandByPoint(c); tris++
      if (C) col.fromBufferAttribute(C, ix[0]).multiply(mat.color); else col.copy(mat.color)
      const k = `${col.getHexString()}|${mat.side}|${mat.type === 'MeshToonMaterial' ? 'toon' : 'basic'}`
      area.set(k, (area.get(k) ?? 0) + b.clone().sub(a).cross(c.clone().sub(a)).length() / 2)
    }
  })
  return { tris, box, area }
}

let draws = 3   // the scene's own: floor, card table, lantern
TABLE_LOOKS.forEach((look, i) => {
  const plain = buildKeeper(look), merged = mergeKeeper(buildKeeper(look))
  const before = meshCount(plain.group), after = meshCount(merged.group)
  draws += after
  check(`look ${i}: the plain figure is the ~70-mesh one (${before})`, before >= 40)
  check(`look ${i}: merged to <= 16 draws (${before} -> ${after})`, after <= 16, `${after}`)
  const A = tally(plain.group), B = tally(merged.group)
  check(`look ${i}: same triangle count`, A.tris === B.tris, `${A.tris} vs ${B.tris}`)
  check(`look ${i}: same world-space box`, A.box.min.distanceTo(B.box.min) < 1e-5 && A.box.max.distanceTo(B.box.max) < 1e-5)
  const keys = new Set([...A.area.keys(), ...B.area.keys()])
  let worst = 0; for (const k of keys) worst = Math.max(worst, Math.abs((A.area.get(k) ?? 0) - (B.area.get(k) ?? 0)) / Math.max(1e-9, A.area.get(k) ?? 0))
  check(`look ${i}: every colour covers the same area (worst rel diff ${worst.toExponential(1)})`, worst < 1e-4)
  for (const nm of KEEPER_MOVERS) check(`look ${i}: mover '${nm}' still there`, !!merged.group.getObjectByName(nm))
  // a posed head still moves the merged head's triangles
  const h0 = tally(merged.group.getObjectByName('head')!).box.max.y; poseKeeper(merged, 1.2, 0); const h1 = tally(merged.group.getObjectByName('head')!).box.max.y
  check(`look ${i}: poseKeeper still bobs the merged head`, Math.abs(h1 - h0) > 1e-4, `${h0} -> ${h1}`)
})
check(`the whole table scene <= 80 draws (${draws})`, draws <= 80, `${draws}`)
check('SEATS is the four looks', SEATS === TABLE_LOOKS.length)
// the view merges every seated keeper (table-3d.tsx is a client file: read it off the source)
const src = readFileSync(new URL('../table-3d.tsx', import.meta.url), 'utf8')
check('table-3d.tsx builds each keeper through mergeKeeper', /mergeKeeper\(buildKeeper\(TABLE_LOOKS\[i\]\)\)/.test(src))
console.log(`table3d-merge: ${n - fail}/${n} pass · scene draws ${draws}`)
if (fail) process.exit(1)
