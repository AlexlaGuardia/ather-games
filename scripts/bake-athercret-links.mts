// bake-athercret-links.mts — BETA M395 s2 (path network v2, behind ?athercret=1): the new MAIN links that give every place
// (settlements, Greg's stone, Lingston) at least two (docs/plans/m395-whole-map-plan.md §2c, the sketch's orange dashes).
//
//   npx tsx scripts/bake-athercret-links.mts [--dry]
//
// Same A* as the season network (settlement-routes.ts routeOn = bake-wilds-network.mts route, on a window) and the same
// height profile (profilePath = bake-path-profiles.mts). Writes public/open/wilds/athercret-links-s2.json: { v, season, paths }.
// The game merges these paths into the season network ONLY with ?athercret=1 (athercret-roads.ts); no flag = never fetched.
// The plan's 4th dash (Lingston-Brambledelve) is NOT baked: Lingston was placed 12-03 (M383) at Brambledelve's three roads, so
// three baked paths already run through its square (athercret-roads.test.ts asserts its degree).
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { groundOf, routeOn, profilePath, ROUTE_PAD_WIDE, type TileData } from '../src/app/shimmer/open/ather/settlement-routes'
import { LINKS_V2 } from '../src/app/shimmer/open/ather/athercret-roads'

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../public/open/wilds')
const DRY = process.argv.includes('--dry')
const net = JSON.parse(readFileSync(join(DIR, 'network-s1.json'), 'utf8')) as { season: number; settlements: { id: string; x: number; z: number }[] }
const index = JSON.parse(readFileSync(join(DIR, 'tiles.json'), 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }
const tiles: TileData[] = index.tiles.map(t => {
  const meta = JSON.parse(readFileSync(join(DIR, `${t.name}.json`), 'utf8'))
  const dm = new Int16Array(new Uint8Array(readFileSync(join(DIR, `${t.name}.bin`))).buffer)
  return { tx: t.tx, ty: t.ty, meta, dm, bio: new Uint8Array(readFileSync(join(DIR, `${t.name}.biome`))) }
})
const g = groundOf(tiles)
const place = (id: string) => id === 'greg' ? { x: -300, z: 300 } : net.settlements.find(s => s.id === id)!
const paths = LINKS_V2.map(([a, b]) => {
  const pa = place(a), pb = place(b)
  let pts: [number, number][] | null = null
  for (const pad of [300, ROUTE_PAD_WIDE, 1200, 2400]) if (!pts) pts = routeOn(g, pa, pb, pad)   // a lake in the way: a wider window
  if (!pts) throw new Error(`no route ${a} -> ${b}`)
  const prof = profilePath(pts, (x, z) => g.raw(x, z))
  let L = 0; for (let k = 1; k < prof.length; k++) L += Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1])
  console.log(`${a} -> ${b}: ${prof.length} pts, ${(L / 1000).toFixed(2)} km`)
  return { a, b, pts: prof }
})
const out = { v: 1, season: net.season, baked: 'scripts/bake-athercret-links.mts', paths }
if (!DRY) { writeFileSync(join(DIR, 'athercret-links-s2.json'), JSON.stringify(out)); console.log('wrote public/open/wilds/athercret-links-s2.json') }
