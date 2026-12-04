// BETA M292 s1 (sprites, 2026-11-29): THE MOVES JSON the Move Workbench (/shimmer/dev/move-bench) saves and the GAME reads.
// Spec: /root/cortex/watch/packets/2026-11-29-fx-pool-move-workbench.md section 3 (Alex yes 11-29).
//
// One entry per move, keyed `keeper:<keeper-moves id>` or `spirit:<engine/moves id>`. An entry is the move's LOOK only: a pool
// preset (fx-pool-core, every knob in its declared bounds), the shared knobs (MOVE_SHARED, also declared, so the bench generates
// those sliders too), a status pill, a note and a sound slot (M298 fills it). Move DESIGN (what it does) is not in here.
//
// ★ The game reads ONLY saved entries (savedMoveFx). A move with no entry plays exactly what it played before (the flash): the
//   code default is "no pool burst", so nothing changes in the game until Alex saves a move. defaultBaseFor() is only the
//   bench's starting family for an unsaved move.
// ★ PURE (no three, no react): tsx tests it (move-fx.test.ts), the save route cleans with it.
import SAVED from './move-fx.json'
import { FX_PRESETS, parsePreset, type FxPreset } from './fx-pool-core'
import { cleanHitFeel, type HitFeel } from './hit-feel'
import { cleanShape, type MoveShape } from './move-shape-core'
import { ALL_MOVES } from '../../engine/moves'
import { stateAoe } from '../../engine/arena-moves'
import { castForMove, openAreaRadius } from '../../play3d/cast'

/** the status pill: untuned (nothing saved), tuned (saved), locked (Alex signed it off) */
export const MOVE_STATUS = ['untuned', 'tuned', 'locked'] as const
export type MoveStatus = typeof MOVE_STATUS[number]
// s2: a VARIANT is `<move key>~<n>` (n 2..99): a saved copy Alex can tune beside the real one. The game reads exact keys only, so
// a variant never plays in the game until its settings are copied back onto the move itself ("copy settings from").
export const MOVE_KEY_RE = /^(keeper|spirit):[a-z0-9_-]{1,48}(~[1-9][0-9]?)?$/
export const isMoveKey = (k: unknown): k is string => typeof k === 'string' && MOVE_KEY_RE.test(k)
/** the move a key (or variant key) belongs to */
export const baseKeyOf = (k: string): string => k.replace(/~[0-9]+$/, '')
/** the next free variant key of `key` among `saved` (`keeper:x~2`, then ~3 ...); null when 99 are taken */
export function variantKeyFor(key: string, saved: Readonly<Record<string, unknown>>): string | null {
  const b = baseKeyOf(key)
  for (let n = 2; n <= 99; n++) if (!(`${b}~${n}` in saved)) return `${b}~${n}`
  return null
}

export type MoveAt = 'hand' | 'target'
export interface MoveFxEntry {
  status: MoveStatus
  note: string
  /** the preset family it started from (FX_PRESETS id) */
  base: string
  fx: FxPreset
  /** spatial unit of the burst (world m) */
  scale: number
  /** where it plays: the caster's casting hand, or on the target */
  at: MoveAt
  /** the clip length the bench loops (s) */
  dur: number
  /** M298's sound slot: a sounds.json id or a path, '' = none yet */
  sound: string
  /** s2: this move's own HIT FEEL (every hit-feel.ts knob, in bounds); absent = its hits use the global table (HIT_FEEL) */
  hit?: HitFeel
  /** M409: an optional SHAPE layer beside the particles (move-shape-core: a shockwave RING or a cloud DOME); absent = as before */
  shape?: MoveShape
}

type SharedNum = { key: 'scale' | 'dur'; kind: 'num'; min: number; max: number; step: number; label: string }
type SharedEnum = { key: 'at'; kind: 'enum'; label: string; options: readonly MoveAt[] }
/** The shared knobs, declared like FX_PARAMS so the bench generates their sliders. */
export const MOVE_SHARED: readonly (SharedNum | SharedEnum)[] = [
  { key: 'scale', kind: 'num', min: 0.1, max: 3, step: 0.05, label: 'scale (m)' },
  { key: 'dur', kind: 'num', min: 0.3, max: 4, step: 0.05, label: 'clip length (s)' },
  { key: 'at', kind: 'enum', label: 'plays at', options: ['hand', 'target'] },
]

const KEEPER_BASE: Record<string, string> = {
  projectile: 'sparks', restore: 'mana-motes', surge: 'puff', field: 'ring', terrain: 'puff', status: 'swirl', impulse: 'burst',
  infusion: 'mana-motes', channel: 'swirl', gate: 'swirl', veil: 'puff', stance: 'mana-motes',
}
const SPIRIT_BASE: Record<string, string> = { solid: 'burst', compact: 'ring', expanding: 'ring', ignite: 'burst', flow: 'swirl', scatter: 'sparks', bind: 'swirl' }
/** the bench's starting family for an unsaved move: by cast archetype (keeper) or move state (spirit) */
export function defaultBaseFor(key: string, tag: string): string {
  const b = key.startsWith('spirit:') ? SPIRIT_BASE[tag] : KEEPER_BASE[tag]
  return b && FX_PRESETS[b] ? b : 'burst'
}
const TARGET_TAGS = new Set(['projectile', 'field', 'terrain', 'status', 'solid', 'expanding', 'scatter', 'bind', 'ignite'])
/** an unsaved move as the bench first shows it */
export function defaultEntry(key: string, tag: string): MoveFxEntry {
  const base = defaultBaseFor(key, tag)
  return { status: 'untuned', note: '', base, fx: parsePreset(FX_PRESETS[base], FX_PRESETS[base]), scale: 0.6, at: TARGET_TAGS.has(tag) ? 'target' : 'hand', dur: 1.5, sound: '' }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const SOUND_RE = /^[A-Za-z0-9_./-]{0,80}$/
/** untrusted (saved JSON / a POST body) -> an entry that is always in bounds; a bad field keeps the default.
 *  `key` (M409 s2): the move it is for; a shape that move may not carry (a cloud on a spirit move) is dropped. */
export function cleanEntry(raw: unknown, key?: string): MoveFxEntry {
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>
  const base = typeof r.base === 'string' && FX_PRESETS[r.base] ? r.base : 'burst'
  const out: MoveFxEntry = {
    status: MOVE_STATUS.includes(r.status as MoveStatus) && r.status !== 'untuned' ? r.status as MoveStatus : 'tuned',
    note: typeof r.note === 'string' ? r.note.replace(/[\u0000-\u001f]/g, ' ').slice(0, 200) : '',
    base, fx: parsePreset(r.fx, FX_PRESETS[base]), scale: 0.6, at: 'hand', dur: 1.5,
    sound: typeof r.sound === 'string' && SOUND_RE.test(r.sound) ? r.sound : '',
  }
  for (const s of MOVE_SHARED) {
    const v = r[s.key]
    if (s.kind === 'num') { if (typeof v === 'number' && Number.isFinite(v)) out[s.key] = clamp(v, s.min, s.max) }
    else if (s.options.includes(v as MoveAt)) out.at = v as MoveAt
  }
  if (r.hit && typeof r.hit === 'object' && !Array.isArray(r.hit)) out.hit = cleanHitFeel(r.hit)
  const sh = cleanShape(r.shape, key); if (sh) out.shape = sh
  out.fx.id = base
  return out
}

/** s2 "copy settings from": `from`'s LOOK (family, preset, shared knobs, hit feel) onto `into`; `into` keeps its own status pill,
 *  note and sound slot (those say something about THAT move, not about how it looks) */
export function copySettings(from: MoveFxEntry, into: MoveFxEntry, intoKey?: string): MoveFxEntry {
  const f = cleanEntry(from, intoKey)   // a keeper's cloud copied onto a spirit move stays behind (M409 s2)
  const out: MoveFxEntry = { ...f, status: into.status, note: into.note, sound: into.sound }
  if (!f.hit) delete out.hit
  if (!f.shape) delete out.shape
  return out
}
export function cleanMoves(raw: unknown): Record<string, MoveFxEntry> {
  const out: Record<string, MoveFxEntry> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [k, v] of Object.entries(raw)) if (isMoveKey(k)) out[k] = cleanEntry(v, k)
  return out
}

// ── M409: the move's AREA (the ring IS the hit area) ─────────────────────────────────────────────────────────────────────────
/** the engine's area radius for a move key, or null where the move has none. Spirit moves: the arena's per-state aoe
 *  (engine/arena-moves stateAoe: today only the EXPANDING state has one). Keeper moves (M409 s2): the placed DISC of a field or
 *  status cast, at the radius the open world's combat sim applies it (cast.ts openAreaRadius = areaSize / 2, floored): Hush 2.5,
 *  Monsoon Veil 3.5 (M409 s3; s2 read areaSize as a radius and drew 2x). */
export function moveArea(key: string): number | null {
  const [side, id] = baseKeyOf(key).split(':')
  if (side === 'keeper') {
    const sp = castForMove(id)
    // M409 s3 (M407 s4 rule, now for every keeper shape): a keeper shape plays only in the OPEN WORLD, whose combat sim reads
    // areaSize as the disc's WIDTH (combat-casts: r = openAreaRadius). So the shape's edge is the zone's edge: Grey Arena 7 -> 3.5,
    // Monsoon Veil 7 -> 3.5, Hush 5 -> 2.5. A line / lane cast is not a disc, so none.
    return (sp.holds || sp.archetype === 'status' || sp.archetype === 'field') && sp.areaSize > 0 && !sp.line && !sp.lane ? openAreaRadius(sp) : null
  }
  if (side !== 'spirit') return null
  const mv = ALL_MOVES[id]; if (!mv) return null
  const a = stateAoe(mv.state)
  return a > 0 ? a : null
}
/** the radius a shape plays at: on a move with an engine area, THAT number (a ring = the hit area; a keeper's cloud = its hide
 *  zone, e.g. Monsoon Veil 3.5 m), otherwise its own saved knob. (A spirit move carries only a ring, so a spirit cloud never arises.) */
export const shapeRadius = (key: string, s: MoveShape): number => moveArea(key) ?? s.radius

/** M409 s2: where a KEEPER cast's shape stands in the open world: on the ground at the cast's own aim point, the eye's forward
 *  flattened and walked `castForMove(id).castRange` from the feet (the same rule as Shimmer3D / VoxelWorld's placed casts;
 *  castRange 0 = at the feet). `feetY` = eye y minus the eye height. A flat camera forward falls back to straight ahead. */
export function keeperShapeAt(moveId: string, eye: { x: number; z: number }, fwd: { x: number; z: number }, feetY: number): { x: number; y: number; z: number } {
  const r = castForMove(moveId).castRange, l = Math.hypot(fwd.x, fwd.z)
  return l < 1e-6 ? { x: eye.x, y: feetY, z: eye.z } : { x: eye.x + (fwd.x / l) * r, y: feetY, z: eye.z + (fwd.z / l) * r }
}

// ── the game's reader ─────────────────────────────────────────────────────────────────────────────────────────────────────
const BUNDLED = cleanMoves(SAVED)
/** a saved move look, or null (null = the game plays what it always did) */
export const savedMoveFx = (key: string): MoveFxEntry | null => BUNDLED[key] ?? null

// ── s2: SPIRIT moves in the game ──────────────────────────────────────────────────────────────────────────────────────────
// A Clash bout's engine log (clash-fight.ts FightEvent) grows as the ring plays it; a spirit throwing her move is a 'start'
// event with move 'bonded' and its moveId. The ring fires that move's saved burst (if any) from her, once per event.
export interface CastLogEvent { kind: string; side: 0 | 1; move?: string; moveId?: string }
/** the spirit casts in log[from..]: the side and the move key (`spirit:<id>`), in order */
export function spiritCastsIn(log: readonly CastLogEvent[], from: number): { side: 0 | 1; key: string }[] {
  const out: { side: 0 | 1; key: string }[] = []
  for (let i = Math.max(0, from); i < log.length; i++) {
    const e = log[i]
    if (e.kind === 'start' && e.move === 'bonded' && e.moveId) out.push({ side: e.side, key: `spirit:${e.moveId}` })
  }
  return out
}
