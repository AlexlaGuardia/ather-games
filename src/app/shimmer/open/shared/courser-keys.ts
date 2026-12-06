// BETA M422 (Alex 12-04): COURSER KEYS ARE WORN. Each courser has its own keys, a bag item that names the courser it opens; the keys
// the keeper WEARS (the Character tab's Keys slot, kept on the loadout: loadout.keys) decide which courser comes to her. None worn =
// no courser comes. The act 2 mailbox's keys ('courser_keys', the id M402 s2 shipped) open the courser parked at Kael's shipyard: the
// stock Darter, the one every keeper drives first. Other coursers' keys carry the courser id: 'courser_keys:<id>'. PURE.
import { DARTER_ID, modelById, type Fleet } from '../business/courser-lot'
import { countOf, give, type Inv } from './inventory'
import type { Loadout } from './loadout'

export const KEYS_ITEM = 'courser_keys'
/** the keys item that opens courser `id` */
export const keysFor = (id: string): string => (id === DARTER_ID ? KEYS_ITEM : `${KEYS_ITEM}:${id}`)
/** the courser a keys item opens (null = not keys) */
export function courserOfKeys(item: string | null | undefined): string | null {
  if (!item) return null
  if (item === KEYS_ITEM) return DARTER_ID
  return item.startsWith(KEYS_ITEM + ':') && item.length > KEYS_ITEM.length + 1 ? item.slice(KEYS_ITEM.length + 1) : null
}
export const isKeys = (item: string | null | undefined) => courserOfKeys(item) !== null
/** every keys item in the bag, in slot order, once each */
export const keysCarried = (inv: Inv): string[] => [...new Set(inv.slots.filter(s => s && isKeys(s.id) && s.n > 0).map(s => s!.id))]
/** the keys worn right now: the loadout's, only while they are still in the bag (dropped or sold = none worn) */
export const wornKeys = (l: Loadout, inv: Inv): string | null => (l.keys && isKeys(l.keys) && countOf(inv, l.keys) > 0 ? l.keys : null)
/** wear keys (null = take them off). Refuses what is not keys or not in the bag. */
export function wearKeys(l: Loadout, inv: Inv, id: string | null): Loadout {
  if (id === null) return l.keys ? { ...l, keys: null } : l
  if (!isKeys(id) || countOf(inv, id) <= 0 || l.keys === id) return l
  return { ...l, keys: id }
}
/** where a called courser comes to: beside the keeper, 3.5 m to her right, facing as she faces */
export const besideKeeper = (f: { x: number; z: number; yaw: number }) => ({ x: f.x + Math.cos(f.yaw) * 3.5, z: f.z - Math.sin(f.yaw) * 3.5, yaw: f.yaw })

// ── BETA M422 FIX (Alex 12-06): "in the shipyard there will be an area to manage stored vehicles and here the player equips keys ... in the
// character tab of the inventory we can have an icon that indicates what courser is equip". The Keys slot shows the courser the worn
// keys open (its swatch + name); Kael's Shipyard panel lists the keeper's coursers (the fleet) and wears their keys from there.
/** a courser's swatch (its body + cabin paint), the icon the Keys slot and the shipyard list show (the courser lot's own swatch) */
export const courserSwatch = (body: string, cabin: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="24" rx="6" fill="${cabin}"/><rect width="36" height="18" rx="6" fill="${body}"/><rect y="8" width="36" height="10" fill="${body}"/></svg>`)}`
export const courserIcon = (id: string) => { const m = modelById(id); return courserSwatch(m.look.body, m.look.cabin) }
/** the courser name the keys open ('Darter' for the mailbox keys) */
export const keysCourserName = (keys: string) => modelById(courserOfKeys(keys)).name
export interface CourserRow { id: string; name: string; keys: string; carried: boolean; worn: boolean }
/** the shipyard's stored coursers: every courser the keeper owns, the Darter first, with its keys' state */
export function courserRows(fleet: Fleet, inv: Inv, l: Loadout): CourserRow[] {
  const worn = wornKeys(l, inv)
  const ids = [DARTER_ID, ...fleet.owned.filter(id => id !== DARTER_ID)]
  return ids.map(id => { const keys = keysFor(id); return { id, name: modelById(id).name, keys, carried: countOf(inv, keys) > 0, worn: worn === keys } })
}
/** may the shipyard hand over this courser's keys? A BOUGHT courser's keys wait at the yard (bought before keys were items, or
 *  sold with the courser); the Darter's keys come only by the act 2 mailbox (the spine), never from here */
export const yardHoldsKeys = (fleet: Fleet, inv: Inv, id: string) => id !== DARTER_ID && fleet.owned.includes(id) && countOf(inv, keysFor(id)) <= 0
/** wear courser `id`'s keys from the shipyard: a bought courser's keys go into the bag first if they are not there. Null = refused
 *  (the Darter's keys not carried yet, a courser not owned, or the bag full). */
export function wearCourserKeys(l: Loadout, inv: Inv, fleet: Fleet, id: string): { loadout: Loadout; inv: Inv } | null {
  let bag = inv
  if (yardHoldsKeys(fleet, inv, id)) { const g = give(inv, keysFor(id), 1); if (g.left > 0) return null; bag = g.inv }
  const keys = keysFor(id); if (countOf(bag, keys) <= 0) return null
  return { loadout: wearKeys(l, bag, keys), inv: bag }
}
