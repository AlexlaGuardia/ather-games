'use client'
// <WendModel /> (BETA M385 s3): Wend at the ATC counter beside Benji. The ONE Moglin rig (MoglinModel: three skinned draws, the
// bench's dials, the shared NPC face hook) in Wend's own figure (wend-look.ts), a little shorter, leaning in with his paws on the
// counter and his head tipped (WEND_POSE). Not a counter spot: E at the counter still reaches Benji / the attendants as before.
import { useEffect } from 'react'
import { MoglinModel } from './moglin-model'
import type { IdleSpec } from './npc-idle'
import { wendFigure, WEND_POSE } from './wend-look'

export function WendModel({ seed = 0, idle }: { seed?: number; idle?: IdleSpec }) {
  const f = wendFigure()
  useEffect(() => {   // read-only probe (scripts/m385-wend-check.mts): Wend's figure is on screen
    ;(window as unknown as { __wend?: unknown }).__wend = { moglin: true, scale: WEND_POSE.scale, lean: WEND_POSE.lean }
    return () => { delete (window as unknown as { __wend?: unknown }).__wend }
  }, [f])
  return (
    <group scale={WEND_POSE.scale} userData={{ wendModel: true }}>
      <MoglinModel figure={f} faceKey="wend" look="wend" seed={seed} idle={idle} lean={WEND_POSE.lean} tip={WEND_POSE.tip} />
    </group>
  )
}
