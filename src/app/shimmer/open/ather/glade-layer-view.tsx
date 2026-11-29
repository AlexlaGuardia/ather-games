'use client'
// BETA M83 s2b: the Glade's published builder layer in the game (glade-layer.ts). useGladeLayer fetches it each time the keeper
// enters the Glade (a publish shows on the next Glade load, no build); GladeWater draws the painted water, the Wilds' pond look.
import { useEffect, useMemo, useState } from 'react'
import { fetchGladeLayer, gladePonds, GLADE_WATER_DROP, NO_GLADE_LAYER, type GladeLayer } from './glade-layer'
import { GLADE_CELL, GLADE_SIZE, GLADE_TILE_CENTER } from '../../world/glade-builder'
import { P } from './palette'
import { pondSheet } from './pond-sheet'   // BETA M299 s3

export function useGladeLayer(inGlade: boolean): GladeLayer {
  const [layer, setLayer] = useState<GladeLayer>(NO_GLADE_LAYER)
  useEffect(() => { if (!inGlade) void fetchGladeLayer() }, [])   // eslint-disable-line react-hooks/exhaustive-deps -- M153 s1c-1: where people (and the newborn spot) are is known before the first arrival
  useEffect(() => {
    if (!inGlade) return
    let live = true
    fetchGladeLayer().then(l => { if (live) setLayer(l) })
    return () => { live = false }
  }, [inGlade])
  return layer
}

export function GladeWater({ layer }: { layer: GladeLayer }) {
  // M299 s3: the same sheet as few triangles as it takes, no T-junctions (pond-sheet.ts): 39k -> ~2k triangles on the Glade
  const geo = useMemo(() => { const h = GLADE_SIZE / 2; return pondSheet(gladePonds(layer), { x0: -h, z0: -h, cell: GLADE_CELL, drop: GLADE_WATER_DROP }) }, [layer])
  useEffect(() => () => geo?.dispose(), [geo])
  if (!geo) return null
  return <mesh geometry={geo} position={[GLADE_TILE_CENTER.x, 0, GLADE_TILE_CENTER.z]} userData={{ gladeWater: true }}><meshLambertMaterial color={P.water} transparent opacity={0.8} /></mesh>
}
