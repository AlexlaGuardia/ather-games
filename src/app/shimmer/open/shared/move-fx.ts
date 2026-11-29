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

/** the status pill: untuned (nothing saved), tuned (saved), locked (Alex signed it off) */
export const MOVE_STATUS = ['untuned', 'tuned', 'locked'] as const
export type MoveStatus = typeof MOVE_STATUS[number]
export const MOVE_KEY_RE = /^(keeper|spirit):[a-z0-9_-]{1,48}$/
export const isMoveKey = (k: unknown): k is string => typeof k === 'string' && MOVE_KEY_RE.test(k)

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
/** untrusted (saved JSON / a POST body) -> an entry that is always in bounds; a bad field keeps the default */
export function cleanEntry(raw: unknown): MoveFxEntry {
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
  out.fx.id = base
  return out
}
export function cleanMoves(raw: unknown): Record<string, MoveFxEntry> {
  const out: Record<string, MoveFxEntry> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [k, v] of Object.entries(raw)) if (isMoveKey(k)) out[k] = cleanEntry(v)
  return out
}

// ── the game's reader ─────────────────────────────────────────────────────────────────────────────────────────────────────
const BUNDLED = cleanMoves(SAVED)
/** a saved move look, or null (null = the game plays what it always did) */
export const savedMoveFx = (key: string): MoveFxEntry | null => BUNDLED[key] ?? null
