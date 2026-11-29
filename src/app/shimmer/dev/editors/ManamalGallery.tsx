'use client'
// BETA M274 s1: the Mana'mals in the owner spirit gallery (/shimmer/dev?mode=spirits), one per built model (shared/manamal-models.ts).
// BETA M277 (assets, 11-29): Alex 11-29: "why not do the exact same thing as the spirits dial right under it instead?" The old
// per-row block is gone: SpiritGallery.tsx now draws a second dial (the SAME GalleryDial) under the spirit dial, and picking a
// Mana'mal puts it on the SAME stage (SpiritStage framed at a keeper's height, the game's own ManamalModel as its child) with its
// clips, the M249 size slider (slot 'manamal:<id>', never a spirit's) + the keeper and ruler beside it (StageKeeper), Copy values
// = the row's new `h:` for manamal-models.ts. Only built rows are listed (an unbuilt Mana'mal has no model or icon to show).
import { Suspense } from 'react'
import { ManamalModel } from '../../open/shared/manamal-model'
import { MANAMAL_MODELS, PENDING_MANAMAL_NAMES, isPendingManamal, type ManamalClip, type ManamalModelId, type ManamalModelSpec } from '../../open/shared/manamal-models'
import { companionDef, type CompanionId } from '../../open/shared/companion'
import { devLegendary, isDevLegendary } from '../../open/shared/dev-legendaries'   // M280: the Stillwyrm (this page is owner-only)

export type ManamalRow = { id: ManamalModelId; name: string; spec: ManamalModelSpec }
/** the dial's rows: every built Mana'mal, in manamal-models.ts order */
export const MANAMAL_ROWS: readonly ManamalRow[] = (Object.entries(MANAMAL_MODELS) as [ManamalModelId, ManamalModelSpec | undefined][])
  .filter((e): e is [ManamalModelId, ManamalModelSpec] => !!e[1]).map(([id, spec]) => ({ id, name: isDevLegendary(id) ? devLegendary(id).name : isPendingManamal(id) ? PENDING_MANAMAL_NAMES[id] : companionDef(id as CompanionId).name, spec }))

/** the scene object the stage's keeper measures + steps clear of */
export const MANAMAL_TARGET = 'gallery-manamal'

/** the Mana'mal on the gallery stage: mount as SpiritStage's child (look=null, so the stage draws no spirit) */
export function ManamalStageBody({ row, clip, scale }: { row: ManamalRow; clip: ManamalClip; scale: number }) {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002}><circleGeometry args={[1.4, 48]} /><meshBasicMaterial color="#3a2a1c" transparent opacity={0.55} /></mesh>
      <group name={MANAMAL_TARGET} scale={scale}><Suspense fallback={null}><ManamalModel key={row.id} spec={row.spec} clip={clip} tag={`gallery-${row.id}`} /></Suspense></group>
    </>
  )
}
