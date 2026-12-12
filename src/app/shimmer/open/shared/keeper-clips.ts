// ── PLACEHOLDER KEEPER CLIPS (BETA M295, absorbs M297; Alex 11-29: peers look like statues, "we just dont have proper
// animations yet"). Code-made, readable, simple: idle (breathing / sway), walk, run, jump, fall, cast, hit, plus swing + aim
// (the two moves the old pose hints faked). Alex refines them later in the animation tool (M296), so a clip is DATA:
// keyframes per limb, offsets added to the limb's rest. The tool loads / saves KEEPER_CLIPS as JSON; nothing else here is
// per-clip code.
//
// The keeper is the floating-limb figure (keeper-figure.ts): the movers are 'head', 'hand-l', 'hand-r', 'foot-l', 'foot-r'
// (keeper-merge KEEPER_MOVERS) and 'root' = the whole figure (bob, lean, sway, breathing squash). The figure faces +Z.
// ONE chain for everyone: the local keeper (third-person doll) and every multiplayer peer both pick a clip with clipFor*()
// and play it through ClipPlayer + sampleClip, so what you do is what the others see.
// ★ PURE (no React, no three). Node test: keeper-clips.test.ts.

import SAVED_CLIPS from './anim-clips.json'   // BETA M296: the animation editor's saved clips (override below KEEPER_CLIPS)

export const CLIP_LIMBS = ['root', 'head', 'hand-l', 'hand-r', 'foot-l', 'foot-r'] as const
export type ClipLimb = typeof CLIP_LIMBS[number]
export const CLIP_IDS = ['idle', 'walk', 'run', 'jump', 'fall', 'cast', 'hit', 'swing', 'aim'] as const
export type ClipId = typeof CLIP_IDS[number]
type V3 = [number, number, number]

type C4 = [number, number, number, number]
/** one key: `t` = 0..1 through the clip; `p` = position offset (m), `r` = rotation (rad: the root's, and since M565 s1 a hand's: the
 *  mitt turned about its own centre, x / y / z = flip / turn / roll), `s` = root y scale, `c` = M565 s1 a HAND's finger curls
 *  [index, middle, ring + pinky, thumb], -1 open .. 0 as modelled .. +1 closed (hand-model curledPose). Missing = 0 (old clips). */
export interface LimbKey { t: number; p?: V3; r?: V3; s?: number; c?: C4 }
/** `dur` = seconds per cycle at rate 1; `loop` false = a one-shot that holds its last key */
export interface KeeperClip { dur: number; loop: boolean; tracks: Partial<Record<ClipLimb, LimbKey[]>> }

// helpers that only BUILD the data below (the shipped clips are plain keyframes; the tool edits the result)
const cyc = (keys: [number, V3][]): LimbKey[] => keys.map(([t, p]) => ({ t, p }))
/** a step cycle for one foot: front at 0, back at 0.5, lifted while it swings back to the front (opp = the other foot, half a cycle on) */
const stride = (z: number, lift: number, opp = false): LimbKey[] => opp
  ? cyc([[0, [0, 0, -z]], [0.25, [0, lift, 0]], [0.5, [0, 0, z]], [0.75, [0, 0, 0]], [1, [0, 0, -z]]])
  : cyc([[0, [0, 0, z]], [0.25, [0, 0, 0]], [0.5, [0, 0, -z]], [0.75, [0, lift, 0]], [1, [0, 0, z]]])

export const KEEPER_CLIPS: Record<ClipId, KeeperClip> = {
  idle: { dur: 3.2, loop: true, tracks: {
    root: [{ t: 0, s: 1, r: [0, 0, 0.012] }, { t: 0.5, s: 1.018, r: [0, 0, -0.012] }, { t: 1, s: 1, r: [0, 0, 0.012] }],
    head: cyc([[0, [0, 0, 0]], [0.5, [0, 0.02, 0]], [1, [0, 0, 0]]]),
    'hand-l': cyc([[0, [0, -0.012, 0]], [0.5, [0.01, 0.025, 0]], [1, [0, -0.012, 0]]]),
    'hand-r': cyc([[0, [0, 0.02, 0]], [0.5, [-0.01, -0.015, 0]], [1, [0, 0.02, 0]]]),
  } },
  walk: { dur: 0.9, loop: true, tracks: {
    root: [{ t: 0, p: [0, 0, 0], r: [0.05, 0, 0.02] }, { t: 0.25, p: [0, 0.03, 0], r: [0.05, 0, 0] }, { t: 0.5, p: [0, 0, 0], r: [0.05, 0, -0.02] }, { t: 0.75, p: [0, 0.03, 0], r: [0.05, 0, 0] }, { t: 1, p: [0, 0, 0], r: [0.05, 0, 0.02] }],
    head: cyc([[0, [0, 0, 0]], [0.25, [0, 0.015, 0]], [0.5, [0, 0, 0]], [0.75, [0, 0.015, 0]], [1, [0, 0, 0]]]),
    'foot-l': stride(0.14, 0.08), 'foot-r': stride(0.14, 0.08, true),
    'hand-l': cyc([[0, [0, 0, -0.13]], [0.5, [0, 0.02, 0.13]], [1, [0, 0, -0.13]]]),
    'hand-r': cyc([[0, [0, 0.02, 0.13]], [0.5, [0, 0, -0.13]], [1, [0, 0.02, 0.13]]]),
  } },
  run: { dur: 0.56, loop: true, tracks: {
    root: [{ t: 0, p: [0, 0, 0], r: [0.2, 0, 0.03] }, { t: 0.25, p: [0, 0.06, 0], r: [0.2, 0, 0] }, { t: 0.5, p: [0, 0, 0], r: [0.2, 0, -0.03] }, { t: 0.75, p: [0, 0.06, 0], r: [0.2, 0, 0] }, { t: 1, p: [0, 0, 0], r: [0.2, 0, 0.03] }],
    head: cyc([[0, [0, 0, 0.02]], [0.25, [0, 0.03, 0.02]], [0.5, [0, 0, 0.02]], [0.75, [0, 0.03, 0.02]], [1, [0, 0, 0.02]]]),
    'foot-l': stride(0.22, 0.15), 'foot-r': stride(0.22, 0.15, true),
    'hand-l': cyc([[0, [0, 0.03, -0.2]], [0.5, [0, 0.09, 0.2]], [1, [0, 0.03, -0.2]]]),
    'hand-r': cyc([[0, [0, 0.09, 0.2]], [0.5, [0, 0.03, -0.2]], [1, [0, 0.09, 0.2]]]),
  } },
  jump: { dur: 0.35, loop: false, tracks: {
    root: [{ t: 0, s: 0.92, r: [0.1, 0, 0] }, { t: 0.4, s: 1.06, r: [0.06, 0, 0] }, { t: 1, s: 1, r: [0.08, 0, 0] }],
    'foot-l': cyc([[0, [0, 0, 0]], [1, [0, 0.18, -0.08]]]), 'foot-r': cyc([[0, [0, 0, 0]], [1, [0, 0.14, -0.04]]]),
    'hand-l': cyc([[0, [0, -0.04, 0]], [1, [0.06, 0.22, 0.04]]]), 'hand-r': cyc([[0, [0, -0.04, 0]], [1, [-0.06, 0.22, 0.04]]]),
    head: cyc([[0, [0, -0.02, 0]], [1, [0, 0.03, 0]]]),
  } },
  fall: { dur: 0.6, loop: true, tracks: {
    root: [{ t: 0, r: [-0.06, 0, 0.04] }, { t: 0.5, r: [-0.06, 0, -0.04] }, { t: 1, r: [-0.06, 0, 0.04] }],
    'hand-l': cyc([[0, [0.1, 0.26, 0]], [0.5, [0.14, 0.32, 0.04]], [1, [0.1, 0.26, 0]]]),
    'hand-r': cyc([[0, [-0.14, 0.32, 0.04]], [0.5, [-0.1, 0.26, 0]], [1, [-0.14, 0.32, 0.04]]]),
    'foot-l': cyc([[0, [0, 0.06, 0.04]], [0.5, [0, 0.1, -0.04]], [1, [0, 0.06, 0.04]]]),
    'foot-r': cyc([[0, [0, 0.1, -0.04]], [0.5, [0, 0.06, 0.04]], [1, [0, 0.1, -0.04]]]),
    head: cyc([[0, [0, 0.02, 0]], [1, [0, 0.02, 0]]]),
  } },
  cast: { dur: 0.64, loop: false, tracks: {
    root: [{ t: 0, r: [0, 0, 0] }, { t: 0.3, r: [-0.1, 0, 0] }, { t: 0.55, r: [0.14, 0, 0] }, { t: 1, r: [0.02, 0, 0] }],
    'hand-r': cyc([[0, [0, 0, 0]], [0.3, [-0.02, 0.32, -0.06]], [0.55, [0.06, 0.24, 0.34]], [1, [0, 0.04, 0.06]]]),
    'hand-l': cyc([[0, [0, 0, 0]], [0.3, [0.04, 0.14, 0]], [0.55, [0.02, 0.1, 0.12]], [1, [0, 0, 0]]]),
    head: cyc([[0, [0, 0, 0]], [0.3, [0, 0.02, -0.02]], [0.55, [0, 0, 0.03]], [1, [0, 0, 0]]]),
  } },
  hit: { dur: 0.42, loop: false, tracks: {
    root: [{ t: 0, r: [0, 0, 0], s: 1 }, { t: 0.2, r: [-0.28, 0, 0.06], s: 0.94 }, { t: 1, r: [0, 0, 0], s: 1 }],
    head: cyc([[0, [0, 0, 0]], [0.2, [0, -0.02, -0.07]], [1, [0, 0, 0]]]),
    'hand-l': cyc([[0, [0, 0, 0]], [0.2, [0.12, 0.12, -0.08]], [1, [0, 0, 0]]]),
    'hand-r': cyc([[0, [0, 0, 0]], [0.2, [-0.12, 0.12, -0.08]], [1, [0, 0, 0]]]),
    'foot-l': cyc([[0, [0, 0, 0]], [0.2, [0, 0.04, 0.06]], [1, [0, 0, 0]]]),
  } },
  swing: { dur: 0.5, loop: true, tracks: {
    root: [{ t: 0, r: [-0.04, 0.1, 0] }, { t: 0.45, r: [0.14, -0.1, 0] }, { t: 1, r: [-0.04, 0.1, 0] }],
    'hand-r': cyc([[0, [0.04, 0.28, -0.04]], [0.45, [0.14, 0.02, 0.36]], [1, [0.04, 0.28, -0.04]]]),
    'hand-l': cyc([[0, [0, 0.06, 0]], [0.45, [0.04, 0, 0.12]], [1, [0, 0.06, 0]]]),
  } },
  aim: { dur: 2.4, loop: true, tracks: {
    'hand-r': cyc([[0, [0.04, 0.14, 0.28]], [0.5, [0.04, 0.15, 0.28]], [1, [0.04, 0.14, 0.28]]]),
    'hand-l': cyc([[0, [-0.06, 0.13, 0.26]], [0.5, [-0.06, 0.14, 0.26]], [1, [-0.06, 0.13, 0.26]]]),
    root: [{ t: 0, s: 1 }, { t: 0.5, s: 1.012 }, { t: 1, s: 1 }],
  } },
}

// BETA M296: Alex's clips saved in the animation editor (/shimmer/dev?mode=anim -> anim-clips.json, key `keeper/<id>`) REPLACE the
// placeholders above at load, so the game plays the saved one first and falls back to the code-made one. The save route cleans
// every clip (anim-clips.ts cleanClip); this only checks the shape so a hand-broken file can never take a clip away.
// BETA M296 s3: A LOOP'S END KEY IS ITS START KEY. Per track: the key at t=0 (the first key, copied to t=0 if none sits there) is
// mirrored to t=1, replacing whatever end key was saved, so the frame before the wrap equals the frame after it (no seam pop). The
// interior keys are untouched. A one-shot clip (loop false) comes back as it went in. Pure; returns new arrays.
export function sealLoopTracks<T extends Record<string, LimbKey[] | undefined>>(tracks: T): T {
  const out: Record<string, LimbKey[]> = {}
  for (const [name, ks] of Object.entries(tracks)) {
    if (!ks?.length) { if (ks) out[name] = ks; continue }
    const sorted = [...ks].sort((a, b) => a.t - b.t)
    const first = { ...sorted[0], t: 0 }
    out[name] = [first, ...sorted.filter(k => k.t > 1e-4 && k.t < 1 - 1e-4).map(k => ({ ...k })), { ...first, t: 1 }]
  }
  return out as T
}
export const sealLoop = <C extends { loop: boolean; tracks: Record<string, LimbKey[] | undefined> }>(c: C): C => c.loop ? { ...c, tracks: sealLoopTracks(c.tracks) } : c

// BETA M296 s4: a CUSTOM clip (`custom: true`, Alex's New clip) is never played here, whatever its name: the hub wires one by hand.
/** the saved Keeper clips the game plays in place of the placeholders (pure: the json in, clips by id out) */
export function savedKeeperClips(saved: Record<string, unknown>): Partial<Record<ClipId, KeeperClip>> {
  const out: Partial<Record<ClipId, KeeperClip>> = {}
  for (const [k, v] of Object.entries(saved)) {
    const id = k.startsWith('keeper/') ? k.slice(7) as ClipId : null, c = v as KeeperClip
    if (id && (CLIP_IDS as readonly string[]).includes(id) && c && (c as { custom?: unknown }).custom !== true && typeof c.dur === 'number' && c.dur > 0 && typeof c.loop === 'boolean'
      && c.tracks && typeof c.tracks === 'object' && Object.values(c.tracks).every(Array.isArray)) out[id] = { dur: c.dur, loop: c.loop, tracks: c.loop ? sealLoopTracks(c.tracks) : c.tracks }
  }
  return out
}
/** the code-made clips as written above, frozen before the saved ones are applied (tests assert on these, never on Alex's saved data) */
export const PLACEHOLDER_CLIPS: Record<ClipId, KeeperClip> = JSON.parse(JSON.stringify(KEEPER_CLIPS))
Object.assign(KEEPER_CLIPS, savedKeeperClips(SAVED_CLIPS as Record<string, unknown>))

/** A limb's sampled offset. Missing fields = rest (0 offset, scale 1). */
export interface LimbPose { p: V3; r: V3; s: number; c: C4 }
export type ClipPose = Record<ClipLimb, LimbPose>
const zero = (): LimbPose => ({ p: [0, 0, 0], r: [0, 0, 0], s: 1, c: [0, 0, 0, 0] })
export const restPose = (): ClipPose => Object.fromEntries(CLIP_LIMBS.map(l => [l, zero()])) as ClipPose

const ease = (u: number) => u * u * (3 - 2 * u)   // smoothstep between keys: placeholder motion without corners
function sampleTrack(keys: LimbKey[], u: number, out: LimbPose) {
  if (!keys.length) return
  let i = 0; while (i < keys.length - 1 && keys[i + 1].t <= u) i++
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)]
  const w = b === a || b.t <= a.t ? 0 : ease(Math.min(1, Math.max(0, (u - a.t) / (b.t - a.t))))
  for (let j = 0; j < 3; j++) {
    out.p[j] = (a.p?.[j] ?? 0) + ((b.p?.[j] ?? 0) - (a.p?.[j] ?? 0)) * w
    out.r[j] = (a.r?.[j] ?? 0) + ((b.r?.[j] ?? 0) - (a.r?.[j] ?? 0)) * w
  }
  out.s = (a.s ?? 1) + ((b.s ?? 1) - (a.s ?? 1)) * w
  for (let j = 0; j < 4; j++) out.c[j] = (a.c?.[j] ?? 0) + ((b.c?.[j] ?? 0) - (a.c?.[j] ?? 0)) * w   // M565 s1
}

/** A clip at `time` seconds into it (already scaled by rate). A loop wraps; a one-shot holds its last key. */
export function sampleClip(clip: KeeperClip, time: number, out: ClipPose = restPose()): ClipPose {
  const raw = clip.dur > 0 ? time / clip.dur : 1
  const u = clip.loop ? raw - Math.floor(raw) : Math.min(1, Math.max(0, raw))
  for (const l of CLIP_LIMBS) { const o = out[l]; o.p[0] = o.p[1] = o.p[2] = 0; o.r[0] = o.r[1] = o.r[2] = 0; o.s = 1; o.c[0] = o.c[1] = o.c[2] = o.c[3] = 0; const k = clip.tracks[l]; if (k) sampleTrack(k, u, o) }
  return out
}

/** Blend b into a by w (0 = a, 1 = b), into a. */
export function blendPose(a: ClipPose, b: ClipPose, w: number): ClipPose {
  for (const l of CLIP_LIMBS) {
    const x = a[l], y = b[l]
    for (let j = 0; j < 3; j++) { x.p[j] += (y.p[j] - x.p[j]) * w; x.r[j] += (y.r[j] - x.r[j]) * w }
    x.s += (y.s - x.s) * w
    for (let j = 0; j < 4; j++) x.c[j] += (y.c[j] - x.c[j]) * w
  }
  return a
}

/** how long a change of clip crossfades (s) */
export const CLIP_FADE = 0.14
/** A figure's clip player: the clip playing, how far in, and the one it is fading out of. */
export interface ClipPlayer { id: ClipId; t: number; prev: ClipId | null; prevT: number; fade: number }
export const newPlayer = (id: ClipId = 'idle'): ClipPlayer => ({ id, t: 0, prev: null, prevT: 0, fade: 1 })

/** One frame: ask for clip `want` at `rate`; a change restarts the clip and fades the old one out. Returns the pose. */
export function stepPlayer(pl: ClipPlayer, want: ClipId, rate: number, dt: number, out: ClipPose = restPose(), scratch: ClipPose = restPose()): ClipPose {
  const r = Number.isFinite(rate) && rate > 0 ? Math.min(rate, 2.5) : 1, d = Math.min(Math.max(dt, 0), 0.1)
  if (want !== pl.id) { pl.prev = pl.id; pl.prevT = pl.t; pl.id = want; pl.t = 0; pl.fade = 0 }
  pl.t += d * r; pl.prevT += d; pl.fade = Math.min(1, pl.fade + d / CLIP_FADE)
  sampleClip(KEEPER_CLIPS[pl.id], pl.t, out)
  if (pl.prev && pl.fade < 1) { blendPose(sampleClip(KEEPER_CLIPS[pl.prev], pl.prevT, scratch), out, ease(pl.fade)); copyPose(scratch, out) }
  else pl.prev = null
  return out
}
function copyPose(from: ClipPose, to: ClipPose) { for (const l of CLIP_LIMBS) { const a = from[l], b = to[l]; for (let j = 0; j < 3; j++) { b.p[j] = a.p[j]; b.r[j] = a.r[j] } b.s = a.s; for (let j = 0; j < 4; j++) b.c[j] = a.c[j] } }

// ── which clip ────────────────────────────────────────────────────────────────────────────────────────────────────────
/** how long a hit shows after the keeper took damage (s) */
export const HIT_S = 0.42
/** The local keeper's clip, off its own body. Air outranks a hit; a hit outranks hands; hands outrank feet. */
export interface LocalBody { speed: number; airborne: boolean; vy: number; working: boolean; castAgoMs: number; hurtAgoS: number; gun: boolean; walkAt: number; runAt: number; walkSpeed: number; runSpeed: number }
export function clipForLocal(b: LocalBody): { id: ClipId; rate: number } {
  if (b.airborne) return { id: b.vy > 0.3 ? 'jump' : 'fall', rate: 1 }
  if (b.hurtAgoS >= 0 && b.hurtAgoS < HIT_S) return { id: 'hit', rate: 1 }
  if (b.castAgoMs >= 0 && b.castAgoMs < KEEPER_CLIPS.cast.dur * 1000) return { id: 'cast', rate: 1 }
  if (b.working) return { id: 'swing', rate: 1 }
  if (b.gun && b.speed < b.walkAt) return { id: 'aim', rate: 1 }
  if (b.speed >= b.runAt) return { id: 'run', rate: b.speed / b.runSpeed }
  if (b.speed >= b.walkAt) return { id: 'walk', rate: b.speed / b.walkSpeed }
  return { id: 'idle', rate: 1 }
}

/** A peer's clip: their sent state (mp-state MpState, null = an old client) on top of their drawn gait. */
export function clipForPeer(state: string | null, gait: 'idle' | 'walk' | 'run', speed: number, walkSpeed: number, runSpeed: number): { id: ClipId; rate: number } {
  switch (state) {
    case 'jump': return { id: 'jump', rate: 1 }
    case 'fall': case 'climb': return { id: 'fall', rate: 1 }
    case 'hit': return { id: 'hit', rate: 1 }
    case 'cast': return { id: 'cast', rate: 1 }
    case 'punch': return { id: 'swing', rate: 1 }
    case 'aim': if (gait === 'idle') return { id: 'aim', rate: 1 }
  }
  if (gait === 'run' || state === 'sprint') return { id: 'run', rate: speed > 0.5 ? speed / runSpeed : 1 }
  if (gait === 'walk') return { id: 'walk', rate: speed / walkSpeed }
  return { id: 'idle', rate: 1 }
}
