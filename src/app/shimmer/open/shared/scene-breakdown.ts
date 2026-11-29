// ── BETA M293: WHAT DRAWS — a per-subtree / per-geometry breakdown of the frame's draw calls + triangles ────────────────────
// The M283 gauge says HOW MUCH the GPU is asked to draw (renderer.info); this says WHO asks. It walks the live scene the way
// three's renderer does for the main pass (visible chain, frustum test when frustumCulled, one call per material group,
// InstancedMesh = one call for `count` instances) and groups the result two ways:
//   bySubtree  — per direct child of the scene (and one level down for big groups), labelled by its biggest geometries,
//   byGeometry — per geometry signature (type + vertex count + material), so a repeated mesh (an instancing candidate)
//                shows as many meshes sharing one signature.
// Reached through window.__ather.breakdown() only while the owner's gauge is on (perf-gauge.tsx). Estimates, not a GL
// trace: no shadow pass (the open-world Canvas has none), transparent sorting ignored, Points/Lines count calls, 0 tris.
import * as THREE from 'three'

export type Row = { key: string; meshes: number; calls: number; tris: number; culled: number }
export type Breakdown = { calls: number; tris: number; culledCalls: number; bySubtree: Row[]; byGeometry: Row[] }

type Drawable = THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite

/** Triangles one draw of this object submits (all instances), and its call count. */
export function drawCost(o: THREE.Object3D): { calls: number; tris: number } {
  const d = o as Drawable & { isMesh?: boolean; isInstancedMesh?: boolean; isBatchedMesh?: boolean; count?: number }
  const g = (d as THREE.Mesh).geometry as THREE.BufferGeometry | undefined
  if (!g) return { calls: 0, tris: 0 }
  const mats = Array.isArray((d as THREE.Mesh).material) ? ((d as THREE.Mesh).material as THREE.Material[]) : null
  const groups = mats && g.groups.length ? g.groups.filter(gr => mats[gr.materialIndex ?? 0]?.visible !== false) : null
  const calls = groups ? groups.length : 1
  if (!d.isMesh) return { calls, tris: 0 }
  const n = g.index ? g.index.count : (g.attributes.position?.count ?? 0)
  const drawn = Math.min(n, Number.isFinite(g.drawRange.count) ? g.drawRange.count : n)
  const inst = d.isInstancedMesh ? (d.count ?? 0) : (g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry ? ((g as THREE.InstancedBufferGeometry).instanceCount ?? 1) : 1
  return { calls: inst > 0 ? calls : 0, tris: Math.floor(drawn / 3) * inst }
}

export function geoSig(o: THREE.Object3D): string {
  const m = o as THREE.Mesh
  const g = m.geometry as THREE.BufferGeometry
  const mat = Array.isArray(m.material) ? m.material[0] : m.material
  const v = g?.attributes?.position?.count ?? 0
  const inst = (o as THREE.InstancedMesh).isInstancedMesh ? `inst×${(o as THREE.InstancedMesh).count}` : o.type
  return `${g?.type ?? '?'}/${v}v ${mat?.type ?? '?'}${mat && 'color' in mat ? '#' + (mat as THREE.MeshBasicMaterial).color.getHexString() : ''} ${inst}`
}

const add = (map: Map<string, Row>, key: string, calls: number, tris: number, culled: number) => {
  const r = map.get(key) ?? { key, meshes: 0, calls: 0, tris: 0, culled: 0 }
  r.meshes++; r.calls += calls; r.tris += tris; r.culled += culled; map.set(key, r)
}

/** Walk the scene as the main pass would. `label` names a subtree (default: index + type + name + its top geometry). */
export function sceneBreakdown(scene: THREE.Object3D, camera: THREE.Camera, depth = 2): Breakdown {
  scene.updateMatrixWorld()
  camera.updateMatrixWorld()
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  const bySub = new Map<string, Row>(), byGeo = new Map<string, Row>()
  const subTop = new Map<string, Map<string, number>>()
  let calls = 0, tris = 0, culledCalls = 0
  const visit = (o: THREE.Object3D, path: string, lvl: number) => {
    if (!o.visible) return
    if (o.layers && !o.layers.test(camera.layers)) return
    const d = o as Drawable & { isMesh?: boolean; isPoints?: boolean; isLine?: boolean; isSprite?: boolean }
    if (d.isMesh || d.isPoints || d.isLine || d.isSprite) {
      const c = drawCost(o)
      const inView = !o.frustumCulled || ((d as THREE.Mesh).isMesh || d.isPoints || d.isLine ? frustum.intersectsObject(o) : frustum.intersectsSprite(o as THREE.Sprite))
      const sig = geoSig(o)
      if (inView) { calls += c.calls; tris += c.tris } else culledCalls += c.calls
      add(bySub, path, inView ? c.calls : 0, inView ? c.tris : 0, inView ? 0 : c.calls)
      add(byGeo, sig, inView ? c.calls : 0, inView ? c.tris : 0, inView ? 0 : c.calls)
      if (inView) { const t = subTop.get(path) ?? new Map(); t.set(sig, (t.get(sig) ?? 0) + c.tris + c.calls); subTop.set(path, t) }
    }
    o.children.forEach((ch, i) => visit(ch, lvl < depth && ch.children.length > 0 ? `${path}/${i}${ch.name ? ':' + ch.name : ''}` : path, lvl + 1))
  }
  scene.children.forEach((ch, i) => visit(ch, `${i}:${ch.type}${ch.name ? ':' + ch.name : ''}`, 1))
  const label = (r: Row) => {
    const t = [...(subTop.get(r.key) ?? new Map()).entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0])
    return { ...r, key: `${r.key} [${t.join(' | ')}]` }
  }
  const sort = (m: Map<string, Row>) => [...m.values()].sort((a, b) => b.calls - a.calls || b.tris - a.tris)
  return { calls, tris, culledCalls, bySubtree: sort(bySub).map(label), byGeometry: sort(byGeo) }
}
