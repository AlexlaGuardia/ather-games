'use client'
// THE MOGLIN, MODELLED (2026-11-18, play / Jin 30bbef32; Alex: "lets test some moglin models"). Code-drawn, rigid parts on
// a joint hierarchy posed by a function of time (the Clay Bench's way: no armature, no skinned mesh, no GLB).
//
// Canon (design-briefs/moglins.md, 🔒 BASE LOCKED 06-24; ref assets/folk-refs/moglin-canon.png, jimbo-canon.png):
// child-sized soft folk ABOUT 3 FEET TALL, teddy-bear-soft; fur, whiskers, paws, rounded ears, burrowers; BIG ROUND DARK
// EYES, short whiskered muzzle, small paws held close, SHY-CONTENT (never sad); drab-but-warm earth tones, NEVER grey;
// NO METAL on a free Moglin (metal means a hold). The ref adds: a big round head (near half the height), large ears with
// pink insides, a cream face mask and belly, a pink button nose, blush, stubby legs, paws together at the chest.
// Sub-types differ by bearing / garb / scale, never species: so garb is a prop toggle here, the body is one creature.
//
// ⚠ PLACEHOLDER CRAFT, FOR A LOOK DECISION (Alex's): two builds on one rig (plush = the ref's proportions; chibi = a
// bigger head that reads at Wilds distance). The fur tones are the brief's own list. Nothing here is wired to the game.
import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useNpcFace } from './use-npc-face'   // M229 s1: turns to the keeper in a talk
import * as THREE from 'three'
import { BlobAnchor } from './blob-shadows-view'   // BETA M286 s1
import { BUILD, moglinMerged, moglinMats, moglinSphere } from './moglin-parts'   // M293 s2: the body is 3 merged skinned meshes

export type MoglinBuild = 'plush' | 'chibi'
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

/** ★ ALEX 11-18: THE CHIBI is the Moglin, and a Moglin's fur tone is RANDOM like its grades and trade, then fixed for
 *  life. Drawn from its id (a stable hash): random across folk, the same Moglin always the same coat, no new save field,
 *  and the settlement scene and the plot agree because both ask this one function. */
export const MOGLIN_BUILD: MoglinBuild = 'chibi'
export const furOf = (id: string) => FUR_TONES[[...id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 2166136261) % FUR_TONES.length]

const TAU = Math.PI * 2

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

export function MoglinModel({ build = MOGLIN_BUILD, action = 'idle', garb = 'none', tone = FUR_TONES[0], speed = 1, seed = 0 }: {
  build?: MoglinBuild; action?: MoglinAction; garb?: MoglinGarb; tone?: (typeof FUR_TONES)[number]; speed?: number; seed?: number
}) {
  const B = BUILD[build]
  const body = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null)
  const earL = useRef<THREE.Group>(null), earR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null), armR = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null), legR = useRef<THREE.Group>(null)
  const eyes = useRef<THREE.Group>(null)
  const t0 = useRef(seed * 1.7)
  const face = useNpcFace('moglin')
  useFrame((_, dt) => {
    const t = (t0.current += Math.min(0.05, dt) * speed)
    const { roll, bob, headPitch, headRoll, earDroop, aL, aR, lL, lR } = moglinPose(action, t)
    if (body.current) { body.current.rotation.z = roll; body.current.position.y = bob }
    if (head.current) { head.current.rotation.x = headPitch; head.current.rotation.z = headRoll; face.head(head.current) }
    if (earL.current) earL.current.rotation.z = 0.78 + earDroop * 0.6
    if (earR.current) earR.current.rotation.z = -0.78 - earDroop * 0.6
    if (armL.current) armL.current.rotation.set(aL[0], 0, -aL[1])
    if (armR.current) armR.current.rotation.set(aR[0], 0, -aR[1])
    if (legL.current) legL.current.rotation.x = lL
    if (legR.current) legR.current.rotation.x = lR
    if (eyes.current) eyes.current.scale.y = moglinBlink(t, seed)
  })
  // M293 s2: the body is drawn by 3 skinned meshes (lit / unlit / blush, moglin-parts.ts) whose skeleton IS this rig's joint
  // groups: one draw call each instead of ~35 meshes. The skeleton is per Moglin (its bone texture); geometry + materials shared.
  const root = useRef<THREE.Group>(null)
  useLayoutEffect(() => {
    const r = root.current, bones = [body, legL, legR, armL, armR, head, earL, earR, eyes].map(b => b.current)
    if (!r || bones.some(b => !b)) return
    const skel = new THREE.Skeleton(bones as unknown as THREE.Bone[], bones.map(() => new THREE.Matrix4()))
    const geo = moglinMerged(build, tone), mat = moglinMats(), sphere = moglinSphere(build)
    const meshes = (['std', 'unlit', 'blush'] as const).map(k => {
      const m = new THREE.SkinnedMesh(geo[k], mat[k])
      m.bind(skel, new THREE.Matrix4()); m.boundingSphere = sphere; m.castShadow = k === 'std'
      m.userData.moglinPart = k
      return m
    })
    r.add(...meshes)
    return () => { r.remove(...meshes); skel.dispose() }
  }, [build, tone])
  const H = B.headR
  return (
    <group ref={face.turn}>
      <BlobAnchor r={0.28} kind="moglin" />{/* M286 s1 */}
      <group ref={root} />
      <group ref={body}>
        {/* legs: pivots at the hips (their paws are in the merged body) */}
        {([-1, 1] as const).map(sd => <group key={sd} ref={sd < 0 ? legL : legR} position={[sd * B.torsoR * 0.5, B.hip, 0]} />)}
        {/* arms: pivots at the shoulders; the staff + vial ride the right paw */}
        {([-1, 1] as const).map(sd => (
          <group key={sd} ref={sd < 0 ? armL : armR} position={[sd * B.torsoR * 0.82, B.torsoY + B.torsoR * 0.55, 0.02]}>
            {garb === 'satchel' && sd > 0 && <mesh position={[0, -B.armL - 0.02, 0.02]} rotation={[0.25, 0, 0]}><cylinderGeometry args={[0.018, 0.022, 0.95, 6]} /><meshStandardMaterial color="#6b4a2e" roughness={0.9} /></mesh>}
            {garb === 'scarf' && sd > 0 && <mesh position={[0, -B.armL - 0.06, 0.03]}><cylinderGeometry args={[0.022, 0.026, 0.07, 8]} /><meshStandardMaterial color="#8fd0ea" emissive="#3a8fb0" emissiveIntensity={0.6} roughness={0.3} /></mesh>}
          </group>
        ))}
        {/* garb: cloth, leather, wood. No metal (canon: metal on a Moglin means a hold) */}
        {garb === 'apron' && (
          <group position={[0, B.torsoY - 0.02, B.torsoR * 0.86]}>
            <mesh scale={[1, 1, 0.25]}><boxGeometry args={[B.torsoR * 1.25, B.torsoR * 1.5, 0.06]} /><meshStandardMaterial color="#e6dcc4" roughness={1} /></mesh>
            <mesh position={[0, B.torsoR * 0.1, -B.torsoR * 0.85]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[B.torsoR * 0.98, 0.012, 6, 24]} /><meshStandardMaterial color="#c9b88f" /></mesh>
          </group>
        )}
        {garb === 'satchel' && (
          <>
            <mesh position={[-B.torsoR * 1.0, B.torsoY - 0.02, 0.02]} rotation={[0, 0, 0.1]} castShadow><boxGeometry args={[0.08, 0.15, 0.17]} /><meshStandardMaterial color="#5e3f28" roughness={0.85} /></mesh>
            <mesh position={[0, B.torsoY + 0.04, 0]} rotation={[0, 0, -0.75]} scale={[1, 1, 0.85]}><torusGeometry args={[B.torsoR * 1.03, 0.012, 6, 24]} /><meshStandardMaterial color="#5e3f28" /></mesh>
          </>
        )}
        {garb === 'toolbelt' && (
          <>
            <mesh position={[0, B.torsoY - B.torsoR * 0.55, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.92, 1]}><torusGeometry args={[B.torsoR * 0.97, 0.022, 6, 24]} /><meshStandardMaterial color="#6b4a2e" roughness={0.85} /></mesh>
            <mesh position={[B.torsoR * 0.75, B.torsoY - B.torsoR * 0.7, B.torsoR * 0.55]} rotation={[0, -0.6, 0]}><boxGeometry args={[0.06, 0.07, 0.04]} /><meshStandardMaterial color="#7a5636" /></mesh>
            <mesh position={[-B.torsoR * 0.8, B.torsoY - B.torsoR * 0.55, B.torsoR * 0.5]} rotation={[0.2, 0.5, 0.15]}><boxGeometry args={[0.022, 0.16, 0.03]} /><meshStandardMaterial color="#c8964a" /></mesh>
          </>
        )}
        {/* the head: a pivot at the neck; the face, eyes and ears are joints of their own */}
        <group ref={head} position={[0, B.headPivot, 0]}>
          <group position={[0, H * 0.92, 0]}>
            <group ref={eyes} position={[0, H * 0.1, 0]} />
            {([-1, 1] as const).map(sd => <group key={sd} ref={sd < 0 ? earL : earR} position={[sd * H * 0.62, H * 0.55, -H * 0.05]} rotation={[0, 0, -sd * 0.78]} />)}
            {garb === 'scarf' && <mesh position={[0, -H * 0.88, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[H * 0.62, H * 0.13, 8, 22]} /><meshStandardMaterial color="#6f8a4a" roughness={1} /></mesh>}
          </group>
        </group>
      </group>
    </group>
  )
}
export const MOGLIN_HEIGHT = { plush: BUILD.plush.headPivot + BUILD.plush.headR * 1.92, chibi: BUILD.chibi.headPivot + BUILD.chibi.headR * 1.92 }
export const _TAU = TAU
