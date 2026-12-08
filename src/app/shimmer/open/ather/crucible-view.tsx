'use client'
// BETA M493 s2: the Crucible's City floor drawn (crucible-map.ts builds it). Like tower-view.tsx: every part is ONE instance of a
// unit cube tinted by its kind, one flat-shaded material, one draw call. Graybox: no art, no text.
// s3: the whole climb (Dawn, Throne, Vault) is in the same mesh: still ONE draw call.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { walkGrid, padRoute, climbRoute, type Crucible, type CruciblePartKind, type WalkGrid } from './crucible-map'

const TINT: Record<CruciblePartKind, string> = {
  floor: '#8d8f94', outer: '#a6a8ad', door: '#6f6a62', wall: '#9a9ca1', ruin: '#7c7f86',
  stair: '#b9b4a6', landing: '#c7b98f', core: '#b3a27c',
  // s3 (graybox tints, not art): the upper floors a shade warmer per storey is done below; wood reads as wood, the dais as gold-ish
  deck: '#8d8f94', rail: '#c7b98f', cover: '#7c7f86', pillar: '#a6a8ad', dais: '#b3a27c', throne: '#c9b46a', plinth: '#9a9ca1',
  vaultdoor: '#7a5233', pedestal: '#c9b46a',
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
      // s3: each storey up a touch lighter, so the floors read apart from outside
      if (p.kind === 'deck' || p.kind === 'outer') col.offsetHSL(0, 0, p.level * 0.035)
      m.setColorAt(i, col)
    })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [c])
  // read-only probe (scripts/m493-crucible-check.mts): what was drawn and each pad's way to a stair
  useEffect(() => {
    const w = window as unknown as { __crucible?: unknown }
    let grid: ReturnType<typeof walkGrid> | null = null, grids: WalkGrid[] | null = null
    w.__crucible = { seed: c.seed, cx: c.cx, cz: c.cz, y: c.y, half: c.half, parts: c.parts.length, drawn: () => ref.current?.count ?? 0,
      pads: c.pads, stairs: c.stairs, doors: c.doors, centre: c.centre,
      route: (pad: number) => { grid ??= walkGrid(c); const r = padRoute(c, grid, c.pads[pad]); return r },
      // M493 s3: the whole climb City -> Dawn -> Throne -> the Vault's door, with the arrival index + y on each floor
      floors: c.floors, vaultEntrance: c.vaultEntrance,
      climb: (pad: number) => { grids ??= [0, 1, 2, 3].map(l => walkGrid(c, l)); return climbRoute(c, grids, c.pads[pad]) },
      at: (x: number, y: number, z: number, r = 0.08) => c.solids(x - r, y - r, z - r, x + r, y + r, z + r).map(p => p.kind),
      // M493 s2b perf A/B (same page, same pose): hide / show the drawn City; the walker's solids stay (it reads crucible-map, not the mesh)
      show: (on: boolean) => { if (ref.current) ref.current.visible = on; return ref.current?.visible ?? null },
      info: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles }) }
    return () => { delete w.__crucible }
  }, [c, gl])
  return <instancedMesh ref={ref} args={[geo, mat, c.parts.length]} castShadow receiveShadow frustumCulled name="m493-crucible" />
}
