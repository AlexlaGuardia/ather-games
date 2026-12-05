// BETA M428 s3 (play lane 12-05, Alex 12-04 19:45: "line, then sync walls in multiplayer"): A LASTING WALL CROSSES THE WIRE.
// A keeper's Firewall (a CombatField with `wall`, laid by combat-casts runCast) is one serialisable record: its centre, its line
// { ang, len, w } (or disc radius), the statuses it holds and how long it has LEFT. The caster relays it on the Wilds socket
// (open-mp.tsx openNet().relay, the same channel as party pings and shared fights) the frame it is laid, and again to any keeper
// who arrives while it still stands (a late joiner). Each receiver lays its OWN copy on its own combat clock (now + secs left), so it
// draws there (the orange strip + the move's saved bench look) and its own local sim (Hollows it runs, spit it flies) obeys it
// exactly as the caster's does. Seconds LEFT, never an absolute time: no two keepers share a clock.
// NOT here (scope): the wall does nothing to other KEEPERS (no PvP effect): a remote wall never drains regen or heals anyone.
// PURE (no react, no three): wall-sync.test.ts.
import type { CombatField, HollowFx } from '../ather/combat'

export const WALL_KIND = 'wall'
/** a record whose numbers are out of these is a bad one (not drawn): metres from the origin, seconds left, line size */
const MAX_COORD = 5000, MAX_SECS = 120, MAX_LEN = 60
const FX_OK: ReadonlySet<string> = new Set<HollowFx>(['rooted', 'disarmed', 'blinded', 'slowed', 'staggered', 'vulnerable', 'burning'])
const r2 = (v: number) => Math.round(v * 100) / 100

/** this page load's tag on its walls (M449 s2): a reloaded page keeps its net id but restarts its wall ids, so without the tag a mate
 *  who heard wall i before the reload would drop the new wall i as one already laid (wallKey). Fresh every load, never stored. */
export const WALL_LOAD = Math.random().toString(36).slice(2, 10)

/** the wire record */
export interface WallMsg { i: number; m: string; x: number; y: number; z: number; r: number; s: number; fs: number; fx: string[]; ss: boolean; c: string
  /** the caster's page-load tag (WALL_LOAD); absent on a record from an older client */
  k?: string
  l?: { a: number; n: number; w: number }
  /** M435: a SOLID line's height (m); absent = not solid */
  b?: number }

/** a wall of MINE worth telling about: a lasting wall this keeper laid (not one heard from a mate), still standing */
export const isOwnWall = (f: CombatField, now: number): boolean => !!f.wall && !f.from && f.until > now

/** the record for a wall, `now` = the caster's combat clock (s = its seconds LEFT) */
export function encodeWall(f: CombatField, now: number, load: string = WALL_LOAD): WallMsg {
  return { i: f.id, k: load, m: f.moveId, x: r2(f.x), y: r2(f.y), z: r2(f.z), r: r2(f.r), s: r2(Math.max(0, f.until - now)), fs: r2(f.fxSecs ?? 0),
    fx: [...(f.fx ?? [])], ss: !!f.stopsShots, c: f.colour, ...(f.line ? { l: { a: Math.round(f.line.ang * 1e4) / 1e4, n: r2(f.line.len), w: r2(f.line.w) } } : {}),
    ...(f.line && f.solid ? { b: r2(f.solid) } : {}) }
}

const num = (v: unknown, lo: number, hi: number): number | null => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null

/** a heard record as this keeper's own field, laid on ITS clock (`now`) with id `id`; null = not a wall record (ignored) */
export function decodeWall(data: unknown, from: string, now: number, id: number): CombatField | null {
  const d = data as Partial<WallMsg> | null
  if (!d || typeof d !== 'object' || typeof d.m !== 'string' || !d.m || d.m.length > 40) return null
  const i = num(d.i, 0, Number.MAX_SAFE_INTEGER),   // ids run from a per-keeper base (zone-fight idBase: up to ~4.3e9)
     x = num(d.x, -MAX_COORD, MAX_COORD), y = num(d.y, -MAX_COORD, MAX_COORD), z = num(d.z, -MAX_COORD, MAX_COORD)
  const r = num(d.r, 0, MAX_LEN), s = num(d.s, 0, MAX_SECS), fs = num(d.fs ?? 0, 0, MAX_SECS)
  if (i === null || x === null || y === null || z === null || r === null || s === null || fs === null || s <= 0) return null
  let line: CombatField['line']
  if (d.l !== undefined) {
    const a = num(d.l?.a, -10, 10), n = num(d.l?.n, 0.1, MAX_LEN), w = num(d.l?.w, 0.05, MAX_LEN)
    if (a === null || n === null || w === null) return null
    line = { ang: a, len: n, w }
  }
  // M435: a solid line's height; a bad one = a bad record (never a wall that silently is not solid), solid without a line = not drawn
  let solid: number | undefined
  if (d.b !== undefined) { const b = num(d.b, 0.1, 20); if (b === null || !line) return null; solid = b }
  const fx = (Array.isArray(d.fx) ? d.fx : []).filter((k): k is HollowFx => typeof k === 'string' && FX_OK.has(k)).slice(0, 7)
  const colour = typeof d.c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(d.c) ? d.c : '#ff9a50'
  return { id, moveId: d.m, x, y, z, r, until: now + s, nextTick: now, dps: 0, hps: 0, cage: false, stopsShots: d.ss === true, colour, fx,
    side: from, drainsRegen: false, wall: true, fxSecs: fs || undefined, from, rid: i, ...(line ? { line } : {}), ...(solid ? { solid } : {}) }
}

/** the key a heard wall is known by (one per caster per page load per wall: a re-send to a late joiner, or heard twice, is laid once;
 *  the same caster's wall i after a reload is a NEW wall) */
export const wallKey = (from: string, i: number, load = '') => load ? `${from}:${load}:${i}` : `${from}:${i}`
/** the load tag a heard record carries ('' = none, or not a sane one) */
export const loadOf = (data: unknown): string => { const k = (data as { k?: unknown } | null)?.k; return typeof k === 'string' && /^[a-z0-9]{1,16}$/.test(k) ? k : '' }

/** who to tell about my standing walls now: every live peer not told yet (a late joiner, or one back from a blink). `told` keeps,
 *  per wall id, the peers already told; returns [peer, wall] pairs and records them. Walls gone from `walls` are forgotten. */
export function lateSends(walls: readonly CombatField[], live: readonly string[], told: Map<number, Set<string>>): [string, CombatField][] {
  const out: [string, CombatField][] = []
  for (const k of [...told.keys()]) if (!walls.some(w => w.id === k)) told.delete(k)
  for (const w of walls) {
    let t = told.get(w.id)
    if (!t) { t = new Set(live); told.set(w.id, t); continue }   // just laid: the broadcast already went to everyone in the room
    for (const p of live) if (!t.has(p)) { t.add(p); out.push([p, w]) }
  }
  return out
}

// ── BETA M449 A BORED WALL BREAKS FOR EVERYONE (Meltbore, Alex 12-05) ─────────────────────────────────────────────────────────
// A Meltbore stuck on a SOLID wall (combat-casts stepSticks) breaks it on the borer's clock. The borer tells the room which wall: its
// OWNER (the keeper who laid it: `o`) and the owner's own id for it (`i`, the wire record's i). Each keeper finds its copy (its own
// wall when it is the owner, else the heard one: from = o, rid = i) and ends it now. A record that names no wall here is ignored.
export const WALL_BREAK_KIND = 'wall-break'
export interface WallBreakMsg { o: string; i: number }
/** the record for breaking wall `f` here; `self` = this keeper's net id (the owner of a wall it laid itself) */
export const encodeWallBreak = (f: CombatField, self: string): WallBreakMsg => ({ o: f.from ?? self, i: f.rid ?? f.id })
/** the field a heard break names in `fields` (as this keeper `self` holds it), or null */
export function wallOfBreak(data: unknown, fields: readonly CombatField[], self: string): CombatField | null {
  const d = data as Partial<WallBreakMsg> | null
  if (!d || typeof d !== 'object' || typeof d.o !== 'string' || !d.o || typeof d.i !== 'number' || !Number.isFinite(d.i)) return null
  return fields.find(f => f.wall && (d.o === self ? !f.from && f.id === d.i : f.from === d.o && f.rid === d.i)) ?? null
}
