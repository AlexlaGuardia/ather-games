// STATIC PROPS AS DATA, MERGED PER MATERIAL (BETA M293 s3, 2026-11-29). Primitive blockout props (a settlement's knoll + doors +
// lamps + well + signpost, a Burrfolk stall's stumps/plank/bundles/pack, the camp's heap) were one mesh + one draw call per
// primitive: ~24 calls a settlement, ~9 a stall. Same geometry, same place, same colour: every part is baked into the prop's
// frame and the parts that share a material SETUP (lambert / lambert flat / lambert flat double-sided / basic / one emissive)
// are merged into ONE mesh whose colour rides a vertex attribute (material colour white, so diffuse = vertex colour exactly as
// it was material colour; both are linear-space THREE.Color values). One draw per material kind. Pure: no React, so tests build it.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bakeAO, type AOOpts } from './bake-ao'

type V3 = readonly [number, number, number]
/** the material setup a part needs; parts with the same setup share one merged mesh */
export type StaticKind = { basic?: boolean; flat?: boolean; double?: boolean; emissive?: string; ei?: number }
export type StaticPart = {
  g: () => THREE.BufferGeometry
  /** the part's own place in its parent frame (as the old <mesh position rotation scale>) */
  p?: V3; r?: V3; s?: V3
  /** the parent frames, innermost FIRST (as the old nested <group position rotation>s) */
  frames?: readonly { p?: V3; r?: V3 }[]
  c: string
  k?: StaticKind
  /** M293 s4: keep the geometry's OWN colour attribute (a striped tent panel); c is then ignored */
  vc?: boolean
}
export type MergedStatic = { key: string; kind: StaticKind; geo: THREE.BufferGeometry }

export const kindKey = (k: StaticKind = {}) =>
  `${k.basic ? 'basic' : 'lambert'}${k.flat ? ':flat' : ''}${k.double ? ':double' : ''}${k.emissive ? `:e${k.emissive}@${k.ei ?? 1}` : ''}`

const mat4 = (p?: V3, r?: V3, s?: V3) => new THREE.Matrix4().compose(
  new THREE.Vector3(...(p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r ?? [0, 0, 0]))), new THREE.Vector3(...(s ?? [1, 1, 1])))

/** the part's matrix in the prop's frame: outer frames . ... . inner frame . own transform */
export function partMatrix(pt: StaticPart): THREE.Matrix4 {
  const m = mat4(pt.p, pt.r, pt.s)
  for (const f of pt.frames ?? []) m.premultiply(mat4(f.p, f.r))
  return m
}

/** Bake + merge: one geometry (position, normal, uv, color) per material kind, in first-seen order.
 *  M286 s2: `ao` bakes the contact shade into the lit kinds (the prop's frame has the ground at y 0); basic + emissive (lamps, glow) stay. */
export function mergeStatic(parts: readonly StaticPart[], opts: { ao?: AOOpts } = {}): MergedStatic[] {
  const byKind = new Map<string, { kind: StaticKind; gs: THREE.BufferGeometry[] }>()
  for (const pt of parts) {
    const g = pt.g()
    g.applyMatrix4(partMatrix(pt))
    if (!(pt.vc && g.attributes.color)) {
      const col = new THREE.Color(pt.c), n = g.attributes.position.count, a = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    }
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name)
    g.clearGroups()
    const key = kindKey(pt.k)
    const e = byKind.get(key) ?? { kind: pt.k ?? {}, gs: [] }
    e.gs.push(g); byKind.set(key, e)
  }
  const out: MergedStatic[] = []
  for (const [key, e] of byKind) {
    const indexed = e.gs.every(g => g.index), gs = indexed ? e.gs : e.gs.map(g => (g.index ? g.toNonIndexed() : g))
    const geo = mergeGeometries(gs)
    if (!geo) throw new Error(`static-merge: could not merge ${key}`)
    e.gs.forEach(g => g.dispose())
    geo.computeBoundingBox(); geo.computeBoundingSphere()
    if (opts.ao && !e.kind.basic && !e.kind.emissive) bakeAO(geo, opts.ao)
    out.push({ key, kind: e.kind, geo })
  }
  return out
}

const MATS = new Map<string, THREE.Material>()
/** one shared material per kind (vertex colours, colour white): never disposed, a handful for the whole game */
export function staticMaterial(kind: StaticKind): THREE.Material {
  const key = kindKey(kind)
  let m = MATS.get(key)
  if (!m) {
    m = kind.basic
      ? new THREE.MeshBasicMaterial({ vertexColors: true, side: kind.double ? THREE.DoubleSide : THREE.FrontSide })
      : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !!kind.flat, side: kind.double ? THREE.DoubleSide : THREE.FrontSide,
          ...(kind.emissive ? { emissive: new THREE.Color(kind.emissive), emissiveIntensity: kind.ei ?? 1 } : {}) })
    MATS.set(key, m)
  }
  return m
}
