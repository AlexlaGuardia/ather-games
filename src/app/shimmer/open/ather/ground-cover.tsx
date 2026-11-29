'use client'
// GROUND COVER (Alex 11-15, after picking tiles + toon: "is there any way you can show me some previews of the ground cover").
// Three densities behind ?cover=: none (what ships) · tufts · meadow · lush.
//
// ★ BETA M284 (Alex yes, serb #19863): THE CREATIVE PROPS, NOT THE VOXEL CARDS. The cover used to be the voxel world's crossed
// alpha cards (voxel3d/tex/flora-tex.ts); it now grows the very pieces Alex places in Creative (scenery-filler.ts grass-tall and
// flowers-white/yellow/violet): one InstancedMesh per kind on the filler's shared vertex-colour material, no textures, no alpha.
// A piece is ~66-75x a card's triangles, so cover-lay.ts lays a smaller ring that fades into the ground, and each frame copies in
// only the pieces inside the camera's frustum (4 draw calls whatever stands).
//
// ★ ONLY ROUND THE KEEPER. Cover is scattered in 3 m cells within COVER_R of the keeper, deterministic per cell (walking back finds
// the same tuft), re-laid when the keeper has moved a few metres. Nothing on a path; nothing too steep to root.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { fillerGeometry, fillerMaterial } from './scenery-filler'
import { COVER_KINDS, MAX_PER_KIND, layCover, type Cover, type Piece } from './cover-lay'

export type { Cover } from './cover-lay'
export { COVER_R } from './cover-lay'
export const COVERS: Cover[] = ['none', 'tufts', 'meadow', 'lush']
/** ★ Alex 11-15, shown the four: "that looks pretty good" (on the meadow recommendation) → meadow ships by default;
 *  ?cover= stays as a dev override (none / tufts / meadow / lush). */
/** ★ BETA M272 s1 (Alex 11-29: clean the gardens so he places decor himself in Creative): the generated tufts and flower heads are
 *  OFF by default; his placed grass and flowers (scenery.ts Plants) are the gardens' cover now. ?cover= still previews the others. */
export const COVER_DEFAULT: Cover = 'none'
export function coverFromUrl(): Cover {
  if (typeof window === 'undefined') return COVER_DEFAULT
  const q = new URLSearchParams(location.search).get('cover') as Cover | null
  return q && COVERS.includes(q) ? q : COVER_DEFAULT
}
const RELAY = 5

export function GroundCover({ cover, ground, skip, focus }: {
  cover: Cover
  ground: (x: number, z: number) => number
  /** true = nothing grows here (a path, the gate's pad...) */
  skip: (x: number, z: number) => boolean
  focus: React.MutableRefObject<{ x: number; z: number }>
}) {
  const geos = useMemo(() => COVER_KINDS.map(k => { const g = fillerGeometry(k); g.computeBoundingSphere(); return g }), [])
  useEffect(() => () => { for (const g of geos) g.dispose() }, [geos])
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const last = useRef({ x: Infinity, z: Infinity, cover: '' as string, skip: null as null | ((x: number, z: number) => boolean) })
  const laid = useRef<Piece[]>([])
  // per kind: every laid piece's matrix (16 floats) + its bounding sphere (centre + radius), for the frustum pick
  const byKind = useRef<{ m: Float32Array; s: Float32Array; n: number }[]>([])
  const cam = useRef({ m: new THREE.Matrix4(), p: new THREE.Matrix4(), dirty: true })
  const drawn = useRef(0)
  // checks' hook (like __folk): READ where the cover stands (M23: nothing under a placed room or piece); M284: how many draw
  useEffect(() => {
    const g = window as unknown as { __cover?: unknown }
    const within = (x0: number, x1: number, z0: number, z1: number) => laid.current.filter(t => t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1)
    g.__cover = {
      inside: (x0: number, x1: number, z0: number, z1: number) => within(x0, x1, z0, z1).length,
      points: (x0: number, x1: number, z0: number, z1: number) => within(x0, x1, z0, z1).map(t => ({ x: t.x, z: t.z })),
      total: () => laid.current.length, drawn: () => drawn.current,
      kinds: () => Object.fromEntries(COVER_KINDS.map(k => [k, laid.current.filter(t => t.kind === k).length])),
    }
    return () => { delete g.__cover }
  }, [])

  const fr = useMemo(() => ({ f: new THREE.Frustum(), pv: new THREE.Matrix4(), sp: new THREE.Sphere() }), [])
  useFrame(({ camera }) => {
    const f = focus.current
    if (refs.current.length < COVER_KINDS.length || refs.current.some(r => !r)) return   // not mounted yet: lay next frame
    // re-lay on a move, a new look, or a new skip (M23: a room or piece placed / lifted hands the page a new skip)
    if (cover !== last.current.cover || skip !== last.current.skip || Math.hypot(f.x - last.current.x, f.z - last.current.z) >= RELAY) {
      last.current = { x: f.x, z: f.z, cover, skip }
      const all = layCover(cover, f.x, f.z, ground, skip)
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
      const kept: Piece[] = []
      byKind.current = COVER_KINDS.map((k, ki) => {
        const L = all.filter(t => t.kind === k).slice(0, MAX_PER_KIND), mat = new Float32Array(L.length * 16), sph = new Float32Array(L.length * 4)
        const bs = geos[ki].boundingSphere!
        L.forEach((t, i) => {
          m.compose(p.set(t.x, t.y - 0.04, t.z), q.setFromAxisAngle(up, t.r), sc.set(t.s, t.s, t.s)).toArray(mat, i * 16)
          const c = bs.center.clone().applyMatrix4(m); sph[i * 4] = c.x; sph[i * 4 + 1] = c.y; sph[i * 4 + 2] = c.z; sph[i * 4 + 3] = bs.radius * t.s
        })
        kept.push(...L)
        return { m: mat, s: sph, n: L.length }
      })
      laid.current = kept
      cam.current.dirty = true
    }
    // the frustum pick: only when the camera moved or turned (or the set changed)
    const c = cam.current
    if (!c.dirty && c.m.equals(camera.matrixWorld) && c.p.equals(camera.projectionMatrix)) return
    c.m.copy(camera.matrixWorld); c.p.copy(camera.projectionMatrix); c.dirty = false
    fr.f.setFromProjectionMatrix(fr.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    let total = 0
    byKind.current.forEach((K, k) => {
      const mesh = refs.current[k]; if (!mesh) return
      const dst = mesh.instanceMatrix.array as Float32Array
      let n = 0
      for (let i = 0; i < K.n; i++) {
        fr.sp.center.set(K.s[i * 4], K.s[i * 4 + 1], K.s[i * 4 + 2]); fr.sp.radius = K.s[i * 4 + 3]
        if (!fr.f.intersectsSphere(fr.sp)) continue
        dst.set(K.m.subarray(i * 16, i * 16 + 16), n * 16); n++
      }
      mesh.count = n; total += n
      mesh.instanceMatrix.needsUpdate = true
    })
    drawn.current = total
  })

  return (
    <>
      {COVER_KINDS.map((k, i) => (
        <instancedMesh key={k} ref={el => { refs.current[i] = el; if (el && !el.userData.m284) { el.count = 0; el.userData.m284 = 1 } }} args={[geos[i], fillerMaterial(), MAX_PER_KIND]} frustumCulled={false} />
      ))}
    </>
  )
}
