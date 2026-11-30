// ── BETA M84 s2: BUILD on a Creative-mode zone (pure; ZoneBuilder.tsx drives it, zone-build.test.ts tests it) ──
// Alex 11-23: "remove and place building zones after preparing the landscape and then build out each house and building".
// The parts are the PLAYER's building parts (furniture.ts: M98b wall panels + floor slabs, and the furniture) and every
// placement goes through the player's own rule (rooms.ts canPlacePiece: overlap, slab-under-furniture, panel at any angle),
// with the zone as the site (PieceSite: inside the zone rectangle, no plot fixtures). No costs, no bag: nothing is taken.
// The pieces are ZONE-LOCAL (builder-zones.ts ZonePiece), so the build belongs to the zone: deleting the zone deletes it.
import { canPlacePiece, TABLE_ITEM, type Works, type Piece, type PieceSite } from '../../open/ather/rooms'
import { FURNITURE, FURNITURE_ORDER } from '../../open/ather/furniture'
import { normQ, quadBounds, anchorSnap, flushAxis, isWholeQ, snapTo, type Snap, type Anchor } from '../../open/ather/build-prefs'
import { raised } from '../../open/ather/build-catalog'
import { ZONE_PIECES_MAX, type Zone, type ZonePiece } from '../../world/builder-zones'

/** what the zone build offers: every player part except the planning table (one per keeper, a plot thing) and the lift (a shaft
 *  through storeys the zone build does not have) */
export const ZONE_PARTS: readonly string[] = FURNITURE_ORDER.filter(id => id !== TABLE_ITEM && !FURNITURE[id].shaft)
export type PartGroup = 'walls' | 'floors' | 'roofs' | 'furniture'
/** M84 s4: the pieces that rest ON the wall tops (roofs, ceilings, beams, upper floors: build-catalog RAISED) are their own group */
export const partGroup = (item: string): PartGroup => FURNITURE[item]?.panel ? 'walls' : FURNITURE[item]?.slab ? 'floors' : raised(FURNITURE[item]) ? 'roofs' : 'furniture'

const NOBODY: ReadonlySet<string> = new Set()
const worksOf = (pieces: readonly ZonePiece[]): Works => ({ v: 1, rooms: [], chests: [], pieces: pieces.map(p => ({ ...p, placedAt: 0 }) as Piece) })
export const zoneSite = (z: Pick<Zone, 'x0' | 'z0' | 'x1' | 'z1'>): PieceSite => {
  const w = z.x1 - z.x0, d = z.z1 - z.z0, e = 1e-6
  return { inside: (x, y) => x >= -e && x <= w + e && y >= -e && y <= d + e }
}

export type BuildVerdict = { ok: true; zone: Zone } | { ok: false; why: string }
/** can `item` stand at local (x, z) turned q, among the zone's other pieces (`skip` = the one being moved/turned) */
export function canSet(z: Zone, item: string, x: number, y: number, q: number, skip?: string): { ok: true } | { ok: false; why: string } {
  if (!ZONE_PARTS.includes(item)) return { ok: false, why: 'Not a building part.' }
  const rest = (z.build ?? []).filter(p => p.id !== skip)
  if (!skip && rest.length >= ZONE_PIECES_MAX) return { ok: false, why: `${ZONE_PIECES_MAX} parts already stand in this zone.` }
  const v = canPlacePiece(worksOf(rest), NOBODY, item, x, y, q, undefined, zoneSite(z), !!skip)
  return v.ok ? { ok: true } : { ok: false, why: v.why }
}
const newId = (z: Zone, now: number) => { let id = `p${now.toString(36)}`; for (let n = 1; (z.build ?? []).some(p => p.id === id); n++) id = `p${now.toString(36)}-${n}`; return id }
const r3 = (v: number) => Math.round(v * 1000) / 1000
const withBuild = (z: Zone, b: ZonePiece[]): Zone => { const o: Zone = { ...z }; if (b.length) o.build = b; else delete o.build; return o }

/** set a new part (free: no bag, no cost) */
export function setPart(z: Zone, item: string, x: number, y: number, q: number, now = Date.now()): BuildVerdict {
  const c = canSet(z, item, x, y, q); if (!c.ok) return c
  return { ok: true, zone: withBuild(z, [...(z.build ?? []), { id: newId(z, now), item, x: r3(x), z: r3(y), q: normQ(q) }]) }
}
/** move (and/or turn) a standing part */
export function movePart(z: Zone, id: string, x: number, y: number, q: number): BuildVerdict {
  const p = (z.build ?? []).find(o => o.id === id); if (!p) return { ok: false, why: 'That part is gone.' }
  const c = canSet(z, p.item, x, y, q, id); if (!c.ok) return c
  return { ok: true, zone: withBuild(z, (z.build ?? []).map(o => o.id === id ? { ...o, x: r3(x), z: r3(y), q: normQ(q) } : o)) }
}
export const deletePart = (z: Zone, id: string): Zone => withBuild(z, (z.build ?? []).filter(o => o.id !== id))
/** the part under local (x, z): furniture above a slab (the topmost thing you see), else the slab */
export function partAt(z: Zone, x: number, y: number, quadOf: (p: ZonePiece) => [number, number][]): ZonePiece | null {
  const inQ = (q: [number, number][]) => { let s = 0; for (let i = 0; i < 4; i++) { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % 4]; const c = (bx - ax) * (y - az) - (bz - az) * (x - ax); if (c !== 0) { if (s === 0) s = Math.sign(c); else if (Math.sign(c) !== s) return false } } return true }
  const hits = (z.build ?? []).filter(p => inQ(quadOf(p)))
  return hits.find(p => !FURNITURE[p.item].slab) ?? hits[hits.length - 1] ?? null
}

// ── BETA M84 s4: ANCHOR MODE (Alex 11-30 "anchors + roofs") ──
// The player's Place-mode anchor (build-prefs.ts anchorSnap, M98 s2) made automatic for the zone plan: while Anchor is on, the
// ghost snaps in the frame of the NEAREST standing part of its own layer (rooms.ts: slab 0, standing 1, on the wall tops 2) that
// it is within ANCHOR_REACH of, so it lands touching that part's face with their edges in line (a run of wall panels flush, a
// corner, a roof section chained to the last). A piece over a floor slab (furniture, walls) snaps ONTO the slab (edges in line).
// Nothing near, or Anchor off: the zone's grid (the player's snap size). Free snap + Anchor = the quarter-metre steps off the face.
// Parts stand on the ground (or a slab of the same zone) by themselves in the game (zone-parts.ts): the plan has no height to snap.
export const ANCHOR_REACH = 1
const layerOf = (item: string) => { const f = FURNITURE[item]; return !f ? -1 : f.slab ? 0 : raised(f) ? 2 : 1 }
const anchorOf = (p: ZonePiece): Anchor => { const f = FURNITURE[p.item]; return { x: p.x, z: p.z, q: p.q, w: f.w, d: f.d, floor: !!f.slab } }
/** the part a ghost of `item` at raw local (x, z) would anchor to (null = none in reach) and whether it stands ONTO it */
export function anchorFor(z: Zone, item: string, x: number, y: number, skip?: string): { part: ZonePiece; onto: boolean } | null {
  const g = FURNITURE[item]; if (!g) return null
  const reach = Math.hypot(g.w, g.d) / 2 + ANCHOR_REACH, L = layerOf(item)
  let best: { part: ZonePiece; onto: boolean; d: number } | null = null
  for (const p of z.build ?? []) {
    if (p.id === skip || !FURNITURE[p.item]) continue
    const pl = layerOf(p.item), f = FURNITURE[p.item], b = quadBounds(p.x, p.z, f.w, f.d, p.q)
    const dx = Math.max(b.x0 - x, 0, x - b.x1), dz = Math.max(b.z0 - y, 0, y - b.z1), d = Math.hypot(dx, dz)
    const onto = pl === 0 && L === 1 && d === 0   // over a floor slab: ride ON it
    if (pl !== L && !onto) continue
    if (d > reach) continue
    const rank = onto ? d + 1e3 : d   // a same-layer neighbour beats the slab underneath
    if (!best || rank < best.d) best = { part: p, onto, d: rank }
  }
  return best && { part: best.part, onto: best.onto }
}
/** where a ghost of `item` turned q lands for the raw pointer (x, z): the anchor's frame when Anchor is on and a part is in reach */
export function zoneSnap(z: Zone, item: string, x: number, y: number, q: number, snap: Snap, anchorOn: boolean, skip?: string): { x: number; z: number; anchor: string | null } {
  const f = FURNITURE[item]
  const a = anchorOn && f ? anchorFor(z, item, x, y, skip) : null
  if (!a || !f) return { x: snapTo(x, snap), z: snapTo(y, snap), anchor: null }
  const [sx, sz] = magnetSnap(x, y, snap || 0.25, anchorOf(a.part), f.w, f.d, q, a.onto)
  return { x: sx, z: sz, anchor: a.part.id }
}
/** within MAGNET of touching the anchor's face (or of an edge in line with one of its edges) the ghost is PULLED there, whatever
 *  the snap size: a plan click is coarse, and flush is what the anchor is for. Further off: the player's anchorSnap steps. */
export const MAGNET = 0.5
const dust = (v: number) => Math.round(v * 1e6) / 1e6
function magnetSnap(x: number, y: number, s: Snap, a: Anchor, w: number, d: number, q: number, onto: boolean): [number, number] {
  const rel = normQ(q - a.q)
  if (!Number.isInteger(rel)) return anchorSnap(x, y, s, a, w, d, q, onto)   // turned off its square: no edge lies flush
  const ang = (normQ(a.q) * Math.PI) / 2, c = Math.cos(ang), sn = Math.sin(ang), dx = x - a.x, dz = y - a.z
  const lx0 = dx * c + dz * sn, lz0 = -dx * sn + dz * c
  const [pw, pd] = rel % 2 ? [d, w] : [w, d], tx = a.w / 2 + pw / 2, tz = a.d / 2 + pd / 2
  const besideX = Math.abs(lx0) / tx >= Math.abs(lz0) / tz
  const on = onto && !!a.floor && Math.abs(lx0) < tx && Math.abs(lz0) < tz
  const axis = (l: number, ah: number, ph: number, beside: boolean) => {
    if (beside) { const touch = ah + ph; return Math.abs(l) < touch + MAGNET ? (l < 0 ? -1 : 1) * touch : flushAxis(l, ah, ph, s, true) }
    const c0 = Math.abs(l - (ah - ph)) <= Math.abs(l + (ah - ph)) ? ah - ph : -(ah - ph)   // the nearer of the two edge lines
    return Math.abs(l - c0) < MAGNET ? c0 : flushAxis(l, ah, ph, s, false)
  }
  const lx = axis(lx0, a.w / 2, pw / 2, !on && besideX), lz = axis(lz0, a.d / 2, pd / 2, !on && !besideX)
  return [dust(a.x + lx * c - lz * sn), dust(a.z + lx * sn + lz * c)]
}

// ── BETA M84 s4: ROOF OVER THE WALLS (one press) ──
// The zone's standing walls (wall-height pieces 0.3 m thick: panels, doors, windows; square to the axes) give one outer rectangle.
// The side across the walls that carry it a gable roof spans (Magii 246c2cc: sections 2 m long across a 4.6 m span = a 4 m room + eaves) -> gable sections
// chained along the long side; any other size -> 2 x 2 m flat roof tiles over the whole rectangle. Skin = the player's two
// (Magii 9c9e688): clay tile or turf. A roof already over the walls is replaced (press again to change skin). The look of the
// default (gable when it fits, else flat; no gable ends) is Alex's call (board M84 ask).
export type RoofSkin = 'tile' | 'turf'
export const GABLE_FITS = [3.8, 4.7] as const   // the walls' outer short side a 4.6 m gable spans (0.3 m eaves on a 4 m room at the most)
const isRoof = (item: string) => ['gable', 'slope', 'flat'].includes(FURNITURE[item]?.shape ?? '')
const isWall = (p: ZonePiece) => { const f = FURNITURE[p.item]; return !!f && !f.slab && !raised(f) && f.h >= 4.8 && f.d <= 0.3 + 1e-9 && f.w >= 1 && isWholeQ(p.q) }
export function wallsRect(z: Zone): { x0: number; z0: number; x1: number; z1: number } | null {
  const ws = (z.build ?? []).filter(isWall); if (ws.length < 2) return null
  const bs = ws.map(p => quadBounds(p.x, p.z, FURNITURE[p.item].w, FURNITURE[p.item].d, p.q))
  return { x0: Math.min(...bs.map(b => b.x0)), z0: Math.min(...bs.map(b => b.z0)), x1: Math.max(...bs.map(b => b.x1)), z1: Math.max(...bs.map(b => b.z1)) }
}
export function roofOver(z: Zone, skin: RoofSkin = 'tile', now = Date.now()): BuildVerdict {
  const r = wallsRect(z); if (!r) return { ok: false, why: 'Set two walls first.' }
  const W = r.x1 - r.x0, D = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2
  // the old roof over these walls goes (its centre inside the rectangle)
  let out: Zone = withBuild(z, (z.build ?? []).filter(p => !(isRoof(p.item) && p.x >= r.x0 - 1e-6 && p.x <= r.x1 + 1e-6 && p.z >= r.z0 - 1e-6 && p.z <= r.z1 + 1e-6)))
  // which way the gable spans: across the walls that carry it (the longer run of walls along x -> span z), a tie (a closed room) ->
  // its short side; the other way when only that fits; neither -> flat
  const ws = (z.build ?? []).filter(isWall), runX = ws.filter(p => Math.round(normQ(p.q)) % 2 === 0).reduce((t, p) => t + FURNITURE[p.item].w, 0)
  const runZ = ws.reduce((t, p) => t + FURNITURE[p.item].w, 0) - runX
  const fits = (v: number) => v >= GABLE_FITS[0] - 1e-6 && v <= GABLE_FITS[1] + 1e-6
  const want = runX > runZ ? 'z' : runZ > runX ? 'x' : W >= D ? 'z' : 'x'   // the axis the span runs across
  const span = fits(want === 'z' ? D : W) ? want : fits(want === 'z' ? W : D) ? (want === 'z' ? 'x' : 'z') : null
  const alongX = span === 'z', long = alongX ? W : D
  const cells: { item: string; x: number; z: number; q: number }[] = []
  if (span) {
    const n = Math.max(1, Math.ceil(long / 2 - 1e-6))
    for (let k = 0; k < n; k++) { const t = (k - (n - 1) / 2) * 2; cells.push({ item: `roof_gable_${skin}`, x: alongX ? cx + t : cx, z: alongX ? cz : cz + t, q: alongX ? 0 : 1 }) }
  } else {
    const nx = Math.max(1, Math.ceil(W / 2 - 1e-6)), nz = Math.max(1, Math.ceil(D / 2 - 1e-6))
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) cells.push({ item: `roof_flat_${skin}`, x: cx + (i - (nx - 1) / 2) * 2, z: cz + (j - (nz - 1) / 2) * 2, q: 0 })
  }
  for (const [k, c] of cells.entries()) { const v = setPart(out, c.item, c.x, c.z, c.q, now + k); if (!v.ok) return { ok: false, why: `The roof does not fit: ${v.why}` }; out = v.zone }
  return { ok: true, zone: out }
}
