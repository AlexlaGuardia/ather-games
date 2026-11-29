'use client'
// <NamedMoglin id />: a Moglin by its id. The named ones (moglin-figure.ts: the Glade's five, BETA M162) draw in
// their locked looks; every other id is the plain chibi in its id's own coat, as before. Same poses (moglinPose), one rig.
import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useNpcFace } from './use-npc-face'   // M229 s1
import type * as THREE from 'three'
import { BlobAnchor } from './blob-shadows-view'   // BETA M286 s1
import { MoglinModel, furOf, moglinPose, moglinBlink, type MoglinAction } from './moglin-model'
import { figureMats } from './friend-model'
import { folkInk } from './folk-model'
import { MOGLIN_BONES, moglinSkinned, jointSkeleton, jointSkinned } from './figure-skin'   // BETA M299 s3: 18 draws -> 3
import { moglinFigure, moglinLook, holdPose, type MoglinJoint, type MoglinLook } from './moglin-figure'

export function NamedMoglin({ id, seed = 0 }: { id: string; seed?: number }) {
  const look = moglinLook(id)
  return look ? <MoglinLookModel who={look} seed={seed} /> : <MoglinModel build="chibi" action="idle" tone={furOf(id)} seed={seed} />
}

export function MoglinLookModel({ who, action = 'idle', seed = 0, speed = 1 }: { who: MoglinLook; action?: MoglinAction; seed?: number; speed?: number }) {
  const f = moglinFigure(who), m = figureMats()
  const j = useRef<Partial<Record<MoglinJoint | 'eyes', THREE.Object3D | null>>>({})
  const t0 = useRef(seed * 1.7)
  const face = useNpcFace(`moglin:${who}`)
  useFrame((_, dt) => {
    const t = (t0.current += Math.min(0.05, dt) * speed), p = holdPose(moglinPose(action, t), f.holds, action), o = j.current
    if (o.body) { o.body.rotation.z = p.roll; o.body.position.y = p.bob }
    if (o.head) { o.head.rotation.x = p.headPitch; o.head.rotation.z = p.headRoll; face.head(o.head) }
    if (o.earL) o.earL.rotation.z = 0.78 + p.earDroop * 0.6
    if (o.earR) o.earR.rotation.z = -0.78 - p.earDroop * 0.6
    if (o.armL) o.armL.rotation.set(p.aL[0], 0, -p.aL[1])
    if (o.armR) o.armR.rotation.set(p.aR[0], 0, -p.aR[1])
    if (o.legL) o.legL.rotation.x = p.lL * f.stride
    if (o.legR) o.legR.rotation.x = p.lR * f.stride
    if (o.eyes) o.eyes.scale.y = moglinBlink(t, seed)
  })
  // M299 s3: three skinned draws (toon / ink / flat: figure-skin.ts moglinSkinned) whose bones ARE the joint groups + the eyes
  // group, where it was a toon + an ink mesh per joint + face + eyes (18). Same vertices in the same frames: no change.
  const bodyRef = useRef<THREE.Group>(null)
  useLayoutEffect(() => {
    const r = bodyRef.current, bones = MOGLIN_BONES.map(n => j.current[n] ?? null)
    if (!r || bones.some(b => !b)) return
    const skel = jointSkeleton(bones as THREE.Object3D[]), geo = moglinSkinned(f)
    const meshes = [jointSkinned(geo.toon, m.toon, skel, geo.sphere), jointSkinned(geo.ink, folkInk(), skel, geo.sphere), jointSkinned(geo.flat, m.flat, skel, geo.sphere)]
    meshes[0].castShadow = true   // as the per-joint toon meshes did
    r.add(...meshes)
    return () => { r.remove(...meshes); skel.dispose() }
  }, [f, m])
  const part = (n: MoglinJoint, kids?: React.ReactNode) => <group key={n} ref={o => { j.current[n] = o }} position={f.joints[n].at}>{kids}</group>
  return (
    <group ref={face.turn} userData={{ moglinLook: who }}>
      <BlobAnchor r={0.28} kind="moglin" />{/* M286 s1 */}
      <group ref={bodyRef}>
      {part('body', <>
        {part('legL')}{part('legR')}{part('armL')}{part('armR')}
        {part('head', <>
          {part('earL')}{part('earR')}
          <group ref={o => { j.current.eyes = o }} position={f.eyesAt} />
        </>)}
      </>)}
      </group>
    </group>
  )
}
