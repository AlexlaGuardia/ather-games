'use client'
// BETA M408 (Alex 12-03: "i carved the spot ... brushed the water in and nothing ... in the topdown view it fills ... back to fly
// nothing"): Fly drew ONE flat sea plane at waterY and nothing else, so on the Wilds maps (the Wilds, Ather v2) a painted pond, a
// waterfall, and a void pit (its dark cliff, its haze, the sea masked out of it) showed only in the game. Fly now draws each tile's
// water with the GAME'S OWN components (wilds-scene WaterPlane / Ponds / Waterfalls, void-look VoidHaze) over a Wilds-shaped view of
// the draft: the editor's base heights (relief + void carve, as the game parses them) plus the draft's sculpt, water and falls.
import { useMemo } from 'react'
import type { WaterMap, FallMap } from '../../open/ather/wilds-edits'
import { flyWilds, type FlyWildsTile } from './fly-wilds'
import { WaterPlane, Ponds, Waterfalls } from '../../open/ather/wilds-scene'
import { VoidHaze } from '../../open/ather/void-look'

/** wet cells per water level (m, 1 dp), the probe the M408 check reads */
const pondLevels = (W: { ponds?: { y: number }[] } | null) => { const o: Record<string, number> = {}; for (const c of W?.ponds ?? []) o[c.y.toFixed(1)] = (o[c.y.toFixed(1)] ?? 0) + 1; return o }

/** One Wilds tile's water in Fly: the masked sea, the painted ponds, the waterfalls and the void haze, the game's own meshes.
 *  `wRev` moves when this tile's sculpt / water / falls change. The sea + haze key on the base only (a sculpt tick does not rebuild them). */
export function FlyWildsWater({ t, E, water, falls, wRev }: { t: FlyWildsTile; E: Record<string, number> | undefined; water: WaterMap | undefined; falls: FallMap | undefined; wRev: string }) {
  const base = useMemo(() => flyWilds(t, undefined, undefined, undefined), [t.h, t.voidDrop, t.voided, t.name, t.waterY])   // eslint-disable-line react-hooks/exhaustive-deps
  const W = useMemo(() => (water && Object.keys(water).length) || (falls && Object.keys(falls).length) ? flyWilds(t, E, water, falls) : null, [base, wRev])   // eslint-disable-line react-hooks/exhaustive-deps
  const off = useMemo(() => ({ x: t.ox, z: t.oz }), [t.ox, t.oz])
  return (
    <group position={[t.ox, 0, t.oz]} userData={{ flyWildsWater: t.name, ponds: W?.ponds?.length ?? 0, levels: pondLevels(W) }}>
      <WaterPlane W={base} />
      {base.voidDrop && <VoidHaze W={base} off={off} />}
      {W && <Ponds W={W} />}
      {W && <Waterfalls W={W} />}
    </group>
  )
}
