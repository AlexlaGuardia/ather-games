// BETA M296 s1: ANIMATION EDITOR CLIPS (owner tool /shimmer/dev?mode=anim). The editor's clip = the M295 KeeperClip shape
// (keeper-clips.ts: { dur, loop, tracks: { <track>: [{ t 0..1, p?, r?, s? }] } }), with the track names opened up: the Keeper's
// tracks are CLIP_LIMBS ('root', 'head', 'hand-l', ...); a spirit / Mana'mal clip's tracks are its glb BONE names and its keys are
// OFFSETS added on top of the glb clip named in `base` (r = euler rad added to the bone's rotation, p = metres added to its position).
//
// SAVED by the owner route /shimmer/save-anim into anim-clips.json (this folder), keyed `<rig>/<clip>`:
//   rig 'keeper'                     -> keeperClip(id) returns it in place of the code-made placeholder (KEEPER_CLIPS)
//   rig 'spirit:<file>' / 'manamal:<file>' (the glb's basename) -> savedClip(rig, clip)
// The BUNDLE imports the json, so a saved clip reaches the game at the next deploy; the editor reads the route live.
//
// BETA M296 s4: CUSTOM CLIPS (Alex's new clips / emotes, made with the editor's "New clip"). Saved under `<rig>/<name>` with
// `custom: true`; the name is lowercase-dash (CUSTOM_NAME_RE), unique on its rig, and never a built-in clip's name (the Keeper's
// CLIP_IDS, a glb's own clip names), so a custom clip can never stand in for a clip the game already plays.
//   ★ THE GAME IGNORES EVERY CUSTOM CLIP until the hub wires one: savedClip / savedOffsets here and the keeper-clips.ts loader all
//     skip `custom: true`. Only the editor (it reads the route) lists and plays them.
//   Keeper custom clip: the same tracks as any Keeper clip (CLIP_LIMBS offsets from the rest pose).
//   Spirit / Mana'mal custom clip, two shapes, told apart by `base`:
//     base set   = copied from a clip on the rig: per-bone OFFSETS on that glb clip (exactly like a saved glb clip).
//     base unset = started from the REST POSE: no glb clip runs under it; each key is the bone's FULL pose, stated against its
//                  bind (rest) pose: rotation = bind rotation + r (euler rad), position = bind position + p (metres). A bone with
//                  no track holds its bind pose. (A player for it: reset the clip's bones to bind each frame, then add the keys.)
//   A loop custom clip is sealed like every loop (sealLoop: end key = start key) on every clean and every edit.
// ★ PURE (no React, no three). Node test: anim-clips.test.ts.
import SAVED from './anim-clips.json'
import { KEEPER_CLIPS, sealLoop, type ClipId, type KeeperClip, type LimbKey } from './keeper-clips'
export { sealLoop }

type V3 = [number, number, number]
/** the editor's clip: a KeeperClip with any track names, plus the glb clip it layers on (spirits) */
export interface AnimClip { dur: number; loop: boolean; base?: string; tracks: Record<string, LimbKey[]>; /** M296 s4: a clip Alex made (New clip); the game skips it */ custom?: true }

export const RIG_RE = /^(keeper|(spirit|manamal):[a-z0-9_-]{1,48})$/
export const CLIP_RE = /^[A-Za-z0-9_ .|-]{1,48}$/
export const TRACK_RE = /^[A-Za-z0-9_.:|-]{1,64}$/
export const clipKey = (rig: string, clip: string) => `${rig}/${clip}`
export function isClipKey(k: unknown): k is string {
  if (typeof k !== 'string') return false
  const i = k.indexOf('/'); return i > 0 && RIG_RE.test(k.slice(0, i)) && CLIP_RE.test(k.slice(i + 1))
}

const r4 = (n: number) => Math.round(n * 10000) / 10000
const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null)
const v3 = (v: unknown, lim: number): V3 | undefined => {
  if (!Array.isArray(v) || v.length !== 3) return undefined
  const o = v.map(x => num(x, -lim, lim)); return o.every(x => x !== null) ? (o as number[]).map(r4) as V3 : undefined
}
/** M296: pose limits (m / rad) a typed value clamps to; the sliders stop short of these */
export const MAX_P = 3, MAX_R = 2 * Math.PI
export const MAX_KEYS = 64, MAX_TRACKS = 96

/** any input -> one clean key, or null (t is required) */
export function cleanKey(v: unknown): LimbKey | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>, t = num(o.t, 0, 1); if (t === null) return null
  const k: LimbKey = { t: r4(t) }
  const p = v3(o.p, MAX_P), r = v3(o.r, MAX_R), s = num(o.s, 0.2, 3)
  if (p) k.p = p; if (r) k.r = r; if (s !== null) k.s = r4(s)
  // M565 s1: a hand key's finger curls [index, middle, ring + pinky, thumb], -1 open .. +1 closed (all four, or none)
  if (Array.isArray(o.c) && o.c.length === 4) { const c = o.c.map(x => num(x, -1, 1)); if (c.every(x => x !== null)) k.c = (c as number[]).map(r4) as [number, number, number, number] }
  return k
}
/** any input -> a whole clip (keys sorted by t, one key per t, bad keys dropped) */
export function cleanClip(v: unknown): AnimClip {
  const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>
  const tracks: Record<string, LimbKey[]> = {}
  const src = (o.tracks && typeof o.tracks === 'object' ? o.tracks : {}) as Record<string, unknown>
  for (const [name, keys] of Object.entries(src).slice(0, MAX_TRACKS)) {
    if (!TRACK_RE.test(name) || !Array.isArray(keys)) continue
    const ks = sortKeys(keys.map(cleanKey).filter((k): k is LimbKey => !!k)).slice(0, MAX_KEYS)
    if (ks.length) tracks[name] = ks
  }
  const c: AnimClip = { dur: r4(num(o.dur, 0.05, 60) ?? 1), loop: o.loop !== false, tracks }
  if (typeof o.base === 'string' && CLIP_RE.test(o.base)) c.base = o.base
  if (o.custom === true) c.custom = true   // M296 s4: kept through every clean (the route re-cleans the whole file on each save)
  return sealLoop(c)   // M296 s3: a loop's end key = its start key (saved files are normalized on every load)
}
export function cleanClips(v: unknown): Record<string, AnimClip> {
  const out: Record<string, AnimClip> = {}
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, c] of Object.entries(v)) if (isClipKey(k)) out[k] = cleanClip(c)
  return out
}
function sortKeys(ks: LimbKey[]): LimbKey[] {
  const out: LimbKey[] = []
  for (const k of [...ks].sort((a, b) => a.t - b.t)) { if (out.length && Math.abs(out[out.length - 1].t - k.t) < 1e-4) out[out.length - 1] = k; else out.push(k) }
  return out
}

// ── editing (pure: each returns a NEW clip) ───────────────────────────────────────────────────────────────────────────
const withTrack = (c: AnimClip, track: string, keys: LimbKey[]): AnimClip => {
  const tracks = { ...c.tracks }; if (keys.length) tracks[track] = keys; else delete tracks[track]
  return sealLoop({ ...c, tracks })   // M296 s3: every edit re-mirrors a loop's end keys from its start keys
}
/** M296 s3: in a loop the end (t=1) IS the start (t=0): true for a key the editor shows as linked (not draggable, edits go to t=0) */
export const isLoopEnd = (c: Pick<AnimClip, 'loop'>, t: number) => c.loop && t >= 1 - 1e-4
const edgeT = (t: number) => t <= 1e-4 || t >= 1 - 1e-4
/** set (add or replace) the key at t on a track (a loop's end key: sets the start key, which the end mirrors) */
export function setKey(c: AnimClip, track: string, key: LimbKey): AnimClip {
  const t = isLoopEnd(c, key.t) ? 0 : r4(Math.min(1, Math.max(0, key.t)))
  return withTrack(c, track, sortKeys([...(c.tracks[track] ?? []).filter(k => Math.abs(k.t - t) >= 1e-4), { ...key, t }]))
}
/** move the key at index i to time t (lands on another key = replaces it) */
export function moveKey(c: AnimClip, track: string, i: number, t: number): AnimClip {
  const ks = c.tracks[track]; if (!ks?.[i]) return c
  if (c.loop && (edgeT(ks[i].t) || edgeT(t))) return c   // M296 s3: a loop's seam keys stay put, and nothing lands on the seam
  const k = { ...ks[i], t: r4(Math.min(1, Math.max(0, t))) }
  return withTrack(c, track, sortKeys([...ks.filter((_, j) => j !== i && Math.abs(_.t - k.t) >= 1e-4), k]))
}
export const deleteKey = (c: AnimClip, track: string, i: number): AnimClip => withTrack(c, track, (c.tracks[track] ?? []).filter((_, j) => j !== i))
/** the index of the key at t on a track (within half a frame of a 60-step timeline), or -1 */
export const keyAt = (c: AnimClip, track: string, t: number, eps = 0.004) => (c.tracks[track] ?? []).findIndex(k => Math.abs(k.t - t) <= eps)

// ── playback ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export interface TrackPose { p: V3; r: V3; s: number; /** M565 s1: a hand's finger curls (filled when the out has it) */ c?: [number, number, number, number] }
const ease = (u: number) => u * u * (3 - 2 * u)   // the same smoothstep keeper-clips plays with, so the editor shows what the game plays
/** one track at u (0..1 of the clip) */
export function sampleTrack(keys: LimbKey[] | undefined, u: number, out: TrackPose = { p: [0, 0, 0], r: [0, 0, 0], s: 1, c: [0, 0, 0, 0] }): TrackPose {
  out.p[0] = out.p[1] = out.p[2] = 0; out.r[0] = out.r[1] = out.r[2] = 0; out.s = 1; if (out.c) out.c[0] = out.c[1] = out.c[2] = out.c[3] = 0
  if (!keys?.length) return out
  let i = 0; while (i < keys.length - 1 && keys[i + 1].t <= u) i++
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)]
  const w = b === a || b.t <= a.t ? 0 : ease(Math.min(1, Math.max(0, (u - a.t) / (b.t - a.t))))
  for (let j = 0; j < 3; j++) {
    out.p[j] = (a.p?.[j] ?? 0) + ((b.p?.[j] ?? 0) - (a.p?.[j] ?? 0)) * w
    out.r[j] = (a.r?.[j] ?? 0) + ((b.r?.[j] ?? 0) - (a.r?.[j] ?? 0)) * w
  }
  out.s = (a.s ?? 1) + ((b.s ?? 1) - (a.s ?? 1)) * w
  if (out.c) for (let j = 0; j < 4; j++) out.c[j] = (a.c?.[j] ?? 0) + ((b.c?.[j] ?? 0) - (a.c?.[j] ?? 0)) * w
  return out
}
/** seconds into the clip -> u (a loop wraps; a one-shot holds its ends) */
export const clipU = (c: Pick<AnimClip, 'dur' | 'loop'>, time: number) => { const raw = c.dur > 0 ? time / c.dur : 1; return c.loop ? raw - Math.floor(raw) : Math.min(1, Math.max(0, raw)) }

// ── the game's readers ────────────────────────────────────────────────────────────────────────────────────────────────
const BUNDLED = cleanClips(SAVED)
/** a saved clip for a rig, or null */
export const savedClip = (rig: string, clip: string): AnimClip | null => { const c = BUNDLED[clipKey(rig, clip)]; return c && !c.custom ? c : null }   // M296 s4: never a custom clip
/** BETA M296 s2: a glb's rig name, as the editor lists it ('spirit:vulnyx-rigged' for /open/spirits/vulnyx-rigged.glb) */
export const glbRig = (kind: 'spirit' | 'manamal', url: string) => `${kind}:${(url.split('/').pop() ?? '').replace(/\.glb$/i, '')}`
/** BETA M296 s2: the saved OFFSET clips that layer on a glb's own clips, by glb clip name: a clip saved under the glb clip's own name
 *  (`spirit:vulnyx-rigged/idle`) whose base is that clip (or unset). A clip saved under a NEW name is not played in place of any glb
 *  clip. Only clips with at least one track come back; none at all = null (the model then does no offset work per frame). */
export function savedOffsets(rig: string, glbClips: readonly string[], clips: Record<string, AnimClip> = BUNDLED): Record<string, AnimClip> | null {
  const out: Record<string, AnimClip> = {}
  for (const n of glbClips) { const c = clips[clipKey(rig, n)]; if (c && !c.custom && (c.base ?? n) === n && Object.keys(c.tracks).length) out[n] = c }
  return Object.keys(out).length ? out : null
}
/** THE KEEPER'S CLIP: Alex's saved one if he saved it, else the M295 placeholder (keeper-clips.ts applies the saved json over
 *  KEEPER_CLIPS at load, so stepPlayer / sampleClip already play it; this is the same lookup for anyone reading a clip by id). */
export const keeperClip = (id: ClipId): KeeperClip => KEEPER_CLIPS[id]
/** a KeeperClip as an editor clip (a deep copy: the editor never mutates the placeholder) */
export const fromKeeperClip = (k: KeeperClip): AnimClip => cleanClip(JSON.parse(JSON.stringify(k)))

// ── BETA M296 s4: custom clips (New clip / rename / duplicate / delete in the editor; the route checks the same rules) ─────
export const isCustom = (c: unknown): boolean => !!c && typeof c === 'object' && (c as { custom?: unknown }).custom === true
/** a custom clip's name: lowercase letters / digits in dash-joined words, starting with a letter, at most 32 characters */
export const CUSTOM_NAME_RE = /^(?=.{1,32}$)[a-z][a-z0-9]*(-[a-z0-9]+)*$/
/** why `name` can't be a new custom clip on `rig` (a plain UI label), or null when it can. `builtins` = the rig's built-in clip
 *  names (Keeper: CLIP_IDS; a glb: its own clips); `clips` = the saved clips (any rig); `except` = the clip being renamed. */
export function customNameError(rig: string, name: string, builtins: readonly string[], clips: Record<string, unknown>, except?: string): string | null {
  if (!name) return 'Name it first'
  if (!CUSTOM_NAME_RE.test(name)) return 'Use lowercase letters, numbers and dashes (like happy-wave)'
  if (builtins.includes(name)) return 'A built-in clip has that name'
  if (name !== except && clipKey(rig, name) in clips) return 'That name is taken on this rig'
  return null
}
/** the custom clip names saved for a rig, sorted */
export const customNames = (rig: string, clips: Record<string, unknown>): string[] =>
  Object.keys(clips).filter(k => k.startsWith(rig + '/') && isCustom(clips[k])).map(k => k.slice(rig.length + 1)).sort()
/** a NEW custom clip. from = a clip on the rig to copy (its tracks and base), or null = the rest pose (no tracks, no base). */
export function newCustomClip(from: AnimClip | null, opts: { loop: boolean; dur: number }): AnimClip {
  const src = from ? JSON.parse(JSON.stringify(from)) as AnimClip : { dur: 1, loop: true, tracks: {} } as AnimClip
  const c: Record<string, unknown> = { dur: opts.dur, loop: opts.loop, tracks: src.tracks, custom: true }
  if (from?.base) c.base = from.base
  return cleanClip(c)
}
