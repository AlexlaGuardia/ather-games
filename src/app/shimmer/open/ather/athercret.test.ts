// BETA M395 s1: the East band's athercret paving (public/open/wilds/athercret-s1.json, tools/worldmap/m395/bake_athercret.py)
// + its readers' pure half (keep-out, ground weight, map picture, flag)
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseAthercret, pavedAt, pavedWeight, pavedShare, athercretKeepOut, athercretRGBA, athercretFromUrl, cellKindAt, AC } from './athercret'
import { parseBands, bandAt } from './bands'
import { GLADE_ANCHOR } from './moonwell'
import { GREG_WAYMARK } from './waymarks'
import { LINGSTON } from './lingston'

let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const read = (f: string) => JSON.parse(readFileSync(join(process.cwd(), 'public/open/wilds', f), 'utf8'))

const g = parseAthercret(read('athercret-s1.json')), bg = parseBands(read('bands.json'))
ok(!!g && !!bg, 'athercret-s1.json + bands.json parse')
if (g && bg) {
  ok(g.cell === bg.cell && g.x0 === bg.x0 && g.z0 === bg.z0 && g.nx === bg.nx && g.nz === bg.nz, 'the paving rides the bands\' grid exactly')
  const s = pavedShare(g)
  ok(s.land > 2500 && Math.abs(s.share - 0.6) <= 0.02, `60% +-2 of East land paved (${(s.share * 100).toFixed(1)}% of ${s.land})`)
  // East only: every counted / paved cell is an East band cell; no other band paved
  let notEast = 0, eastMissing = 0
  for (let k = 0; k < g.data.length; k++) { const v = g.data[k], b = bg.data[k]; if (v !== AC.none && b !== 5) notEast++; if (b === 5 && v === AC.none) eastMissing++ }
  ok(notEast === 0, `nothing outside the East band is marked (${notEast})`)
  ok(eastMissing === 0, `every East cell is classed (${eastMissing})`)
  // forced pockets: no paved cell centre inside one; the plan's pockets are all there
  const ids = new Set(g.pockets.map(p => p.id))
  ok(ids.has('glade') && ids.has('lingston') && g.pockets.length >= 13, `pockets listed (${g.pockets.length})`)
  const glade = g.pockets.find(p => p.id === 'glade')
  ok(glade && glade.r >= 520 && Math.hypot(glade.x - GLADE_ANCHOR.x, glade.z - GLADE_ANCHOR.z) < 40, 'the Glade pocket r520 on the Glade')
  let breach = 0
  for (let r = 0; r < g.nz; r++) for (let c = 0; c < g.nx; c++) {
    if (g.data[r * g.nx + c] !== AC.paved) continue
    const x = g.x0 + c * g.cell + g.cell / 2, z = g.z0 + r * g.cell + g.cell / 2
    for (const p of g.pockets) if (Math.hypot(x - p.x, z - p.z) < p.r) breach++
  }
  ok(breach === 0, `no paved cell inside a forced pocket (${breach})`)
  ok(!pavedAt(g, GLADE_ANCHOR.x, GLADE_ANCHOR.z) && pavedWeight(g, GLADE_ANCHOR.x, GLADE_ANCHOR.z) === 0, 'the Glade stays green')
  ok(!pavedAt(g, GREG_WAYMARK.x, GREG_WAYMARK.z) && pavedWeight(g, GREG_WAYMARK.x, GREG_WAYMARK.z) === 0, 'Greg\'s stone stays green')
  ok(!pavedAt(g, LINGSTON.x, LINGSTON.z), 'Lingston stays unpaved')
  ok(bandAt(bg, GLADE_ANCHOR.x, GLADE_ANCHOR.z) === 5, 'the Glade sits in the East band')
  // the walk the done-check names: west from Greg the ground turns grey 500 m+ out
  let firstGrey = -1; for (let d = 0; d <= 1600; d += 16) if (pavedAt(g, GREG_WAYMARK.x - d, GREG_WAYMARK.z)) { firstGrey = d; break }
  ok(firstGrey >= 200 && firstGrey <= 1200, `walking west from Greg, the first paved cell ${firstGrey} m out`)
  // ground weight: 1 deep in a paved block, 0 deep in a pocket, always 0..1
  let pc = -1, nc = -1
  for (let r = 1; r < g.nz - 1 && (pc < 0 || nc < 0); r++) for (let c = 1; c < g.nx - 1; c++) {
    const all = (k: number) => [-1, 0, 1].every(dr => [-1, 0, 1].every(dc => g.data[(r + dr) * g.nx + c + dc] === k))
    if (pc < 0 && all(AC.paved)) pc = r * g.nx + c
    if (nc < 0 && all(AC.nature)) nc = r * g.nx + c
  }
  const ctr = (k: number) => [g.x0 + (k % g.nx) * g.cell + g.cell / 2, g.z0 + Math.floor(k / g.nx) * g.cell + g.cell / 2] as const
  ok(pc >= 0 && pavedWeight(g, ...ctr(pc)) === 1, 'a paved block\'s heart weighs 1')
  ok(nc >= 0 && pavedWeight(g, ...ctr(nc)) === 0, 'a pocket\'s heart weighs 0')
  let bad = 0; for (let i = 0; i < 4000; i++) { const x = g.x0 + Math.random() * g.nx * g.cell, z = g.z0 + Math.random() * g.nz * g.cell, w = pavedWeight(g, x, z); if (!(w >= 0 && w <= 1)) bad++ }
  ok(bad === 0, 'the weight stays 0..1')
  // keep-out: off = the very same function (the parse byte for byte); on = paved cells kept out, the base still honoured
  const base = (x: number, z: number) => x === 12345 && z === 0
  ok(athercretKeepOut(base, null) === base && athercretKeepOut(undefined, null) === undefined, 'flag off: the keep-out handed back untouched')
  const ko = athercretKeepOut(base, g)!
  ok(pc >= 0 && ko(...ctr(pc)) && !ko(...ctr(nc)) && ko(12345, 0), 'flag on: paved kept out, pocket open, base kept')
  ok(cellKindAt(g, -1e7, -1e7) === AC.none, 'off the grid = none')
  // map picture: grey exactly on paved cells
  const px = athercretRGBA(g, 200)
  let mism = 0; for (let k = 0; k < g.data.length; k++) if ((px[k * 4 + 3] === 200) !== (g.data[k] === AC.paved)) mism++
  ok(mism === 0, 'the map picture greys exactly the paved cells')
}
ok(athercretFromUrl('?athercret=1') && !athercretFromUrl('') && !athercretFromUrl('?athercret=0') && !athercretFromUrl('?bands=1'), 'the flag reads ?athercret=1 only')
ok(parseAthercret(null) === null && parseAthercret({ cell: 64, x0: 0, z0: 0, nx: 2, nz: 1, rows: ['p'] }) === null, 'a bad file parses to null')

console.log(`athercret.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
