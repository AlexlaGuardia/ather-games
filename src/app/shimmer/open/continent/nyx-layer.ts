// ── THE NYX CONTINENT'S BUILDER LAYER, IN THE GAME (BETA M83 s3) ──
// The World Builder sculpts the continent on virtual 1 km tiles (world/nyx-builder.ts); a Publish writes world/nyx-edits.json,
// served at GET /shimmer/open/nyx-edits (no build). The continent page fetches it once, right after the region loads and BEFORE
// the first render, and adds the deltas to the region's height grid in place: the terrain mesh, heightAt, groundAt (what the
// courser drives and the walker stands on), water tests and tree placement all read that one array, so nothing re-derives.
// No layer / a failed fetch = the continent exactly as exported. Painted water and falls lines are not drawn on the continent yet.
import { cleanEdits } from '../ather/wilds-edits'
import { applyNyxLayer, NYX_REGION } from '../../world/nyx-builder'
import type { Region } from '../region'
import { publishedZones } from '../ather/zone-parts'
import type { Zone } from '../../world/builder-zones'
import { nyxPublishedProps } from '../ather/scenery'
import type { Prop } from '../../world/builder-props'
import { CARD_TABLE_KIND, REGISTER_KIND, SHOP_ROLE, STATION_KIND } from '../../world/prop-roles'
import { cleanGroundPaint, type GroundPaint } from '../ather/ground-paint'   // M367 s2

/** M330: the published layer's placed scenery (the World Builder's Place mode on Nyx), cleaned; [] when none. Pure. */
export const nyxLayerProps = (j: unknown): Prop[] => nyxPublishedProps((j as { props?: unknown } | null)?.props)

/** Apply the published layer to a just-loaded region (only the Nyx continent export; any other ?region= is left alone).
 *  `moved` = how many vertices moved (0 = nothing published, or not the continent). M84 s3b: `zones` = the published building
 *  zones with a build or a tag (zone-parts.ts publishedZones; continent/nyx-zones.tsx reads them), [] when none.
 *  M330: `props` = the placed scenery (nyxLayerProps); the page stands them on the ground, draws them and blocks the walker. */
export async function applyPublishedNyxLayer(R: Region): Promise<{ moved: number; zones: Zone[]; props: Prop[]; gpaint: GroundPaint | null }> {
  if (R.meta.name !== NYX_REGION) return { moved: 0, zones: [], props: [], gpaint: null }
  try {
    const r = await fetch('/shimmer/open/nyx-edits', { cache: 'no-store' })
    if (!r.ok) return { moved: 0, zones: [], props: [], gpaint: null }
    const j = await r.json()
    return { moved: applyNyxLayer(R.meta, R.h, cleanEdits(j)), zones: publishedZones(j), props: [...nyxLayerProps(j), ...nyxTestProps(R)], gpaint: nyxLayerPaint(j) }
  } catch { return { moved: 0, zones: [], props: nyxTestProps(R), gpaint: null } }
}
/** M367 s2: the published layer's comic-ground paint (the World Builder's Paint brush on Nyx; world cells, the continent's own frame), null = none. Pure. */
export const nyxLayerPaint = (j: unknown): GroundPaint | null => { const gp = cleanGroundPaint(j); return Object.keys(gp).length ? gp : null }

/** M330 test hook, DEV SERVER ONLY (never in a production build): ?nyxtestprops=x,z stands a fixed set of pieces round (x, z), so a
 *  local check proves the continent draws + blocks placed scenery without a publish. Ids `p…` (a real layer's own shape). */
export const NYX_TEST_KINDS = ['filler:rock-large', 'prop:chest', 'filler:fence', 'tree:grove'] as const
export function nyxTestPropsAt(x: number, z: number): Prop[] {
  return NYX_TEST_KINDS.map((k, i) => ({ id: `pt${i}`, k, x: x + (i % 2) * 6 - 3, z: z + Math.floor(i / 2) * 6 - 3, q: 0, s: 1 }))
}
function nyxTestProps(R: Region): Prop[] {
  if (typeof window === 'undefined' || R.meta.name !== NYX_REGION) return []
  const q = new URLSearchParams(window.location.search)
  // M345 s2: with the ?mugroom=1 preview on, prod too may stand ONE local card table (?nyxtestcards=x,z, this page only, nothing saved),
  // so the Lantern Well can be proved on prod before Alex publishes a table. Every other hook stays dev only.
  if (process.env.NODE_ENV === 'production') { const c = q.get('mugroom') === '1' ? q.get('nyxtestcards') : null, [px, pz] = (c ?? '').split(',').map(Number), pt = c ? nyxTestCardTable(px, pz) : null; return pt ? [pt] : [] }
  const v = q.get('nyxtestprops'), reg = q.get('nyxtestregister'), sta = q.get('nyxteststation'), cards = q.get('nyxtestcards')
  const [x, z] = (v ?? '').split(',').map(Number), out = v && Number.isFinite(x) && Number.isFinite(z) ? nyxTestPropsAt(x, z) : []
  // M335: ?nyxtestregister=x,z,<shop id> stands ONE cash register there, its shop picked (the role is the kind's)
  const [rx, rz, shop] = (reg ?? '').split(','), r = nyxTestRegister(Number(rx), Number(rz), shop)
  // M336: ?nyxteststation=x,z,q stands ONE Travelers Station piece there, turned q quarter turns (the role is the kind's)
  const [sx, sz, sq] = (sta ?? '').split(',').map(Number), st = sta ? nyxTestStation(sx, sz, sq) : null
  // M345: ?nyxtestcards=x,z stands ONE card table there (the role is the kind's)
  const [cx, cz] = (cards ?? '').split(',').map(Number), ct = cards ? nyxTestCardTable(cx, cz) : null
  return [...out, ...(r ? [r] : []), ...(st ? [st] : []), ...(ct ? [ct] : [])]
}
/** M345 test hook (dev only, with nyxTestProps): a card table at (x, z), cleaned the builder's way */
export function nyxTestCardTable(x: number, z: number): Prop | null {
  return Number.isFinite(x) && Number.isFinite(z) ? nyxPublishedProps([{ id: 'pt7', k: CARD_TABLE_KIND, x, z, q: 0, s: 1 }])[0] ?? null : null
}
/** M336 test hook (dev only, with nyxTestProps): a Travelers Station piece at (x, z), turned q, cleaned the builder's way */
export function nyxTestStation(x: number, z: number, q = 0): Prop | null {
  return Number.isFinite(x) && Number.isFinite(z) ? nyxPublishedProps([{ id: 'pt8', k: STATION_KIND, x, z, q: Number.isFinite(q) ? q : 0, s: 1 }])[0] ?? null : null
}
/** M335 test hook (dev only, with nyxTestProps): a register at (x, z) for that shop, already cleaned the builder's way */
export function nyxTestRegister(x: number, z: number, shopId: string | undefined): Prop | null {
  return Number.isFinite(x) && Number.isFinite(z) && shopId ? nyxPublishedProps([{ id: 'pt9', k: REGISTER_KIND, x, z, q: 0, s: 1, role: SHOP_ROLE, shopId }])[0] ?? null : null
}
