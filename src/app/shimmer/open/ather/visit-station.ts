// ── BETA M404 s2: THE VISITING STATION, a real station that stands OFF the keeper's plot (the Glade pads, behind ?spine=1) ──
// The bench panel (workshop.tsx BenchPanel) works on a `Works` and a room id. On the plot that is the keeper's own Works; at a
// Glade pad it is a ONE-ROOM Works built here, whose room is a phantom (`visit:<kind>`) that is never written into the plot
// save. Inputs come from the bag (the store is stocked from it, or a bait/filet takes straight from it), outputs go to the bag
// (Collect, or straight in), and the room's station state rides the pads save (glade-teach-pads.ts PadsSave.st), nothing else.
// The keeper is the only worker (no Moglin on a pad, no stockpile): a focus runs only while the panel is open, at speed 1.
// PURE (no React, no three, no DOM). Run: npx tsx src/app/shimmer/open/ather/visit-station.test.ts
import type { Room, RoomKind, Works } from './rooms'
import { advance, touch, type Station } from './station-queue'
import { give, countOf, type Inv, type Stack } from '../shared/inventory'
import type { PadId } from './glade-teach-pads'

export const VISIT_PREFIX = 'visit:'
export const visitRoomId = (kind: RoomKind) => `${VISIT_PREFIX}${kind}`
export const isVisitRoom = (id: string) => id.startsWith(VISIT_PREFIX)

/** the phantom room: raised (doneAt 0), at the origin (nothing on the plot reads it), carrying the pad's station state */
export function visitRoom(kind: RoomKind, st: Station = {}): Room {
  return { id: visitRoomId(kind), kind, x: 0, z: 0, q: 0, placedAt: 0, doneAt: 0, shell: true, ...(st.store?.length ? { store: st.store } : {}), ...(st.out?.length ? { out: st.out } : {}), ...(st.work ? { work: st.work } : {}) }
}
/** a Works holding ONLY the visiting room: every bench helper (rooms.ts craftAt / makeBaitAt / filetAt / stockItemFromBag /
 *  takeFromRoom / setStation) runs on it unchanged */
export const visitWorks = (room: Room): Works => ({ v: 1, rooms: [room], chests: [], pieces: [] })
/** the station state back out of a visiting Works (to save in the pads save) */
export function visitStation(w: Works, kind: RoomKind): Station {
  const r = w.rooms.find(x => x.id === visitRoomId(kind)); if (!r) return {}
  return { ...(r.store?.length ? { store: r.store } : {}), ...(r.out?.length ? { out: r.out } : {}), ...(r.work ? { work: r.work } : {}) }
}

/** THE GENERAL CRASH FIX: the live copy of a bench's room in whatever Works the panel is working on, else the room the panel
 *  was opened with. The old `w.rooms.find(...)!` threw (and `stationOf(undefined)` crashed the panel) for any room that is
 *  not on the keeper's plot. */
export const liveRoom = (w: Pick<Works, 'rooms'>, r: Room): Room => w.rooms.find(x => x.id === r.id) ?? r

/** run the visiting station to `now` with the keeper working it (speed 1, no Moglin stockpile): what it made lands in `out` */
export function visitTick(w: Works, kind: RoomKind, now: number): { works: Works; made: Stack[] } {
  const r = w.rooms.find(x => x.id === visitRoomId(kind)); if (!r || !(r.work?.focus || r.work?.run)) return { works: w, made: [] }
  const a = advance({ store: r.store, out: r.out, work: r.work }, now, 1, [])
  return { works: visitWorks({ ...visitRoom(kind, a.station), id: r.id }), made: a.made }
}
/** re-start the clock (the panel opens): the time the pad stood with nobody at it is never worked */
export function visitTouch(w: Works, kind: RoomKind, now: number): Works {
  const r = w.rooms.find(x => x.id === visitRoomId(kind)); if (!r) return w
  return visitWorks(visitRoom(kind, touch({ store: r.store, out: r.out, work: r.work }, now)))
}

// ── the pad's FIRST recipe and the teacher's starter hand (once) ───────────────────────────────────────────────────────
/** The first basic recipe each pad teaches (a job id in the station's own lists, or the instant bait cut), and the minimal
 *  inputs its teacher hands over once if the keeper has none. Smith: the station opens (edges.ts), but binding metal is a
 *  later row (fc3d9c3), so Otto hands nothing. Herb: a visiting FARM of its own instead (visit-farm.ts, M404 s3: Tess hands one seed). */
export const PAD_FIRST: Readonly<Partial<Record<PadId, { job: string; starter: readonly Stack[] }>>> = {
  woodwork: { job: 'goldwood-plank', starter: [{ id: 'goldwood_log', n: 1 }] },
  stone: { job: 'stone-brick', starter: [{ id: 'blankstone', n: 1 }] },
  rinn: { job: 'bait', starter: [{ id: 'mast', n: 1 }] },
  hearth: { job: 'roast-roast_rinn', starter: [{ id: 'shimmerscale', n: 1 }, { id: 'shard_salt', n: 1 }] },
}
/** which pads open a VISITING bench (the rest keep the lesson panel) */
export const VISIT_KIND: Readonly<Partial<Record<PadId, RoomKind>>> = { woodwork: 'carpentry', stone: 'stonemason', rinn: 'rinnshop', hearth: 'cooking', smith: 'smith' }

/** The teacher's starter hand: once per pad (`handed`), and only what the bag (plus the pad's own store) is short of. A full bag
 *  hands what fits. `gave` empty = nothing changed. */
export function handStarter(inv: Inv, pad: PadId, handed: readonly PadId[], inStore: (id: string) => number = () => 0): { inv: Inv; gave: Stack[] } {
  const f = PAD_FIRST[pad]; if (!f || handed.includes(pad)) return { inv, gave: [] }
  let bag = inv; const gave: Stack[] = []
  for (const c of f.starter) {
    const short = c.n - countOf(bag, c.id) - inStore(c.id); if (short <= 0) continue
    const g = give(bag, c.id, short), n = short - g.left
    if (n > 0) { bag = g.inv; gave.push({ id: c.id, n }) }
  }
  return { inv: bag, gave }
}
