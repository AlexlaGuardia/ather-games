// BETA M296 s2: SAVED SPIRIT / MANA'MAL CLIPS PLAY IN THE GAME. The animation editor saves a spirit's or Mana'mal's clip as per-bone
// OFFSETS on the glb clip (anim-clips.ts: r = euler rad added to the bone's rotation, p = metres added to its position, keyed over
// the glb clip's 0..1). This layers them on a live mixer, the same way the editor shows them (AnimEditor GlbRig).
//
// Resolved ONCE per model (makeClipOffsets): the saved clips for this rig, each track bound to its bone. No saved clip = null and the
// model does nothing extra per frame. Per frame, two calls round the mixer:
//   before()  puts each offset bone back to the mixer's own pose of last frame. ★ three's PropertyMixer writes a bone only when its
//             value CHANGED, so an offset added on top of a still track (a one-key bone, a held pose) would pile up frame on frame.
//   after(a)  keeps the mixer's pose, then adds each playing action's offsets at that action's own time, times its weight (a cross-fade
//             fades the offset with its clip).
// window.__animOffsets (read-only probe for the checks): every live layer, its rig and per bone the angle / distance from the mixer's
// pose, read on demand (nothing written per frame).
import * as THREE from 'three'
import { savedOffsets, sampleTrack, type AnimClip, type TrackPose } from './anim-clips'

type Bound = { bone: THREE.Object3D; keys: AnimClip['tracks'][string] }
type BoneState = { bone: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3; kept: boolean; r: [number, number, number]; d: [number, number, number] }
export type ClipOffsets = { rig: string; clips: string[]; before(): void; after(actions: Iterable<[string, THREE.AnimationAction]>): void; dispose(): void; /** back on the probe (a React effect re-run after its cleanup) */ revive(): void }

type Layer = ClipOffsets & { read(): { rig: string; bones: Record<string, { angle: number; dist: number }> } }
const probe = () => {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { __animOffsets?: { live: Set<Layer>; list(): ReturnType<Layer['read']>[] } }
  return (w.__animOffsets ??= { live: new Set(), list() { return [...this.live].map(l => l.read()) } })
}

/** the offset layer for one model, or null when nothing is saved for its rig. `bone(name)` finds a bone in THIS model's copy. */
export function makeClipOffsets(rig: string, glbClips: readonly string[], bone: (name: string) => THREE.Object3D | undefined | null,
  clips?: Record<string, AnimClip>): ClipOffsets | null {
  const saved = savedOffsets(rig, glbClips, clips); if (!saved) return null
  const states = new Map<THREE.Object3D, BoneState>(), byClip = new Map<string, Bound[]>()
  for (const [name, c] of Object.entries(saved)) {
    const bs: Bound[] = []
    for (const [track, keys] of Object.entries(c.tracks)) {
      const b = bone(track); if (!b) continue
      if (!states.has(b)) states.set(b, { bone: b, q: new THREE.Quaternion(), p: new THREE.Vector3(), kept: false, r: [0, 0, 0], d: [0, 0, 0] })
      bs.push({ bone: b, keys })
    }
    if (bs.length) byClip.set(name, bs)
  }
  if (!byClip.size) return null
  const tp: TrackPose = { p: [0, 0, 0], r: [0, 0, 0], s: 1 }, all = [...states.values()]
  const layer: Layer = {
    rig, clips: [...byClip.keys()],
    before() { for (const s of all) if (s.kept) { s.bone.quaternion.copy(s.q); s.bone.position.copy(s.p) } },
    after(actions: Iterable<[string, THREE.AnimationAction]>) {
      for (const s of all) { s.q.copy(s.bone.quaternion); s.p.copy(s.bone.position); s.kept = true; s.r[0] = s.r[1] = s.r[2] = 0; s.d[0] = s.d[1] = s.d[2] = 0 }
      let any = false
      for (const [name, a] of actions) {
        const bs = byClip.get(name); if (!bs || !a.enabled) continue   // not isRunning(): a rigged spirit's walk / run have timeScale 0 (their time is set by her feet)
        const w = a.getEffectiveWeight(); if (w <= 0) continue
        const dur = a.getClip().duration, u = dur > 0 ? Math.min(1, Math.max(0, a.time / dur)) : 0
        for (const b of bs) {
          sampleTrack(b.keys, u, tp); const s = states.get(b.bone)!
          for (let j = 0; j < 3; j++) { s.r[j] += tp.r[j] * w; s.d[j] += tp.p[j] * w }
        }
        any = true
      }
      if (!any) return
      for (const s of all) {
        const R = s.bone.rotation, P = s.bone.position
        if (s.r[0] || s.r[1] || s.r[2]) R.set(R.x + s.r[0], R.y + s.r[1], R.z + s.r[2])
        if (s.d[0] || s.d[1] || s.d[2]) P.set(P.x + s.d[0], P.y + s.d[1], P.z + s.d[2])
      }
    },
    read() {
      const bones: Record<string, { angle: number; dist: number }> = {}
      for (const s of all) bones[s.bone.name] = { angle: s.kept ? s.bone.quaternion.angleTo(s.q) : 0, dist: s.kept ? s.bone.position.distanceTo(s.p) : 0 }
      return { rig, bones }
    },
    dispose() { probe()?.live.delete(layer) },
    revive() { probe()?.live.add(layer) },
  }
  probe()?.live.add(layer)
  return layer
}
