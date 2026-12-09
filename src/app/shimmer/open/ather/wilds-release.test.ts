// BETA M9 (11-22): releaseTo gives the Wilds' tiles back at home: only the anchor's ring of 9 stays, nothing is loaded.
import { makeWorld, releaseTo, releasesAt, wanted, type TileIndex } from './wilds-world'
import { readFileSync } from 'fs'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m) } }
// a 7x7 grid of tiles centred on (0, 0)
const tiles = [] as { name: string; tx: number; ty: number }[]
for (let ty = -3; ty <= 3; ty++) for (let tx = -3; tx <= 3; tx++) tiles.push({ name: `t${tx}_${ty}`, tx, ty })
const w = makeWorld({ tiles } as unknown as TileIndex)
const fake = {} as never
// the keeper wandered to the far corner: its 5x5 keep-ring is loaded, the boot ring round (0, 0) is not
for (let ty = 0; ty <= 3; ty++) for (let tx = 0; tx <= 3; tx++) w.loaded.set(`t${tx}_${ty}`, fake)
const before = w.loaded.size, rev0 = w.rev
const anchor = wanted(w, 0, 0)
ok(releaseTo(w, 0, 0), 'drops something when tiles lie outside the anchor ring')
ok([...w.loaded.keys()].every(n => anchor.includes(n)), `only the anchor ring stays (${[...w.loaded.keys()].join(',')})`)
ok(w.loaded.size === 4 && before === 16, `16 -> the 4 loaded tiles inside the ring (${w.loaded.size})`)
ok(w.rev === rev0 + 1, 'rev bumped once')
ok(anchor.length === 9 && anchor.filter(n => w.loaded.has(n)).length === 4, 'nothing is loaded: the 5 ring tiles that were not resident stay absent')
ok(!releaseTo(w, 0, 0) && w.rev === rev0 + 1, 'a second release is a no-op (no rev bump)')
// a keeper standing at the anchor loses nothing
const w2 = makeWorld({ tiles } as unknown as TileIndex); for (const n of wanted(w2, 0, 0)) w2.loaded.set(n, fake)
ok(!releaseTo(w2, 0, 0) && w2.loaded.size === 9, 'a keeper whose tiles are the anchor ring loses nothing')
// BETA M514 (12-09): the Glade is home too (a newcomer's home before the garden opens); the plot stays as it was, the Wilds never
ok(releasesAt('glade'), 'M514: arriving in the Glade starts the give-back')
ok(releasesAt('plot'), 'M514: arriving on the plot still starts the give-back (unchanged)')
ok(!releasesAt('wilds'), 'M514: never in the Wilds (stream() owns eviction there)')
// a newcomer's trip -> the Glade: far tiles go, Greg's ring (where the Glade's gate lands) stays whole
const w3 = makeWorld({ tiles } as unknown as TileIndex)
for (const n of wanted(w3, 0, 0)) w3.loaded.set(n, fake)
for (let ty = 1; ty <= 3; ty++) for (let tx = 1; tx <= 3; tx++) w3.loaded.set(`t${tx}_${ty}`, fake)
const farBefore = [...w3.loaded.keys()].filter(n => !wanted(w3, 0, 0).includes(n)).length
ok(releasesAt('glade') && releaseTo(w3, 0, 0) && farBefore > 0, `M514: Glade arrival drops the ${farBefore} far tiles`)
ok(w3.loaded.size === 9 && wanted(w3, 0, 0).every(n => w3.loaded.has(n)), `M514: Greg's ring stays whole for the Glade's way out (${w3.loaded.size})`)
// the page wires the effect through releasesAt, and the Glade never reads w.loaded (it draws from its own layer)
const page = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')
ok(/if \(!releasesAt\(zone\.kind\) \|\| !ww\) return[^\n]*\n\s*const id = setTimeout\(\(\) => \{ if \(releaseTo\(ww, GREG_WAYMARK/.test(page), 'M514: page.tsx gates the M9 release timer on releasesAt(zone.kind)')
const glade = readFileSync(new URL('./glade-cluster.ts', import.meta.url), 'utf8')
ok(!/\.loaded\b/.test(glade), "M514: glade-cluster.ts reads nothing from the Wilds' loaded tiles (its own assets are not released)")
console.log(`wilds-release: ${pass} passed, ${fail} failed`); if (fail) process.exit(1)
