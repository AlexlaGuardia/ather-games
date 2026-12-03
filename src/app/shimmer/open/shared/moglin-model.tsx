'use client'
// THE MOGLIN, MODELLED (2026-11-18, play / Jin 30bbef32; Alex: "lets test some moglin models"). Code-drawn, rigid parts on
// a joint hierarchy posed by a function of time (the Clay Bench's way: no armature, no skinned mesh, no GLB).
// ★ Since BETA M299 s4 (11-29) the body is moglin-figure.ts's ONE Moglin (the Glade's locked body), bare in its coat, drawn as
// three skinned meshes on these same joints; the primitive parts (moglin-parts.ts) are retired.
//
// Canon (design-briefs/moglins.md, 🔒 BASE LOCKED 06-24; ref assets/folk-refs/moglin-canon.png, jimbo-canon.png):
// child-sized soft folk ABOUT 3 FEET TALL, teddy-bear-soft; fur, whiskers, paws, rounded ears, burrowers; BIG ROUND DARK
// EYES, short whiskered muzzle, small paws held close, SHY-CONTENT (never sad); drab-but-warm earth tones, NEVER grey;
// NO METAL on a free Moglin (metal means a hold). The ref adds: a big round head (near half the height), large ears with
// pink insides, a cream face mask and belly, a pink button nose, blush, stubby legs, paws together at the chest.
// Sub-types differ by bearing / garb / scale, never species: so garb is a prop toggle here, the body is one creature.
//
// ★ BETA M303 s1 (Alex 11-29: "settle on one style that all npcs follow"): ONE Moglin. The old plush / chibi builds are gone
// (both were this body since M299 s4); the body's proportions are the Moglin Bench's dials (moglin-dials.ts: shape dials baked
// into the figure, joint dials applied to the rig here), saved by the owner and read by every Moglin in the game.
import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useNpcFace } from './use-npc-face'   // M229 s1: turns to the keeper in a talk
import type { IdleSpec } from './npc-idle'   // M229 s2
import * as THREE from 'three'
import { BlobAnchor } from './blob-shadows-view'   // BETA M286 s1
import { figureMats } from './friend-model'
import { folkInk } from './folk-model'
import { MOGLIN_BONES, moglinSkinned, jointSkeleton, jointSkinned } from './figure-skin'   // M299 s3/s4: three skinned draws
import { plainMoglinFigure, holdPose, type MoglinFigure, type MoglinJoint } from './moglin-figure'   // M299 s4: one Moglin body
import { moglinDials, moglinHeight, legLift, earTurn } from './moglin-dials'   // M303 s1: the bench's dials

export type MoglinAction = 'idle' | 'waddle' | 'work' | 'wave' | 'shy'
export const MOGLIN_ACTIONS: readonly MoglinAction[] = ['idle', 'waddle', 'work', 'wave', 'shy']
export type MoglinGarb = 'none' | 'apron' | 'satchel' | 'toolbelt' | 'scarf'
export const MOGLIN_GARBS: readonly { id: MoglinGarb; label: string; note: string }[] = [
  { id: 'none', label: 'Bare', note: 'the creature itself' },
  { id: 'apron', label: 'Cook', note: 'a linen apron' },
  { id: 'satchel', label: 'Traveller', note: "Jimbo's satchel + staff" },
  { id: 'toolbelt', label: 'Carpenter', note: 'a leather tool belt, wood tools, no metal' },
  { id: 'scarf', label: 'Alchemist', note: 'a moss scarf + a stoppered vial' },
]
/** The brief's palette: "moss-brown, dun, clay-tan, dust-fawn" + the ref's honey-tan. Never grey. */
export const FUR_TONES: readonly { id: string; label: string; fur: string; light: string }[] = [
  { id: 'honey', label: 'Honey-tan (ref)', fur: '#d9a35c', light: '#f3e2bf' },
  { id: 'fawn', label: 'Dust-fawn', fur: '#c9a77e', light: '#efe1c8' },
  { id: 'clay', label: 'Clay-tan', fur: '#b97f55', light: '#ecd2b4' },
  { id: 'dun', label: 'Dun', fur: '#a08a68', light: '#e4d8c0' },
  { id: 'moss', label: 'Moss-brown', fur: '#7d6a45', light: '#ddd1b0' },
]

/** ★ ALEX 11-18: a Moglin's fur tone is RANDOM like its grades and trade, then fixed for
 *  life. Drawn from its id (a stable hash): random across folk, the same Moglin always the same coat, no new save field,
 *  and the settlement scene and the plot agree because both ask this one function. */
export const furOf = (id: string) => FUR_TONES[[...id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 2166136261) % FUR_TONES.length]

/** The rig's pose at time t (pure): shared with the named Moglins (moglin-look-model.tsx). */
export function moglinPose(action: MoglinAction, t: number) {
  const breathe = Math.sin(t * 2.1) * 0.012
  let roll = 0, bob = breathe, headPitch = 0, headRoll = 0, earDroop = 0
  // arms: [pitch (forward +), roll (out +)] ; default = paws together at the chest (the ref's pose)
  let aL: [number, number] = [-1.15, -0.55], aR: [number, number] = [-1.15, 0.55], lL = 0, lR = 0
  if (action === 'idle') {
    headRoll = Math.sin(t * 0.7) * 0.05
    earDroop = Math.max(0, Math.sin(t * 0.9 + 2) - 0.92) * 3   // a flick now and then
  } else if (action === 'waddle') {
    const ph = t * 5.2
    roll = Math.sin(ph) * 0.12; bob = Math.abs(Math.sin(ph)) * 0.035
    lL = Math.sin(ph) * 0.45; lR = -Math.sin(ph) * 0.45
    aL = [-0.25 - Math.sin(ph) * 0.35, -0.25]; aR = [-0.25 + Math.sin(ph) * 0.35, 0.25]
    headRoll = -roll * 0.6
  } else if (action === 'work') {   // at a bench: both paws forward, working in turn (kneading / stirring / planing)
    const ph = t * 3.2
    aL = [-1.35 + Math.sin(ph) * 0.3, -0.2]; aR = [-1.35 - Math.sin(ph) * 0.3, 0.2]
    headPitch = 0.28 + Math.sin(ph * 0.5) * 0.04; roll = Math.sin(ph) * 0.03
  } else if (action === 'wave') {
    const ph = t * 6
    aR = [-0.3, 2.4 + Math.sin(ph) * 0.35]; aL = [-1.1, -0.45]
    headRoll = 0.12; headPitch = -0.05
  } else if (action === 'shy') {
    aL = [-1.45, -0.75]; aR = [-1.45, 0.75]
    headPitch = 0.32; headRoll = Math.sin(t * 0.8) * 0.06 + 0.1; earDroop = 0.75; bob = breathe * 0.5
  }
  return { roll, bob, headPitch, headRoll, earDroop, aL, aR, lL, lR }
}
/** a quick close every few seconds */
export const moglinBlink = (t: number, seed: number) => ((t + seed) % 3.7) < 0.12 ? 0.12 : 1

/** ★ BETA M299 s4 (Alex 11-29: decimate the Moglins, ONE Moglin look across the game). Every Moglin is the one body
 *  (moglin-figure.ts): the plain ones bare in their coat (plainMoglinFigure), the Glade's named ones in their locked looks
 *  (moglinFigure; moglin-look-model.tsx). Same nested joints, same three skinned draws (toon / ink / flat: figure-skin.ts
 *  moglinSkinned; the M293 s2 trick), same poses. Garb props (cloth, leather, wood: never metal) ride the joints as ordinary
 *  meshes. M303 s1: the joint dials (head / ear / limb size, ear spread, neck, leg length) scale and turn the joint groups each
 *  frame; the skinned meshes follow their bones, so the triangle count never moves. */
export function MoglinModel({ action = 'idle', garb = 'none', tone = FUR_TONES[0], speed = 1, seed = 0, figure, faceKey = 'moglin', look, idle, lean = 0, tip = 0 }: {
  action?: MoglinAction; garb?: MoglinGarb; tone?: (typeof FUR_TONES)[number]; speed?: number; seed?: number
  /** a named Moglin's figure (moglin-look-model.tsx); else the plain one in `tone` */
  figure?: MoglinFigure; faceKey?: string; look?: string
  /** M229 s2: stood at a post by its placer: idle life there (npc-idle.ts) */
  idle?: IdleSpec
  /** M385 s3 (Wend at the counter): a standing lean forward (rad, the body's pitch) and a head tipped to one side (rad) */
  lean?: number; tip?: number
}) {
  const f = figure ?? plainMoglinFigure(tone), m = figureMats()
  const j = useRef<Partial<Record<MoglinJoint | 'eyes', THREE.Object3D | null>>>({})
  const t0 = useRef(seed * 1.7)
  const face = useNpcFace(faceKey, false, action === 'idle' ? idle : null, seed)
  const d = moglinDials(), dial = useRef(d); dial.current = d   // M303 s1: read each render (the bench swaps them live)
  useFrame((_, dt) => {
    const t = (t0.current += Math.min(0.05, dt) * speed), act = face.moving() ? 'waddle' : action, p = holdPose(moglinPose(act, t), f.holds, act), o = j.current, D = dial.current
    if (o.body) { o.body.rotation.z = p.roll; o.body.rotation.x = lean; o.body.position.y = p.bob + legLift(D) }
    if (o.head) { o.head.rotation.x = p.headPitch; o.head.rotation.z = p.headRoll + tip; o.head.position.y = f.joints.head.at[1] + D.headLift; o.head.scale.setScalar(D.head); face.head(o.head) }
    if (o.earL) { o.earL.rotation.z = earTurn(D, -1, p.earDroop); o.earL.scale.setScalar(D.ear) }
    if (o.earR) { o.earR.rotation.z = earTurn(D, 1, p.earDroop); o.earR.scale.setScalar(D.ear) }
    if (o.armL) { o.armL.rotation.set(p.aL[0], 0, -p.aL[1]); o.armL.scale.set(D.armW, D.armLen, D.armW) }
    if (o.armR) { o.armR.rotation.set(p.aR[0], 0, -p.aR[1]); o.armR.scale.set(D.armW, D.armLen, D.armW) }
    if (o.legL) { o.legL.rotation.x = p.lL * f.stride; o.legL.scale.set(D.legW, D.legLen, D.legW) }
    if (o.legR) { o.legR.rotation.x = p.lR * f.stride; o.legR.scale.set(D.legW, D.legLen, D.legW) }
    if (o.eyes) o.eyes.scale.y = moglinBlink(t, seed)
  })
  // three skinned draws whose bones ARE the joint groups + the eyes group (identity bind: the vertices are joint-local)
  const bodyRef = useRef<THREE.Group>(null)
  useLayoutEffect(() => {
    const r = bodyRef.current, bones = MOGLIN_BONES.map(n => j.current[n] ?? null)
    if (!r || bones.some(b => !b)) return
    const skel = jointSkeleton(bones as THREE.Object3D[]), geo = moglinSkinned(f)
    const meshes = [jointSkinned(geo.toon, m.toon, skel, geo.sphere), jointSkinned(geo.ink, folkInk(), skel, geo.sphere), jointSkinned(geo.flat, m.flat, skel, geo.sphere)]
    meshes[0].castShadow = true
    r.add(...meshes)
    return () => { r.remove(...meshes); skel.dispose() }
  }, [f, m])
  // named `moglin-<joint>` so a check can read the joint dials off the live scene (M303 s1)
  const part = (n: MoglinJoint, kids?: React.ReactNode) => <group key={n} name={`moglin-${n}`} ref={o => { j.current[n] = o }} position={f.joints[n].at}>{kids}</group>
  const wood = <meshStandardMaterial color="#6b4a2e" roughness={0.9} />
  return (
    <group ref={face.turn} userData={look ? { moglinLook: look } : undefined}>
      <BlobAnchor r={0.28} kind="moglin" />{/* M286 s1 */}
      <group ref={bodyRef}>
      {part('body', <>
        {part('legL')}{part('legR')}{part('armL')}
        {/* the staff + vial ride the right paw */}
        {part('armR', <>
          {garb === 'satchel' && <mesh position={[0, -0.18, 0.02]} rotation={[0.25, 0, 0]}><cylinderGeometry args={[0.018, 0.022, 0.95, 6]} />{wood}</mesh>}
          {garb === 'scarf' && <mesh position={[0, -0.21, 0.03]}><cylinderGeometry args={[0.022, 0.026, 0.07, 8]} /><meshStandardMaterial color="#8fd0ea" emissive="#3a8fb0" emissiveIntensity={0.6} roughness={0.3} /></mesh>}
        </>)}
        {part('head', <>
          {part('earL')}{part('earR')}
          <group ref={o => { j.current.eyes = o }} position={f.eyesAt} />
          {garb === 'scarf' && <mesh position={[0, 0.005, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.13, 0.032, 8, 22]} /><meshStandardMaterial color="#6f8a4a" roughness={1} /></mesh>}
        </>)}
        {/* garb on the body: cloth, leather, wood. No metal (canon: metal on a Moglin means a hold) */}
        {garb === 'apron' && (
          <group position={[0, 0.24, 0.155]}>
            <mesh scale={[1, 1, 0.25]}><boxGeometry args={[0.2, 0.24, 0.06]} /><meshStandardMaterial color="#e6dcc4" roughness={1} /></mesh>
            <mesh position={[0, 0.016, -0.155]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.92, 1]}><torusGeometry args={[0.172, 0.012, 6, 24]} /><meshStandardMaterial color="#c9b88f" /></mesh>
          </group>
        )}
        {garb === 'satchel' && (
          <>
            <mesh position={[-0.2, 0.24, 0.02]} rotation={[0, 0, 0.1]} castShadow><boxGeometry args={[0.08, 0.15, 0.17]} /><meshStandardMaterial color="#5e3f28" roughness={0.85} /></mesh>
            <mesh position={[0, 0.3, 0]} rotation={[0, 0, -0.75]} scale={[1, 1, 0.85]}><torusGeometry args={[0.18, 0.012, 6, 24]} /><meshStandardMaterial color="#5e3f28" /></mesh>
          </>
        )}
        {garb === 'toolbelt' && (
          <>
            <mesh position={[0, 0.172, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.92, 1]}><torusGeometry args={[0.172, 0.022, 6, 24]} /><meshStandardMaterial color="#6b4a2e" roughness={0.85} /></mesh>
            <mesh position={[0.13, 0.15, 0.11]} rotation={[0, -0.6, 0]}><boxGeometry args={[0.06, 0.07, 0.04]} /><meshStandardMaterial color="#7a5636" /></mesh>
            <mesh position={[-0.13, 0.172, 0.11]} rotation={[0.2, 0.5, 0.15]}><boxGeometry args={[0.022, 0.16, 0.03]} /><meshStandardMaterial color="#c8964a" /></mesh>
          </>
        )}
      </>)}
      </group>
    </group>
  )
}
/** a Moglin's height (m) with the saved dials: the talk camera + bubble (0.9092 at today's body) */
export const MOGLIN_HEIGHT = moglinHeight(moglinDials())
