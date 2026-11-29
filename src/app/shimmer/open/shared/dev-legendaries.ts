// BETA M280 (assets, 11-29): THE DEV LEGENDARIES. Alex 11-29: "i would like to make a unique manamal for myself thats not obtainable
// ingame otherwise (yet if ever) there maybe more devs later that get one as well but im still alone on this adventure".
// Canon (Magii #19813, athernyx glossary.md + world/manamals.md, amended 11-29): the Stillwyrm, a Rinn-kin of the Ather's calm deep
// never recorded by the Alkin, "bonded to the game's maker, not met or earned in play".
// A dev Legendary is in NO drop, shop, roster (companion.ts COMPANIONS) or earn path: it is owned by who is on its `owners` list,
// and nobody else ever sees it. Today the one owner is the /api/owner keeper (the ather_owner cookie); a later dev gets their own
// row (or their key on a row) here.
// ★ PURE. Run: npx tsx src/app/shimmer/open/shared/dev-legendaries.test.ts
import type { CompanionId } from './companion'

export type DevLegendaryId = 'stillwyrm'
/** who can own a dev Legendary: 'owner' = the /api/owner keeper (the game's maker) */
export type DevOwner = 'owner'
export type DevLegendary = { id: DevLegendaryId; /** canon name */ name: string; owners: readonly DevOwner[] }

export const DEV_LEGENDARIES: readonly DevLegendary[] = [
  { id: 'stillwyrm', name: 'Stillwyrm', owners: ['owner'] },
]
export const isDevLegendary = (id: string): id is DevLegendaryId => DEV_LEGENDARIES.some(d => d.id === id)
export const devLegendary = (id: DevLegendaryId): DevLegendary => DEV_LEGENDARIES.find(d => d.id === id)!

/** the dev Legendaries this keeper owns: none unless they are on a row's owners list */
export function ownedDevLegendaries(who: { owner: boolean }): DevLegendary[] {
  return DEV_LEGENDARIES.filter(d => who.owner && d.owners.includes('owner'))
}

/** every Mana'mal this keeper owns: the companions they have met (companion.ts metCompanions), then their dev Legendaries */
export function ownedManamalIds(met: readonly CompanionId[], who: { owner: boolean }): (CompanionId | DevLegendaryId)[] {
  return [...met, ...ownedDevLegendaries(who).map(d => d.id)]
}
