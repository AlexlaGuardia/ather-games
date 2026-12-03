'use client'
// <BenjiModel /> (BETA M385 s2): Benji at the ATC counter, BUILT AS A KEEPER the way <FriendModel> builds Bonn / Otto / Tess:
// buildBenji (benji-look.ts, his LOCKED look, Alex 12-03) -> mergeKeeper -> skinMergedKeeper, posed by poseKeeper every frame,
// and the shared NPC face hook (useNpcFace) so he idles at his post and turns to the keeper in a talk like every keeper.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useNpcFace } from './use-npc-face'
import type { IdleSpec } from './npc-idle'
import { BlobAnchor } from './blob-shadows-view'
import { poseKeeper } from './keeper-figure'
import { buildBenji } from './benji-look'
import { mergeKeeper, disposeMergedKeeper, KEEPER_MOVERS } from './keeper-merge'
import { skinMergedKeeper } from './figure-skin'

export function BenjiModel({ seed = 0, idle }: { seed?: number; idle?: IdleSpec }) {
  const body = useMemo(() => { const k = mergeKeeper(buildBenji()); skinMergedKeeper(k.group, KEEPER_MOVERS); return k }, [])
  const t = useRef(seed * 1.3)
  useEffect(() => {
    // read-only probe (scripts/m385-benji-check.mts): the keeper-built Benji is on screen, and which shoulder Strixen rides
    const owl = body.group.getObjectByName('strixen')
    ;(window as unknown as { __benji?: unknown }).__benji = { keeper: true, height: Math.round(body.height * 1000) / 1000, strixenX: owl ? Math.round(owl.position.x * 1000) / 1000 : null,
      // M385 s4: his arms (sleeve on the body, forearm on each hand), shoulder / elbow / wrist in his own frame
      arms: body.group.userData.benjiArms ?? null }
    return () => { disposeMergedKeeper(body.group); body.group.clear(); delete (window as unknown as { __benji?: unknown }).__benji }
  }, [body])
  const face = useNpcFace('benji', false, idle ?? null, seed)
  useFrame((_, dt) => { poseKeeper(body, t.current += Math.min(0.05, dt), face.moving() ? 0.6 : 0); face.head(body.group.getObjectByName('head')) })
  return <group ref={face.turn} userData={{ benjiModel: true }}><BlobAnchor r={0.3} kind="folk" /><primitive object={body.group} /></group>
}
