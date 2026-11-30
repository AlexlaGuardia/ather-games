// THE DRIVE FEEL DIALS (Alex 11-30: "we can improve the driving on nyx side"). Play lane, play-nyx-drive.
// The courser's handling lives in courser.ts (a spec sheet solves it); this file holds what sits AROUND it on the
// continent: what a wall does to the car, how the chase camera follows, and whether the drawn car is smoothed between
// physics steps. ★ PURE (no three, no react): the page reads one table, the tests read the same one.
//
// ?drive=old brings back the pre-11-30 behaviour for A/B (Alex calls the feel):
//   · walls: a hit took the speed INTO the wall and kept the nose pointed at it, so the tyres' grip ate the slide and
//     the car ground to a crawl (20 m/s at 30 deg off the wall line: 0.5 m/s a second later)
//   · camera: chased the car's WORLD position at 7/s, so its trailing distance grew with speed (v / 7: +7 m at top)
//   · the drawn car jumped by whole 1/120 s physics steps (0, 1 or 2 a frame on an uneven frame clock: a stutter)
// ?drivedial=wallAlign:4,camFollow:9 overrides single dials (dev).

export interface DriveDials {
  /** rad/s: a car scraping a wall turns its nose to run along it at up to this rate (0 = never: the old crawl) */
  wallAlign: number
  /** rad: within this of straight at the wall it is a head-on hit and the car stops (no turning a crash into a slide) */
  wallHeadOn: number
  /** 0..1: the share of the along-the-wall speed a hit keeps (the scrape's cost; 1 = free) */
  wallKeep: number
  /** 1/s: how fast the chase camera settles onto its pose. In 'offset' mode a lag in the CAR's frame (same distance
   *  behind at any speed); in 'world' mode (old) a chase of the world position (trails further the faster you go) */
  camFollow: number
  camMode: 'offset' | 'world'
  /** m: how far ahead of the car the camera looks */
  camLook: number
  /** 1 = pull the chase camera in front of a wall it would sit behind or inside (zone parts, yard walls) */
  camClip: number
  /** 1 = draw the car between its last two physics steps (smooth at any frame rate) */
  interp: number
  /** the chase camera's speed shape. 'classic' (darter-view chaseShape: pulls BACK as you speed up) or 'nfs' (M320,
   *  ?drive=nfs: pulls IN and DROPS, wider FOV curve, leans and lags into turns, stronger streaks, a light radial blur) */
  chase: 'classic' | 'nfs'
  /** nfs: m behind the car at rest / at top speed (in at speed: the car fills more of the frame) */
  nfsBack0: number; nfsBack1: number
  /** nfs: m above the car at rest / at top speed (drops toward the road) */
  nfsH0: number; nfsH1: number
  /** nfs: FOV (deg) at rest / at top, and the curve's power (> 1 = most of the widening comes late) */
  nfsFov0: number; nfsFov1: number; nfsFovPow: number
  /** nfs: rad of camera roll per (rad/s of yaw x speed fraction), capped at nfsLeanMax; negative flips the lean */
  nfsLean: number; nfsLeanMax: number
  /** nfs: 1/s, how fast the camera's heading catches the car's (lower = the car swings further round in the frame) */
  nfsYawFollow: number
  /** nfs: 0..1, how much of the camera's heading comes from where the car is GOING rather than where it points (a drift
   *  shows the car's flank) */
  nfsDrift: number
  /** nfs: speed fraction the streaks start at, and their opacity at top */
  nfsStreak0: number; nfsStreakMax: number
  /** nfs: speed fraction the radial blur starts at, and its px at top (0 = off) */
  nfsBlur0: number; nfsBlurPx: number
}

const NFS_OFF = {
  chase: 'classic' as const, nfsBack0: 7.4, nfsBack1: 5.2, nfsH0: 2.5, nfsH1: 1.45, nfsFov0: 62, nfsFov1: 94, nfsFovPow: 1.5,
  nfsLean: 0.12, nfsLeanMax: 0.07, nfsYawFollow: 3.5, nfsDrift: 0.5, nfsStreak0: 0.4, nfsStreakMax: 0.5, nfsBlur0: 0.5, nfsBlurPx: 2.2,
}

export const DRIVE_DIALS: DriveDials = {
  wallAlign: 3.2, wallHeadOn: 0.28, wallKeep: 0.82,
  camFollow: 8, camMode: 'offset', camLook: 4, camClip: 1, interp: 1, ...NFS_OFF,
}
export const DRIVE_DIALS_OLD: DriveDials = {
  wallAlign: 0, wallHeadOn: 0, wallKeep: 1,
  camFollow: 7, camMode: 'world', camLook: 4, camClip: 0, interp: 0, ...NFS_OFF,
}
/** ?drive=nfs (M320): today's handling and walls, the Need-for-Speed camera on top (Alex calls the feel) */
export const DRIVE_DIALS_NFS: DriveDials = { ...DRIVE_DIALS, chase: 'nfs' }

/** The dials for this page load: ?drive=old for the old feel, ?drive=nfs for the NFS camera, ?drivedial=k:v,k:v on top. */
export function driveDialsFrom(search: string): DriveDials {
  const q = new URLSearchParams(search)
  const dv = q.get('drive')
  const d: DriveDials = { ...(dv === 'old' ? DRIVE_DIALS_OLD : dv === 'nfs' ? DRIVE_DIALS_NFS : DRIVE_DIALS) }
  for (const kv of (q.get('drivedial') ?? '').split(',')) {
    const [k, v] = kv.split(':')
    if (!k || v === undefined || !(k in d)) continue
    if (k === 'camMode') { if (v === 'offset' || v === 'world') d.camMode = v; continue }
    if (k === 'chase') { if (v === 'classic' || v === 'nfs') d.chase = v; continue }
    const n = Number(v); if (Number.isFinite(n)) (d as unknown as Record<string, number>)[k] = n
  }
  return d
}

export interface SlideBody { yaw: number; vx: number; vz: number; yawRate: number }

/** After the walls have had their say this step: each one pushes the car straight OUT of itself, so the change in the
 *  car's position is the wall's normal. A car meeting the wall at a slant turns its nose to run along it and keeps
 *  most of its along-the-wall speed; a head-on hit stays a stop. Returns true when it touched. Mutates yaw / vx / vz /
 *  yawRate. (x0, z0) = where the car was before the walls moved it. */
export function wallSlide(c: SlideBody & { x: number; z: number }, x0: number, z0: number, dt: number, d: DriveDials = DRIVE_DIALS): boolean {
  const px = c.x - x0, pz = c.z - z0, pl = Math.hypot(px, pz)
  if (pl < 1e-6 || d.wallAlign <= 0) return false
  const nx = px / pl, nz = pz / pl                              // out of the wall
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw)
  const fwdSp = c.vx * fx + c.vz * fz
  const sg = fwdSp < 0 ? -1 : 1                                 // reversing into it: the TAIL leads
  const into = -(fx * nx + fz * nz) * sg                        // cos of the leading end's angle to straight-at-the-wall
  if (into <= 0) return true                                    // already turned away: the wall only pushed
  if (Math.acos(Math.min(1, into)) < d.wallHeadOn) return true   // head on: a stop
  // the along-the-wall heading the leading end is closer to
  let tx = -nz, tz = nx
  if ((tx * fx + tz * fz) * sg < 0) { tx = -tx; tz = -tz }
  const want = Math.atan2(-sg * tx, -sg * tz)                   // yaw whose nose (or tail, reversing) runs along it
  let err = want - c.yaw
  while (err > Math.PI) err -= 2 * Math.PI
  while (err < -Math.PI) err += 2 * Math.PI
  c.yaw += Math.max(-d.wallAlign * dt, Math.min(d.wallAlign * dt, err))
  c.yawRate *= 0.5                                              // the wall, not the stick, is turning it
  // what speed is left runs along the wall: re-point it there (so grip does not eat it as slip), less the scrape
  const along = (c.vx * tx + c.vz * tz)
  const keep = Math.pow(d.wallKeep, dt)
  c.vx = tx * along * keep; c.vz = tz * along * keep
  return true
}

export interface ClipBox { cx: number; cz: number; ux: number; uz: number; vx: number; vz: number; hu: number; hv: number; y0: number; y1: number }

/** How far along the segment from (ax, ay, az) [the car] to (bx, by, bz) [the camera] the first box starts, 0..1
 *  (1 = clear). The camera is then pulled to just in front of it. Slab test in each box's own frame. */
export function camClipT(ax: number, ay: number, az: number, bx: number, by: number, bz: number, boxes: readonly ClipBox[], pad = 0.3): number {
  let best = 1
  for (const b of boxes) {
    const pa = [(ax - b.cx) * b.ux + (az - b.cz) * b.uz, (ax - b.cx) * b.vx + (az - b.cz) * b.vz, ay]
    const pb = [(bx - b.cx) * b.ux + (bz - b.cz) * b.uz, (bx - b.cx) * b.vx + (bz - b.cz) * b.vz, by]
    const lo = [-b.hu - pad, -b.hv - pad, b.y0 - pad], hi = [b.hu + pad, b.hv + pad, b.y1 + pad]
    let t0 = 0, t1 = 1, inside = true
    for (let k = 0; k < 3; k++) {
      const dk = pb[k] - pa[k]
      if (pa[k] < lo[k] || pa[k] > hi[k]) inside = false
      if (Math.abs(dk) < 1e-9) { if (pa[k] < lo[k] || pa[k] > hi[k]) { t0 = 2; break } continue }
      let ta = (lo[k] - pa[k]) / dk, tb = (hi[k] - pa[k]) / dk
      if (ta > tb) [ta, tb] = [tb, ta]
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb)
      if (t0 > t1) { t0 = 2; break }
    }
    if (inside) continue                                       // the car itself is in it (a floor, a bay): not a blocker
    if (t0 <= 1 && t0 < best) best = t0
  }
  return best
}

/** The rails' scrape (region.ts › RailScrub) for these dials: keyed to the impact, so a hard hit still costs ~3 % and a
 *  glancing slide almost nothing. The old dials keep the old flat 0.97 a step. */
export function railScrubFor(d: DriveDials): (out: number) => number {
  return d.wallAlign > 0 ? (out: number) => 1 - Math.min(0.03, out * 0.01) : () => 0.97
}

/** A frame's drawn pose between the last two physics steps (alpha = the leftover of the step clock / STEP). */
export function lerpPose(a: { x: number; y: number; z: number; yaw: number }, b: { x: number; y: number; z: number; yaw: number }, alpha: number) {
  let dy = b.yaw - a.yaw
  while (dy > Math.PI) dy -= 2 * Math.PI
  while (dy < -Math.PI) dy += 2 * Math.PI
  return { x: a.x + (b.x - a.x) * alpha, y: a.y + (b.y - a.y) * alpha, z: a.z + (b.z - a.z) * alpha, yaw: a.yaw + dy * alpha }
}

// ── THE NFS CAMERA (M320, Alex 11-30: "bring it as close to driving in need for speed as we can"). Pure; the continent
// page applies it only when dials.chase === 'nfs'. ──
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const smooth01 = (v: number) => { const f = clamp01(v); return f * f * (3 - 2 * f) }

/** The chase pose at a speed fraction: the camera pulls IN and DROPS as you go faster, the FOV opens late and wide. */
export function nfsChaseShape(frac: number, d: DriveDials = DRIVE_DIALS_NFS): { fov: number; back: number; height: number } {
  const e = smooth01(frac)
  return {
    fov: d.nfsFov0 + (d.nfsFov1 - d.nfsFov0) * Math.pow(clamp01(frac), d.nfsFovPow),
    back: d.nfsBack0 + (d.nfsBack1 - d.nfsBack0) * e,
    height: d.nfsH0 + (d.nfsH1 - d.nfsH0) * e,
  }
}

/** The roll the camera leans to in a turn (rad): yaw rate x speed fraction, capped. Turning left (yawRate > 0) with a
 *  positive nfsLean rolls the camera left, into the turn. */
export function nfsLeanTarget(yawRate: number, frac: number, d: DriveDials = DRIVE_DIALS_NFS): number {
  const r = yawRate * clamp01(frac) * d.nfsLean
  return Math.max(-d.nfsLeanMax, Math.min(d.nfsLeanMax, r))
}

/** An angle chasing another at `rate` 1/s, the short way round (frame-rate independent). */
export function chaseAngle(cur: number, want: number, dt: number, rate: number): number {
  let e = want - cur
  while (e > Math.PI) e -= 2 * Math.PI
  while (e < -Math.PI) e += 2 * Math.PI
  return cur + e * (1 - Math.exp(-dt * rate))
}

/** Streak opacity and radial-blur px at a speed fraction (classic = the old 0.66 start, 0.32 max, no blur). */
export function speedFx(frac: number, d: DriveDials = DRIVE_DIALS): { streak: number; blur: number } {
  if (d.chase !== 'nfs') return { streak: clamp01((frac - 0.66) / 0.3) * 0.32, blur: 0 }
  return {
    streak: clamp01((frac - d.nfsStreak0) / (0.96 - d.nfsStreak0)) * d.nfsStreakMax,
    blur: smooth01((frac - d.nfsBlur0) / (1 - d.nfsBlur0)) * d.nfsBlurPx,
  }
}
