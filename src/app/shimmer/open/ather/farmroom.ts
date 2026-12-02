// THE FARM ROOM'S STATE AND ITS MOVES (Alex 11-18). The model is farming.ts (pure: beds, grades, composter); this file is
// the glue between that model, the room's own store (rooms.ts) and the bag: planting from either, harvest landing in the
// store with overflow into the composter, feeding the composter from the bag, the one-time starter packet, the save.
//
// ★ EACH FARM ROOM ITS OWN BEDS, ONE STORE (M377, Alex 12-02: "a shared store and individual beds and composter to farm").
//   A plot holds up to ROOMS_PER_KIND Farm rooms (M276). Each one has its OWN 6 beds + composter charge; the STORE is one,
//   shared by every Farm room (it lives on the oldest Farm room: storeRoomOf). The save keeps `farm` = the HOME room's beds
//   (the save from before M377 had only this one, so it lands on the home room, nothing moved or lost) and `rooms` = every
//   other Farm room's beds by room id. The home room is pinned in `home`; an old save has none, so the oldest Farm room
//   becomes home (homeOf). A copy with no entry yet starts empty. The starter-seed flag stays once per garden.
// ★ WATERING (11-18): a bed takes one water from the tap's tanks (ather/water.ts, the panel draws it); the fold holds no
//   natural water (mana-tech.md), so with no tap on the plot beds grow at base time and only the composter speeds them.
// ★ NOTHING IS EVER LOST: a harvest that fits neither the store nor the composter is REFUSED (the bed stays ready), never
//   dropped. Feeding the composter takes only what it eats; the rest stays in the bag.
//
// PURE but for the guarded load/save. Time and randomness are injected.
import { gardenKey } from '@/lib/keeper-local'
import { newFarm, plant, liveCrop, harvest, compost, topUp, HOPPER_SLOTS, isArmed, growMs, parseGraded, seedId, CROPS, GRADES, DOSE_COST, CHARGE_CAP, COMPOST_PER_ITEM, type Farm, type Bed, type CropId, type Item } from './farming'
import { putIn } from './garden-bank'
import { roomStore, ROOM_STORE_SLOTS, type Works, type Room } from './rooms'
import { take, give, type Inv } from '../shared/inventory'

export const BEDS = 6
export interface FarmSave { v: 1; farm: Farm; starter: boolean; /** M377: the Farm room whose beds are `farm` (absent = an old save: the oldest Farm room) */ home?: string; /** M377: every other Farm room's own beds + composter, by room id */ rooms?: Record<string, Farm> }
export const freshFarmSave = (): FarmSave => ({ v: 1, farm: newFarm(BEDS), starter: false })
/** The one packet every garden's first Farm comes with: tier-1, grade D. Higher tiers have no source yet (harvest returns the
 *  seeds you plant again; that is the only loop), so nothing above tier 1 is ever granted. */
export const STARTER: readonly Item[] = [{ id: seedId('goldleaf'), n: 3 }, { id: seedId('ather_wheat'), n: 3 }, { id: seedId('dewdrop_vine'), n: 2 }]

/** Doses banked in the composter (each armed harvest spends one). */
export const dosesOf = (farm: Farm) => Math.floor(farm.charge / DOSE_COST)
export { DOSE_COST, CHARGE_CAP, HOPPER_SLOTS, isArmed }

// ── M377: which beds, which store ──────────────────────────────────────────────────────────────────────────────────
/** The plot's Farm rooms, oldest first (placedAt, then save order). */
export const farmRooms = (w: Pick<Works, 'rooms'>): Room[] => w.rooms.map((r, i) => ({ r, i })).filter(x => x.r.kind === 'farm').sort((a, b) => a.r.placedAt - b.r.placedAt || a.i - b.i).map(x => x.r)
/** The room whose beds are the save's `farm`: the pinned home while it stands; else (an old save, or the home taken down)
 *  the oldest Farm room that has no beds of its own yet, so `farm` is never shown twice and never dropped. null = none. */
export function homeOf(sv: FarmSave, w: Pick<Works, 'rooms'>): string | null {
  const fs = farmRooms(w)
  if (sv.home && fs.some(r => r.id === sv.home)) return sv.home
  return fs.find(r => !sv.rooms?.[r.id])?.id ?? null
}
/** This Farm room's own beds + composter. A copy never worked yet = empty beds, empty composter. */
export function farmFor(sv: FarmSave, w: Pick<Works, 'rooms'>, roomId: string): Farm {
  const own = sv.rooms?.[roomId]
  if (own) return own
  return roomId === homeOf(sv, w) ? sv.farm : newFarm(BEDS)
}
/** Write one Farm room's beds back (the home room's go to `farm`, every other room's to `rooms[id]`; the home is pinned). */
export function withFarm(sv: FarmSave, w: Pick<Works, 'rooms'>, roomId: string, farm: Farm): FarmSave {
  const home = homeOf(sv, w)
  if (roomId === home && !sv.rooms?.[roomId]) return { ...sv, farm, home }
  return { ...sv, ...(home ? { home } : {}), rooms: { ...(sv.rooms ?? {}), [roomId]: farm } }
}
/** Every standing Farm room's beds, by room id (the farmer Moglin's tick reads these). */
export const farmsByRoom = (sv: FarmSave, w: Pick<Works, 'rooms'>): Record<string, Farm> => Object.fromEntries(farmRooms(w).map(r => [r.id, farmFor(sv, w, r.id)]))
/** Write back the rooms whose beds changed (`after[id] !== before[id]`, before = farmsByRoom); the rest untouched. */
export function withFarms(sv: FarmSave, w: Pick<Works, 'rooms'>, before: Record<string, Farm>, after: Record<string, Farm>): FarmSave {
  let out = sv
  for (const [id, f] of Object.entries(after)) if (f !== before[id]) out = withFarm(out, w, id, f)
  return out
}
/** M377 s3 (Alex 12-02: "they sacrifice the plant, with maybe a warning in case they missed it"): how many of this Farm room's
 *  beds have something in them (growing or ready). >0 = taking the room down asks first; 0 (empty beds, or not a Farm room) = no ask. */
export function plantsIn(sv: FarmSave, w: Pick<Works, 'rooms'>, roomId: string): number {
  const r = w.rooms.find(x => x.id === roomId)
  if (!r || r.kind !== 'farm') return 0
  return farmFor(sv, w, roomId).beds.reduce((n, b) => n + (b ? 1 : 0), 0)
}
/** M377 s3: the ask's words (functional label, @lark). */
export const downAskLine = (name: string, n: number) => n === 1
  ? `1 bed in the ${name} still has a plant in it. Take it down and the plant is lost.`
  : `${n} beds in the ${name} still have plants in them. Take it down and the plants are lost.`
/** M377 s3: a Farm room is taken down: its beds + composter go with it (the plants are lost, no refund, by design), so they can
 *  never turn up on another room. `w` = the works BEFORE the room comes down (homeOf reads it). Any other room: sv unchanged. */
export function dropFarmRoom(sv: FarmSave, w: Pick<Works, 'rooms'>, roomId: string): FarmSave {
  const r = w.rooms.find(x => x.id === roomId)
  if (!r || r.kind !== 'farm') return sv
  if (sv.rooms?.[roomId]) { const { [roomId]: _gone, ...rest } = sv.rooms; void _gone; const { rooms: _r, ...base } = sv; void _r; return Object.keys(rest).length ? { ...base, rooms: rest } : base }
  if (roomId !== homeOf(sv, w)) return sv
  const { home: _h, ...base } = sv; void _h
  return { ...base, farm: newFarm(BEDS) }
}
/** The room that holds the Farm's ONE shared store: the oldest Farm room. Any other kind keeps its own store. */
export function storeRoomOf(w: Pick<Works, 'rooms'>, roomId: string): Room | null {
  const r = w.rooms.find(x => x.id === roomId)
  if (!r || r.kind !== 'farm') return r ?? null
  return farmRooms(w)[0] ?? r
}
/** A save from before M377 gave each Farm copy its own store. Pour every copy's stacks into the shared store, as far as it
 *  has room; whatever does not fit STAYS on the copy (the panel shows it there to take out), so nothing is lost. null = no change. */
export function poolFarmStores(w: Works): Works | null {
  const fs = farmRooms(w), hold = fs[0]
  if (!hold) return null
  let bank = roomStore(hold), moved = false
  const left = new Map<string, { id: string; n: number }[]>()
  for (const r of fs.slice(1)) {
    if (!r.store?.length) continue
    const keep: { id: string; n: number }[] = []
    for (const s of r.store) { const p = putIn(bank, ROOM_STORE_SLOTS, s.id, s.n); bank = p.bank; if (p.left < s.n) moved = true; if (p.left > 0) keep.push({ id: s.id, n: p.left }) }
    left.set(r.id, keep)
  }
  if (!moved) return null
  return { ...w, rooms: w.rooms.map(r => (r.id === hold.id ? { ...r, store: bank.stacks } : left.has(r.id) ? { ...r, store: left.get(r.id)! } : r)) }
}

const storeOf = (w: Works, roomId: string) => { const r = storeRoomOf(w, roomId); return r ? roomStore(r) : null }
const withStore = (w: Works, roomId: string, stacks: { id: string; n: number }[]): Works => { const id = storeRoomOf(w, roomId)?.id; return { ...w, rooms: w.rooms.map(r => (r.id === id ? { ...r, store: stacks } : r)) } }

/** Seeds you can plant right now: the room's store and the bag together, per id. */
export function seedsReach(w: Works, roomId: string, inv: Inv): { id: string; n: number }[] {
  const out = new Map<string, number>()
  for (const s of storeOf(w, roomId)?.stacks ?? []) if (parseGraded(s.id)?.kind === 'seed') out.set(s.id, (out.get(s.id) ?? 0) + s.n)
  for (const s of inv.slots) if (s && parseGraded(s.id)?.kind === 'seed') out.set(s.id, (out.get(s.id) ?? 0) + s.n)
  return [...out].map(([id, n]) => ({ id, n })).sort((a, b) => a.id.localeCompare(b.id))
}

export type Moved = { ok: true; sv: FarmSave; works: Works; inv: Inv; say?: string } | { ok: false; why: string }

/** Plant a seed on an empty bed: from the room's store first, else the bag. */
export function plantAt(sv: FarmSave, w: Works, inv: Inv, roomId: string, bed: number, seed: string, now: number): Moved {
  const store = storeOf(w, roomId)
  if (!store) return { ok: false, why: 'No farm here.' }
  const p = plant(farmFor(sv, w, roomId), bed, seed, now)
  if (!p.ok) return { ok: false, why: p.why === 'bed taken' ? 'That bed is already planted.' : 'You cannot plant that.' }
  const nsv = withFarm(sv, w, roomId, p.farm)
  const k = store.stacks.findIndex(s => s.id === seed)
  if (k >= 0) {
    const stacks = store.stacks.flatMap((s, i) => (i !== k ? [s] : s.n > 1 ? [{ ...s, n: s.n - 1 }] : []))
    return { ok: true, sv: nsv, works: withStore(w, roomId, stacks), inv }
  }
  const bag = take(inv, seed, 1)
  if (!bag) return { ok: false, why: 'You have no such seed.' }
  return { ok: true, sv: nsv, works: w, inv: bag }
}

/** Harvest a ready bed. Crops and the seeds that come back go into the room's store; what does not fit goes to the composter;
 *  if the composter is full too, the harvest is refused (the bed stays ready). */
/** `perk` (M273 s2): the Farming Mana'mal's passive fired (Tuberfind, its label): one more crop, named in the line. */
/** `replant` (M377 s2, Alex 12-02: "the moglin will take care of the watering and replanting"): a farmer Moglin is at work
 *  on the plot (moglins.ts › farmerAtWork), so right after the harvest it plants the bed again with the SAME seed (crop AND
 *  grade) it held, one taken from the shared store. No such seed in the store = the bed stays empty: never a free seed. */
export function harvestAt(sv: FarmSave, w: Works, roomId: string, bed: number, now: number, rand: () => number, perk: string | null = null, replant = false): { ok: true; sv: FarmSave; works: Works; say: string; replanted?: boolean } | { ok: false; why: string } {
  if (!storeOf(w, roomId)) return { ok: false, why: 'No farm here.' }
  const held = farmFor(sv, w, roomId).beds[bed]
  const h0 = harvest(farmFor(sv, w, roomId), bed, now, rand)
  if (!h0.ok) return { ok: false, why: h0.why === 'not ready' ? 'Not ready yet.' : 'Nothing to harvest.' }
  const h = perk ? { ...h0, crops: h0.crops.map((c, i) => (i === 0 ? { ...c, n: c.n + 1 } : c)) } : h0
  let store = storeOf(w, roomId); if (!store) return { ok: false, why: 'No farm here.' }
  const overflow: Item[] = []
  for (const it of [...h.crops, ...h.seeds]) { const p = putIn(store, ROOM_STORE_SLOTS, it.id, it.n); store = p.bank; if (p.left > 0) overflow.push({ id: it.id, n: p.left }) }
  const c = compost(h.farm, overflow)
  if (c.refused.length) return { ok: false, why: 'The store and the composter are both full. Take something out of the store first.' }
  const fed = overflow.reduce((a, o) => a + o.n, 0)
  const crop = h.crops[0]
  let farm = topUp(c.farm), stacks = store.stacks, replanted = false   // M379: the spent dose is refilled from the hopper (after the overflow, so a harvest is never refused for it)
  if (replant && held) {
    const seed = seedId(held.crop, held.grade), k = stacks.findIndex(s => s.id === seed)
    const p = k >= 0 ? plant(farm, bed, seed, now) : null
    if (p?.ok) { farm = p.farm; stacks = stacks.flatMap((s, i) => (i !== k ? [s] : s.n > 1 ? [{ ...s, n: s.n - 1 }] : [])); replanted = true }
  }
  const say = `${perk ? `${perk}! ` : ''}${crop.n} ${crop.id.split(':')[1].replace(/_/g, ' ')} harvested${h.spentDose ? ' · the composter spent a dose' : ''}${fed ? ` · ${fed} went into the composter` : ''}${replanted ? ' · the Moglin replanted the bed' : ''}`
  return { ok: true, sv: withFarm(sv, w, roomId, farm), works: withStore(w, roomId, stacks), say, ...(replanted ? { replanted } : {}) }
}

/** Put n of the bag slot's item into the composter (any item). It eats up to its cap; the rest stays in the bag. */
export function feedAt(sv: FarmSave, w: Pick<Works, 'rooms'>, roomId: string, inv: Inv, at: number, n: number): { sv: FarmSave; inv: Inv; fed: number } {
  const s = inv.slots[at]
  if (!s) return { sv, inv, fed: 0 }
  const want = Math.max(0, Math.min(Math.floor(n), s.n))
  const c = compost(farmFor(sv, w, roomId), [{ id: s.id, n: want }])
  const fed = want - c.refused.reduce((a, r) => a + r.n, 0)
  if (!fed) return { sv, inv, fed: 0 }
  const slots = inv.slots.map((x, i) => (i !== at ? x : s.n - fed > 0 ? { id: s.id, n: s.n - fed } : null))
  return { sv: withFarm(sv, w, roomId, c.farm), inv: { ...inv, slots }, fed }
}
// ── M379: the composter's HOPPER (Alex 12-02). Three slots per Herb Pad (each pad its own, in its Farm body), items left there
//    feed the composter as its charge is spent (farming.ts topUp). Anything the composter eats goes in; DEADFALL from the
//    Woodwork Pad's store is its intended fuel (hauled by hand: Alex 12-02, hauling stays manual). Taking the pad down pays
//    the hopper back like the store (workshop.tsx passes hopperOf to rooms.ts takeDownRoom: bag, then bank, all or nothing).
/** What this pad's hopper holds (a copy). */
export const hopperOf = (sv: FarmSave, w: Pick<Works, 'rooms'>, roomId: string): Item[] => (farmFor(sv, w, roomId).hopper ?? []).map(s => ({ ...s }))
/** Leave n of the bag slot's item in the hopper. If the composter has room it eats at once (`fed`); the rest waits in the
 *  hopper's slots; what does not fit stays in the bag. `moved` = how many left the bag. */
export function toHopper(sv: FarmSave, w: Pick<Works, 'rooms'>, roomId: string, inv: Inv, at: number, n: number): { sv: FarmSave; inv: Inv; moved: number; fed: number } {
  const s = inv.slots[at]
  if (!s) return { sv, inv, moved: 0, fed: 0 }
  const want = Math.max(0, Math.min(Math.floor(n), s.n))
  const farm = farmFor(sv, w, roomId)
  const p = putIn({ v: 1, stacks: farm.hopper ?? [] }, HOPPER_SLOTS, s.id, want), moved = want - p.left
  if (!moved) return { sv, inv, moved: 0, fed: 0 }
  const next = topUp({ ...farm, hopper: p.bank.stacks })
  const slots = inv.slots.map((x, i) => (i !== at ? x : s.n - moved > 0 ? { id: s.id, n: s.n - moved } : null))
  return { sv: withFarm(sv, w, roomId, next), inv: { ...inv, slots }, moved, fed: next.charge - farm.charge }
}
/** Take hopper slot k back to the bag, as much as the bag holds (the rest stays in the slot). */
export function fromHopper(sv: FarmSave, w: Pick<Works, 'rooms'>, roomId: string, inv: Inv, k: number): { sv: FarmSave; inv: Inv; moved: number } {
  const farm = farmFor(sv, w, roomId), h = farm.hopper ?? [], s = h[k]
  if (!s) return { sv, inv, moved: 0 }
  const g = give(inv, s.id, s.n), moved = s.n - g.left
  if (!moved) return { sv, inv, moved: 0 }
  const rest = h.flatMap((x, i) => (i !== k ? [x] : g.left > 0 ? [{ id: x.id, n: g.left }] : []))
  const { hopper: _h, ...base } = farm; void _h
  return { sv: withFarm(sv, w, roomId, rest.length ? { ...base, hopper: rest } : base), inv: g.inv, moved }
}

/** The most the composter would still eat. */
export const roomLeft = (farm: Farm) => Math.max(0, Math.floor((CHARGE_CAP - farm.charge) / COMPOST_PER_ITEM))

/** The first Farm of a garden comes with the starter packet, in its store. Once: the flag lives in the save. */
export function grantStarter(sv: FarmSave, w: Works, roomId: string): { sv: FarmSave; works: Works; given: boolean } {
  if (sv.starter) return { sv, works: w, given: false }
  let store = storeOf(w, roomId); if (!store) return { sv, works: w, given: false }
  for (const it of STARTER) store = putIn(store, ROOM_STORE_SLOTS, it.id, it.n).bank
  return { sv: { ...sv, starter: true }, works: withStore(w, roomId, store.stacks), given: true }
}

/** What the bed is doing, for the panel and the 3D: ms left to ready, 0 when ready. */
export const msLeft = (bed: Bed, farm: Farm, now: number): number => {
  return Math.max(0, bed.plantedAt + growMs(bed, isArmed(farm)) - now)
}

// ── save: garden-tied (the garden is shared across a roster), registered in GARDEN_KEY_SPECS ─────────────────
export const FARM_KEY = 'open.farm.v1'
const okBed = (b: unknown): b is Bed => !!b && typeof b === 'object' && (b as Bed).crop in CROPS && GRADES.includes((b as Bed).grade) && Number.isFinite((b as Bed).plantedAt)
function adoptBody(f: Farm): Farm {
  // M204 s3: a bed growing a RETIRED crop (farming.ts RETIRED_CROPS) keeps growing as its replacement (Goldleaf), same grade, same planting
  const bedsIn = f.beds.map(b => (b && typeof b === 'object' && typeof (b as Bed).crop === 'string' ? { ...(b as Bed), crop: liveCrop((b as Bed).crop) as CropId } : b))
  const beds = Array.from({ length: BEDS }, (_, i) => (okBed(bedsIn[i]) ? { crop: bedsIn[i]!.crop as CropId, grade: bedsIn[i]!.grade, plantedAt: bedsIn[i]!.plantedAt, watered: !!bedsIn[i]!.watered } : null))
  const charge = Number.isFinite(f.charge) ? Math.max(0, Math.min(CHARGE_CAP, Math.floor(f.charge as number))) : 0
  // M379: the hopper (absent in every save from before it = empty). Junk stacks are dropped alone; then it feeds what it can.
  const hopper = Array.isArray(f.hopper) ? f.hopper.filter(x => x && typeof x.id === 'string' && x.id && Number.isFinite(x.n) && x.n >= 1).slice(0, HOPPER_SLOTS).map(x => ({ id: x.id, n: Math.floor(x.n) })) : []
  return hopper.length ? topUp({ beds, charge, hopper }) : { beds, charge }
}
export function adoptFarm(raw: unknown): FarmSave {
  const v = raw as Partial<FarmSave> | null, f = v?.farm
  if (v?.v !== 1 || !f || !Array.isArray(f.beds)) return freshFarmSave()
  // M377: the other Farm rooms' own beds; one that does not read is dropped alone (its room starts empty), never the rest
  const rooms: Record<string, Farm> = {}
  if (v.rooms && typeof v.rooms === 'object') for (const [id, b] of Object.entries(v.rooms)) if (b && typeof b === 'object' && Array.isArray((b as Farm).beds)) rooms[id] = adoptBody(b as Farm)
  return { v: 1, farm: adoptBody(f), starter: v.starter === true, ...(typeof v.home === 'string' ? { home: v.home } : {}), ...(Object.keys(rooms).length ? { rooms } : {}) }
}
export function loadFarmSave(): FarmSave {
  try { return adoptFarm(JSON.parse(localStorage.getItem(gardenKey(FARM_KEY)) ?? 'null')) } catch { return freshFarmSave() }
}
export function saveFarmSave(sv: FarmSave) { try { localStorage.setItem(gardenKey(FARM_KEY), JSON.stringify(sv)) } catch { /* private window */ } }
