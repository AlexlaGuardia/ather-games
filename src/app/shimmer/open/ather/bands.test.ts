// BETA M395 s0: the climate-band raster (public/open/wilds/bands.json, tools/worldmap/m395/bake_bands.py) + its readers' pure half
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseBands, bandAt, bandColourAt, bandsRGBA, bandsFromUrl, BAND_LABEL, BAND_RGB, BAND_PLACES } from './bands'
import { GREG_WAYMARK } from './waymarks'
import { LINGSTON } from './lingston'

let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const g = parseBands(JSON.parse(readFileSync(join(process.cwd(), 'public/open/wilds/bands.json'), 'utf8')))
ok(!!g, 'bands.json parses')
if (g) {
  ok(g.cell === 64, `64 m cells (${g.cell})`)
  ok(g.nx * g.nz === g.data.length && g.nx > 150 && g.nz > 120, `grid ${g.nx} x ${g.nz}`)
  const n = [0, 0, 0, 0, 0, 0]; for (const v of g.data) n[v]++
  const km2 = (k: number) => n[k] * g.cell * g.cell / 1e6
  // the plan's §2a land areas (8 m truth: S 8.3 / Spine 7.9 / NW 6.3 / NE 1.3 / E 12.2 km2); 64 m cells round the coast up
  const want: Record<number, number> = { 1: 8.3, 2: 7.9, 3: 6.3, 4: 1.3, 5: 12.2 }
  for (let k = 1; k <= 5; k++) ok(km2(k) > want[k] * 0.9 && km2(k) < want[k] * 1.45, `band ${k} (${BAND_LABEL[k as 1]}) ${km2(k).toFixed(2)} km2 ~ plan ${want[k]}`)
  // the plan's placements: Greg, the Glade and Lingston are all in the East band; the south lobe is South
  ok(bandAt(g, GREG_WAYMARK.x, GREG_WAYMARK.z) === 5, `Greg's waymark is East (${bandAt(g, GREG_WAYMARK.x, GREG_WAYMARK.z)})`)
  ok(bandAt(g, -75, 140) === 5, 'the Glade is East')
  ok(bandAt(g, LINGSTON.x, LINGSTON.z) === 5, `Lingston is East (${bandAt(g, LINGSTON.x, LINGSTON.z)})`)
  for (const p of BAND_PLACES) ok(bandAt(g, p.x, p.z) === 5, `${p.name} sits in the East band`)
  ok(bandAt(g, 1e6, 0) === 0 && bandAt(g, -1e6, -1e6) === 0, 'off the grid = no band')
  for (let k = 1; k <= 5; k++) { const p = g.labels[k as 1]; ok(!!p && bandAt(g, p[0], p[1]) === k, `band ${k}'s label sits inside it`) }
  // the colour blend: at a cell centre deep in a band = that band's colour exactly; nothing at sea
  const [lx, lz] = g.labels[1]!
  const c = bandColourAt(g, g.x0 + (Math.floor((lx - g.x0) / 64) + 0.5) * 64, g.z0 + (Math.floor((lz - g.z0) / 64) + 0.5) * 64)!
  ok(!!c && Math.abs(c[0] * 255 - BAND_RGB[1][0]) < 0.5 && Math.abs(c[2] * 255 - BAND_RGB[1][2]) < 0.5, `South's colour at its heart (${c?.map(v => (v * 255).toFixed(0))})`)
  ok(bandColourAt(g, g.x0 + 32, g.z0 + 32) === null, 'a sea corner has no band colour')
  const px = bandsRGBA(g); let opaque = 0; for (let k = 3; k < px.length; k += 4) if (px[k]) opaque++
  ok(opaque === g.data.length - n[0], 'the picture is opaque exactly where a band is')
}
ok(parseBands(null) === null && parseBands({ cell: 64, x0: 0, z0: 0, nx: 2, nz: 1, rows: ['123'] }) === null, 'junk / a short row is refused')
ok(bandsFromUrl('?bands=1') && !bandsFromUrl('') && !bandsFromUrl('?bands=0'), '?bands=1 only')
console.log(`bands: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
