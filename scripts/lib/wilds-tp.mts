// WILDS TP FOR CHECKS (play-M272-gems2, 11-30): land the keeper at ANY Wilds coordinate, however far, and assert zone=wilds there.
//
// WHY a bare far `__ather.tp` drops a fresh keeper into the Glade: tp only moves the walker. A point 2 km or more away sits on a tile
// that has not streamed in yet, so there is no ground and no collision under the keeper; she falls below the Wilds' fallY (-60)
// and the walker calls onFall = goHome. goHome is the plot only once Greg has folded her garden (gardenOpen(loadTut())); for a
// fresh / anonymous keeper home IS the Glade (page.tsx goHome, M71 s1). So the newborn rule is right and the check was wrong.
// (The same fall happens on a near tp into a cloud void.) The old `pin(false); tp; sleep 15 s; tp; pin(true)` pattern is that fall.
//
// THE FIX here (no game change): ride the game's own travel path. `__ather.travel({ kind: 'waymark', w })` with a synthetic,
// unbound waymark (no settlement, no node = always lit) streams the target tile in (streamIn, with retries), THEN arrives on
// loaded ground (page.tsx travel). We then tp to the exact point (its ground now answers), let it settle, and assert:
// zone() === 'wilds', the target tile is held (wildsLoaded), the keeper stands within `tol` m of the point and above fallY.
// It works from the Wilds, the plot or the Glade (the page streams the Wilds index at load for every keeper), for a fresh
// anonymous keeper and for the owner alike, and it binds nothing (the synthetic waymark is never saved).
//
//   import { wildsAt } from './lib/wilds-tp.mts'
//   const at = await wildsAt(page, -4470, -2250)            // throws if it did not land in the Wilds at that point
//   const at = await wildsAt(page, x, z, { pin: true })     // pinned after landing (no gravity drift: steady camera for shots)
// A point off the map (no tile in the index) throws 'no Wilds tile'. A point in a cloud void falls after landing and throws.
import type { Page } from 'puppeteer-core'

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
export const TILE_M = 1000
/** the tile name + local coords of a Wilds point (wilds-world.ts tileOf / tileCentre) */
export function wildsTileOf(x: number, z: number) {
  const tx = Math.floor((x + TILE_M / 2) / TILE_M), ty = Math.floor((z + TILE_M / 2) / TILE_M)
  // the anchor tile (0,0) is named 'first-wilds' in the index, not w0_0 (wilds-world.ts: first-wilds = (0,0); M305 leftovers 11-30: Greg's
  // waymark + the Springs square sit on it and the travel refused 'no Wilds tile w0_0')
  return { tile: tx === 0 && ty === 0 ? 'first-wilds' : `w${tx}_${ty}`, lx: x - tx * TILE_M, lz: z - ty * TILE_M }
}
export interface WildsAt { zone: string; x: number; z: number; y: number; tile: string; d: number }
export interface WildsAtOpts { yaw?: number; pin?: boolean; settle?: number; timeout?: number; tol?: number; log?: boolean }

const probe = (p: Page) => p.evaluate(() => {
  const g = (window as any).__ather; if (!g?.zone || !g?.state) return null
  const s = g.state(); return { zone: g.zone() as string, x: s.px ?? s.x, z: s.pz ?? s.z, y: s.py ?? s.y, loaded: (g.wildsLoaded?.() ?? []) as string[] }
})

export async function wildsAt(p: Page, x: number, z: number, o: WildsAtOpts = {}): Promise<WildsAt> {
  const { yaw, pin = false, settle = 4000, timeout = 120000, tol = 3, log = true } = o
  const { tile, lx, lz } = wildsTileOf(x, z)
  const t0 = Date.now(), left = () => timeout - (Date.now() - t0)
  // 1) the game's travel: stream the tile in, arrive on its ground (a fade; an arrive asked mid-fade is dropped, so retry)
  let arrived = false
  for (let k = 0; k < 4 && !arrived && left() > 0; k++) {
    const r = await p.evaluate((w: any) => {
      const g = (window as any).__ather; if (!g?.travel) return 'no __ather.travel'
      try { g.pin?.(false); g.travel({ kind: 'waymark', w }); return 'ok' } catch (e) { return String(e) }
    }, { id: 'check-tp', tile, x: lx, y: 0, z: lz, biome: 0, made: 0 })
    if (r !== 'ok') throw new Error(`wildsAt(${x},${z}): travel refused: ${r}${/undefined|tx/.test(r) ? ` (no Wilds tile ${tile})` : ''}`)
    const until = Date.now() + Math.min(45000, Math.max(1000, left()))
    while (Date.now() < until) {
      await sleep(1000)
      const s = await probe(p).catch(() => null)
      if (s && s.zone === 'wilds' && s.loaded.includes(tile) && Math.hypot(s.x - x, s.z - z) < 30) { arrived = true; break }
    }
  }
  if (!arrived) { const s = await probe(p).catch(() => null); throw new Error(`wildsAt(${x},${z}): never arrived in ${tile} (zone ${s?.zone}, at ${s ? `${s.x.toFixed(0)},${s.z.toFixed(0)}` : '?'}, held ${s?.loaded.includes(tile)})`) }
  await sleep(1500)   // the arrive's veil lifts; the new walker (re-keyed on epoch) owns __ather.tp now
  // 2) the exact point, on ground that answers now
  await p.evaluate((X: number, Z: number, Y: number | null) => { const g = (window as any).__ather; g.tp(X, Z, Y ?? undefined) }, x, z, yaw ?? null)
  await sleep(settle)
  if (pin) await p.evaluate((X: number, Z: number, Y: number | null) => { const g = (window as any).__ather; g.tp(X, Z, Y ?? undefined); g.pin?.(true) }, x, z, yaw ?? null)
  // 3) assert where she is
  const s = await probe(p)
  if (!s) throw new Error(`wildsAt(${x},${z}): no __ather probe`)
  const d = Math.hypot(s.x - x, s.z - z)
  if (s.zone !== 'wilds') throw new Error(`wildsAt(${x},${z}): landed in zone '${s.zone}', not the Wilds (a void under the point? she fell home)`)
  if (d > tol) throw new Error(`wildsAt(${x},${z}): stands ${d.toFixed(1)} m off the point (${s.x.toFixed(1)},${s.z.toFixed(1)})`)
  if (!(s.y > -60)) throw new Error(`wildsAt(${x},${z}): below the Wilds floor (y ${s.y})`)
  if (log) console.log(`  [wildsAt] (${x},${z}) ${tile}: zone wilds, ${d.toFixed(1)} m off, y ${s.y.toFixed(1)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  return { zone: s.zone, x: s.x, z: s.z, y: s.y, tile, d }
}
