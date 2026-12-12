'use client'
// ── THE KEEPER'S HANDS IN THE OPEN WORLD: two gloves at the bottom of the frame (Alex 11-17) ──────────────────────────────
// v1 (1e132daa) mounted the voxel rig, which jittered on a run for two reasons: it moved in its OWN useFrame, mounted ahead
// of the walker, so every frame it copied the camera's pose from the frame before (a one-frame lag that reads as shake at
// 6.5 m/s); and it measured speed and airborne off the camera's travel. This mount fixes both:
//   · the page calls `api.current.step(...)` from the walker's onTick, AFTER the walker placed the camera, so the gloves
//     are posed against this frame's camera, never last frame's;
//   · the pose (fp-hands-pose.ts) reads the walker's own speed and airborne flag, and every output is eased.
// The look is Alex's ask: both hands just barely showing, alternating as you run; a jump throws both up, the right higher.
//
// Placeholder craft, the Keeper Body Bench's parts (keeper-doll.tsx): the right is the glove with one dim seat (it lights
// on a cast), the left wrist wears the bracelet, cord-whipped cuffs, no metal, no skin.
//
// ── DRAWN OVER THE WORLD (the voxel rig's trick, voxel3d/hands.ts) ──
// Every hand part is in the TRANSPARENT list (transparent, opacity 1) at renderOrder ORDER, and an invisible sentinel at
// ORDER - 1 clears the depth buffer in onBeforeRender: three draws the transparent list last, sorted by renderOrder, so the
// clear lands after the whole world and before the hands, which then depth-test only against each other.
import { useLook } from './look-store'
import { gemGlow, gemTalk, GEM_TALK_COLOR } from './morel'   // M33: the gem pulses when Morel's count changes
import { OPT } from './keeper-look'
import { useEffect, useImperativeHandle, useMemo, useRef, forwardRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { newFpState, stepFpHands, loadFpTune, FP, fpLive, fpGrip, type FpInput, type HandPose } from './fp-hands-pose'
import { loadActions } from './fp-actions'
import { useMoveFx } from './move-fx-view'
import { handsModelOn, bakeHand, bakeHandPose, curledPose, curlsZero, HAND_POSES, fpFrame, noteHand, HAND_COLORS, leatherOf, FP_LEATHER_GLOW, RING_COLOR, type HandPoseId } from './hand-model'   // BETA M513 s2   // M292: a cast's saved Move Workbench look, from the glove

export const ORDER = 1000
const C = { glove: '#6e4a2c', cuff: '#b9a582', cord: '#7a5a35', seat: '#7fb6d9', bracelet: '#8a6a3c' }
/** the glove's seat = the gem (M33: Morel's colour too, game-hud MOREL_GEM) */
export const SEAT_COLOR = C.seat

export interface OpenHandsApi { step: (i: FpInput, dt: number) => void; seat: (lit: number) => void; /** where the right mitten is, in the world, as posed this frame (M136's tether) */ right: (out: THREE.Vector3) => THREE.Vector3 }

/** BETA M513 s2: the modelled mitt's size in the first-person frame (m per model unit; the oval is ~0.11 m wide) */
export const FP_MODEL_SIZE = 0.075
export function buildHand(side: 1 | -1, seatMat: THREE.MeshStandardMaterial | null, mitten: string = C.glove, pose: HandPoseId = 'rest'): THREE.Group {
  const g = new THREE.Group()
  const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, transparent: true, opacity: 1 })
  const mit = mat(mitten); mit.userData.mitten = true   // M29: the keeper's own mittens, in their hands colour (tintMittens)
  const part = (geo: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], r: [number, number, number] = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(...p); mesh.rotation.set(...r); mesh.renderOrder = ORDER; mesh.frustumCulled = false; g.add(mesh)
    return mesh
  }
  // ★ BETA M513 s2 (?hands=model): the stitched leather mitt (hand-model.ts), posed + baked; the same seat / bracelet vessels
  if (handsModelOn()) {
    const h = bakeHand(pose, fpFrame(side, FP_MODEL_SIZE), `fp${side}`)
    // s4: leather, not the raw hands colour, and a glow of its own so no first-person light takes it to black (hand-model LEATHER)
    const glow = (m: THREE.MeshStandardMaterial) => { m.roughness = 0.8; m.emissive.copy(m.color).multiplyScalar(FP_LEATHER_GLOW); return m }
    mit.userData.leather = true; mit.color.set(leatherOf(mitten)); glow(mit)
    // M562 s2: each baked mesh names its part (userData.hpart), so the finger sliders can swap in a re-baked hand (curlHand)
    part(h.glove, mit, [0, 0, 0]).userData.hpart = 'glove'; part(h.stitch, glow(mat(HAND_COLORS.stitch)), [0, 0, 0]).userData.hpart = 'stitch'
    part(h.cuff, glow(mat(HAND_COLORS.cuff)), [0, 0, 0]).userData.hpart = 'cuff'; part(h.cord, glow(mat(HAND_COLORS.cord)), [0, 0, 0]).userData.hpart = 'cord'
    if (seatMat) part(h.gem, seatMat, [0, 0, 0]).userData.hpart = 'gem'
    else { const ring = glow(mat(RING_COLOR)); ring.metalness = 0.3; ring.roughness = 0.45; ring.userData.bracelet = true; part(h.ring, ring, [0, 0, 0]).userData.hpart = 'ring' }   // s4: the bracelet baked ON the cuff (snug)
    g.userData.fpSide = side
    noteHand(g, 'fp', pose)
    return g
  }
  // ★ M29 (Alex 11-19: the POV matches the body): every keeper has FLOATING LIMBS, so the hand is the body's MITTEN: a
  // rounded mitt and a thumb across, floating with no wrist or sleeve (the old cuff + cord went with the arms). The canon
  // vessels stay: the glove's seat on the right, the bracelet round the left mitten's base.
  const ball = new THREE.SphereGeometry(1, 16, 12); ball.scale(0.056, 0.066, 0.042)
  part(ball, mit, [0, 0, 0])
  part(new THREE.CapsuleGeometry(0.019, 0.04, 3, 8), mit, [side * -0.043, -0.012, -0.026], [0, 0, side * 1.2])
  if (seatMat) part(new THREE.IcosahedronGeometry(0.02, 0), seatMat, [0, 0.012, 0.04])                     // the glove's seat, facing you
  else part(new THREE.TorusGeometry(0.05, 0.011, 6, 18), mat(C.bracelet), [0, -0.05, 0.003], [Math.PI / 2, 0, 0])   // the bracelet, round the mitten's base
  return g
}

/** M562 s4 (Alex 12-12 "only when gripping"): the curls a mitt wears now: the RIGHT one round the rinstick takes the grip set */
export const fpCurls = (side: 1 | -1) => side === 1 && fpGrip.rod > 0
  ? { index: FP.GRIP_CURL_INDEX, middle: FP.GRIP_CURL_MIDDLE, flipper: FP.GRIP_CURL_FLIPPER, thumb: FP.GRIP_CURL_THUMB }
  : { index: FP.CURL_INDEX, middle: FP.CURL_MIDDLE, flipper: FP.CURL_FLIPPER, thumb: FP.CURL_THUMB }
/** the curls as one string, so a change is cheap to spot every frame */
const curlSigOf = (side: 1 | -1) => { const c = fpCurls(side); return `${c.index}|${c.middle}|${c.flipper}|${c.thumb}` }
/** M562 s2: re-bake a modelled first-person hand (buildHand) with the tune's finger curls. All zero = the cached rest bake, the
 *  hand exactly as before; otherwise an own bake, whose geometries are disposed when the next one replaces them. */
export function curlHand(g: THREE.Object3D) {
  const side = g.userData.fpSide as 1 | -1 | undefined; if (!side) return
  const c = fpCurls(side)
  const frame = fpFrame(side, FP_MODEL_SIZE), own = !curlsZero(c)
  const h = own ? bakeHandPose(curledPose(HAND_POSES.rest, c), frame) : bakeHand('rest', frame, `fp${side}`)
  for (const o of g.children) {
    const m = o as THREE.Mesh, p = m.userData?.hpart as keyof typeof h | undefined; if (!m.isMesh || !p) continue
    const old = m.geometry; m.geometry = h[p] as THREE.BufferGeometry; if (old.userData.ownBake && old !== m.geometry) old.dispose()
    if (own) m.geometry.userData.ownBake = true
  }
}

/** Recolour a built hand's mittens (the look changed). */
export function tintMittens(hand: THREE.Object3D, color: string) {
  hand.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!m?.userData?.mitten) return
    if (m.userData.leather) { m.color.set(leatherOf(color)); m.emissive.copy(m.color).multiplyScalar(FP_LEATHER_GLOW) } else m.color.set(color) })   // s4: the model mitt is leather dyed by it
}

/** `held` (M45): what the keeper holds, floated over the RIGHT mitten (ather/held-item.tsx); it rides and hides with the hand. */
export const OpenHands = forwardRef<OpenHandsApi, { held?: ReactNode }>(function OpenHands({ held }, ref) {
  const { camera, scene } = useThree()
  const seatMat = useMemo(() => new THREE.MeshStandardMaterial({ color: C.seat, emissive: new THREE.Color(C.seat), emissiveIntensity: 0.4, roughness: 0.3, transparent: true, opacity: 1 }), [])
  const rig = useMemo(() => {
    const root = new THREE.Group()
    const R = buildHand(1, seatMat), L = buildHand(-1, null)
    // the sentinel: clears depth after the world, before the hands
    const sentinel = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    sentinel.renderOrder = ORDER - 1; sentinel.frustumCulled = false; sentinel.position.set(0, 0, -0.3)
    sentinel.onBeforeRender = (renderer) => renderer.clearDepth()
    root.add(sentinel, R, L)
    return { root, R, L }
  }, [seatMat])
  const look = useLook()
  useEffect(() => { const c = OPT.accent[look.accent]; tintMittens(rig.R, c); tintMittens(rig.L, c) }, [look.accent, rig])
  // probe for creator-check (reading only): the right mitten's colour as drawn
  useEffect(() => {
    (window as unknown as { __fpHands?: unknown }).__fpHands = () => { let c = ''; rig.R.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!c && m?.userData?.mitten) c = '#' + m.color.getHexString() }); return c }
  }, [rig])
  const st = useRef(newFpState()), curlSig = useRef({ R: '0|0|0|0', L: '0|0|0|0' })   // buildHand bakes the rest hand: curls all zero, whatever FP holds yet
  const place = (o: THREE.Group, p: HandPose) => { o.position.set(p.x, p.y, p.z); o.quaternion.set(p.q[0], p.q[1], p.q[2], p.q[3]);   /* 11-21: the orientation, slerped (fp-hands-pose HandPose.q) */ o.scale.setScalar(FP.SCALE) }
  useImperativeHandle(ref, () => ({
    step: (i, dt) => {
      const { R, L } = stepFpHands(st.current, i, Math.min(dt, 0.1))
      fpLive.hold = st.current.hold   // the held item (ather/held-item.tsx) grows in as the mitt turns
      rig.root.position.copy(camera.position); rig.root.quaternion.copy(camera.quaternion)   // this frame's camera
      // ★ HIDDEN MEANS GONE, AT ONCE (Alex 11-18 playtest: "extra hands when I pull out a weapon"). Hidden used to only EASE the
      // gloves down (s.low, ~0.3 s), so for that long the free pair and the gun's own gloves (fp-gun.tsx) were both on screen,
      // and any pose that lifts the hands (a jump throws them up) could bring the lowered pair back into view under a drawn gun.
      // Now a hidden rig is not drawn; coming back still rises from below (s.low eases 1 -> 0).
      rig.root.visible = !i.hidden
      place(rig.R, R); place(rig.L, L)
      // M562 s2: a finger slider (or a loaded tune) moved; s4: or the rinstick came into / left the right mitt (its grip curls)
      const sR = curlSigOf(1), sL = curlSigOf(-1)
      if (sR !== curlSig.current.R) { curlSig.current.R = sR; curlHand(rig.R) }
      if (sL !== curlSig.current.L) { curlSig.current.L = sL; curlHand(rig.L) }
    },
    right: out => { rig.R.updateWorldMatrix(true, false); return rig.R.getWorldPosition(out) },
    seat: lit => { seatMat.emissiveIntensity = 0.3 + 1.6 * Math.max(lit, gemGlow(performance.now() / 1000)); seatMat.emissive.set(gemTalk() ? GEM_TALK_COLOR : C.seat) },   // M521: teal-white while Morel speaks
  }), [camera, rig, seatMat])
  useEffect(() => {
    loadFpTune()   // this browser's tune from /shimmer/dev/hands, if any
    loadActions()  // M82: and its drafted actions (fp-actions.ts)
    ;(window as unknown as { __openHands?: unknown }).__openHands = { R: () => ({ ...st.current.R }), L: () => ({ ...st.current.L }), air: () => st.current.air, visible: () => rig.root.visible,
      /** M562 s2 (reading only): the right glove's reach along its fingers (hand-local +Y max), drops as the fingers close */
      reach: () => { let y = -Infinity; for (const o of rig.R.children) { const m = o as THREE.Mesh; if (m.userData?.hpart !== 'glove') continue; m.geometry.computeBoundingBox(); y = Math.max(y, m.geometry.boundingBox!.max.y) } return y } }
    return () => { rig.root.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } }) }
  }, [rig])
  const handAt = useMemo(() => (out: THREE.Vector3) => { rig.R.updateWorldMatrix(true, false); return rig.R.getWorldPosition(out) }, [rig])
  useMoveFx(scene, camera, handAt)
  // BETA M257 s6: the held item rides rig.R as a nested primitive, NOT an r3f createPortal. r3f 9's Portal builds each new
  // mirrored state with a setEvents closure that captures the PREVIOUS state, so every root-store change (~2/s idle) chained
  // one more state forever (heap snapshot: 2963 live setEvents closures after 25 min standing still, each holding the last).
  return <primitive object={rig.root}><primitive object={rig.R}>{held}</primitive></primitive>
})
