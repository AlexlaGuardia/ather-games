'use client'
// THE ALKIN NPC, MODELLED (2026-11-18, sprites / Jin 5 a591750b). Alex: "we should start working on the npcs models",
// then PICKED THE CARTOON LOOK from five (hub 11-18; the reference is docs/looks/alkin-looks.html › STYLES 'toon' +
// build()). This file is that build() on a joint hierarchy so it can move: head 1:3 of the height, long-ish limbs,
// big white eyes with dark pupils, MeshToonMaterial on a 3-step gradient (90/170/255, nearest), an inverted-hull ink
// outline at 1.07x (#1b140e, BackSide). Ears are SMALL + POINTED (canon, Magii RULED 11-19: Alkin ears small and pointed; the creator's EAR petal, shared).
//
// ⚠ PLACEHOLDER LOOKS. No canon look exists for Gregory or any NPC (asked of Magii 11-18). A NAMED NPC carries only
// the colours its old blockout already shipped with (Greg's purple robe + wide hat); an unnamed one (a clerk, a smith)
// gets colours drawn from its id: random across folk, fixed for life, the same on every device (the furOf rule).
//
// ★ BETA M303 s2: the per-part meshes are GONE. A folk is folk-figure.ts's figure on the NPC builder (Greg's), 3 skinned draws,
// the one NPC ink + toon ramp + unlit face pass; this file keeps the looks, the poses and the shared materials.
import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useNpcFace } from './use-npc-face'
import type { IdleSpec } from './npc-idle'   // M229 s2
import * as THREE from 'three'
import { BlobAnchor } from './blob-shadows-view'   // BETA M286 s1
import { FIGURE_BONES, figureSkinned, figureSphere, jointSkeleton, jointSkinned } from './figure-skin'   // BETA M303 s2: 3 skinned draws
import { NPC_INK } from './moglin-dials'   // BETA M303 s2: the one NPC ink
import { folkFigure, FOLK_FRAME, FOLK_WORK } from './folk-figure'
import { VEYRA_LOOK } from './veyra-looks'   // BETA M421: Alex's pick, option B
import type { JointName } from './friend-figure'

export type FolkPose = 'stand' | 'sit'
export type FolkAction = 'idle' | 'talk' | 'wave' | 'walk' | 'perform' | 'work' | 'lookup'   // walk: BETA M32 (Greg's tour), legs swing from the hip; perform: M317 (a stage set, no instrument); work / lookup: M535 s2 (Hollis bent over a casing / looking up from it in a talk)
export interface FolkLook {
  skin: string; hair: string; shirt: string; apron: string | null; trouser: string; boot: string
  /** a robe to the ankles instead of shirt + trousers (Greg) */
  robe?: boolean
  hat?: 'none' | 'wide' | 'cap'
  hatColor?: string
  beard?: boolean
  /** M30 (Gregory's locked look, additive): a waistcoat over the shirt, spectacles, a pencil behind the right ear, crinkled eye corners */
  vest?: string
  specs?: boolean
  pencil?: boolean
  crinkle?: boolean
  /** body build: girth widens x/z, height scales y (1 = the standard rig) */
  build?: { girth?: number; height?: number }
  /** BETA M421 (Veyra's sheet; additive, absent = the folk as before): eye colour, lashes, the mouth, long hair past the
   *  shoulders (+ streak locks in a second colour), a scarf at the neck, a cloak down the back, shoulder plates, bracers, mana marks */
  eye?: string
  lash?: boolean
  mouth?: 'grin' | 'smile' | 'small'
  hairLong?: boolean
  streak?: string
  scarf?: string
  cloak?: string
  plates?: string
  bracer?: string
  marks?: string
  /** BETA M535 s2 (Hollis, additive): a jeweller's lens in the right eye (its brass colour), and a casing held in both hands (its colour,
   *  dead grey). A look with a casing works it at its door (action 'work') and looks up from it in a talk ('lookup'). */
  lens?: string
  casing?: string
  /** BETA M535 s5 (Hollis's RULED look, design-briefs/hollis-look.md; additive): goggles pushed up on the brow (their strap colour), the
   *  lens's cord (its colour: from the lens down to his chest), a patched vest (the patch colour) with pockets, sleeves rolled to the
   *  elbow, messy hair (locks every way) */
  goggles?: string
  cord?: string
  patch?: string
  pockets?: boolean
  rolled?: boolean
  messy?: boolean
}

const SKINS = ['#e8b98f', '#f1d2b6', '#c99470', '#a8734f', '#7d5236', '#f4dcc8']
// M303 s2 (NPC style: warm earth tones, never grey): the ash-grey + the black hair, the slate shirts and trousers warmed
const HAIRS = ['#5a3a24', '#2b1d14', '#7a4a26', '#b9853f', '#d8c08a', '#a08a6c', '#2e1f17', '#9c3f22']
const SHIRTS = ['#5a6e48', '#5b3f2e', '#6d6a3a', '#7a2f2f', '#3a4a2a', '#6a4a5a', '#8a6a3f', '#7a5a3a']
const APRONS: readonly (string | null)[] = ['#c9a06a', '#d8d0bc', '#8a5a3a', '#6a5a4a', null, null]
const TROUSERS = ['#4a3b2c', '#4a3b2a', '#3e3428', '#5a4a3a']
const BOOTS = ['#2a221b', '#3a2a1c', '#1f1a16']
const hash = (s: string, salt = 0) => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 2166136261 ^ salt)
const pick = <T,>(xs: readonly T[], id: string, salt: number) => xs[hash(id, salt) % xs.length]

/** Looks for NPCs with a name. Only colours an old blockout already showed; see the header. */
export const NAMED_LOOKS: Readonly<Record<string, FolkLook>> = {
  // the plot-scene blockout since 11-13: a purple robe, a pale face, a wide hat with a pointed crown
  // LOCKED 11-18 (design-briefs/gregory-look.md, "shopkeeper-uncle"): round, short, spectacles, crinkly eyes, waistcoat over
  // shirtsleeves, a pencil behind one ear. No staff, no robe, no beard, no hat, no weapon. Colours are Jin's within that.
  gregory: { skin: '#eccdab', hair: '#dcd7cb', shirt: '#e9dfc6', vest: '#5f6b4a', apron: null, trouser: '#5a4632', boot: '#3a2a1c', hat: 'none', beard: false, specs: true, pencil: true, crinkle: true, build: { girth: 1.28, height: 0.9 } },
  // BETA M421 (Alex picked 12-04): option B, the harbor-master's long charcoal coat over a crimson vest, on her LOCKED canon
  // colours (shared/veyra-looks.ts). Every Veyra spot that draws folkLook('veyra') (the continent Station door) wears it.
  veyra: VEYRA_LOOK,
  // BETA M535 s2 (Alex picked option A 12-10): Hollis at the manatech shop, bent over a casing, the lens in his eye (both signed).
  // M535 s5: his RULED look (Alex + Magii 12-10, CANON/design-briefs/hollis-look.md "young wiry maker"): a younger adult, thin and wiry
  // (girth 0.86, the standard height), messy hair, clean-shaven, a PATCHED WORK VEST with pockets over a plain shirt, sleeves rolled,
  // goggles pushed up, the lens screwed into his right eye at the bench, its cord down to his chest. NO apron (the brief: never a
  // leather-apron smith). Jin's palette: warm working tones inside the townsfolk law (oatmeal shirt, rust-brown vest, ochre patches).
  hollis: { skin: '#e2ad84', hair: '#6a4026', shirt: '#d4bf94', vest: '#86532f', apron: null, trouser: '#4a3b2c', boot: '#3a2a1c', hat: 'none', beard: false, lens: '#b08a46', casing: '#7d7b76',
    build: { girth: 0.86 }, goggles: '#4a3324', cord: '#2e1f17', patch: '#c08a4a', pockets: true, rolled: true, messy: true },
}
/** An NPC's look: its named look, else colours drawn from its id (fixed for life, the same everywhere). */
export function folkLook(id: string): FolkLook {
  if (NAMED_LOOKS[id]) return NAMED_LOOKS[id]
  const h = hash(id, 7)
  return {
    skin: pick(SKINS, id, 1), hair: pick(HAIRS, id, 2), shirt: pick(SHIRTS, id, 3), apron: pick(APRONS, id, 4),
    trouser: pick(TROUSERS, id, 5), boot: pick(BOOTS, id, 6), hat: (['none', 'none', 'none', 'cap'] as const)[h % 4],
    hatColor: pick(SHIRTS, id, 8), beard: (h >> 3) % 5 === 0,
  }
}

// The old rig's crown + eye line (metres), kept by the M303 s2 figure (folk-figure.ts FOLK_FRAME) so tags + talk cameras hold.
const H = 0.5, HY = 0.55 + 0.62 + H * 0.55
/** Crown height, for a name tag / talk camera. */
export const FOLK_HEIGHT = HY + H * 0.55
export const FOLK_EYE_Y = HY + H * 0.02

// ── shared GPU resources (module-level: one per page, every NPC reuses them) ────────────────────────────────────────
let grad: THREE.DataTexture | null = null, ink: THREE.MeshBasicMaterial | null = null
let mats: { toon: THREE.MeshToonMaterial; flat: THREE.MeshBasicMaterial } | null = null
/** the toon ramp (3 steps, nearest), for a rig that brings its own material */
export const folkRamp = () => {
  if (!grad) { grad = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true }
  return grad
}
/** the ink hull's material: the one NPC ink (M303 s2), back faces */
export const folkInk = () => (ink ??= new THREE.MeshBasicMaterial({ color: NPC_INK, side: THREE.BackSide }))
/** the figures' two vertex-coloured materials: toon on the ramp, and the unlit face / eyes pass (M303 s2: moved here from friend-model) */
export const figureMats = () => (mats ??= { toon: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: folkRamp() }), flat: new THREE.MeshBasicMaterial({ vertexColors: true }) })

export interface FolkJoints { head: THREE.Object3D | null; body: THREE.Object3D | null; eyes: THREE.Object3D | null; armL: THREE.Object3D | null; armR: THREE.Object3D | null; legL: THREE.Object3D | null; legR: THREE.Object3D | null }
/** One frame of an action at time t (the rig's joints; friend-model.tsx poses its merged figures with the same one). */
const WORK_EASE = new WeakMap<THREE.Object3D, { lean?: number; hp?: number }>()   // M535 s2
export function poseFolk(j: FolkJoints, action: FolkAction, t: number, seed: number) {
  let yaw = Math.sin(t * 0.37 + seed) * 0.16, pitch = 0, roll = 0
  let aL = 0, aR = 0, sL = 0, sR = 0   // pitch (forward -) and swing out, per arm
  if (action === 'talk') {   // one hand making the point, the head with it
    const ph = t * 2.6
    aR = -0.9 + Math.sin(ph) * 0.25; sR = 0.2 + Math.sin(ph * 0.5) * 0.15; yaw = Math.sin(ph * 0.5) * 0.12; pitch = Math.sin(ph) * 0.05
  } else if (action === 'wave') {
    sR = 2.5 + Math.sin(t * 6) * 0.3; roll = 0.08; yaw = 0
  } else if (action === 'perform') {   // M317: on stage, no instrument: both arms up and out to the crowd, the head nodding to a beat, a sway
    const ph = t * 4.4
    aL = -1.1 + Math.sin(ph * 0.5) * 0.25; aR = -1.1 - Math.sin(ph * 0.5) * 0.25; sL = 0.55 + Math.sin(ph * 0.25) * 0.2; sR = 0.55 - Math.sin(ph * 0.25) * 0.2
    yaw = Math.sin(t * 0.9 + seed) * 0.22; pitch = Math.max(0, Math.sin(ph)) * 0.12; roll = Math.sin(t * 2.2) * 0.06
  } else if (action === 'walk') {   // M32: a stride at ~1.9 steps/s (speed scales it); arms counter-swing, a step's bob
    const ph = t * 6
    aL = Math.sin(ph) * 0.45; aR = -aL; yaw = 0
  } else if (action === 'work' || action === 'lookup') {   // M535 s2: both mittens on the casing; at work the head down to it, a screw being turned
    const W = FOLK_WORK, tw = Math.sin(t * 3.1 + seed) * 0.035
    aL = W.ARM; aR = W.ARM + (action === 'work' ? tw : 0); sL = W.IN; sR = W.IN
    yaw = action === 'work' ? Math.sin(t * 0.5 + seed) * 0.05 : 0; pitch = action === 'work' ? W.HEAD + Math.sin(t * 0.8) * 0.03 : W.LIFT_HEAD
  } else {
    aL = Math.sin(t * 1.8) * 0.03; aR = -aL
  }
  // M535 s2: the hip bend (work / lookup), eased so the look-up reads as a move, not a cut. The torso tips forward about the hip
  // (the root turns, then shifts back so the hip stays put); the legs counter it and stay plumb. Head pitch eases with it.
  // the ease state lives in a WeakMap on the root, not its userData: r3f replaces a JSX userData on every re-render (a talk starting is one)
  const wk = action === 'work' || action === 'lookup', bd = j.body ? (WORK_EASE.get(j.body) ?? (wk ? WORK_EASE.set(j.body, {}).get(j.body) : undefined)) : undefined
  let lean = 0
  if (bd && (wk || bd.lean)) {
    const k = 0.12, tl = action === 'work' ? FOLK_WORK.LEAN : action === 'lookup' ? FOLK_WORK.LIFT_LEAN : 0
    lean = bd.lean = (bd.lean ?? 0) + (tl - (bd.lean ?? 0)) * k
    if (wk) pitch = bd.hp = (bd.hp ?? pitch) + (pitch - (bd.hp ?? pitch)) * k
    if (!wk && Math.abs(lean) < 1e-3) { bd.lean = 0; lean = 0; delete bd.hp }
  }
  const stride = action === 'walk' ? Math.sin(t * 6) * 0.5 : 0
  if (j.legL) j.legL.rotation.x = -stride - lean
  if (j.legR) j.legR.rotation.x = stride - lean
  if (j.body) j.body.position.y = action === 'walk' ? Math.abs(Math.cos(t * 6)) * 0.03 : action === 'perform' ? Math.abs(Math.sin(t * 2.2)) * 0.04 : Math.sin(t * 1.8) * 0.006
  if (j.body && (lean || j.body.rotation.x)) {   // M535 s2: only a leaning rig is touched here (the other rigs keep their roots as set)
    j.body.rotation.x = lean; j.body.position.z = -FOLK_FRAME.HIP * Math.sin(lean); j.body.position.y += FOLK_FRAME.HIP * (1 - Math.cos(lean))
  }
  if (j.head) j.head.rotation.set(pitch, yaw, roll)
  if (j.armL) j.armL.rotation.set(aL, 0, -sL)
  if (j.armR) j.armR.rotation.set(aR, 0, sR)
  if (j.eyes) j.eyes.scale.y = ((t + seed) % 4.1) < 0.12 ? 0.15 : 1
}

/** how far a folk's arms hang out from the shoulder (rad) */
export const FOLK_SPLAY = 0.12

/** ★ BETA M303 s2: a folk is the NPC builder's figure (folk-figure.ts; the game's Greg is GregModel, his own locked figure), drawn as
 *  FIGURE_SKINNED_CALLS (3) skinned draws on the rig's joints (toon / ink / flat), posed by poseFolk exactly as before. Was a
 *  toon + an ink mesh per part (~2 draws a part, ~40 a folk). */
export function FolkModel({ look, action = 'idle', seed = 0, speed = 1, pose = 'stand', idle }: { look: FolkLook; action?: FolkAction; seed?: number; speed?: number; pose?: FolkPose; idle?: IdleSpec }) {
  const f = folkFigure(look), m = figureMats(), sit = pose === 'sit', gx = look.build?.girth ?? 1, gy = look.build?.height ?? 1
  const j = useRef<Record<JointName | 'eyes', THREE.Object3D | null>>({ body: null, head: null, armL: null, armR: null, legL: null, legR: null, eyes: null })
  const root = useRef<THREE.Group>(null)
  const t = useRef(seed * 1.3)
  const face = useNpcFace('folk', sit, action === 'idle' ? idle : null, seed)   // M229 s1: turns to the keeper in a talk
  useFrame((_, dt) => { poseFolk({ ...j.current, body: root.current, ...(sit ? { legL: null, legR: null } : {}) }, face.moving() ? 'walk' : action, t.current += Math.min(0.05, dt) * speed, seed); face.head(j.current.head, true) })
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
    <BlobAnchor r={0.3 * gx} kind="folk" />{/* M286 s1 */}
    <group scale={[gx, gy, gx]}>
    <group ref={root} userData={{ folk: pose }}>
      {(Object.keys(f.joints) as JointName[]).map(n => {
        const leg = n === 'legL' || n === 'legR', J = sit && leg ? f.sit[n] : f.joints[n], s = n === 'armL' ? -1 : n === 'armR' ? 1 : 0
        return (
          <group key={sit && leg ? `${n}:sit` : n} ref={o => { j.current[n] = o }} position={J.at}>
            <group rotation={[0, 0, s * FOLK_SPLAY]} ref={o => { bone.current[n] = o }}>
              {n === 'head' && <group ref={o => { j.current.eyes = o; bone.current.eyes = o }} position={f.eyesAt} />}
            </group>
          </group>
        )
      })}
    </group>
    </group>
    </group>
  )
}
