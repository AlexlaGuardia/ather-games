// BETA M446 s51 (12-12): the Wilds' parse INPUTS as the live page builds them (ather/page.tsx world setup), for checks that model
// which nodes the game grows. A model that passes parseWilds only the node layer grows nodes the game never stands: since M525
// (12-10) a painted path (+1.5 m) keeps out every Wilds tree / crystal / stone, and Brightstead's streets lie round Greg's waymark,
// so m223's seams near his stone held 23 Venium + 18 Eurleen in the model but 13 + 1 in the game (m223-seam-gap-probe.mts).
//
// Mirrors page.tsx with its default URL (no ?city=0 / ?tower=1 / ?btower=1): clear = path network + carnival ground;
// keepOut = Brightstead's painted lots || published zones || painted paths; voids = makeVoids(bake, network, live void brush);
// plus the layer's terrain edits / water / falls per tile. A flag case the page adds later must be added here too.
//
// READ ONLY: relative fetches go to `site`, and the edit layer read answers `layer` (the JSON the page will be served).
// The game modules read `window` / `fetch` at call time, so both are stubbed for the build and restored after.
import type { Wilds } from '../../src/app/shimmer/open/ather/wilds'

export interface GameParseInputs {
  clear: (x: number, z: number) => boolean
  keepOut: (x: number, z: number) => boolean
  roads: unknown
  voids: unknown
  edits: (tile: string) => unknown
  water: (tile: string) => unknown
  falls: (tile: string) => unknown
}

export async function gameParseInputs(site: string, layer: unknown, index: unknown): Promise<GameParseInputs> {
  const g = globalThis as any, hadWin = 'window' in g, win = g.window, realFetch = g.fetch
  g.window = { location: { search: '' } }
  g.fetch = (u: string, o?: RequestInit) => /\/shimmer\/open\/wilds-edits/.test(u)
    ? Promise.resolve(new Response(JSON.stringify(layer), { status: 200, headers: { 'content-type': 'application/json' } }))
    : realFetch(/^https?:/.test(u) ? u : site + u, o)
  try {
    const E = await import('../../src/app/shimmer/open/ather/wilds-edits')
    const { loadNetwork, clearing, roadField } = await import('../../src/app/shimmer/open/ather/network')
    const { onCarnivalGround } = await import('../../src/app/shimmer/open/ather/carnival')
    const { publishedZones, zoneClearRects, zoneKeepOut } = await import('../../src/app/shimmer/open/ather/zone-parts')
    const { pathKeepOut } = await import('../../src/app/shimmer/open/ather/ground-paint')
    const { paintedLots, onLot } = await import('../../src/app/shimmer/open/ather/city')
    const { CITIES } = await import('../../src/app/shimmer/open/ather/districts')
    const { applyDistrictEdits } = await import('../../src/app/shimmer/open/ather/district-edits')
    const { makeVoids } = await import('../../src/app/shimmer/open/ather/wilds-voids')
    await E.ensureEdits()
    const nw = await loadNetwork()
    const net = nw ? clearing(nw) : undefined
    const zKO = zoneKeepOut(zoneClearRects(publishedZones(E.zonesJsonLive() as never)))
    const pKO = pathKeepOut(E.groundPaintLive, zKO)
    const bs = applyDistrictEdits(CITIES, E.districtEditsLive()).find(c => c.id === 'brightstead')
    const lots = bs ? paintedLots(E.groundPaintLive(), bs.ring) : null
    return {
      clear: (x, z) => !!net?.(x, z) || onCarnivalGround(x, z),
      keepOut: (x, z) => (!!lots && onLot(lots, x, z)) || !!pKO?.(x, z),
      roads: nw ? roadField(nw) : null,
      voids: makeVoids(index as never, nw ?? null, [], E.voidEditsLive()),
      edits: t => E.editsFor(t), water: t => E.waterFor(t), falls: t => E.fallsFor(t),
    }
  } finally {
    if (hadWin) g.window = win; else delete g.window
    g.fetch = realFetch
  }
}
export type { Wilds }
