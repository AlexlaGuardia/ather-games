'use client'
// <GregModel /> : Gregory in his locked look (greg-figure.ts), on the folk rig's poses (poseFolk, unchanged). 3 skinned draw
// calls since M299 s2 (FIGURE_SKINNED_CALLS; GREG_CALLS = the geometry's per-joint count), standing or seated. Everywhere Greg is drawn uses this: the Glade (glade-greg.tsx) and the plot's table stop.
import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useNpcFace } from './use-npc-face'   // M229 s1
import type { IdleSpec } from './npc-idle'   // M229 s2
import type * as THREE from 'three'
import { FIGURE_BONES, figureSkinned, figureSphere, jointSkeleton, jointSkinned } from './figure-skin'   // BETA M299 s2
import { BlobAnchor } from './blob-shadows-view'   // BETA M286 s1
import { poseFolk, folkInk, type FolkAction, type FolkPose } from './folk-model'
import { figureMats } from './friend-model'
import { gregFigure } from './greg-figure'
import type { JointName } from './friend-figure'

/** how far his arms hang out from the shoulder (rad): clear of the belly */
export const GREG_SPLAY = 0.2

export function GregModel({ action = 'idle', seed = 0, speed = 1, pose = 'stand', idle }: { action?: FolkAction; seed?: number; speed?: number; pose?: FolkPose; idle?: IdleSpec }) {
  const f = gregFigure(), m = figureMats(), sit = pose === 'sit'
  const j = useRef<Record<JointName | 'eyes', THREE.Object3D | null>>({ body: null, head: null, armL: null, armR: null, legL: null, legR: null, eyes: null })
  const root = useRef<THREE.Group>(null)
  const t = useRef(seed * 1.3)
  // the pose's bob goes to the whole figure, as on FolkModel; seated legs are not the rig's (no ref), as on FolkModel
  const face = useNpcFace('greg', sit, action === 'idle' ? idle : null, seed)
  useFrame((_, dt) => { poseFolk({ ...j.current, body: root.current, ...(sit ? { legL: null, legR: null } : {}) }, face.moving() ? 'walk' : action, t.current += Math.min(0.05, dt) * speed, seed); face.head(j.current.head, true) })
  // M299 s2: the figure is 3 skinned draws (toon / ink / flat: figure-skin.ts) whose bones ARE the joints' inner (splay) groups +
  // the eyes group, where it was a toon + an ink mesh per joint + face + eyes (14). Same vertices in the same frames: no change.
  const bone = useRef<Partial<Record<(typeof FIGURE_BONES)[number], THREE.Object3D | null>>>({})
  useLayoutEffect(() => {
    const r = root.current, bones = FIGURE_BONES.map(n => bone.current[n] ?? null)
    if (!r || bones.some(b => !b)) return
    const skel = jointSkeleton(bones as THREE.Object3D[]), geo = figureSkinned(f, sit ? f.sit : undefined), sphere = figureSphere(f.crown)
    const meshes = [jointSkinned(geo.toon, m.toon, skel, sphere), jointSkinned(geo.ink, folkInk(), skel, sphere), jointSkinned(geo.flat, m.flat, skel, sphere)]
    r.add(...meshes)
    return () => { r.remove(...meshes); skel.dispose() }
  }, [f, m, sit])
  return (
    <group ref={face.turn}>
    <BlobAnchor r={0.32} kind="folk" />{/* M286 s1 */}
    <group ref={root} userData={{ greg: pose }}>
      {(Object.keys(f.joints) as JointName[]).map(n => {
        const leg = n === 'legL' || n === 'legR', J = sit && leg ? f.sit[n] : f.joints[n], s = n === 'armL' ? -1 : n === 'armR' ? 1 : 0
        return (
          <group key={sit && leg ? `${n}:sit` : n} ref={o => { j.current[n] = o }} position={J.at}>
            <group rotation={[0, 0, s * GREG_SPLAY]} ref={o => { bone.current[n] = o }}>
              {n === 'head' && <group ref={o => { j.current.eyes = o; bone.current.eyes = o }} position={f.eyesAt} />}
            </group>
          </group>
        )
      })}
    </group>
    </group>
  )
}
