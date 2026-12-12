'use client'
// <KeeperFigure look /> : the keeper's body in a scene (BETA M29; the builder is keeper-figure.ts). Rebuilt only when the look
// changes. `drive` (the third-person doll's ref: position, yaw, visible, action) places it; else it stands at the origin.
// `spin` turns it slowly (the creator's preview). The limbs float on their own (poseKeeper).
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BlobAnchor } from './blob-shadows-view'   // BETA M286 s1
import { buildKeeper, poseKeeper } from './keeper-figure'
import { mergeKeeper, disposeMergedKeeper } from './keeper-merge'
import { gunProp, TWIN_L } from './held-gun-prop'
import { handsModelOn, curlBodyHand, handBoneDeg } from './hand-model'   // BETA M513 s3   // M27 slice 4: a peer's held gun on the right hand; M152 s2: the Twins' left gun on the left
import type { Look } from './keeper-look'
import { proportionsFor, type Proportions } from './keeper-proportions'
import type { SculptWear } from './sculpt-wear'   // BETA M301 s2: the owner's dev skin
import { FAR_M } from './sculpt-bake'   // BETA M302: the far bake's distance
import type { DollDrive } from './keeper-doll'
import { applyPoseHint, type PoseHint } from './mp-state'   // BETA M248: a remote keeper's jump / punch / aim hint
import { newPlayer, stepPlayer, restPose, CLIP_LIMBS, KEEPER_CLIPS, type ClipId, type ClipPose, type KeeperClip } from './keeper-clips'   // BETA M295: placeholder clips

/** BETA M295: what a figure is playing, for the checks (window.__keeperClips): 'me' = the local doll, else a peer id */
export const CLIP_PROBE = new Map<string, { clip: ClipId; fade?: number; limbs: Record<string, [number, number, number]> }>()
/** BETA M295: a clip forced onto a figure for a moment (the checks' play(), a way to see cast / hit / fall on demand): probe key -> until (ms) */
export const CLIP_FORCE = new Map<string, { id: ClipId; until: number }>()
if (typeof window !== 'undefined') (window as unknown as { __keeperClips?: unknown }).__keeperClips = {
  /** every figure reporting: { me | peer id: { clip, limbs } } */
  all: () => Object.fromEntries(CLIP_PROBE),
  /** play a clip on the local doll for ms (cosmetic only: the doll's pose, nothing in the game) */
  play: (id: ClipId, ms = 1500) => { CLIP_FORCE.set('me', { id, until: performance.now() + ms }) },
  /** BETA M565 s1: try a clip in place of a built-in one on THIS page only (cosmetic, nothing saved or sent: the checks' keyed-hand
   *  clip); null puts the shipped one back */
  swap: (id: ClipId, clip: KeeperClip | null) => { const was = SWAPPED.get(id) ?? KEEPER_CLIPS[id]; if (!SWAPPED.has(id)) SWAPPED.set(id, was); KEEPER_CLIPS[id] = clip ?? was; if (!clip) SWAPPED.delete(id) },
  /** BETA M565 s1: a figure's mitts as they stand: the hand group's turn (rad), the clip's curls, and each joint bone's turn away
   *  from the bake's pose (deg, off the bone matrices the GPU skins with; null = not a skinned mitt) */
  hands: (key = 'me') => { const g = HAND_PROBE.get(key); if (!g) return null
    return Object.fromEntries((['hand-l', 'hand-r'] as const).map(n => { const o = g.getObjectByName(n); return [n, o ? { r: [o.rotation.x, o.rotation.y, o.rotation.z], c: o.userData.clipCurl ?? null, bones: handBoneDeg(o), ...handReach(g, o) } : null] })) },
}
const SWAPPED = new Map<ClipId, KeeperClip>()
/** BETA M565 s1b (the world check's regression probe): how far the mitt's drawn (skinned) vertices reach from the hand's own origin
 *  (m, world: an exploded or flung mitt reads large), how many it drew, and for hand-r the held gun prop's distance to it */
const HV = new THREE.Vector3(), HO = new THREE.Vector3(), HP = new THREE.Vector3(), HQ = new THREE.Quaternion()
function handReach(g: THREE.Object3D, o: THREE.Object3D): { reach: number; verts: number; gun?: number; gunTurn?: number } {
  g.updateMatrixWorld(true); o.getWorldPosition(HO)
  let reach = 0, verts = 0
  o.traverse(x => { const m = x as THREE.SkinnedMesh; if (!m.isMesh || !m.visible) return
    const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 64))
    for (let i = 0; i < pos.count; i += step) { HV.fromBufferAttribute(pos, i); if (m.isSkinnedMesh) m.applyBoneTransform(i, HV); HV.applyMatrix4(m.matrixWorld); reach = Math.max(reach, HV.distanceTo(HO)); verts++ } })
  const out: { reach: number; verts: number; gun?: number; gunTurn?: number } = { reach: Math.round(reach * 1e3) / 1e3, verts }
  if (o.name === 'hand-r') { const p = g.children.find(c => c.name.startsWith('gun:')); if (p) {
    out.gun = Math.round(p.getWorldPosition(HP).distanceTo(HO) * 1e3) / 1e3
    // M565 s2: how far the gun's turn is off the hand's (deg; 0 = the gun turns with the hand)
    HQ.setFromEuler(o.rotation).multiply(PROP_BASE); out.gunTurn = Math.round(THREE.MathUtils.radToDeg(HQ.angleTo(p.quaternion)) * 10) / 10 } }
  return out
}
/** BETA M565 s1b: ?handrig=0 builds the figures WITHOUT the skinned mitts (the s1 rigid mitt: hand keys turn it but never curl it).
 *  Read once at load (pages drop their query as they go): the world check's before / after frame cost, and a rollback lever. */
const HAND_RIG = typeof location === 'undefined' || (() => { try { return new URLSearchParams(location.search).get('handrig') !== '0' } catch { return true } })()
/** BETA M565 s1: probe key -> the figure's body group (read on demand by __keeperClips.hands) */
export const HAND_PROBE = new Map<string, THREE.Object3D>()
/** BETA M565 s2: which mitts hold a gun prop (the right one for any held gun, the left too for the Twins' left gun) */
export type GunHands = { 'hand-l'?: boolean; 'hand-r'?: boolean }
const NO_CURL = [0, 0, 0, 0] as const
const PROP_BASE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)   // the figure faces +Z; the prop's barrel is built down -Z
/** BETA M565 s2 THE RULE: on a hand that holds a gun the GRIP wins over a clip's finger curls (a gun stays gripped: the mitt sits in
 *  the bake's own grip pose, curls 0); the clip's TURN still applies there and the gun turns with the hand (gunFollowHand). The free
 *  hand plays the clip's curls + turn as keyed. */
export const clipCurlFor = (hand: 'hand-l' | 'hand-r', c: readonly number[], gunHands?: GunHands): readonly number[] => (gunHands?.[hand] ? NO_CURL : c)
/** where a held gun prop sits: at its hand + the grip offset turned by the hand, and turned with it (the prop's own base turn first) */
const GO = new THREE.Vector3(), GQ = new THREE.Quaternion()
export function gunFollowHand(prop: THREE.Object3D, hand: THREE.Object3D, base: THREE.Quaternion) {
  GO.set(0, 0.02, 0.06).applyQuaternion(GQ.setFromEuler(hand.rotation))
  prop.position.set(hand.position.x + GO.x, hand.position.y + GO.y, hand.position.z + GO.z)
  prop.quaternion.copy(GQ).multiply(base)
}
/** Seat every mover at rest + the clip's offset, and the whole figure at the root's (re-seated each frame: nothing accumulates). */
export function applyClipPose(group: THREE.Group, pose: ClipPose, gunHands?: GunHands) {
  const r = pose.root
  group.position.set(r.p[0], r.p[1], r.p[2]); group.rotation.set(r.r[0], r.r[1], r.r[2]); group.scale.set(1, r.s, 1)
  for (const l of CLIP_LIMBS) {
    if (l === 'root') continue
    const o = group.getObjectByName(l); if (!o) continue
    const rest = (o.userData.rest ??= o.position.clone()) as THREE.Vector3, q = pose[l].p
    o.position.set(rest.x + q[0], rest.y + q[1], rest.z + q[2])
    if (l === 'hand-l' || l === 'hand-r') {   // BETA M565 s1: a hand key's turn (about the mitt's centre) + finger curls
      const r = pose[l].r, c = clipCurlFor(l, pose[l].c, gunHands)   // M565 s2: a gun hand keeps its grip
      o.rotation.set(r[0], r[1], r[2])
      if (curlBodyHand(o, c)) o.userData.clipCurl = c
    }
  }
}

export function KeeperFigure({ look, drive, spin = 0, yaw = 0, gun = null, shape, walk, hint, clip, probe, sculpt = null }: { look: Look; drive?: React.MutableRefObject<DollDrive>; spin?: number; yaw?: number
  /** BETA M301 s2: the owner's sculpted pieces to wear (sculpt-wear.ts useSculptWear: null for everyone else) */
  sculpt?: SculptWear | null
  /** BETA M103: proportions to build with instead of the shipped ones (the body bench's live sliders) */
  shape?: Proportions
  /** BETA M27 slice 4: a gun id held in the right hand (a remote keeper's), null = hands empty */
  gun?: string | null
  /** BETA M156: a remote keeper's walk amount, read each frame (0 stands, 0.6 walks, 1 runs) */
  walk?: React.RefObject<number>
  /** BETA M248: a remote keeper's pose hint (feet tuck, hands up, punch, aim), read each frame on top of the walk */
  hint?: React.RefObject<PoseHint>
  /** BETA M295: a remote keeper's clip (keeper-clips clipForPeer), read each frame; set = clips instead of walk + hint */
  clip?: React.RefObject<{ id: ClipId; rate: number }>
  /** BETA M295: the CLIP_PROBE key this figure reports under */
  probe?: string }) {
  // M154 follow-up: merged after sizing (keeper-merge.ts), so the dials still drive everything and a new look / shape re-merges
  const grip = !!gun && handsModelOn()   // BETA M513 s3: a held gun closes the modelled right mitt round it
  // M565 s1: handRig = skinned mitts, so the clips' hand keys turn + curl them per frame
  const bodyNear = useMemo(() => mergeKeeper(buildKeeper(look, shape ?? proportionsFor(look), { ...(sculpt ? { sculpt } : {}), ...(grip ? { grip } : {}), handRig: HAND_RIG })), [look, shape, sculpt, grip])
  const body = bodyNear
  // M302: the owner's FAR body (his baked FAR pieces), shown instead of the near one beyond FAR_M from the camera (one figure, two LODs)
  const farBody = useMemo(() => (sculpt?.far ? mergeKeeper(buildKeeper(look, shape ?? proportionsFor(look), { sculpt: sculpt.far, handRig: HAND_RIG })) : null), [look, shape, sculpt])
  useEffect(() => () => { if (farBody) { disposeMergedKeeper(farBody.group); farBody.group.clear() } }, [farBody])
  const lod = useRef<{ far: boolean; dist: number }>({ far: false, dist: 0 })
  useEffect(() => {   // M301 s2: which pieces the local keeper wears, for the checks (null = the shape's own torso)
    if (probe !== 'me') return
    const w = window as unknown as { __keeperSculpt?: unknown }
    w.__keeperSculpt = body.group.userData.sculpt ?? null
    // M301 s3: each foot: wearing a shoe?, its merged vertex counts, where it is in the world (the clips move the foot group)
    // M302: which LOD shows + the triangles the visible body draws for each worn piece (the scene's own geometry)
    ;(w as { __keeperLod?: unknown }).__keeperLod = () => {
      const show = lod.current.far && farBody ? farBody : body, tris = (show.group.userData.sculpt as { tris?: Record<string, number> } | undefined)?.tris ?? null
      let drawn = 0
      show.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.visible) drawn += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 })
      return { lod: lod.current.far && farBody ? 'far' : 'near', dist: lod.current.dist, hasFar: !!farBody, baked: (show.group.userData.sculpt as { baked?: string[] } | undefined)?.baked ?? [], tris, drawn, nearVisible: body.group.visible, farVisible: !!farBody?.group.visible }
    }
    ;(w as { __keeperFeet?: unknown }).__keeperFeet = () => (['foot-l', 'foot-r'] as const).map(n => {
      const f = body.group.getObjectByName(n); if (!f) return null
      const v = new THREE.Vector3(); f.getWorldPosition(v)
      const verts: number[] = []
      f.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) verts.push(m.geometry.attributes.position.count) })
      return { name: n, shoe: !!f.userData.shoe, verts, world: [v.x, v.y, v.z], local: [f.position.x, f.position.y, f.position.z] }
    })
  }, [body, farBody, probe])
  // the gun rides the BODY, following 'hand-r' each frame (the hand mesh is scaled to a mitten: a child would shrink with it)
  const prop = useRef<THREE.Group | null>(null), propL = useRef<THREE.Object3D | null>(null), gunHands = useRef<GunHands | undefined>(undefined)
  useEffect(() => {
    if (!gun) return
    const g = gunProp(gun); g.rotation.y = Math.PI   // the figure faces +Z; the prop's barrel is built down -Z
    const l = g.getObjectByName(TWIN_L)   // M152 s2: the Twins' left gun rides the LEFT hand
    if (l) { g.remove(l); l.rotation.y = Math.PI; body.group.add(l); propL.current = l }
    body.group.add(g); prop.current = g
    gunHands.current = { 'hand-r': true, 'hand-l': !!l }   // M565 s2: these mitts keep their grip under a clip's curls
    return () => { body.group.remove(g); if (l) body.group.remove(l); prop.current = null; propL.current = null; gunHands.current = undefined }
  }, [gun, body])
  const host = useRef<THREE.Group>(null)
  const t = useRef(0)
  const player = useRef(newPlayer()), pose = useRef(restPose()), scratch = useRef(restPose())   // M295
  useEffect(() => () => { if (probe) CLIP_PROBE.delete(probe) }, [probe])
  useEffect(() => { if (!probe) return; HAND_PROBE.set(probe, bodyNear.group); return () => { HAND_PROBE.delete(probe) } }, [probe, bodyNear])   // M565 s1
  useEffect(() => () => { disposeMergedKeeper(body.group); body.group.clear() }, [body])   // merged geometry is the figure's own; materials are shared
  const wp = useRef(new THREE.Vector3()), handR = useRef(new THREE.Vector3())   // handR: the scratch d.handR is written into (never a new one in the frame)
  useFrame((st, dt) => {
    t.current += Math.min(dt, 0.1)
    const h = host.current; if (!h) return
    // M302: near / far body by camera distance (window.__sculptLodM = a check's nearer switch distance)
    let body = bodyNear
    if (farBody) {
      const dist = st.camera.position.distanceTo(h.getWorldPosition(wp.current)), at = (window as unknown as { __sculptLodM?: number }).__sculptLodM ?? FAR_M
      const far = dist > at
      lod.current = { far, dist }
      bodyNear.group.visible = !far; farBody.group.visible = far
      if (far) body = farBody
    } else if (!bodyNear.group.visible) bodyNear.group.visible = true
    const d = drive?.current
    if (d) {
      h.visible = d.visible; if (!d.visible) return
      h.position.set(d.x, d.y, d.z); h.rotation.set(0, d.yaw, 0)
      const f = probe ? CLIP_FORCE.get(probe) : undefined, want = f && performance.now() < f.until ? f.id : d.clip
      if (want) applyClipPose(body.group, stepPlayer(player.current, want, f && want === f.id ? 1 : d.clipRate ?? d.rate, dt, pose.current, scratch.current), gunHands.current)   // M295
      else poseKeeper(body, t.current, d.action === 'run' ? 1 : d.action === 'walk' ? 0.6 : 0)
      d.handR = body.group.getObjectByName('hand-r')?.getWorldPosition(d.handR ?? handR.current)   // M136: the gather tether starts here
    } else {
      if (spin) h.rotation.y += dt * spin
      const c = clip?.current
      if (c) applyClipPose(body.group, stepPlayer(player.current, c.id, c.rate, dt, pose.current, scratch.current), gunHands.current)   // M295: the peer plays the same clips; M565 s2: a gun hand keeps its grip
      else {
        poseKeeper(body, t.current, walk?.current ?? 0)
        if (hint?.current) applyPoseHint(body.group, hint.current)
      }
    }
    if (probe) {   // M295: limb positions for the checks (the subject's own transforms, not where the figure stands)
      const limbs: Record<string, [number, number, number]> = {}
      for (const l of CLIP_LIMBS) { const o = l === 'root' ? body.group : body.group.getObjectByName(l); if (o) limbs[l] = [o.position.x, o.position.y, o.position.z] }
      CLIP_PROBE.set(probe, { clip: player.current.id, fade: player.current.fade, limbs })   // M565 s2: fade < 1 = still crossfading into the clip
    }
    // M565 s2: the gun follows its hand's place AND turn (a clip's hand key turns the mitt; the gun stays in the fist)
    const hand = prop.current && body.group.getObjectByName('hand-r')
    if (prop.current && hand) gunFollowHand(prop.current, hand, PROP_BASE)
    const handL = propL.current && body.group.getObjectByName('hand-l')
    if (propL.current && handL) gunFollowHand(propL.current, handL, PROP_BASE)
  })
  return <group ref={host} rotation-y={yaw}><BlobAnchor r={0.3} kind="keeper" /><primitive object={body.group} />{farBody && <primitive object={farBody.group} />}</group>   // M286 s1: the blob anchor
}
