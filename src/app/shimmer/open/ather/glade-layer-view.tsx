'use client'
// BETA M83 s2b: the Glade's published builder layer in the game (glade-layer.ts). useGladeLayer fetches it each time the keeper
// enters the Glade (a publish shows on the next Glade load, no build); GladeWater draws the painted water, the Wilds' pond look.
import { useEffect, useMemo, useState } from 'react'
import { fetchGladeLayer, gladePonds, gladePondHeights, GLADE_WATER_DROP, NO_GLADE_LAYER, type GladeLayer } from './glade-layer'
import { GLADE_CELL, GLADE_N, GLADE_SIZE, GLADE_TILE_CENTER } from '../../world/glade-builder'
import { P } from './palette'
import { pondSheet } from './pond-sheet'   // BETA M299 s3
import { useWaterMaterial } from '../shared/water-material'   // BETA M289
import { holdStage } from '../shared/staged-mount'   // M44

export function useGladeLayer(inGlade: boolean): GladeLayer {
  const [layer, setLayer] = useState<GladeLayer>(NO_GLADE_LAYER)
  useEffect(() => { if (!inGlade) void fetchGladeLayer() }, [])   // eslint-disable-line react-hooks/exhaustive-deps -- M153 s1c-1: where people (and the newborn spot) are is known before the first arrival
  useEffect(() => {
    if (!inGlade) return
    let live = true
    void holdStage(fetchGladeLayer().then(l => { if (live) setLayer(l) }))   // M44: the arrival veil waits for it
    return () => { live = false }
  }, [inGlade])
  return layer
}

export function GladeWater({ layer }: { layer: GladeLayer }) {
  // M299 s3: the same sheet as few triangles as it takes, no T-junctions (pond-sheet.ts): 39k -> ~2k triangles on the Glade
  const geo = useMemo(() => { const h = GLADE_SIZE / 2; return pondSheet(gladePonds(layer), { x0: -h, z0: -h, cell: GLADE_CELL, drop: GLADE_WATER_DROP }) }, [layer])
  useEffect(() => () => geo?.dispose(), [geo])
  // M289: stylised water; the shoreline foam reads the ground under the sheet (gladePondHeights, the grid gladePonds wets)
  const mat = useWaterMaterial(() => { const h = GLADE_SIZE / 2; return { color: P.water, opacity: 0.8, ground: layer.water ? { h: gladePondHeights(layer), nx: GLADE_N, nz: GLADE_N, x0: -h, z0: -h, cell: GLADE_CELL } : null } }, [layer])
  if (!geo) return null
  return <mesh geometry={geo} material={mat} position={[GLADE_TILE_CENTER.x, 0, GLADE_TILE_CENTER.z]} userData={{ gladeWater: true }} />
}
