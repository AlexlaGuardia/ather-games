// BETA M293: scene-breakdown counts what the main pass draws. npx tsx src/app/shimmer/open/shared/scene-breakdown.test.ts
import * as THREE from 'three'
import { drawCost, sceneBreakdown } from './scene-breakdown'
let fails = 0
const eq = (a: unknown, b: unknown, m: string) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log(ok ? '  ok  ' : '  FAIL', m, ok ? '' : `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
const box = new THREE.BoxGeometry(1, 1, 1)   // 12 tris, indexed
const mat = new THREE.MeshBasicMaterial()
eq(drawCost(new THREE.Mesh(box, mat)), { calls: 1, tris: 12 }, 'a box = 1 call, 12 tris')
const im = new THREE.InstancedMesh(box, mat, 10); im.count = 7
eq(drawCost(im), { calls: 1, tris: 84 }, 'instanced: 1 call, tris x count (7, not the capacity 10)')
im.count = 0; eq(drawCost(im), { calls: 0, tris: 0 }, 'instanced with count 0 draws nothing')
eq(drawCost(new THREE.Mesh(box, [mat, mat, mat, mat, mat, mat])), { calls: 6, tris: 12 }, 'material array: one call per group')
eq(drawCost(new THREE.Points(box, new THREE.PointsMaterial())), { calls: 1, tris: 0 }, 'points: a call, no tris')
const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100); cam.position.set(0, 0, 5); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix()
const scene = new THREE.Scene()
const a = new THREE.Group(); a.add(new THREE.Mesh(box, mat), new THREE.Mesh(box, mat)); scene.add(a)
const behind = new THREE.Mesh(box, mat); behind.position.set(0, 0, 50); scene.add(behind)
const hidden = new THREE.Mesh(box, mat); hidden.visible = false; scene.add(hidden)
const behindNoCull = new THREE.Mesh(box, mat); behindNoCull.position.set(0, 0, 50); behindNoCull.frustumCulled = false; scene.add(behindNoCull)
const b = sceneBreakdown(scene, cam)
eq([b.calls, b.tris, b.culledCalls], [3, 36, 1], 'in view 2 + the uncullable 1; the one behind is culled; the hidden one is skipped')
eq(b.bySubtree[0].calls, 2, 'the group is its own subtree row with its 2 calls')
eq(b.byGeometry[0].meshes, 4, 'one geometry signature shared by the 4 drawable boxes')
console.log(fails ? `scene-breakdown: ${fails} FAIL` : 'scene-breakdown: all pass'); process.exit(fails ? 1 : 0)
