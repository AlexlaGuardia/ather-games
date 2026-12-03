// ── THE RELOAD POSES (BETA M369 s2, Alex 12-02 look verdict: "...or the reloading animations")
// Every first-person gun plays a reload that reads as a real action, timed to ITS OWN reload (the armed gun's reloadTime; no timing
// changes): the clip guns drop the mag well and seat a fresh one, the Charred Rifle cants the other way and seats its cell, the Roar
// tips its muzzle down and feeds two shells, the Twins break both barrels muzzle-down and snap them shut, and the LANCE (one round a
// clip since s1, so its reload IS the bolt between shots) cants and its right hand works the bolt: up, back, forward, down.
// Procedural keyframes on the existing rig (the held group + the two gloves + the Twins' own groups); no new models.
// Interrupts: a swap takes the new gun's own reload state (the rack keeps a part-done one), a sprint hands the gun to the s1 run pose
// (the reload pose fades under it), aiming does not cancel a reload (the current rule: the sights wait for it). Whatever stops a
// reload mid-pose, the pose eases home from where it was, never snaps.
// ★ PURE (no React, no three): fp-gun.tsx samples it. Node test: m369s2.test.ts.

/** one reload pose: the held group (camera space, added to the hold), the left / right glove (held space), the Twins' break */
export interface ReloadPose {
  dx: number; dy: number; dz: number; pitch: number; yaw: number; roll: number
  lx: number; ly: number; lz: number
  rx: number; ry: number; rz: number
  brk: number   // the Twins: each gun's muzzle-down break about its own grip (radians, negative = muzzle down)
}
export const REST: Readonly<ReloadPose> = { dx: 0, dy: 0, dz: 0, pitch: 0, yaw: 0, roll: 0, lx: 0, ly: 0, lz: 0, rx: 0, ry: 0, rz: 0, brk: 0 }

export type ReloadStyle = 'mag' | 'cell' | 'shells' | 'break' | 'bolt'
export const RELOAD_STYLE: Readonly<Record<string, ReloadStyle>> = {
  repeater: 'mag', spitter: 'mag', backbone: 'mag',
  'charred-rifle': 'cell',
  roar: 'shells',
  twins: 'break',
  lance: 'bolt',
}
export const styleOf = (id: string): ReloadStyle => RELOAD_STYLE[id] ?? 'mag'

type Key = { u: number } & Partial<ReloadPose>
// u = 0..1 of the gun's reload; every track starts and ends at REST (so a whole reload ends at rest with nothing to blend)
const KEYS: Readonly<Record<ReloadStyle, readonly Key[]>> = {
  // the mag: cant right and tip up, the left hand drops to the well and pulls (out), comes back up with a fresh one and slaps it home
  mag: [
    { u: 0 },
    { u: 0.14, roll: 0.42, pitch: 0.16, dy: -0.02, dx: 0.01 },
    { u: 0.3, roll: 0.46, pitch: 0.18, dy: -0.025, lx: 0.02, ly: -0.14, lz: 0.05 },            // mag out, hand away low
    { u: 0.55, roll: 0.46, pitch: 0.18, dy: -0.025, lx: 0.015, ly: -0.12, lz: 0.04 },
    { u: 0.72, roll: 0.42, pitch: 0.16, dy: -0.02, lx: 0, ly: -0.02, lz: 0.02 },               // fresh one up into the well
    { u: 0.78, roll: 0.38, pitch: 0.2, dy: -0.012, ly: 0.006, lz: 0.012 },                    // the slap: the gun jumps a touch
    { u: 0.92, roll: 0.08, pitch: 0.03 },
    { u: 1 },
  ],
  // the Charred Rifle's cell: cant LEFT, the spent cell out the side, the fresh one in, a palm tap
  cell: [
    { u: 0 },
    { u: 0.15, roll: -0.4, yaw: 0.12, dy: -0.02 },
    { u: 0.32, roll: -0.44, yaw: 0.14, dy: -0.025, lx: -0.1, ly: -0.05, lz: 0.03 },             // the cell out to the side
    { u: 0.55, roll: -0.44, yaw: 0.14, dy: -0.025, lx: -0.09, ly: -0.06, lz: 0.03 },
    { u: 0.72, roll: -0.4, yaw: 0.12, dy: -0.02, lx: -0.01, ly: -0.01, lz: 0.01 },              // seated
    { u: 0.8, roll: -0.36, yaw: 0.1, dy: -0.014, lx: 0.004, ly: 0.008 },                       // the tap
    { u: 0.93, roll: -0.06, yaw: 0.02 },
    { u: 1 },
  ],
  // the Roar: muzzle down to the breech, two shells fed by the left hand, then up and shut with a jolt
  shells: [
    { u: 0 },
    { u: 0.15, pitch: -0.3, roll: 0.2, dy: -0.07, dz: 0.05 },
    { u: 0.27, pitch: -0.32, roll: 0.22, dy: -0.07, dz: 0.05, lx: 0.03, ly: -0.1, lz: 0.08 },  // shell one from the belt
    { u: 0.4, pitch: -0.3, roll: 0.2, dy: -0.07, dz: 0.05, lx: 0.01, ly: 0.01, lz: 0.09 },     // in
    { u: 0.53, pitch: -0.32, roll: 0.22, dy: -0.07, dz: 0.05, lx: 0.03, ly: -0.1, lz: 0.08 },  // shell two
    { u: 0.66, pitch: -0.3, roll: 0.2, dy: -0.07, dz: 0.05, lx: 0.01, ly: 0.01, lz: 0.09 },    // in
    { u: 0.8, pitch: 0.1, roll: 0.04, dy: 0.006 },                                             // snapped shut
    { u: 0.9, pitch: 0.03 },
    { u: 1 },
  ],
  // the Twins: both sawn-offs break muzzle-down, the hands drop low and come back up (fresh shells), then flick shut
  break: [
    { u: 0 },
    { u: 0.12, brk: -0.75, dy: 0.01, dz: 0.02, pitch: 0.1 },
    { u: 0.24, brk: -0.8, dy: 0.02, dz: 0.03, pitch: 0.16 },                                    // raised so the open breeches show
    { u: 0.45, brk: -0.8, dy: 0.005, dz: 0.04, pitch: 0.12 },                                  // the spent shells out, fresh in
    { u: 0.66, brk: -0.8, dy: 0.015, dz: 0.03, pitch: 0.14 },
    { u: 0.8, brk: 0.08, dy: 0.004, pitch: 0.06 },                                            // the flick shut
    { u: 0.9, brk: 0, pitch: 0.02 },
    { u: 1 },
  ],
  // the Lance's BOLT: cant in, the right hand lifts the handle, draws it back, runs it forward and locks it down, then settle
  bolt: [
    { u: 0 },
    { u: 0.16, roll: 0.26, yaw: -0.06, dy: -0.012 },
    { u: 0.3, roll: 0.3, yaw: -0.06, dy: -0.012, rx: 0.025, ry: 0.035, rz: 0 },               // up
    { u: 0.46, roll: 0.3, yaw: -0.06, dy: -0.012, rx: 0.025, ry: 0.035, rz: 0.09 },           // back
    { u: 0.62, roll: 0.3, yaw: -0.06, dy: -0.012, rx: 0.025, ry: 0.035, rz: 0 },              // forward
    { u: 0.72, roll: 0.26, yaw: -0.05, dy: -0.01, rx: 0, ry: 0, rz: 0 },                       // down, locked
    { u: 0.88, roll: 0.04 },
    { u: 1 },
  ],
}

export interface ReloadTrack { gun: string; style: ReloadStyle; length: number; keys: readonly Key[] }
/** the gun's reload track: its style's keys over its OWN reload time (pass the armed gun: a Reload rune changes the time) */
export const reloadTrack = (g: { id: string; reloadTime: number }): ReloadTrack => ({ gun: g.id, style: styleOf(g.id), length: g.reloadTime, keys: KEYS[styleOf(g.id)] })

const FIELDS = Object.keys(REST) as (keyof ReloadPose)[]
const ease = (t: number) => t * t * (3 - 2 * t)
/** the pose at `elapsed` seconds into the reload; REST before 0 and from `length` on */
export function sampleReload(tr: ReloadTrack, elapsed: number): ReloadPose {
  if (!(tr.length > 0) || !(elapsed > 0) || elapsed >= tr.length) return { ...REST }
  const u = elapsed / tr.length, k = tr.keys
  let i = 0
  while (i < k.length - 2 && k[i + 1].u <= u) i++
  const a = k[i], b = k[i + 1], t = ease(Math.max(0, Math.min(1, (u - a.u) / (b.u - a.u || 1))))
  const out = { ...REST }
  for (const f of FIELDS) out[f] = (a[f] ?? 0) + ((b[f] ?? 0) - (a[f] ?? 0)) * t
  return out
}

/** what the combat layer tells the gun each frame: the reload running on `gun`, `left` seconds of `total` (left 0 = none) */
export interface ReloadLink { gun: string; left: number; total: number }

export const RELOAD_BLEND = { IN: 0.06, OUT: 0.12 } as const   // s: ease into a (resumed) reload, ease home from a stopped one
/** the reload pose's own state, stepped by fp-gun each frame */
export interface ReloadState { gun: string; w: number; pose: ReloadPose; u: number }
export const newReloadState = (): ReloadState => ({ gun: '', w: 0, pose: { ...REST }, u: -1 })

/** one frame: `drawn` = the gun in hand. A reload on ANOTHER gun (a swap) or none at all is not this gun's: the pose eases home from
 *  where it stopped. A fresh reload on the drawn gun samples its track at (total - left). */
export function stepReload(s: ReloadState, drawn: string, link: ReloadLink | null | undefined, dt: number): ReloadState {
  if (drawn !== s.gun) { s.gun = drawn; s.w = 0; s.pose = { ...REST }; s.u = -1 }   // a swap: the new gun starts from its hold
  const live = !!link && link.gun === drawn && link.left > 0 && link.total > 0
  if (live) {
    const el = link!.total - link!.left
    s.pose = sampleReload(reloadTrack({ id: drawn, reloadTime: link!.total }), el); s.u = el / link!.total
    s.w = Math.min(1, s.w + dt / RELOAD_BLEND.IN)
  } else {
    s.u = -1
    s.w = Math.max(0, s.w - dt / RELOAD_BLEND.OUT)
    if (s.w === 0) s.pose = { ...REST }
  }
  return s
}

/** the pose fp-gun applies: the reload pose x its blend, under the run pose (rp 0 = none, 1 = the full low ready) */
export function appliedReload(s: ReloadState, rp: number): ReloadPose {
  const k = s.w * (1 - Math.max(0, Math.min(1, rp))), out = { ...REST }
  for (const f of FIELDS) out[f] = s.pose[f] * k
  return out
}
/** how far the pose is from rest (the checks read it): the sum of |field| */
export const poseMag = (p: ReloadPose) => FIELDS.reduce((a, f) => a + Math.abs(p[f]), 0)
