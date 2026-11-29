// BUYING AT THE GUN SHOP (RULED 11-15, world/rune-hold.md › The gun shop; play / Jin). Pure, like smokehouse.ts: the five
// base guns are sold at a counter for Marks. Kael's Charred Rifle is NOT sold (it comes only from Kael's chest). No name,
// no keeper: the UI says "The gun shop". Prices are build numbers (a keeper starts with 1500 Marks; the cheapest deed is 35000).
import { RANGE_GUNS, type RangeGun } from '../shared/gunplay'
import { give, type Inv } from '../shared/inventory'
import { equip, slotOfGun, type Loadout } from '../shared/loadout'
import type { Ledger } from '../trade'
import { addOwnedSight, ownedSights, isKitGun, sightFits } from '../shared/gun-fit'
import type { KitGunId, KitSightId } from '../shared/gun-kit'

// M152 LIVE (Alex 11-29: "City shops, above Lance"): the DB2 Twins, a sidearm, 5500 Marks, sold only in the city gun shops (CITY_GUNS)
export const GUN_PRICES: Record<string, number> = { repeater: 400, spitter: 900, backbone: 1800, roar: 3200, lance: 4500, twins: 5500 }
/** the guns only a CITY gun shop racks (the citadel, Rune Hold) */
export const CITY_GUNS = ['twins']
/** a gun's name as the shop shows it: first word capitalised, the rest lower case, a word with a digit kept as written (DB2 Twins) */
export const shopName = (name: string) => name.split(' ').map((w, i) => /\d/.test(w) ? w : i === 0 ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase()).join(' ').replace(/^(\S*\d\S*) (\S)/, (_, a, b) => `${a} ${b.toUpperCase()}`)
/** the guns on the racks, in price order */
export const SHOP_GUNS: RangeGun[] = RANGE_GUNS.filter(g => g.id in GUN_PRICES).sort((a, b) => GUN_PRICES[a.id] - GUN_PRICES[b.id])

export interface GunBuy { ok: boolean; why?: string; loadout: Loadout; ledger: Ledger }
export function buyGun(loadout: Loadout, ledger: Ledger, gunId: string): GunBuy {
  const g = SHOP_GUNS.find(x => x.id === gunId), price = GUN_PRICES[gunId]
  if (!g || price === undefined) return { ok: false, why: 'Not sold here.', loadout, ledger }
  if (loadout.guns.includes(gunId)) return { ok: false, why: 'Already yours.', loadout, ledger }
  if (ledger.marks < price) return { ok: false, why: `It costs ${price.toLocaleString()} Marks. You have ${ledger.marks.toLocaleString()}.`, loadout, ledger }
  let next: Loadout = { ...loadout, guns: [...loadout.guns, gunId] }
  const slot = slotOfGun(g)
  if (next[slot] === null) next = equip(next, slot, gunId)
  return { ok: true, loadout: next, ledger: { ...ledger, marks: ledger.marks - price } }
}

/** M93 s2: a blank sigil sold at the counter (canon: bought unattuned at a gun shop). Marks; Jin's dial. */
export const SIGIL_PRICE = 250
export const SIGIL_ITEM = 'sigil_blank'
export interface SigilBuy { ok: boolean; why?: string; ledger: Ledger; inv: Inv }
export function buySigil(ledger: Ledger, inv: Inv): SigilBuy {
  if (ledger.marks < SIGIL_PRICE) return { ok: false, why: `It costs ${SIGIL_PRICE.toLocaleString()} Marks. You have ${ledger.marks.toLocaleString()}.`, ledger, inv }
  const g = give(inv, SIGIL_ITEM, 1)
  if (g.left > 0) return { ok: false, why: 'No room in the bag.', ledger, inv }
  return { ok: true, ledger: { ...ledger, marks: ledger.marks - SIGIL_PRICE }, inv: g.inv }
}

// ── SIGHTS (BETA M81 s3a, Alex 11-22: "gunshops that sell different sights per weapon... the gunshops are where they upgrade them";
// "4-5 gun shops, each stocks a new sight for a gun or two + a slightly different gun list"). FIVE larger places are the sight
// dealers; every other gun shop sells the five guns and no sights. A sight is bought FOR a gun (it seats on that gun's rail) and
// joins that gun's owned set (shared/gun-fit.ts); the Character tab fits it. Only railed guns take sights (gun-kit: Backbone,
// Charred Rifle). Stock + prices are Jin's dials.

// M178 s2 (Alex 11-25: irons on every gun, "better sights are bought"): the 2x scope, the holo and the 3x prism join the counters, each
// only for a gun whose rail takes it (gun-kit sightsFor: holo on the Backbone + Lance, prism on the Lance + Backbone). Dials, Alex's queue.
export const SIGHT_PRICES: Record<string, number> = { lens: 300, hood: 450, ring: 450, scope2: 600, holo: 700, prism: 1200 }
export interface SightStock { gun: KitGunId; sight: KitSightId }
export interface ShopStock { guns: string[]; sights: SightStock[] }
const ALL = Object.keys(GUN_PRICES).filter(id => !CITY_GUNS.includes(id)), CITY = [...ALL, ...CITY_GUNS]
export const GUNSHOP_STOCK: Record<string, ShopStock> = {
  'rune-hold':  { guns: CITY, sights: [{ gun: 'backbone', sight: 'lens' }, { gun: 'backbone', sight: 'holo' }] },
  ashfeld:      { guns: ['repeater', 'spitter', 'backbone', 'roar'], sights: [{ gun: 'charred-rifle', sight: 'lens' }, { gun: 'backbone', sight: 'holo' }, { gun: 'backbone', sight: 'scope2' }] },
  citadel:      { guns: CITY, sights: [{ gun: 'backbone', sight: 'ring' }, { gun: 'charred-rifle', sight: 'hood' }, { gun: 'backbone', sight: 'prism' }] },
  veradyn:      { guns: ['repeater', 'spitter', 'backbone', 'lance'], sights: [{ gun: 'backbone', sight: 'lens' }, { gun: 'charred-rifle', sight: 'lens' }, { gun: 'charred-rifle', sight: 'scope2' }] },
  'gale-haven': { guns: ['repeater', 'backbone', 'roar', 'lance'], sights: [{ gun: 'backbone', sight: 'ring' }, { gun: 'lance', sight: 'prism' }, { gun: 'lance', sight: 'holo' }] },
}
export const DEFAULT_STOCK: ShopStock = { guns: ALL, sights: [] }
export const stockOf = (town: string): ShopStock => GUNSHOP_STOCK[town] ?? DEFAULT_STOCK
/** the racks of this town's gun shop, in price order */
export const shopGunsOf = (town: string): RangeGun[] => SHOP_GUNS.filter(g => stockOf(town).guns.includes(g.id))

export interface SightBuy { ok: boolean; why?: string; loadout: Loadout; ledger: Ledger }
export function buySight(loadout: Loadout, ledger: Ledger, town: string, gunId: string, sightId: string): SightBuy {
  const no = (why: string): SightBuy => ({ ok: false, why, loadout, ledger })
  const st = stockOf(town).sights.find(x => x.gun === gunId && x.sight === sightId), price = SIGHT_PRICES[sightId]
  if (!st || price === undefined || !isKitGun(gunId)) return no('Not sold here.')
  if (!sightFits(gunId, sightId)) return no('It does not fit that gun.')
  if (!loadout.guns.includes(gunId)) return no('It fits a gun you do not have.')
  if (ownedSights(loadout, gunId).includes(st.sight)) return no('Already yours.')
  if (ledger.marks < price) return no(`It costs ${price.toLocaleString()} Marks. You have ${ledger.marks.toLocaleString()}.`)
  return { ok: true, loadout: addOwnedSight(loadout, st.gun, st.sight), ledger: { ...ledger, marks: ledger.marks - price } }
}
