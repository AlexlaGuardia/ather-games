// BETA M422 (Alex 12-04): COURSER KEYS ARE WORN. Each courser has its own keys, a bag item that names the courser it opens; the keys
// the keeper WEARS (the Character tab's Keys slot, kept on the loadout: loadout.keys) decide which courser comes to her. None worn =
// no courser comes. The act 2 mailbox's keys ('courser_keys', the id M402 s2 shipped) open the courser parked at Kael's shipyard: the
// stock Darter, the one every keeper drives first. Other coursers' keys carry the courser id: 'courser_keys:<id>'. PURE.
import { DARTER_ID } from '../business/courser-lot'
import { countOf, type Inv } from './inventory'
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
