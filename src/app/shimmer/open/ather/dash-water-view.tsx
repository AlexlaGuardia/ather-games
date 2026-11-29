'use client'
// BETA M260 s3: the Water brush's pools on the Dash floor, drawn the same in the editor's Fly view, its Play panel and the race
// (dash-builder dashPondCells: one quad per wet 1 m cell at the painted level). `base` = where the bare floor stands in that scene
// (0 in the editor, FLOOR in the race tent).
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { dashPondCells } from '../../world/dash-builder'
import type { WaterMap } from './wilds-edits'
import { useWaterMaterial } from '../shared/water-material'   // BETA M289: ripples, Fresnel, sky colour (no foam: no heightfield here)

export const DASH_WATER_COL = '#4aa0d0'
export function DashWater({ ground, water, base = 0, rev = 0, tag = 'dashWater' }: { ground: Record<string, number> | null | undefined; water: WaterMap | null | undefined; base?: number; rev?: number; /** M260 s4: 'dashSwim' = a swim section's own pool (dash-track swimPools), counted apart from the brush's */ tag?: string }) {
  const geo = useMemo(() => {
    const cells = dashPondCells(ground, water); if (!cells.length) return null
    const pos = new Float32Array(cells.length * 12), idx = new Uint32Array(cells.length * 6)
    cells.forEach((c, n) => {
      const y = base + c.y - 0.08, x1 = c.x0 + 1, z1 = c.z0 + 1
      pos.set([c.x0, y, c.z0, x1, y, c.z0, x1, y, z1, c.x0, y, z1], n * 12)
      idx.set([n * 4, n * 4 + 2, n * 4 + 1, n * 4, n * 4 + 3, n * 4 + 2], n * 6)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals()
    return g
  }, [ground, water, base, rev])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo?.dispose(), [geo])
  const mat = useWaterMaterial(() => ({ color: DASH_WATER_COL, opacity: 0.72, side: THREE.DoubleSide }), [])
  if (!geo) return null
  return <mesh geometry={geo} material={mat} userData={{ [tag]: (geo.index?.count ?? 0) / 6 }} />
}
