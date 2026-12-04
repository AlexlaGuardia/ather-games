// ── BETA M335: PROPS AS POI (Alex 11-30: "make the props the markers for poi's.. the kindled mug could have interactive card tables,
//    stores have cash registers and so on"). Pure (prop-roles.test.ts). A placed piece's ROLE (builder-props Prop.role, M330) says what
//    it is in the world; this file is the one table from a role to what E does at it:
//      · the BUILDER reads `label` + `choices` (the owner picks WHICH shop a register is: Prop.shopId) and `KIND_ROLE` (a new register
//        is put down with role 'shop' already),
//      · the GAME reads `use` (continent/prop-pois.tsx): one E point per piece whose role has a target, the 'E · <name>' prompt the
//        doors use, and the page deed it opens (`zone:<shop>` = that storefront's own ShopPanel, the one a Shop zone opens).
//    s1 = the shop register. Next slices are ONE entry each here (+ their deed on the page): the Kindled Mug's card table ('table'),
//    a radio studio's sign (M332 'studio'), the landing's station prop ('station'). Not built.
import { FRONT_SHOPS } from '../open/business/doors'
import type { Prop } from './builder-props'
import { SCENERY, roleOf } from '../open/ather/scenery'

export const REGISTER_KIND = 'filler:register'
export const SHOP_ROLE = 'shop'
export const STATION_KIND = 'filler:station'
export const STATION_ROLE = 'station'
// M345: the card table: E sits you down at Magii (the tavern card game, /magii) over the world; the page's deed is MAGII_DEED
export const CARD_TABLE_KIND = 'filler:card-table'
export const CARDS_ROLE = 'cards'
export const MAGII_DEED = 'cards:magii'
/** the Station's door key: the one Rune Hold's Station building had (door-talk, Veyra, the chain all read it) */
export const STATION_DOOR = 'front:station'

/** a kind that IS a role (SceneryKind.role, M332: a studio sign, M335: the register): a piece of it is put down with that role */
export const KIND_ROLE: Readonly<Record<string, string>> = Object.fromEntries(SCENERY.flatMap(s => (s.role ? [[s.k, s.role]] : [])))
/** a piece's role: its own (stored), else its kind's (ather/scenery.ts roleOf) */
export const roleOfPiece = (p: Pick<Prop, 'k' | 'role'>): string | null => roleOf(p)

/** The storefronts a register can be: every canon storefront whose door opens a counter panel. Left out: the Co. office (its panel is the
 *  contract board, opened by its clerk), the manatech shop (Hollis talks; owner-gated), the shipyard (Kael's yard, Rune Hold's one). */
const NOT_A_COUNTER = new Set(['trade-co', 'manatech', 'shipyard'])
export const registerShops = (): { ref: string; name: string }[] =>
  Object.entries(FRONT_SHOPS).filter(([id]) => !NOT_A_COUNTER.has(id)).map(([id, s]) => ({ ref: id, name: s.name }))

/** what E does at a piece: the prompt's name, the E chip's word, and the page deed it opens */
export interface PoiUse { name: string; chip: string; open: string }
export interface RoleDef {
  /** the builder's word for the role */
  label: string
  /** the picker's empty choice (SIGNED lark 11-30f 1c: 'pick a shop') */
  empty?: string
  /** the builder's picker: the targets this role takes (stored on the piece: shop -> shopId) */
  choices?: () => { ref: string; name: string }[]
  /** the piece's current target (the picker's value) */
  target?: (p: Prop) => string | undefined
  /** the change a pick makes to the piece */
  pick?: (ref: string | null) => Partial<Prop>
  /** the game: what E does at it (null = no E point: no target picked, or an unknown one) */
  use: (p: Prop) => PoiUse | null
}

export const PROP_ROLES: Readonly<Record<string, RoleDef>> = {
  [SHOP_ROLE]: {
    label: 'Shop',
    empty: 'pick a shop',
    choices: registerShops,
    target: p => p.shopId,
    pick: ref => ({ role: SHOP_ROLE, shopId: ref ?? undefined }),
    use: p => { const s = p.shopId && !NOT_A_COUNTER.has(p.shopId) ? FRONT_SHOPS[p.shopId] : undefined
      return s && p.shopId ? { name: s.name, chip: 'go in', open: `zone:${p.shopId}` } : null },
  },
  // M336 s2: the Travelers Station piece: E at it is the Station's own door (Veyra talks there while the opening chain has her lines)
  [STATION_ROLE]: { label: 'Station', use: () => ({ name: FRONT_SHOPS.station.name, chip: 'go in', open: STATION_DOOR }) },
  // M345 s2: the card table: E sits you down at Magii (continent/card-table-view.tsx opens /magii over the world)
  [CARDS_ROLE]: { label: 'Card table', use: () => ({ name: 'Sit down', chip: 'sit down', open: MAGII_DEED }) },
  // next slice: studio (M332's radio studio sign). One entry.
}
export const roleDef = (p: Pick<Prop, 'k' | 'role'>): RoleDef | null => { const r = roleOfPiece(p); return r ? PROP_ROLES[r] ?? null : null }

/** one E point per placed piece whose role has a use */
export interface PropPoi extends PoiUse { id: string; role: string; x: number; z: number; s: number }
export function propPois(ps: readonly Prop[]): PropPoi[] {
  const out: PropPoi[] = []
  for (const p of ps) {
    const role = roleOfPiece(p), def = role ? PROP_ROLES[role] : undefined, u = def?.use(p)
    if (role && u) out.push({ id: p.id, role, x: p.x, z: p.z, s: p.s, ...u })
  }
  return out
}
/** SIGNED lark 11-30f 1d (BETA M410): the builder's say after a piece with a picker goes down unpicked (`piece` = its catalog label) */
export const pickSay = (piece: string, d: Pick<RoleDef, 'label'>) => `${piece}: Shift + left selects it, then pick its ${d.label.toLowerCase()}`
/** the E prompt (the doors' own shape: business/market-view.tsx, ather/zone-tags.ts zonePrompt) */
export const poiPrompt = (u: Pick<PoiUse, 'name'>) => `E · ${u.name}`

// ── BETA M336 s2: THE STATION PIECE IS THE LANDING. One station for now (hub 11-30, two canon questions open with Magii): the FIRST piece
//    with role 'station' in the published layer's order is THE station; any more are drawn but do nothing. With none, nothing here is read
//    and the landing, Veyra and the first pitstop stay where they were (Rune Hold's Station building). Pure (prop-roles.test.ts).
type Spot = Pick<Prop, 'x' | 'z' | 'q'> & { y?: number }
/** the one station: the first piece whose role is 'station' (its own, or its kind's) */
export function stationProp<T extends Pick<Prop, 'k' | 'role'>>(ps: readonly T[]): T | null { return ps.find(p => roleOfPiece(p) === STATION_ROLE) ?? null }
/** the piece's front (+z of the drawn piece, turned by q: ather/scenery.ts turned()) */
export const stationFront = (p: Pick<Prop, 'q'>): [number, number] => { const a = p.q * Math.PI / 2; return [-Math.sin(a), Math.cos(a)] }
/** how far in front of the piece's centre its 'door' is (the pad's front edge) and where the keeper lands (m) */
export const STATION_DOOR_OUT = 0.9, STATION_LAND_OUT = 3
/** the piece as a door (the shape continent/door-folk.ts standOf + the page's talk read): b = the piece, at = its pad's front edge */
export function stationDoor(p: Spot): { key: string; name: string; b: { x: number; z: number }; at: { x: number; y: number; z: number } } {
  const [fx, fz] = stationFront(p)
  return { key: STATION_DOOR, name: FRONT_SHOPS.station.name, b: { x: p.x, z: p.z }, at: { x: p.x + fx * STATION_DOOR_OUT, y: p.y ?? 0, z: p.z + fz * STATION_DOOR_OUT } }
}
/** where a keeper arriving at the station stands: in front of it, facing it (yaw = the page's view yaw: heading (-sin, -cos)) */
export function stationLanding(p: Spot): { x: number; z: number; yaw: number } {
  const [fx, fz] = stationFront(p), x = p.x + fx * STATION_LAND_OUT, z = p.z + fz * STATION_LAND_OUT
  return { x, z, yaw: Math.atan2(-(p.x - x), -(p.z - z)) }
}

// Magii 11-30 (athernyx 116ec5a): ONE Travelers Station, placeable in RUNE HOLD ONLY. Bound = Rune Hold's town radius (towns/plan.ts
// townRadius: a settlement's 150 m) round its Atlas point; the builder refuses a station outside it or a second one, and the game reads
// only a station inside it (one put down before this rule, or pasted, does nothing).
export const STATION_PLACE = 'rune-hold'
export interface PlaceAt { id: string; x: number; z: number; r: number }
/** is (x, z) inside Rune Hold (`places` = id, centre, town radius)? */
export const inStationTown = (p: Pick<Prop, 'x' | 'z'>, places: readonly PlaceAt[]) => { const t = places.find(q => q.id === STATION_PLACE); return !!t && Math.hypot(p.x - t.x, p.z - t.z) <= t.r }
/** the builder's no-go for a station (null = fine; any other piece is never refused here). `moving` = the piece being moved, if any. */
export function stationRefusal(p: Pick<Prop, 'k' | 'x' | 'z'> & { role?: string }, props: readonly Prop[], places: readonly PlaceAt[], moving?: string | null): string | null {
  if (roleOfPiece(p) !== STATION_ROLE) return null
  if (!inStationTown(p, places)) return `${FRONT_SHOPS.station.name}: Rune Hold only`
  return props.some(q => q.id !== moving && roleOfPiece(q) === STATION_ROLE) ? `one ${FRONT_SHOPS.station.name} only` : null
}
/** the game's one station: the first station piece inside Rune Hold */
export const theStation = <T extends Prop>(ps: readonly T[], places: readonly PlaceAt[]): T | null => stationProp(ps.filter(p => roleOfPiece(p) !== STATION_ROLE || inStationTown(p, places)))
