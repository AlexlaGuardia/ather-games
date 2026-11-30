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
    choices: registerShops,
    target: p => p.shopId,
    pick: ref => ({ role: SHOP_ROLE, shopId: ref ?? undefined }),
    use: p => { const s = p.shopId && !NOT_A_COUNTER.has(p.shopId) ? FRONT_SHOPS[p.shopId] : undefined
      return s && p.shopId ? { name: s.name, chip: 'go in', open: `zone:${p.shopId}` } : null },
  },
  // next slices: table (the Kindled Mug's card table), studio (M332's radio studio sign), station (the landing). One entry each.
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
/** the E prompt (the doors' own shape: business/market-view.tsx, ather/zone-tags.ts zonePrompt) */
export const poiPrompt = (u: Pick<PoiUse, 'name'>) => `E · ${u.name}`
