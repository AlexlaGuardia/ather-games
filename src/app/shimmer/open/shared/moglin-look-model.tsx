'use client'
// <NamedMoglin id />: a Moglin by its id. The named ones (moglin-figure.ts: the Glade's five, BETA M162) draw in
// their locked looks; every other id is the plain Moglin (the same body, bare) in its id's own coat, as before. Same poses (moglinPose), one rig.
import { MoglinModel, furOf, type MoglinAction } from './moglin-model'
import type { IdleSpec } from './npc-idle'   // M229 s2
import { moglinFigure, moglinLook, type MoglinLook } from './moglin-figure'

export function NamedMoglin({ id, seed = 0, idle }: { id: string; seed?: number; idle?: IdleSpec }) {
  const look = moglinLook(id)
  return look ? <MoglinLookModel who={look} seed={seed} idle={idle} /> : <MoglinModel action="idle" tone={furOf(id)} seed={seed} idle={idle} />
}

// M299 s3 made it three skinned draws; M299 s4 (one Moglin look): the named Moglin IS MoglinModel, in its look's figure (the plain
// Moglins wear the same body bare), so the rig, the skinning and the poses live in one place.
export function MoglinLookModel({ who, action = 'idle', seed = 0, speed = 1, idle }: { who: MoglinLook; action?: MoglinAction; seed?: number; speed?: number; idle?: IdleSpec }) {
  return <MoglinModel figure={moglinFigure(who)} faceKey={`moglin:${who}`} look={who} action={action} seed={seed} speed={speed} idle={idle} />
}
