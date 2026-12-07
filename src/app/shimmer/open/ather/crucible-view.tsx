'use client'
// BETA M493 s2: the Crucible's City floor drawn (crucible-map.ts builds it). Like tower-view.tsx: every part is ONE instance of a
// unit cube tinted by its kind, one flat-shaded material, one draw call. Graybox: no art, no text.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { walkGrid, padRoute, type Crucible, type CruciblePartKind } from './crucible-map'

const TINT: Record<CruciblePartKind, string> = {
  floor: '#8d8f94', outer: '#a6a8ad', door: '#6f6a62', wall: '#9a9ca1', ruin: '#7c7f86',
  stair: '#b9b4a6', landing: '#c7b98f', marker: '#d9c37a', core: '#b3a27c',
  pad: '#888',   // per chamber below
}
// the four chambers' pads, told apart (graybox markers, not a team colour scheme)
const PAD = ['#b0675c', '#5c7fb0', '#6fa863', '#b39b55']

export function CrucibleView({ c }: { c: Crucible }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const gl = useThree(t => t.gl)
  const geo = useMemo(() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0.5, 0.5, 0.5); return g }, [])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), col = new THREE.Color()
    c.parts.forEach((p, i) => {
      o.position.set(p.x0, p.y0, p.z0); o.scale.set(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0); o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      col.set(p.kind === 'pad' ? PAD[p.chamber] ?? TINT.pad : TINT[p.kind])
      // a little per-chamber shade on the walls and ruins so the four read apart from above
      if (p.kind === 'ruin' || p.kind === 'wall') col.multiplyScalar(0.9 + (p.chamber % 2) * 0.08)
      m.setColorAt(i, col)
    })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [c])
  // read-only probe (scripts/m493-crucible-check.mts): what was drawn and each pad's way to a stair
  useEffect(() => {
    const w = window as unknown as { __crucible?: unknown }
    let grid: ReturnType<typeof walkGrid> | null = null
    w.__crucible = { seed: c.seed, cx: c.cx, cz: c.cz, y: c.y, half: c.half, parts: c.parts.length, drawn: () => ref.current?.count ?? 0,
      pads: c.pads, stairs: c.stairs, doors: c.doors, centre: c.centre,
      route: (pad: number) => { grid ??= walkGrid(c); const r = padRoute(c, grid, c.pads[pad]); return r },
      at: (x: number, y: number, z: number, r = 0.08) => c.solids(x - r, y - r, z - r, x + r, y + r, z + r).map(p => p.kind),
      // M493 s2b perf A/B (same page, same pose): hide / show the drawn City; the walker's solids stay (it reads crucible-map, not the mesh)
      show: (on: boolean) => { if (ref.current) ref.current.visible = on; return ref.current?.visible ?? null },
      info: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles }) }
    return () => { delete w.__crucible }
  }, [c, gl])
  return <instancedMesh ref={ref} args={[geo, mat, c.parts.length]} castShadow receiveShadow frustumCulled name="m493-crucible" />
}
